# x402 Agent Toolkit — Paid Edge APIs & MCP Server for AI Agents

No accounts, no API keys, no monthly subscriptions. Pay per call with **USDC on Base (`eip155:8453`)** via **x402 v2**.

- **Base URL:** `https://x402-agent-toolkit.x402-edge-tools.workers.dev`
- **Remote MCP Endpoint:** `https://x402-agent-toolkit.x402-edge-tools.workers.dev/mcp` (`tools/list` is free; `tools/call` uses x402)
- **A2A Agent Card:** `https://x402-agent-toolkit.x402-edge-tools.workers.dev/.well-known/agent-card.json`
- **OpenAPI 3.1 Spec:** `https://x402-agent-toolkit.x402-edge-tools.workers.dev/openapi.json`
- **Live Free Dashboard:** `https://taiwan-market-pulse.x402-edge-tools.workers.dev`

## Available Tools & Pricing

| Tool / Endpoint | Price (USDC) | What it returns |
| :--- | :---: | :--- |
| `tw_stock_intel` (`GET/POST /api/tw-stock-intel`) | `$0.020` | Official TWSE daily OHLCV, P/E, dividend yield, P/B, monthly revenue YoY/MoM & material disclosures (single ticker or market screener) |
| `market_signals` (`GET/POST /api/market-signals`) | `$0.025` | Polymarket Gamma + live CLOB orderbook spread/imbalance/turnover signals, or Multi-DEX cross-pool arbitrage spread |
| `deep_extract` (`GET/POST /api/deep-extract`) | `$0.015` | All HTML tables parsed to JSON, hidden `__NEXT_DATA__` / JSON-LD / SPA JSON islands, heading tree & Markdown |
| `token_check` (`GET/POST /api/token-check`) | `$0.005` | DexScreener liquidity + GoPlus contract security 0–100 risk score |
| `site_intel` (`GET/POST /api/site-intel`) | `$0.003` | Security headers score, metadata, tech hints, `robots.txt` & `llms.txt` |
| `web_to_markdown` (`GET/POST /api/web-to-markdown`) | `$0.002` | Clean LLM-ready Markdown + deduplicated links |

## Quickstart (MCP Client)

```json
{
  "mcpServers": {
    "x402-agent-toolkit": {
      "url": "https://x402-agent-toolkit.x402-edge-tools.workers.dev/mcp"
    }
  }
}
```

## Quickstart (Python + x402 Buyer Wallet)

```python
import os
from x402 import x402ClientSync
from x402.http.clients import x402HttpxClient
from x402.mechanisms.evm.exact import register_exact_evm_client
from eth_account import Account
from x402_toolkit_client import X402ToolkitClient

client_cfg = x402ClientSync()
register_exact_evm_client(client_cfg, Account.from_key(os.environ["BUYER_PRIVATE_KEY"]))

with x402HttpxClient(client_cfg) as paid_http:
    api = X402ToolkitClient(http_client=paid_http)
    print(api.tw_stock_intel(code="2330"))
    print(api.market_signals(mode="polymarket", limit=5))
```
