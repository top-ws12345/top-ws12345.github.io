---
title: "非对称双核实时控制工程避险：输出权互斥、零位热同步、急停撤流与内存红线"
short_title: "双核实时控制工程避险"
date: "2026-12-19 14:10:00 +0800"
categories: [实时系统与架构]
layer: L2
series: "嵌入式核心实战深度专题"
series_order: 1
playbook_anchor: hw-safety
tags: [非对称双核, 实时控制, 急停撤流, 共享内存, 内存红线]
summary: "面向非对称双核执行器系统，拆解输出控制权互斥交接、运行时标定参数跨核热同步、双核急停撤流与陈旧数据熔断、无锁快照原子性以及实时核紧耦合内存红线预算。"
related:
  - dualcore-concurrency-and-memory-pitfalls
  - rtos-priority-inversion-and-starvation
  - host-mcu-motor-end-to-end-bringup
  - linker-and-memory
---

# 非对称双核实时控制工程避险：输出权互斥、零位热同步、急停撤流与内存红线

## 导读与层级定位

在非对称双核微控制器（AMP，Asymmetric Multiprocessing）架构中，常见分工是由**管理核（Core A）**承载 RTOS、以太网/USB 协议栈、参数存储与产线诊断，由**实时核（Core B）**承载 1 kHz 至 20 kHz 级别的闭环控制律与确定性采样。基础并发与缓存一致性原理可先参阅[《多核嵌入式系统的隐性失效模式》](/posts/2026/12/dualcore-concurrency-and-memory-pitfalls)与[《链接脚本与内存布局》](/posts/2026/11/linker-and-memory)；本文进一步聚焦**真实执行器闭环控制场景下最易引发物理失控的五类工程隐患**，给出可落地的状态机、内存契约与自动门禁。

```mermaid
flowchart LR
    subgraph CoreA["管理核 Core A（RTOS · 异步事件）"]
        NET["协议栈与上位机命令"]
        FAC["产线标定与直驱代理"]
        NVM["掉电参数与日志"]
        SAFEA["系统安全监控"]
    end

    subgraph SHM["非缓存共享内存 SHM（固定地址 · 版本号对齐）"]
        CMD["下行指令槽（SeqLock + 时间戳）"]
        CFG["热更新标定槽（Epoch 版本号）"]
        OWN["输出所有权仲裁槽（Owner + Ack）"]
        FB["上行反馈槽（绝对状态 + 故障位）"]
    end

    subgraph CoreB["实时核 Core B（裸机/高优中断 · 1 kHz+）"]
        ARB["单一所有者仲裁器"]
        LOOP["位置/力矩闭环控制律"]
        STALE["陈旧帧检测与撤流器"]
        DRV["执行器底层驱动"]
    end

    NET --> CMD
    FAC --> OWN
    NVM --> CFG
    SAFEA --> CMD
    CMD --> STALE
    CFG --> LOOP
    OWN --> ARB
    STALE --> LOOP
    ARB --> DRV
    LOOP --> ARB
    DRV --> FB
    FB --> NET
    FB --> SAFEA
```

---

## 一、输出控制权互斥：杜绝双核“争抢执行器”

### 1.1 失效机理

量产设备往往存在两类互斥控制路径：正常运行时的**闭环控制路径**（由实时核 Core B 按周期计算并输出电流或目标力矩），以及产线调试或零位标定时的**工厂直驱路径**（由管理核 Core A 直接下发开环百分比电流或点动指令）。

如果未在驱动边界强制落实**单一所有者（Single-Owner）**原则，仅依靠软约定“切模式后停发周期包”，极易出现以下竞态：

- Core A 在 Core B 尚未退出控制周期时向同一硬件外设（如 UART/SPI 电机总线）写入帧，造成总线帧交错、校验失败或执行器收到拼凑指令。
- 标定异常中断（如上位机断网）后，Core A 未归还权限或未先撤流，Core B 恢复运行瞬间按旧目标位置猛冲。

### 1.2 握手式权限交接状态机

控制权切换必须经过“**请求暂停 → 实时核撤流归零 → 实时核释放锁并置位应答 → 管理核接管**”四步确认，且设置双向租约超时（Lease Timeout）：若工厂直驱在约定窗口（例如教学示例 100 ms）内未续约，管理核自动撤流并将所有权交还安全停机态。

