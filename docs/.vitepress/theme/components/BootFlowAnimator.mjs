import { defineComponent, h, ref, computed, onBeforeUnmount } from 'vue'

const BOOT_STAGES = [
  {
    id: 0,
    tag: 'T0 · 复位引导',
    title: 'Mask BootROM 探测 Flash 配置与启动头',
    pathLabel: 'NOR Flash Header -> Mask BootROM',
    nodes: ['flash', 'rom'],
    flows: ['rom-hdr'],
    memState: {
      flash: '只读就绪（Boot Header + 主/从镜像 + A/B 参数）',
      sram: '上电未初始化（随机脏值）',
      tcmA: '上电未初始化',
      tcmB: 'Core B 处于硬件复位保持态',
      extram: '共享总线由 BootROM 独占指向 Flash'
    },
    summary:
      '芯片上电复位（POR）释放后，主核（Core A）从片内固化只读存储器 Mask BootROM 入口取指。BootROM 按默认低速时序探测 NOR Flash，读取存储参数表（SFDP/FCB）与 Boot Header，解析镜像偏移、加载目标地址（LMA -> VMA）、载荷长度及校验摘要。',
    points: [
      '硬件自举阶段不依赖用户代码，启动引脚（Boot Pin / OTP eFuse）决定从内部 Flash、QSPI/Octal Flash 还是串口/USB 恢复模式引导。',
      'Boot Header / IVT 记录镜像入口与长度；若启用安全启动（Secure Boot），BootROM 会在此步校验镜像签名或哈希。',
      '若系统采用二级 Bootloader + A/B 固件槽架构，此步先加载体积较小的 Bootloader，再由其决定激活 Slot A 还是 Slot B。'
    ]
  },
  {
    id: 1,
    tag: 'T1 · 搬运 #1',
    title: '整块搬运主固件至高速片内 SRAM',
    pathLabel: 'NOR Flash (LMA) -> Main SRAM (VMA)',
    nodes: ['flash', 'rom', 'sram'],
    flows: ['rom-app'],
    memState: {
      flash: '顺序突发读取完毕',
      sram: '已就位：向量表 + .text + .rodata(含从核镜像) + .data',
      tcmA: '待启动汇编初始化栈指针',
      tcmB: 'Core B 仍保持复位',
      extram: '尚未映射'
    },
    summary:
      'BootROM（或二级 Bootloader）以高速四线/八线突发模式将连续可执行镜像一次性从外部 NOR Flash 搬运至片内高速 Main SRAM，校验通过后跳转至复位入口 _start。此后主核全速在片内 SRAM 取指，摆脱 Flash 访问延迟与总线争用。',
    points: [
      '与原地执行（XIP）相比，RAM-Load 模式以数百毫秒级冷启动搬运时间换取零 Cache Miss 抖动，并允许运行时安全擦写 Flash。',
      '链接脚本通过 ASSERT 约束初始化段连续打包，避免启动搬运出现跨段空洞或漏拷。',
      '从核（Core B）的可执行二进制此时通常以只读字节数组形式内嵌在主核 .rodata 中一并加载入内存。'
    ]
  },
  {
    id: 2,
    tag: 'T2 · CRT0 & 硬件基座',
    title: '清零 BSS、配置时钟与 MPU/PMP 内存属性',
    pathLabel: '_start -> CRT0 -> main() -> RTOS Scheduler',
    nodes: ['sram', 'tcmA'],
    flows: ['sram-tcmA'],
    memState: {
      flash: '空闲待命',
      sram: '.bss 清零完成；Non-Cacheable DMA/IPC 区属性生效',
      tcmA: '主栈、RTOS 堆与零等待中断数据段就绪',
      tcmB: 'Core B 仍保持复位',
      extram: '尚未映射'
    },
    summary:
      'C 运行时启动汇编（CRT0）设置初始栈指针（SP）、搬运残余 .data 并按字清零 .bss 与自定义非缓存段。进入 main() 后配置主频锁相环（PLL）、中断向量表重定位（VTOR/MTVEC）与 MPU/PMP 内存属性，将 DMA 缓冲与跨核共享区显式设为 Non-Cacheable，最后启动 RTOS 调度器。',
    points: [
      'C 语言标准要求未显式赋初值的静态与全局变量在进入 main() 前归零；自定义 NOLOAD 内存段必须确认是否由启动汇编或显式 memset 覆盖。',
      '若遗漏 Non-Cacheable 属性配置，后续以太网/USB DMA 或跨核共享队列会触发隐蔽的 Cache 一致性错乱。',
      '电源安全默认态（如外部执行器功率级保持关断）必须在拉起调度器之前确立。'
    ]
  },
  {
    id: 3,
    tag: 'T3 · 搬运 #2',
    title: '从 Flash A/B 双槽校验并还原掉电参数',
    pathLabel: 'NOR Flash A/B Slots -> Core A TCM / RAM',
    nodes: ['flash', 'sram', 'tcmA'],
    flows: ['flash-param'],
    memState: {
      flash: '读取 A/B 参数双槽并校验 CRC32',
      sram: '网络/协议栈任务就绪（受会话门禁保护）',
      tcmA: '产品配置、保护阈值与标定表真值已还原',
      tcmB: '等待参数就绪信号',
      extram: '暂缓映射，先完成全部 Flash 冷读'
    },
    summary:
      'RTOS 调度器启动后，初始化任务先填入安全默认参数，再逐块读取 Flash 尾部的 A/B 双槽参数区：比对魔数、尾部提交字与 CRC32，择优选取有效且递增序号（seq）更高的槽位，将配置、阈值与标定表加载进主核 RAM，随后置位参数就绪标志。',
    points: [
      '所有只读/冷启动 Flash 读取集中在此阶段完成，避免与后续大容量外部 RAM 共享总线产生频繁切换。',
      '任一槽位因上次掉电损坏时自动无缝回退另一完整槽位；双槽均无效则回落编译期安全默认值并上报诊断标志。',
      '网络接口此时虽已启动，但普通写操作与控制输出在握手完成前处于受控拒绝态。'
    ]
  },
  {
    id: 4,
    tag: 'T4 · 搬运 #3 & #4',
    title: '跨核投递标定表并装载从核镜像',
    pathLabel: 'Core A RAM -> Core B TCM (Data + Code) + Cache Clean',
    nodes: ['sram', 'tcmA', 'tcmB'],
    flows: ['c0-c1-img', 'c0-c1-cal'],
    memState: {
      flash: '冷启动阶段访问全部结束',
      sram: 'IPC 共享区已清零并写入协议魔数',
      tcmA: '标定数据已跨核投递',
      tcmB: '指令 TCM 写入从核镜像；数据 TCM 预装只读标定表',
      extram: '待从核起跑后接管共享总线'
    },
    summary:
      '确认参数就绪后，主核清零双核共享的非缓存 IPC 区；随后通过系统总线跨核视角将标定表直接写入从核私有数据 TCM（搬运 #3），再将内嵌的从核可执行二进制拷入从核指令 TCM（搬运 #4）。在释放从核复位前，必须执行 D-Cache Clean 与数据同步屏障（DSB）。',
    points: [
      '关键边界：主核 CPU 执行 memcpy 后数据可能滞留在主核 D-Cache 中，若直接释放从核复位，从核将从物理 SRAM 取到全零或脏指令导致立即 HardFault。',
      '通过链接脚本将从核数据 TCM 末尾划分为固定偏移参数槽，并加静态 ASSERT 防止从核栈向下/向上侵入参数区。',
      '从核因此完全无需访问 Flash 控制器，彻底解耦实时控制环与非易失存储阻塞。'
    ]
  },
  {
    id: 5,
    tag: 'T5 · 从核起跑',
    title: '从核零等待初始化、邮箱握手与实时环就绪',
    pathLabel: 'Core B TCM -> Hardware Mailbox READY -> 1 kHz+ Loop',
    nodes: ['sram', 'tcmB'],
    flows: ['ipc-handshake'],
    memState: {
      flash: '离线休眠',
      sram: 'IPC 心跳、状态镜像与指令邮箱激活',
      tcmA: '主核收到从核 READY 应答',
      tcmB: '从核 .data/.bss 就绪，1 kHz+ 确定性闭环运行中',
      extram: '准备启用'
    },
    summary:
      '主核写入从核启动入口寄存器并解除其复位信号。从核直接从本地零等待指令 TCM 起跑，完成自身 CRT0（拷贝 .data 至数据 TCM、清零私有 .bss）与从核侧 MPU/PMP 配置，经硬件邮箱（Mailbox）向主核回发 READY 握手帧后，进入微秒级确定性实时控制循环。',
    points: [
      '从核与主核严格遵循外设与引脚单一所有权：从核不重复修改共享时钟树与引脚复用寄存器。',
      '若握手超时，主核保持安全关断态并记录从核启动失败故障码，绝不盲目进入运行态。',
      '从此双核解耦：主核运行抢占式 RTOS 处理异步通信，从核以纯片内 TCM 保障零抖动周期执行。'
    ]
  },
  {
    id: 6,
    tag: 'T6 · 外部 RAM 映射',
    title: '共享高速总线切换外部 PSRAM/HyperRAM',
    pathLabel: 'Shared External Bus -> PSRAM / HyperRAM Frame Pool',
    nodes: ['sram', 'extram'],
    flows: ['bus-extram'],
    memState: {
      flash: '总线已让渡给外部 RAM',
      sram: '高带宽外设（USB/Ethernet）DMA 环激活',
      tcmA: '常规业务任务全部就绪',
      tcmB: '实时控制环零干扰运行',
      extram: '大容量零拷贝环形帧池映射并初始化完毕'
    },
    summary:
      '当上电阶段的全部 Flash 加载完成后，若系统将 NOR Flash 与大容量 PSRAM/HyperRAM 共挂于同一高速串行存储控制器（如 XPI/OctoSPI），此时将控制器重配为外部 RAM 内存映射模式，初始化大块环形帧缓冲池并拉起高带宽数据流任务。',
    points: [
      '大容量外部 RAM 带宽与延迟劣于片内 SRAM，仅适合放置大体积帧缓冲、波形录制或日志缓存，严禁存放中断向量或实时控制热路径数据。',
      '通过先完成 T0–T4 全部 Flash 读操作、再一次性切至外部 RAM，最大限度减少总线模式切换次数。'
    ]
  },
  {
    id: 7,
    tag: 'T7 · 回写 #5',
    title: '运行时掉电安全回写与总线分时复用',
    pathLabel: 'Save Gate -> Pause ExtRAM -> Erase Standby Slot -> Atomic Commit',
    nodes: ['flash', 'tcmA', 'extram'],
    flows: ['writeback'],
    memState: {
      flash: '擦写非活动 A/B 槽 -> 末尾写提交 CRC32',
      sram: '低优先级落盘任务受安全闸门控制',
      tcmA: 'RAM 参数区标记 clean，独立工作缓冲区防踩踏',
      tcmB: '纯片内 TCM 运行，完全不受 Flash 擦写阻塞',
      extram: '擦写窗口短暂暂停访问，完成后自动恢复映射'
    },
    summary:
      '运行期间若参数被修改，落盘请求先经过安全闸门（拦截运动/高危状态，延后至系统空闲）。允许落盘后，低优先级保存任务暂停外部 RAM 业务、关闭本核中断、切总线至 Flash 擦除 A/B 备用槽，按页写入数据并最后原子写入提交字与 CRC32，完成后切回外部 RAM 并恢复中断。',
    points: [
      'NOR Flash 单次 4 KB 扇区擦除耗时通常为 12–40 ms，关中断窗口远超 1 ms 实时控制周期，因此必须由安全闸门阻止运动中落盘，并借助双核隔离保护实时环。',
      '任何时刻意外断电，由于先擦写备用槽且最后一步才写提交校验，下次上电 T3 必然无缝回退到完好的旧活动槽。'
    ]
  }
]

