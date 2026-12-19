# 嵌入式工程知识库（VitePress + 分层离线字典体系）

线上地址：https://top-ws12345.github.io/

面向有经验嵌入式工程师的**五层技术图谱与可复用工程手册**，聚焦定量模型、形式化边界、失效分析与工程治理。全部内容严格脱敏，仅讨论通用原理与公开标准。

## 站点架构与编写方法

本站基于 **VitePress（Vue 3 + Vite）** 与 **离线工程字典设计体系** 构建，由 GitHub Actions 自动构建发布至 GitHub Pages：

- **双形态视觉框架**：
  - **首页与图谱页**：深蓝渐变 Hero + KPI 统计卡 + **L5 至 L1 彩色架构泳道看板**（点击节点直达）+ 字典式实时筛选表/卡片墙；
  - **文章阅读页**：标准三栏文档布局（左侧常驻 `L1–L5` 分类目录树 + 中间浮起圆角白卡正文 + 右侧滚动联动大纲），附带层级面包屑、专题切换条、双向关联推荐与全局 `Ctrl+K` 本地全文检索。
- **图表高清交互**：内置 SSR 安全的亮/暗自适应 Mermaid 渲染器，全站所有架构图、状态机与时序图均支持**点击打开全屏缩放灯箱**。
- **单一真相源（SSOT）驱动**：文章统一维护于 `docs/posts/YYYY/MM/<slug>.md`，运行 `python scripts/gen_site_data.py` 自动同步 `docs/.vitepress/data/kbData.mjs` 与 `docs/topics.md`。

## 五层知识架构与深度实战专题（5 篇）

- **L5 工程治理与 AI 研发**：机器化架构门禁、[零依赖离线 HTML 工程字典](docs/posts/2026/12/offline-html-engineering-dictionary.md)、[嵌入式 AI Skill 工程化与多 Agent 协同](docs/posts/2026/12/ai-skill-engineering-lifecycle.md)
- **L4 调试与测试方法**：主机侧原生单元测试、偶发故障统计取证
- **L3 通信与协议**：CAN-FD、8 位校验漏检防御、[高并发多路 USB 零拷贝帧池](docs/posts/2026/12/high-throughput-usb-frame-pool.md)
- **L2 实时系统与架构**：链接脚本、缓存一致性、[双核实时控制工程避险](docs/posts/2026/12/dualcore-realtime-control-pitfalls.md)、[RTOS 隐性优先级反转治理](docs/posts/2026/12/rtos-priority-inversion-and-starvation.md)
- **L1 存储与可靠性**：非易失 Flash 与掉电安全 A/B 双槽

## 本地开发与发布前门禁

```bash
# 1. 新增或编辑 docs/posts/ 下的文章后，同步全站索引与知识地图
python scripts/gen_site_data.py

# 2. 执行元数据、脱敏红线与严格格式检查
python scripts/check_posts.py
python scripts/check_posts.py --post docs/posts/2026/12/<slug>.md --strict

# 3. 本地实时预览与生产构建验证
npm run docs:dev
npm run docs:build
```

## 目录说明

- `docs/posts/`：全站技术文章单一真相源（按 `YYYY/MM/` 分组）
- `docs/.vitepress/`：VitePress 配置、主题样式与 Vue 3 看板/字典/灯箱组件
- `docs/playbooks.md`：7 套跨项目工程复用检查表
- `templates/`：可复用的架构注册表、静态门禁脚本、离线 HTML 字典骨架与 Skill 模板
- `scripts/`：站点数据生成器 `gen_site_data.py` 与发布自检门禁 `check_posts.py`
- `.github/workflows/deploy.yml`：GitHub Pages 自动构建与部署工作流
