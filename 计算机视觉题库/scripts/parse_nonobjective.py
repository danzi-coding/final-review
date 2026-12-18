#!/usr/bin/env python3
"""Parse after-class, experiment and essay assignments into structured JSON."""
from __future__ import annotations

import copy
import json
import re
import sys
import urllib.parse
from collections import Counter
from html import escape as html_escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
WORKSPACE = PROJECT.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(WORKSPACE / ".pydeps"))

from lxml import etree, html  # noqa: E402

BASE = "https://oj.vpn2.gxmzu.edu.cn"
SPACE_RE = re.compile(r"[ \t\r\n]+")


def norm_text(s: str) -> str:
    s = s.replace("\u00a0", " ").replace("\u3000", " ").replace("\u200b", "")
    return SPACE_RE.sub(" ", s)


def text_of(el) -> str:
    if el is None:
        return ""
    return norm_text("".join(el.itertext())).strip()


def clean_html_fragment(raw: str) -> str:
    raw = (raw or "").replace("\u00a0", " ").replace("\u3000", " ").replace("\u200b", "")
    if not raw.strip():
        return ""
    return raw


class HtmlConverter:
    """Small HTML -> Markdown/plain converter, enough for CourseGrading content."""

    def __init__(self, img_map: dict[str, str] | None = None, markdown: bool = True):
        self.img_map = img_map or {}
        self.markdown = markdown

    def convert(self, node) -> str:
        parts: list[str] = []
        self.walk(node, parts)
        text = "".join(parts)
        lines = [norm_text(line).rstrip() for line in text.split("\n")]
        if self.markdown:
            # Drop empty bold placeholders such as "** **" from the source HTML.
            lines = [line for line in lines if not (line.strip() and set(line.strip()) <= {"*", "_", " "})]
        text = "\n".join(lines)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    def convert_fragment(self, raw: str) -> str:
        raw = clean_html_fragment(raw)
        if not raw:
            return ""
        try:
            node = html.fragment_fromstring(raw, create_parent="div")
        except Exception:
            return norm_text(raw)
        return self.convert(node)

    def add_text(self, parts: list[str], s: str | None) -> None:
        if s:
            parts.append(norm_text(s))

    def children(self, el, parts: list[str]) -> None:
        self.add_text(parts, el.text)
        for ch in el:
            self.walk(ch, parts)
            self.add_text(parts, ch.tail)

    def walk(self, el, parts: list[str]) -> None:
        tag = el.tag if isinstance(el.tag, str) else ""
        tag = tag.lower()
        if tag in ("script", "style", "head", "noscript"):
            return
        classes = (el.get("class") or "").split()
        if "katex-html" in classes:
            # KaTeX renders the same formula twice; keep the readable mathml/text copy.
            return
        if tag == "br":
            parts.append("\n")
            return
        if tag == "hr":
            parts.append("\n")
            return
        if tag == "img":
            src = el.get("src") or ""
            src = self.img_map.get(src, src)
            alt = norm_text(el.get("alt") or "").strip()
            if self.markdown:
                parts.append(f"![{alt or '图片'}]({src})")
            else:
                parts.append(f"[图片: {src}]")
            return
        if tag in ("ul", "ol"):
            parts.append("\n")
            n = 0
            for li in el:
                if not isinstance(li.tag, str):
                    continue
                if li.tag.lower() != "li":
                    self.walk(li, parts)
                    continue
                n += 1
                if self.markdown:
                    parts.append("- " if tag == "ul" else f"{n}. ")
                else:
                    parts.append("• " if tag == "ul" else f"{n}. ")
                self.children(li, parts)
                parts.append("\n")
            parts.append("\n")
            return
        if tag == "li":
            parts.append("\n- " if self.markdown else "\n• ")
            self.children(el, parts)
            parts.append("\n")
            return
        if tag in ("strong", "b"):
            if self.markdown:
                parts.append("**")
            self.children(el, parts)
            if self.markdown:
                parts.append("**")
            return
        if tag in ("em", "i"):
            if self.markdown:
                parts.append("*")
            self.children(el, parts)
            if self.markdown:
                parts.append("*")
            return
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6"):
            parts.append("\n\n")
            if self.markdown:
                parts.append("**")
            self.children(el, parts)
            if self.markdown:
                parts.append("**")
            parts.append("\n\n")
            return
        if tag == "p":
            parts.append("\n\n")
            self.children(el, parts)
            parts.append("\n\n")
            return
        if tag in ("div", "section", "article", "header", "footer", "blockquote", "pre"):
            if tag == "pre":
                parts.append("\n\n```\n")
                self.children(el, parts)
                parts.append("\n```\n\n")
            else:
                parts.append("\n\n")
                self.children(el, parts)
                parts.append("\n\n")
            return
        if tag == "table":
            rows: list[list[str]] = []
            for tr in el.xpath(".//tr"):
                cells = [c for c in tr if isinstance(c.tag, str) and c.tag.lower() in ("th", "td")]
                if not cells:
                    continue
                row = [norm_text(text_of(cell)).replace("|", "\\|").replace("\n", "<br>") for cell in cells]
                if any(row):
                    rows.append(row)
            if not rows:
                return
            if self.markdown:
                width = max(len(row) for row in rows)
                parts.append("\n\n")
                for index, row in enumerate(rows):
                    padded = row + [""] * (width - len(row))
                    parts.append("| " + " | ".join(padded) + " |\n")
                    if index == 0:
                        parts.append("| " + " | ".join(["---"] * width) + " |\n")
                parts.append("\n")
            else:
                for row in rows:
                    parts.append(" | ".join(row) + "\n")
                parts.append("\n")
            return
        if tag == "tr":
            parts.append("\n")
            cells = [c for c in el if isinstance(c.tag, str) and c.tag.lower() in ("th", "td")]
            for i, cell in enumerate(cells):
                if i:
                    parts.append(" | ")
                text = text_of(cell)
                parts.append(text)
            parts.append("\n")
            return
        if tag in ("td", "th"):
            self.children(el, parts)
            return
        if tag == "a":
            self.children(el, parts)
            href = el.get("href") or ""
            if href and not href.startswith("javascript:"):
                if self.markdown:
                    parts.append(f" ({href})")
                else:
                    parts.append(f" ({href})")
            return
        # span, font, small, u, sup, sub, etc.
        self.children(el, parts)


