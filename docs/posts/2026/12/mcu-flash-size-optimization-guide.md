---
title: "MCU Flash 只剩 2KB 怎么办？从编译选项、Map 定位到内存段的固件瘦身三板斧"
short_title: "MCU Flash 瘦身三板斧与内存段拆解"
date: "2026-12-30 15:25:00 +0800"
categories: [实时系统与架构]
layer: L2
tags: [Flash优化, 链接脚本, Map文件, 编译优化, ELF段, 单片机]
summary: "当单片机编译突然报 Flash 溢出时，不必急着换芯片或硬删业务代码。本文用通俗类比拆清 .text/.rodata/.data/.bss 到底谁占 Flash、谁占 RAM，并给出一套从编译裁剪、.map 定位大户到代码减脂的通用瘦身三板斧。"
related:
  - linker-and-memory
  - mcu-cold-boot-and-memory-relocation
  - o0-to-o2-embedded-pitfalls
---

# MCU Flash 只剩 2KB 怎么办？从编译选项、Map 定位到内存段的固件瘦身三板斧

::: tip 一句话结论
- **痛点**：刚多加了两个状态判断，编译输出栏突然飘红 `region FLASH overflowed by 1840 bytes`，但硬件已经定型，不可能临时换一颗更大容量的微控制器（MCU）。
- **根因**：大多数 Flash 告急并不是业务逻辑写得太长，而是默认编译选项留了大量“死代码”、标准库悄悄带进了十几 KB 的浮点格式化代码，或者只读常量与带初值数组没有放对位置。
- **解法**：按固定顺序打完三板斧——先用 `-Os` 与 `--gc-sections` 零成本剪枝，再用 `.map` 和 `nm` 抓出排名前十的体积大户，最后对照 `.text`/`.rodata`/`.data`/`.bss` 归属精准减脂。
:::

---

## 一、先别急着删代码：搞懂到底是谁吃掉了 Flash

遇到 Flash 不够用，很多人的第一反应是去删注释、合并 `if/else`、把函数名改短。其实注释和变量名压根不会进芯片，删一百行普通逻辑也往往只省出几百字节。

动手之前，必须先搞清编译出来的固件到底由哪四块组成。可以把 **Flash 想象成断电也不会丢东西的“仓库”**，把 **RAM 想象成通电才能干活的“书桌”**（图 1）：

- **`.text`（程序指令）**：你写的函数编译成的机器码，只存放在 Flash 仓库里，执行时由处理器直接取指。
- **`.rodata`（只读常量）**：日志字符串、`const` 修饰的查表数组、点阵字库，内容不会变，同样只占 Flash。
- **`.data`（带初值的全局变量）**：比如 `int mode = 3;` 或带初值的大数组。断电后 RAM 会清空，芯片必须先把初始值存进 Flash 仓库，上电后再由启动代码原样搬到 RAM 书桌上——**所以 `.data` 两头都占空间**。
- **`.bss`（零初值或未赋初值的全局变量）**：比如 `uint8_t rx_buf[2048];`。启动代码只需记住起始地址和长度，上电时把整段 RAM 清零即可，**只占 RAM，不占 Flash**。

```mermaid
flowchart LR
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef purple fill:#6d28d9,stroke:#a78bfa,color:#ffffff,stroke-width:2px;

    SRC["C 源码编译后的<br/>四大内存段"]:::blue
    T[".text 代码指令"]:::blue
    R[".rodata 字符串与 const 表"]:::blue
    D[".data 带初值全局变量"]:::amber
    B[".bss 零初值全局变量"]:::green

    FLASH["片内 Flash 仓库<br/>占用 = text + rodata + data"]:::purple
    RAM["片内 RAM 书桌<br/>占用 = data + bss"]:::purple

    SRC --> T & R & D & B
    T --> FLASH
    R --> FLASH
    D -- "存初始值副本" --> FLASH
    D -- "上电搬运到运行区" --> RAM
    B -- "启动代码整块清零" --> RAM
```

每次编译结束时，`arm-none-eabi-size` 会打印一行常见数字，记住这个速算关系就不会看错：

```text
   text    data     bss     dec     hex filename
  94208    2048   16384  112640   1b800 firmware.elf
```

