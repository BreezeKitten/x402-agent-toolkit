"""Service 1: /api/web-to-markdown — Convert any public web page to clean LLM-ready Markdown."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup
from markdownify import markdownify as html_to_md

from app.security import safe_fetch

STRIP_TAGS = (
    "script",
    "style",
    "noscript",
    "iframe",
    "svg",
    "canvas",
    "template",
    "form",
    "button",
    "input",
    "select",
    "textarea",
)

NOISE_LANDMARKS = ("nav", "footer", "aside")

ALLOWED_TEXT_TYPES = (
    "text/html",
    "application/xhtml+xml",
    "text/plain",
    "text/markdown",
    "application/json",
    "application/xml",
    "text/xml",
)


def _collapse_whitespace(md: str) -> str:
    md = re.sub(r"\r\n?", "\n", md)
    md = re.sub(r"[ \t]+\n", "\n", md)
    md = re.sub(r"\n{3,}", "\n\n", md)
    return md.strip()


async def convert_web_to_markdown(
    url: str,
    *,
    max_chars: int = 25_000,
    include_links: bool = True,
    max_bytes: int = 2 * 1024 * 1024,
    timeout_seconds: float = 8.0,
    client: httpx.AsyncClient | None = None,
    skip_dns_check: bool = False,
) -> dict[str, Any]:
    """Fetch a public URL safely and return clean Markdown + metadata."""
    max_chars = max(500, min(100_000, max_chars))

    fetched = await safe_fetch(
        url,
        max_bytes=max_bytes,
        timeout_seconds=timeout_seconds,
        client=client,
        skip_dns_check=skip_dns_check,
    )

    content_type = fetched.headers.get("content-type", "text/html").split(";")[0].strip().lower()
    if content_type and not any(content_type.startswith(t) for t in ALLOWED_TEXT_TYPES):
        raise ValueError(f"Unsupported content-type '{content_type}'. Expected HTML or text.")

    text = fetched.body.decode("utf-8", errors="replace")

    if content_type in {"text/plain", "text/markdown", "application/json"}:
        cleaned = _collapse_whitespace(text)
        truncated = len(cleaned) > max_chars
        md = cleaned[:max_chars]
        words = len(md.split())
        return {
            "url": url,
            "final_url": fetched.final_url,
            "status_code": fetched.status_code,
            "content_type": content_type,
            "title": "",
            "description": "",
            "word_count": words,
            "estimated_tokens": max(1, int(len(md) / 4)),
            "truncated": truncated,
            "markdown": md,
            "links": [],
            "fetched_at": datetime.now(timezone.utc).isoformat(),
        }

    soup = BeautifulSoup(text, "html.parser")

    title = ""
    if soup.title and soup.title.string:
        title = soup.title.string.strip()

    description = ""
    meta_desc = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    if meta_desc and meta_desc.get("content"):
        description = str(meta_desc["content"]).strip()

    # Extract deduplicated links before pruning nav/footer (if requested)
    links: list[dict[str, str]] = []
    if include_links:
        seen: set[str] = set()
        for a in soup.find_all("a", href=True):
            href = str(a["href"]).strip()
            if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
                continue
            abs_href = urljoin(fetched.final_url, href)
            if not abs_href.startswith(("http://", "https://")):
                continue
            if abs_href in seen:
                continue
            seen.add(abs_href)
            label = " ".join(a.get_text(" ", strip=True).split())[:120]
            links.append({"text": label, "href": abs_href})
            if len(links) >= 30:
                break

    for tag in soup.find_all(STRIP_TAGS):
        tag.decompose()

    # Prefer semantic main container when available
    root = soup.find("article") or soup.find("main") or soup.body or soup
    for landmark in root.find_all(NOISE_LANDMARKS):
        landmark.decompose()

    raw_md = html_to_md(str(root), heading_style="ATX", strip=["img"])
    cleaned_md = _collapse_whitespace(raw_md)
    truncated = len(cleaned_md) > max_chars
    md = cleaned_md[:max_chars]

    words = len(md.split())
    return {
        "url": url,
        "final_url": fetched.final_url,
        "status_code": fetched.status_code,
        "content_type": content_type,
        "title": title,
        "description": description,
        "word_count": words,
        "estimated_tokens": max(1, int(len(md) / 4)) if md else 0,
        "truncated": truncated,
        "markdown": md,
        "links": links,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }
