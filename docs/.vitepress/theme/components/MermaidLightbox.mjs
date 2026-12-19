import { defineComponent, h, ref, onMounted, onUnmounted } from 'vue'

export default defineComponent({
  name: 'MermaidLightbox',
  setup() {
    const open = ref(false)
    const svgHtml = ref('')
    const scale = ref(1.25)

    function onDocClick(e) {
      const box = e.target && e.target.closest ? e.target.closest('.mermaid') : null
      if (!box) return
      const svg = box.querySelector('svg')
      if (!svg) return
      svgHtml.value = svg.outerHTML
      scale.value = 1.25
      open.value = true
    }

    function onKeydown(e) {
      if (e.key === 'Escape' && open.value) open.value = false
    }

    function zoom(delta) {
      scale.value = Math.min(3.0, Math.max(0.5, +(scale.value + delta).toFixed(2)))
    }

    onMounted(() => {
      document.addEventListener('click', onDocClick)
      document.addEventListener('keydown', onKeydown)
    })

    onUnmounted(() => {
      document.removeEventListener('click', onDocClick)
      document.removeEventListener('keydown', onKeydown)
    })

    return () => {
      if (!open.value) return null
      return h(
        'div',
        {
          class: 'kb-lightbox',
          onClick: (e) => {
            if (e.target === e.currentTarget) open.value = false
          }
        },
        [
          h('div', { class: 'kb-lightbox-bar' }, [
            h('strong', `架构图高清预览（当前缩放 ${Math.round(scale.value * 100)}%）`),
            h('div', { class: 'kb-lightbox-tools' }, [
              h('button', { class: 'kb-lightbox-btn', type: 'button', onClick: () => zoom(-0.25) }, '缩小 −'),
              h('button', { class: 'kb-lightbox-btn', type: 'button', onClick: () => { scale.value = 1.25 } }, '重置'),
              h('button', { class: 'kb-lightbox-btn', type: 'button', onClick: () => zoom(0.25) }, '放大 +'),
              h('button', { class: 'kb-lightbox-btn', type: 'button', onClick: () => { open.value = false } }, '关闭 (ESC)')
            ])
          ]),
          h(
            'div',
            {
              class: 'kb-lightbox-stage',
              onClick: (e) => {
                if (e.target === e.currentTarget) open.value = false
              }
            },
            [h('div', { style: { transform: `scale(${scale.value})` }, innerHTML: svgHtml.value })]
          )
        ]
      )
    }
  }
})
