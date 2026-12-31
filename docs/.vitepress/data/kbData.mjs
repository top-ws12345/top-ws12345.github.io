// 自动生成，请勿手改；运行 python scripts/gen_site_data.py 同步
export const SERIES_NAME = "嵌入式核心实战深度专题"

export const LAYERS = [
  {
    "layer": "L5",
    "id": "工程治理与 AI 研发",
    "slug": "engineering",
    "description": "机器化架构门禁、单一真相源离线 HTML 工程字典、可复用模块体系、上板安全规程与 AI Skill 工程化。",
    "readingOrder": "先建立机器化架构门禁与可复用工程底座，再构建零依赖离线 HTML 字典与 AI Skill 协同流水线。"
  },
  {
    "layer": "L4",
    "id": "调试与测试方法",
    "slug": "verification",
    "description": "偶发故障统计取证、观测扰动评估、硬件解耦接缝与主机侧原生单元测试。",
    "readingOrder": "先用主机侧测试隔离纯逻辑并拦截回归，再用统计取证模型攻克现场偶发问题。"
  },
  {
    "layer": "L3",
    "id": "通信与协议",
    "slug": "communication",
    "description": "高速总线位时序与带宽核算、校验漏检概率建模与三层防御、多路高并发 USB 图像流与零拷贝帧池。",
    "readingOrder": "总线底层机制看 CAN-FD 与 USB UVC，多路并发压测看零拷贝帧池，协议鲁棒性与假故障防御看 8 位校验漏检分析。"
  },
  {
    "layer": "L2",
    "id": "实时系统与架构",
    "slug": "architecture",
    "description": "非对称双核分工与控制权互斥、RTOS 调度与优先级反转治理、链接脚本、缓存一致性与全链路打通。",
    "readingOrder": "建议从链接脚本与内存布局起步，再看 RTOS 任务优先级与隐性反转治理，最后结合双核实时控制与全链路打通通盘对照。"
  },
  {
    "layer": "L1",
    "id": "存储与可靠性",
    "slug": "storage",
    "description": "非易失存储物理特性、掉电安全状态机、A/B 双槽切换与故障注入验证。",
    "readingOrder": "聚焦掉电窗口下的原子提交设计、校验边界与擦写磨损寿命估算。"
  }
]

