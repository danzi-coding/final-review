#!/usr/bin/env python3
"""Download images embedded in the non-objective assignments."""
from __future__ import annotations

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

BASE = "https://oj.vpn2.gxmzu.edu.cn"


def extension_for(url: str) -> str:
    q = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
    for key in ("_stuimg", "_img"):
        if key in q and q[key]:
            suffix = Path(q[key][0]).suffix.lower()
            if suffix in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
                return suffix
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower()
    if suffix in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
        return suffix
    return ".img"


def looks_like_image(data: bytes) -> bool:
    return (
        data.startswith(b"\xff\xd8\xff")  # JPEG
        or data.startswith(b"\x89PNG\r\n\x1a\n")
        or data.startswith(b"GIF87a")
        or data.startswith(b"GIF89a")
        or (data.startswith(b"RIFF") and b"WEBP" in data[:16])
    )


def main() -> int:
    data = json.loads((PROJECT / "_nonobj_parsed.json").read_text(encoding="utf-8"))
    _, cookie, headers = parse_curl_request(WORKSPACE / "_ch9.curl.txt")
    h = dict(headers)
    h["Cookie"] = cookie
    h["Accept-Encoding"] = "identity"

    mapping_path = PROJECT / "_images.json"
    mapping: dict[str, dict] = {}
    if mapping_path.exists():
        mapping = json.loads(mapping_path.read_text(encoding="utf-8"))

    # Collect unique URLs with their first context.
    plans: list[tuple[str, str, str, str]] = []
    seen: set[str] = set()
    for a in data:
        for row in a["rows"]:
            # content first, then answer; each list may repeat.
            for kind, urls in (("content", row.get("content_images", [])), ("answer", row.get("answer_images", []))):
                for idx, url in enumerate(urls, 1):
                    if not url or url in seen:
                        continue
                    seen.add(url)
                    plans.append((url, a["assignment_id"], row["number"], kind))

    print(f"unique image URLs: {len(plans)}")
    failed = 0
    for n, (url, aid, num, kind) in enumerate(plans, 1):
        if url in mapping and (PROJECT / mapping[url]["file"]).exists():
            print(f"[{n}/{len(plans)}] exists {mapping[url]['file']}  {url[:100]}")
            continue
        ext = extension_for(url)
        fname = f"{aid}_q{num}_{kind}{ext}"
        rel = f"images/{fname}"
        out = PROJECT / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw = resp.read()
                status = resp.status
                ctype = resp.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e:
            print(f"[{n}/{len(plans)}] HTTP {e.code}: {url[:100]}")
            failed += 1
            continue
        except Exception as e:
            print(f"[{n}/{len(plans)}] error {type(e).__name__}: {e} {url[:100]}")
            failed += 1
            continue
        if status != 200 or not looks_like_image(raw):
            print(f"[{n}/{len(plans)}] BAD status={status} ctype={ctype!r} len={len(raw)} {url[:100]}")
            failed += 1
            continue
        out.write_bytes(raw)
        mapping[url] = {
            "file": rel,
            "assignment_id": aid,
            "number": num,
            "kind": kind,
            "bytes": len(raw),
            "content_type": ctype,
            "source_url": url,
        }
        print(f"[{n}/{len(plans)}] {len(raw)} bytes -> {rel}")
        time.sleep(0.4)

    mapping_path.write_text(json.dumps(mapping, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"downloaded mapping={len(mapping)} failed={failed}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
