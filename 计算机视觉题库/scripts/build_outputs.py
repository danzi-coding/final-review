#!/usr/bin/env python3
"""Build the final Excel and Markdown question banks."""
from __future__ import annotations

import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
WORKSPACE = PROJECT.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(WORKSPACE / ".pydeps"))

from openpyxl import Workbook  # noqa: E402
from openpyxl.drawing.image import Image as XLImage  # noqa: E402
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side  # noqa: E402
from openpyxl.utils import get_column_letter  # noqa: E402

from parse_nonobjective import HtmlConverter  # noqa: E402

SAFE_INT = re.compile(r"(\d+)")
MODULE_ORDER = {"复习": 1, "课后": 2, "实验": 3, "综述": 4}

TITLE_FILL = PatternFill("solid", fgColor="1F4E79")
HEADER_FILL = PatternFill("solid", fgColor="2E75B6")
ALT_FILL = PatternFill("solid", fgColor="EAF2FA")
TOTAL_FILL = PatternFill("solid", fgColor="D9E2F3")
NOTE_FILL = PatternFill("solid", fgColor="F2F2F2")
THIN_SIDE = Side(style="thin", color="B4C6E7")
BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)

FONT_TITLE = Font(name="Microsoft YaHei", size=15, bold=True, color="FFFFFF")
FONT_HEADER = Font(name="Microsoft YaHei", size=10, bold=True, color="FFFFFF")
FONT_BODY = Font(name="Microsoft YaHei", size=10, color="333333")
FONT_BOLD = Font(name="Microsoft YaHei", size=10, bold=True, color="333333")
FONT_LINK = Font(name="Microsoft YaHei", size=10, color="0563C1", underline="single")

ALIGN_CENTER = Alignment(wrap_text=True, vertical="center", horizontal="center")
ALIGN_LEFT = Alignment(wrap_text=True, vertical="top", horizontal="left")


def norm(s: str) -> str:
    s = (s or "").replace("\u00a0", " ").replace("\u3000", " ").replace("\u200b", "")
    return s.strip()


def to_int(value, default=None):
    if isinstance(value, int):
        return value
    m = SAFE_INT.search(str(value or ""))
    return int(m.group(1)) if m else default


def strip_time_prefix(s: str) -> str:
    return re.sub(r"^\s*作业时间\s*[:：]\s*", "", norm(s))


def split_number_prefix(text: str) -> tuple[str, str]:
    m = re.match(r"^\s*(\d{1,3})\s*[.．、]\s*", text or "")
    if m:
        return m.group(1), (text[m.end():] or "").lstrip()
    return "", text or ""


def visual_width(text: str) -> int:
    total = 0
    for ch in text:
        total += 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1
    return total


def estimate_height(values: list, widths: list[float], max_height: float = 240) -> float:
    best = 20.0
    for value, width in zip(values, widths):
        if value is None:
            continue
        text = str(value)
        if not text:
            continue
        lines = 0
        for line in text.split("\n"):
            units = visual_width(line)
            lines += max(1, math.ceil(units / max(width, 8)))
        best = max(best, lines * 14 + 5)
    return min(max_height, best)


def style_title(ws, title: str, ncols: int, subtitle: str | None = None) -> None:
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncols)
    cell = ws.cell(row=1, column=1, value=title)
    cell.font = FONT_TITLE
    cell.fill = TITLE_FILL
    cell.alignment = ALIGN_CENTER
    ws.row_dimensions[1].height = 30
    ws.sheet_view.showGridLines = False
    if subtitle:
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncols)
        sc = ws.cell(row=2, column=1, value=subtitle)
        sc.font = Font(name="Microsoft YaHei", size=9, color="666666")
        sc.alignment = Alignment(horizontal="left", vertical="center")
        ws.row_dimensions[2].height = 20
        return
    # keep row 2 for headers in callers


