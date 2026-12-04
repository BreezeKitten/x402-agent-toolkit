"""FastAPI application for x402 Agent Toolkit (Base Mainnet USDC).

Endpoints:
  Free:
    GET /                        Human & agent landing page
    GET /health                  Liveness & configuration health check
    GET /.well-known/x402.json   x402 discovery manifest

  Paid (x402 HTTP 402 Pay-Per-Request on Base Mainnet USDC):
    GET|POST /api/web-to-markdown   $0.002 USDC
    GET|POST /api/token-check       $0.005 USDC
    GET|POST /api/site-intel        $0.003 USDC
"""

from __future__ import annotations

import asyncio
import html
import logging
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from x402 import x402ResourceServer
from x402.extensions.bazaar import (
    OutputConfig,
    bazaar_resource_server_extension,
    declare_discovery_extension,
)
from x402.http import (
    FacilitatorClient,
    FacilitatorConfig,
    HTTPFacilitatorClient,
    PaymentOption,
    RouteConfig,
)
from x402.http.middleware.fastapi import payment_middleware
from x402.mechanisms.evm.exact import ExactEvmServerScheme

from app.config import Settings, load_settings
from app.security import (
    FetchTooLargeError,
    InMemoryRateLimiter,
    SSRFError,
    SecurityHeadersMiddleware,
)
from app.services.site_intel import inspect_site
from app.services.token_check import check_token
from app.services.web_markdown import convert_web_to_markdown

logger = logging.getLogger("x402_agent_toolkit")

PRICING = {
    "web_to_markdown": "$0.002",
    "token_check": "$0.005",
    "site_intel": "$0.003",
}


class WebToMarkdownBody(BaseModel):
    url: str = Field(..., min_length=4, max_length=2048, description="Public http(s) URL to fetch.")
    max_chars: int = Field(25_000, ge=500, le=100_000, description="Maximum markdown characters returned.")
    include_links: bool = Field(True, description="Include up to 30 deduplicated outbound links.")


class TokenCheckBody(BaseModel):
    address: str = Field(..., min_length=32, max_length=64, description="Token contract/mint address.")
    chain: str = Field("base", min_length=2, max_length=20, description="Chain name (base, ethereum, solana, etc.).")


class SiteIntelBody(BaseModel):
    url: str = Field(..., min_length=3, max_length=2048, description="Public website URL or domain name.")


