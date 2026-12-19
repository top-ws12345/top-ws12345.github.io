#!/usr/bin/env python3
"""嵌入式固件工程静态治理门禁与单一来源生成器最小骨架（仅依赖 Python 标准库）。

演示四项可跨项目复用的工程约束：
1. 原子落盘（临时文件 + os.replace），避免文件监控或加密驱动就地覆盖造成损坏；
2. 生成物 --check 只读漂移校验（提交前阻断源码已改但衍生文档未同步）；
3. 业务目录头文件洁净度扫描（禁止 Common/ 直接包含芯片 SDK 或 RTOS 头）+ 冻结基线棘轮；
4. 仓内治理文档防泄露扫描（阻断内网 IP、明文密钥或云文档真实链接入库）。
"""
from __future__ import annotations

import argparse
import os
import pathlib
import re
import sys
import tempfile
from typing import Iterable, List, Set

INCLUDE_RE = re.compile(r'^\s*#\s*include\s*[<"]([^>"]+)[>"]', re.M)

# 示例：禁止平台无关业务目录直接包含的头文件模式（按项目实际 SDK 调整）
FORBIDDEN_INCLUDE_PATTERNS = (
    re.compile(r"^hal_.*\.h$", re.I),
    re.compile(r"^freertos\.h$", re.I),
    re.compile(r"^task\.h$", re.I),
)

# 示例：仓内文档禁止出现的敏感特征
LEAK_PATTERNS = (
    (re.compile(r"\b192\.168\.\d{1,3}\.\d{1,3}\b"), "疑似内网 IP"),
    (re.compile(r"(?i)(app_secret|refresh_token)\s*[:=]\s*\S+"), "疑似明文凭据"),
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"), "疑似私钥"),
)


def atomic_write_text(path: pathlib.Path, content: str) -> None:
    """以 UTF-8 LF 写临时文件后原子替换目标文件。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
        os.replace(tmp, path)
    except Exception:
        if os.path.exists(tmp):
            os.remove(tmp)
        raise


def sync_or_check_generated(target: pathlib.Path, rendered: str, check_only: bool) -> bool:
    """统一处理生成物的写入与 --check 校验；返回 True 表示一致或更新成功。"""
    existing = target.read_text(encoding="utf-8") if target.is_file() else None
    if existing == rendered:
        return True
    if check_only:
        print(f"[DRIFT] 生成物与权威源不一致，请重新运行生成脚本: {target}", file=sys.stderr)
        return False
    atomic_write_text(target, rendered)
    return True


def check_forbidden_includes(src_files: Iterable[pathlib.Path], root: pathlib.Path, baseline: Set[str]) -> List[str]:
    """检查平台无关源码是否违规包含底层头文件，仅阻断基线之外的新增违规。"""
    new_violations: List[str] = []
    for fpath in src_files:
        text = fpath.read_text(encoding="utf-8", errors="replace")
        rel = fpath.relative_to(root).as_posix()
        for inc in INCLUDE_RE.findall(text):
            if any(p.match(inc) for p in FORBIDDEN_INCLUDE_PATTERNS):
                sig = f"{rel}:{inc}"
                if sig not in baseline:
                    new_violations.append(sig)
    return sorted(new_violations)


def check_doc_leaks(doc_files: Iterable[pathlib.Path], root: pathlib.Path) -> List[str]:
    """扫描仓内文档，阻断敏感信息入库。"""
    hits: List[str] = []
    for fpath in doc_files:
        text = fpath.read_text(encoding="utf-8", errors="replace")
        rel = fpath.relative_to(root).as_posix()
        for pat, desc in LEAK_PATTERNS:
            if pat.search(text):
                hits.append(f"{rel}: 命中 {desc}")
    return hits


def main() -> int:
    parser = argparse.ArgumentParser(description="嵌入式工程静态门禁最小骨架")
    parser.add_argument("--root", default=".", help="工程根目录")
    parser.add_argument("--baseline", help="可选存量违规冻结基线文件")
    args = parser.parse_args()

    root = pathlib.Path(args.root).resolve()
    baseline: Set[str] = set()
    if args.baseline and pathlib.Path(args.baseline).is_file():
        baseline = {
            line.strip()
            for line in pathlib.Path(args.baseline).read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.strip().startswith("#")
        }

    common_dir = root / "Common"
    c_files = list(common_dir.rglob("*.[ch]")) if common_dir.is_dir() else []
    inc_errs = check_forbidden_includes(c_files, root, baseline)

    docs_dir = root / "Docs"
    md_files = list(docs_dir.rglob("*.md")) if docs_dir.is_dir() else []
    leak_errs = check_doc_leaks(md_files, root)

    for err in inc_errs:
        print(f"[INCLUDE_VIOLATION] {err}", file=sys.stderr)
    for err in leak_errs:
        print(f"[LEAK_VIOLATION] {err}", file=sys.stderr)

    if inc_errs or leak_errs:
        return 1
    print("静态治理门禁通过：新增头文件违规 0，敏感泄露 0。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