def absolutize_images(el, page_url: str) -> None:
    for img in el.xpath(".//img[@src]"):
        src = img.get("src") or ""
        if src.startswith("data:"):
            continue
        img.set("src", urllib.parse.urljoin(page_url, src))


def img_srcs(el) -> list[str]:
    out = []
    seen = set()
    for img in el.xpath(".//img[@src]"):
        src = img.get("src") or ""
        if not src or src in seen:
            continue
        seen.add(src)
        out.append(src)
    return out


def inner_html(el) -> str:
    """Serialize the inside of an element, including its direct text nodes."""
    parts: list[str] = []
    if el.text:
        parts.append(html_escape(el.text, quote=False))
    for child in el:
        # lxml includes the child's tail text by default.
        parts.append(etree.tostring(child, encoding="unicode", method="html"))
    return "".join(parts).strip()


def sub_file_for(url: str) -> tuple[str, str]:
    """Return (kind, filename) for a subitem URL."""
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    if "problemContent.jsp" in url:
        token = q.get("problemID", [""])[0]
        return "problem", f"p_{token}.html"
    if "briefAnswerList.jsp" in url:
        return "brief", f"b_{q.get('assignID', [''])[0]}_{q.get('proNum', [''])[0]}.html"
    if "fileUploadList.jsp" in url:
        return "upload", f"u_{q.get('assignID', [''])[0]}.html"
    return "unknown", ""


