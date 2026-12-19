import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import LayeredAtlas from './components/LayeredAtlas.mjs'
import DictionaryBrowser from './components/DictionaryBrowser.mjs'
import ArticleBanner from './components/ArticleBanner.mjs'
import ArticleRelated from './components/ArticleRelated.mjs'
import MermaidDiagram from './components/MermaidDiagram.mjs'
import MermaidLightbox from './components/MermaidLightbox.mjs'
import BootFlowAnimator from './components/BootFlowAnimator.mjs'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-before': () => h(ArticleBanner),
      'doc-after': () => h(ArticleRelated),
      'layout-bottom': () => h(MermaidLightbox)
    })
  },
  enhanceApp({ app }) {
    app.component('LayeredAtlas', LayeredAtlas)
    app.component('DictionaryBrowser', DictionaryBrowser)
    app.component('MermaidDiagram', MermaidDiagram)
    app.component('BootFlowAnimator', BootFlowAnimator)
  }
}
