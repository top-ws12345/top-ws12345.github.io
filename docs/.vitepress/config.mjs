import { defineConfig } from 'vitepress'
import { LAYERS, POSTS, SERIES_NAME } from './data/kbData.mjs'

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
  head: [
    ['meta', { name: 'theme-color', content: '#1e3a8a' }]
  ],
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
      message: '基于 VitePress 与分层离线字典设计体系构建 · 仅讨论通用原理与公开标准',
      copyright: 'Embedded Engineering Knowledge Atlas'
    }
  }
})
