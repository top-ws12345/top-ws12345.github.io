---
title: "DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：形象类比、三级接力与不定长接帧实战"
short_title: "DMA、FIFO 与 RingBuffer 彻底分清"
date: "2026-12-31 17:45:00 +0800"
categories: [通信与协议]
layer: L3
tags: [DMA, FIFO, RingBuffer, 串口通信, 空闲中断, 零丢包]
summary: "很多嵌入式初学者常把硬件 FIFO、DMA 与软件环形缓冲区（RingBuffer）混为一谈。本文用快递柜、自动传送带与旋转寿司台精准拆清三者层级，并给出循环 DMA 配合空闲中断的零丢包不定长接帧架构。"
related:
  - cache-basics-and-line-alignment-pitfalls
  - rtos-priority-inversion-and-starvation
  - struct-alignment-padding-and-serialization
---

# DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：形象类比、三级接力与不定长接帧实战

::: tip 一句话结论
- **痛点**：通用异步收发器（UART）或串行外设接口（SPI）波特率一高，逐字节进中断会把中央处理器（CPU）跑满；即使开了直接内存访问（DMA），遇到不定长协议帧或高并发突包依然容易丢字节、粘包。
- **根因**：把硬件先进先出队列（FIFO）、DMA 与软件环形缓冲区（RingBuffer）当成互相替代的同一种东西，或在中断里用“停 DMA、拷贝、再重启”的写法留下了关门漏数窗口。
- **解法**：建立“硬件 FIFO 抗微秒突发 → 循环 DMA 零干预搬运 → 软件 RingBuffer 配合空闲中断（IDLE）无锁拆帧”三级接力架构，彻底解耦高速收数与业务解析。
:::

---

## 一、先破除混淆：三者不是替代关系，而是三级接力

在微控制器（MCU）数据通路上，硬件 FIFO、DMA 与软件 RingBuffer 处于三个完全不同的物理层级。用一条物流分拣线就能一秒分清（图 1）：

1. **硬件 FIFO = 外设门口的“小型快递柜”**：集成在串口或 SPI 外设硅片内部，容量极小（常见 8 至 64 字节）。数据先落进快递柜，攒到触发水位（如半满）再喊搬运工，用来吸收微秒级总线拥堵，防止覆盖寄存器溢出（Overrun）。
2. **DMA = 不吵醒 CPU 的“自动传送带”**：独立的硬件搬运控制器。它盯着外设 FIFO 的水位信号，把成批字节直接从外设数据寄存器搬到随机存取存储器（RAM），全程不打断 CPU 运行控制算法。
3. **软件 RingBuffer = 内存里的“圆形旋转寿司台”**：用一段连续 RAM 数组头尾相接构成的软件数据结构，容量常见 256 字节至数十 KB。DMA 或中断作为生产者只推进写指针 `head`，应用任务作为消费者只推进读指针 `tail`，从而平滑吸收“瞬间高速来包、业务慢慢拆帧”的速度差。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    RX["外部串行总线<br/>高波特率连续字节流"]:::blue
    FIFO["1. 硬件 FIFO<br/>外设自带小快递柜<br/>8 至 64 字节抗抖动"]:::purple
    DMA["2. DMA 控制器<br/>后台自动传送带<br/>零 CPU 干预搬运"]:::purple
    RB["3. 软件 RingBuffer<br/>片内 RAM 旋转寿司台<br/>head / tail 无锁接力"]:::green
    IDLE["半满 HT / 全满 TC /<br/>总线空闲 IDLE 事件"]:::amber
    APP["业务解析任务<br/>按协议头尾从容拆帧"]:::teal

    RX --> FIFO
    FIFO -- "达到水位触发请求" --> DMA
    DMA -- "循环模式直写 RAM" --> RB
    DMA -. "硬件计数更新" .-> IDLE
    IDLE -- "唤醒通知新字节数" --> APP
    RB -- "推进 tail 指针读取" --> APP
```

---

## 二、核心差异对照与最常见陷阱

把三者的物理位置、容量和职责摆在一张表里对照，选型时就不会再张冠李戴：

| 维度 | 硬件 FIFO | DMA 控制器 | 软件 RingBuffer |
| --- | --- | --- | --- |
| 所在层级 | 外设硬件硅片内部 | 总线矩阵独立硬件外设 | 片内 RAM 中的软件结构 |
| 典型容量 | 8 至 64 字节 | 无固定大存储（仅搬运） | 256 字节至数十 KB |
| 核心职责 | 缓冲微秒级突发、防寄存器覆盖 | 把高频单字节中断降为整块事件 | 解耦生产与消费、接不定长变长帧 |
| 能否直接解协议 | 不能 | 不能 | 可在消费侧按状态机从容拆包 |

很多入门示例在串口空闲中断（IDLE）里写的是“停止 DMA → 拷贝数据 → 重新启动 DMA”。这种写法在低频发包时看似正常，但一旦对方连续背靠背发帧，**从停止到重启这几微秒的空窗期就会直接丢字节**（图 2）。

工业级零丢包方案应当让 **DMA 始终运行在循环模式（Circular Mode）**，永不停机：直接把 RingBuffer 底层数组（或独立循环接收区）交给 DMA 连续写入，中断里只读取当前 DMA 剩余计数值来推算新位置，彻底消灭关门漏数窗口。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;

    subgraph BAD["高风险写法：空闲中断里停重启 DMA"]
        B1["触发 IDLE 中断"]:::amber --> B2["停止 DMA 并整块拷贝"]:::red --> B3["关窗数微秒：后续字节直接丢失"]:::red
    end

    subgraph GOOD["零丢包写法：循环 DMA + 三事件算偏移"]
        G1["DMA 永不停机循环写缓冲"]:::blue --> G2["HT / TC / IDLE 任一事件到达"]:::green --> G3["读剩余计数算出新 head 并唤醒任务"]:::green
    end
```

