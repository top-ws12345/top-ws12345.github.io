#!/usr/bin/env python3
"""博客发布前自动自检脚本（适配 VitePress docs/posts 结构）。"""

from __future__ import annotations

import argparse
import datetime as dt
import pathlib
import re
import sys
from typing import List, Tuple

ROOT = pathlib.Path(__file__).resolve().parent.parent
POSTS_DIR = ROOT / "docs" / "posts"

REQUIRED_FIELDS = ("title", "date", "categories", "layer", "tags", "summary")
ALLOWED_TOPICS = [
    "实时系统与架构",
    "通信与协议",
    "存储与可靠性",
    "调试与测试方法",
    "工程治理与 AI 研发",
]
ALLOWED_LAYERS = {"L1", "L2", "L3", "L4", "L5"}

SENSITIVE_PATTERNS: List[Tuple[str, str]] = [
    (r"\b192\.168\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (192.168.x.x)"),
    (r"\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (10.x.x.x)"),
    (r"\b172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b", "疑似内网 IPv4 (172.16-31.x.x)"),
    (r"(?i)(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})", "疑似 GitHub 访问令牌"),
    (r"(?i)(sk-[A-Za-z0-9]{20,}|bearer\s+[A-Za-z0-9\-_.]{20,})", "疑似 API 密钥或 Bearer Token"),
    (r"-----BEGIN [A-Z ]*PRIVATE KEY-----", "疑似私钥内容"),
    (r"(?i)(app_secret|refresh_token)\s*[:=]\s*['\"]?[A-Za-z0-9\-_]{8,}", "疑似明文凭据配置"),
]

COLLOQUIAL_PATTERN = re.compile(r"(踩坑|磨人|搞定|别指望|很简单|大家都知道|！)")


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


def check_file(path: pathlib.Path, strict: bool) -> Tuple[List[str], List[str]]:
    errors: List[str] = []
    warnings: List[str] = []
    raw = path.read_bytes()
    if raw.startswith(b"%TSD-Header"):
        errors.append("检测到加密密文头 %TSD-Header，禁止提交")
        return errors, warnings

    text = raw.decode("utf-8")
    fm_text, body = split_front_matter(text)
    if not fm_text:
        errors.append("缺少 YAML front matter")
        return errors, warnings

    fm = parse_simple_fm(fm_text)
    for field in REQUIRED_FIELDS:
        if not fm.get(field):
            errors.append(f"front matter 缺少必填字段: {field}")

    if fm.get("layer") and fm["layer"] not in ALLOWED_LAYERS:
        errors.append(f"架构层 {fm['layer']!r} 不合法（允许: L1-L5）")

    cat = fm.get("categories", "")
    cat_items = [c.strip().strip('"').strip("'") for c in cat.strip("[]").split(",") if c.strip()]
    for c in cat_items:
        if c not in ALLOWED_TOPICS:
            errors.append(f"分类 {c!r} 不在五大支柱白名单中")

    date_str = fm.get("date", "")
    m_date = re.match(r"^(\d{4}-\d{2}-\d{2})", date_str)
    if not m_date:
        errors.append(f"日期格式无效: {date_str!r}")
    else:
        post_date = dt.date.fromisoformat(m_date.group(1))
        if post_date > dt.date.today():
            errors.append(f"文章日期 {post_date} 晚于今日 {dt.date.today()}")

    for pattern, desc in SENSITIVE_PATTERNS:
        if re.search(pattern, text):
            errors.append(f"命中脱敏红线: {desc}")

    prose = strip_code_blocks(body)
    if re.search(r"~[^~\n]+~", prose):
        errors.append("正文包含成对半角 '~'，请改用 '至' 或 '–'")

    non_code_prose = re.sub(r"`[^`\n]+`", "", prose)
    if re.search(r"\$\$|\$[^$\s][^$\n]*\$", non_code_prose):
        errors.append("正文包含裸 LaTeX 数学语法 ($...$)，请改用纯文本或代码块公式")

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
    parser.add_argument("--post", action="append", help="指定单个或多个文章路径")
    parser.add_argument("--strict", action="store_true", help="启用进阶文章严格模式")
    args = parser.parse_args()

    targets = [pathlib.Path(p) for p in args.post] if args.post else sorted(POSTS_DIR.rglob("*.md"))
    if not targets:
        print("未找到待检查的文章。")
        return 1

    total_errors = 0
    total_warnings = 0
    for path in targets:
        errs, warns = check_file(path, args.strict)
        total_errors += len(errs)
        total_warnings += len(warns)
        status = "PASS" if not errs else "FAIL"
        rel = path.relative_to(ROOT) if path.is_absolute() else path
        print(f"[{status}] {rel}")
        for e in errs:
            print(f"  ERROR: {e}")
        for w in warns:
            print(f"  WARN : {w}")

    print(f"\n共检查 {len(targets)} 篇文章：ERROR={total_errors}, WARN={total_warnings}")
    return 1 if total_errors else 0


if __name__ == "__main__":
    sys.exit(main())
