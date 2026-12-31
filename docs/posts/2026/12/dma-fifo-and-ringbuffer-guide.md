---
title: "DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：从总线争抢、突发水位到无锁空满判据"
short_title: "DMA、FIFO 与 RingBuffer 彻底分清"
date: "2026-12-31 17:45:00 +0800"
categories: [通信与协议]
layer: L3
tags: [DMA, FIFO, RingBuffer, 串口通信, 空闲中断, 零丢包]
summary: "用爆单拉面馆后厨拆清硬件 FIFO、DMA 与软件环形缓冲区（RingBuffer）各自解决的物理冲突：深入讲透 FIFO 触发水位与突发搬运、DMA 总线矩阵争抢、无锁单生产单消费空满判据，以及循环 DMA 零丢包接帧架构。"
related:
  - cache-basics-and-line-alignment-pitfalls
  - rtos-priority-inversion-and-starvation
  - struct-alignment-padding-and-serialization
---

# DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：从总线争抢、突发水位到无锁空满判据

::: tip 一句话结论
- **痛点**：通用异步收发器（UART）或串行外设接口（SPI）波特率拉到 1 Mbps 以上时，逐字节中断会把中央处理器（CPU）跑满；即使开了直接内存访问（DMA），在总线争抢或连续发包下依然容易出现溢出丢字节与环形缓冲边界错乱。
- **根因**：把硬件先进先出队列（FIFO）、DMA 与软件环形缓冲区（RingBuffer）当成互相替代的同一种缓冲，忽略了三者分别对抗的是微秒级总线抢占、高频中断开销与毫秒级业务调度抖动。
- **解法**：建立“硬件 FIFO 水位突发 → 循环 DMA 零关窗搬运 → 软件 RingBuffer 无锁读写”三级接力，并用自由递增指针与数据缓存（DCache）失效守住边界。
:::

---

## 一、爆单拉面馆后厨：少一层硬件到底怎么死？

不要把三者背成孤立定义，把微控制器（MCU）数据通路想象成一家每秒爆单的拉面馆后厨（图 1），就能立刻看懂每一层被物理定律逼出来的原因：

1. **硬件 FIFO = 传真机自带的 16 张接纸托盘**：集成在串口或 SPI 硅片内部，容量常仅 8 至 64 字节。如果此时总线被其他高速外设占用了几十微秒，DMA 晚到一步，没有托盘兜底，新字节会立刻覆盖旧字节并报溢出（Overrun）。同时可配**触发水位（Threshold）**，攒满半盘再触发一次突发搬运（Burst），把总线占用效率翻倍。
2. **DMA = 不占厨师双手的自动上菜滑轨**：独立的硬件搬运控制器，直接把托盘里的成批字节搬进片内随机存取存储器（RAM），免去每秒十万次单字节中断。但它并非完全免费——DMA 与 CPU 共享高级高性能总线（AHB/AXI）矩阵，只有外设与 CPU 访问不同总线段（如不同 SRAM 分区）时才能真正并行，否则大块搬运仍会与 CPU 争抢总线周期。
3. **软件 RingBuffer = 案板旁的圆形旋转备餐盘**：片内 RAM 中头尾相接的数组（常见 256 字节至数十 KB）。DMA 或中断只推进写指针 `head`，解析任务只推进读指针 `tail`，专门吸收“业务线程忙着跑控制算法、几毫秒后才来拆帧”的速度差。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    RX["外设高速字节流<br/>每 10 us 来 1 字节"]:::blue
    FIFO["1. 硬件 FIFO 托盘<br/>8 至 64 B + 水位触发 Burst<br/>抗微秒级总线抢占"]:::purple
    DMA["2. DMA 自动滑轨<br/>经 AHB/AXI 矩阵直搬 RAM<br/>砍掉百倍单字节中断"]:::purple
    RB["3. 软件 RingBuffer<br/>旋转备餐盘 head/tail 追逐<br/>抗毫秒级业务调度抖动"]:::green
    IDLE["半满 HT / 全满 TC /<br/>空闲 IDLE 三事件"]:::amber
    APP["业务解析任务<br/>从容拆不定长粘包"]:::teal

    RX --> FIFO
    FIFO -- "达水位触发 Burst" --> DMA
    DMA -- "循环模式直写" --> RB
    DMA -. "硬件计数更新" .-> IDLE
    IDLE -- "唤醒通知" --> APP
    RB -- "推进 tail 消费" --> APP
