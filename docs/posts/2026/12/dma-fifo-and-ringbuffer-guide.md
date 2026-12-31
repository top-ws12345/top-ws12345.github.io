---
title: "DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：三条时间尺度、总线争抢与无锁空满判据"
short_title: "DMA、FIFO 与 RingBuffer 彻底分清"
date: "2026-12-31 17:45:00 +0800"
categories: [通信与协议]
layer: L3
tags: [DMA, FIFO, RingBuffer, 串口通信, 空闲中断, 零丢包]
summary: "从 1 Mbps 每 10 微秒到达 1 字节的真实物理时间尺度切入，彻底拆清硬件 FIFO、DMA 控制器与软件环形缓冲区（RingBuffer）各自解决的物理冲突：覆盖 FIFO 水位突发、AHB 总线矩阵争抢、kfifo 无锁空满判据与循环 DMA 零丢包架构。"
related:
  - cache-basics-and-line-alignment-pitfalls
  - rtos-priority-inversion-and-starvation
  - struct-alignment-padding-and-serialization
---

# DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：三条时间尺度、总线争抢与无锁空满判据

::: tip 一句话结论
- **痛点**：通用异步收发器（UART）或串行外设接口（SPI）波特率拉到 1 Mbps 以上时，逐字节中断会让中央处理器（CPU）每秒停顿十万次；即便开启直接内存访问（DMA），在总线争抢或连续发包下依然容易出现硬件溢出与环形缓冲边界错乱。
- **根因**：把硬件先进先出队列（FIFO）、DMA 与软件环形缓冲区（RingBuffer）误解为互相替代的同类缓冲，忽视了三者分别对抗的是微秒级总线抢占、高频单字节中断与毫秒级任务调度延迟。
- **解法**：按三条物理时间尺度搭建“硬件 FIFO 水位突发 → 循环 DMA 零关窗搬运 → 软件 RingBuffer 无锁读写”三级通路，并用自由递增指针与数据缓存（DCache）失效守住一致性边界。
:::

---

## 一、按真实时间尺度拆解：去掉其中任何一层会发生什么？

把 1 Mbps 串口的真实到达节拍算清楚：8N1 格式下每 10 位构成 1 字节，意味着**每 10 微秒就会有 1 个新字节落进外设接收寄存器**。微控制器（MCU）内部之所以同时需要三层机制，是因为它们各自卡在一条完全不同的物理时间尺度上（图 1）：

1. **硬件 FIFO（抗 10 至 100 微秒级总线抢占）**：集成在外设硅片内部的硬连线小缓冲，常见深度仅 8 至 64 字节。如果此时总线正好被其他高优先级外设占用 15 微秒，DMA 晚到一步，没有硬件 FIFO 兜底，第 2 个字节会直接覆盖第 1 个字节并置位硬件溢出（Overrun）。同时可配置**触发水位（Threshold）**，攒满半深再发起一次突发传输（Burst），成倍降低总线仲裁次数。
2. **DMA 控制器（砍掉每秒十万次单字节中断）**：挂载在总线矩阵上的独立硬件搬运引擎，负责把外设数据直接搬进随机存取存储器（RAM），免去 CPU 频繁保存现场进中断。需要注意，DMA 与 CPU 共享高级高性能总线（AHB/AXI）矩阵，**只有外设与 CPU 访问不同 SRAM 分区时才能真正并行**，共挤同一块内存仍会交替等待。
3. **软件 RingBuffer（抗 1 至 20 毫秒级业务调度延迟）**：片内 RAM 中头尾相接的循环数组（常见 256 字节至数十 KB）。即使实时操作系统（RTOS）当前正在执行高优先级控制任务、数毫秒后才轮到通信线程解析协议，新到达的字节也能平稳暂存在环形队列里不被覆盖。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    RX["外设串行字节流<br/>1 Mbps = 每 10 us 到达 1 B"]:::blue
    FIFO["1. 硬件 FIFO（外设硅片内）<br/>8 至 64 B + 水位触发 Burst<br/>扛 10 至 100 us 总线抢占"]:::purple
    DMA["2. DMA 控制器（总线矩阵）<br/>脱离 CPU 成批直搬 RAM<br/>砍掉每秒十万次单字节中断"]:::purple
    RB["3. 软件 RingBuffer（片内 RAM）<br/>256 B 至数十 KB 循环数组<br/>扛 1 至 20 ms 业务调度延迟"]:::green
    IDLE["半满 HT / 全满 TC /<br/>空闲 IDLE 三事件"]:::amber
    APP["协议解析任务<br/>从容处理粘包与半包"]:::teal

    RX --> FIFO
    FIFO -- "达触发水位发起 Burst" --> DMA
    DMA -- "循环模式直写 RAM" --> RB
    DMA -. "硬件剩余计数更新" .-> IDLE
    IDLE -- "唤醒通知写偏移" --> APP
    RB -- "推进 tail 消费" --> APP
