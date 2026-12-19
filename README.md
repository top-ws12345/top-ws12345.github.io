# 嵌入式工程知识库（top-ws12345.github.io）

面向有经验嵌入式工程师的技术沉淀仓库与 GitHub Pages 站点（<https://top-ws12345.github.io>），聚焦**定量模型、形式化边界、方案取舍、失效分析与可复用工程模板**。所有内容均基于通用原理与公开标准，严格脱敏。

## 知识体系

| 专题支柱 | 覆盖主题 |
|---|---|
| **实时系统与架构** | 非对称双核并发失效模式、RTOS 优先级与过载取舍、链接脚本与缓存一致性 |
| **通信与协议** | CAN-FD 位时序与故障边界、8 位校验漏检与三层防御、USB 主机 UVC 整帧重组 |
| **存储与可靠性** | Flash 特性、掉电安全 A/B 双槽参数存储与故障注入 |
| **调试与测试方法** | 偶发故障统计取证模型、硬件解耦与嵌入式 C 主机侧原生测试 |
| **工程治理与 AI 研发** | 架构机器化门禁、单一来源生成物、上板安全规程、嵌入式 AI Agent Skill 体系 |

## 仓库目录结构

```text
.
├── _config.yml                 # Jekyll 与导航配置
├── _data/topics.yml            # 五大知识支柱单一定义源
├── _includes/ & _layouts/      # 页面布局、样式与 Mermaid 渲染
├── _posts/                     # 全部技术文章（按专题自动聚合）
├── index.md                    # 知识库首页（支柱卡片 + 全部文章）
├── pages/                      # 专题地图、复用手册、标签索引、关于
├── templates/                  # 可跨项目复用的模板（文章 / AI Skill / 架构登记表）
├── scripts/check_posts.py      # 发布前自动自检（元数据、分类、脱敏、格式）
└── docs/WRITING_GUIDE.md       # 长期写作、沉淀与发布维护规范
```

## 可直接复用的工程资产

- **在线速查清单**：见 [pages/playbooks.md](pages/playbooks.md)（架构与发布门禁、执行器上板安全表、AI Skill 设计清单、脱敏自检表）。
- **跨项目模板**：
  - [templates/post-template.md](templates/post-template.md)：进阶技术文章骨架
  - [templates/skill-template.md](templates/skill-template.md)：嵌入式 AI Agent Skill 通用骨架
  - [templates/architecture-registry.yml](templates/architecture-registry.yml)：嵌入式分层架构登记表最小模板
  - [templates/html-dict-template.html](templates/html-dict-template.html)：零外链离线交互式 HTML 工程字典通用骨架
  - [templates/check-gates-skeleton.py](templates/check-gates-skeleton.py)：嵌入式静态治理门禁与 `--check` 生成器最小骨架

## 发布前自检

```bash
# 检查全部文章的元数据、分类白名单、脱敏红线与格式隐患
python scripts/check_posts.py

# 对新撰写文章启用严格模式（语体、Mermaid 图数与必含章节）
python scripts/check_posts.py --post _posts/<新文章>.md --strict
```

详细维护规程见 [docs/WRITING_GUIDE.md](docs/WRITING_GUIDE.md)。

## 五层知识架构与深度实战专题

全站按 `L1` 至 `L5` 分层组织，并提供离线字典式实时检索、文章自动章节目录（TOC）、系列快速切换栏与文末双向关联跳转网：

- **L1 存储与可靠性**：非易失 Flash 与掉电安全 A/B 双槽
- **L2 实时系统与架构**：链接脚本、非对称双核实时控制、RTOS 优先级反转与防饿死调度
- **L3 通信与协议**：CAN-FD、8 位校验漏检防御、高并发多路 USB 零拷贝帧池
- **L4 调试与测试方法**：主机侧原生单元测试、偶发故障统计取证
- **L5 工程治理与 AI 研发**：机器化架构门禁、零依赖离线 HTML 工程字典、AI Skill 工程化与多 Agent 协同

### 深度实战专题系列（5 篇）

1. [非对称双核实时控制工程避险](_posts/2026-12-19-dualcore-realtime-control-pitfalls.md)
2. [RTOS 隐性优先级反转、总线抢占断联与防饿死调度治理](_posts/2026-12-19-rtos-priority-inversion-and-starvation.md)
3. [高并发多路 USB 图像流与零拷贝帧池架构](_posts/2026-12-19-high-throughput-usb-frame-pool.md)
4. [零依赖离线 HTML 工程字典与可视化看板](_posts/2026-12-19-offline-html-engineering-dictionary.md)
5. [嵌入式 AI Skill 工程化：高危护栏、防幻觉门禁与多 Agent 并行协同](_posts/2026-12-19-ai-skill-engineering-lifecycle.md)