export const POSTS = [
  {
    "title": "嵌入式通信负荷与有效带宽红线：协议开销、排队论拐点与发送相位错峰",
    "shortTitle": "通信负荷、有效带宽与负载率红线",
    "url": "/posts/2026/12/embedded-bus-load-and-bandwidth-budget",
    "slug": "embedded-bus-load-and-bandwidth-budget",
    "date": "2026-12-31",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "总线负载率",
      "通信带宽",
      "CAN-FD",
      "以太网",
      "排队延迟",
      "相位错峰"
    ],
    "summary": "量化拆解嵌入式通信中物理标称速率、有效载荷吞吐与总线负载率的本质差异，用排队论倍率实算解释 70% 延迟拐点，并给出主流总线稳态红线与多节点发送相位错峰（Phase Offset）降载方法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "DMA、硬件 FIFO 与软件 RingBuffer 彻底分清：三条时间尺度、总线争抢与无锁空满判据",
    "shortTitle": "DMA、FIFO 与 RingBuffer 彻底分清",
    "url": "/posts/2026/12/dma-fifo-and-ringbuffer-guide",
    "slug": "dma-fifo-and-ringbuffer-guide",
    "date": "2026-12-31",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "DMA",
      "FIFO",
      "RingBuffer",
      "串口通信",
      "空闲中断",
      "零丢包"
    ],
    "summary": "从 1 Mbps 每 10 微秒到达 1 字节的真实物理时间尺度切入，彻底拆清硬件 FIFO、DMA 控制器与软件环形缓冲区（RingBuffer）各自解决的物理冲突：覆盖 FIFO 水位突发、AHB 总线矩阵争抢、kfifo 无锁空满判据与循环 DMA 零丢包架构。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "少写一个字母 f，单片机算力为何直接飙满？单精度 FPU 与隐式 double 升级避坑指南",
    "shortTitle": "少写字母 f 触发软浮点与 FPU 避坑",
    "url": "/posts/2026/12/mcu-float-double-promotion-pitfall",
    "slug": "mcu-float-double-promotion-pitfall",
    "date": "2026-12-30",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "C语言",
      "FPU",
      "软浮点",
      "单片机",
      "编译告警",
      "性能优化"
    ],
    "summary": "在带单精度硬件浮点单元（FPU）的单片机中，一个不带 f 后缀的浮点常量（如 0.5）会按 C 语言规则触发隐式 double 升级，使硬件单周期乘法退化为慢数十倍的软件模拟库调用。本文讲清背后机理，并给出编译告警拦截、数学库替换与无 FPU 核定点优化方案。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "MCU Flash 只剩 2KB 怎么办？从编译选项、Map 定位到内存段的固件瘦身三板斧",
    "shortTitle": "MCU Flash 瘦身三板斧与内存段拆解",
    "url": "/posts/2026/12/mcu-flash-size-optimization-guide",
    "slug": "mcu-flash-size-optimization-guide",
    "date": "2026-12-30",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "Flash优化",
      "链接脚本",
      "Map文件",
      "编译优化",
      "ELF段",
      "单片机"
    ],
    "summary": "当单片机编译突然报 Flash 溢出时，不必急着换芯片或硬删业务代码。本文用通俗类比拆清 .text/.rodata/.data/.bss 到底谁占 Flash、谁占 RAM，并给出一套从编译裁剪、.map 定位大户到代码减脂的通用瘦身三板斧。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "以太网 PHY 自协商科普：网口灯亮却卡成幻灯片，为何绝不能单边写死百兆全双工",
    "shortTitle": "以太网 PHY 自协商原理与双工不匹配",
    "url": "/posts/2026/12/ethernet-phy-autonegotiation-and-duplex-mismatch",
    "slug": "ethernet-phy-autonegotiation-and-duplex-mismatch",
    "date": "2026-12-30",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "以太网",
      "PHY芯片",
      "自协商",
      "双工不匹配",
      "MDIO",
      "IEEE802.3"
    ],
    "summary": "从网口绿灯常亮、Ping 通正常却在大流量时严重丢包的经典现象切入，用通俗视角拆解以太网 PHY 快速链路脉冲（FLP）、并行检测回退半双工酿成双工不匹配的完整机理，并给出基于 IEEE 802.3 标准寄存器 ANAR 与 ANLPAR 的跨芯片通用驱动写法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "SEGGER RTT 实时调试全拆解：共享内存原理、多通道用法与三大实战防线",
    "shortTitle": "SEGGER RTT 原理、用法与三大避坑",
    "url": "/posts/2026/12/segger-rtt-realtime-debug-and-pitfalls",
    "slug": "segger-rtt-realtime-debug-and-pitfalls",
    "date": "2026-12-29",
    "category": "调试与测试方法",
    "layer": "L4",
    "tags": [
      "SEGGER RTT",
      "J-Link",
      "SWD调试",
      "实时日志",
      "DCache",
      "观测扰动"
    ],
    "summary": "从串口阻塞打印破坏实时性的观测扰动切入，由浅入深拆解 SEGGER RTT 共享 SRAM 环形缓冲原理、多通道日志与交互用法，以及拔探针死锁、DCache 缓存隔离与中断重入三大工程防线。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "结构体字节对齐、成员重排与跨平台通信解包错位",
    "shortTitle": "结构体字节对齐与跨平台序列化",
    "url": "/posts/2026/12/struct-alignment-padding-and-serialization",
    "slug": "struct-alignment-padding-and-serialization",
    "date": "2026-12-28",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "字节对齐",
      "结构体填充",
      "序列化",
      "通信协议",
      "非对齐访存",
      "C语言"
    ],
    "summary": "拆解 C 结构体中相同字段不同排列顺序导致 sizeof 差异的硬件与 ABI 根因，分析裸强转解包跨平台错位机理、慎用 __packed 的非对齐访存代价，并给出显式小端序列化与静态断言防线。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "SPI 片选上电微秒级毛刺与 GPIO 寄存器原子初始化时序",
    "shortTitle": "SPI 片选毛刺与 GPIO 寄存器时序",
    "url": "/posts/2026/12/spi-cs-glitch-and-gpio-registers",
    "slug": "spi-cs-glitch-and-gpio-registers",
    "date": "2026-12-28",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "SPI",
      "GPIO寄存器",
      "片选毛刺",
      "外设初始化",
      "中断解耦"
    ],
    "summary": "从 SPI 片选机制与 GPIO 内部核心寄存器含义由浅入深拆解，剖析先配输出方向再拉高片选引发微秒级低电平毛刺的根因，给出原子初始化顺序、硬件上拉兜底与中断信号量解耦方案。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "ICache 与 DCache 原理精讲：清缓存未按缓存行对齐的崩溃与数据污染",
    "shortTitle": "Cache 原理与缓存行对齐防线",
    "url": "/posts/2026/12/cache-basics-and-line-alignment-pitfalls",
    "slug": "cache-basics-and-line-alignment-pitfalls",
    "date": "2026-12-28",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "ICache",
      "DCache",
      "Cache一致性",
      "CacheLine对齐",
      "DMA",
      "Bootloader"
    ],
    "summary": "由浅入深讲清指令缓存（ICache）与数据缓存（DCache）的定义、作用与 Clean/Invalidate 核心用法，再剖析缓存行整行刷写机制下非对齐操作引发的断言崩溃与相邻变量污染，给出三步工程防线。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "编译优化从 -O0 切至 -O2：嵌入式内存与时序失效隔离",
    "shortTitle": "编译优化 -O0 切 -O2 失效隔离",
    "url": "/posts/2026/12/o0-to-o2-embedded-pitfalls",
    "slug": "o0-to-o2-embedded-pitfalls",
    "date": "2026-12-26",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "编译优化",
      "volatile",
      "Cache一致性",
      "DMA",
      "内存屏障"
    ],
    "summary": "拆解嵌入式固件从 -O0 切换至 -O2 后引发失效的四类根因路径，给出寄存器、跨核共享内存与 DMA 缓冲区的正反例对照与四步安全迁移流水线。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "多模式控制的热切换钳位与安全急停防死锁",
    "shortTitle": "模式热切换钳位与急停防死锁",
    "url": "/posts/2026/12/mode-hot-switch-and-safe-estop",
    "slug": "mode-hot-switch-and-safe-estop",
    "date": "2026-12-26",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "状态机",
      "模式热切换",
      "安全急停",
      "故障诊断",
      "运动控制"
    ],
    "summary": "拆解运动控制系统中模式热切换引发的目标跳变与超限卡死，以及过度收紧启动门控导致的“静音急停死锁”，给出投影钳位与留痕急停的状态机设计准则。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "真机假故障隔离：自动化测试时序竞态与调试探针引脚残留",
    "shortTitle": "测试时序竞态与探针引脚残留",
    "url": "/posts/2026/12/hw-test-race-and-probe-pin-lock",
    "slug": "hw-test-race-and-probe-pin-lock",
    "date": "2026-12-26",
    "category": "调试与测试方法",
    "layer": "L4",
    "tags": [
      "自动化测试",
      "时序竞态",
      "J-Link",
      "调试探针",
      "故障归因"
    ],
    "summary": "拆解两类极易让固件背锅的真机假故障：测试脚本切模式前的异步指令覆盖竞态，以及调试探针烧录后未释放复用引脚引发的邻近芯片异常，给出三层归因法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "CAN-FD 持续 Bus-Off 秒级定界：从错误计数到物理层二分排查",
    "shortTitle": "CAN-FD Bus-Off 秒级定界",
    "url": "/posts/2026/12/canfd-busoff-rapid-triage",
    "slug": "canfd-busoff-rapid-triage",
    "date": "2026-12-26",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "CAN-FD",
      "Bus-Off",
      "故障排查",
      "错误计数器",
      "局部容错"
    ],
    "summary": "外设接上总线却通信无响应时，如何读取错误计数器与 Bus-Off 速率在十秒内切分软件协议与物理层根因，并避免局部离线节点拖垮整机状态机。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "A/B 分区固件试运行与看门狗自动回滚状态机",
    "shortTitle": "A/B 固件试运行与自动回滚",
    "url": "/posts/2026/12/ab-ota-trial-rollback",
    "slug": "ab-ota-trial-rollback",
    "date": "2026-12-26",
    "category": "存储与可靠性",
    "layer": "L1",
    "tags": [
      "Bootloader",
      "A/B分区",
      "OTA",
      "自动回滚",
      "AES加密"
    ],
    "summary": "用三张彩色流程图拆解二级 Bootloader 的 A/B 试运行计数、看门狗防变砖回滚状态机与加密固件头校验边界，三分钟建立掉电安全 OTA 的最小可行模型。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "嵌入式 AI Skill 工程化：高危护栏、防幻觉门禁与多 Agent 并行协同",
    "shortTitle": "AI Skill 工程化与协同",
    "url": "/posts/2026/12/ai-skill-engineering-lifecycle",
    "slug": "ai-skill-engineering-lifecycle",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "AI Skill",
      "多Agent协同",
      "Worktree",
      "安全护栏",
      "工程自动化"
    ],
    "summary": "从真实嵌入式全栈研发经验提炼 AI Skill 工程化落地方法：拆解真机调试、云端文档同步与冒烟验收三类高危 Skill 护栏、基于 Worktree 的多 Agent 并行收口架构，以及受限加密宿主环境下的工具链避险实践。",
    "series": "嵌入式核心实战深度专题",
    "seriesOrder": 5,
    "diagrams": 4
  },
  {
    "title": "零依赖离线 HTML 工程字典与可视化看板：从单一真相源到防漂移门禁",
    "shortTitle": "离线 HTML 工程字典体系",
    "url": "/posts/2026/12/offline-html-engineering-dictionary",
    "slug": "offline-html-engineering-dictionary",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "离线HTML字典",
      "单一真相源",
      "可视化看板",
      "文档治理",
      "静态门禁"
    ],
    "summary": "拆解如何用单文件零外部依赖的离线交互式 HTML 工程字典替代容易过时的静态 Word/Markdown 文档，覆盖五类高频工程视图、SSOT 生成流水线、防漂移门禁与三层单向同步闭环。",
    "series": "嵌入式核心实战深度专题",
    "seriesOrder": 4,
    "diagrams": 4
  },
  {
    "title": "高并发多路 USB 图像流与零拷贝帧池架构：内存迁移、跨帧防护与背压自愈",
    "shortTitle": "高并发 USB 零拷贝帧池",
    "url": "/posts/2026/12/high-throughput-usb-frame-pool",
    "slug": "high-throughput-usb-frame-pool",
    "date": "2026-12-19",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "USB主机",
      "UVC",
      "零拷贝",
      "帧池",
      "高并发流控"
    ],
    "summary": "面向 4 路及以上并发 UVC 图像采集与网络转发场景，给出帧池容量定量模型、片外高速 RAM 迁移策略、零拷贝引用计数流水线、跨帧污染防护及 UDP 断流重订阅闭环。",
    "series": "嵌入式核心实战深度专题",
    "seriesOrder": 3,
    "diagrams": 4
  },
  {
    "title": "RTOS 隐性优先级反转、总线抢占断联与防饿死调度治理",
    "shortTitle": "RTOS 隐性优先级反转治理",
    "url": "/posts/2026/12/rtos-priority-inversion-and-starvation",
    "slug": "rtos-priority-inversion-and-starvation",
    "date": "2026-12-19",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "RTOS",
      "优先级反转",
      "任务调度",
      "SPI自愈",
      "实时性"
    ],
    "summary": "超越教材中的经典互斥锁反转案例，深入拆解 RTOS 工程中的双重隐性优先级反转、高优任务抢占同步总线导致的偶发断联、五档防饿死调度分层及阻塞转 DMA 事件化改造。",
    "series": "嵌入式核心实战深度专题",
    "seriesOrder": 2,
    "diagrams": 4
  },
  {
    "title": "非对称双核实时控制工程避险：输出权互斥、零位热同步、急停撤流与内存红线",
    "shortTitle": "双核实时控制工程避险",
    "url": "/posts/2026/12/dualcore-realtime-control-pitfalls",
    "slug": "dualcore-realtime-control-pitfalls",
    "date": "2026-12-19",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "非对称双核",
      "实时控制",
      "急停撤流",
      "共享内存",
      "内存红线"
    ],
    "summary": "面向非对称双核执行器系统，拆解输出控制权互斥交接、运行时标定参数跨核热同步、双核急停撤流与陈旧数据熔断、无锁快照原子性以及实时核紧耦合内存红线预算。",
    "series": "嵌入式核心实战深度专题",
    "seriesOrder": 1,
    "diagrams": 4
  },
  {
    "title": "新建嵌入式固件工程的可复用模块体系：分层治理、软硬件边界、AI Skill、离线 HTML 字典与自动化脚本",
    "shortTitle": "新工程可复用模块体系蓝图",
    "url": "/posts/2026/12/reusable-embedded-project-blueprint",
    "slug": "reusable-embedded-project-blueprint",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "工程脚手架",
      "架构治理",
      "离线文档字典",
      "自动化脚本",
      "AI Skill",
      "软硬件协同"
    ],
    "summary": "从多核实时固件研发中提炼跨项目可复用的五维工程底盘，给出单一来源生成、离线交互式 HTML 字典与自动化门禁脚本的形式化约束与验证方法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "新建嵌入式工程的 AI Skill 推荐配置：分阶段引入、选型矩阵与装配实践",
    "shortTitle": "新工程 AI Skill 分阶段配置",
    "url": "/posts/2026/12/new-embedded-project-skill-bootstrap",
    "slug": "new-embedded-project-skill-bootstrap",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "AI辅助开发",
      "Skill",
      "新工程启动",
      "工具链",
      "工程治理",
      "选型矩阵"
    ],
    "summary": "给出从零搭建嵌入式固件工程时的 AI Skill 推荐清单与分阶段引入路线，定量权衡上下文开销与返工成本，并提供选型矩阵、失效模式与装机验收方法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "高性能嵌入式 MCU 冷启动与内存搬运全景：核心名词、主流范式与多核装载实战",
    "shortTitle": "MCU 冷启动与内存搬运全景",
    "url": "/posts/2026/12/mcu-cold-boot-and-memory-relocation",
    "slug": "mcu-cold-boot-and-memory-relocation",
    "date": "2026-12-19",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "冷启动",
      "BootROM",
      "内存搬运",
      "XIP",
      "TCM",
      "非对称双核"
    ],
    "summary": "以交互动图与六张架构图拆解高性能双核 MCU 从上电复位到 RTOS 与从核闭环就绪的 8 阶段搬运链路，精炼核心启动名词、业界三类主流启动范式、定量耗时模型与失效边界。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 6
  },
  {
    "title": "上位机—MCU—电机全链路打通指南：分层契约、逐段验收与联调失效隔离",
    "shortTitle": "上位机—MCU—电机全链路打通",
    "url": "/posts/2026/12/host-mcu-motor-end-to-end-bringup",
    "slug": "host-mcu-motor-end-to-end-bringup",
    "date": "2026-12-19",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "运动控制",
      "上位机联调",
      "电机驱动",
      "通信协议",
      "状态机",
      "Bring-up",
      "安全联锁"
    ],
    "summary": "拆解多轴运动控制系统中上位机、主控 MCU 与电机执行器的端到端打通方法：建立链路时延预算、六阶段逐段 Bring-up 判据、控制租约与防突跳边界，以及联调失效隔离矩阵。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "固件工程的机器化约束：架构门禁、生成物单一来源、证据分级与上板安全",
    "shortTitle": "固件工程机器化约束与门禁",
    "url": "/posts/2026/12/firmware-engineering-guardrails",
    "slug": "firmware-engineering-guardrails",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "架构",
      "分层",
      "静态检查",
      "代码生成",
      "测试报告",
      "上板安全",
      "移植验证"
    ],
    "summary": "总结多人与多代理协作下的固件工程护栏：机器化架构门禁、单一来源生成物、证据分级纪律、上板安全与移植等价验证。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "嵌入式开发中的 AI Agent 技能体系设计：能力分层、安全护栏与防幻觉机制",
    "shortTitle": "嵌入式 AI Skill 技能体系设计",
    "url": "/posts/2026/12/embedded-ai-agent-skills-taxonomy",
    "slug": "embedded-ai-agent-skills-taxonomy",
    "date": "2026-12-19",
    "category": "工程治理与 AI 研发",
    "layer": "L5",
    "tags": [
      "AI辅助开发",
      "Skill",
      "嵌入式工具链",
      "调试自动化",
      "安全边界",
      "工程治理"
    ],
    "summary": "基于命令链失误模型抽象嵌入式 AI 开发的六大核心 Skill 域，对比规则载体取舍并定义五条安全与防幻觉不变量。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "多核嵌入式系统的隐性失效模式：核间一致性、缓冲池饥饿、缓存与内存膨胀",
    "shortTitle": "多核并发与内存隐性失效模式",
    "url": "/posts/2026/12/dualcore-concurrency-and-memory-pitfalls",
    "slug": "dualcore-concurrency-and-memory-pitfalls",
    "date": "2026-12-19",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "双核",
      "并发",
      "缓存一致性",
      "零拷贝",
      "缓冲池",
      "链接脚本",
      "失效分析"
    ],
    "summary": "系统复盘非对称双核无锁同步、高并发零拷贝堆饥饿闭环、缓存与总线共享冲突以及裸机指令区非代码膨胀机理。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "偶发故障的取证方法：采样捕获概率、观测扰动与零事件结论的统计含义",
    "shortTitle": "偶发故障统计取证与观测扰动",
    "url": "/posts/2026/12/intermittent-fault-forensics",
    "slug": "intermittent-fault-forensics",
    "date": "2026-12-07",
    "category": "调试与测试方法",
    "layer": "L4",
    "tags": [
      "调试",
      "偶发问题",
      "采样",
      "对照实验",
      "可观测性",
      "统计"
    ],
    "summary": "建立轮询采样捕获概率模型，分析观测扰动与事后计数器设计，并用泊松置信上界说明零事件观测的统计含义。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 4
  },
  {
    "title": "8 位校验的漏检与状态字误判：假故障的成因、量化与三层防御",
    "shortTitle": "8 位校验漏检与三层防御",
    "url": "/posts/2026/12/crc8-escapes-and-false-alarms",
    "slug": "crc8-escapes-and-false-alarms",
    "date": "2026-12-07",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "CRC",
      "串口",
      "去抖",
      "接口设计",
      "可靠性",
      "故障注入"
    ],
    "summary": "量化 8 位校验在高速串口下的漏检频率，剖析合并状态字导致偶发假故障的传播路径，给出去抖约束与三层防御。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 3
  },
  {
    "title": "把嵌入式 C 搬到电脑上测：接缝、故障注入与主机/目标差异",
    "shortTitle": "主机侧 C 单元测试与接缝",
    "url": "/posts/2026/11/host-side-testing",
    "slug": "host-side-testing",
    "date": "2026-11-27",
    "category": "调试与测试方法",
    "layer": "L4",
    "tags": [
      "单元测试",
      "主机测试",
      "故障注入",
      "变异测试",
      "分层"
    ],
    "summary": "阐述如何通过硬件接缝将平台无关 C 代码搬至主机侧编译测试，结合故障注入、变异测试并界定主机与上板边界。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 5
  },
  {
    "title": "USB 主机取 UVC 视频：描述符、等时调度与整帧重组",
    "shortTitle": "USB 主机取 UVC 视频基础",
    "url": "/posts/2026/11/usb-uvc-basics",
    "slug": "usb-uvc-basics",
    "date": "2026-11-26",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "USB",
      "UVC",
      "等时传输",
      "EHCI",
      "MJPEG"
    ],
    "summary": "按描述符、协商、等时调度、包头拼帧与网络转发五层拆解嵌入式 USB 主机采集 UVC 视频的瓶颈与定位路径。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 6
  },
  {
    "title": "链接脚本与内存布局：从启动搬运到缓存一致性",
    "shortTitle": "链接脚本、内存与缓存一致性",
    "url": "/posts/2026/11/linker-and-memory",
    "slug": "linker-and-memory",
    "date": "2026-11-25",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "链接脚本",
      "缓存",
      "DMA",
      "外部RAM",
      "启动"
    ],
    "summary": "把芯片存储器作为整体系统拆解：段分配与启动搬运、DMA 与缓存一致性冲突、外部 RAM 放置原则与核验方法。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 4
  },
  {
    "title": "RTOS 任务划分与实时性：优先级、抖动与过载时的取舍",
    "shortTitle": "RTOS 任务划分与实时性基础",
    "url": "/posts/2026/11/rtos-priority",
    "slug": "rtos-priority",
    "date": "2026-11-24",
    "category": "实时系统与架构",
    "layer": "L2",
    "tags": [
      "RTOS",
      "FreeRTOS",
      "优先级",
      "实时性",
      "抖动"
    ],
    "summary": "剖析抢占式 RTOS 的任务划分、优先级反转与过载降级取舍，以及中断与任务边界的定量抖动验证。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 5
  },
  {
    "title": "掉电安全的参数存储：一步步推出 A/B 双槽",
    "shortTitle": "掉电安全参数存储与 A/B 双槽",
    "url": "/posts/2026/11/ab-flash-param",
    "slug": "ab-flash-param",
    "date": "2026-11-23",
    "category": "存储与可靠性",
    "layer": "L1",
    "tags": [
      "Flash",
      "掉电保护",
      "参数存储",
      "故障注入"
    ],
    "summary": "从擦写原子性缺口出发推导 A/B 双槽参数存储机制，涵盖提交时序、校验策略、磨损估算与掉电故障注入验证。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 5
  },
  {
    "title": "CAN-FD 实战拆解：位时序、总线效率与故障边界",
    "shortTitle": "CAN-FD 位时序与故障边界",
    "url": "/posts/2026/11/canfd-basics",
    "slug": "canfd-basics",
    "date": "2026-11-22",
    "category": "通信与协议",
    "layer": "L3",
    "tags": [
      "CAN-FD",
      "位时序",
      "总线负载",
      "故障处理"
    ],
    "summary": "从帧结构、位时序与延迟补偿、有效载荷吞吐估算到错误界定与总线关闭恢复，系统拆解 CAN-FD 工程边界。",
    "series": "",
    "seriesOrder": null,
    "diagrams": 5
  }
]