---

## 三、循环 DMA + RingBuffer 排错决策与核心骨架

工程落地时，把下面三个关键细节锁死，就能避开 90% 的偶发错帧：

1. **三事件协同触发**：仅开 IDLE 中断在“长报文不间断传输超过半个缓冲”时会覆盖旧数据；必须同时打开 **DMA 半满（HT）、全满（TC）与串口空闲（IDLE）**，三者统一调用同一个推进函数，实时把新写入位置同步给消费者。
2. **用 2 的幂次容量与无锁单生产单消费**：缓冲区大小设为 `256`、`512`、`1024` 等 2 的幂次，索引回绕直接用位与运算 `idx & (SIZE - 1)` 取代除法取模；单中断写 `head`、单任务读 `tail` 天然免关全局中断。
3. **带数据缓存（DCache）芯片的必做防线**：在 Cortex-M7 或带缓存的 RISC-V 处理器上，DMA 直接改写物理内存而绕过缓存，CPU 读取新字节前必须按缓存行（常见 32 或 64 字节）对齐并执行 `Invalidate`（失效缓存），或直接把 DMA 接收区划入非缓存段。

```c
/* 循环 DMA 场景下，HT / TC / IDLE 三个中断统一调用的写指针更新骨架 */
#define RX_BUF_SIZE 1024u /* 必须为 2 的幂次 */

static uint8_t  rx_dma_buf[RX_BUF_SIZE]; /* 带 DCache 平台需对齐缓存行或放非缓存区 */
static volatile uint32_t rx_head = 0u;   /* 仅中断路径更新（生产者） */
static volatile uint32_t rx_tail = 0u;   /* 仅任务路径更新（消费者） */

void uart_rx_event_update(uint32_t dma_remaining)
{
    uint32_t cur_pos = RX_BUF_SIZE - dma_remaining;
    if (cur_pos == RX_BUF_SIZE) {
        cur_pos = 0u;
    }
    /* 若带 DCache，消费者读取前须对 [rx_tail, cur_pos) 区间执行 Invalidate */
    rx_head = cur_pos;
    /* 释放信号量或任务通知，不在中断里做协议解析 */
}
```

遇到收数异常时，可按以下决策树迅速切分故障层（图 3）：

```mermaid
flowchart TD
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    S["现象：高波特率串口丢字节或读到旧数据"]:::blue --> Q1{"读外设状态寄存器<br/>是否置位 ORE 溢出标志？"}:::amber
    Q1 -- "是" --> F1["DMA 未开启循环模式或<br/>高优先级中断长时间抢占总线"]:::red
    Q1 -- "否" --> Q2{"内存查看器有新数据<br/>但 CPU 读出旧值？"}:::amber
    Q2 -- "是" --> F2["DCache 一致性缺失：<br/>补齐缓存行对齐与 Invalidate"]:::red
    Q2 -- "否" --> Q3{"连续发长包时<br/>首尾错位或中间断层？"}:::amber
    Q3 -- "是" --> F3["补齐 HT/TC 半满全满回调<br/>并调大 RingBuffer 容量"]:::teal
    Q3 -- "否" --> OK["检查应用层拆帧状态机<br/>粘包与半包边界处理"]:::green
```

## 不适用的情形

- **极低速、稀疏单字节指令交互**（例如 9600 bps 每秒仅收几个按键字节）：单字节中断开销微乎其微，强行引入循环 DMA 与多事件回调反而徒增调试复杂度。
- **需要多个并发任务同时写入或同时读取同一个 RingBuffer**：无锁 `head`/`tail` 模型仅适用于单生产者单消费者（SPSC）场景；多写或多读必须加互斥锁或改用实时操作系统（RTOS）消息队列。

## 参考资料

- STMicroelectronics — *AN4031: Using the STM32F2, STM32F4 and STM32F7 Series DMA controller*
- ARM — *Cortex-M7 Technical Reference Manual（Data Cache Maintenance & DMA Coherency）*
- 站内关联阅读：[《ICache 与 DCache 原理精讲：清缓存未按缓存行对齐的崩溃与数据污染》](/posts/2026/12/cache-basics-and-line-alignment-pitfalls)、[《RTOS 隐性优先级反转、总线抢占断联与防饿死调度治理》](/posts/2026/12/rtos-priority-inversion-and-starvation)
