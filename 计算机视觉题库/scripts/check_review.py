#!/usr/bin/env python3
"""Parse every review assignment page and validate the objective questions."""
from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
WORKSPACE = PROJECT.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(WORKSPACE / ".pydeps"))

from cg_parser import parse_page, summarize  # noqa: E402


def main() -> int:
    all_pages = []
    all_q = []
    for path in sorted((PROJECT / "raw").glob("*.html"), key=lambda p: int(p.stem) if p.stem.isdigit() else 0):
        if not path.stem.isdigit():
            continue
        raw = path.read_bytes().decode("utf-8-sig", "replace")
        data = parse_page(raw, f"https://oj.vpn2.gxmzu.edu.cn/assignment/index.jsp?courseID=86&assignID={path.stem}")
        data["raw_file"] = path.name
        all_pages.append(data)
        if data.get("category") == "复习":
            for q in data["questions"]:
                q["assignment_title"] = data["title"]
                q["chapter"] = data["chapter"]
                q["category"] = data["category"]
                q["assign_id"] = path.stem
                q["source_file"] = path.name
                all_q.append(q)
            print(summarize(data))
    missing_expl = [q for q in all_q if not q["explanation"]]
    empty_stem = [q for q in all_q if not q["stem"]]
    no_answer = [q for q in all_q if not q["answer"]]
    no_options = [q for q in all_q if q["type"] != "判断题" and not q["options"]]
    empty_option = [q for q in all_q if any(not o.strip() for o in q["options"])]
    leftover = [q for q in all_q if q.get("leftover_option_text")]
    print("\nALL REVIEW:", len(all_q), "types:", Counter(q["type"] for q in all_q))
    print("missing_expl", len(missing_expl), "empty_stem", len(empty_stem), "no_answer", len(no_answer),
          "no_options", len(no_options), "empty_option", len(empty_option), "leftover", len(leftover))
    for q in missing_expl[:5]:
        print("MISSING EXPL", q["assign_id"], q["number"], q["stem"][:60])
    for q in no_answer[:5]:
        print("NO ANSWER", q["assign_id"], q["number"], q["stem"][:60])
    for q in empty_option[:5]:
        print("EMPTY OPT", q["assign_id"], q["number"], q["options"])
    for q in leftover[:5]:
        print("LEFTOVER", q["assign_id"], q["number"], q["leftover_option_text"][:100])
    # option counts
    print("option counts:", Counter(len(q["options"]) for q in all_q))
    print("max stem/expl/opt lengths:",
          max(len(q["stem"]) for q in all_q),
          max(len(q["explanation"]) for q in all_q),
          max((len(o) for q in all_q for o in q["options"]), default=0))
    (PROJECT / "_review_parsed.json").write_text(json.dumps({"pages": all_pages, "questions": all_q}, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote _review_parsed.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