const FLOW_PATHS = [
  { id: 'rom-hdr', d: 'M 195 72 L 260 72', color: '#2563eb', label: '读 Header' },
  { id: 'rom-app', d: 'M 195 96 C 245 96, 235 162, 260 162', color: '#2563eb', label: '搬运 #1 主镜像' },
  { id: 'sram-tcmA', d: 'M 445 168 L 515 104', color: '#059669', label: 'CRT0 / 堆与栈' },
  { id: 'flash-param', d: 'M 195 112 C 290 112, 390 48, 515 80', color: '#0d9488', label: '搬运 #2 A/B参数' },
  { id: 'c0-c1-img', d: 'M 445 190 L 515 215', color: '#7c3aed', label: '搬运 #4 从核镜像' },
  { id: 'c0-c1-cal', d: 'M 615 128 L 615 180', color: '#db2777', label: '搬运 #3 标定表' },
  { id: 'ipc-handshake', d: 'M 515 236 L 445 212', color: '#0284c7', label: 'Mailbox READY' },
  { id: 'bus-extram', d: 'M 260 226 C 225 226, 225 268, 195 268', color: '#d97706', label: '切外部 RAM' },
  { id: 'writeback', d: 'M 515 92 C 385 18, 260 18, 195 56', color: '#e11d48', label: '回写 #5 原子落盘' }
]