def extract_sub_link(a) -> str:
    href = (a.get("href") or "").strip()
    if href.startswith("javascript:"):
        # e.g. javascript:openAILeftFrame('题目内容', '/assignment/problemContent.jsp?problemID=...')
        m = re.search(r"(/assignment/(?:problemContent|fileUploadList|briefAnswerList)\.jsp\?[^'\"\s)]+)", href)
        if m:
            return urllib.parse.urljoin(BASE, m.group(1))
        return ""
    if any(k in href for k in ("problemContent.jsp", "briefAnswerList.jsp", "fileUploadList.jsp")):
        return urllib.parse.urljoin(BASE + "/assignment/", href)
    return ""


def parse_subpage(url: str) -> dict:
    kind, fname = sub_file_for(url)
    path = PROJECT / "raw" / "sub" / fname
    if not path.exists():
        return {"kind": kind, "file": fname, "url": url, "error": "missing file", "title": "", "content_html": "", "images": []}
    raw = path.read_bytes().decode("utf-8-sig", "replace")
    root = html.fromstring(raw)
    absolutize_images(root, url)
    title = text_of(root.xpath("//h4")[0]) if root.xpath("//h4") else ""
    content_els = root.xpath('//*[contains(concat(" ", normalize-space(@class), " "), " cgProblemContentClass ")]')
    if not content_els:
        content_els = root.xpath('//*[contains(@class, "cgProblemContentClass")]')
    content_html = ""
    content_images: list[str] = []
    if content_els:
        el = content_els[0]
        content_html = inner_html(el)
        content_images = img_srcs(el)
    return {
        "kind": kind,
        "file": fname,
        "url": url,
        "title": title,
        "content_html": content_html,
        "content_images": content_images,
    }


