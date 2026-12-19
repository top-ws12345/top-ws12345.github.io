import { defineComponent, h, computed } from 'vue'
import { LAYERS, POSTS, SERIES_NAME } from '../../data/kbData.mjs'

export default defineComponent({
  name: 'LayeredAtlas',
  setup() {
    const orderedLanes = computed(() =>
      ['L5', 'L4', 'L3', 'L2', 'L1'].map((code) => {
        const meta = LAYERS.find((l) => l.layer === code)
        const items = POSTS.filter((p) => p.layer === code)
        return { ...meta, items }
      })
    )

    const seriesPosts = computed(() =>
      POSTS.filter((p) => p.series === SERIES_NAME).sort((a, b) => (a.seriesOrder || 99) - (b.seriesOrder || 99))
    )

    const totalDiagrams = computed(() => POSTS.reduce((acc, p) => acc + (p.diagrams || 0), 0))

    function openSearch() {
      const btn = document.querySelector('.VPNavBarSearch button, .DocSearch-Button')
      if (btn) btn.click()
    }

    return () =>
      h('div', [
        h('div', { class: 'kb-hero' }, [
          h('div', { class: 'kb-hero-kicker' }, 'EMBEDDED SYSTEMS ENGINEERING ATLAS · L1–L5 分层知识图谱'),
          h('h1', '嵌入式工程知识库'),
          h('p', [
            '面向有经验嵌入式工程师的分层技术图谱与可复用工程手册：按 ',
            h('strong', 'L1 存储底座 → L2 实时双核与 RTOS → L3 高吞吐通信 → L4 离线测试取证 → L5 工程治理与 AI 协同'),
            ' 逐层展开，聚焦定量模型、失效边界、可视化图表与可操作验证。'
          ]),
          h('div', { class: 'kb-hero-actions' }, [
            h('button', { type: 'button', class: 'kb-btn kb-btn-primary', onClick: openSearch }, '⌘K / Ctrl+K 全站瞬时检索'),
            h('a', { class: 'kb-btn kb-btn-ghost', href: '/topics' }, '进入五层知识地图 →'),
            h('a', { class: 'kb-btn kb-btn-ghost', href: '/playbooks' }, '打开 7 套工程复用手册 →')
          ])
        ]),

        h('div', { class: 'kb-kpi-grid' }, [
          h('div', { class: 'kb-kpi-card', style: '--kpi-accent: var(--l2)' }, [
            h('div', { class: 'kb-kpi-label' }, '系统专题文章'),
            h('div', { class: 'kb-kpi-val' }, String(POSTS.length)),
            h('div', { class: 'kb-kpi-sub' }, '覆盖 5 大架构层级，双向互链')
          ]),
          h('div', { class: 'kb-kpi-card', style: '--kpi-accent: var(--l5)' }, [
            h('div', { class: 'kb-kpi-label' }, '深度实战系列'),
            h('div', { class: 'kb-kpi-val' }, `${seriesPosts.value.length} 篇`),
            h('div', { class: 'kb-kpi-sub' }, '双核 / RTOS / USB / HTML 字典 / AI Skill')
          ]),
          h('div', { class: 'kb-kpi-card', style: '--kpi-accent: var(--l3)' }, [
            h('div', { class: 'kb-kpi-label' }, '可视化架构与时序图'),
            h('div', { class: 'kb-kpi-val' }, `${totalDiagrams.value}+`),
            h('div', { class: 'kb-kpi-sub' }, '全站 Mermaid 图表支持点击放大')
          ]),
          h('div', { class: 'kb-kpi-card', style: '--kpi-accent: var(--l1)' }, [
            h('div', { class: 'kb-kpi-label' }, '可复用检查表与模板'),
            h('div', { class: 'kb-kpi-val' }, '7 套'),
            h('div', { class: 'kb-kpi-sub' }, '门禁 · 安全 · Bring-up · Skill · 脱敏')
          ])
        ]),

        h('div', { class: 'kb-sec-head' }, [
          h('h2', { class: 'kb-sec-title' }, '五层彩色架构泳道全景（点击任意节点直达专题）'),
          h('span', { class: 'kb-sec-sub' }, '自顶向下治理与验证，自底向上支撑实时执行')
        ]),

        h(
          'div',
          { class: 'kb-swimlanes' },
          orderedLanes.value.map((lane) =>
            h('div', { key: lane.layer, class: ['kb-lane', 'layer-' + lane.layer] }, [
              h('div', { class: 'kb-lane-meta' }, [
                h('div', [
                  h('div', { class: 'kb-lane-top' }, [
                    h('span', { class: 'kb-lane-code' }, lane.layer),
                    h('span', { class: 'kb-lane-count' }, `${lane.items.length} 篇专题`)
                  ]),
                  h('div', { class: 'kb-lane-name' }, lane.id),
                  h('p', { class: 'kb-lane-desc' }, lane.description)
                ]),
                h(
                  'a',
                  {
                    href: '/topics#' + lane.slug,
                    style: 'font-size:0.8rem; font-weight:700; color:var(--lane-color); text-decoration:none;'
                  },
                  '阅读路径与本层详解 →'
                )
              ]),
              h(
                'div',
                { class: 'kb-lane-cards' },
                lane.items.map((item) =>
                  h(
                    'a',
                    {
                      key: item.url,
                      href: item.url,
                      class: ['kb-node-card', { 'is-featured': item.series === SERIES_NAME }]
                    },
                    [
                      h('div', { class: 'kb-node-title' }, item.shortTitle || item.title),
                      h('div', { class: 'kb-node-meta' }, [
                        h('span', `${item.diagrams} 张图 · ${item.date}`),
                        item.series === SERIES_NAME
                          ? h('span', { class: 'kb-star-pill' }, `深度专题 ${item.seriesOrder}`)
                          : null
                      ])
                    ]
                  )
                )
              )
            ])
          )
        ),

        h('div', { class: 'kb-sec-head' }, [
          h('h2', { class: 'kb-sec-title' }, '嵌入式核心实战深度专题（5 篇连载）'),
          h('span', { class: 'kb-sec-sub' }, '每篇含 4 张架构/状态机/时序图、定量模型与验证清单')
        ]),

        h(
          'div',
          { class: 'kb-series-grid' },
          seriesPosts.value.map((sp) =>
            h('a', { key: sp.url, href: sp.url, class: ['kb-series-card', 'layer-' + sp.layer] }, [
              h('div', [
                h('div', { style: 'display:flex; align-items:center; justify-content:space-between; gap:6px;' }, [
                  h('span', { class: 'kb-lane-code' }, sp.layer),
                  h('span', { style: 'font-size:0.76rem; color:var(--kb-text-soft); font-weight:700;' }, `专题 ${sp.seriesOrder} / ${seriesPosts.value.length}`)
                ]),
                h('h3', sp.shortTitle || sp.title),
                h('p', sp.summary)
              ]),
              h('div', { class: 'kb-series-foot' }, [
                h('span', `${sp.diagrams} 张图表`),
                h('span', '阅读详情 →')
              ])
            ])
          )
        )
      ])
  }
})