const NODES = [
  { id: 'flash', x: 24, y: 36, w: 170, h: 96, title: 'NOR Flash (非易失)', sub: 'Boot Header · 主/从镜像\nA/B 双槽掉电参数区', accent: '#0284c7' },
  { id: 'rom', x: 260, y: 36, w: 185, h: 74, title: 'Mask BootROM', sub: '固化只读引导程序\n探测总线 · 校验头 · 搬运', accent: '#2563eb' },
  { id: 'sram', x: 260, y: 132, w: 185, h: 112, title: 'Main SRAM + IPC', sub: 'Cacheable 主镜像与 BSS\nNon-Cache DMA / 共享区', accent: '#4f46e5' },
  { id: 'tcmA', x: 515, y: 44, w: 200, h: 84, title: 'Core A 本地 TCM', sub: '零等待栈 · RTOS 堆\n运行态参数与标定真值', accent: '#059669' },
  { id: 'tcmB', x: 515, y: 180, w: 200, h: 94, title: 'Core B 实时核 TCM', sub: '零等待指令 + 数据 TCM\n预装标定 · 1 kHz+ 闭环', accent: '#7c3aed' },
  { id: 'extram', x: 24, y: 214, w: 170, h: 84, title: 'External PSRAM', sub: '共享外部高速总线\n大容量零拷贝帧缓冲池', accent: '#d97706' }
]