def parse_assignment(path: Path) -> dict | None:
    raw = path.read_bytes().decode("utf-8-sig", "replace")
    root = html.fromstring(raw)
    title = text_of(root.xpath("//h4")[0]) if root.xpath("//h4") else ""
    if "复习" in title:
        return None
    if "课后" in title:
        category = "课后"
    elif "实验" in title:
        category = "实验"
    elif "综述" in title:
        category = "综述"
    else:
        category = "其他"
    m = re.search(r"第\s*(\d+)\s*章", title)
    chapter = int(m.group(1)) if m else None
    time_text = ""
    for node in root.xpath('//*[contains(text(), "作业时间")]'):
        time_text = text_of(node)
        break
    full_score = None
    for node in root.xpath('//*[contains(text(), "作业满分")]'):
        mm = re.search(r"作业满分\s*[:：]\s*([0-9.]+)", text_of(node))
        if mm:
            full_score = mm.group(1)
            break
    page_url = f"{BASE}/assignment/index.jsp?courseID=86&assignID={path.stem}"
    rows = []
    for tr in root.xpath(
        '//tr[.//a[contains(@href, "problemContent.jsp") or contains(@href, "briefAnswerList.jsp") or contains(@href, "fileUploadList.jsp")]]'
    ):
        link = None
        for a in tr.xpath('.//a[contains(@href, "problemContent.jsp") or contains(@href, "briefAnswerList.jsp") or contains(@href, "fileUploadList.jsp")]'):
            u = extract_sub_link(a)
            if u:
                link = (a, u)
                break
        if not link:
            continue
        a, sub_url = link
        # number
        number = ""
        ths = [c for c in tr if isinstance(c.tag, str) and c.tag.lower() == "th"]
        if ths:
            number = text_of(ths[0]).rstrip(".")
        # direct td children (score, status)
        tds = [c for c in tr if isinstance(c.tag, str) and c.tag.lower() == "td"]
        score = text_of(tds[1]) if len(tds) >= 2 else ""
        status_td = tds[-1] if tds else None
        status_text = text_of(status_td)
        if "未提交" in status_text:
            status = "未提交"
        elif "提交时间" in status_text:
            status = "已提交"
        else:
            status = status_text[:50]
        submitted = ""
        modified = ""
        answer_html = ""
        if status_td is not None:
            tm = re.search(r"初次提交时间\s*[:：]\s*([0-9\- :]+)", status_text)
            if tm:
                submitted = tm.group(1).strip()
            mm = re.search(r"最后一次修改时间\s*[:：]\s*([0-9\- :]+)", status_text)
            if mm:
                modified = mm.group(1).strip()
            td_copy = copy.deepcopy(status_td)
            for small in td_copy.xpath('.//small[contains(., "提交时间")]'):
                small.getparent().remove(small)
            # Remove the time row's leftover <br> is harmless; convert ignores it.
            answer_html = inner_html(td_copy)
            if "未提交" in status_text:
                answer_html = ""
        sub = parse_subpage(sub_url)
        # If brief page has a textarea answer and the list answer was empty, use it.
        if sub["kind"] == "brief" and not answer_html:
            sub_path = PROJECT / "raw" / "sub" / sub["file"]
            if sub_path.exists():
                sub_root = html.fromstring(sub_path.read_bytes().decode("utf-8-sig", "replace"))
                ta = sub_root.xpath('//textarea[@id="tinyContent"]')
                if ta and ta[0].text:
                    answer_html = clean_html_fragment(html.unescape(ta[0].text))
        sub["answer_html"] = answer_html
        # absolute images in answer
        if answer_html:
            try:
                frag = html.fragment_fromstring(answer_html, create_parent="div")
                absolutize_images(frag, page_url)
                answer_html = inner_html(frag)
            except Exception:
                pass
        answer_images = []
        if answer_html:
            try:
                frag = html.fragment_fromstring(answer_html, create_parent="div")
                answer_images = img_srcs(frag)
            except Exception:
                pass
        images = []
        for src in sub.get("content_images", []) + answer_images:
            if src and src not in images:
                images.append(src)
        rows.append({
            "number": number,
            "score": score,
            "title_link": text_of(a),
            "sub_url": sub_url,
            "sub_kind": sub["kind"],
            "sub_file": sub["file"],
            "sub_title": sub.get("title", ""),
            "content_html": sub.get("content_html", ""),
            "content_images": sub.get("content_images", []),
            "answer_html": answer_html,
            "answer_images": answer_images,
            "images": images,
            "status": status,
            "status_text": status_text,
            "submitted_time": submitted,
            "last_modified": modified,
            "error": sub.get("error", ""),
        })
    rows.sort(key=lambda r: int(re.sub(r"\D", "", r["number"]) or 0))
    if category == "课后":
        qtype = "简答题"
    elif category == "实验":
        qtype = "实验"
    elif category == "综述":
        qtype = "文件上传题"
    else:
        qtype = "题目"
    return {
        "assignment_id": path.stem,
        "assignment_title": title,
        "category": category,
        "chapter": chapter,
        "full_score": full_score,
        "time": time_text,
        "source_url": page_url,
        "question_type": qtype,
        "rows": rows,
    }


def main() -> int:
    data = []
    for path in sorted((PROJECT / "raw").glob("*.html"), key=lambda p: int(p.stem) if p.stem.isdigit() else 0):
        if not path.stem.isdigit():
            continue
        item = parse_assignment(path)
        if item is not None:
            data.append(item)
            print(f"{item['assignment_id']} {item['category']} {item['assignment_title']} rows={len(item['rows'])} "
                  f"types={Counter(r['sub_kind'] for r in item['rows'])} status={Counter(r['status'] for r in item['rows'])}")
    (PROJECT / "_nonobj_parsed.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    total = sum(len(x["rows"]) for x in data)
    print(f"assignments={len(data)} rows={total}")
    print("all statuses:", Counter(r["status"] for x in data for r in x["rows"]))
    print("images:", sum(len(r["images"]) for x in data for r in x["rows"]))
    print("empty content:", [(x["assignment_id"], r["number"]) for x in data for r in x["rows"] if not r["content_html"]])
    print("errors:", [(x["assignment_id"], r["number"], r["error"]) for x in data for r in x["rows"] if r["error"]])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