```

---

## 二、深水区两大核心题：无锁空满判据与循环 DMA 避雷

很多文章只画一个圆圈讲 RingBuffer，却避开了真正写代码时最致命的两道坎：

### 2.1 空与满的悖论：为什么 `head == tail` 既是空又是满？

如果直接让读写指针在 `0` 至 `N-1` 之间取模回绕，当写指针追上读指针时，空盘与满盘都是 `head == tail`。工程上有两种标准解法，后者是工业级内核（如 Linux `kfifo`）首选：

| 方案 | 判空条件 | 判满条件 | 空间利用率与工程特点 |
| --- | --- | --- | --- |
| 留空一格法 | `head == tail` | `(head + 1) % N == tail` | 浪费 1 字节槽位，逻辑直观，适合小容量串口队列 |
| 自由递增掩码法（推荐） | `head == tail` | `(uint32_t)(head - tail) == N` | `N` 取 2 的幂次；读写指针用无符号数一直加、访存才做 `& (N - 1)`，**100% 装满且天然抗 32 位回绕** |

为什么单生产者单消费者（SPSC）场景下这套结构**不需要关全局中断**？因为中断只修改 `head`、主任务只修改 `tail`，32 位处理器上对齐单字读写具备原子性，只要在更新 `head` 前用内存屏障保证数据已先落地内存，两者就不会互相踩踏。

### 2.2 为什么绝不能在空闲中断里“停 DMA → 拷贝 → 重启 DMA”？

常见入门写法在串口空闲中断（IDLE）中先停止 DMA、把数据拷进 RingBuffer、再重新开启 DMA。一旦对方连续背靠背发包，停机到重启那几微秒就是**关门黑窗**，下一帧的帧头字节会被直接丢弃（图 2）。正确做法是让 **DMA 永不停机运行在循环模式（Circular Mode）**，由半满（HT）、全满（TC）与空闲（IDLE）三个事件统一读取 DMA 剩余计数推算写偏移。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;

    subgraph BAD["高风险写法：空闲中断里停重启 DMA"]
        B1["触发 IDLE 中断"]:::amber --> B2["停止 DMA 并拷走数据"]:::red --> B3["关窗数微秒：背靠背下帧头字节永久丢失"]:::red
    end

    subgraph GOOD["零丢包写法：循环 DMA + 自由递增无锁环"]
        G1["DMA 永不停机循环直写"]:::blue --> G2["HT / TC / IDLE 统一读剩余计数"]:::green --> G3["推进无符号写指针并唤醒任务，零关窗"]:::green
    end
```

---

## 三、排错决策树与无锁读写骨架

在带数据缓存（DCache）的高性能处理器上，DMA 绕过缓存直接修改物理内存，CPU 读取 RingBuffer 前必须先按缓存行（32 或 64 字节）执行 `Invalidate`（失效缓存），否则会读到上一次残留的旧字节。

```c
/* 工业级自由递增掩码法 RingBuffer（N 须为 2 的幂次，单写单读免锁） */
#define RB_SIZE  1024u
#define RB_MASK  (RB_SIZE - 1u)

static uint8_t  rb_mem[RB_SIZE];  /* 带 DCache 平台须缓存行对齐或放非缓存段 */
static volatile uint32_t rb_head = 0u; /* 仅生产者递增，永不手动清零 */
static volatile uint32_t rb_tail = 0u; /* 仅消费者递增，永不手动清零 */

static inline uint32_t rb_used(void)
{
    return (uint32_t)(rb_head - rb_tail); /* 无符号减法天然免疫 32 位溢出回绕 */
}

static inline uint32_t rb_pop(uint8_t *out)
{
    if (rb_head == rb_tail) {
        return 0u; /* 空 */
    }
    *out = rb_mem[rb_tail & RB_MASK];
    rb_tail++;
    return 1u;
}
```

遇到收数丢失或错位时，按以下决策树迅速分层定位（图 3）：

```mermaid
flowchart TD
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    S["现象：高波特率通信丢字节或读到陈旧数据"]:::blue --> Q1{"外设状态寄存器<br/>是否置位 ORE 溢出？"}:::amber
    Q1 -- "是" --> F1["检查是否误停 DMA、FIFO 触发水位过高<br/>或高优 DMA 通道长期抢占总线矩阵"]:::red
    Q1 -- "否" --> Q2{"内存视图已更新<br/>但 CPU 读出旧值？"}:::amber
    Q2 -- "是" --> F2["DCache 一致性缺失：<br/>按缓存行对齐并补齐 Invalidate"]:::red
    Q2 -- "否" --> Q3{"连续长报文出现<br/>中途截断或覆盖？"}:::amber
    Q3 -- "是" --> F3["补齐 HT/TC 半满全满事件<br/>并扩大 RingBuffer 容量至 2 倍最大帧"]:::teal
    Q3 -- "否" --> OK["排查应用层粘包与半包拆帧状态机"]:::green
```

## 不适用的情形

- **极低速、稀疏单字节指令交互**（如 9600 bps 调试命令行）：单字节中断几乎不占算力，引入循环 DMA 与多事件同步反而增加排错成本。
- **多生产者或多消费者并发访问同一个 RingBuffer**：自由递增无锁模型仅在单写单读（SPSC）下成立；多任务并发写或读必须加互斥锁或改用实时操作系统（RTOS）队列。

## 参考资料

- STMicroelectronics — *AN4031: Using the STM32F2, STM32F4 and STM32F7 Series DMA controller（FIFO Threshold & Burst Mode）*
- Linux Kernel Documentation — *kfifo: A Generic Kernel FIFO Implementation*
- 站内关联阅读：[《ICache 与 DCache 原理精讲：清缓存未按缓存行对齐的崩溃与数据污染》](/posts/2026/12/cache-basics-and-line-alignment-pitfalls)、[《RTOS 隐性优先级反转、总线抢占断联与防饿死调度治理》](/posts/2026/12/rtos-priority-inversion-and-starvation)