def fill_row(ws, row: int, values: list, widths: list[float], *, header: bool = False,
             center_cols: set[int] | None = None, max_height: float = 240,
             hyperlink_col: int | None = None, hyperlinks: dict[int, str] | None = None,
             bold: bool = False) -> None:
    center_cols = center_cols or set()
    for idx, value in enumerate(values, start=1):
        cell = ws.cell(row=row, column=idx, value=value)
        cell.border = BORDER
        cell.alignment = ALIGN_CENTER if idx in center_cols else ALIGN_LEFT
        if header:
            cell.font = FONT_HEADER
            cell.fill = HEADER_FILL
        else:
            cell.font = FONT_BOLD if bold else FONT_BODY
            if row % 2 == 0:
                cell.fill = ALT_FILL
        if hyperlink_col and idx == hyperlink_col and hyperlinks and hyperlinks.get(idx):
            cell.hyperlink = hyperlinks[idx]
            cell.value = "打开"
            cell.font = FONT_LINK
            cell.alignment = ALIGN_CENTER
    if header:
        ws.row_dimensions[row].height = 34
    else:
        ws.row_dimensions[row].height = estimate_height(
            ["" if v is None else v for v in values], widths, max_height=max_height
        )


def set_widths(ws, widths: list[float]) -> None:
    for idx, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(idx)].width = width


def build_data():
    review = json.loads((PROJECT / "_review_parsed.json").read_text(encoding="utf-8"))
    nonobj = json.loads((PROJECT / "_nonobj_parsed.json").read_text(encoding="utf-8"))
    images = json.loads((PROJECT / "_images.json").read_text(encoding="utf-8"))
    img_map = {url: meta["file"] for url, meta in images.items()}
    conv_md = HtmlConverter(img_map, markdown=True)
    conv_plain = HtmlConverter(img_map, markdown=False)

    review_pages = {p["assignment_id"]: p for p in review["pages"] if p.get("assignment_id")}
    assignments = []
    for aid, page in review_pages.items():
        qs = [q for q in review["questions"] if str(q["assign_id"]) == str(aid)]
        qs.sort(key=lambda q: (
            0 if q["type"] == "单选题" else 1,
            to_int(q.get("number"), 0),
            str(q.get("problem_id", "")),
        ))
        assignments.append({
            "assignment_id": str(aid),
            "assignment_title": page["title"],
            "category": "复习",
            "chapter": to_int(page.get("chapter")),
            "full_score": page.get("full_score"),
            "time": page.get("time", ""),
            "source_url": page.get("source_url", ""),
            "question_type": "复习",
            "review_questions": qs,
            "rows": [],
        })
    for a in nonobj:
        a = dict(a)
        a["review_questions"] = []
        assignments.append(a)

    def assignment_key(a):
        chapter = a.get("chapter")
        return (
            chapter if chapter is not None else 99,
            MODULE_ORDER.get(a.get("category", ""), 90),
            to_int(a.get("assignment_id"), 0),
        )

    assignments.sort(key=assignment_key)

    for a in assignments:
        items = []
        if a["category"] == "复习":
            for q in a["review_questions"]:
                qtype = q["type"]
                option_map = q.get("option_map") or {}
                if qtype == "单选题":
                    ans = str(q.get("answer", ""))
                    text = option_map.get(ans, "")
                    answer_display = f"{ans}. {text}" if text else ans
                    options_list = list(q.get("options") or [])
                else:
                    answer_display = str(q.get("answer", ""))
                    options_list = []
                items.append({
                    "assignment_id": a["assignment_id"],
                    "chapter": a.get("chapter"),
                    "module": "复习",
                    "assignment_title": a["assignment_title"],
                    "number": to_int(q.get("number"), 0),
                    "orig_no": "—",
                    "type": qtype,
                    "score": "—",
                    "stem_md": norm(q.get("stem", "")),
                    "stem_plain": norm(q.get("stem", "")),
                    "options_list": options_list,
                    "options_text": "\n".join(options_list),
                    "official_answer": answer_display,
                    "official_explanation": norm(q.get("explanation", "")),
                    "my_answer_plain": "—",
                    "my_answer_md": "",
                    "answer_nature": "官方答案+解析",
                    "image_urls": list(q.get("images") or []),
                    "image_files": [img_map[u] for u in (q.get("images") or []) if u in img_map],
                    "status": "—",
                    "source_url": q.get("source_url") or a["source_url"],
                    "problem_id": q.get("problem_id", ""),
                })
        else:
            category = a["category"]
            for r in a["rows"]:
                content_md = conv_md.convert_fragment(r.get("content_html", ""))
                content_plain = conv_plain.convert_fragment(r.get("content_html", ""))
                answer_md = conv_md.convert_fragment(r.get("answer_html", ""))
                answer_plain = conv_plain.convert_fragment(r.get("answer_html", ""))
                orig_no = "—"
                if category == "课后":
                    no_txt, content_md = split_number_prefix(content_md)
                    _, content_plain = split_number_prefix(content_plain)
                    orig_no = no_txt or "—"
                image_urls = list(r.get("images") or [])
                image_files = [img_map[u] for u in image_urls if u in img_map]
                items.append({
                    "assignment_id": a["assignment_id"],
                    "chapter": a.get("chapter"),
                    "module": category,
                    "assignment_title": a["assignment_title"],
                    "number": to_int(r.get("number"), 0),
                    "orig_no": orig_no if orig_no == "—" else to_int(orig_no, orig_no),
                    "type": a.get("question_type") or "题目",
                    "score": r.get("score") or "—",
                    "stem_md": content_md,
                    "stem_plain": content_plain,
                    "options_list": [],
                    "options_text": "",
                    "official_answer": "—",
                    "official_explanation": "—",
                    "my_answer_plain": (answer_plain or "—") if category == "课后" else "—",
                    "my_answer_md": answer_md if category == "课后" else "",
                    "answer_nature": "个人作答（非官方）" if category == "课后" else "无答案（仅任务）",
                    "image_urls": image_urls,
                    "image_files": image_files,
                    "status": r.get("status", ""),
                    "source_url": r.get("sub_url") or a["source_url"],
                    "problem_id": "",
                })
        items.sort(key=lambda x: x["number"])
        a["items"] = items

    all_items = []
    for a in assignments:
        all_items.extend(a["items"])
    for idx, item in enumerate(all_items, start=1):
        item["global_no"] = idx

    chapter_titles = {}
    for a in assignments:
        if a["category"] == "复习":
            m = re.match(r"第(\d+)章，复习，(.+)", a["assignment_title"])
            if m:
                chapter_titles[int(m.group(1))] = m.group(2)
    return assignments, all_items, chapter_titles, images


