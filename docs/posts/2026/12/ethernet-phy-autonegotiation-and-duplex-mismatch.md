---
title: "以太网 PHY 自协商科普：网口灯亮却卡成幻灯片，为何绝不能单边写死百兆全双工"
short_title: "以太网 PHY 自协商原理与双工不匹配"
date: "2026-12-30 15:26:00 +0800"
categories: [通信与协议]
layer: L3
tags: [以太网, PHY芯片, 自协商, 双工不匹配, MDIO, IEEE802.3]
summary: "从网口绿灯常亮、Ping 通正常却在大流量时严重丢包的经典现象切入，用通俗视角拆解以太网 PHY 快速链路脉冲（FLP）、并行检测回退半双工酿成双工不匹配的完整机理，并给出基于 IEEE 802.3 标准寄存器 ANAR 与 ANLPAR 的跨芯片通用驱动写法。"
related:
  - canfd-basics
  - struct-alignment-padding-and-serialization
  - spi-cs-glitch-and-gpio-registers
---

# 以太网 PHY 自协商科普：网口灯亮却卡成幻灯片，为何绝不能单边写死百兆全双工

::: tip 一句话结论
- **痛点**：板子插上网线，网口绿灯稳稳亮着，`ping` 延迟也不到 1 毫秒，可只要一传图像、文件或高频控制帧，网速立刻掉到几十 KB/s，丢包率直线飙升。
- **根因**：一端被人工强行写死了“100M 全双工”并关闭自协商，另一端仍处于自协商模式；收不到能力脉冲的自协商端只能靠“并行检测”猜出 100M 速率，却按 IEEE 802.3 标准安全兜底回退成了**半双工**，最终酿成经典的双工不匹配（Duplex Mismatch）。
- **解法**：链路两端统一保持自协商开启（如确需强制，必须两端同时强制）；在嵌入式驱动里，不再写死速率或硬读某家 PHY 的私有扩展寄存器，而是通过标准 MDIO 寄存器取 **`ANAR & ANLPAR` 交集**动态裁决，并同步写入 MAC。
:::

---

## 一、先看一个经典现场：灯亮、能 Ping，怎么一干活就卡死？

在调试带网口的单片机或工业主板时，很多人都遇过这个让人摸不着头脑的现象：

网线一插，Link 灯立刻亮了；在电脑上 `ping` 设备，四发四中、延迟不到 1 毫秒，看起来稳如磐石。可一跑大包收发或视频流，传输立刻卡成幻灯片，抓包能看到密密麻麻的 TCP 重传。

很多人第一反应是怀疑网线接触不良、硬件阻抗没做好，或者协议栈缓存太小。其实在排查硬件之前，最该先看一眼链路两端的**速率与双工模式**——十有八九，你撞上了以太网领域最经典的隐蔽故障：**双工不匹配**。

要彻底看懂它为什么会发生，先花两分钟看明白网线插上后的前几百毫秒，两颗物理层芯片（PHY）到底在干什么。

---

## 二、硬件是怎么“谈妥”速率的？从 NLP 到 FLP 脉冲

插上网线后，你的主控 CPU 还没来得及发任何一个 IP 包，两端的 PHY 芯片就已经自己在物理层悄悄完成了一场“握手谈判”，这就是 **IEEE 802.3u（Clause 28）定义的自协商（Auto-Negotiation）**。

理解它只需要记住两个脉冲名字：

1. **老式 10M 时代的 NLP（Normal Link Pulse，普通链路脉冲）**：每隔 16 毫秒在线上发一个孤零零的短脉冲。它只表达一句话——“我通着电，网线没断”，不携带任何速率或双工信息。
2. **自协商时代的 FLP（Fast Link Pulse，快速链路脉冲突发）**：聪明之处在于向下兼容。PHY 把原来那一个脉冲的位置，替换成一串排得整整齐齐的 **33 个脉冲槽位**：
   - **17 个奇数位**永远发出脉冲，用来当节拍器（同步时钟）；
   - **16 个偶数位**用来传数据，有脉冲代表 `1`，没脉冲代表 `0`。

