---
title: "多模式控制的热切换钳位与安全急停防死锁"
short_title: "模式热切换钳位与急停防死锁"
date: "2026-12-26 09:30:00 +0800"
categories: [实时系统与架构]
layer: L2
tags: [状态机, 模式热切换, 安全急停, 故障诊断, 运动控制]
summary: "拆解运动控制系统中模式热切换引发的目标跳变与超限卡死，以及过度收紧启动门控导致的“静音急停死锁”，给出投影钳位与留痕急停的状态机设计准则。"
related:
  - dualcore-realtime-control-pitfalls
  - intermittent-fault-forensics
  - host-mcu-motor-end-to-end-bringup
---

# 多模式控制的热切换钳位与安全急停防死锁

::: tip 一句话结论
- **痛点**：控制系统常出现两类极端失效——模式热切换瞬间执行器猛然回零甩动，或使能后数秒无告警码却直接红灯急停死锁。
- **根因**：热切入口未对当前姿态做合法限位投影钳位；安全门控把**机械微回弹/跨核握手时序差**等同于硬故障，且急停锁存时未同步置位故障字。
- **解法**：热切换强制**“无值保持 + 限位投影 + NaN 拦截”**；安全急停严守**“可观测留痕 + 软容差与硬红线分离”**。
:::

---

## 一、模式热切换：如何避免甩动与超限卡死

当执行器在运行态从**位置控制模式**热切至**阻抗/力矩控制模式**时，若新模式默认从零位启动，会产生剧烈阶跃；若直接继承略超软限位的实测角度，又可能卡死在限位校验门控中（图 1）。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;

    H0["收到热切换指令<br/>(例如位控 -> 力控)"]:::blue --> H1{"当前反馈与目标<br/>为有限实数?"}:::amber
    H1 -- "NaN / Inf" --> H2["拒绝热切并上报<br/>非法数值故障码"]:::red
    H1 -- "有效" --> H3["读取当前实测姿态<br/>作为保持基线 (Hold)"]:::blue
    H3 --> H4["按软限位区间投影钳位<br/>[min_limit, max_limit]"]:::amber
    H4 --> H5["平滑交接控制权<br/>零阶跃进入新模式"]:::green
```

*图 1：模式热切换目标交接流水线。既拦截非数值污染，又消除自然回弹越界导致的交接卡死。*

三条核心边界：
1. **禁止冷启动回零套用热切换**：冷启动从失能进使能需要回零或轨迹过渡，但运行态热切必须锁定当前有效姿态作为初始目标。
2. **有限值投影钳位**：物理机构在机械止位附近常存在 0.5° 至 2° 的自然回弹；热切时将有限目标投影至软限位闭区间 `[min, max]` 内，可避免后续限位校验长期不通过。
3. **NaN / Inf 零容忍**：非数值输入绝不能被钳位吞掉，必须直接阻断切换并落盘对应错误码。

---

## 二、过度保护的反面教材：静音急停死锁

安全机制收得过紧，反而会在正常装机或轻度回弹时把整机锁死（图 2）。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;

    subgraph BAD["错误设计：硬锁存且无故障留痕"]
        direction TB
        B1["单轴起步回弹 -7.9°<br/>略超 -7.0° 软限位"]:::amber --> B2["等待 3 s 超时未就绪"]:::red
        B2 --> B3["直接调用急停锁存<br/>但故障字寄存器仍为 0"]:::red
        B3 --> B4["红灯常亮不可控<br/>现场无法判断原因"]:::red
    end

    subgraph GOOD["正确设计：分级容差 + 必留痕急停"]
        direction TB
        G1["起步门控设软容差<br/>(例如 ±10° 机械止位宽容)"]:::green --> G2["超出软容差或 NaN<br/>才判定严重零偏错位"]:::amber
        G2 --> G3["写入唯一故障位后再急停<br/>上位机直接显示具体轴与原因"]:::green
    end
```

*图 2：过严启动门控导致“静音急停死锁”与分级容差留痕设计的正反例对照。*

---

## 三、安全急停必须留痕的状态机与边界表

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    ST0["运行 / 使能等待"]:::blue --> ST1{"触发安全判据?"}:::amber
    ST1 -- "否" --> ST0
    ST1 -- "是" --> ST2["第一步：原子写入<br/>故障码 + 触发轴掩码"]:::teal
    ST2 --> ST3["第二步：关断功率级<br/>进入急停锁存态"]:::red
    ST3 --> ST4["第三步：显式清障指令<br/>且条件恢复后解锁"]:::green
```

*图 3：可观测急停状态机。任何调用急停的入口都必须先写清故障来源，杜绝“红灯但故障字全零”的盲区。*

三类启动与标定边界防呆速查：

| 场景 | 隐蔽失效模式 | 工程防呆判据 |
| --- | --- | --- |
| 起步限位门控 | 止位自然回弹 1° 触发急停死锁 | 区分小幅回弹软容差与大幅零偏错位红线 |
| 模式热切换 | 跨核就绪标志不同步引发超时 | 目标先经投影钳位，握手窗口与超时策略两端一致 |
| 标定观测器 | 观测器冻结导致零行程“秒成功” | 强制校验最小有效物理行程，拒绝静止值直接过关 |

---

## 四、可操作验证清单

1. **故障留痕静态断言**：审查所有调用急停锁存函数的入口，确保每次调用前均传入非零故障原因枚举，禁止出现无原因码急停路径。
2. **止位回弹注入测试**：人为将单轴置于软限位外侧 1° 至 2° 处执行上使能与模式热切换，验证平滑回拉至限位内且不触发误急停。
3. **大偏差与 NaN 拦截**：向启动门控注入超出软容差（例如 25° 错位）及 NaN 角度，确认立即拦截并上报精确故障位。
4. **最小行程防呆测试**：标定阶段固定编码器读数不变，验证系统超时报错而非误判标定通过。

---

## 五、不适用的情形

- **硬件级紧急物理切断回路（如独立安全继电器、STO 硬件直断）**：此类保护在微秒级由纯硬件切断电源，不依赖 MCU 软件写完故障字，软件侧应在断电后通过硬件电平回读补记诊断原因。
- **无机械限位缓冲的刚性撞击场景**：若越界 1° 即可造成结构损坏，起步软容差必须收窄至零，并改用机械零点传感器硬件联锁。

---

## 六、参考资料

1. **IEC 61508-3 (Functional Safety of E/E/PE Safety-Related Systems)** — 软件安全状态迁移、故障诊断覆盖率与可观测性要求。
2. **ISO 13849-1 (Safety of Machinery)** — 安全停机类别与故障锁存复位原则。
3. **CiA 402 (CANopen Device Profile for Drives and Motion Control)** — 驱动器状态机（Fault Reaction Active / Fault / Switch On Disabled）标准转换模型。
