#!/usr/bin/env python3
"""Fetch every assignment linked from the saved chapter-9 page.

Usage:
    python fetch_assignments.py [--force] [--only ASSIGN_ID]
"""
from __future__ import annotations

import argparse
import json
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

from cg_session import parse_curl_request


def fetch(url: str, cookie: str, headers: dict[str, str], timeout: int = 60):
    h = dict(headers)
    h["Cookie"] = cookie
    h["Accept-Encoding"] = "identity"
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read(), resp.geturl(), dict(resp.headers)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--curl", default=str(WORKSPACE / "_ch9.curl.txt"))
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only")
    args = ap.parse_args()

    parsed = json.loads((PROJECT / "_ch9_parsed.json").read_text(encoding="utf-8"))
    links = parsed["links"]
    origin_url, cookie, headers = parse_curl_request(Path(args.curl))
    base = urllib.parse.urljoin(origin_url, "index.jsp")
    raw_dir = PROJECT / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    log = []
    for i, link in enumerate(links, 1):
        aid = str(link["assign_id"])
        if args.only and aid != args.only:
            continue
        out = raw_dir / f"{aid}.html"
        if out.exists() and not args.force:
            log.append({"assign_id": aid, "status": "cached", "title": link["title"]})
            continue
        target = urllib.parse.urljoin(base, link["href"])
        try:
            status, data, final_url, resp_headers = fetch(target, cookie, headers)
            out.write_bytes(data)
            text = data.decode("utf-8", "replace")
            looks_login = ("用户登录" in text or "login" in final_url.lower()) and ("answerForm" not in text)
            log.append({
                "assign_id": aid,
                "title": link["title"],
                "status": status,
                "bytes": len(data),
                "final_url": final_url,
                "questions": text.count("answerForm"),
                "login_or_blocked": looks_login,
                "content_type": resp_headers.get("Content-Type", ""),
            })
            print(f"[{i}/{len(links)}] {aid} {status} {len(data)}B forms={text.count('answerForm')} {link['title']}", flush=True)
            if looks_login:
                print("ERROR: login/blocked page returned; aborting", flush=True)
                break
        except urllib.error.HTTPError as e:
            body = e.read(500).decode("utf-8", "replace")
            log.append({"assign_id": aid, "title": link["title"], "status": e.code, "error": e.reason, "body_head": body})
            print(f"[{i}/{len(links)}] {aid} HTTP {e.code} {e.reason}", flush=True)
        except Exception as e:
            log.append({"assign_id": aid, "title": link["title"], "error": repr(e)})
            print(f"[{i}/{len(links)}] {aid} ERROR {e!r}", flush=True)
        time.sleep(2.0)

    (PROJECT / "_fetch_log.json").write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"done: {len([x for x in log if x.get('status') in (200, 'cached')])} ok/cached, {len(log)} log entries")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