这 16 个数据位拼在一起，就是一张 **16 位能力名片（Link Code Word，LCW）**，上面清清楚楚印着“我支持 100M 全双工、100M 半双工、10M 全双工、流控……”。

两端 PHY 互相交换完名片后，各自把自己的名片（存在寄存器 **`ANAR`**）和收到的对方名片（存在寄存器 **`ANLPAR`**）做一次**按位与（AND）交集**，然后按 IEEE 802.3 写死的铁律——**“速率越高越优先，同速率下全双工优先于半双工”**——不偏不倚选出共同支持的最高档位，瞬间完成建链（图 1）。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;

    A["设备 A 的 PHY<br/>本端能力写入 ANAR"]:::purple
    B["设备 B 的 PHY<br/>本端能力写入 ANAR"]:::purple
    FLP["双绞线互发 FLP 脉冲串<br/>交换 16 位能力名片 LCW"]:::blue
    AND["各自计算交集<br/>common = ANAR & ANLPAR"]:::amber
    PRIO["按标准优先级裁决<br/>100M全 > 100M半 > 10M全 > 10M半"]:::blue
    OK["两端锁定相同速率与双工<br/>Link Up 且同步给 MAC"]:::green

    A <--> FLP <--> B
    FLP --> AND --> PRIO --> OK
```

---

## 三、单边写死“100M 全双工”，为什么反而会酿成灾难？

既然自协商这么省心，为什么还有人去写死模式？很多工程师图省事，在单片机驱动里关掉自协商，直接强行配置 PHY 和 MAC 为 **100M 全双工**，心想：“现在的交换机和电脑都支持百兆全双工，我写死不就一步到位了吗？”

恰恰相反，只要对端（比如交换机或 PC 网卡）还默认开着自协商，这步操作就会立刻触发一条连锁反应：

1. **强制端闭嘴不发名片**：设备 A 关掉自协商强设 100M 全双工后，按照标准，它**不再发送 FLP 能力脉冲**，只在线路上发 100M 的物理空闲码流。
2. **自协商端启动“并行检测（Parallel Detection）”**：交换机 B 苦等不到 FLP 名片，判定对面是一台不支持自协商的老设备。为了还能连通，B 只能靠识别线缆上的物理信号特征，猜出对面的速率是 100M。
3. **猜不出双工，只能回退半双工**：物理空闲码流里根本不带双工信息。IEEE 802.3 规定：只要没通过 FLP 明确谈妥双工，并行检测端**一律安全回退到半双工（Half-Duplex）**。

灾难就此形成（图 2）：**A 坚信自己是全双工，B 坚信自己是半双工**。

- **小流量 `ping` 为什么能过？** 因为一问一答的回合制流量很稀疏，A 说话时 B 正好在听，双方很少撞在一起，所以网口灯常亮、`ping` 几乎不丢包，极具迷惑性。
- **大流量为什么雪崩？** 全双工的 A 可以一边收一边随时发，根本不管线忙不忙；而半双工的 B 必须遵守 **CSMA/CD（先听后说、边说边听）** 规矩。只要 B 正在发包时撞上 A 传来的数据，B 立刻判定“发生碰撞”，当场掐断自己发到一半的残帧并退避重传。结果 A 收到一堆支离破碎的错帧（**FCS / CRC 错误**），B 侧记下大量**迟到冲突（Late Collision）**，有效吞吐断崖式暴跌。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;

    subgraph BAD["错误组合：A 端强制 100M 全双工 + B 端自协商"]
        M1["A 停止发 FLP 名片<br/>直接按全双工随时收发"]:::red
        M2["B 收不到 FLP 触发并行检测<br/>认出 100M 但回退半双工"]:::amber
        M3["并发收发疯狂撞车<br/>A 报 FCS 错帧，B 报迟到冲突"]:::red
        M1 --> M2 --> M3
    end

    subgraph GOOD["正确组合：两端统一开自协商（或两端同时强制）"]
        G1["两端互发 FLP 交换能力<br/>千兆及以上更强制依赖自协商"]:::green
        G2["一致锁定 100M / 1000M 全双工<br/>满速双向并发零冲突"]:::green
        G1 --> G2
    end
```