def md_url(url: str) -> str:
    return (url or "").replace(" ", "%20")


def build_markdown(assignments, all_items, chapter_titles) -> str:
    counts = Counter(item["module"] for item in all_items)
    type_counts = Counter(item["type"] for item in all_items)
    lines: list[str] = []
    lines.append("# 计算机视觉题库")
    lines.append("")
    lines.append("- 来源：广西民族大学《计算机视觉》课程（CourseGrading / 希冀，课程 ID 86）")
    lines.append("- 抓取日期：2026-12-18")
    lines.append(f"- 题量：{len(all_items)} 条（复习 {counts['复习']}、课后 {counts['课后']}、实验 {counts['实验']}、综述 {counts['综述']}）")
    lines.append("- 作业：28 份（复习 9、课后 9、实验 9、综述 1）")
    lines.append("")
    lines.append("## 说明")
    lines.append("")
    lines.append("- **复习题**：保留页面自带的官方正确答案和官方解析。")
    lines.append("- **课后题**：页面没有官方标准答案；“个人作答（非官方）”来自本账号提交记录，仅供参考。部分作答为图片。")
    lines.append("- **实验 / 综述**：页面没有参考答案，这里保留任务说明；实验标题中的“-副本”为原页面标题。")
    lines.append("- **图片**：13 张图片已保存到同目录的 `images/`，下文以相对路径嵌入。")
    lines.append("- **源页面截断**：第 8 章复习单选题第 8 题（Faster R-CNN 锚框数量）的解析在源页面本身已被截断，本文件按原样保留。")
    lines.append("")
    lines.append("## 统计")
    lines.append("")
    lines.append("| 模块 | 数量 | 构成 |")
    lines.append("| --- | ---: | --- |")
    lines.append(f"| 复习题 | {counts['复习']} | 单选题 {type_counts['单选题']}、判断题 {type_counts['判断题']}；官方答案与解析 |")
    lines.append(f"| 课后题 | {counts['课后']} | 简答题；个人提交作答（非官方） |")
    lines.append(f"| 实验作业 | {counts['实验']} | 任务说明 |")
    lines.append(f"| 综述作业 | {counts['综述']} | 文件上传任务说明 |")
    lines.append(f"| **合计** | **{len(all_items)}** | |")
    lines.append("")
    lines.append("## 目录")
    lines.append("")
    for ch in sorted(chapter_titles):
        lines.append(f"- [第{ch}章 {chapter_titles[ch]}](#ch{ch})")
    lines.append("- [计算机视觉综述作业](#essay)")
    lines.append("")

    for ch in sorted(chapter_titles):
        lines.append(f'<a id="ch{ch}"></a>')
        lines.append(f"## 第{ch}章 {chapter_titles[ch]}")
        lines.append("")
        chapter_assignments = [a for a in assignments if a.get("chapter") == ch]
        for a in chapter_assignments:
            lines.extend(render_assignment_md(a))
    essay = [a for a in assignments if a["category"] == "综述"]
    if essay:
        lines.append('<a id="essay"></a>')
        lines.append("## 计算机视觉综述作业")
        lines.append("")
        for a in essay:
            lines.extend(render_assignment_md(a))
    return "\n".join(lines).rstrip() + "\n"


