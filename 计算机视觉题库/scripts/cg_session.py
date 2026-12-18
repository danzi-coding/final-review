#!/usr/bin/env python3
"""Parse a browser 'Copy as cURL (bash)' request into reusable request headers.

The cURL file contains a live session cookie. It is read only in memory; callers
must never write the cookie into deliverables or logs.
"""
from __future__ import annotations

import re
from pathlib import Path


def parse_curl_request(curl_file: Path) -> tuple[str, str, dict[str, str]]:
    text = curl_file.read_text(encoding="utf-8")
    # Remove shell line continuations while keeping header values intact.
    text = re.sub(r"\\\r?\n", " ", text)

    m = re.search(r"--url\s+'([^']+)'", text)
    if not m:
        m = re.search(r"\bcurl\s+'([^']+)'", text)
    if not m:
        raise ValueError("No URL found in cURL file")
    url = m.group(1)

    m = re.search(r"(?:-b|--cookie)\s+'([^']+)'", text)
    if not m:
        raise ValueError("No cookie (-b/--cookie) found in cURL file")
    cookie = m.group(1)

    headers: dict[str, str] = {}
    for hm in re.finditer(r"(?:-H|--header)\s+'([^']+)'", text):
        raw = hm.group(1)
        if ":" not in raw:
            continue
        k, v = raw.split(":", 1)
        headers[k.strip()] = v.strip()

    return url, cookie, headers