把四种配置组合记在一张表里，现场一眼就能避开：

| 设备 A 配置 | 设备 B 配置 | 最终协商结果 | 链路表现 |
| --- | --- | --- | --- |
| 自协商 | 自协商 | 双方最高共支持全双工 | **推荐做法**，稳定满速 |
| 强制 100M 全双工 | 自协商 | A 全双工 / B 并行检测回退半双工 | **典型灾难**：灯亮能 Ping，大流量雪崩 |
| 强制 100M 半双工 | 自协商 | 双方 100M 半双工 | 能通，但带宽折半且存在正常碰撞 |
| 强制 100M 全双工 | 强制 100M 全双工 | 双方 100M 全双工 | 可用，但易维护失误；千兆（1000BASE-T）标准不支持关闭自协商 |

> 补充一句：到了 **1000BASE-T（千兆电口）**，IEEE 802.3ab 直接规定**必须开启自协商**——因为千兆不仅要谈速率双工，还必须在物理层谈妥谁当主时钟（Master）、谁当从时钟（Slave）来同步四对双绞线的回波抵消，强关自协商甚至连 Link 都起不来。

---

## 四、嵌入式驱动怎么写才通用？标准 4 个寄存器走天下

明白了物理层机制，再回头看嵌入式 MCU 的以太网驱动。很多现成例程图省事，会去读某款 PHY 芯片（比如某型号 0x1F 号扩展寄存器）里厂商自定义的“速率/双工汇总位”。这种写法虽然少写两行代码，但只要换一颗兼容或国产替代 PHY，扩展寄存器地址和位定义全变，驱动马上误判速率，导致 MAC 与 PHY 节奏对不上、收发全乱码。

其实 IEEE 802.3（Clause 22）早已为**全行业所有以太网 PHY** 统一了前几个标准管理寄存器（通过 MDIO/MDC 总线读写），完全不需要碰私有寄存器：

| 寄存器号 | 标准简称 | 作用（一句话看懂） | 工程读取注意 |
| --- | --- | --- | --- |
| `0` (`0x00`) | `BMCR` | 基本控制寄存器（软复位、开关/重启自协商） | 设 bit12 开启自协商，bit9 触发重新协商 |
| `1` (`0x01`) | `BMSR` | 基本状态寄存器（Link 通断、自协商完成标志） | **bit2 Link 状态带低电平锁存，必须连读两次取第二次** |
| `4` (`0x04`) | `ANAR` | 本端宣告寄存器（我告诉对方我支持哪些模式） | bit8=100F, bit7=100H, bit6=10F, bit5=10H |
| `5` (`0x05`) | `ANLPAR` | 对端能力寄存器（我收到的对方 FLP 名片内容） | 与 `ANAR` 位定义完全一一对应 |

在轮询或中断确认 `BMSR` 里“Link Up 且自协商完成（bit2 与 bit5 均为 1）”后，用下面这十几行标准逻辑就能算出当前真实速率与双工，**换任何品牌的百兆 PHY 都不用改一行代码**（若是千兆 PHY，只需在此之前先比对标准寄存器 9 与寄存器 10 的千兆全/半双工位）：

```c
uint16_t bmsr   = phy_read(phy_addr, 0x01); /* 第一次读清掉历史掉线锁存 */
bmsr            = phy_read(phy_addr, 0x01); /* 第二次读才是当前真实状态 */
if (!(bmsr & (1u << 2)) || !(bmsr & (1u << 5))) {
    return LINK_DOWN;
}

uint16_t anar   = phy_read(phy_addr, 0x04); /* 本端宣告能力 */
uint16_t anlpar = phy_read(phy_addr, 0x05); /* 对端宣告能力 */
uint16_t common = anar & anlpar;            /* 双方能力交集 */

/* 严格按 IEEE 802.3 优先级从高到低裁决，再同步配置 MAC */
if      (common & (1u << 8)) { mac_set_mode(SPEED_100M, DUPLEX_FULL); }
else if (common & (1u << 7)) { mac_set_mode(SPEED_100M, DUPLEX_HALF); }
else if (common & (1u << 6)) { mac_set_mode(SPEED_10M,  DUPLEX_FULL); }
else                         { mac_set_mode(SPEED_10M,  DUPLEX_HALF); }
```