```

---

## 二、两个真正拉开水平差距的底层细节

### 2.1 空与满的数学冲突：为什么 `head == tail` 既是空又是满？

在长度为 `N` 的循环数组中，若直接让读写索引在 `0` 至 `N - 1` 之间取模回绕，当写指针转满一圈追上读指针时，满队列与空队列的判定条件都是 `head == tail`。工程上有两种标准实现，工业级内核（如 Linux `kfifo`）普遍采用第二种：

| 实现方式 | 判空条件 | 判满条件 | 容量与工程特性 |
| --- | --- | --- | --- |
| 留空一槽法 | `head == tail` | `(head + 1) % N == tail` | 始终浪费 1 字节槽位，每次推进多一次取模开销 |
| 自由递增掩码法（推荐） | `head == tail` | `(uint32_t)(head - tail) == N` | `N` 取 2 的幂次；无符号指针只增不归零，访存才做 `& (N - 1)`，**100% 利用率且天然免疫 32 位回绕** |

为什么在单生产者单消费者（SPSC）场景下这套写法**无需关全局中断**？因为中断路径只修改 `head`，解析任务只修改 `tail`，32 位处理器上对齐单字的读写本身是原子的，配合写数据后的内存屏障即可确保严格有序。

### 2.2 为什么绝不能在空闲中断里“停 DMA → 拷贝 → 重启 DMA”？

大量入门代码在串口空闲中断（IDLE）中先停止 DMA、把数据拷走、再重新启动 DMA。一旦对端连续背靠背发包，停机到重启之间几微秒的硬件空窗就会直接丢掉下一帧的起始字节（图 2）。正确架构是让 **DMA 始终工作在循环模式（Circular Mode）** 永不停机，由半满（HT）、全满（TC）与空闲（IDLE）三个事件统一读取 DMA 剩余计数推算写位置。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;

    subgraph BAD["高风险写法：空闲中断内停重启 DMA"]
        B1["触发 IDLE 中断"]:::amber --> B2["暂停 DMA 并整块拷贝"]:::red --> B3["数微秒关窗：背靠背下帧帧头永久丢失"]:::red
    end

    subgraph GOOD["零丢包架构：循环 DMA + 无锁自由递增环"]
        G1["DMA 永不停机循环直写"]:::blue --> G2["HT / TC / IDLE 统一读剩余计数"]:::green --> G3["更新无符号写指针并唤醒任务，零关窗"]:::green
    end
```

---

## 三、核心代码骨架与排错决策树

在带数据缓存（DCache）的处理器（如 Cortex-M7 或带缓存 RISC-V）上，DMA 绕过缓存直接改写物理内存。CPU 读取 RingBuffer 前必须按缓存行（常见 32 或 64 字节）执行 `Invalidate`（失效缓存），或直接把 DMA 缓冲区划入非缓存内存段。

```c
/* 自由递增掩码法 RingBuffer（N 须为 2 的幂次，SPSC 免关中断） */
#define RB_SIZE  1024u
#define RB_MASK  (RB_SIZE - 1u)

static uint8_t  rb_mem[RB_SIZE];  /* 带 DCache 平台须缓存行对齐或放非缓存区 */
static volatile uint32_t rb_head = 0u; /* 仅生产者递增，永不手动清零 */
static volatile uint32_t rb_tail = 0u; /* 仅消费者递增，永不手动清零 */

static inline uint32_t rb_used(void)
{
    return (uint32_t)(rb_head - rb_tail); /* 无符号差值天然免疫 32 位回绕 */
}

static inline uint32_t rb_pop(uint8_t *out)
{
    if (rb_head == rb_tail) {
        return 0u;
    }
    *out = rb_mem[rb_tail & RB_MASK];
    rb_tail++;
    return 1u;
}
```

遇到丢字节或数据陈旧时，按图 3 分层定位：

```mermaid
flowchart TD
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    S["现象：高波特率通信丢字节或读到旧数据"]:::blue --> Q1{"外设状态寄存器<br/>是否置位 ORE 溢出？"}:::amber
    Q1 -- "是" --> F1["排查是否误停 DMA、FIFO 触发水位过高<br/>或同区 SRAM 总线矩阵争抢"]:::red
    Q1 -- "否" --> Q2{"调试器看物理内存已更新<br/>但 CPU 读出旧值？"}:::amber
    Q2 -- "是" --> F2["DCache 一致性缺失：<br/>按缓存行对齐并执行 Invalidate"]:::red
    Q2 -- "否" --> Q3{"连续长报文出现<br/>中途截断或覆盖？"}:::amber
    Q3 -- "是" --> F3["补齐 HT/TC 半满全满回调<br/>并扩大 RingBuffer 至 2 倍最大帧"]:::teal
    Q3 -- "否" --> OK["检查应用层拆帧状态机粘包与半包逻辑"]:::green
```

## 不适用的情形

- **极低速、稀疏单字节交互**（如 9600 bps 调试控制台）：单字节中断每秒仅触发数次，直接中断入队反而比循环 DMA 与多事件回调更简单可靠。
- **多任务并发写入或并发读取同一个 RingBuffer**：自由递增无锁模型仅在单生产单消费（SPSC）下成立；多写或多读必须加互斥锁或改用 RTOS 消息队列。

## 参考资料

- STMicroelectronics — *AN4031: Using the STM32F2, STM32F4 and STM32F7 Series DMA controller（FIFO Threshold & Burst Mode）*
- Linux Kernel Documentation — *kfifo: A Generic Kernel FIFO Implementation*
- 站内关联阅读：[《ICache 与 DCache 原理精讲：清缓存未按缓存行对齐的崩溃与数据污染》](/posts/2026/12/cache-basics-and-line-alignment-pitfalls)、[《RTOS 隐性优先级反转、总线抢占断联与防饿死调度治理》](/posts/2026/12/rtos-priority-inversion-and-starvation)