def render_assignment_md(a) -> list[str]:
    lines: list[str] = []
    items = a["items"]
    lines.append(f"### {a['assignment_title']}")
    lines.append("")
    lines.append(f"- 来源：[打开作业]({md_url(a.get('source_url', ''))})")
    type_counts = Counter(item["type"] for item in items)
    if a["category"] == "复习":
        lines.append(f"- 题量：{len(items)}（单选题 {type_counts['单选题']}、判断题 {type_counts['判断题']}）")
    elif a["category"] == "课后":
        lines.append(f"- 题量：{len(items)}（简答题；页面均显示已提交）")
    elif a["category"] == "实验":
        lines.append(f"- 题量：{len(items)}（实验任务；页面显示未提交）")
    else:
        lines.append(f"- 题量：{len(items)}（文件上传任务；页面显示未提交）")
    lines.append("")

    if a["category"] == "复习":
        for qtype in ("单选题", "判断题"):
            typed = [item for item in items if item["type"] == qtype]
            if not typed:
                continue
            lines.append(f"#### {qtype}")
            lines.append("")
            for item in typed:
                lines.append(f"**{item['number']}.** {item['stem_md']}")
                lines.append("")
                if qtype == "单选题":
                    for opt in item["options_list"]:
                        lines.append(f"- {opt}")
                    lines.append("")
                lines.append(f"**正确答案：** {item['official_answer']}")
                lines.append("")
                lines.append(f"**解析：** {item['official_explanation']}")
                lines.append("")
    elif a["category"] == "课后":
        for item in items:
            orig = item.get("orig_no")
            orig_part = f"（原题号 {orig}）" if orig not in (None, "", "—") else ""
            lines.append(f"**{item['number']}.{orig_part}** {item['stem_md']}")
            lines.append("")
            lines.append("**个人作答（非官方）：**")
            lines.append("")
            lines.append(item["my_answer_md"] or "—")
            lines.append("")
    elif a["category"] == "实验":
        for item in items:
            lines.append(f"**{item['number']}. 实验任务**")
            lines.append("")
            lines.append(item["stem_md"])
            lines.append("")
    else:
        for item in items:
            lines.append(f"**{item['number']}. 综述任务**")
            lines.append("")
            lines.append(item["stem_md"])
            lines.append("")
    lines.append("---")
    lines.append("")
    return lines


