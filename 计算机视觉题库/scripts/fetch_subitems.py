#!/usr/bin/env python3
"""Fetch full question-content pages linked from all assignment pages."""
from __future__ import annotations

import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
WORKSPACE = PROJECT.parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(WORKSPACE / ".pydeps"))

from lxml import html  # noqa: E402

from cg_session import parse_curl_request
from fetch_assignments import fetch

BASE = "https://oj.vpn2.gxmzu.edu.cn"
ASSIGN_RE = re.compile(r"assignID=(\d+)")


def extract_links(raw: str):
    root = html.fromstring(raw)
    found = []
    for a in root.xpath("//a[@href]"):
        href = a.get("href") or ""
        text = re.sub(r"\s+", " ", "".join(a.itertext())).strip()
        for m in re.finditer(r"/assignment/(problemContent\.jsp\?[^'\"\s)]+)", href):
            found.append(("problem", BASE + "/assignment/" + m.group(1), text))
        if "briefAnswerList.jsp" in href:
            found.append(("brief", urllib.parse.urljoin(BASE + "/assignment/", href), text))
        if "fileUploadList.jsp" in href:
            found.append(("upload", urllib.parse.urljoin(BASE + "/assignment/", href), text))
    return found


def main() -> int:
    origin, cookie, headers = parse_curl_request(WORKSPACE / "_ch9.curl.txt")
    out_dir = PROJECT / "raw" / "sub"
    out_dir.mkdir(parents=True, exist_ok=True)
    work: dict[str, dict] = {}
    for p in sorted((PROJECT / "raw").glob("*.html")):
        if p.stem.startswith(("brief_", "probe_", "_test")):
            continue
        raw = p.read_bytes().decode("utf-8-sig", "replace")
        title = ""
        m = re.search(r"<h4[^>]*>(.*?)</h4>", raw, re.S)
        if m:
            title = re.sub(r"<[^>]+>", "", m.group(1))
            title = re.sub(r"\s+", " ", title).strip()
        for kind, url, text in extract_links(raw):
            if kind == "problem":
                token = urllib.parse.parse_qs(urllib.parse.urlparse(url).query).get("problemID", [""])[0]
                fname = f"p_{token}.html"
            elif kind == "brief":
                q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
                fname = f"b_{q.get('assignID', [''])[0]}_{q.get('proNum', [''])[0]}.html"
            else:
                q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
                fname = f"u_{q.get('assignID', [''])[0]}.html"
            work.setdefault(url, {"kind": kind, "fname": fname, "title": title, "source_page": p.name, "link_text": text})
    log = []
    items = list(work.items())
    for i, (url, meta) in enumerate(items, 1):
        out = out_dir / meta["fname"]
        if out.exists():
            log.append({**meta, "url": url, "status": "cached"})
            print(f"[{i}/{len(items)}] cached {meta['fname']} ({meta['kind']})", flush=True)
            continue
        try:
            status, data, final, rheaders = fetch(url, cookie, headers)
            out.write_bytes(data)
            text = data.decode("utf-8", "replace")
            has_content = "cgProblemContentClass" in text
            log.append({**meta, "url": url, "status": status, "bytes": len(data), "has_content": has_content})
            print(f"[{i}/{len(items)}] {status} {len(data)}B {meta['fname']} ({meta['kind']}) content={has_content}", flush=True)
            if not has_content:
                print("WARNING: no cgProblemContentClass", flush=True)
        except urllib.error.HTTPError as e:
            log.append({**meta, "url": url, "status": e.code, "error": e.reason})
            print(f"[{i}/{len(items)}] HTTP {e.code} {url}", flush=True)
        except Exception as e:
            log.append({**meta, "url": url, "error": repr(e)})
            print(f"[{i}/{len(items)}] ERROR {url} {e!r}", flush=True)
        time.sleep(1.2)
    (PROJECT / "_fetch_sub_log.json").write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"done: {len(work)} unique links, {len(log)} entries")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
