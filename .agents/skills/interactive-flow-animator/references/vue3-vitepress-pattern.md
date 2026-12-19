# VitePress Vue 3 交互式 SVG 动图组件参考骨架

## 1. 组件实现要点（SSR 安全 + 零外部依赖）

- 文件位置：`docs/.vitepress/theme/components/<Topic>Animator.mjs`
- 渲染方式：使用 Vue 3 `defineComponent` + `h()` 渲染函数，避免在无模板编译器环境下运行时报错。
- 动画核心：
  - CSS 流动虚线：`stroke-dasharray: 6 5; animation: kbBootDash 0.95s linear infinite;`
  - 沿路径移动的数据包粒子：
    ```js
    isLit
      ? h('circle', { r: 5, fill: fp.color }, [
          h('animateMotion', { dur: '1.15s', repeatCount: 'indefinite', path: fp.d })
        ])
      : null
    ```
- 生命周期清理：在 `onBeforeUnmount` 中调用 `clearInterval`，严禁在 `setup()` 顶层直接启动 `setInterval`（避免 SSR 泄漏）。

## 2. 主题注册方式

在 `docs/.vitepress/theme/index.mjs` 中：

```js
import MyFlowAnimator from './components/MyFlowAnimator.mjs'

export default {
  // ...
  enhanceApp({ app }) {
    app.component('MyFlowAnimator', MyFlowAnimator)
  }
}
```

在任意 Markdown 博文中直接插入标签即可生效：

```markdown
<MyFlowAnimator />
```

## 3. 配色语义约定（适配浅色/深色主题）

| 语义 | 推荐色值 | 适用通路 |
| --- | --- | --- |
| 引导与主搬运 | `#2563eb` | BootROM、主镜像装载 |
| 本地零等待内存 | `#059669` | TCM、栈、RTOS 堆 |
| 跨核与实时从核 | `#7c3aed` | 从核镜像、实时闭环 |
| 参数与标定数据 | `#0d9488` / `#db2777` | A/B 参数恢复、跨核标定投递 |
| 外部大容量内存 | `#d97706` | PSRAM / HyperRAM 帧池 |
| 运行期回写/告警 | `#e11d48` | 掉电安全落盘、异常回退 |
