# -*- coding: utf-8 -*-
"""Parser for saved CourseGrading assignment pages (希冀课程作业).

The page is server-rendered.  Objective questions are <form name="answerForm...">
inside a table.  The correct answer is shown in a red <strong> and the explanation
in a blue <span style="color:#0431B4">.

Run as a CLI to parse one file and print a JSON summary + preview:
    python cg_parser.py raw/xxx.html [out.json]
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / ".pydeps"))

from lxml import html  # noqa: E402

SPACE_RE = re.compile(r"\s+")
ANSWER_RE = re.compile(r"正确答案\s*[:：]\s*(.+?)\s*$", re.S)
OPTION_RE = re.compile(r"(?m)^\s*([A-Ha-hＡ-Ｈ])[.、．:：)]\s*(.*)$")
CHAPTER_RE = re.compile(r"第\s*(\d+)\s*章")
TOTAL_RE = re.compile(r"共\s*([0-9]+)\s*道")


def clean_inline(s: str) -> str:
    s = s.replace("\u00a0", " ").replace("\u3000", " ").replace("\u200b", "")
    s = s.replace("\r", "\n")
    return SPACE_RE.sub(" ", s).strip()


def clean_block(s: str) -> str:
    """Normalize text but keep paragraph line breaks."""
    s = s.replace("\u00a0", " ").replace("\u3000", " ").replace("\u200b", "")
    lines = [SPACE_RE.sub(" ", line).strip() for line in s.replace("\r", "\n").split("\n")]
    return "\n".join(line for line in lines if line)


def text_of(el: Any) -> str:
    return clean_inline("".join(el.itertext()))


def is_inside(el: Any, ancestor: Any) -> bool:
    cur = el
    while cur is not None:
        if cur is ancestor:
            return True
        cur = cur.getparent()
    return False


def pick_content_root(form: Any) -> tuple[Any, bool]:
    """Return (root, root_is_form).

    Single/multi choice questions keep everything in div.col-9.  Judgment
    questions put a submission-time row in col-9 and the real stem as direct
    children of the form after an <hr>, so the form itself is the root.
    """
    col9s = form.xpath('.//div[contains(concat(" ", normalize-space(@class), " "), " col-9 ")]')
    for col in col9s:
        if "正确答案" in "".join(col.itertext()):
            return col, False
    return form, True


def render_with_tokens(root: Any, ans_els: list[Any], expl_els: list[Any], root_is_form: bool) -> str:
    """Serialize visible text, replacing answer/explanation elements by tokens."""
    ans_ids = {id(el) for el in ans_els}
    expl_ids = {id(el) for el in expl_els}
    parts: list[str] = []

    def walk2(el: Any) -> None:
        tag = el.tag if isinstance(el.tag, str) else ""
        cls = el.get("class") or ""
        if id(el) in ans_ids:
            parts.append("@@ANS@@")
            return
        if id(el) in expl_ids:
            parts.append("@@EXPL@@")
            return
        if root_is_form and "row" in cls.split():
            return
        if tag in ("input", "script", "style", "i", "button", "select", "option"):
            return
        if tag == "br":
            parts.append("\n")
            return
        if tag == "hr":
            parts.append("\n")
            return
        if tag == "img":
            alt = clean_inline(el.get("alt") or "")
            src = el.get("src") or ""
            parts.append(f"![{alt}]({src})")
            return
        block = tag in ("p", "div", "tr", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "table", "pre", "blockquote")
        if block:
            parts.append("\n")
        if el.text:
            parts.append(el.text)
        for ch in el:
            walk2(ch)
            if ch.tail:
                parts.append(ch.tail)
        if block:
            parts.append("\n")

    walk2(root)
    return "".join(parts)


def find_answer_elements(root: Any) -> list[Any]:
    strongs = root.xpath('.//strong[contains(., "正确答案")]')
    # Keep only outermost strong elements.
    out = []
    for s in strongs:
        if any(is_inside(s, other) for other in strongs if other is not s):
            continue
        out.append(s)
    return out


def find_explanation_elements(root: Any, ans_els: list[Any]) -> list[Any]:
    spans = []
    for sp in root.xpath(".//span"):
        if any(is_inside(sp, a) for a in ans_els):
            continue
        style = (sp.get("style") or "").lower().replace(" ", "")
        txt = "".join(sp.itertext()).strip()
        if not txt:
            continue
        if "color" in style and ("0431b4" in style or "0431B4" in style):
            spans.append(sp)
    # Drop nested spans if both matched.
    out = []
    for s in spans:
        if any(is_inside(s, other) for other in spans if other is not s):
            continue
        out.append(s)
    return out


def parse_options(opt_block: str) -> tuple[list[str], dict[str, str], list[str]]:
    """Parse lines like 'A. xxx'.  Returns (options, map, leftover_lines)."""
    text = opt_block.replace("\u00a0", " ")
    text = text.replace("】", " ", 1)
    text = clean_block(text)
    lines = [line for line in text.split("\n") if line.strip()]
    if not lines:
        return [], {}, []
    # Group continuation lines under the most recent option marker.
    opts: list[str] = []
    opt_map: dict[str, str] = {}
    leftovers: list[str] = []
    current_key: str | None = None
    for line in lines:
        m = OPTION_RE.match(line)
        if m:
            key = m.group(1).upper()
            # Normalize full-width letters.
            if "Ａ" <= key <= "Ｈ":
                key = chr(ord(key) - ord("Ａ") + ord("A"))
            val = m.group(2).strip()
            opt_map[key] = val
            opts.append(f"{key}. {val}")
            current_key = key
        elif current_key is not None:
            # continuation of previous option
            opt_map[current_key] = (opt_map[current_key] + " " + line).strip()
            opts[-1] = f"{current_key}. {opt_map[current_key]}"
        else:
            leftovers.append(line)
    return opts, opt_map, leftovers


def parse_question(form: Any, kind: str, number_text: str, source_url: str | None) -> dict[str, Any]:
    problem_id = ""
    for inp in form.xpath('.//input[@name="problemID"]'):
        problem_id = (inp.get("value") or "").strip()
    assign_id = ""
    for inp in form.xpath('.//input[@name="assignID"]'):
        assign_id = (inp.get("value") or "").strip()
    root, root_is_form = pick_content_root(form)
    ans_els = find_answer_elements(root)
    expl_els = find_explanation_elements(root, ans_els)
    ans_raw = " ".join(text_of(a) for a in ans_els)
    m = ANSWER_RE.search(ans_raw)
    answer = m.group(1).strip() if m else ""
    answer = clean_inline(answer)
    explanation = clean_inline(" ".join(text_of(e) for e in expl_els))
    tokens = render_with_tokens(root, ans_els, expl_els, root_is_form)
    before = tokens.split("@@ANS@@", 1)[0] if "@@ANS@@" in tokens else tokens
    after = tokens.split("@@ANS@@", 1)[1] if "@@ANS@@" in tokens else ""
    # The answer marker has 【 before and 】 after it. Strip those decorations.
    stem = before.rstrip()
    # Some single-choice forms put the submission-time row inside col-9 rather
    # than in a sibling row; strip it before the actual stem.
    stem = re.sub(
        r"^\s*首次提交时间\s*[:：].*?最后一次提交时间\s*[:：][^\n]*",
        "",
        stem,
        flags=re.S,
    ).strip()
    stem = re.sub(r"[【\[]\s*$", "", stem).strip()
    after = after.lstrip()
    after = re.sub(r"^[】\]]\s*", "", after)

    # Split explanation token off.
    if "@@EXPL@@" in after:
        opt_part = after.split("@@EXPL@@", 1)[0]
    else:
        opt_part = after
    # Remove any remaining explanation leftovers/empty.
    options: list[str] = []
    option_map: dict[str, str] = {}
    leftovers: list[str] = []
    if kind == "判断题":
        options = ["正确", "错误"]
        option_map = {"正确": "正确", "错误": "错误"}
    else:
        options, option_map, leftovers = parse_options(opt_part)

    images = []
    for img in root.xpath(".//img"):
        images.append({"src": img.get("src") or "", "alt": clean_inline(img.get("alt") or "")})

    q = {
        "problem_id": problem_id,
        "assign_id": assign_id,
        "number": clean_inline(number_text).rstrip(".").strip(),
        "type": kind,
        "stem": clean_inline(stem),
        "options": options,
        "option_map": option_map,
        "answer": answer,
        "explanation": explanation,
        "images": images,
        "leftover_option_text": leftovers,
        "source_url": source_url,
    }
    return q


def parse_page(raw: str, source_url: str | None = None) -> dict[str, Any]:
    root = html.fromstring(raw)
    title_el = root.xpath("//h4")
    title = text_of(title_el[0]) if title_el else ""
    # Header metadata
    header_text = ""
    for node in root.xpath('//*[contains(text(), "作业满分")]'):
        header_text = text_of(node)
        if "满分" in header_text:
            break
    total = int(TOTAL_RE.search(header_text).group(1)) if TOTAL_RE.search(header_text) else None
    full_score = None
    ms = re.search(r"作业满分[：:]\s*([0-9.]+)", clean_inline(header_text))
    if ms:
        full_score = ms.group(1)
    time_text = ""
    for node in root.xpath('//*[contains(text(), "作业时间")]'):
        time_text = clean_inline("".join(node.itertext()))
        break
    course_id = None
    course_title = ""
    for el in root.xpath('//*[contains(@class, "dropdown-item-course") and @value]'):
        if "计算机视觉" in "".join(el.itertext()):
            course_id = el.get("value")
            course_title = text_of(el)
            break
    if not course_id:
        for opt in root.xpath("//select//option[@value]"):
            if "计算机视觉" in "".join(opt.itertext()):
                course_id = opt.get("value")
                course_title = text_of(opt)
                break

    questions: list[dict[str, Any]] = []
    for form in root.xpath("//form[starts-with(@name, 'answerForm')]"):
        # Find the section title (单选题/判断题/...) from enclosing kind div.
        kind = ""
        kind_divs = form.xpath('ancestor::div[starts-with(@id, "indexProsByKindDIV")]')
        if kind_divs:
            kd = kind_divs[-1]
            title_nodes = kd.xpath('.//div[contains(@class, "add-style-title")]')
            if title_nodes:
                kind = clean_inline("".join(title_nodes[0].itertext()))
                kind = kind.lstrip("✏️ ").strip()
        # Fallback inference.
        if not kind:
            if form.xpath('.//input[@name="answertf"] | .//input[starts-with(@name,"answertf")]'):
                kind = "判断题"
            elif form.xpath('.//input[contains(@class,"optionSingle")]'):
                kind = "单选题"
        tr = form.xpath("ancestor::tr[1]")
        number_text = ""
        if tr:
            th = tr[0].xpath("./th")
            if th:
                number_text = text_of(th[0])
        q = parse_question(form, kind, number_text, source_url)
        questions.append(q)

    # Assignment links (all history in left menu).
    links = []
    seen = set()
    for a in root.xpath('//a[contains(@href, "assignID=")]'):
        href = a.get("href") or ""
        mt = re.search(r"assignID=(\d+)", href)
        if not mt:
            continue
        aid = mt.group(1)
        if aid in seen:
            continue
        seen.add(aid)
        links.append({"assign_id": aid, "title": text_of(a), "href": href})

    chapter = None
    mch = CHAPTER_RE.search(title)
    if mch:
        chapter = int(mch.group(1))
    category = ""
    for c in ("复习", "课后", "实验", "综述"):
        if c in title:
            category = c
            break
    return {
        "title": title,
        "course_id": course_id,
        "course_title": course_title,
        "assignment_id": questions[0]["assign_id"] if questions else None,
        "full_score": full_score,
        "total_questions": total,
        "time": time_text,
        "chapter": chapter,
        "category": category,
        "source_url": source_url,
        "links": links,
        "questions": questions,
    }


def summarize(data: dict[str, Any]) -> str:
    qs = data["questions"]
    counts: dict[str, int] = {}
    for q in qs:
        counts[q["type"]] = counts.get(q["type"], 0) + 1
    lines = [
        f"title={data['title']!r}",
        f"course={data['course_id']} {data['course_title']!r}",
        f"assignment={data['assignment_id']} total={data['total_questions']} full_score={data['full_score']}",
        f"time={data['time']}",
        f"parsed={len(qs)} types={counts}",
        f"links={len(data['links'])}",
    ]
    bad = [q for q in qs if not q["answer"] or not q["stem"] or (q["type"] != "判断题" and not q["options"])]
    lines.append(f"bad_questions={len(bad)}")
    for q in bad[:5]:
        lines.append(f"  bad #{q['number']} id={q['problem_id']} type={q['type']} ans={q['answer']!r} stem={q['stem'][:40]!r} opts={len(q['options'])}")
    return "\n".join(lines)


def main() -> None:
    if len(sys.argv) < 2:
        print("usage: cg_parser.py <page.html> [out.json]")
        raise SystemExit(2)
    path = Path(sys.argv[1])
    raw = path.read_bytes().decode("utf-8-sig", errors="replace")
    data = parse_page(raw)
    if len(sys.argv) >= 3:
        out = Path(sys.argv[2])
        out.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print("wrote", out)
    print(summarize(data))
    # Preview for validation
    for q in data["questions"][:2]:
        print("\n--- preview ---")
        print("number/type:", q["number"], q["type"])
        print("stem:", q["stem"][:120])
        print("options:", q["options"][:4])
        print("answer:", q["answer"])
        print("explanation:", q["explanation"][:120])


if __name__ == "__main__":
    main()