def build_excel(assignments, all_items, chapter_titles, images, out_path: Path) -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "题库"
    headers = [
        "序号", "章节", "模块", "作业标题", "题号", "原题号", "题型", "分值",
        "题目", "选项", "官方答案", "官方解析", "我的作答（非官方）",
        "答案性质", "图片", "提交状态", "来源链接",
    ]
    widths = [6, 6, 6, 28, 7, 7, 8, 8, 58, 30, 19, 48, 58, 17, 25, 10, 12]
    set_widths(ws, widths)
    style_title(ws, f"计算机视觉课程作业题库（{len(all_items)} 条）", len(headers))
    fill_row(ws, 2, headers, widths, header=True, center_cols=set(range(1, len(headers) + 1)))
    for r_idx, item in enumerate(all_items, start=3):
        values = [
            item["global_no"],
            item["chapter"] if item["chapter"] is not None else "—",
            item["module"],
            item["assignment_title"],
            item["number"],
            item["orig_no"],
            item["type"],
            item["score"],
            item["stem_plain"],
            item["options_text"],
            item["official_answer"],
            item["official_explanation"],
            item["my_answer_plain"],
            item["answer_nature"],
            "\n".join(item["image_files"]),
            item["status"],
            "打开",
        ]
        fill_row(
            ws, r_idx, values, widths,
            center_cols={1, 2, 3, 5, 6, 7, 8, 11, 14, 16, 17},
            max_height=240,
            hyperlink_col=17,
            hyperlinks={17: item["source_url"]},
        )
    ws.freeze_panes = "A3"
    ws.auto_filter.ref = f"A2:Q{2 + len(all_items)}"
    ws.sheet_view.zoomScale = 85

    # 作业列表
    ws2 = wb.create_sheet("作业列表")
    ws2.sheet_view.showGridLines = False
    h2 = ["序号", "章节", "模块", "作业ID", "作业标题", "题目数", "题型分布", "满分", "作业时间", "提交状态", "来源链接"]
    w2 = [6, 6, 6, 10, 34, 8, 28, 8, 42, 12, 12]
    set_widths(ws2, w2)
    style_title(ws2, "作业列表", len(h2), f"共 {len(assignments)} 份作业，{len(all_items)} 条题目/任务")
    fill_row(ws2, 3, h2, w2, header=True, center_cols=set(range(1, len(h2) + 1)))
    for idx, a in enumerate(assignments, start=1):
        tc = Counter(item["type"] for item in a["items"])
        type_desc = "；".join(f"{k} {v}" for k, v in [
            ("单选题", tc.get("单选题", 0)), ("判断题", tc.get("判断题", 0)),
            ("简答题", tc.get("简答题", 0)), ("实验", tc.get("实验", 0)),
            ("文件上传题", tc.get("文件上传题", 0)),
        ] if v)
        statuses = {item["status"] for item in a["items"]}
        if statuses == {"已提交"}:
            status = "已提交"
        elif statuses == {"未提交"}:
            status = "未提交"
        elif statuses == {"—"}:
            status = "—"
        else:
            status = "已提交" if "已提交" in statuses else "—"
        full = a.get("full_score")
        try:
            full = float(full)
        except (TypeError, ValueError):
            full = "—"
        row = [
            idx,
            a.get("chapter") if a.get("chapter") is not None else "—",
            a["category"],
            a["assignment_id"],
            a["assignment_title"],
            len(a["items"]),
            type_desc,
            full,
            strip_time_prefix(a.get("time", "")),
            status,
            "打开",
        ]
        fill_row(
            ws2, 3 + idx, row, w2,
            center_cols={1, 2, 3, 4, 6, 8, 10, 11},
            max_height=100,
            hyperlink_col=11,
            hyperlinks={11: a.get("source_url", "")},
        )
    total_row = 4 + len(assignments)
    fill_row(
        ws2, total_row,
        ["合计", "—", "—", f"{len(assignments)} 份", "全部题目/任务", len(all_items), "—", "—", "—", "—", "—"],
        w2, center_cols={1, 2, 3, 4, 6}, bold=True,
    )
    ws2.freeze_panes = "A4"
    ws2.auto_filter.ref = f"A3:K{3 + len(assignments)}"
    ws2.sheet_view.zoomScale = 85

    # 统计
    ws3 = wb.create_sheet("统计")
    ws3.sheet_view.showGridLines = False
    h3 = ["章节", "单选题", "判断题", "课后简答题", "实验", "综述", "合计"]
    w3 = [22, 12, 12, 14, 12, 12, 12]
    set_widths(ws3, w3)
    style_title(ws3, "题量统计", len(h3))
    fill_row(ws3, 2, h3, w3, header=True, center_cols=set(range(1, len(h3) + 1)))
    stats = defaultdict(Counter)
    for item in all_items:
        key = item["chapter"] if item["chapter"] is not None else "综述"
        stats[key][item["type"]] += 1
    for row_idx, ch in enumerate(sorted([x for x in stats if isinstance(x, int)]), start=3):
        vals = [
            f"第{ch}章 {chapter_titles.get(ch, '')}",
            stats[ch].get("单选题", 0), stats[ch].get("判断题", 0),
            stats[ch].get("简答题", 0), stats[ch].get("实验", 0),
            stats[ch].get("文件上传题", 0), sum(stats[ch].values()),
        ]
        fill_row(ws3, row_idx, vals, w3, center_cols=set(range(2, 8)))
    essay_row = 3 + len([x for x in stats if isinstance(x, int)])
    fill_row(ws3, essay_row, ["综述", 0, 0, 0, 0, stats["综述"].get("文件上传题", 0), sum(stats["综述"].values())], w3, center_cols=set(range(2, 8)))
    total_row3 = essay_row + 1
    fill_row(
        ws3, total_row3,
        ["合计", 95, 95, 43, 9, 1, len(all_items)],
        w3, center_cols=set(range(2, 8)), bold=True,
    )
    ws3.freeze_panes = "A3"

    # 图片答案
    ws4 = wb.create_sheet("图片答案")
    ws4.sheet_view.showGridLines = False
    h4 = ["序号", "位置", "图片", "说明 / 文件", "来源"]
    w4 = [6, 42, 62, 34, 12]
    set_widths(ws4, w4)
    style_title(ws4, "题目配图与个人作答图片", len(h4))
    fill_row(ws4, 2, h4, w4, header=True, center_cols=set(range(1, len(h4) + 1)))
    assignment_order = {a["assignment_id"]: i for i, a in enumerate(assignments)}
    image_entries = []
    for a in assignments:
        for item in a["items"]:
            for url in item["image_urls"]:
                meta = images.get(url)
                if not meta:
                    continue
                pos = f"第{item['chapter']}章 {item['module']} 第{item['number']}题" if item["chapter"] is not None else f"计算机视觉综述作业 第{item['number']}题"
                if item.get("orig_no") not in (None, "", "—"):
                    pos += f"（原题号 {item['orig_no']}）"
                image_entries.append((assignment_order.get(a["assignment_id"], 999), item["number"], url, meta, pos, item.get("source_url", "")))
    image_entries.sort(key=lambda t: (t[0], t[1]))
    for idx, (_, _, url, meta, pos, source) in enumerate(image_entries, start=1):
        row = 2 + idx
        kind = "题目配图" if meta.get("kind") == "content" else "个人作答图片"
        desc = f"{kind}；images/{Path(meta['file']).name}"
        values = [idx, pos, "", desc, "打开"]
        fill_row(ws4, row, values, w4, center_cols={1, 5}, max_height=20, hyperlink_col=5, hyperlinks={5: source})
        img_path = PROJECT / meta["file"]
        if img_path.exists():
            xl_img = XLImage(str(img_path))
            max_w, max_h = 360, 300
            width, height = meta.get("width") or xl_img.width, meta.get("height") or xl_img.height
            scale = min(1.0, max_w / width, max_h / height)
            new_w, new_h = int(width * scale), int(height * scale)
            xl_img.width = new_w
            xl_img.height = new_h
            ws4.add_image(xl_img, f"C{row}")
            ws4.row_dimensions[row].height = new_h * 0.75 + 14
        else:
            ws4.cell(row=row, column=3, value="图片文件缺失")
    ws4.freeze_panes = "A3"
    ws4.sheet_view.zoomScale = 80

    # 说明
    ws5 = wb.create_sheet("说明")
    ws5.sheet_view.showGridLines = False
    w5 = [24, 110]
    set_widths(ws5, w5)
    style_title(ws5, "说明与数据来源", len(w5))
    fill_row(ws5, 2, ["项目", "内容"], w5, header=True, center_cols={1, 2})
    notes = [
        ("题库名称", "广西民族大学《计算机视觉》课程作业题库"),
        ("来源", "CourseGrading（希冀），课程 ID 86"),
        ("抓取日期", "2026-12-18"),
        ("作业数量", "28 份（复习 9、课后 9、实验 9、综述 1）"),
        ("题目/任务总数", "243 条"),
        ("复习题", "190 条（单选题 95、判断题 95）——官方答案与官方解析"),
        ("课后题", "43 条（简答题）——附本账号提交作答，非官方标准答案；部分作答为图片"),
        ("实验作业", "9 条任务说明，无参考答案；标题中的“-副本”为原页面标题"),
        ("综述作业", "1 条文件上传任务说明，无参考答案"),
        ("原题号", "课后题“原题号”为题目正文前的原始编号，仅作对照参考，可能重复"),
        ("图片", "13 张，已保存到 images/，并嵌入“图片答案”工作表"),
        ("源页面截断", "第 8 章复习单选题第 8 题（Faster R-CNN 锚框数量）的解析在源页面本身已截断，按原样保留"),
        ("登录信息", "本工作簿不包含抓取的 Cookie；临时 cURL 文件已在生成后删除"),
        ("配套文件", "完整题目与排版见同目录的“计算机视觉题库.md”"),
    ]
    for idx, (k, v) in enumerate(notes, start=3):
        fill_row(ws5, idx, [k, v], w5, max_height=80)
    ws5.freeze_panes = "A3"

    wb.properties.title = "计算机视觉题库"
    wb.properties.subject = "广西民族大学《计算机视觉》课程作业题"
    wb.properties.creator = "DSH"
    wb.save(out_path)


