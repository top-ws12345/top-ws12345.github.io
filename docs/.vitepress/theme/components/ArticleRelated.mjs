import { defineComponent, h, computed } from 'vue'
import { useData } from 'vitepress'
import { POSTS, LAYERS } from '../../data/kbData.mjs'

export default defineComponent({
  name: 'ArticleRelated',
  setup() {
    const { frontmatter, page } = useData()

    const isPost = computed(() => page.value.relativePath.startsWith('posts/'))
    const currentUrl = computed(() => '/' + page.value.relativePath.replace(/\.md$/, ''))
    const currentLayer = computed(() => frontmatter.value.layer || 'L2')

    const relatedPosts = computed(() => {
      const rels = frontmatter.value.related || []
      const matched = []
      for (const slug of rels) {
        const found = POSTS.find((p) => p.slug === slug && p.url !== currentUrl.value)
        if (found) matched.push(found)
      }
      return matched
    })

    const peerPosts = computed(() => {
      const relUrls = new Set(relatedPosts.value.map((p) => p.url))
      return POSTS.filter((p) => p.layer === currentLayer.value && p.url !== currentUrl.value && !relUrls.has(p.url)).slice(0, 4)
    })

    const layerMeta = computed(() => LAYERS.find((l) => l.layer === currentLayer.value) || LAYERS[3])

    return () => {
      if (!isPost.value) return null
      return h('div', { class: 'kb-related-wrap' }, [
        relatedPosts.value.length
          ? h('div', [
              h('h3', { style: 'margin:0 0 8px; font-size:0.96rem;' }, '双向关联专题跳转'),
              h(
                'div',
                { class: 'kb-related-grid' },
                relatedPosts.value.map((rp) =>
                  h('a', { key: rp.url, href: rp.url, class: ['kb-related-card', 'layer-' + rp.layer] }, [
                    h('small', `${rp.layer} · ${rp.category} · ${rp.diagrams} 张图`),
                    h('strong', `${rp.shortTitle || rp.title} →`)
                  ])
                )
              )
            ])
          : null,
        peerPosts.value.length
          ? h('div', [
              h('h3', { style: 'margin:14px 0 8px; font-size:0.96rem;' }, `同层延伸阅读 · ${layerMeta.value.layer} ${layerMeta.value.id}`),
              h(
                'div',
                { class: 'kb-related-grid' },
                peerPosts.value.map((pp) =>
                  h('a', { key: pp.url, href: pp.url, class: ['kb-related-card', 'layer-' + pp.layer] }, [
                    h('small', `${pp.layer} · ${pp.date} · ${pp.diagrams} 张图`),
                    h('strong', `${pp.shortTitle || pp.title} →`)
                  ])
                )
              )
            ])
          : null,
        h('div', { class: 'kb-chip-row', style: 'margin-top:14px;' }, [
          h('a', { class: 'kb-series-pill', href: '/' }, '全站彩色泳道首页'),
          h('a', { class: 'kb-series-pill', href: '/topics' }, '五层知识地图'),
          h('a', { class: 'kb-series-pill', href: '/playbooks' }, '工程复用手册'),
          h('a', { class: 'kb-series-pill', href: '/tags' }, '标签字典')
        ])
      ])
    }
  }
})
