"""Minimal zero-friction Python client for x402 Agent Toolkit (Base Mainnet USDC).

Usage:
    pip install "x402[httpx,evm]"
    export AGENT_PRIVATE_KEY="0x..."  # Your buyer agent wallet with Base USDC

    from x402_toolkit_client import X402ToolkitClient
    client = X402ToolkitClient(private_key=os.environ["AGENT_PRIVATE_KEY"])
    tsmc = client.tw_stock_intel(code="2330")
    signals = client.market_signals(mode="polymarket", limit=5)
"""

from __future__ import annotations

from typing import Any
import httpx

BASE_URL = "https://x402-agent-toolkit.x402-edge-tools.workers.dev"


class X402ToolkitClient:
    """Thin client wrapper for calling x402 Agent Toolkit paid endpoints."""

    def __init__(
        self,
        *,
        base_url: str = BASE_URL,
        http_client: httpx.Client | None = None,
        timeout: float = 20.0,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self._client = http_client or httpx.Client(timeout=timeout)

    def discover(self) -> dict[str, Any]:
        """Fetch free x402 discovery manifest."""
        resp = self._client.get(f"{self.base_url}/.well-known/x402.json")
        resp.raise_for_status()
        return resp.json()

    def tw_stock_intel(
        self,
        *,
        code: str | None = None,
        screener: str | None = None,
        limit: int = 10,
    ) -> dict[str, Any]:
        """$0.02 USDC — Taiwan TWSE quotes, valuation, monthly revenue & disclosures."""
        params: dict[str, Any] = {"limit": limit}
        if code:
            params["code"] = code
        if screener:
            params["screener"] = screener
        resp = self._client.get(f"{self.base_url}/api/tw-stock-intel", params=params)
        resp.raise_for_status()
        return resp.json()

    def market_signals(
        self,
        *,
        mode: str = "polymarket",
        query: str | None = None,
        limit: int = 8,
        address: str | None = None,
        chain: str = "base",
    ) -> dict[str, Any]:
        """$0.025 USDC — Polymarket Gamma+CLOB signals or Multi-DEX cross-pool arbitrage."""
        params: dict[str, Any] = {"mode": mode, "limit": limit, "chain": chain}
        if query:
            params["query"] = query
        if address:
            params["address"] = address
        resp = self._client.get(f"{self.base_url}/api/market-signals", params=params)
        resp.raise_for_status()
        return resp.json()

    def deep_extract(
        self,
        url: str,
        *,
        max_tables: int = 10,
        include_markdown: bool = True,
    ) -> dict[str, Any]:
        """$0.015 USDC — HTML tables, __NEXT_DATA__, JSON-LD, headings & Markdown."""
        resp = self._client.post(
            f"{self.base_url}/api/deep-extract",
            json={"url": url, "max_tables": max_tables, "include_markdown": include_markdown},
        )
        resp.raise_for_status()
        return resp.json()

    def token_check(self, address: str, *, chain: str = "base") -> dict[str, Any]:
        """$0.005 USDC — DexScreener liquidity + GoPlus contract risk score (0-100)."""
        resp = self._client.get(
            f"{self.base_url}/api/token-check",
            params={"address": address, "chain": chain},
        )
        resp.raise_for_status()
        return resp.json()

    def site_intel(self, url: str) -> dict[str, Any]:
        """$0.003 USDC — Security headers audit, metadata, tech hints, robots.txt & llms.txt."""
        resp = self._client.get(f"{self.base_url}/api/site-intel", params={"url": url})
        resp.raise_for_status()
        return resp.json()

    def web_to_markdown(self, url: str, *, max_chars: int = 25000) -> dict[str, Any]:
        """$0.002 USDC — Clean LLM-ready Markdown + links."""
        resp = self._client.get(
            f"{self.base_url}/api/web-to-markdown",
            params={"url": url, "max_chars": max_chars},
        )
        resp.raise_for_status()
        return resp.json()
