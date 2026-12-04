"""Service 2: /api/token-check — Fast on-chain token market & security risk check.

Aggregates free, public, no-key-required market (DexScreener) and contract security
(GoPlus) signals into a deterministic risk report for trading/research AI agents.
"""

from __future__ import annotations

import asyncio
import re
from datetime import datetime, timezone
from typing import Any

import httpx

from app.security import USER_AGENT

EVM_ADDRESS_RE = re.compile(r"^0x[a-fA-F0-9]{40}$")
SOLANA_ADDRESS_RE = re.compile(r"^[1-9A-HJ-NP-Za-km-z]{32,44}$")

GOPLUS_CHAIN_IDS: dict[str, str] = {
    "base": "8453",
    "ethereum": "1",
    "arbitrum": "42161",
    "optimism": "10",
    "polygon": "137",
    "bsc": "56",
    "avalanche": "43114",
}

SUPPORTED_CHAINS = frozenset(set(GOPLUS_CHAIN_IDS.keys()) | {"solana"})


def validate_token_input(address: str, chain: str) -> tuple[str, str]:
    """Strictly validate token address and chain name."""
    chain_norm = chain.strip().lower()
    if chain_norm not in SUPPORTED_CHAINS:
        raise ValueError(
            f"Unsupported chain '{chain}'. Supported: {sorted(SUPPORTED_CHAINS)}"
        )

    addr = address.strip()
    if chain_norm == "solana":
        if not SOLANA_ADDRESS_RE.match(addr):
            raise ValueError("Invalid Solana token mint address (expected Base58, 32-44 chars).")
    else:
        if not EVM_ADDRESS_RE.match(addr):
            raise ValueError("Invalid EVM token address (expected 0x + 40 hex chars).")
        addr = addr.lower()

    return addr, chain_norm


def _to_float(val: Any, default: float = 0.0) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _compute_risk(
    market: dict[str, Any] | None,
    security: dict[str, Any] | None,
) -> tuple[int, str, list[str]]:
    """Compute a transparent 0-100 risk score (higher = riskier) and explicit flags."""
    score = 0
    flags: list[str] = []

    if market is None:
        score += 20
        flags.append("no_active_dex_liquidity_found")
    else:
        liq = _to_float(market.get("liquidity_usd"))
        vol = _to_float(market.get("volume_24h_usd"))
        if liq < 5_000:
            score += 30
            flags.append("very_low_liquidity_under_5k_usd")
        elif liq < 50_000:
            score += 12
            flags.append("low_liquidity_under_50k_usd")
        if vol < 1_000:
            score += 10
            flags.append("very_low_24h_volume")

    if security:
        if str(security.get("is_honeypot")) == "1":
            score += 60
            flags.append("honeypot_detected")
        if str(security.get("is_open_source")) == "0":
            score += 20
            flags.append("contract_not_open_source")
        if str(security.get("is_mintable")) == "1":
            score += 15
            flags.append("token_is_mintable")
        if str(security.get("is_proxy")) == "1":
            score += 10
            flags.append("upgradeable_proxy_contract")
        if str(security.get("hidden_owner")) == "1":
            score += 25
            flags.append("hidden_owner_detected")
        if str(security.get("can_take_back_ownership")) == "1":
            score += 20
            flags.append("can_reclaim_ownership")
        if str(security.get("cannot_sell_all")) == "1":
            score += 25
            flags.append("cannot_sell_all_tokens")

        buy_tax = _to_float(security.get("buy_tax"))
        sell_tax = _to_float(security.get("sell_tax"))
        if buy_tax > 0.10 or sell_tax > 0.10:
            score += 25
            flags.append(f"high_tax_buy_{buy_tax*100:.1f}pct_sell_{sell_tax*100:.1f}pct")
        elif buy_tax > 0.03 or sell_tax > 0.03:
            score += 8
            flags.append(f"moderate_tax_buy_{buy_tax*100:.1f}pct_sell_{sell_tax*100:.1f}pct")

        # Solana-specific GoPlus fields
        if isinstance(security.get("freezeable"), dict) and str(security["freezeable"].get("status")) == "1":
            score += 20
            flags.append("solana_freeze_authority_enabled")
        if isinstance(security.get("mintable"), dict) and str(security["mintable"].get("status")) == "1":
            score += 15
            flags.append("solana_mint_authority_enabled")

    score = max(0, min(100, score))
    if score >= 70:
        level = "critical"
    elif score >= 45:
        level = "high"
    elif score >= 20:
        level = "medium"
    else:
        level = "low"
    return score, level, flags


