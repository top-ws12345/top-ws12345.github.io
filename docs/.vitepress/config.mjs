import { defineConfig } from 'vitepress'
import { LAYERS, POSTS, SERIES_NAME } from './data/kbData.mjs'

const SITE_URL = 'https://top-ws12345.github.io'

const seriesItems = POSTS
  .filter((p) => p.series === SERIES_NAME)
  .sort((a, b) => (a.seriesOrder || 99) - (b.seriesOrder || 99))
  .map((p) => ({
    text: `${p.seriesOrder}. ${p.shortTitle || p.title}`,
    link: p.url
  }))

const sidebarGroups = [
  {
    text: '★ 深度实战专题（5 篇）',
    collapsed: false,
    items: seriesItems
  },
  ...LAYERS.map((layer) => ({
    text: `${layer.layer} · ${layer.id}`,
    collapsed: false,
    items: POSTS.filter((p) => p.layer === layer.layer).map((p) => ({
      text: p.shortTitle || p.title,
      link: p.url
    }))
  })),
  {
    text: '总览与复用工具',
    collapsed: false,
    items: [
      { text: '首页彩色泳道看板', link: '/' },
      { text: '五层知识地图', link: '/topics' },
      { text: '工程复用手册（7 套）', link: '/playbooks' },
      { text: '标签与字典检索', link: '/tags' },
      { text: '关于与编写方法', link: '/about' }
    ]
  }
]

export default defineConfig({
  lang: 'zh-CN',
  title: '嵌入式工程知识库',
  description: '面向有经验嵌入式工程师的 L1–L5 分层技术图谱、离线字典式检索与可复用工程手册。',
  cleanUrls: true,
  lastUpdated: false,
  srcExclude: ['WRITING_GUIDE.md'],
  sitemap: {
    hostname: SITE_URL
  },
  head: [
    ['meta', { name: 'theme-color', content: '#1e3a8a' }],
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: '嵌入式工程知识库 RSS', href: '/feed.xml' }]
  ],
  transformHead({ pageData }) {
    const heads = []
    const relPath = pageData.relativePath.replace(/index\.md$/, '').replace(/\.md$/, '')
    const canonical = relPath ? `${SITE_URL}/${relPath}` : `${SITE_URL}/`
    const fm = pageData.frontmatter || {}
    const title = fm.title || pageData.title || '嵌入式工程知识库'
    const desc =
      fm.summary ||
      pageData.description ||
      '面向有经验嵌入式工程师的 L1–L5 分层技术图谱、离线字典式检索与可复用工程手册。'
    const isPost = pageData.relativePath.startsWith('posts/')

    heads.push(['link', { rel: 'canonical', href: canonical }])
    heads.push(['meta', { property: 'og:site_name', content: '嵌入式工程知识库' }])
    heads.push(['meta', { property: 'og:locale', content: 'zh_CN' }])
    heads.push(['meta', { property: 'og:type', content: isPost ? 'article' : 'website' }])
    heads.push(['meta', { property: 'og:title', content: title }])
    heads.push(['meta', { property: 'og:description', content: desc }])
    heads.push(['meta', { property: 'og:url', content: canonical }])
    heads.push(['meta', { name: 'twitter:card', content: 'summary' }])
    heads.push(['meta', { name: 'twitter:title', content: title }])
    heads.push(['meta', { name: 'twitter:description', content: desc }])

    if (isPost) {
      const layerCode = fm.layer || 'L2'
      const layerMeta = LAYERS.find((l) => l.layer === layerCode)
      const articleLd = {
        '@context': 'https://schema.org',
        '@type': 'TechArticle',
        headline: title,
        description: desc,
        datePublished: String(fm.date || '').slice(0, 10),
        url: canonical,
        inLanguage: 'zh-CN',
        keywords: Array.isArray(fm.tags) ? fm.tags.join(', ') : '',
        about: layerMeta ? `${layerMeta.layer} ${layerMeta.id}` : '嵌入式系统工程'
      }
      const breadcrumbLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '五层知识地图', item: `${SITE_URL}/topics` },
          { '@type': 'ListItem', position: 3, name: title, item: canonical }
        ]
      }
      heads.push(['script', { type: 'application/ld+json' }, JSON.stringify(articleLd)])
      heads.push(['script', { type: 'application/ld+json' }, JSON.stringify(breadcrumbLd)])
    }
    return heads
  },
  markdown: {
    config(md) {
      const defaultFence = md.renderer.rules.fence
      md.renderer.rules.fence = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        if (token.info.trim().toLowerCase() === 'mermaid') {
          const encoded = encodeURIComponent(token.content)
          return `<MermaidDiagram code="${encoded}" />\n`
        }
        return defaultFence ? defaultFence(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
      }
    }
  },
  themeConfig: {
    siteTitle: '嵌入式工程知识库',
    nav: [
      { text: '首页看板', link: '/' },
      { text: '五层知识地图', link: '/topics' },
      {
        text: '深度实战专题',
        items: seriesItems
      },
      { text: '复用手册', link: '/playbooks' },
      { text: '标签字典', link: '/tags' },
      { text: '关于', link: '/about' }
    ],
    sidebar: sidebarGroups,
    outline: {
      level: [2, 3],
      label: '本页章节导航'
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: {
            buttonText: '全站检索',
            buttonAriaLabel: '全站检索'
          },
          modal: {
            noResultsText: '未找到匹配内容',
            resetButtonTitle: '清空查询',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },
    docFooter: {
      prev: '上一篇专题',
      next: '下一篇专题'
    },
    returnToTopLabel: '返回顶部',
    sidebarMenuLabel: '架构层级目录',
    darkModeSwitchLabel: '主题切换',
    lightModeSwitchTitle: '切换至浅色模式',
    darkModeSwitchTitle: '切换至深色模式',
    footer: {
      message: '基于 VitePress 与分层离线字典设计体系构建 · <a href="/feed.xml">RSS 订阅</a> · <a href="/sitemap.xml">站点地图</a>',
      copyright: 'Embedded Engineering Knowledge Atlas · 仅讨论通用原理与公开标准'
    }
  }
})
