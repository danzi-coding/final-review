#!/usr/bin/env python3
"""Summarize each fetched assignment page and list its linked sub-items."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
WORKSPACE = PROJECT.parent
sys.path.insert(0, str(WORKSPACE / ".pydeps"))

from lxml import html  # noqa: E402


def text(el) -> str:
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def main() -> None:
    rows = []
    for path in sorted((PROJECT / "raw").glob("*.html")):
        if path.stem.startswith("brief_"):
            continue
        root = html.fromstring(path.read_bytes().decode("utf-8-sig", "replace"))
        title = text(root.xpath("//h4")[0]) if root.xpath("//h4") else ""
        total_el = root.xpath('//*[contains(text(), "共 ")]')
        total = None
        for el in total_el:
            m = re.search(r"共\s*(\d+)\s*道", text(el))
            if m:
                total = int(m.group(1))
                break
        forms = len(root.xpath('//form[starts-with(@name, "answerForm")]'))
        brief = []
        for a in root.xpath('//a[contains(@href, "briefAnswerList.jsp")]'):
            href = a.get("href") or ""
            m = re.search(r"proNum=(\d+)", href)
            if m:
                brief.append((m.group(1), text(a)[:80]))
        brief = sorted(set(brief), key=lambda x: int(x[0]))
        experiments = []
        for a in root.xpath('//a[contains(@href, "problemContent.jsp")]'):
            experiments.append((a.get("href"), text(a)))
        uploads = []
        for a in root.xpath('//a[contains(@href, "fileUploadList.jsp")]'):
            uploads.append((a.get("href"), text(a)))
        content_root = root.xpath('//*[contains(@class, "cgProblemContentClass")]')
        imgs = root.xpath('//img[contains(@src, "cguserImages")]')
        rows.append({
            "file": path.name,
            "title": title,
            "total": total,
            "forms": forms,
            "brief": brief,
            "experiments": experiments,
            "uploads": uploads,
            "content_divs": len(content_root),
            "user_images": len(imgs),
        })
    for r in rows:
        print(f"{r['file']}: {r['title']} | total={r['total']} forms={r['forms']} brief={len(r['brief'])} exp={len(r['experiments'])} upload={len(r['uploads'])} contentDivs={r['content_divs']} imgs={r['user_images']}")
        if r["brief"]:
            for item in r["brief"]:
                print("   brief:", item)
        if r["experiments"]:
            for item in r["experiments"]:
                print("   exp:", item)
        if r["uploads"]:
            for item in r["uploads"]:
                print("   upload:", item)
    (PROJECT / "_scan.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
