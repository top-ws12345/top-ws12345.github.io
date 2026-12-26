---
title: "CAN-FD 持续 Bus-Off 秒级定界：从错误计数到物理层二分排查"
short_title: "CAN-FD Bus-Off 秒级定界"
date: "2026-12-26 09:40:00 +0800"
categories: [通信与协议]
layer: L3
tags: [CAN-FD, Bus-Off, 故障排查, 错误计数器, 局部容错]
summary: "外设接上总线却通信无响应时，如何读取错误计数器与 Bus-Off 速率在十秒内切分软件协议与物理层根因，并避免局部离线节点拖垮整机状态机。"
related:
  - canfd-basics
  - crc8-escapes-and-false-alarms
  - intermittent-fault-forensics
---

# CAN-FD 持续 Bus-Off 秒级定界：从错误计数到物理层二分排查

::: tip 一句话结论
- **痛点**：新接入 CAN-FD 外设无任何应答，反复核对协议帧 ID 与解析代码耗时良久仍无进展。
- **根因**：控制器发送错误计数器（TEC）持续冲过 255 陷入**每秒数次的高频 Bus-Off 死循环**，根本问题在物理层而非应用协议。
- **解法**：优先读取控制器诊断状态与 Bus-Off 增长速率，**10 秒切分软硬件边界**，并用拔线二分法快速锁定故障段。
:::

---

## 一、CAN 节点错误态跃迁全景

CAN / CAN-FD 控制器内置硬件错误计数机制：发送失败一次 `TEC +8`，成功一次 `TEC -1`。一旦物理层无有效应答或电平锁死，节点会在毫秒级内跌入 Bus-Off（图 1）。

```mermaid
flowchart LR
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    E0["Error Active<br/>正常收发 (TEC < 128)"]:::green -- "连续出错<br/>TEC >= 128" --> E1["Error Passive<br/>被动错误 (128 <= TEC <= 255)"]:::amber
    E1 -- "继续出错<br/>TEC > 255" --> E2["Bus-Off<br/>脱离总线停止发送"]:::red
    E2 -- "自动恢复 / 软件重启<br/>等待 128×11 隐性位" --> E3["恢复后重发立刻再错<br/>形成高频 Bus-Off 死循环"]:::red
    E3 -. "诊断观测" .-> D1["Bus-Off 计数持续飙升<br/>(例如 1.5 s 增加 10+ 次)"]:::teal
```

*图 1：CAN 控制器错误态跃迁与高频 Bus-Off 死循环特征。*

三条定界判据：
1. **Bus-Off 计数持续飙升**：直接指向物理层或位时序硬错误（无需先怀疑应用层字段编解码）。
2. **TEC 停在 128 附近不进 Bus-Off**：多为单节点发帧无人应答（ACK Slot 无显性拉低，例如对端未上电或波特率配置不一致）。
3. **TEC/REC 全为 0 但收不到数据**：物理链路基本健康，此时才转入排查验收滤波器、帧 ID 与协议解析。

---

## 二、十秒定界与物理层二分排错决策树

面对持续高频 Bus-Off，按图 2 顺序执行硬件二分定位，通常 5 分钟内可锁定故障点。

```mermaid
flowchart TB
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    T0["读取控制器诊断<br/>Bus-Off 计数每秒暴涨"]:::teal --> T1["拔掉目标外设线束<br/>保留主控单端发送"]:::purple
    T1 --> T2{"Bus-Off 停止暴涨<br/>转为无 ACK (Error Passive)?"}:::amber
    T2 -- "否 (依然 Bus-Off)" --> T3["故障在主控板侧<br/>查板载收发器、终端电阻与 CANH/L 短路"]:::red
    T2 -- "是 (停止 Bus-Off)" --> T4["故障在外部线束或外设侧"]:::blue
    T4 --> T5["逐项核查外部三要素：<br/>1. CANH/CANL 反接或短地<br/>2. 供电/共地缺失致收发器显性锁死<br/>3. 仲裁/数据段波特率与采样点失配"]:::green
```

*图 2：高频 Bus-Off 物理层拔线二分排查决策树。*

物理层常见根因速查表：

| 物理层故障 | 万用表 / 示波器特征 | 典型 Bus-Off 表现 |
| --- | --- | --- |
| CANH / CANL 反接 | 静态差分正常，发帧极性倒置 | 接上即触发高频 Bus-Off |
| 总线显性锁死 / 短路 | 差分电压常驻大于 1.5 V 或对地短路 | 拔线前持续 Bus-Off，无法发任何帧 |
| 终端电阻缺失（120 Ω） | 断电测 CANH–CANL 为开路 | 低速偶通，高速数据段（5 Mbps）密集报错 |
| 数据段波特率/采样点错配 | 示波器位宽与主控配置不一致 | 仲裁段正常，切 BRS 高速段立刻出错 |

---

## 三、架构延伸：局部节点离线不能拖垮全局

现场调试时常出现“仅拔掉某一路未接入外设，却导致整机轮询变慢甚至全系统无法使能”。软件侧必须明确**局部容错**与**全局联锁**的边界（图 3）。

```mermaid
flowchart LR
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;

    subgraph BAD["错误耦合：单路超时阻塞全局"]
        direction TB
        B1["局部节点离线无应答"]:::red --> B2["同步阻塞重试拖慢主循环"]:::red
        B2 --> B3["连带超时误报全局零点/使能故障"]:::red
    end

    subgraph GOOD["正确隔离：在线掩码 + 异步降级"]
        direction TB
        G1["周期统计逐节点在线掩码"]:::green --> G2["离线节点退避低频探测<br/>零阻塞其余在线通道"]:::green
        G2 --> G3["仅关键安全轴离线才阻断使能<br/>非关键通道允许降级运行"]:::green
    end
```

*图 3：局部节点离线阻塞全局与异步降级隔离的正反例对照。*

---

## 四、可操作验证清单

1. **导出最小诊断快照**：固件常驻暴露 `bus_off_cnt`、`tec`、`rec` 与最后错误码（LEC），现场只需 1 条查询指令即可完成软硬件切分。
2. **断电测终端阻抗**：整机断电状态下测量 CANH 与 CANL 间电阻，标准双端 120 Ω 并联应落在 **55 Ω 至 65 Ω** 区间。
3. **单路拔线容错回归**：刻意断开单路非关键外设后执行整机使能，验证其余在线通道控制频率与响应时延不受拖累。

---

## 五、不适用的情形

- **纯软件虚拟总线或环回自测模式（Internal Loopback）**：硬件收发器与外部引脚被旁路，无法复现物理层 Bus-Off，必须接真实收发器与终端电阻验证。
- **必须满足全节点硬联锁的安规产线模式**：出厂终检或高危作业场景下，任何单节点缺失均需显式禁止使能，此时应通过配置开关关闭局部降级策略。

---

## 六、参考资料

1. **ISO 11898-1:2015** — CAN / CAN-FD 数据链路层错误界定、TEC/REC 增减规则与 Bus-Off 恢复规范。
2. **Bosch CAN with Flexible Data-Rate Specification (v1.0)** — 仲裁段与数据段双波特率切换（BRS）及采样点约束。
3. **TI Application Report SLLA270** — Controller Area Network Physical Layer Requirements（终端电阻、共模范围与故障波形分析）。
