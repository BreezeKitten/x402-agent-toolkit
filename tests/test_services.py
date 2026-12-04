"""Unit tests for the 3 paid services (with mocked upstream HTTP)."""

from __future__ import annotations

import httpx
import pytest

from app.services.site_intel import inspect_site
from app.services.token_check import check_token, validate_token_input
from app.services.web_markdown import convert_web_to_markdown


@pytest.mark.asyncio
async def test_web_to_markdown_strips_noise_and_extracts_links():
    sample_html = """<!doctype html>
    <html>
      <head>
        <title>Test Article</title>
        <meta name="description" content="Clean summary here" />
        <style>body { color: red; }</style>
        <script>alert('xss')</script>
      </head>
      <body>
        <nav><a href="/home">Nav Home</a></nav>
        <article>
          <h1>Hello Agents</h1>
          <p>This is <strong>clean</strong> content.</p>
          <a href="https://docs.example.com/guide">Read Guide</a>
          <a href="javascript:evil()">Bad Link</a>
        </article>
        <footer>Copyright noise</footer>
      </body>
    </html>"""

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            headers={"content-type": "text/html; charset=utf-8"},
            text=sample_html,
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        res = await convert_web_to_markdown(
            "https://example.com/post", client=client, skip_dns_check=True
        )

    assert res["title"] == "Test Article"
    assert res["description"] == "Clean summary here"
    assert "# Hello Agents" in res["markdown"]
    assert "alert('xss')" not in res["markdown"]
    assert "Copyright noise" not in res["markdown"]
    hrefs = [item["href"] for item in res["links"]]
    assert "https://docs.example.com/guide" in hrefs
    assert all(not h.startswith("javascript:") for h in hrefs)


@pytest.mark.asyncio
async def test_web_to_markdown_rejects_binary_content():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            headers={"content-type": "application/octet-stream"},
            content=b"\x00\x01\x02\x03",
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        with pytest.raises(ValueError, match="Unsupported content-type"):
            await convert_web_to_markdown(
                "https://example.com/file.bin", client=client, skip_dns_check=True
            )


def test_token_input_validation():
    addr, chain = validate_token_input("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "Base")
    assert chain == "base"
    assert addr == "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913"

    sol_addr, sol_chain = validate_token_input(
        "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "solana"
    )
    assert sol_chain == "solana"
    assert sol_addr == "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"

    with pytest.raises(ValueError):
        validate_token_input("../../../etc/passwd", "base")
    with pytest.raises(ValueError):
        validate_token_input("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "unknownchain")


@pytest.mark.asyncio
async def test_token_check_flags_honeypot_as_critical():
    addr = "0x1111111111111111111111111111111111111111"

    def handler(request: httpx.Request) -> httpx.Response:
        if "dexscreener.com" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "pairs": [
                        {
                            "chainId": "base",
                            "dexId": "uniswap",
                            "pairAddress": "0x222",
                            "baseToken": {"symbol": "SCAM", "name": "ScamToken"},
                            "priceUsd": "0.0001",
                            "liquidity": {"usd": 1200},
                            "volume": {"h24": 300},
                            "txns": {"h24": {"buys": 5, "sells": 0}},
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "result": {
                    addr: {
                        "is_honeypot": "1",
                        "is_open_source": "0",
                        "is_mintable": "1",
                        "buy_tax": "0.15",
                        "sell_tax": "0.99",
                        "holder_count": "12",
                    }
                }
            },
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        res = await check_token(addr, "base", client=client)

    assert res["risk_level"] == "critical"
    assert res["risk_score"] >= 70
    assert "honeypot_detected" in res["risk_flags"]
    assert "very_low_liquidity_under_5k_usd" in res["risk_flags"]


@pytest.mark.asyncio
async def test_site_intel_audits_headers_and_llms_txt():
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nAllow: /")
        if path == "/llms.txt":
            return httpx.Response(200, text="# Example\n> Agent docs")
        return httpx.Response(
            200,
            headers={
                "content-type": "text/html",
                "server": "cloudflare",
                "cf-ray": "12345",
                "strict-transport-security": "max-age=31536000",
                "content-security-policy": "default-src 'self'",
                "x-content-type-options": "nosniff",
            },
            text="""<html><head>
                <title>Example Corp</title>
                <meta property="og:title" content="Example OG" />
                <script type="application/ld+json">{"@type": "Organization"}</script>
            </head><body><script id="__NEXT_DATA__">{}</script></body></html>""",
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
        res = await inspect_site("example.com", client=client, skip_dns_check=True)

    assert res["https"] is True
    assert res["security_headers"]["score"] == 65
    assert "x-frame-options" in res["security_headers"]["missing"]
    assert "cdn:cloudflare" in res["tech_hints"]
    assert "framework:nextjs" in res["tech_hints"]
    assert res["ai_readiness"]["robots_txt"]["present"] is True
    assert res["ai_readiness"]["llms_txt"]["present"] is True
    assert res["metadata"]["json_ld_types"] == ["Organization"]
