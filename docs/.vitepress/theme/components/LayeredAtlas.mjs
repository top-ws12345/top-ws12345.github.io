import { defineComponent, h, ref, computed } from 'vue'
import { LAYERS, POSTS, SERIES_NAME } from '../../data/kbData.mjs'

const LAYER_BRIEF = {
  L5: '架构门禁 · 离线字典 · 模块体系 · AI Skill',
  L4: '主机单测 · 硬件解耦接缝 · 统计取证',
  L3: 'CAN-FD · USB UVC · 零拷贝 · 校验防御',
  L2: '双核控制 · RTOS 调度 · 内存布局 · 全链路',
  L1: '非易失存储 · A/B 双槽 · 掉电安全'
}

const PORTALS = [
  {
    code: 'MAP',
    title: '五层知识地图',
    desc: '查看 L1–L5 依赖关系、推荐阅读路径与各层完整摘要表',
    href: '/topics',
    accent: 'var(--l2)'
  },
  {
    code: 'INDEX',
    title: '标签与字典检索',
    desc: '按关键词、架构层与技术标签多维筛选，支持表格与卡片视图',
    href: '/tags',
    accent: 'var(--l3)'
  },
  {
    code: 'OPS',
    title: '工程复用手册（7 套）',
    desc: '架构门禁、上板安全、Bring-up 核验与 AI Skill 标准清单',
    href: '/playbooks',
    accent: 'var(--l1)'
  }
]