注意一个很容易漏掉的细节：**PHY 自己协商出结果后，并不会自动改写 MCU 内部 MAC 外设的寄存器**。驱动层必须在检测到 Link Up（或网线重插）后，主动把裁决出来的速率和双工模式写进 MCU 的 MAC 配置寄存器，否则 PHY 跑在 10M、MAC 还按 100M 发时钟，一样会全盘丢包。

```mermaid
flowchart TD
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    Q0["现象：灯亮能 Ping，大流量丢包卡顿"]:::amber --> Q1["分别读取两端的 PHY 寄存器<br/>确认 BMCR 是否均开启自协商"]:::teal
    Q1 --> Q2{"是否一端强制、<br/>另一端自协商？"}:::blue
    Q2 -- "是" --> F1["典型双工不匹配<br/>改为两端同时开启自协商"]:::green
    Q2 -- "否" --> Q3["对比 ANAR & ANLPAR 裁决值<br/>与 MCU 内部 MAC 寄存器配置"]:::teal
    Q3 --> Q4{"MAC 与 PHY<br/>速率双工一致？"}:::blue
    Q4 -- "否" --> F2["驱动未同步或误读私有寄存器<br/>改用标准寄存器动态写回 MAC"]:::green
    Q4 -- "是" --> F3["继续检查 RMII/MII 时钟相位、<br/>网线衰减与 MAC 错帧统计"]:::red
```

落地后建议用 3 条板级动作快速验收：
- **百兆与十兆切换测试**：把对端电脑网卡或管理交换机分别切到“自动协商”与“10M 全双工 / 100M 全双工（配合自协商限速宣告）”，确认 MCU 驱动通过 `ANAR & ANLPAR` 正确识别并同步更新 MAC，双向 `iperf` 吞吐无掉速。
- **热插拔回归**：运行中拔掉网线 3 秒再插回，验证 `BMSR` 两次读取能可靠捕获掉线与重连事件并重新同步 MAC。
- **错帧零增长核查**：满载连续打流 60 秒，查看 MAC 层的 FCS/CRC 错帧计数器与冲突计数器，确认均保持为 `0`。

---

## 五、不适用的情形

- **无 PHY 芯片的 MAC-to-MAC 直连（固定链路 Fixed-Link）**：板上两颗处理器或处理器与交换芯片之间不经过双绞线 PHY，而是通过 RMII/RGMII/SGMII 直接对接时，不存在 FLP 脉冲交换，此时两端必须在软件中显式配置为一致的固定速率与全双工模式。
- **光口（SFP / 1000BASE-X）场景**：光纤接口不使用双绞线的 FLP 电脉冲，而是采用 8B/10B 编码层的 Clause 37 自协商，寄存器与排错侧重点与铜口 10/100/1000BASE-T 不同。
- **极特殊工业老旧设备**：若现场对接几十年前不支持自协商、且物理层被焊死为固定速率全双工的遗留仪表，才应在严格留档的前提下把对端同步手动强制为完全一致的速率与全双工。

---

## 六、参考资料

- IEEE Std 802.3: *Clause 22 (MII Management Interface Registers)* and *Clause 28 (Physical Layer Link Signaling for 10/100/1000 Mbps Auto-Negotiation)*.
- Texas Instruments Application Report (SNLA028): *DP83848 / Ethernet PHY Auto-Negotiation and Parallel Detection Explained*.
- Cisco Networking Technical Note: *Troubleshooting Ethernet Duplex Mismatch and Collision Counters*.