def _build_routes(settings: Settings) -> dict[str, RouteConfig]:
    """Build x402 route pricing rules and Bazaar discovery extensions."""

    def opt(price: str) -> PaymentOption:
        return PaymentOption(
            scheme="exact",
            pay_to=settings.pay_to_address,
            price=price,
            network=settings.network,
            max_timeout_seconds=120,
        )

    web_md_schema = {
        "properties": {
            "url": {"type": "string", "description": "Public http(s) URL to convert to Markdown"},
            "max_chars": {"type": "integer", "default": 25000},
            "include_links": {"type": "boolean", "default": True},
        },
        "required": ["url"],
    }
    web_md_output = OutputConfig(
        example={
            "url": "https://example.com",
            "title": "Example Domain",
            "word_count": 42,
            "estimated_tokens": 60,
            "markdown": "# Example Domain\n\n...",
            "links": [{"text": "More info", "href": "https://www.iana.org/domains/example"}],
        }
    )

    token_schema = {
        "properties": {
            "address": {"type": "string", "description": "Token contract address (0x... or Solana Base58)"},
            "chain": {"type": "string", "default": "base"},
        },
        "required": ["address"],
    }
    token_output = OutputConfig(
        example={
            "address": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
            "chain": "base",
            "risk_score": 0,
            "risk_level": "low",
            "risk_flags": [],
            "market": {"symbol": "USDC", "price_usd": 1.0, "liquidity_usd": 50000000},
        }
    )

    site_schema = {
        "properties": {
            "url": {"type": "string", "description": "Public domain or URL to inspect"},
        },
        "required": ["url"],
    }
    site_output = OutputConfig(
        example={
            "final_url": "https://example.com",
            "https": True,
            "security_headers": {"score": 75, "missing": ["permissions-policy"]},
            "tech_hints": ["cdn:cloudflare"],
            "ai_readiness": {"robots_txt": {"present": True}, "llms_txt": {"present": False}},
        }
    )

    return {
        "GET /api/web-to-markdown": RouteConfig(
            accepts=opt(PRICING["web_to_markdown"]),
            service_name="Web-to-Markdown Converter",
            description="Convert any public web page into clean, LLM-ready Markdown + metadata & links.",
            mime_type="application/json",
            tags=["web", "markdown", "scraping", "llm", "reader"],
            extensions=declare_discovery_extension(
                input={"url": "https://example.com"},
                input_schema=web_md_schema,
                output=web_md_output,
            ),
        ),
        "POST /api/web-to-markdown": RouteConfig(
            accepts=opt(PRICING["web_to_markdown"]),
            service_name="Web-to-Markdown Converter",
            description="Convert any public web page into clean, LLM-ready Markdown + metadata & links.",
            mime_type="application/json",
            tags=["web", "markdown", "scraping", "llm", "reader"],
            extensions=declare_discovery_extension(
                input={"url": "https://example.com", "max_chars": 25000, "include_links": True},
                input_schema=web_md_schema,
                body_type="json",
                output=web_md_output,
            ),
        ),
        "GET /api/token-check": RouteConfig(
            accepts=opt(PRICING["token_check"]),
            service_name="On-Chain Token Risk & Market Check",
            description="Aggregate DexScreener liquidity/volume and GoPlus contract security into a 0-100 risk report.",
            mime_type="application/json",
            tags=["crypto", "base", "solana", "defi", "security", "token"],
            extensions=declare_discovery_extension(
                input={"address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "chain": "base"},
                input_schema=token_schema,
                output=token_output,
            ),
        ),
        "POST /api/token-check": RouteConfig(
            accepts=opt(PRICING["token_check"]),
            service_name="On-Chain Token Risk & Market Check",
            description="Aggregate DexScreener liquidity/volume and GoPlus contract security into a 0-100 risk report.",
            mime_type="application/json",
            tags=["crypto", "base", "solana", "defi", "security", "token"],
            extensions=declare_discovery_extension(
                input={"address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "chain": "base"},
                input_schema=token_schema,
                body_type="json",
                output=token_output,
            ),
        ),
        "GET /api/site-intel": RouteConfig(
            accepts=opt(PRICING["site_intel"]),
            service_name="Website Security & AI-Readiness Inspector",
            description="Audit HTTP security headers, metadata, OpenGraph, tech stack hints, robots.txt, and llms.txt.",
            mime_type="application/json",
            tags=["security", "seo", "web", "recon", "llms-txt"],
            extensions=declare_discovery_extension(
                input={"url": "https://example.com"},
                input_schema=site_schema,
                output=site_output,
            ),
        ),
        "POST /api/site-intel": RouteConfig(
            accepts=opt(PRICING["site_intel"]),
            service_name="Website Security & AI-Readiness Inspector",
            description="Audit HTTP security headers, metadata, OpenGraph, tech stack hints, robots.txt, and llms.txt.",
            mime_type="application/json",
            tags=["security", "seo", "web", "recon", "llms-txt"],
            extensions=declare_discovery_extension(
                input={"url": "https://example.com"},
                input_schema=site_schema,
                body_type="json",
                output=site_output,
            ),
        ),
    }


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _handle_service_error(exc: Exception) -> HTTPException:
    if isinstance(exc, SSRFError):
        return HTTPException(status_code=400, detail=str(exc))
    if isinstance(exc, FetchTooLargeError):
        return HTTPException(status_code=413, detail=str(exc))
    if isinstance(exc, ValueError):
        return HTTPException(status_code=400, detail=str(exc))
    if isinstance(exc, httpx.TimeoutException):
        return HTTPException(status_code=504, detail="Upstream request timed out.")
    if isinstance(exc, httpx.HTTPError):
        return HTTPException(status_code=502, detail="Failed to reach upstream target.")
    logger.exception("Unexpected error in paid endpoint")
    return HTTPException(status_code=500, detail="Internal processing error.")


def create_app(
    settings: Settings | None = None,
    *,
    facilitator_client: FacilitatorClient | None = None,
    enable_x402: bool = True,
    sync_facilitator_on_start: bool = True,
) -> FastAPI:
    cfg = settings or load_settings()

    app = FastAPI(
        title="x402 Agent Toolkit",
        description="Pay-per-request micro-services for autonomous AI agents (USDC on Base via x402).",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url="/openapi.json",
    )

    rate_limiter = InMemoryRateLimiter(max_requests=cfg.free_rate_limit_per_min)
    outbound_semaphore = asyncio.Semaphore(8)

    # Register x402 payment middleware first (inner) and security/rate-limit headers (outer)
    if enable_x402:
        fac_client = facilitator_client or HTTPFacilitatorClient(
            FacilitatorConfig(url=cfg.facilitator_url)
        )
        resource_server = x402ResourceServer(fac_client)
        resource_server.register(cfg.network, ExactEvmServerScheme())
        resource_server.register_extension(bazaar_resource_server_extension)

        routes = _build_routes(cfg)
        app.middleware("http")(
            payment_middleware(
                routes=routes,
                server=resource_server,
                sync_facilitator_on_start=sync_facilitator_on_start,
            )
        )

    app.add_middleware(SecurityHeadersMiddleware, rate_limiter=rate_limiter)

    def _public_base_url(request: Request) -> str:
        if cfg.public_base_url:
            return cfg.public_base_url
        proto = request.headers.get("x-forwarded-proto") or request.url.scheme
        host = request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc
        return f"{proto}://{host}".rstrip("/")

    @app.get("/", response_class=HTMLResponse)
    async def landing(request: Request) -> HTMLResponse:
        base_url = _public_base_url(request)
        esc_base = html.escape(base_url, quote=True)
        esc_net = html.escape(cfg.network, quote=True)
        esc_addr = html.escape(cfg.pay_to_address, quote=True)
        body = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>x402 Agent Toolkit</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; max-width: 780px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #111; }}
    code {{ background: #f3f4f6; padding: 2px 6px; border-radius: 4px; font-size: 0.92em; }}
    table {{ width: 100%; border-collapse: collapse; margin: 18px 0; }}
    th, td {{ text-align: left; border-bottom: 1px solid #e5e7eb; padding: 10px 8px; }}
    .badge {{ display: inline-block; background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 999px; font-size: 0.85em; }}
  </style>
</head>
<body>
  <h1>x402 Agent Toolkit <span class="badge">x402 v2 · USDC on Base</span></h1>
  <p>Pay-per-request edge utilities for autonomous AI agents. No API keys or accounts required — pay via HTTP <code>402 Payment Required</code>.</p>
  <table>
    <thead><tr><th>Endpoint</th><th>Price (USDC)</th><th>Description</th></tr></thead>
    <tbody>
      <tr><td><code>GET/POST /api/web-to-markdown</code></td><td>{PRICING['web_to_markdown']}</td><td>Clean LLM-ready Markdown + metadata &amp; links from any public URL.</td></tr>
      <tr><td><code>GET/POST /api/token-check</code></td><td>{PRICING['token_check']}</td><td>DexScreener liquidity + GoPlus security risk score (0-100).</td></tr>
      <tr><td><code>GET/POST /api/site-intel</code></td><td>{PRICING['site_intel']}</td><td>HTTP security header audit, metadata, tech stack, robots.txt &amp; llms.txt.</td></tr>
    </tbody>
  </table>
  <p><strong>Discovery manifest:</strong> <a href="{esc_base}/.well-known/x402.json"><code>/.well-known/x402.json</code></a></p>
  <p><strong>Network:</strong> <code>{esc_net}</code> &nbsp;|&nbsp; <strong>PayTo:</strong> <code>{esc_addr}</code></p>
</body>
</html>"""
        return HTMLResponse(content=body)

    @app.get("/health")
    async def health(request: Request) -> JSONResponse:
        return JSONResponse(
            {
                "status": "ok",
                "network": cfg.network,
                "asset": cfg.usdc_asset,
                "pay_to": cfg.pay_to_address,
                "x402_enabled": enable_x402,
            }
        )

    def _build_manifest(request: Request) -> dict[str, Any]:
        base_url = _public_base_url(request)
        return {
            "x402Version": 2,
            "service": {
                "name": "x402 Agent Toolkit",
                "description": "Fast, deterministic pay-per-request tools for AI agents on Base USDC.",
                "baseUrl": base_url,
            },
            "payment": {
                "network": cfg.network,
                "asset": cfg.usdc_asset,
                "payTo": cfg.pay_to_address,
                "scheme": "exact",
            },
            "resources": [
                {
                    "resource": f"{base_url}/api/web-to-markdown",
                    "path": "/api/web-to-markdown",
                    "methods": ["GET", "POST"],
                    "price": PRICING["web_to_markdown"],
                    "description": "Convert any public URL to clean LLM-ready Markdown + metadata & links.",
                    "params": {"url": "string (required)", "max_chars": "int (optional)", "include_links": "bool (optional)"},
                },
                {
                    "resource": f"{base_url}/api/token-check",
                    "path": "/api/token-check",
                    "methods": ["GET", "POST"],
                    "price": PRICING["token_check"],
                    "description": "On-chain token market liquidity & contract security risk report (Base, Ethereum, Solana, etc.).",
                    "params": {"address": "string (required)", "chain": "string (default: base)"},
                },
                {
                    "resource": f"{base_url}/api/site-intel",
                    "path": "/api/site-intel",
                    "methods": ["GET", "POST"],
                    "price": PRICING["site_intel"],
                    "description": "Audit website security headers, metadata, tech hints, robots.txt, and llms.txt.",
                    "params": {"url": "string (required)"},
                },
            ],
        }

    @app.get("/.well-known/x402")
    @app.get("/.well-known/x402.json")
    async def discovery_manifest(request: Request) -> JSONResponse:
        return JSONResponse(_build_manifest(request))

    @app.get("/discovery/resources")
    async def discovery_resources(request: Request) -> JSONResponse:
        manifest = _build_manifest(request)
        return JSONResponse({"x402Version": 2, "items": manifest["resources"]})

    @app.get("/api/web-to-markdown")
    async def web_to_markdown_get(
        url: str = Query(..., min_length=4, max_length=2048),
        max_chars: int = Query(25_000, ge=500, le=100_000),
        include_links: bool = Query(True),
    ) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await convert_web_to_markdown(
                    url,
                    max_chars=max_chars,
                    include_links=include_links,
                    max_bytes=cfg.max_fetch_bytes,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    @app.post("/api/web-to-markdown")
    async def web_to_markdown_post(body: WebToMarkdownBody) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await convert_web_to_markdown(
                    body.url,
                    max_chars=body.max_chars,
                    include_links=body.include_links,
                    max_bytes=cfg.max_fetch_bytes,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    @app.get("/api/token-check")
    async def token_check_get(
        address: str = Query(..., min_length=32, max_length=64),
        chain: str = Query("base", min_length=2, max_length=20),
    ) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await check_token(
                    address,
                    chain,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    @app.post("/api/token-check")
    async def token_check_post(body: TokenCheckBody) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await check_token(
                    body.address,
                    body.chain,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    @app.get("/api/site-intel")
    async def site_intel_get(
        url: str = Query(..., min_length=3, max_length=2048),
    ) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await inspect_site(
                    url,
                    max_bytes=cfg.max_fetch_bytes,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    @app.post("/api/site-intel")
    async def site_intel_post(body: SiteIntelBody) -> dict[str, Any]:
        try:
            async with outbound_semaphore:
                return await inspect_site(
                    body.url,
                    max_bytes=cfg.max_fetch_bytes,
                    timeout_seconds=cfg.fetch_timeout_seconds,
                )
        except Exception as exc:
            raise _handle_service_error(exc) from exc

    return app


app = create_app()