def validate(assignments, all_items, images, md_text: str) -> dict:
    counts = Counter(item["module"] for item in all_items)
    types = Counter(item["type"] for item in all_items)
    assert len(assignments) == 28, len(assignments)
    assert len(all_items) == 243, len(all_items)
    assert counts == {"复习": 190, "课后": 43, "实验": 9, "综述": 1}, counts
    assert types["单选题"] == 95 and types["判断题"] == 95
    for item in all_items:
        if item["module"] == "复习":
            assert item["official_answer"] and item["official_answer"] != "—"
            assert item["official_explanation"] and item["official_explanation"] != "—"
            if item["type"] == "单选题":
                assert len(item["options_list"]) == 4, (item["assignment_id"], item["number"], item["options_list"])
        elif item["module"] == "课后":
            assert item["my_answer_plain"] and item["my_answer_plain"] != "—", (item["assignment_id"], item["number"])
        for url in item["image_urls"]:
            assert url in images, url
        for f in item["image_files"]:
            assert (PROJECT / f).exists(), f
    assert ("![" not in md_text) or ("![图片](http" not in md_text)
    return {
        "assignments": len(assignments),
        "items": len(all_items),
        "modules": dict(counts),
        "types": dict(types),
        "images": len(images),
        "md_chars": len(md_text),
    }


def main() -> int:
    assignments, all_items, chapter_titles, images = build_data()
    md_text = build_markdown(assignments, all_items, chapter_titles)
    md_path = PROJECT / "计算机视觉题库.md"
    xlsx_path = PROJECT / "计算机视觉题库.xlsx"
    md_path.write_text(md_text, encoding="utf-8")
    build_excel(assignments, all_items, chapter_titles, images, xlsx_path)
    summary = validate(assignments, all_items, images, md_text)
    summary["files"] = {"markdown": str(md_path), "excel": str(xlsx_path)}
    (PROJECT / "_build_summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
