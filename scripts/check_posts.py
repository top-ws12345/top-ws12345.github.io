#!/usr/bin/env python3
"""博客发布前自动自检脚本。

检查项目：
1. Front matter 必填字段（layout / title / date / categories / tags / summary）与合法性；
2. categories 是否属于 _data/topics.yml 定义的规范五大支柱；
3. 发布日期是否晚于当前本地日期（Jekyll 默认不发布未来日期文章）；
4. 脱敏红线扫描（内网 IP、密钥/令牌特征、常见泄漏模式）；
5. 渲染格式隐患检查（正文成对半角 ~ 触发删除线、裸 LaTeX $ 符号）；
6. 进阶深度检查（--strict 模式下启用：至少 2 张 Mermaid 图、无禁用口语词、含“不适用的情形”与“参考资料”）。

用法：
  python scripts/check_posts.py
  python scripts/check_posts.py --post _posts/2026-12-19-xxx.md --strict
"""

from __future__ import annotations

import argparse
import datetime as dt
import pathlib
import re
import sys
from typing import List, Tuple

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "_posts"
TOPICS_FILE = ROOT / "_data" / "topics.yml"

REQUIRED_FIELDS = ("layout", "title", "date", "categories", "tags", "summary")

# 通用脱敏红线（不包含任何特定项目名词，仅检测结构化敏感特征）
SENSITIVE_PATTERNS: List[Tuple[str, str]] = [
    (r"\b192\.168\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (192.168.x.x)"),
    (r"\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (10.x.x.x)"),
    (r"\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (172.16-31.x.x)"),
    (r"(?i)(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})", "疑似 GitHub 访问令牌"),
    (r"(?i)(sk-[A-Za-z0-9]{20,}|bearer\s+[A-Za-z0-9\-_.]{20,})", "疑似 API 密钥或 Bearer Token"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "疑似私钥内容"),
    (r"(?i)(app_secret|refresh_token)\s*[:=]\s*['\"]?[A-Za-z0-9\-_]{8,}", "疑似明文凭据配置"),
]

# 专业书面语体禁用口语词（仅在 --strict 下阻断，默认输出提示）
COLLOQUIAL_PATTERN = re.compile(
    r"(踩坑|磨人|搞定|别指望|很简单|大家都知道|！)"
)


def load_allowed_topics() -> List[str]:
    if not TOPICS_FILE.exists():
        return []
    text = TOPICS_FILE.read_text(encoding="utf-8")
    return re.findall(r'^-\s+id:\s*"([^"]+)"', text, re.M)


def split_front_matter(text: str) -> Tuple[str, str]:
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", text, re.S)
    if not m:
        return "", text
    return m.group(1), m.group(2)


def parse_simple_fm(fm_text: str) -> dict:
    data = {}
    for line in fm_text.splitlines():
        m = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line.strip())
        if m:
            data[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    return data


def strip_code_blocks(body: str) -> str:
    return re.sub(r"```.*?```", "", body, flags=re.S)


def check_file(path: pathlib.Path, allowed_topics: List[str], strict: bool) -> Tuple[List[str], List[str]]:
    errors: List[str] = []
    warnings: List[str] = []

    text = path.read_text(encoding="utf-8")
    fm_text, body = split_front_matter(text)
    if not fm_text:
        errors.append("缺少 YAML front matter")
        return errors, warnings

    fm = parse_simple_fm(fm_text)
    for field in REQUIRED_FIELDS:
        if not fm.get(field):
            errors.append(f"front matter 缺少必填字段: {field}")

    if fm.get("layout") != "post-diagram":
        warnings.append(f"layout 为 {fm.get('layout')!r}，建议使用 'post-diagram' 以启用 Mermaid 与导航")

    cat = fm.get("categories", "")
    cat_items = [c.strip().strip('"').strip("'") for c in cat.strip("[]").split(",") if c.strip()]
    if allowed_topics:
        for c in cat_items:
            if c not in allowed_topics:
                errors.append(f"分类 {c!r} 不在 _data/topics.yml 白名单中（允许: {', '.join(allowed_topics)}）")

    date_str = fm.get("date", "")
    m_date = re.match(r"^(\d{4}-\d{2}-\d{2})", date_str)
    if not m_date:
        errors.append(f"日期格式无效: {date_str!r}")
    else:
        post_date = dt.date.fromisoformat(m_date.group(1))
        if post_date > dt.date.today():
            errors.append(f"文章日期 {post_date} 晚于今日 {dt.date.today()}（Jekyll 将跳过发布）")

    for pattern, desc in SENSITIVE_PATTERNS:
        if re.search(pattern, text):
            errors.append(f"命中脱敏红线: {desc}")

    prose = strip_code_blocks(body)

    # 检查成对半角波浪号（kramdown 删除线隐患）
    if re.search(r"~[^~\n]+~", prose):
        errors.append("正文包含成对半角 '~'，会被 Markdown 渲染为删除线，请改用 '至' 或 '–'")

    # 检查正文裸 LaTeX 数学定界符（站点未启用 MathJax）
    non_code_prose = re.sub(r"`[^`\n]+`", "", prose)
    if re.search(r"\$\$|\$[^$\s][^$\n]*\$", non_code_prose):
        errors.append("正文包含裸 LaTeX 数学语法 ($...$)，站点未加载 MathJax，请改用纯文本或代码块公式")

    mermaids = re.findall(r"```mermaid\s*\n(.*?)```", body, re.S)
    if len(mermaids) < 2:
        msg = f"Mermaid 图数量仅 {len(mermaids)} 张（建议至少 2 张）"
        (errors if strict else warnings).append(msg)

    colloquial = COLLOQUIAL_PATTERN.findall(prose)
    if colloquial:
        uniq = ", ".join(sorted(set(colloquial)))
        msg = f"正文包含口语或感叹号: {uniq}"
        (errors if strict else warnings).append(msg)

    if strict:
        if "不适用的情形" not in body:
            errors.append("严格模式要求包含 '不适用的情形' 章节")
        if "参考资料" not in body:
            errors.append("严格模式要求包含 '参考资料' 章节")

    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="检查博客文章元数据、脱敏红线与格式规范")
    parser.add_argument("--post", action="append", help="指定单个或多个文章路径（默认检查全部 _posts/*.md）")
    parser.add_argument("--strict", action="store_true", help="启用进阶文章严格模式（语体、图表数、必含章节）")
    args = parser.parse_args()

    allowed_topics = load_allowed_topics()
    if args.post:
        targets = [pathlib.Path(p) for p in args.post]
    else:
        targets = sorted(POSTS_DIR.glob("*.md"))

    if not targets:
        print("未找到待检查的文章。")
        return 1

    total_errors = 0
    total_warnings = 0
    for path in targets:
        errs, warns = check_file(path, allowed_topics, args.strict)
        total_errors += len(errs)
        total_warnings += len(warns)
        status = "PASS" if not errs else "FAIL"
        print(f"[{status}] {path.relative_to(ROOT) if path.is_absolute() else path}")
        for e in errs:
            print(f"  ERROR: {e}")
        for w in warns:
            print(f"  WARN : {w}")

    print(f"\n共检查 {len(targets)} 篇文章：ERROR={total_errors}, WARN={total_warnings}")
    return 1 if total_errors else 0


if __name__ == "__main__":
    sys.exit(main())
