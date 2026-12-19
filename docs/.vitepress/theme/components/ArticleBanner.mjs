import { defineComponent, h, computed } from 'vue'
import { useData } from 'vitepress'
import { LAYERS, POSTS } from '../../data/kbData.mjs'

export default defineComponent({
  name: 'ArticleBanner',
  setup() {
    const { frontmatter, page } = useData()

    const isPost = computed(() => page.value.relativePath.startsWith('posts/'))
    const layerMeta = computed(() => {
      const code = frontmatter.value.layer || 'L2'
      return LAYERS.find((l) => l.layer === code) || LAYERS[3]
    })

    const seriesList = computed(() => {
      if (!frontmatter.value.series) return []
      return POSTS.filter((p) => p.series === frontmatter.value.series).sort(
        (a, b) => (a.seriesOrder || 99) - (b.seriesOrder || 99)
      )
    })

    const currentUrl = computed(() => '/' + page.value.relativePath.replace(/\.md$/, ''))

    return () => {
      if (!isPost.value) return null
      const lm = layerMeta.value
      const fm = frontmatter.value
      return h('div', { class: 'layer-' + lm.layer }, [
        h('nav', { class: 'kb-art-breadcrumb', 'aria-label': '层级导航' }, [
          h('a', { href: '/' }, '首页看板'),
          h('span', '/'),
          h('a', { href: '/topics' }, '五层知识地图'),
          h('span', '/'),
          h('a', { href: '/topics#' + lm.slug }, `${lm.layer} · ${lm.id}`),
          h('span', '/'),
          h('span', '当前专题')
        ]),
        h('div', { class: 'kb-art-banner' }, [
          h('div', { class: 'kb-art-banner-top' }, [
            h('span', { class: 'kb-lane-code' }, `${lm.layer} · ${lm.id}`),
            fm.series ? h('span', { class: 'kb-star-pill' }, `${fm.series} · 第 ${fm.series_order} 篇`) : null,
            fm.playbook_anchor
              ? h('a', { href: '/playbooks#' + fm.playbook_anchor, class: 'kb-star-pill', style: 'text-decoration:none;' }, '配套复用检查表 →')
              : null,
            fm.date
              ? h('span', { style: 'font-size:0.78rem; color:var(--kb-text-soft); margin-left:auto; font-family:ui-monospace,monospace;' }, String(fm.date).slice(0, 10))
              : null
          ]),
          fm.summary
            ? h('p', { class: 'kb-art-summary' }, [h('strong', '核心提要：'), fm.summary])
            : null
        ]),
        seriesList.value.length > 1
          ? h('div', { class: 'kb-series-bar' }, [
              h('div', { class: 'kb-series-bar-title' }, `专题系列快速切换 · ${fm.series}（共 ${seriesList.value.length} 篇）`),
              h(
                'div',
                { class: 'kb-series-bar-links' },
                seriesList.value.map((sp) =>
                  h(
                    'a',
                    {
                      key: sp.url,
                      href: sp.url,
                      class: ['kb-series-pill', { 'is-current': sp.url === currentUrl.value }]
                    },
                    `${sp.seriesOrder}. ${sp.shortTitle || sp.title}`
                  )
                )
              )
            ])
          : null
      ])
    }
  }
})
