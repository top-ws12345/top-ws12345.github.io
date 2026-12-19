import { defineComponent, h, ref, computed } from 'vue'
import { LAYERS, POSTS, SERIES_NAME } from '../../data/kbData.mjs'

export default defineComponent({
  name: 'DictionaryBrowser',
  props: {
    initialLayer: { type: String, default: 'ALL' }
  },
  setup(props) {
    const query = ref('')
    const activeLayer = ref(props.initialLayer)
    const activeTag = ref('')
    const viewMode = ref('table')

    const allTags = computed(() => {
      const counts = new Map()
      for (const p of POSTS) {
        for (const t of p.tags || []) counts.set(t, (counts.get(t) || 0) + 1)
      }
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 16)
    })

    const filtered = computed(() => {
      const q = query.value.trim().toLowerCase()
      return POSTS.filter((p) => {
        const layerOk =
          activeLayer.value === 'ALL' ||
          (activeLayer.value === 'SERIES' && p.series === SERIES_NAME) ||
          p.layer === activeLayer.value
        const tagOk = !activeTag.value || (p.tags || []).includes(activeTag.value)
        const text = `${p.title} ${p.shortTitle} ${p.summary} ${p.category} ${p.layer} ${(p.tags || []).join(' ')}`.toLowerCase()
        const qOk = !q || text.includes(q)
        return layerOk && tagOk && qOk
      })
    })

    function toggleTag(t) {
      activeTag.value = activeTag.value === t ? '' : t
    }

    return () =>
      h('div', { class: 'kb-dict-panel' }, [
        h('div', { class: 'kb-dict-toolbar' }, [
          h('input', {
            class: 'kb-dict-input',
            type: 'search',
            value: query.value,
            placeholder: '字典式实时检索：输入关键词（双核、优先级反转、USB、HTML、Skill、Flash、CAN-FD、看门狗）...',
            onInput: (e) => { query.value = e.target.value }
          }),
          h(
            'span',
            { style: 'font-size:0.84rem; font-weight:700; color:var(--kb-text-soft); font-family:ui-monospace,monospace;' },
            `命中 ${filtered.value.length} / ${POSTS.length} 篇`
          ),
          h(
            'button',
            { type: 'button', class: ['kb-chip', { 'is-active': viewMode.value === 'table' }], onClick: () => { viewMode.value = 'table' } },
            '字典表'
          ),
          h(
            'button',
            { type: 'button', class: ['kb-chip', { 'is-active': viewMode.value === 'cards' }], onClick: () => { viewMode.value = 'cards' } },
            '卡片墙'
          )
        ]),

        h('div', { class: 'kb-chip-row' }, [
          h(
            'button',
            { type: 'button', class: ['kb-chip', { 'is-active': activeLayer.value === 'ALL' }], onClick: () => { activeLayer.value = 'ALL' } },
            '全部层级'
          ),
          ...LAYERS.map((l) =>
            h(
              'button',
              {
                key: l.layer,
                type: 'button',
                class: ['kb-chip', { 'is-active': activeLayer.value === l.layer }],
                onClick: () => { activeLayer.value = l.layer }
              },
              `${l.layer} ${l.id}`
            )
          ),
          h(
            'button',
            { type: 'button', class: ['kb-chip', { 'is-active': activeLayer.value === 'SERIES' }], onClick: () => { activeLayer.value = 'SERIES' } },
            '深度实战专题'
          )
        ]),

        h('div', { class: 'kb-chip-row', style: 'margin-bottom:16px;' }, [
          ...allTags.value.map(([tag, cnt]) =>
            h(
              'button',
              {
                key: tag,
                type: 'button',
                class: ['kb-chip', { 'is-active': activeTag.value === tag }],
                style: 'font-size:0.75rem; padding:2px 9px;',
                onClick: () => toggleTag(tag)
              },
              `#${tag} (${cnt})`
            )
          ),
          activeTag.value || query.value || activeLayer.value !== 'ALL'
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'kb-chip',
                  style: 'font-size:0.75rem;',
                  onClick: () => {
                    activeTag.value = ''
                    query.value = ''
                    activeLayer.value = 'ALL'
                  }
                },
                '重置筛选'
              )
            : null
        ]),

        viewMode.value === 'table'
          ? h('div', { style: 'overflow-x:auto;' }, [
              h('table', { class: 'kb-dict-table' }, [
                h('thead', [
                  h('tr', [
                    h('th', { style: 'width:86px;' }, '架构层'),
                    h('th', { style: 'min-width:240px;' }, '专题标题（点击直达）'),
                    h('th', '核心提要'),
                    h('th', { style: 'width:155px;' }, '标签与图表')
                  ])
                ]),
                h(
                  'tbody',
                  filtered.value.map((p) =>
                    h('tr', { key: p.url, class: 'layer-' + p.layer }, [
                      h('td', [
                        h('span', { class: 'kb-lane-code' }, p.layer),
                        h('div', { style: 'font-size:0.72rem; color:var(--kb-text-soft); margin-top:4px;' }, p.date)
                      ]),
                      h('td', [
                        h('a', { href: p.url, style: 'font-weight:700; color:var(--kb-text); text-decoration:none;' }, p.title),
                        p.series
                          ? h('div', { style: 'margin-top:4px;' }, [h('span', { class: 'kb-star-pill' }, `${p.series} · #${p.seriesOrder}`)])
                          : null
                      ]),
                      h('td', { style: 'color:var(--kb-text-muted); line-height:1.55;' }, p.summary),
                      h('td', [
                        h('div', { style: 'font-size:0.76rem; font-weight:700; color:var(--lane-color); margin-bottom:4px;' }, `${p.diagrams} 张 Mermaid 图`),
                        ...(p.tags || []).slice(0, 3).map((t) => h('span', { key: t, class: 'kb-tag-mini' }, `#${t}`))
                      ])
                    ])
                  )
                )
              ])
            ])
          : h(
              'div',
              { class: 'kb-series-grid', style: 'margin-bottom:0;' },
              filtered.value.map((p) =>
                h('a', { key: p.url, href: p.url, class: ['kb-series-card', 'layer-' + p.layer] }, [
                  h('div', [
                    h('div', { style: 'display:flex; justify-content:space-between; align-items:center;' }, [
                      h('span', { class: 'kb-lane-code' }, `${p.layer} · ${p.category}`),
                      h('span', { style: 'font-size:0.75rem; color:var(--kb-text-soft);' }, p.date)
                    ]),
                    h('h3', p.shortTitle || p.title),
                    h('p', p.summary)
                  ]),
                  h('div', { class: 'kb-series-foot' }, [
                    h('span', `${p.diagrams} 张图表`),
                    h('span', '进入阅读 →')
                  ])
                ])
              )
            )
      ])
  }
})
