#!/usr/bin/env python3
"""从 docs/posts 与 _posts 同步生成 VitePress 站点数据与迁移文章。"""

from __future__ import annotations

import json
import os
import pathlib
import re
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
OLD_POSTS = ROOT / "_posts"
DOCS = ROOT / "docs"
NEW_POSTS = DOCS / "posts"

SERIES_NAME = "嵌入式核心实战深度专题"

LAYERS = [
    {
        "layer": "L5",
        "id": "工程治理与 AI 研发",
        "slug": "engineering",
        "description": "机器化架构门禁、单一真相源离线 HTML 工程字典、可复用模块体系、上板安全规程与 AI Skill 工程化。",
        "readingOrder": "先建立机器化架构门禁与可复用工程底座，再构建零依赖离线 HTML 字典与 AI Skill 协同流水线。",
    },
    {
        "layer": "L4",
        "id": "调试与测试方法",
        "slug": "verification",
        "description": "偶发故障统计取证、观测扰动评估、硬件解耦接缝与主机侧原生单元测试。",
        "readingOrder": "先用主机侧测试隔离纯逻辑并拦截回归，再用统计取证模型攻克现场偶发问题。",
    },
    {
        "layer": "L3",
        "id": "通信与协议",
        "slug": "communication",
        "description": "高速总线位时序与带宽核算、校验漏检概率建模与三层防御、多路高并发 USB 图像流与零拷贝帧池。",
        "readingOrder": "总线底层机制看 CAN-FD 与 USB UVC，多路并发压测看零拷贝帧池，协议鲁棒性与假故障防御看 8 位校验漏检分析。",
    },
    {
        "layer": "L2",
        "id": "实时系统与架构",
        "slug": "architecture",
        "description": "非对称双核分工与控制权互斥、RTOS 调度与优先级反转治理、链接脚本、缓存一致性与全链路打通。",
        "readingOrder": "建议从链接脚本与内存布局起步，再看 RTOS 任务优先级与隐性反转治理，最后结合双核实时控制与全链路打通通盘对照。",
    },
    {
        "layer": "L1",
        "id": "存储与可靠性",
        "slug": "storage",
        "description": "非易失存储物理特性、掉电安全状态机、A/B 双槽切换与故障注入验证。",
        "readingOrder": "聚焦掉电窗口下的原子提交设计、校验边界与擦写磨损寿命估算。",
    },
]

CAT_TO_LAYER = {item["id"]: item["layer"] for item in LAYERS}


def atomic_write(target: pathlib.Path, content: str) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_", dir=str(target.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
            f.write(content)
        os.replace(tmp_name, target)
    except Exception:
        if os.path.exists(tmp_name):
            os.remove(tmp_name)
        raise


def parse_fm_and_body(text: str):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.S)
    if not m:
        return {}, "", text
    fm_raw, body = m.group(1), m.group(2)
    meta = {}
    lines = fm_raw.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        m_kv = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if m_kv:
            k, v = m_kv.group(1), m_kv.group(2).strip()
            if v == "":
                # parse list
                arr = []
                i += 1
                while i < len(lines) and re.match(r"^\s+-\s+(.*)$", lines[i]):
                    arr.append(re.match(r"^\s+-\s+(.*)$", lines[i]).group(1).strip().strip('"').strip("'"))
                    i += 1
                meta[k] = arr
                continue
            elif v.startswith("[") and v.endswith("]"):
                meta[k] = [x.strip().strip('"').strip("'") for x in v[1:-1].split(",") if x.strip()]
            else:
                meta[k] = v.strip('"').strip("'")
        i += 1
    return meta, fm_raw, body


def normalize_links(body: str) -> str:
    # /posts/2026/12/slug/ -> /posts/2026/12/slug
    body = re.sub(r"\((/posts/\d{4}/\d{2}/[^)#/\s]+)/\)", r"(\1)", body)
    body = re.sub(r"\((/posts/\d{4}/\d{2}/[^)#/\s]+)/(#[^)\s]+)\)", r"(\1\2)", body)
    # /topics/#slug -> /topics#slug, /playbooks/#id -> /playbooks#id
    body = re.sub(r"\(/(topics|playbooks|tags|about)/(#[^)\s]+)\)", r"(/\1\2)", body)
    body = re.sub(r"\(/(topics|playbooks|tags|about)/\)", r"(/\1)", body)
    return body