```mermaid
stateDiagram-v2
    [*] --> CORE_B_CTRL: 上电自检完成
    CORE_B_CTRL --> HANDOFF_TO_A: 收到直驱请求（Core A 置 Request）
    HANDOFF_TO_A --> CORE_A_DIRECT: Core B 撤流为 0 且发送 Ack
    HANDOFF_TO_A --> SAFE_STOP: 等待超时或急停触发
    CORE_A_DIRECT --> CORE_A_DIRECT: 周期续约（小于 100 ms）
    CORE_A_DIRECT --> HANDOFF_TO_B: 主动退出直驱或续约超时
    HANDOFF_TO_B --> SAFE_STOP: Core A 撤流归零并释放总线
    SAFE_STOP --> CORE_B_CTRL: 上位机显式清障并重新使能
```

> **设计硬约束**：任何时刻只允许一个核直接触碰执行器发送寄存器；若物理总线仅挂在 Core B 侧，则 Core A 的直驱指令必须降级为共享内存中的“直驱目标值”，由 Core B 仲裁器在统一发送点单线程发出，从硬件层面消除并发写总线可能。

---

## 二、运行时零位与标定参数的热同步及状态回流

### 2.1 常见断层

很多系统仅在启动阶段将非易失存储器中的零位偏置、限位包络与比例系数拷贝一次到 Core B。当产线在不重启的情况下重新写入零位（例如动态更新辅助零点或标定斜率）时，容易发生两类隐蔽不一致：

1. **下行断层**：Core A 更新了本地缓存与 Flash，但未携带递增版本号（`cfg_epoch`）通知 Core B，导致 Core B 仍沿用旧零位运行，重启前后行为分裂。
2. **上行回流缺失**：Core B 内部已根据编码器与零位算出真实的绝对机械角，却未将其通过共享内存回流至 Core A，导致上位机监控、诊断对象字典与安全限位判定看到的仍是未校准原值或过时快照。

### 2.2 Epoch 版本化热同步协议

| 共享字段 | 写入方 | 读取方 | 工程约束 |
| :--- | :--- | :--- | :--- |
| `cfg_epoch` | Core A | Core B | 每次标定或参数变更严格加 1，先写载荷、加内存屏障后再递增 |
| `cfg_payload` | Core A | Core B | 零位偏置、软限位、力矩上限等打包为定长 POD 结构体并附 CRC32 |
| `applied_epoch` | Core B | Core A | Core B 在控制周期安全边界生效后回写，Core A 轮询确认一致才向主机返回成功 |
| `abs_pos_fb[]` | Core B | Core A | 每周期固定回流校准后的绝对位置、速度、电流与通道健康位 |

**安全生效窗口**：零位或坐标系参数**禁止在闭环使能且处于运动状态时直接热替换**，Core B 检测到 `cfg_epoch != applied_epoch` 时，仅允许在失能态或零速静态窗口完成切换并同步更新目标跟踪初值，防止位置阶跃引发瞬间大电流冲击。

---

## 三、双核急停撤流、陈旧数据熔断与看门狗协同

在多核系统中，“Core A 卡死而 Core B 仍在忠实执行最后一条目标指令”是最危险的失效场景之一。单靠 Core A 触发软件停机远远不够，必须建立**跨核双向心跳 + 独立陈旧熔断 + 硬件看门狗兜底**的三重防线。

```mermaid
sequenceDiagram
    participant Host as 上位机/安全按键
    participant CoreA as 管理核 Core A
    participant SHM as 共享内存监控区
    participant CoreB as 实时核 Core B
    participant WDG as 硬件看门狗/功率级

    Host->>CoreA: 触发急停 或 上位机断联
    CoreA->>SHM: 置位 ESTOP_FLAG（最高优先级）
    alt 正常响应路径
        CoreB->>SHM: 周期首部读取 ESTOP_FLAG
        CoreB->>WDG: 1 周期内输出电流清零并关闭使能
        CoreB->>SHM: 回写 STATE_SAFE_STOP
    else Core A 死锁或共享内存断更
        CoreB->>SHM: 检查 coreA_hb_ms 超过陈旧阈值
        CoreB->>WDG: 触发本地陈旧熔断（立即撤流归零）
        CoreB->>SHM: 记录 FAULT_IPC_STALE
    else Core B 跑飞或中断锁死
        WDG->>WDG: 硬件看门狗超时未喂狗
        WDG-->>WDG: 强制硬件复位并拉低功率输出使能
    end
```

