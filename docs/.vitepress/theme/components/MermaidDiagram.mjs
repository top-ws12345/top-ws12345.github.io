import { defineComponent, h, ref, onMounted, watch } from 'vue'
import { useData } from 'vitepress'

export default defineComponent({
  name: 'MermaidDiagram',
  props: {
    code: { type: String, required: true }
  },
  setup(props) {
    const { isDark } = useData()
    const svg = ref('')
    const err = ref('')
    let renderSeq = 0

    async function renderDiagram() {
      if (typeof window === 'undefined') return
      const seq = ++renderSeq
      try {
        const { default: mermaid } = await import('mermaid')
        const dark = isDark.value
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: dark ? 'dark' : 'base',
          themeVariables: dark
            ? {
                background: '#1e293b',
                primaryColor: '#1e3a8a',
                primaryBorderColor: '#60a5fa',
                primaryTextColor: '#f1f5f9',
                secondaryColor: '#312e81',
                tertiaryColor: '#064e3b',
                lineColor: '#94a3b8',
                fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
              }
            : {
                background: '#f8fafc',
                primaryColor: '#eff6ff',
                primaryBorderColor: '#2563eb',
                primaryTextColor: '#0f172a',
                secondaryColor: '#f5f3ff',
                tertiaryColor: '#ecfdf5',
                lineColor: '#475569',
                fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
              }
        })
        const src = decodeURIComponent(props.code)
        const id = `kb-mmd-${Math.random().toString(36).slice(2, 9)}-${seq}`
        const { svg: out } = await mermaid.render(id, src)
        if (seq === renderSeq) {
          svg.value = out
          err.value = ''
        }
      } catch (e) {
        if (seq === renderSeq) {
          err.value = String(e && e.message ? e.message : e)
        }
      }
    }

    onMounted(renderDiagram)
    watch(isDark, renderDiagram)

    return () =>
      h('div', { class: 'mermaid' }, [
        svg.value
          ? h('div', { innerHTML: svg.value })
          : err.value
          ? h('pre', { style: 'text-align:left; font-size:12px; color:#dc2626;' }, `Mermaid 渲染异常：${err.value}`)
          : h('div', { style: 'font-size:13px; color:var(--kb-text-soft); padding:16px 0;' }, '图表渲染中...')
      ])
  }
})