export default defineComponent({
  name: 'BootFlowAnimator',
  setup() {
    const stepIdx = ref(0)
    const playing = ref(false)
    const speedMs = ref(2600)
    let timerId = null

    const current = computed(() => BOOT_STAGES[stepIdx.value])

    function stopTimer() {
      if (timerId !== null) {
        clearInterval(timerId)
        timerId = null
      }
      playing.value = false
    }

    function startTimer() {
      stopTimer()
      playing.value = true
      timerId = setInterval(() => {
        stepIdx.value = (stepIdx.value + 1) % BOOT_STAGES.length
      }, speedMs.value)
    }

    function togglePlay() {
      if (playing.value) {
        stopTimer()
      } else {
        startTimer()
      }
    }

    function selectStep(i) {
      stepIdx.value = i
    }

    function prevStep() {
      stepIdx.value = (stepIdx.value - 1 + BOOT_STAGES.length) % BOOT_STAGES.length
    }

    function nextStep() {
      stepIdx.value = (stepIdx.value + 1) % BOOT_STAGES.length
    }

    function toggleSpeed() {
      speedMs.value = speedMs.value === 2600 ? 1500 : 2600
      if (playing.value) {
        startTimer()
      }
    }

    onBeforeUnmount(() => {
      stopTimer()
    })

    return () => {
      const st = current.value
      const activeNodes = new Set(st.nodes)
      const activeFlows = new Set(st.flows)

      return h('div', { class: 'kb-boot-widget' }, [
        // 顶部控制条
        h('div', { class: 'kb-boot-head' }, [
          h('div', { class: 'kb-boot-head-info' }, [
            h('span', { class: 'kb-boot-badge' }, 'INTERACTIVE BOOT TIMELINE · T0–T7'),
            h('div', { class: 'kb-boot-heading' }, '通用高性能双核 MCU 冷启动与五路内存搬运交互演示')
          ]),
          h('div', { class: 'kb-boot-controls' }, [
            h('button', { type: 'button', class: 'kb-boot-btn', onClick: prevStep }, '上一步'),
            h(
              'button',
              {
                type: 'button',
                class: ['kb-boot-btn', playing.value ? 'is-stop' : 'is-primary'],
                onClick: togglePlay
              },
              playing.value ? '暂停播放' : '自动播放'
            ),
            h('button', { type: 'button', class: 'kb-boot-btn', onClick: nextStep }, '下一步'),
            h(
              'button',
              { type: 'button', class: 'kb-boot-btn', onClick: toggleSpeed },
              speedMs.value === 2600 ? '速度 1.0x' : '速度 1.7x'
            )
          ])
        ]),

        // 阶段胶囊导航条
        h(
          'div',
          { class: 'kb-boot-steps' },
          BOOT_STAGES.map((s, idx) =>
            h(
              'button',
              {
                type: 'button',
                key: s.id,
                class: [
                  'kb-boot-step-pill',
                  idx === stepIdx.value ? 'is-active' : idx < stepIdx.value ? 'is-done' : ''
                ],
                onClick: () => selectStep(idx)
              },
              [
                h('span', { class: 'kb-boot-step-idx' }, `T${idx}`),
                h('span', { class: 'kb-boot-step-name' }, s.tag.replace(/^T\d\s*·\s*/, ''))
              ]
            )
          )
        ),

        // SVG 硬件拓扑与实时流动动图
        h('div', { class: 'kb-boot-canvas' }, [
          h(
            'svg',
            {
              viewBox: '0 0 740 320',
              class: 'kb-boot-svg',
              role: 'img',
              'aria-label': 'MCU 冷启动与内存搬运动态架构图'
            },
            [
              // 共享总线虚框
              h('rect', {
                x: 12,
                y: 16,
                width: 194,
                height: 292,
                rx: 12,
                class: 'kb-boot-zone-bus'
              }),
              h(
                'text',
                { x: 24, y: 158, class: 'kb-boot-zone-label' },
                '共享高速外部存储总线 (XPI / OctoSPI)'
              ),
              h('line', {
                x1: 109,
                y1: 132,
                x2: 109,
                y2: 214,
                class: 'kb-boot-mux-line'
              }),
              h('rect', { x: 73, y: 164, width: 72, height: 22, rx: 6, class: 'kb-boot-mux-box' }),
              h('text', { x: 109, y: 179, 'text-anchor': 'middle', class: 'kb-boot-mux-text' }, 'MUX 分时'),

              // 全部连线（底线 + 激活流光）
              ...FLOW_PATHS.map((fp) => {
                const isLit = activeFlows.has(fp.id)
                return h('g', { key: fp.id }, [
                  h('path', {
                    d: fp.d,
                    fill: 'none',
                    stroke: fp.color,
                    class: ['kb-boot-flow', isLit ? 'is-lit' : '']
                  }),
                  isLit
                    ? h('circle', { r: 5, fill: fp.color, class: 'kb-boot-pulse-dot' }, [
                        h('animateMotion', {
                          dur: '1.15s',
                          repeatCount: 'indefinite',
                          path: fp.d
                        })
                      ])
                    : null
                ])
              }),

              // 全部硬件节点
              ...NODES.map((nd) => {
                const isLit = activeNodes.has(nd.id)
                const subLines = nd.sub.split('\n')
                return h(
                  'g',
                  {
                    key: nd.id,
                    class: ['kb-boot-node', isLit ? 'is-lit' : '']
                  },
                  [
                    h('rect', {
                      x: nd.x,
                      y: nd.y,
                      width: nd.w,
                      height: nd.h,
                      rx: 10,
                      class: 'kb-boot-node-rect',
                      style: isLit ? { stroke: nd.accent } : undefined
                    }),
                    h('rect', {
                      x: nd.x,
                      y: nd.y,
                      width: 6,
                      height: nd.h,
                      rx: 3,
                      fill: nd.accent,
                      opacity: isLit ? 1 : 0.45
                    }),
                    h(
                      'text',
                      { x: nd.x + 16, y: nd.y + 24, class: 'kb-boot-node-title' },
                      nd.title
                    ),
                    ...subLines.map((line, li) =>
                      h(
                        'text',
                        {
                          key: li,
                          x: nd.x + 16,
                          y: nd.y + 46 + li * 17,
                          class: 'kb-boot-node-sub'
                        },
                        line
                      )
                    )
                  ]
                )
              })
            ]
          )
        ]),

        // 当前阶段详情与存储器实时快照
        h('div', { class: 'kb-boot-detail' }, [
          h('div', { class: 'kb-boot-detail-main' }, [
            h('div', { class: 'kb-boot-detail-title' }, [
              h('span', { class: 'kb-boot-detail-tag' }, st.tag),
              h('strong', null, st.title)
            ]),
            h('div', { class: 'kb-boot-path-chip' }, `数据/控制通路：${st.pathLabel}`),
            h('p', { class: 'kb-boot-summary' }, st.summary),
            h(
              'ul',
              { class: 'kb-boot-points' },
              st.points.map((pt, i) => h('li', { key: i }, pt))
            )
          ]),
          h('div', { class: 'kb-boot-mem-panel' }, [
            h('div', { class: 'kb-boot-mem-title' }, '此刻全片存储器状态快照'),
            ...[
              ['NOR Flash', st.memState.flash, '#0284c7'],
              ['Main SRAM / IPC', st.memState.sram, '#4f46e5'],
              ['Core A TCM', st.memState.tcmA, '#059669'],
              ['Core B TCM', st.memState.tcmB, '#7c3aed'],
              ['External PSRAM', st.memState.extram, '#d97706']
            ].map(([name, desc, color]) =>
              h('div', { key: name, class: 'kb-boot-mem-row' }, [
                h('span', { class: 'kb-boot-mem-dot', style: { background: color } }),
                h('div', { class: 'kb-boot-mem-body' }, [
                  h('div', { class: 'kb-boot-mem-name' }, name),
                  h('div', { class: 'kb-boot-mem-desc' }, desc)
                ])
              ])
            )
          ])
        ])
      ])
    }
  }
})