### 3.1 关键时间常数定量关系（教学示例）

设定各超时阈值时，必须保持严格的不等式层级，避免正常抖动触发误保护，同时保证危险窗口可控：

```text
T_ctrl_period  <  T_ipc_stale  <  T_host_timeout  <  T_hw_wdg
示例取值：
  实时控制周期     T_ctrl_period   =   1 ms
  核间心跳陈旧阈值  T_ipc_stale     =  20 ms（连续 20 个控制周期无更新即撤流）
  上位机指令超时    T_host_timeout  = 100 ms（断更即平滑或立即撤流）
  硬件看门狗窗口    T_hw_wdg        = 250 ms（任一核心失活由硬件强制复位）
```

> **喂狗纪律**：严禁在定时器中断里无条件喂硬件看门狗。应采用“双核投票喂狗”策略：主循环健康位与实时核控制周期计数器同时递增，监控任务才执行一次喂狗；一旦任一核卡死，硬件看门狗在设定窗口内必定动作。相关上板安全验收可对照[《上板测试安全检查表》](/playbooks#hw-safety)。

---

## 四、共享内存无锁快照：SeqLock 原子性边界

当 Core B 正在更新包含 16 个通道位置、速度、电流与时间戳的 128 字节反馈结构体，而 Core A 恰好在此时读取，即使关闭了 Data Cache，普通结构体拷贝仍会产生**半新半旧撕裂数据（Torn Read）**。

### 4.1 轻量 SeqLock 实现要点

在单写者（Core B）、单/多读者（Core A）场景下，SeqLock 无需硬件自旋锁，也不会阻塞实时核：

```c
/* 写者（Core B 实时周期末尾调用，永不阻塞） */
void shm_fb_publish(volatile shm_fb_slot_t *slot, const fb_data_t *src)
{
    uint32_t seq = slot->seq;
    slot->seq = seq + 1U;           /* 变为奇数：写入中 */
    __DMB();                        /* 写屏障：确保序号先于载荷可见 */
    slot->payload = *src;
    __DMB();                        /* 写屏障：确保载荷先于完成序号可见 */
    slot->seq = seq + 2U;           /* 变为偶数：快照完整 */
}

/* 读者（Core A 任务调用，带有限重试上限防活锁） */
bool shm_fb_read(const volatile shm_fb_slot_t *slot, fb_data_t *dst)
{
    for (uint32_t retry = 0U; retry < 4U; ++retry)
    {
        uint32_t s1 = slot->seq;
        if ((s1 & 1U) != 0U) { continue; }   /* 正在写入，立即重试 */
        __DMB();
        *dst = slot->payload;
        __DMB();
        if (s1 == slot->seq) { return true; } /* 读写期间无并发修改 */
    }
    return false;
}
```

- **单向实时性保证**：Core B 写者永远不会被 Core A 读者阻塞，避免管理核抢占导致实时控制抖动（调度隔离细节见[《RTOS 隐性优先级反转与防饿死调度》](/posts/2026/12/rtos-priority-inversion-and-starvation)）。
- **Cache 一致性前提**：共享内存区应优先通过 MPU/PMP 配置为 `Non-Cacheable`，或按完整 Cache Line（常见 32 B / 64 B）对齐并严格执行 Clean / Invalidate。

---

## 五、实时核紧耦合内存（ITCM/ILM）红线量化与自动门禁

实时核为了保证确定性零等待取指，常将核心代码与向量表放入容量极小的紧耦合指令存储器（ITCM / ILM，常见仅 64 KiB 至 256 KiB）。在迭代开发中，无意引入的 `printf` 格式化库、双精度软浮点（`double` 隐式提升）或庞大的查找表，往往会瞬间击穿内存红线。

```mermaid
flowchart TD
    ELF["实时核编译产物 ELF / MAP"] --> PARSE["静态解析脚本（按目标文件统计 .text/.rodata/.bss）"]
    PARSE --> BUDGET{"是否超过分段红线预算？"}
    BUDGET -- "超出红线（如使用率 > 85%）" --> FAIL["构建门禁拦截 + 输出 Top 10 膨胀符号清单"]
    BUDGET -- "在安全预算内" --> REPORT["生成内存占用趋势报告与符号归属表"]
    FAIL --> ACTION["专项瘦身：去除 double 隐式转换 / 剥离日志格式化 / 冷路径迁出紧耦合区"]
```

### 5.1 常见隐性膨胀源与治理对策

| 隐性膨胀来源 | 典型开销（示例量级） | 工程治理手段 |
| :--- | :--- | :--- |
| 浮点常量漏写 `f` 后缀触发双精度库 | +8 KiB 至 +20 KiB | 开启编译器 `-Wdouble-promotion` 并设为报错 |
| 实时核内引入 `snprintf` / `sscanf` | +12 KiB 至 +30 KiB | 严禁实时核做字符串格式化，日志只写二进制事件码至共享环 |
| 大型诊断/标定初始化表留在热区 | +4 KiB 至 +16 KiB | 通过链接段属性将低频初始化函数迁至普通 SRAM 或 XIP 区 |
| 跨模块误拉入通用工具库全量目标文件 | 不定 | 编译开启 `-ffunction-sections -fdata-sections` 与链接 `--gc-sections` |

将上述静态内存报告接入构建流水线（参考[《固件工程的机器化约束》](/posts/2026/12/firmware-engineering-guardrails)），即可在代码合入前自动阻断内存膨胀，而非等到量产前夕才被迫重写算法。

---

## 六、可操作验证清单

1. **权限互斥故障注入**：在主机侧模拟 Core B 运行期间 Core A 发起直驱请求、以及直驱中途断联超过 100 ms，断言总线写冲突计数为 0 且输出自动归零（测试方法见[《把嵌入式 C 搬到电脑上测》](/posts/2026/11/host-side-testing)）。
2. **零位热同步回归**：运行时下发新零位并校验 `applied_epoch == cfg_epoch`；在使能运动态下发零位变更时，验证实时核拒绝热生效并返回显式错误码。
3. **陈旧熔断实测**：调试器人为挂起 Core A，使用示波器或逻辑分析仪测量从 Core A 停止更新心跳到功率输出撤流为 0 的物理延迟，确认小于 `T_ipc_stale + 2 * T_ctrl_period`。
4. **内存红线检查**：每次修改实时核代码后自动运行段占用统计脚本，核对 ITCM/ILM 使用率留足至少 15% 演进余量。

---

## 不适用的情形

- **单核轻载控制场景**：若控制频率低于 200 Hz 且无高吞吐网络/视觉并发，引入非对称双核反而会徒增 IPC、调试与构建复杂度，单核 RTOS 分层即可满足要求。
- **需要严格全系统对称负载均衡的通用计算平台**：此类场景更适合 SMP 调度而非本文讨论的 AMP 硬隔离分工。
- **安全完整性等级要求硬件冗余锁步（Lockstep）的系统**：本文软件双核协同与看门狗机制不能替代 ISO 26262 ASIL-D 或 IEC 61508 SIL-3 要求的硬件安全岛与双通道独立断电回路。

---

## 参考资料

- ARM Architecture Reference Manual — Memory Barriers & Shareability Attributes（`DMB`/`DSB` 语义与非缓存内存模型）
- RISC-V Unprivileged ISA Specification — RVWMO 内存一致性模型与 `fence` 指令约束
- Lamport, L. *Concurrent Reading and Writing*, Communications of the ACM（无锁序号快照 SeqLock 理论基础）
- 站内关联阅读：[《多核嵌入式系统的隐性失效模式》](/posts/2026/12/dualcore-concurrency-and-memory-pitfalls)、[《上位机—MCU—电机全链路打通指南》](/posts/2026/12/host-mcu-motor-end-to-end-bringup)、[《RTOS 隐性优先级反转与防饿死调度》](/posts/2026/12/rtos-priority-inversion-and-starvation)