async def _fetch_dexscreener(
    client: httpx.AsyncClient, address: str, chain: str
) -> dict[str, Any] | None:
    url = f"https://api.dexscreener.com/latest/dex/tokens/{address}"
    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return None
        data = resp.json()
    except Exception:
        return None

    pairs = data.get("pairs") or []
    matching = [p for p in pairs if str(p.get("chainId", "")).lower() == chain] or pairs
    if not matching:
        return None

    # Pick highest-liquidity pair
    matching.sort(key=lambda p: _to_float((p.get("liquidity") or {}).get("usd")), reverse=True)
    top = matching[0]
    base_token = top.get("baseToken") or {}
    txns_24h = (top.get("txns") or {}).get("h24") or {}

    return {
        "chain_id": top.get("chainId"),
        "dex_id": top.get("dexId"),
        "pair_address": top.get("pairAddress"),
        "symbol": base_token.get("symbol"),
        "name": base_token.get("name"),
        "price_usd": _to_float(top.get("priceUsd")),
        "price_change_24h_pct": _to_float((top.get("priceChange") or {}).get("h24")),
        "liquidity_usd": _to_float((top.get("liquidity") or {}).get("usd")),
        "volume_24h_usd": _to_float((top.get("volume") or {}).get("h24")),
        "fdv_usd": _to_float(top.get("fdv")),
        "market_cap_usd": _to_float(top.get("marketCap")),
        "buys_24h": int(txns_24h.get("buys") or 0),
        "sells_24h": int(txns_24h.get("sells") or 0),
        "pair_created_at_ms": top.get("pairCreatedAt"),
        "pairs_count": len(matching),
    }


async def _fetch_goplus(
    client: httpx.AsyncClient, address: str, chain: str
) -> dict[str, Any] | None:
    if chain == "solana":
        url = f"https://api.gopluslabs.io/api/v1/solana/token_security?contract_addresses={address}"
    else:
        chain_id = GOPLUS_CHAIN_IDS[chain]
        url = f"https://api.gopluslabs.io/api/v1/token_security/{chain_id}?contract_addresses={address}"

    try:
        resp = await client.get(url)
        if resp.status_code != 200:
            return None
        payload = resp.json()
    except Exception:
        return None

    result = payload.get("result") or {}
    if not isinstance(result, dict):
        return None
    return result.get(address) or result.get(address.lower()) or next(iter(result.values()), None)


async def check_token(
    address: str,
    chain: str = "base",
    *,
    timeout_seconds: float = 8.0,
    client: httpx.AsyncClient | None = None,
) -> dict[str, Any]:
    """Return structured market + security risk intelligence for a token contract."""
    norm_addr, norm_chain = validate_token_input(address, chain)

    owns_client = client is None
    if client is None:
        client = httpx.AsyncClient(
            timeout=httpx.Timeout(timeout_seconds),
            headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        )

    try:
        market, raw_sec = await asyncio.gather(
            _fetch_dexscreener(client, norm_addr, norm_chain),
            _fetch_goplus(client, norm_addr, norm_chain),
        )
    finally:
        if owns_client:
            await client.aclose()

    risk_score, risk_level, risk_flags = _compute_risk(market, raw_sec)

    security_summary: dict[str, Any] | None = None
    if raw_sec:
        security_summary = {
            "is_open_source": str(raw_sec.get("is_open_source")) == "1" if "is_open_source" in raw_sec else None,
            "is_honeypot": str(raw_sec.get("is_honeypot")) == "1" if "is_honeypot" in raw_sec else None,
            "is_mintable": str(raw_sec.get("is_mintable")) == "1" if "is_mintable" in raw_sec else None,
            "is_proxy": str(raw_sec.get("is_proxy")) == "1" if "is_proxy" in raw_sec else None,
            "hidden_owner": str(raw_sec.get("hidden_owner")) == "1" if "hidden_owner" in raw_sec else None,
            "buy_tax_pct": round(_to_float(raw_sec.get("buy_tax")) * 100, 2) if "buy_tax" in raw_sec else None,
            "sell_tax_pct": round(_to_float(raw_sec.get("sell_tax")) * 100, 2) if "sell_tax" in raw_sec else None,
            "holder_count": int(raw_sec["holder_count"]) if str(raw_sec.get("holder_count", "")).isdigit() else None,
        }

    return {
        "address": norm_addr,
        "chain": norm_chain,
        "risk_score": risk_score,
        "risk_level": risk_level,
        "risk_flags": risk_flags,
        "market": market,
        "security": security_summary,
        "sources": {
            "dexscreener": market is not None,
            "goplus": raw_sec is not None,
        },
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }
