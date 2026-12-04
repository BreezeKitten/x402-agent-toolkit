"""Service 3: /api/site-intel — Security header audit, metadata, tech hints, robots.txt & llms.txt."""

from __future__ import annotations

import asyncio
import json
import re
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.security import SSRFError, safe_fetch

SECURITY_HEADER_WEIGHTS: dict[str, int] = {
    "strict-transport-security": 25,
    "content-security-policy": 25,
    "x-content-type-options": 15,
    "x-frame-options": 15,
    "referrer-policy": 10,
    "permissions-policy": 10,
}


def _normalize_target_url(target: str) -> str:
    cleaned = target.strip()
    if not cleaned:
        raise SSRFError("URL or domain cannot be empty.")
    if "://" not in cleaned:
        cleaned = f"https://{cleaned}"
    return cleaned


async def _probe_text_file(
    origin: str,
    path: str,
    *,
    timeout_seconds: float,
    client: httpx.AsyncClient | None,
    skip_dns_check: bool,
) -> dict[str, Any]:
    probe_url = f"{origin}{path}"
    try:
        res = await safe_fetch(
            probe_url,
            max_bytes=128 * 1024,
            timeout_seconds=min(timeout_seconds, 4.0),
            max_redirects=2,
            accept="text/plain,text/markdown,*/*;q=0.5",
            client=client,
            skip_dns_check=skip_dns_check,
        )
        present = res.status_code == 200 and len(res.body) > 0
        preview = res.body[:800].decode("utf-8", errors="replace").strip() if present else ""
        return {
            "present": present,
            "status_code": res.status_code,
            "size_bytes": len(res.body) if present else 0,
            "preview": preview,
        }
    except Exception:
        return {"present": False, "status_code": None, "size_bytes": 0, "preview": ""}


def _detect_tech_hints(headers: dict[str, str], html: str, soup: BeautifulSoup) -> list[str]:
    hints: list[str] = []
    server = headers.get("server", "")
    powered = headers.get("x-powered-by", "")
    if server:
        hints.append(f"server:{server[:60]}")
    if powered:
        hints.append(f"x-powered-by:{powered[:60]}")
    if "cf-ray" in headers or "cloudflare" in server.lower():
        hints.append("cdn:cloudflare")
    if "x-vercel-id" in headers:
        hints.append("hosting:vercel")
    if "x-nf-request-id" in headers:
        hints.append("hosting:netlify")

    gen = soup.find("meta", attrs={"name": re.compile(r"^generator$", re.I)})
    if gen and gen.get("content"):
        hints.append(f"generator:{str(gen['content']).strip()[:60]}")

    lower_html = html[:150_000].lower()
    if "__next_data__" in lower_html or "/_next/static/" in lower_html:
        hints.append("framework:nextjs")
    if "/wp-content/" in lower_html:
        hints.append("cms:wordpress")
    if "cdn.shopify.com" in lower_html:
        hints.append("platform:shopify")
    if "astro-island" in lower_html:
        hints.append("framework:astro")

    return list(dict.fromkeys(hints))


async def inspect_site(
    target: str,
    *,
    max_bytes: int = 2 * 1024 * 1024,
    timeout_seconds: float = 8.0,
    client: httpx.AsyncClient | None = None,
    skip_dns_check: bool = False,
) -> dict[str, Any]:
    """Inspect a public website for security headers, metadata, tech hints, and AI readiness."""
    url = _normalize_target_url(target)
    fetched = await safe_fetch(
        url,
        max_bytes=max_bytes,
        timeout_seconds=timeout_seconds,
        client=client,
        skip_dns_check=skip_dns_check,
    )

    parsed_final = urlparse(fetched.final_url)
    origin = f"{parsed_final.scheme}://{parsed_final.netloc}"

    robots_info, llms_info = await asyncio.gather(
        _probe_text_file(
            origin,
            "/robots.txt",
            timeout_seconds=timeout_seconds,
            client=client,
            skip_dns_check=skip_dns_check,
        ),
        _probe_text_file(
            origin,
            "/llms.txt",
            timeout_seconds=timeout_seconds,
            client=client,
            skip_dns_check=skip_dns_check,
        ),
    )

    # Audit security headers
    header_audit: dict[str, Any] = {}
    sec_score = 0
    missing_headers: list[str] = []
    for hdr, weight in SECURITY_HEADER_WEIGHTS.items():
        val = fetched.headers.get(hdr)
        present = bool(val)
        header_audit[hdr] = {"present": present, "value": val[:200] if val else None}
        if present:
            sec_score += weight
        else:
            missing_headers.append(hdr)

    html = fetched.body.decode("utf-8", errors="replace")
    soup = BeautifulSoup(html, "html.parser")

    title = soup.title.string.strip() if soup.title and soup.title.string else ""
    desc_tag = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    description = str(desc_tag["content"]).strip() if desc_tag and desc_tag.get("content") else ""
    canon_tag = soup.find("link", attrs={"rel": lambda r: r and "canonical" in [x.lower() for x in (r if isinstance(r, list) else [r])]})
    canonical = str(canon_tag["href"]).strip() if canon_tag and canon_tag.get("href") else None

    open_graph: dict[str, str] = {}
    for m in soup.find_all("meta", attrs={"property": re.compile(r"^og:", re.I)}):
        prop = str(m.get("property", "")).lower()
        content = str(m.get("content", "")).strip()
        if prop and content:
            open_graph[prop] = content[:300]

    json_ld_types: list[str] = []
    for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
        raw_json = script.string or ""
        try:
            parsed_ld = json.loads(raw_json)
            items = parsed_ld if isinstance(parsed_ld, list) else [parsed_ld]
            for item in items:
                if isinstance(item, dict) and "@type" in item:
                    t = item["@type"]
                    if isinstance(t, list):
                        json_ld_types.extend(str(x) for x in t)
                    else:
                        json_ld_types.append(str(t))
        except Exception:
            continue

    tech_hints = _detect_tech_hints(fetched.headers, html, soup)

    return {
        "requested_url": url,
        "final_url": fetched.final_url,
        "https": parsed_final.scheme == "https",
        "status_code": fetched.status_code,
        "redirect_chain": fetched.redirect_chain,
        "resolved_ips": fetched.resolved_ips,
        "security_headers": {
            "score": sec_score,
            "missing": missing_headers,
            "details": header_audit,
        },
        "metadata": {
            "title": title,
            "description": description,
            "canonical": canonical,
            "open_graph": open_graph,
            "json_ld_types": list(dict.fromkeys(json_ld_types)),
        },
        "tech_hints": tech_hints,
        "ai_readiness": {
            "robots_txt": robots_info,
            "llms_txt": llms_info,
        },
        "inspected_at": datetime.now(timezone.utc).isoformat(),
    }
