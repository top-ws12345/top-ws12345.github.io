---
title: "A/B 分区固件试运行与看门狗自动回滚状态机"
short_title: "A/B 固件试运行与自动回滚"
date: "2026-12-26 09:10:00 +0800"
categories: [存储与可靠性]
layer: L1
tags: [Bootloader, A/B分区, OTA, 自动回滚, AES加密]
summary: "用三张彩色流程图拆解二级 Bootloader 的 A/B 试运行计数、看门狗防变砖回滚状态机与加密固件头校验边界，三分钟建立掉电安全 OTA 的最小可行模型。"
related:
  - ab-flash-param
  - mcu-cold-boot-and-memory-relocation
  - linker-and-memory
---

# A/B 分区固件试运行与看门狗自动回滚状态机

::: tip 一句话结论
- **痛点**：远程空中升级（OTA，Over-The-Air）最危险的失效不是“传错字节”，而是**校验通过但新固件启动即死机**。
- **根因**：仅依赖写前循环冗余校验（CRC32）只能防传输损坏，无法拦截逻辑死循环、外设初始化挂死或中断向量错配。
- **解法**：二级引导程序（Secondary Bootloader）采用 **A/B 双槽 + 试运行确认位 + 看门狗限次自动回滚**，把“可运行”作为切槽生效的最终判据。
:::

---

## 一、加密升级包与 A/B 写槽全景

量产固件升级通常把**离线打包加密**与**片上双槽切换**解耦，确保新固件写入期间不破坏当前可运行镜像（图 1）。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    B1["构建脚本<br/>注入版本与元数据头"]:::teal --> B2["AES-256-CBC 加密<br/>生成固件升级包"]:::blue
    B2 --> B3["通信链路分块下发<br/>实时解密并核对块校验"]:::blue
    B3 --> B4["写入 Flash 非活动槽<br/>(例如 Slot B)"]:::purple
    B4 --> B5["校验整包哈希/CRC32<br/>置位待试运行标志"]:::amber
    B5 --> B6["系统复位交由<br/>二级 Bootloader 裁决"]:::green
```

*图 1：加密升级包从构建到落盘非活动槽的端到端链路。正在运行的 Slot A 在传输与擦写全程保持只读。*

三个关键设计转折点：
1. **元数据自动注入**：构建脚本在打包阶段自动提取版本号、镜像长度与哈希写入固定固件头，避免手工维护版本导致与运行态失配。
2. **全程不动活动槽**：升级会话无论在任意分块断线或掉电，旧活动槽完好无损，重启直接按原镜像恢复。
3. **标志后置提交**：只有整包长度、头部魔数与完整校验全部通过后，才向引导元数据区写入“待试运行（Pending）”状态。

---

## 二、试运行与看门狗自动回滚状态机

仅靠一次跳转成功不足以证明新固件健康，必须引入**试运行窗口（Trial Window）**与**独立硬件看门狗（WDT）**联动（图 2）。

```mermaid
flowchart TB
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;

    S0["上电进入二级 Bootloader<br/>读取 A/B 元数据与试运行计数"]:::purple --> S1{"存在待试运行槽<br/>且重试次数未耗尽?"}:::amber
    S1 -- "否" --> S2["加载已确认健康槽<br/>(Confirmed Active)"]:::blue
    S1 -- "是" --> S3["试运行计数 +1 落盘<br/>开启硬件看门狗并跳转新槽"]:::amber
    S3 --> S4{"新固件完成自检<br/>并主动写确认位?"}:::amber
    S4 -- "是 (通信与主循环正常)" --> S5["标记新槽 Confirmed<br/>永久切换生效"]:::green
    S4 -- "否 (崩溃/死锁触发 WDT 复位)" --> S6{"试运行计数 >= 上限<br/>(例如 3 次)?"}:::red
    S6 -- "未达上限" --> S0
    S6 -- "已达上限" --> S7["拉黑故障新槽<br/>自动回滚旧健康槽"]:::red
    S7 --> S2
```

*图 2：A/B 槽位试运行与限次自动回滚状态机。先递增计数落盘再跳转，确保新固件在首条指令崩溃也能被 Bootloader 感知。*

---

## 三、正反例对照与元数据字段速查

```mermaid
flowchart LR
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;

    subgraph BAD["错误设计：校验通过即永久切槽"]
        direction TB
        E1["新槽 CRC32 校验通过"]:::red --> E2["立即覆盖活动槽指针"]:::red
        E2 --> E3["新固件外设死锁触发复位<br/>无限重启无法远程恢复"]:::red
    end

    subgraph GOOD["正确设计：先记数试运行再转正"]
        direction TB
        G1["先写 trial_cnt++ 并启 WDT"]:::green --> G2["新固件跑通通信与关键任务"]:::green
        G2 --> G3["应用层回写 confirmed 标志<br/>否则超次自动回滚旧槽"]:::green
    end
```

*图 3：立即切槽与试运行确认机制的故障后果对照。*

引导元数据核心字段与最小预算（示例值）：

| 字段 | 典型位宽 | 作用与防呆边界 |
| --- | --- | --- |
| `magic` / `header_ver` | 32 bit / 16 bit | 识别合法元数据块，兼容跨代分区结构演进 |
| `active_slot` / `pending_slot` | 8 bit × 2 | 分离“当前保底槽”与“待试运行槽”，互不覆盖 |
| `trial_cnt` / `max_trials` | 8 bit × 2 | 跳转前递增落盘，通常设为 2 至 3 次防止单次供电抖动误回滚 |
| `confirm_flag` / `meta_crc32` | 32 bit × 2 | 应用自检通过后最后写入，单页双备份防更新瞬间掉电 |

以 512 KB 示例应用镜像、单次擦写与校验耗时估算，总切换停机时间约为：

```text
T_boot_switch = T_meta_read (1 ms) + T_sha_or_crc (8 ms) + T_ram_copy (15 ms) ≈ 24 ms
```

---

## 四、可操作验证清单

1. **首拍崩溃注入**：向非活动槽写入头部合法但入口指令为死循环的测试镜像，观察是否连续触发 `max_trials` 次看门狗复位后自动回退旧槽并恢复通信。
2. **传输半途断电**：在写入进度 50% 时强制切断电源，重新上电确认旧槽正常启动且残留脏槽不会进入试运行流程。
3. **确认窗口边界验证**：刻意延迟应用层写入 `confirm_flag` 超过看门狗超时阈值，确认系统回滚而非误转正。
4. **版本号一致性核对**：确认打包脚本输出的固件头版本号与运行期上报版本号逐字节一致。

---

## 五、不适用的情形

- **片内 Flash 容量小于单镜像 2 倍的低成本 MCU**：无法划分完整 A/B 双应用槽，应改用单槽加极简常驻恢复模式（Recovery Bootloader）。
- **无硬件看门狗或外部复位监控的最小系统**：若死机后无法自动复位，试运行计数机制无法闭环，需外挂硬件看门狗芯片。

---

## 六、参考资料

1. **MCUboot Design Specification** — 镜像头布局、Swap/Overwrite 切槽语义、试运行确认与防回滚计数规范。
2. **NIST SP 800-38A** — AES-CBC 分组加密模式与初始向量（IV）填充标准。
3. **NIST SP 800-193 (Platform Firmware Resiliency Guidelines)** — 固件保护、检测与自动恢复设计准则。