export default defineComponent({
  name: 'LayeredAtlas',
  setup() {
    const mode = ref('all') // 'all' | 'series'

    const seriesCount = computed(() => POSTS.filter((p) => p.series === SERIES_NAME).length)
    const totalDiagrams = computed(() => POSTS.reduce((acc, p) => acc + (p.diagrams || 0), 0))

    const orderedLanes = computed(() =>
      ['L5', 'L4', 'L3', 'L2', 'L1'].map((code) => {
        const meta = LAYERS.find((l) => l.layer === code)
        const allItems = POSTS.filter((p) => p.layer === code)
        const items =
          mode.value === 'series'
            ? allItems
                .filter((p) => p.series === SERIES_NAME)
                .sort((a, b) => (a.seriesOrder || 99) - (b.seriesOrder || 99))
            : allItems
        return {
          ...meta,
          brief: LAYER_BRIEF[code] || meta.description,
          totalCount: allItems.length,
          items
        }
      })
    )

    function openSearch() {
      const btn = document.querySelector('.VPNavBarSearch button, .DocSearch-Button')
      if (btn) btn.click()
    }

    return () =>
      h('div', { class: 'kb-home' }, [
        // 1. 极简页头 + 单行指标条
        h('header', { class: 'kb-home-head' }, [
          h('div', { class: 'kb-home-head-main' }, [
            h('div', { class: 'kb-home-brand' }, [
              h('div', { class: 'kb-home-eyebrow' }, 'EMBEDDED SYSTEMS ARCHITECTURE · L1–L5'),
              h('h1', { class: 'kb-home-title' }, '嵌入式工程知识库'),
              h(
                'p',
                { class: 'kb-home-lead' },
                '按 L5 工程治理至 L1 存储底座自顶向下组织的实战技术体系，聚焦定量模型、失效边界与可复用工程验证。'
              )
            ]),
            h('div', { class: 'kb-home-actions' }, [
              h('button', { type: 'button', class: 'kb-act-btn kb-act-primary', onClick: openSearch }, '⌘K 全站检索'),
              h('a', { class: 'kb-act-btn kb-act-secondary', href: '/tags' }, '标签字典 →')
            ])
          ]),
          h('div', { class: 'kb-meta-strip' }, [
            h('span', [h('strong', String(POSTS.length)), ' 篇专题']),
            h('span', { class: 'kb-meta-dot', 'aria-hidden': 'true' }, '·'),
            h('span', [h('strong', '5'), ' 大架构层']),
            h('span', { class: 'kb-meta-dot', 'aria-hidden': 'true' }, '·'),
            h('span', [h('strong', String(seriesCount.value)), ' 篇深度实战连载']),
            h('span', { class: 'kb-meta-dot', 'aria-hidden': 'true' }, '·'),
            h('span', [h('strong', `${totalDiagrams.value}+`), ' 张架构与时序图']),
            h('span', { class: 'kb-meta-dot', 'aria-hidden': 'true' }, '·'),
            h('span', [h('strong', '7'), ' 套工程复用手册'])
          ])
        ]),

        // 2. 核心主视觉：L5 → L1 紧凑分层架构栈
        h('section', { class: 'kb-arch-section', 'aria-label': 'L5 至 L1 分层架构总览' }, [
          h('div', { class: 'kb-arch-bar' }, [
            h('div', { class: 'kb-arch-bar-left' }, [
              h('h2', { class: 'kb-arch-heading' }, 'L5 → L1 系统分层架构'),
              h('span', { class: 'kb-arch-note' }, '自顶向下治理验证，自底向上支撑实时执行')
            ]),
            h('div', { class: 'kb-seg', role: 'tablist', 'aria-label': '视图切换' }, [
              h(
                'button',
                {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': mode.value === 'all',
                  class: ['kb-seg-btn', { 'is-active': mode.value === 'all' }],
                  onClick: () => {
                    mode.value = 'all'
                  }
                },
                `全部专题 (${POSTS.length})`
              ),
              h(
                'button',
                {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': mode.value === 'series',
                  class: ['kb-seg-btn', { 'is-active': mode.value === 'series' }],
                  onClick: () => {
                    mode.value = 'series'
                  }
                },
                `深度实战连载 (${seriesCount.value})`
              )
            ])
          ]),

          h(
            'div',
            { class: 'kb-stack' },
            orderedLanes.value.map((lane) => {
              const isEmptyInMode = lane.items.length === 0
              return h(
                'div',
                {
                  key: lane.layer,
                  class: ['kb-stack-row', 'layer-' + lane.layer, { 'is-dim': isEmptyInMode }]
                },
                [
                  h(
                    'a',
                    {
                      class: 'kb-stack-head',
                      href: '/topics#' + lane.slug,
                      title: `查看 ${lane.layer} ${lane.id} 阅读路线与详解`
                    },
                    [
                      h('div', { class: 'kb-stack-head-top' }, [
                        h('span', { class: 'kb-lane-code' }, lane.layer),
                        h('span', { class: 'kb-stack-name' }, lane.id),
                        h('span', { class: 'kb-stack-cnt' }, `${lane.items.length}`)
                      ]),
                      h('div', { class: 'kb-stack-brief' }, lane.brief)
                    ]
                  ),
                  h(
                    'div',
                    { class: 'kb-stack-body' },
                    isEmptyInMode
                      ? [
                          h(
                            'a',
                            { class: 'kb-stack-empty', href: '/topics#' + lane.slug },
                            `本层暂无连载篇目，查看全部 ${lane.totalCount} 篇基础专题 →`
                          )
                        ]
                      : lane.items.map((item) => {
                          const isSeries = item.series === SERIES_NAME
                          return h(
                            'a',
                            {
                              key: item.url,
                              href: item.url,
                              class: ['kb-item-link', { 'is-series': isSeries }],
                              title: `${item.title}\n${item.summary}`
                            },
                            [
                              h('span', { class: 'kb-item-dot', 'aria-hidden': 'true' }),
                              h('span', { class: 'kb-item-text' }, item.shortTitle || item.title),
                              isSeries
                                ? h('span', { class: 'kb-item-badge' }, `连载 ${item.seriesOrder}`)
                                : null,
                              h('span', { class: 'kb-item-arrow', 'aria-hidden': 'true' }, '→')
                            ]
                          )
                        })
                  )
                ]
              )
            })
          )
        ]),

        // 3. 底部三入口清晰分流
        h('section', { class: 'kb-portal-section', 'aria-label': '快速入口' }, [
          h(
            'div',
            { class: 'kb-portal-grid' },
            PORTALS.map((p) =>
              h(
                'a',
                {
                  key: p.href,
                  href: p.href,
                  class: 'kb-portal-card',
                  style: `--portal-accent: ${p.accent}`
                },
                [
                  h('div', { class: 'kb-portal-top' }, [
                    h('span', { class: 'kb-portal-code' }, p.code),
                    h('span', { class: 'kb-portal-arrow', 'aria-hidden': 'true' }, '→')
                  ]),
                  h('div', { class: 'kb-portal-title' }, p.title),
                  h('p', { class: 'kb-portal-desc' }, p.desc)
                ]
              )
            )
          )
        ])
      ])
  }
})