def escape_vue_in_prose(body: str) -> str:
    """Protect non-code prose from accidental Vue template syntax ({{ ... }} or <T>)."""
    parts = re.split(r"(```.*?```|`[^`\n]+`)", body, flags=re.S)
    out = []
    for idx, seg in enumerate(parts):
        if idx % 2 == 1:
            out.append(seg)
        else:
            seg = seg.replace("{{", "&#123;&#123;").replace("}}", "&#125;&#125;")
            out.append(seg)
    return "".join(out)


def yaml_quote(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


def migrate_posts():
    if OLD_POSTS.exists():
        for src in sorted(OLD_POSTS.glob("*.md")):
            m = re.match(r"^(\d{4})-(\d{2})-\d{2}-(.+)\.md$", src.name)
            if not m:
                continue
            y, mo, slug = m.groups()
            raw = src.read_text(encoding="utf-8")
            meta, _, body = parse_fm_and_body(raw)
            cats = meta.get("categories", [])
            if isinstance(cats, str):
                cats = [cats]
            primary_cat = cats[0] if cats else "实时系统与架构"
            layer = meta.get("layer") or CAT_TO_LAYER.get(primary_cat, "L2")
            tags = meta.get("tags", [])
            if isinstance(tags, str):
                tags = [tags]
            title = meta.get("title", slug)

            fm_lines = [
                "---",
                f"title: {yaml_quote(title)}",
            ]
            if meta.get("short_title"):
                fm_lines.append(f"short_title: {yaml_quote(meta['short_title'])}")
            fm_lines.append(f"date: {yaml_quote(str(meta.get('date', f'{y}-{mo}-01')))}")
            fm_lines.append(f"categories: [{', '.join(cats)}]")
            fm_lines.append(f"layer: {layer}")
            if meta.get("series"):
                fm_lines.append(f"series: {yaml_quote(meta['series'])}")
            if meta.get("series_order"):
                fm_lines.append(f"series_order: {meta['series_order']}")
            if meta.get("playbook_anchor"):
                fm_lines.append(f"playbook_anchor: {meta['playbook_anchor']}")
            fm_lines.append(f"tags: [{', '.join(tags)}]")
            if meta.get("summary"):
                fm_lines.append(f"summary: {yaml_quote(meta['summary'])}")
            if meta.get("related"):
                fm_lines.append("related:")
                for r in meta["related"]:
                    fm_lines.append(f"  - {r}")
            fm_lines.append("---")

            body_clean = escape_vue_in_prose(normalize_links(body.lstrip("\n")))
            if not re.match(r"^#\s+", body_clean):
                body_clean = f"# {title}\n\n" + body_clean

            dest = NEW_POSTS / y / mo / f"{slug}.md"
            atomic_write(dest, "\n".join(fm_lines) + "\n\n" + body_clean)


def migrate_pages():
    # Playbooks
    pb_src = ROOT / "pages" / "playbooks.md"
    if pb_src.exists():
        raw = pb_src.read_text(encoding="utf-8")
        _, _, body = parse_fm_and_body(raw)
        # Convert Liquid relative_url links cleanly
        body = re.sub(r"\{\{\s*'([^']+)'\s*\|\s*relative_url\s*\}\}", lambda m: m.group(1).rstrip("/"), body)
        # Replace old Jekyll CSS classes with clean VitePress/KB equivalents
        body = body.replace('class="kb-tag-cloud"', 'class="kb-chip-row"')
        body = body.replace('class="kb-tag-chip"', 'class="kb-series-pill"')
        body = body.replace('class="kb-series-strip"', 'class="kb-series-bar"')
        body = body.replace('class="kb-series-title"', 'class="kb-series-bar-title"')
        body = body.replace('class="kb-series-links"', 'class="kb-series-bar-links"')
        body = body.replace('class="kb-series-item"', 'class="kb-series-pill"')
        body = normalize_links(body)
        # Convert <h2 id="xxx"> to ## xxx {#xxx} so VitePress right TOC detects every playbook section!
        body = re.sub(r'<h2 id="([^"]+)">([^<]+)</h2>', r"## \2 {#\1}", body)
        pb_out = "---\ntitle: 工程复用手册\n---\n\n# 工程复用手册\n\n" + body.lstrip("\n")
        atomic_write(DOCS / "playbooks.md", pb_out)

    # About
    about_out = """---
title: 关于本站与编写方法
---

# 关于嵌入式工程知识库

## 站点定位

本站点是一个面向有经验嵌入式工程师的**分层技术图谱与可复用工程手册**，按 **L1 至 L5 五层架构**系统化沉淀通用原理、定量模型、失效边界与可操作验证：

- **L1 存储与可靠性**：非易失 Flash 物理特性、掉电安全状态机与 A/B 双槽切换。
- **L2 实时系统与架构**：链接脚本、缓存一致性、非对称双核实时控制与 RTOS 优先级反转治理。
- **L3 通信与协议**：CAN-FD、8 位校验漏检防御、高并发多路 USB 零拷贝帧池。
- **L4 调试与测试方法**：硬件解耦与主机侧原生测试、偶发故障统计取证。
- **L5 工程治理与 AI 研发**：机器化架构门禁、零依赖离线 HTML 工程字典与 AI Skill 协同体系。

## 本站采用的“混合式工程博客编写方法”

为了让技术知识库同时拥有**专业文档站的清晰框架**与**离线工程字典的视觉穿透力**，本站采用 **VitePress（Vue 3）+ 离线字典设计系统** 混合方法构建：

1. **双形态布局**：首页与图谱页采用宽屏彩色分层泳道看板 + KPI 统计卡 + 交互式字典表；文章阅读页采用标准三栏文档布局（左侧 L1–L5 常驻目录树 + 中间浮起白卡正文 + 右侧滚动联动大纲）。
2. **语义色彩体系**：浅色模式以冷灰蓝画布托起纯白阴影卡片，深色模式以深蓝灰画布降低视觉疲劳；L1 至 L5 每层拥有独立“主色 + 浅底 + 边框”三元组。
3. **单一真相源（SSOT）驱动**：所有文章 Front Matter 由脚本统一解析生成侧边栏、泳道图、系列切换条与双向关联推荐，新增文章后自动全站联动。
4. **图表高清交互**：全站 Mermaid 架构图、状态机与时序图均支持点击打开全屏缩放灯箱。
5. **严格脱敏与发布门禁**：每次提交前执行静态元数据、语体、断链与脱敏红线扫描，仅讨论通用原理与公开标准，不涉及任何具体公司、产品或项目细节。
"""
    atomic_write(DOCS / "about.md", about_out)

    # Index (Home Dashboard)
    index_out = """---
layout: page
title: 嵌入式工程知识库
---

<div class="kb-page-wrap">
  <LayeredAtlas />
  <div class="kb-sec-head">
    <h2 class="kb-sec-title">全站交互式离线字典检索</h2>
    <span class="kb-sec-sub">支持模糊搜索、架构层/标签联合筛选、字典表与卡片墙一键切换</span>
  </div>
  <DictionaryBrowser />
</div>
"""
    atomic_write(DOCS / "index.md", index_out)

    # Tags
    tags_out = """---
layout: page
title: 标签字典
---

<div class="kb-page-wrap">
  <div class="kb-sec-head" style="margin-top:4px;">
    <h1 class="kb-sec-title" style="font-size:1.6rem;">全站标签与多维字典检索</h1>
    <span class="kb-sec-sub">按技术机制、架构层或关键词跨专题秒级定位</span>
  </div>
  <DictionaryBrowser />
</div>
"""
    atomic_write(DOCS / "tags.md", tags_out)


def generate_data_and_topics():
    posts = []
    for p in sorted(NEW_POSTS.rglob("*.md")):
        rel = p.relative_to(DOCS).as_posix()
        url = "/" + rel[:-3]
        slug = p.stem
        raw = p.read_text(encoding="utf-8")
        meta, _, body = parse_fm_and_body(raw)
        cats = meta.get("categories", [])
        if isinstance(cats, str):
            cats = [cats]
        category = cats[0] if cats else "实时系统与架构"
        layer = meta.get("layer") or CAT_TO_LAYER.get(category, "L2")
        diagrams = len(re.findall(r"```mermaid", body))
        date_str = str(meta.get("date", ""))[:10]
        tags = meta.get("tags", [])
        if isinstance(tags, str):
            tags = [tags]
        posts.append({
            "title": meta.get("title", slug),
            "shortTitle": meta.get("short_title", ""),
            "url": url,
            "slug": slug,
            "date": date_str,
            "category": category,
            "layer": layer,
            "tags": tags,
            "summary": meta.get("summary", ""),
            "series": meta.get("series", ""),
            "seriesOrder": int(meta["series_order"]) if str(meta.get("series_order", "")).isdigit() else None,
            "diagrams": diagrams,
        })

    posts.sort(key=lambda x: (x["date"], x["seriesOrder"] or 0, x["slug"]), reverse=True)

    kb_data_js = (
        "// 自动生成，请勿手改；运行 python scripts/gen_site_data.py 同步\n"
        f"export const SERIES_NAME = {json.dumps(SERIES_NAME, ensure_ascii=False)}\n\n"
        f"export const LAYERS = {json.dumps(LAYERS, ensure_ascii=False, indent=2)}\n\n"
        f"export const POSTS = {json.dumps(posts, ensure_ascii=False, indent=2)}\n"
    )
    atomic_write(DOCS / ".vitepress" / "data" / "kbData.mjs", kb_data_js)

    # Generate rich layered docs/topics.md
    topic_sections = [
        "---",
        "title: 五层知识地图",
        "---",
        "",
        "# 五层嵌入式工程知识地图",
        "",
        "全站专题按 **L5 工程治理 → L4 调试测试 → L3 通信协议 → L2 实时双核 → L1 存储底座** 严格分层组织，点击任意卡片或架构层锚点即可跳转阅读。",
        "",
        "```mermaid",
        "flowchart LR",
        '    L1["L1 存储与可靠性<br/>A/B 掉电安全"] --> L2["L2 实时系统与架构<br/>内存 · 双核 · RTOS"]',
        '    L2 --> L3["L3 通信与协议<br/>CAN-FD · 校验 · 多路 USB"]',
        '    L2 --> L4["L4 调试与测试方法<br/>主机单测 · 统计取证"]',
        "    L3 --> L4",
        '    L4 --> L5["L5 工程治理与 AI 研发<br/>门禁 · 离线字典 · Skill"]',
        "```",
        "",
    ]

    for layer in reversed(LAYERS):  # L1 -> L5 reading order
        l_posts = [p for p in posts if p["layer"] == layer["layer"]]
        topic_sections.append(f"## {layer['layer']} · {layer['id']} {{#{layer['slug']}}}")
        topic_sections.append("")
        topic_sections.append(f"::: info 架构职责与阅读路线\n**职责边界**：{layer['description']}\n\n**推荐顺序**：{layer['readingOrder']}\n:::")
        topic_sections.append("")
        topic_sections.append("| 日期 | 专题标题（点击直达） | 图表 | 核心提要 |")
        topic_sections.append("| :--- | :--- | :---: | :--- |")
        for p in l_posts:
            badge = f" **`专题 {p['seriesOrder']}`**" if p["series"] else ""
            topic_sections.append(f"| `{p['date']}` | [{p['title']}]({p['url']}){badge} | {p['diagrams']} 张 | {p['summary']} |")
        topic_sections.append("")

    atomic_write(DOCS / "topics.md", "\n".join(topic_sections))
    generate_rss_feed(posts)
    print(f"Indexed {len(posts)} posts into kbData.mjs, topics.md, and public/feed.xml.")



def generate_rss_feed(posts):
    import html as _html
    from email.utils import format_datetime
    import datetime as _dt

    site_url = "https://top-ws12345.github.io"
    now_rfc = format_datetime(_dt.datetime.now(_dt.timezone(_dt.timedelta(hours=8))))
    items_xml = []
    for p in posts:
        link = f"{site_url}{p['url']}"
        try:
            d = _dt.date.fromisoformat(p["date"])
            pub = format_datetime(_dt.datetime(d.year, d.month, d.day, 12, 0, tzinfo=_dt.timezone(_dt.timedelta(hours=8))))
        except Exception:
            pub = now_rfc
        title = _html.escape(p["title"])
        desc = _html.escape(p["summary"] or p["title"])
        cat = _html.escape(f"{p['layer']} {p['category']}")
        items_xml.append(
            "    <item>\n"
            f"      <title>{title}</title>\n"
            f"      <link>{link}</link>\n"
            f"      <guid isPermaLink=\"true\">{link}</guid>\n"
            f"      <pubDate>{pub}</pubDate>\n"
            f"      <category>{cat}</category>\n"
            f"      <description>{desc}</description>\n"
            "    </item>"
        )

    rss_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        "    <title>嵌入式工程知识库</title>\n"
        f"    <link>{site_url}/</link>\n"
        "    <description>面向有经验嵌入式工程师的 L1-L5 分层技术图谱、离线字典式检索与可复用工程手册。</description>\n"
        "    <language>zh-CN</language>\n"
        f"    <lastBuildDate>{now_rfc}</lastBuildDate>\n"
        f'    <atom:link href="{site_url}/feed.xml" rel="self" type="application/rss+xml" />\n'
        + "\n".join(items_xml) + "\n"
        "  </channel>\n"
        "</rss>\n"
    )
    atomic_write(DOCS / "public" / "feed.xml", rss_xml)

if __name__ == "__main__":
    migrate_posts()
    migrate_pages()
    generate_data_and_topics()