这里工具输出的 `text` 列通常已经把 `.text` 和 `.rodata` 合在一起统计，因此：
- **实际 Flash 占用** = `text + data` = `96,256` 字节（约 94 KB）
- **实际 RAM 占用** = `data + bss` = `18,432` 字节（约 18 KB）

---

## 二、第一板斧：一行代码不改，先让编译器和链接器“剪枝”

在动业务代码前，先检查工程的编译与链接开关。很多项目默认沿用调试模板，光是打开裁剪选项，Flash 占用就常能直接下降 **20% 至 40%**。

| 关键配置项 | 默认常见状态 | 推荐瘦身做法 | 背后原理与常见收益 |
| --- | --- | --- | --- |
| 优化等级 | `-O0`（不优化）或 `-O2`（偏速度） | 改用 `-Os`（体积优先） | 关闭激进循环展开与大函数内联，兼顾速度与紧凑度 |
| 段级死代码裁剪 | 按整个 `.o` 文件整体打包 | 编译加 `-ffunction-sections -fdata-sections`，链接加 `-Wl,--gc-sections` | 只用到库里 1 个函数时，把同文件其余未调用函数整批丢弃 |
| C 标准库精简 | 默认完整版 `newlib` | 链接加 `--specs=nano.specs` | 去掉完整版流缓冲与冗余格式化逻辑，常直接省出 10 至 25 KB |
| 浮点 `printf` | 开启 `-u _printf_float` | 取消浮点格式化，改整数缩放打印 | 单单 `%f` 解析就可能吃掉 8 至 15 KB Flash |

如果你用的是 Keil MDK（Arm Compiler），对应的核心开关是勾选 **One ELF Section per Function**（等价于 `-ffunction-sections`），配合链接器移除未引用段，效果完全一致。

---

## 三、第二板斧：拿 `.map` 文件做“CT 扫描”，专抓体积大户

开完裁剪开关后，如果空间依然紧张，就不要再靠猜，直接把编译器生成的 `.map` 文件或 `firmware.elf` 拉出来按大小排序。

在命令行里跑下面两条指令，十秒就能看清前 20 个最占地方的函数和数组：

```bash
# 按体积从大到小列出占用 Flash 的前 20 个符号（函数与常量表）
arm-none-eabi-nm --size-sort --reverse-sort --radix=d firmware.elf | grep -E " [tTrRdD] " | head -n 20

# 查看每个 .o 目标文件各自贡献了多少 text / data / bss
arm-none-eabi-size -A -d firmware.elf | head -n 30
```

在真实工程里，排在榜单最前面的往往不是你写的控制算法，而是这四类“隐藏巨兽”：
1. **散落各处的长日志字符串**：每句调试打印加上 `__FILE__` 完整绝对路径，几百条日志就能轻易吃掉 10 KB 以上的 `.rodata`。
2. **未压缩的点阵字库、图标或巨型查表数组**：把整套 16 位甚至 32 位数组存进 Flash，而实际动态范围只需要 `uint8_t` 或分段线性插值。
3. **意外拉进来的软件浮点库**：代码里无意写了 `double` 运算（如 `x * 0.5` 漏写 `f`），直接把一整套 `__aeabi_d*` 软浮点函数拖进 `.text`。
4. **重复实例化的头文件常量或模板代码**：把非内联函数或大 `static const` 数组写在 `.h` 头文件里，被 10 个 `.c` 文件包含后，如果编译器没做跨模块合并，就可能多出好几份副本。

```mermaid
flowchart TB
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef red    fill:#be123c,stroke:#fb7185,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    subgraph BAD["低效做法：凭感觉删零碎代码"]
        B1["删注释、缩变量名<br/>Flash 体积变化 = 0"]:::red --> B2["硬删 if/else 破坏可读性<br/>忙活半天仅省 300 B"]:::red
    end

    subgraph GOOD["系统三板斧：从大头逐层瘦身"]
        G1["1. 开 -Os + gc-sections + nano.specs<br/>先砍掉 20% 至 40% 死代码"]:::green --> G2["2. nm / .map 排序抓 Top 20<br/>一眼锁定日志、字库与标准库大户"]:::teal --> G3["3. 针对前 5 名大户定向减脂<br/>保留业务清晰度，立省数 KB 至数十 KB"]:::amber
    end
```

---

## 四、第三板斧：代码层面的精准减脂与验收闭环

锁定体积大户后，针对性地改几处关键点，往往就能在不破坏业务结构的前提下腾出充裕余量：

1. **分级裁剪日志宏**：发布版本关闭 `DEBUG` 级别日志，用简短模块编号替代 `__FILE__` 完整路径，直接把 `.rodata` 砍掉一大截。
2. **只读数据一律加 `const` 且单点定义**：把大查表数组定义在单个 `.c` 文件中，头文件只放 `extern const` 声明；既避免放进 `.data` 造成 Flash 与 RAM 双重占用，也杜绝多文件重复拷贝。
3. **检查内联与展开热点**：局部极少数高频函数如果加了 `always_inline` 且被调用几十次，会成倍复制指令体；去掉不必要的强制内联，必要时对单个算力敏感文件单独指定 `-O2`，其余全工程保持 `-Os`。
4. **把体积红线写进构建脚本**：不要等到溢出那天才救火，在编译末尾顺手检查 `text + data` 是否超过 Flash 总容量的 85%，留足后续补丁与固件升级余量。

```mermaid
flowchart TD
    classDef blue   fill:#1d4ed8,stroke:#60a5fa,color:#ffffff,stroke-width:2px;
    classDef green  fill:#047857,stroke:#34d399,color:#ffffff,stroke-width:2px;
    classDef amber  fill:#b45309,stroke:#fbbf24,color:#ffffff,stroke-width:2px;
    classDef teal   fill:#0f766e,stroke:#2dd4bf,color:#ffffff,stroke-width:2px;

    S0["编译报 Flash 溢出"]:::amber --> S1{"已开 -Os 与<br/>gc-sections？"}:::blue
    S1 -- "否" --> A1["补齐优化与段裁剪开关<br/>检查是否用 nano.specs"]:::green --> S2
    S1 -- "是" --> S2["运行 nm --size-sort<br/>查看前 20 大符号"]:::teal
    S2 --> S3{"最大占比是<br/>标准库/软浮点？"}:::blue
    S3 -- "是" --> A2["移除 printf 浮点与隐式 double<br/>替换为轻量整数格式化"]:::green
    S3 -- "否" --> A3["瘦身日志字符串与大常量表<br/>核查重复包含与非必要内联"]:::green
```

每次瘦身完成后，建议按这 3 条动作做回归确认：
- **体积核对**：记录改造前后的 `arm-none-eabi-size` 输出，确认 `text + data` 下降幅度符合预期，且预留至少 10% 至 15% 余量。
- **实时性复测**：从 `-O2` 切到 `-Os` 后，用定时器或引脚翻转实测最关键的高频中断耗时，确保未触发实时拍超限（若个别控制循环变慢，仅对该文件或函数局部恢复 `-O2`）。
- **语义回归**：切换优化等级后完整跑一遍冷启动与核心外设联调，排查因漏加 `volatile` 暴露出的隐蔽问题。

---

## 五、不适用的情形

- **极低延迟的紧耦合控制函数**：对微秒级高频控制环路（例如磁场定向控制电流环），盲目全工程 `-Os` 可能导致少量关键循环耗时略微上升，这类核心文件应通过编译属性或单文件规则单独保持 `-O2` 或 `-O3`。
- **需要严格逐行单步调试的开发期**：`-Os` 会合并公共指令并复用寄存器，调试器单步跳转会出现“跳行”现象；日常排查复杂逻辑仍可在调试配置下临时保留 `-Og`，但发布与压测配置必须和最终量产一致。
- **Flash 已被大体积外置资源占满**：如果固件里硬编码了数百 KB 的音频、图片或完整中文字库，编译器瘦身只能杯水车薪，根本出路是将只读资源迁至外置 SPI Flash 或改用流式下发。

---

## 六、参考资料

- GCC Online Documentation: *Options That Control Optimization* (`-Os`, `-ffunction-sections`, `-fdata-sections`).
- GNU Binutils Manual: *`ld` (`--gc-sections`), `nm`, `size`, and Linker Map Files*.
- ARM Developer Documentation: *Understanding ELF Sections (`.text`, `.rodata`, `.data`, `.bss`) and Newlib-Nano for Cortex-M*.
