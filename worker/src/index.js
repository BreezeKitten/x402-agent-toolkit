const DEFAULT_PAY_TO = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417";
const DEFAULT_NETWORK = "eip155:8453";
const DEFAULT_FACILITATOR = "https://facilitator.payai.network";
const USDC_ASSETS = { "eip155:8453": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "eip155:84532": "0x036CbD53842c5426634e7929541eC2318f3dCF7e" };
const MAX_REQUEST_BODY_BYTES = 32 * 1024;
const MAX_UPSTREAM_BYTES = 1024 * 1024;
const MAX_TWSE_BYTES = 3 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 9000;
const MAX_REDIRECTS = 3;
const USER_AGENT = "x402-agent-toolkit/3.3 (+https://x402.org)";
const FOUR02_INDEX_VERIFY_HASH = "7756cbcc25b1da3c3220ad9672d3b40d2cde777b278785e38c1e87823d7fe87d";
const EVM_ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
const SOL_ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const TW_CODE_RE = /^[0-9A-Za-z]{4,6}$/;
const BLOCKED_HOSTS = new Set(["localhost","localhost.localdomain","ip6-localhost","ip6-loopback","metadata.google.internal","metadata.goog","metadata","instance-data"]);
const BLOCKED_SUFFIXES = [".localhost",".local",".internal",".home.arpa",".localdomain"];
const GOPLUS_CHAIN_IDS = { base:"8453", ethereum:"1", arbitrum:"42161", optimism:"10", polygon:"137", bsc:"56", avalanche:"43114" };
const SECURITY_HEADER_WEIGHTS = { "strict-transport-security":25, "content-security-policy":25, "x-content-type-options":15, "x-frame-options":15, "referrer-policy":10, "permissions-policy":10 };
const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f172a"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#38bdf8" font-family="system-ui,sans-serif" font-weight="700" font-size="24">402</text></svg>';
const ROUTE_SPECS = {
  "/api/safe-fetch": {
    amount: "15000", priceLabel: "$0.015",
    serviceName: "Agent Immune System — Prompt Injection Firewall & Safe Fetch",
    description: "Security shield for wallet-enabled AI agents: fetches any public URL, strips hidden prompt injections (zero-width unicode, invisible CSS/HTML comments, system-override directives, data-exfiltration links), and returns sanitized Markdown + SHA-256 digest + GO/WARN/BLOCK verdict.",
    tags: ["security","prompt-injection","firewall","agents","safety","sanitization"],
    exampleInput: { url: "https://example.com" },
    inputSchema: { properties: { url: { type: "string", description: "Public http(s) URL to fetch and sanitize against prompt injections." }, max_chars: { type: "integer", default: 20000 } }, required: ["url"] },
    outputExample: { final_url: "https://example.com", verdict: "SAFE", threat_score: 0, stripped_threats: [], sha256: "abc...", clean_markdown: "# Example" }
  },
  "/api/ai-supply-chain": {
    amount: "30000", priceLabel: "$0.03",
    serviceName: "Taiwan AI Hardware Supply Chain Wire (Mapped to US Tickers)",
    description: "Real-time leading indicator for $NVDA/$TSM/$AVGO/$AMD/$SMCI: aggregates 24 curated Tier 1-3 Taiwan TWSE AI suppliers (Foundry/CoWoS, AI Server ODMs, Liquid Cooling, ABF Substrates, CCL/PCB, 800G Networking, ASICs) with live monthly revenue YoY/MoM, US ticker read-through & composite AI Hardware Demand Index.",
    tags: ["nvidia","tsmc","ai-supply-chain","taiwan","semiconductors","equities","quant"],
    exampleInput: { us_ticker: "NVDA" },
    inputSchema: { properties: { us_ticker: { type: "string", description: "Optional US ticker filter (NVDA, TSM, AVGO, AMD, SMCI, AAPL)." }, layer: { type: "string", description: "Optional supply-chain layer filter (foundry, odm, cooling, pcb, networking, asic, power)." } } },
    outputExample: { index_yoy_pct: 42.8, suppliers_count: 24, us_ticker_filter: "NVDA", suppliers: [{ code: "2330", name: "台積電", layer: "foundry", us_tickers: ["NVDA","TSM","AAPL","AMD"], yoy_pct: 59.7 }] }
  },
  "/api/x402-preflight": {
    amount: "5000", priceLabel: "$0.005",
    serviceName: "x402 Endpoint Safety & Spec Preflight Auditor",
    description: "Before your AI agent pays an unknown x402 URL, audit it: checks latency, HTTP 402 compliance, decodes PAYMENT-REQUIRED, verifies official USDC contract & valid payTo address, checks Bazaar schema, and returns a 0-100 trust score.",
    tags: ["x402","security","audit","preflight","payments","agents","verification"],
    exampleInput: { url: "https://x402-agent-toolkit.x402-edge-tools.workers.dev/api/site-intel?url=https://example.com" },
    inputSchema: { properties: { url: { type: "string", description: "Target x402 endpoint URL to preflight-audit." }, method: { type: "string", enum: ["GET","POST"], default: "GET" } }, required: ["url"] },
    outputExample: { target_url: "https://...", http_status: 402, valid_x402: true, safe_to_pay: true, trust_score: 95, price_usdc: 0.003, flags: [] }
  },
  "/api/repo-intel": {
    amount: "5000", priceLabel: "$0.005",
    serviceName: "GitHub Repository & Package Traction Intelligence",
    description: "Single-call structured GitHub intelligence for coding & research agents: stars, forks, open issues, latest release, language mix, maintenance health score, and npm/PyPI registry metadata.",
    tags: ["github","opensource","developer","code","npm","pypi","research"],
    exampleInput: { repo: "coinbase/x402" },
    inputSchema: { properties: { repo: { type: "string", description: "GitHub repository in owner/name format (e.g. coinbase/x402)." }, npm_package: { type: "string", description: "Optional npm package name." }, pypi_package: { type: "string", description: "Optional PyPI package name." } }, required: ["repo"] },
    outputExample: { repo: "coinbase/x402", stars: 5000, forks: 600, latest_release: "v2.0.0", health_score: 92 }
  },
  "/api/tw-stock-intel": {
    amount: "20000", priceLabel: "$0.02",
    serviceName: "Taiwan Stock Exchange (TWSE) Financial & Disclosure Intelligence",
    description: "Structured English-keyed Taiwan listed company intelligence from official TWSE OpenAPI: daily OHLCV, P/E, dividend yield, P/B, monthly revenue YoY/MoM growth, and material disclosures (or quantitative market screeners).",
    tags: ["taiwan","asia","equities","twse","finance","quant","tsmc"],
    exampleInput: { code: "2330" },
    inputSchema: { properties: { code: { type: "string", description: "Taiwan stock ticker code (e.g. 2330 for TSMC). Omit to run a screener." }, screener: { type: "string", enum: ["top_revenue_yoy","top_dividend","top_volume","latest_disclosures"], description: "Market-wide screener mode." }, limit: { type: "integer", default: 10 } } },
    outputExample: { mode: "ticker", code: "2330", name: "台積電", industry: "半導體業", quote: { date: "2026-12-03", close: 2315 }, valuation: { pe_ratio: 23.56, dividend_yield_pct: 0.95 }, monthly_revenue: { period: "2026-10", yoy_pct: 59.71 } }
  },
  "/api/market-signals": {
    amount: "25000", priceLabel: "$0.025",
    serviceName: "Prediction Market & Multi-DEX Cross-Source Signal Scanner",
    description: "Cross-source quantitative signals for trading agents: (1) Polymarket Gamma + live CLOB orderbook spread, depth imbalance, YES+NO mispricing & breakout turnover; (2) Multi-DEX cross-pool price spread & arbitrage feasibility.",
    tags: ["polymarket","prediction-market","arbitrage","defi","trading","signals","clob"],
    exampleInput: { mode: "polymarket", limit: 8 },
    inputSchema: { properties: { mode: { type: "string", enum: ["polymarket","dex_arb"], default: "polymarket" }, query: { type: "string", description: "Keyword filter for Polymarket markets." }, limit: { type: "integer", default: 8 }, address: { type: "string", description: "Token address for mode=dex_arb." }, chain: { type: "string", default: "base" } } },
    outputExample: { mode: "polymarket", analyzed_count: 8, signals: [{ question: "Will BTC reach ...", yes_price: 0.62, spread_bps: 120, orderbook_imbalance: 0.34, signal_tags: ["high_turnover_breakout"] }] }
  },
  "/api/deep-extract": {
    amount: "15000", priceLabel: "$0.015",
    serviceName: "Deep Structured Web, HTML Table & SPA State Extractor",
    description: "Heavy-duty extraction for AI agents: parses all HTML tables into typed JSON objects/rows, extracts hidden SPA hydration JSON (__NEXT_DATA__, JSON-LD, embedded data islands), heading outline, OpenGraph metadata, and clean Markdown.",
    tags: ["scraping","tables","json","nextjs","structured-data","extraction"],
    exampleInput: { url: "https://example.com" },
    inputSchema: { properties: { url: { type: "string", description: "Public http(s) URL to extract structured tables, SPA JSON & Markdown from." }, max_tables: { type: "integer", default: 10 }, include_markdown: { type: "boolean", default: true } }, required: ["url"] },
    outputExample: { final_url: "https://example.com", title: "Example", tables_count: 1, tables: [{ headers: ["Col1","Col2"], rows: [{ Col1: "A", Col2: "B" }] }], embedded_data: { json_ld: [], next_data_present: false } }
  },
  "/api/web-to-markdown": {
    amount: "2000", priceLabel: "$0.002",
    serviceName: "Web-to-Markdown Converter",
    description: "Convert any public web page into clean, LLM-ready Markdown + metadata & links.",
    tags: ["web","markdown","scraping","llm","reader"],
    exampleInput: { url: "https://example.com" },
    inputSchema: { properties: { url: { type: "string", description: "Public http(s) URL to convert to Markdown" }, max_chars: { type: "integer", default: 25000 }, include_links: { type: "boolean", default: true } }, required: ["url"] },
    outputExample: { url: "https://example.com", title: "Example Domain", word_count: 25, markdown: "# Example Domain", links: [] }
  },
  "/api/token-check": {
    amount: "5000", priceLabel: "$0.005",
    serviceName: "On-Chain Token Risk & Market Check",
    description: "Aggregate DexScreener liquidity/volume and GoPlus contract security into a 0-100 risk report.",
    tags: ["crypto","base","solana","defi","security","token"],
    exampleInput: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: "base" },
    inputSchema: { properties: { address: { type: "string", description: "Token contract address (0x... or Solana Base58)" }, chain: { type: "string", default: "base" } }, required: ["address"] },
    outputExample: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chain: "base", risk_score: 0, risk_level: "low", risk_flags: [] }
  },
  "/api/tw-institutional-flows": {
    amount: "20000", priceLabel: "$0.02",
    serviceName: "Taiwan TWSE Institutional Flows & Margin Positioning (Foreign / Trust / Dealer)",
    description: "Official TWSE daily institutional money-flow intelligence in clean English JSON: market-wide Foreign, Investment Trust & Dealer net buy/sell (TWD), per-stock institutional net shares (T86), margin financing & short-selling balances (MI_MARGN), top foreign net-bought/sold leaders, and 24-company AI hardware supply chain institutional positioning.",
    tags: ["taiwan","twse","institutional-flows","foreign-investors","margin","quant","ai-supply-chain"],
    exampleInput: { mode: "overview", limit: 10 },
    inputSchema: { properties: { mode: { type: "string", enum: ["overview","ai_chain","ticker"], default: "overview", description: "overview (market totals + top foreign buys/sells + AI chain summary), ai_chain (24 AI hardware stocks), or ticker (single stock)." }, symbol: { type: "string", description: "Optional Taiwan stock code (e.g. 2330). Forces single-stock mode when provided." }, limit: { type: "integer", default: 10, description: "Number of top net-bought / net-sold stocks to return (1-30)." } } },
    outputExample: { date: "2026-12-04", mode: "overview", market_summary_twd: { foreign_net: -41218359239, trust_net: 4992624084, dealer_net: -4921278086, total_net: -41147013241 }, top_foreign_net_buy: [{ code: "2317", name: "鴻海", foreign_net_shares: 12000000 }] }
  },
  "/api/mcp-security-scan": {
    amount: "10000", priceLabel: "$0.01",
    serviceName: "MCP Server Tool-Poisoning & Prompt-Injection Security Scanner",
    description: "Before your AI agent connects to an unknown remote Streamable HTTP MCP server, scan it: executes initialize + tools/list, inspects every tool description & JSON schema for hidden prompt injections, zero-width/bidi unicode stealth chars, credential/wallet exfiltration instructions, and dangerous shell/execution surfaces, returning a 0-100 risk score, verdict & SHA-256 manifest digest.",
    tags: ["mcp","security","tool-poisoning","prompt-injection","audit","agents","verification"],
    exampleInput: { url: "https://x402-agent-toolkit.x402-edge-tools.workers.dev/mcp" },
    inputSchema: { properties: { url: { type: "string", description: "Public Streamable HTTP MCP endpoint URL to audit (e.g. https://example.com/mcp)." } }, required: ["url"] },
    outputExample: { target_url: "https://example.com/mcp", server_name: "example-mcp", tools_count: 10, risk_score: 0, verdict: "SAFE", findings: [], manifest_sha256: "abc..." }
  },
  "/api/funding-arb": {
    amount: "5000", priceLabel: "$0.005",
    serviceName: "Cross-DEX Perpetual Funding Rate Arbitrage Scanner (Hyperliquid × dYdX v4)",
    description: "Real-time cross-venue perpetual funding-rate arbitrage scanner for quant & trading agents: aggregates 235+ Hyperliquid and dYdX v4 perpetual markets, normalizes hourly funding to annualized APR, computes exact long/short venue carry spreads, oracle basis bps, open interest & 24h volume.",
    tags: ["funding-rate","arbitrage","hyperliquid","dydx","perpetuals","defi","quant","trading"],
    exampleInput: { limit: 15, min_apr: 5 },
    inputSchema: { properties: { symbol: { type: "string", description: "Optional ticker filter (e.g. BTC, ETH, SOL)." }, min_apr: { type: "number", default: 0, description: "Minimum annualized cross-venue funding spread APR (%)." }, limit: { type: "integer", default: 15, description: "Max arbitrage opportunities to return (1-40)." } } },
    outputExample: { matched_markets: 65, opportunities: [{ symbol: "BTC", hyperliquid_apr_pct: 10.95, dydx_apr_pct: -2.83, net_spread_apr_pct: 13.78, short_venue: "hyperliquid", long_venue: "dydx_v4" }] }
  },
  "/api/prediction-arb": {
    amount: "10000", priceLabel: "$0.01",
    serviceName: "Cross-Exchange Prediction Market Arbitrage & Dislocation Scanner (Polymarket × Kalshi)",
    description: "Real-time prediction market arbitrage intelligence for trading agents: scans top active Polymarket and Kalshi markets for cross-exchange probability spreads, intra-market YES+NO sum mispricings, and high-liquidity near-resolution carry opportunities.",
    tags: ["polymarket","kalshi","prediction-market","arbitrage","trading","signals","quant"],
    exampleInput: { limit: 12 },
    inputSchema: { properties: { query: { type: "string", description: "Optional keyword filter (e.g. bitcoin, fed, rate, nvidia)." }, min_spread_bps: { type: "integer", default: 100, description: "Minimum cross-exchange spread in basis points." }, limit: { type: "integer", default: 12, description: "Max signals per category (1-30)." } } },
    outputExample: { polymarket_scanned: 100, kalshi_scanned: 100, cross_exchange_matches: [], intra_market_signals: [{ question: "...", yes_prob: 0.94, no_prob: 0.05, sum_deviation_bps: 100 }] }
  },
  "/api/site-intel": {
    amount: "3000", priceLabel: "$0.003",
    serviceName: "Website Security & AI-Readiness Inspector",
    description: "Audit HTTP security headers, metadata, OpenGraph, tech stack hints, robots.txt, and llms.txt.",
    tags: ["security","seo","web","recon","llms-txt"],
    exampleInput: { url: "https://example.com" },
    inputSchema: { properties: { url: { type: "string", description: "Public domain or URL to inspect" } }, required: ["url"] },
    outputExample: { final_url: "https://example.com", https: true, security_headers: { score: 75, missing: ["permissions-policy"] } }
  }
};
function getConfig(env) {
  const payTo = (env?.PAY_TO_ADDRESS || DEFAULT_PAY_TO).trim();
  if (payTo.length === 66 && payTo.startsWith("0x")) throw new Error("PAY_TO_ADDRESS looks like a private key.");
  if (!EVM_ADDR_RE.test(payTo) || payTo.toLowerCase() === "0x0000000000000000000000000000000000000000") throw new Error("Invalid PAY_TO_ADDRESS.");
  const network = (env?.X402_NETWORK || DEFAULT_NETWORK).trim();
  const asset = USDC_ASSETS[network];
  if (!asset) throw new Error("Unsupported X402_NETWORK");
  const facilitatorUrl = (env?.FACILITATOR_URL || DEFAULT_FACILITATOR).trim().replace(/\/+$/, "");
  if (!facilitatorUrl.startsWith("https://")) throw new Error("FACILITATOR_URL must use https://");
  return { payTo, network, asset, facilitatorUrl };
}
function toBase64Utf8(str) { const bytes = new TextEncoder().encode(str); let bin = ""; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]); return btoa(bin); }
function fromBase64Utf8(b64) { const bin = atob(b64.trim()); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); }
function escapeHtml(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function toNum(v, fb = null) { if (v === null || v === undefined || v === "") return fb; const n = Number(String(v).replace(/,/g, "").trim()); return Number.isFinite(n) ? n : fb; }
function rocDateToIso(roc) { const s = String(roc || "").trim().replace(/\//g, ""); if (/^\d{7}$/.test(s)) return (Number(s.slice(0,3))+1911)+"-"+s.slice(3,5)+"-"+s.slice(5,7); if (/^\d{5}$/.test(s)) return (Number(s.slice(0,3))+1911)+"-"+s.slice(3,5); return s || null; }
function withSecurityHeaders(resp, { isApi = false, isHtml = false } = {}) {
  const headers = new Headers(resp.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Expose-Headers", "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE");
  if (isApi) headers.set("Cache-Control", "no-store");
  if (isHtml) headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
}
function jsonResponse(data, status = 200, extraHeaders = {}, isApi = true) { const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders }); return withSecurityHeaders(new Response(JSON.stringify(data), { status, headers }), { isApi }); }
async function readStreamWithLimit(stream, maxBytes) {
  if (!stream) return new Uint8Array(0);
  const reader = stream.getReader(); const chunks = []; let total = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > maxBytes) { await reader.cancel(); const err = new Error("Payload exceeded size limit."); err.statusCode = 413; throw err; } chunks.push(value); } } finally { reader.releaseLock(); }
  const merged = new Uint8Array(total); let offset = 0; for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; } return merged;
}
async function fetchJsonSafe(url, { maxBytes = MAX_TWSE_BYTES, timeoutMs = FETCH_TIMEOUT_MS, cacheTtl = 0 } = {}) {
  const opts = { method: "GET", headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) };
  if (cacheTtl > 0) opts.cf = { cacheTtl, cacheEverything: true };
  const resp = await fetch(url, opts); if (!resp.ok) return null;
  const bytes = await readStreamWithLimit(resp.body, maxBytes);
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: false }).decode(bytes)); } catch { return null; }
}
function isPrivateOrReservedIPv4(host) { const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/); if (!m) return false; const [a,b,c,d] = m.slice(1).map(Number); if ([a,b,c,d].some(n => n > 255)) return true; if (a === 0 || a === 10 || a === 127) return true; if (a === 169 && b === 254) return true; if (a === 172 && b >= 16 && b <= 31) return true; if (a === 192 && b === 168) return true; if (a === 100 && b >= 64 && b <= 127) return true; if (a >= 224) return true; return false; }
function isBlockedIPv6(host) { if (!host.includes(":")) return false; const h = host.replace(/^\[|\]$/g, "").toLowerCase(); if (h === "::1" || h === "::" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return true; if (h.startsWith("::ffff:")) { const v4 = h.slice(7); return isPrivateOrReservedIPv4(v4) || v4.includes(":"); } return false; }
function validatePublicUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim(); if (!trimmed || trimmed.length > 2048) { const e = new Error("URL is empty or exceeds 2048 chars."); e.statusCode = 400; throw e; }
  let u; try { u = new URL(trimmed); } catch { const e = new Error("Invalid URL format."); e.statusCode = 400; throw e; }
  if (u.protocol !== "http:" && u.protocol !== "https:") { const e = new Error("Only http:// and https:// URLs are allowed."); e.statusCode = 400; throw e; }
  if (u.username || u.password) { const e = new Error("Embedded credentials are not allowed."); e.statusCode = 400; throw e; }
  const host = u.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host || BLOCKED_HOSTS.has(host) || BLOCKED_SUFFIXES.some(s => host.endsWith(s))) { const e = new Error("Host is blocked."); e.statusCode = 400; throw e; }
  if (/^\d+$/.test(host) || host.startsWith("0x") || /^0\d+\./.test(host)) { const e = new Error("Obfuscated IP hostnames are not allowed."); e.statusCode = 400; throw e; }
  if (isPrivateOrReservedIPv4(host) || isBlockedIPv6(host)) { const e = new Error("Non-public IP addresses are blocked."); e.statusCode = 400; throw e; }
  if (u.port && !["80","443","8080","8443"].includes(u.port)) { const e = new Error("Port is not allowed."); e.statusCode = 400; throw e; }
  return u.toString();
}
async function safeFetch(rawUrl, { maxBytes = MAX_UPSTREAM_BYTES, timeoutMs = FETCH_TIMEOUT_MS, accept = "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" } = {}) {
  let currentUrl = validatePublicUrl(rawUrl); const redirectChain = [];
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const resp = await fetch(currentUrl, { method: "GET", redirect: "manual", headers: { "User-Agent": USER_AGENT, Accept: accept }, signal: AbortSignal.timeout(timeoutMs) });
    if ([301,302,303,307,308].includes(resp.status)) { const loc = resp.headers.get("location"); if (!loc || hop >= MAX_REDIRECTS) { const e = new Error("Invalid or excessive redirects."); e.statusCode = 400; throw e; } currentUrl = validatePublicUrl(new URL(loc, currentUrl).toString()); redirectChain.push(currentUrl); continue; }
    const cl = resp.headers.get("content-length"); if (cl && /^\d+$/.test(cl) && Number(cl) > maxBytes) { const e = new Error("Response exceeds size limit."); e.statusCode = 413; throw e; }
    const bytes = await readStreamWithLimit(resp.body, maxBytes); const headers = {}; for (const [k, v] of resp.headers.entries()) headers[k.toLowerCase()] = v;
    return { requestedUrl: rawUrl, finalUrl: currentUrl, status: resp.status, headers, bytes, redirectChain };
  }
  const e = new Error("Too many redirects."); e.statusCode = 400; throw e;
}
function decodeHtmlEntities(str) { return str.replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCharCode(parseInt(h,16))); }
function stripTagsText(s) { return decodeHtmlEntities(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(); }
function htmlToCleanMarkdown(html, finalUrl, includeLinks) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); const title = titleMatch ? stripTagsText(titleMatch[1]) : "";
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]).trim() : "";
  const links = [];
  if (includeLinks) { const seen = new Set(); const linkRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi; let m; while ((m = linkRe.exec(html)) !== null && links.length < 30) { const href = m[1].trim(); if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) continue; let abs; try { abs = new URL(href, finalUrl).toString(); } catch { continue; } if ((!abs.startsWith("http://") && !abs.startsWith("https://")) || seen.has(abs)) continue; seen.add(abs); links.push({ text: stripTagsText(m[2]).slice(0,120), href: abs }); } }
  let body = html; const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i); const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i); const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (articleMatch) body = articleMatch[1]; else if (mainMatch) body = mainMatch[1]; else if (bodyMatch) body = bodyMatch[1];
  body = body.replace(/<(script|style|noscript|iframe|svg|canvas|template|nav|footer|aside|form|button|select|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  let md = body.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n\n").replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n\n").replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n\n").replace(/<h[4-6]\b[^>]*>([\s\S]*?)<\/h[4-6]>/gi, "\n#### $1\n\n").replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|section|blockquote|tr|pre)>/gi, "\n\n").replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**").replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*").replace(/<[^>]+>/g, "");
  md = decodeHtmlEntities(md).replace(/\r\n?/g,"\n").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  return { title, description, markdown: md, links };
}
async function handleTwStockIntel(params) {
  const rawCode = String(params.code || "").trim().toUpperCase();
  const screener = String(params.screener || (rawCode ? "" : "top_revenue_yoy")).trim().toLowerCase();
  const limit = Math.max(1, Math.min(30, Number(params.limit || 10)));
  if (rawCode && !TW_CODE_RE.test(rawCode)) { const e = new Error("Invalid Taiwan stock code (e.g. 2330)."); e.statusCode = 400; throw e; }
  if (!new Set(["","top_revenue_yoy","top_dividend","top_volume","latest_disclosures"]).has(screener)) { const e = new Error("Invalid screener."); e.statusCode = 400; throw e; }
  const [dayList, valList, revList, newsList] = await Promise.all([
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap05_L", { cacheTtl: 600 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap04_L", { cacheTtl: 180 })
  ]);
  const formatNews = (n) => ({ code: String(n["公司代號"]||"").trim(), name: String(n["公司名稱"]||"").trim(), announced_date: rocDateToIso(n["發言日期"]), announced_time: String(n["發言時間"]||"").trim(), subject: String(n["主旨 "]||n["主旨"]||"").replace(/\r?\n/g," ").trim(), clause: String(n["符合條款"]||"").trim(), summary: String(n["說明"]||"").replace(/\r?\n/g," ").trim().slice(0,600) });
  if (rawCode) {
    const day = Array.isArray(dayList) ? dayList.find(x => String(x.Code||"").trim() === rawCode) : null;
    const val = Array.isArray(valList) ? valList.find(x => String(x.Code||"").trim() === rawCode) : null;
    const rev = Array.isArray(revList) ? revList.find(x => String(x["公司代號"]||"").trim() === rawCode) : null;
    const disclosures = Array.isArray(newsList) ? newsList.filter(x => String(x["公司代號"]||"").trim() === rawCode).slice(0,5).map(formatNews) : [];
    if (!day && !val && !rev && !disclosures.length) { const e = new Error("TWSE ticker not found: " + rawCode); e.statusCode = 404; throw e; }
    return { mode: "ticker", exchange: "TWSE", currency: "TWD", code: rawCode, name: (day?.Name || val?.Name || rev?.["公司名稱"] || "").trim(), industry: rev ? String(rev["產業別"]||"").trim() : null, quote: day ? { date: rocDateToIso(day.Date), open: toNum(day.OpeningPrice), high: toNum(day.HighestPrice), low: toNum(day.LowestPrice), close: toNum(day.ClosingPrice), change: toNum(day.Change), volume_shares: toNum(day.TradeVolume), turnover_ntd: toNum(day.TradeValue), transactions: toNum(day.Transaction) } : null, valuation: val ? { date: rocDateToIso(val.Date), pe_ratio: toNum(val.PEratio), dividend_yield_pct: toNum(val.DividendYield), pb_ratio: toNum(val.PBratio) } : null, monthly_revenue: rev ? { period: rocDateToIso(rev["資料年月"]), revenue_ntd_k: toNum(rev["營業收入-當月營收"]), prev_month_ntd_k: toNum(rev["營業收入-上月營收"]), prev_year_month_ntd_k: toNum(rev["營業收入-去年當月營收"]), mom_pct: toNum(rev["營業收入-上月比較增減(%)"]), yoy_pct: toNum(rev["營業收入-去年同月增減(%)"]), ytd_revenue_ntd_k: toNum(rev["累計營業收入-當月累計營收"]), ytd_yoy_pct: toNum(rev["累計營業收入-前期比較增減(%)"]), note: String(rev["備註"]||"").trim() || null } : null, recent_disclosures: disclosures, fetched_at: new Date().toISOString() };
  }
  const dayByCode = new Map((Array.isArray(dayList) ? dayList : []).map(d => [String(d.Code||"").trim(), d]));
  const valByCode = new Map((Array.isArray(valList) ? valList : []).map(v => [String(v.Code||"").trim(), v]));
  let items = [];
  if (screener === "latest_disclosures") items = (Array.isArray(newsList) ? newsList : []).slice(0, limit).map(formatNews);
  else if (screener === "top_revenue_yoy") items = (Array.isArray(revList) ? revList : []).map(r => { const code = String(r["公司代號"]||"").trim(); const day = dayByCode.get(code); const val = valByCode.get(code); return { code, name: String(r["公司名稱"]||"").trim(), industry: String(r["產業別"]||"").trim(), period: rocDateToIso(r["資料年月"]), revenue_ntd_k: toNum(r["營業收入-當月營收"], 0), yoy_pct: toNum(r["營業收入-去年同月增減(%)"]), mom_pct: toNum(r["營業收入-上月比較增減(%)"]), close: day ? toNum(day.ClosingPrice) : null, pe_ratio: val ? toNum(val.PEratio) : null }; }).filter(x => x.yoy_pct !== null && x.revenue_ntd_k >= 100000).sort((a,b) => b.yoy_pct - a.yoy_pct).slice(0, limit);
  else if (screener === "top_dividend") items = (Array.isArray(valList) ? valList : []).map(v => { const code = String(v.Code||"").trim(); const day = dayByCode.get(code); return { code, name: String(v.Name||"").trim(), dividend_yield_pct: toNum(v.DividendYield), pe_ratio: toNum(v.PEratio), pb_ratio: toNum(v.PBratio), close: day ? toNum(day.ClosingPrice) : null, volume_shares: day ? toNum(day.TradeVolume) : null }; }).filter(x => x.dividend_yield_pct !== null && x.dividend_yield_pct > 0 && x.dividend_yield_pct < 35).sort((a,b) => b.dividend_yield_pct - a.dividend_yield_pct).slice(0, limit);
  else if (screener === "top_volume") items = (Array.isArray(dayList) ? dayList : []).map(d => { const code = String(d.Code||"").trim(); const val = valByCode.get(code); return { code, name: String(d.Name||"").trim(), date: rocDateToIso(d.Date), close: toNum(d.ClosingPrice), change: toNum(d.Change), volume_shares: toNum(d.TradeVolume, 0), turnover_ntd: toNum(d.TradeValue, 0), pe_ratio: val ? toNum(val.PEratio) : null }; }).sort((a,b) => b.turnover_ntd - a.turnover_ntd).slice(0, limit);
  return { mode: "screener", exchange: "TWSE", currency: "TWD", screener, count: items.length, items, fetched_at: new Date().toISOString() };
}
function parseJsonArrayField(val) { if (Array.isArray(val)) return val; if (typeof val === "string") { try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; } catch { return []; } } return []; }
async function handleMarketSignals(params) {
  const mode = String(params.mode || "polymarket").trim().toLowerCase();
  if (mode !== "polymarket" && mode !== "dex_arb") { const e = new Error("Unsupported mode."); e.statusCode = 400; throw e; }
  if (mode === "dex_arb") {
    const chain = String(params.chain || "base").trim().toLowerCase();
    if (chain !== "solana" && !GOPLUS_CHAIN_IDS[chain]) { const e = new Error("Unsupported chain."); e.statusCode = 400; throw e; }
    let address = String(params.address || "").trim();
    if (chain === "solana") { if (!SOL_ADDR_RE.test(address)) { const e = new Error("Invalid Solana address."); e.statusCode = 400; throw e; } }
    else { if (!EVM_ADDR_RE.test(address)) { const e = new Error("Invalid EVM address."); e.statusCode = 400; throw e; } address = address.toLowerCase(); }
    const dexData = await fetchJsonSafe("https://api.dexscreener.com/latest/dex/tokens/" + address, { maxBytes: MAX_UPSTREAM_BYTES });
    const chainPairs = (Array.isArray(dexData?.pairs) ? dexData.pairs : []).filter(p => String(p.chainId||"").toLowerCase() === chain && toNum(p.priceUsd, 0) > 0 && toNum(p.liquidity?.usd, 0) >= 1000).sort((a,b) => toNum(a.priceUsd,0) - toNum(b.priceUsd,0));
    if (chainPairs.length < 2) return { mode: "dex_arb", address, chain, pools_analyzed: chainPairs.length, arbitrage_feasible: false, note: "Need >= 2 liquid pools on same chain.", pools: chainPairs.map(p => ({ dex: p.dexId, pair: p.pairAddress, price_usd: toNum(p.priceUsd), liquidity_usd: toNum(p.liquidity?.usd) })), checked_at: new Date().toISOString() };
    const cheapest = chainPairs[0], richest = chainPairs[chainPairs.length - 1];
    const lowP = toNum(cheapest.priceUsd, 0), highP = toNum(richest.priceUsd, 0);
    const spreadBps = lowP > 0 ? Math.round(((highP - lowP) / lowP) * 10000) : 0;
    const minLiq = Math.min(toNum(cheapest.liquidity?.usd, 0), toNum(richest.liquidity?.usd, 0));
    const estFeeBps = 60, netEdgeBps = spreadBps - estFeeBps;
    return { mode: "dex_arb", address, chain, symbol: cheapest.baseToken?.symbol || null, pools_analyzed: chainPairs.length, gross_spread_bps: spreadBps, estimated_swap_fee_bps: estFeeBps, net_edge_bps: netEdgeBps, arbitrage_feasible: netEdgeBps > 15 && minLiq >= 5000, bottleneck_liquidity_usd: minLiq, buy_pool: { dex: cheapest.dexId, pair: cheapest.pairAddress, price_usd: lowP, liquidity_usd: toNum(cheapest.liquidity?.usd) }, sell_pool: { dex: richest.dexId, pair: richest.pairAddress, price_usd: highP, liquidity_usd: toNum(richest.liquidity?.usd) }, all_pools: chainPairs.slice(0,10).map(p => ({ dex: p.dexId, pair: p.pairAddress, price_usd: toNum(p.priceUsd), liquidity_usd: toNum(p.liquidity?.usd), volume_24h: toNum(p.volume?.h24) })), checked_at: new Date().toISOString() };
  }
  const query = String(params.query || "").trim().toLowerCase().slice(0, 100);
  const limit = Math.max(1, Math.min(12, Number(params.limit || 8)));
  const markets = await fetchJsonSafe("https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=60&order=volume24hr&ascending=false", { maxBytes: 2 * 1024 * 1024, cacheTtl: 30 });
  if (!Array.isArray(markets)) { const e = new Error("Failed to fetch Polymarket markets."); e.statusCode = 502; throw e; }
  let filtered = markets.filter(m => m.enableOrderBook !== false && toNum(m.volume24hr, 0) > 0);
  if (query) filtered = filtered.filter(m => ((m.question||"") + " " + (m.slug||"") + " " + (m.category||"")).toLowerCase().includes(query));
  const topMarkets = filtered.slice(0, limit);
  const analyzed = await Promise.all(topMarkets.map(async (m) => {
    const prices = parseJsonArrayField(m.outcomePrices).map(x => toNum(x, null));
    const tokenIds = parseJsonArrayField(m.clobTokenIds);
    const yesPrice = prices[0] ?? null, noPrice = prices[1] ?? null;
    const probSum = yesPrice !== null && noPrice !== null ? Number((yesPrice + noPrice).toFixed(4)) : null;
    const sumDeviationBps = probSum !== null ? Math.round(Math.abs(probSum - 1) * 10000) : null;
    const vol24h = toNum(m.volume24hr, 0), liq = toNum(m.liquidityNum ?? m.liquidity, 0);
    const turnoverRatio = liq > 0 ? Number((vol24h / liq).toFixed(3)) : null;
    let clob = null;
    if (tokenIds[0]) {
      const book = await fetchJsonSafe("https://clob.polymarket.com/book?token_id=" + encodeURIComponent(tokenIds[0]), { maxBytes: 512 * 1024, timeoutMs: 4500 });
      if (book && Array.isArray(book.bids) && Array.isArray(book.asks)) {
        const bids = book.bids.map(b => ({ p: toNum(b.price, 0), s: toNum(b.size, 0) })).filter(b => b.p > 0).sort((a,b) => b.p - a.p);
        const asks = book.asks.map(a => ({ p: toNum(a.price, 0), s: toNum(a.size, 0) })).filter(a => a.p > 0).sort((a,b) => a.p - b.p);
        const bestBid = bids[0]?.p ?? null, bestAsk = asks[0]?.p ?? null;
        const mid = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null;
        const spreadBps = mid && mid > 0 ? Math.round(((bestAsk - bestBid) / mid) * 10000) : null;
        const bidDepthUsd = Number(bids.slice(0,5).reduce((acc,b) => acc + b.p * b.s, 0).toFixed(2));
        const askDepthUsd = Number(asks.slice(0,5).reduce((acc,a) => acc + a.p * a.s, 0).toFixed(2));
        const denom = bidDepthUsd + askDepthUsd;
        const imbalance = denom > 0 ? Number(((bidDepthUsd - askDepthUsd) / denom).toFixed(3)) : 0;
        clob = { best_bid: bestBid, best_ask: bestAsk, spread_bps: spreadBps, top5_bid_depth_usd: bidDepthUsd, top5_ask_depth_usd: askDepthUsd, orderbook_imbalance: imbalance };
      }
    }
    const signalTags = []; let signalStrength = 0;
    if (sumDeviationBps !== null && sumDeviationBps >= 50) { signalTags.push("yes_no_sum_mispricing"); signalStrength += 35; }
    if (turnoverRatio !== null && turnoverRatio >= 1.5) { signalTags.push("high_turnover_breakout"); signalStrength += 25; }
    if (clob?.spread_bps !== null && clob?.spread_bps >= 200) { signalTags.push("wide_market_making_spread"); signalStrength += 20; }
    if (clob && Math.abs(clob.orderbook_imbalance) >= 0.45) { signalTags.push(clob.orderbook_imbalance > 0 ? "strong_bid_imbalance" : "strong_ask_imbalance"); signalStrength += 20; }
    return { id: m.id, slug: m.slug, question: m.question, end_date: m.endDate || null, yes_price: yesPrice, no_price: noPrice, yes_no_sum: probSum, sum_deviation_bps: sumDeviationBps, volume_24h_usd: Math.round(vol24h), liquidity_usd: Math.round(liq), turnover_ratio: turnoverRatio, clob_yes_book: clob, signal_strength: Math.min(100, signalStrength), signal_tags: signalTags };
  }));
  analyzed.sort((a,b) => b.signal_strength - a.signal_strength || b.volume_24h_usd - a.volume_24h_usd);
  return { mode: "polymarket", query: query || null, analyzed_count: analyzed.length, signals: analyzed, checked_at: new Date().toISOString() };
}
function parseHtmlTables(html, maxTables) {
  const tables = []; const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi; let tm;
  while ((tm = tableRe.exec(html)) !== null && tables.length < maxTables) {
    const tHtml = tm[1]; const capMatch = tHtml.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i); const caption = capMatch ? stripTagsText(capMatch[1]) : "";
    const rawRows = []; const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi; let rm;
    while ((rm = trRe.exec(tHtml)) !== null && rawRows.length < 200) {
      const cells = []; let isHeaderRow = true; const cellRe = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi; let cm;
      while ((cm = cellRe.exec(rm[1])) !== null) { if (cm[1].toLowerCase() === "td") isHeaderRow = false; cells.push(stripTagsText(cm[2])); }
      if (cells.length) rawRows.push({ isHeaderRow, cells });
    }
    if (!rawRows.length) continue;
    let headers = [], bodyStart = 0;
    if (rawRows[0].isHeaderRow || rawRows.length > 1) { headers = rawRows[0].cells.map((h, idx) => h || ("col_" + (idx + 1))); bodyStart = 1; }
    const records = [], matrix = [];
    for (let i = bodyStart; i < rawRows.length; i++) { const rc = rawRows[i].cells; matrix.push(rc); if (headers.length) { const obj = {}; for (let c = 0; c < headers.length; c++) obj[headers[c]] = rc[c] !== undefined ? rc[c] : ""; records.push(obj); } }
    tables.push({ caption, headers, row_count: matrix.length, col_count: headers.length || (matrix[0]?.length ?? 0), rows: records.length ? records.slice(0,100) : matrix.slice(0,100) });
  }
  return tables;
}
function extractEmbeddedData(html) {
  const jsonLd = []; const ldRe = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi; let m;
  while ((m = ldRe.exec(html)) !== null && jsonLd.length < 10) { try { jsonLd.push(JSON.parse(m[1].trim())); } catch {} }
  let nextData = null; const nextMatch = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextMatch) { try { const p = JSON.parse(nextMatch[1].trim()); nextData = { page: p.page || null, buildId: p.buildId || null, pageProps: p.props?.pageProps ? JSON.parse(JSON.stringify(p.props.pageProps).slice(0, 40000)) : null }; } catch { nextData = { present: true, truncated: true }; } }
  const jsonIslands = []; const islandRe = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = islandRe.exec(html)) !== null && jsonIslands.length < 5) { if (m[0].includes("__NEXT_DATA__")) continue; const raw = m[1].trim(); if (!raw || raw.length > 50000) continue; try { jsonIslands.push(JSON.parse(raw)); } catch {} }
  return { json_ld: jsonLd, next_data_present: Boolean(nextMatch), next_data: nextData, json_islands_count: jsonIslands.length, json_islands: jsonIslands };
}
function extractHeadings(html) { const hs = []; const re = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi; let m; while ((m = re.exec(html)) !== null && hs.length < 50) { const t = stripTagsText(m[2]); if (t) hs.push({ level: m[1].toLowerCase(), text: t.slice(0,200) }); } return hs; }
async function handleDeepExtract(params) {
  const url = params.url; const maxTables = Math.max(1, Math.min(25, Number(params.max_tables || 10))); const includeMarkdown = params.include_markdown !== false && params.include_markdown !== "false";
  const fetched = await safeFetch(url);
  const ct = (fetched.headers["content-type"] || "text/html").split(";")[0].trim().toLowerCase();
  if (ct && !["text/html","application/xhtml+xml","application/xml","text/xml"].some(t => ct.startsWith(t))) { const e = new Error("Unsupported content-type for deep extraction."); e.statusCode = 400; throw e; }
  const html = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes);
  const tables = parseHtmlTables(html, maxTables); const embedded = extractEmbeddedData(html); const headings = extractHeadings(html);
  const { title, description, markdown, links } = htmlToCleanMarkdown(html, fetched.finalUrl, true);
  const openGraph = {}; const ogRe = /<meta[^>]+property=["'](og:[^"']+)["'][^>]+content=["']([^"']*)["']/gi; let ogm; while ((ogm = ogRe.exec(html)) !== null) openGraph[ogm[1].toLowerCase()] = decodeHtmlEntities(ogm[2]).trim().slice(0,300);
  return { url, final_url: fetched.finalUrl, status_code: fetched.status, title, description, open_graph: openGraph, headings, tables_count: tables.length, tables, embedded_data: embedded, links, markdown: includeMarkdown ? markdown.slice(0,25000) : null, extracted_at: new Date().toISOString() };
}
async function handleWebToMarkdown(params) {
  const url = params.url; const maxChars = Math.max(500, Math.min(100000, Number(params.max_chars || 25000))); const includeLinks = params.include_links !== false && params.include_links !== "false";
  const fetched = await safeFetch(url); const ct = (fetched.headers["content-type"] || "text/html").split(";")[0].trim().toLowerCase();
  if (ct && !["text/html","application/xhtml+xml","text/plain","text/markdown","application/json","application/xml","text/xml"].some(t => ct.startsWith(t))) { const e = new Error("Unsupported content-type."); e.statusCode = 400; throw e; }
  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes); let title = "", description = "", cleaned = "", links = [];
  if (["text/plain","text/markdown","application/json"].includes(ct)) cleaned = rawText.replace(/\r\n?/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  else ({ title, description, markdown: cleaned, links } = htmlToCleanMarkdown(rawText, fetched.finalUrl, includeLinks));
  const truncated = cleaned.length > maxChars, markdown = cleaned.slice(0, maxChars), words = markdown ? markdown.split(/\s+/).length : 0;
  return { url, final_url: fetched.finalUrl, status_code: fetched.status, content_type: ct, title, description, word_count: words, estimated_tokens: markdown ? Math.max(1, Math.floor(markdown.length / 4)) : 0, truncated, markdown, links, fetched_at: new Date().toISOString() };
}
async function handleTokenCheck(params) {
  const chain = String(params.chain || "base").trim().toLowerCase(); if (chain !== "solana" && !GOPLUS_CHAIN_IDS[chain]) { const e = new Error("Unsupported chain."); e.statusCode = 400; throw e; }
  let address = String(params.address || "").trim();
  if (chain === "solana") { if (!SOL_ADDR_RE.test(address)) { const e = new Error("Invalid Solana address."); e.statusCode = 400; throw e; } }
  else { if (!EVM_ADDR_RE.test(address)) { const e = new Error("Invalid EVM address."); e.statusCode = 400; throw e; } address = address.toLowerCase(); }
  const [dexData, gpPayload] = await Promise.all([fetchJsonSafe("https://api.dexscreener.com/latest/dex/tokens/" + address, { maxBytes: MAX_UPSTREAM_BYTES }), fetchJsonSafe(chain === "solana" ? "https://api.gopluslabs.io/api/v1/solana/token_security?contract_addresses=" + address : "https://api.gopluslabs.io/api/v1/token_security/" + GOPLUS_CHAIN_IDS[chain] + "?contract_addresses=" + address, { maxBytes: MAX_UPSTREAM_BYTES })]);
  let market = null; if (dexData && Array.isArray(dexData.pairs)) { const matching = dexData.pairs.filter(p => String(p?.chainId||"").toLowerCase() === chain); const list = matching.length ? matching : dexData.pairs; if (list.length) { list.sort((a,b) => toNum(b?.liquidity?.usd,0) - toNum(a?.liquidity?.usd,0)); const top = list[0]; market = { chain_id: top.chainId, dex_id: top.dexId, pair_address: top.pairAddress, symbol: top.baseToken?.symbol || null, name: top.baseToken?.name || null, price_usd: toNum(top.priceUsd,0), price_change_24h_pct: toNum(top.priceChange?.h24,0), liquidity_usd: toNum(top.liquidity?.usd,0), volume_24h_usd: toNum(top.volume?.h24,0), fdv_usd: toNum(top.fdv,0), market_cap_usd: toNum(top.marketCap,0), buys_24h: toNum(top.txns?.h24?.buys,0), sells_24h: toNum(top.txns?.h24?.sells,0), pairs_count: list.length }; } }
  let rawSec = null; if (gpPayload?.result && typeof gpPayload.result === "object") rawSec = gpPayload.result[address] || gpPayload.result[address.toLowerCase()] || Object.values(gpPayload.result)[0] || null;
  let score = 0; const flags = []; if (!market) { score += 20; flags.push("no_active_dex_liquidity_found"); } else { if (market.liquidity_usd < 5000) { score += 30; flags.push("very_low_liquidity_under_5k_usd"); } else if (market.liquidity_usd < 50000) { score += 12; flags.push("low_liquidity_under_50k_usd"); } if (market.volume_24h_usd < 1000) { score += 10; flags.push("very_low_24h_volume"); } }
  let security = null; if (rawSec) { if (String(rawSec.is_honeypot)==="1"){score+=60;flags.push("honeypot_detected");} if (String(rawSec.is_open_source)==="0"){score+=20;flags.push("contract_not_open_source");} if (String(rawSec.is_mintable)==="1"){score+=15;flags.push("token_is_mintable");} if (String(rawSec.is_proxy)==="1"){score+=10;flags.push("upgradeable_proxy_contract");} if (String(rawSec.hidden_owner)==="1"){score+=25;flags.push("hidden_owner_detected");} if (String(rawSec.can_take_back_ownership)==="1"){score+=20;flags.push("can_reclaim_ownership");} if (String(rawSec.cannot_sell_all)==="1"){score+=25;flags.push("cannot_sell_all_tokens");} const bt=toNum(rawSec.buy_tax,0), st=toNum(rawSec.sell_tax,0); if(bt>0.1||st>0.1){score+=25;flags.push("high_buy_or_sell_tax");} else if(bt>0.03||st>0.03){score+=8;flags.push("moderate_buy_or_sell_tax");} security={is_open_source:"is_open_source" in rawSec?String(rawSec.is_open_source)==="1":null,is_honeypot:"is_honeypot" in rawSec?String(rawSec.is_honeypot)==="1":null,is_mintable:"is_mintable" in rawSec?String(rawSec.is_mintable)==="1":null,is_proxy:"is_proxy" in rawSec?String(rawSec.is_proxy)==="1":null,hidden_owner:"hidden_owner" in rawSec?String(rawSec.hidden_owner)==="1":null,buy_tax_pct:"buy_tax" in rawSec?Number((bt*100).toFixed(2)):null,sell_tax_pct:"sell_tax" in rawSec?Number((st*100).toFixed(2)):null,holder_count:/^\d+$/.test(String(rawSec.holder_count||""))?Number(rawSec.holder_count):null}; }
  score = Math.max(0, Math.min(100, score)); const riskLevel = score >= 70 ? "critical" : score >= 45 ? "high" : score >= 20 ? "medium" : "low";
  return { address, chain, risk_score: score, risk_level: riskLevel, risk_flags: flags, market, security, sources: { dexscreener: market !== null, goplus: rawSec !== null }, checked_at: new Date().toISOString() };
}
async function probeTextFile(origin, path) { try { const res = await safeFetch(origin + path, { maxBytes: 128*1024, timeoutMs: 4000, accept: "text/plain,text/markdown,*/*;q=0.5" }); const present = res.status === 200 && res.bytes.byteLength > 0; return { present, status_code: res.status, size_bytes: present ? res.bytes.byteLength : 0, preview: present ? new TextDecoder("utf-8",{fatal:false}).decode(res.bytes.slice(0,800)).trim() : "" }; } catch { return { present: false, status_code: null, size_bytes: 0, preview: "" }; } }
async function handleSiteIntel(params) {
  let target = String(params.url || "").trim(); if (!target) { const e = new Error("URL or domain cannot be empty."); e.statusCode = 400; throw e; } if (!target.includes("://")) target = "https://" + target;
  const fetched = await safeFetch(target); const parsed = new URL(fetched.finalUrl); const origin = parsed.protocol + "//" + parsed.host;
  const [robotsTxt, llmsTxt] = await Promise.all([probeTextFile(origin, "/robots.txt"), probeTextFile(origin, "/llms.txt")]);
  let secScore = 0; const missing = []; const details = {}; for (const [hdr, w] of Object.entries(SECURITY_HEADER_WEIGHTS)) { const val = fetched.headers[hdr] || null; details[hdr] = { present: Boolean(val), value: val ? val.slice(0,200) : null }; if (val) secScore += w; else missing.push(hdr); }
  const html = new TextDecoder("utf-8",{fatal:false}).decode(fetched.bytes); const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); const title = tm ? stripTagsText(tm[1]) : "";
  const dm = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i); const description = dm ? decodeHtmlEntities(dm[1]).trim() : "";
  const openGraph = {}; const ogRe = /<meta[^>]+property=["'](og:[^"']+)["'][^>]+content=["']([^"']*)["']/gi; let ogm; while ((ogm = ogRe.exec(html)) !== null) openGraph[ogm[1].toLowerCase()] = decodeHtmlEntities(ogm[2]).trim().slice(0,300);
  const techHints = []; if (fetched.headers.server) techHints.push("server:" + fetched.headers.server.slice(0,60)); if (fetched.headers["x-powered-by"]) techHints.push("x-powered-by:" + fetched.headers["x-powered-by"].slice(0,60)); if (fetched.headers["cf-ray"] || (fetched.headers.server||"").toLowerCase().includes("cloudflare")) techHints.push("cdn:cloudflare"); if (fetched.headers["x-vercel-id"]) techHints.push("hosting:vercel"); const hs = html.slice(0,150000).toLowerCase(); if (hs.includes("__next_data__")||hs.includes("/_next/static/")) techHints.push("framework:nextjs"); if (hs.includes("/wp-content/")) techHints.push("cms:wordpress"); if (hs.includes("cdn.shopify.com")) techHints.push("platform:shopify");
  return { requested_url: target, final_url: fetched.finalUrl, https: parsed.protocol === "https:", status_code: fetched.status, redirect_chain: fetched.redirectChain, security_headers: { score: secScore, missing, details }, metadata: { title, description, open_graph: openGraph }, tech_hints: [...new Set(techHints)], ai_readiness: { robots_txt: robotsTxt, llms_txt: llmsTxt }, inspected_at: new Date().toISOString() };
}
function buildPaymentRequirements(cfg, spec) { return { scheme: "exact", network: cfg.network, asset: cfg.asset, amount: spec.amount, payTo: cfg.payTo, maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } }; }
function buildBazaarExtension(method, spec) { const isBody = method === "POST"; const inputInfo = isBody ? { type: "http", method: "POST", bodyType: "json", body: spec.exampleInput } : { type: "http", method: "GET", queryParams: spec.exampleInput }; const inputProps = isBody ? { type: { type: "string", const: "http" }, method: { type: "string", enum: ["POST"] }, bodyType: { type: "string", enum: ["json"] }, body: { type: "object", ...spec.inputSchema } } : { type: { type: "string", const: "http" }, method: { type: "string", enum: ["GET"] }, queryParams: { type: "object", ...spec.inputSchema } }; return { bazaar: { info: { input: inputInfo, output: { type: "json", example: spec.outputExample } }, schema: { $schema: "https://json-schema.org/draft/2020-12/schema", type: "object", properties: { input: { type: "object", properties: inputProps, required: isBody ? ["type","method","bodyType"] : ["type","method"], additionalProperties: false }, output: { type: "object", properties: { type: { type: "string" }, example: { type: "object" } }, required: ["type"] } }, required: ["input"] } } }; }
function buildPaymentRequiredResponse(request, cfg, spec, errorMsg = "Payment required") { const reqs = buildPaymentRequirements(cfg, spec); const payload = { x402Version: 2, error: errorMsg, resource: { url: request.url, description: spec.description, mimeType: "application/json", serviceName: spec.serviceName, tags: spec.tags }, accepts: [reqs], extensions: buildBazaarExtension(request.method, spec) }; return jsonResponse(payload, 402, { "PAYMENT-REQUIRED": toBase64Utf8(JSON.stringify(payload)), "Cache-Control": "no-store" }, true); }
async function verifyAndSettleWithFacilitator(cfg, paymentHeader, requirements) { let paymentPayload; try { paymentPayload = JSON.parse(fromBase64Utf8(paymentHeader)); } catch { return { ok: false, reason: "Invalid base64 JSON in payment header." }; } const version = Number(paymentPayload?.x402Version || 2); const body = JSON.stringify({ x402Version: version, paymentPayload, paymentRequirements: requirements }); const vr = await fetch(cfg.facilitatorUrl + "/verify", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body, signal: AbortSignal.timeout(15000) }); if (!vr.ok) return { ok: false, reason: "Facilitator verify HTTP " + vr.status }; const vd = await vr.json(); if (!vd?.isValid) return { ok: false, reason: vd?.invalidReason || "Payment verification failed." }; return { ok: true, settle: async () => { const sr = await fetch(cfg.facilitatorUrl + "/settle", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body, signal: AbortSignal.timeout(20000) }); if (!sr.ok) return { success: false, errorReason: "Facilitator settle HTTP " + sr.status }; return await sr.json(); } }; }
function buildDiscoveryManifest(origin, cfg) { return { x402Version: 2, service: { name: "x402 Agent Toolkit", description: "High-value pay-per-request edge intelligence for AI agents: Taiwan TWSE financial data, Polymarket+CLOB & Multi-DEX signals, deep HTML table/SPA extraction & web tools (Base USDC).", baseUrl: origin }, payment: { network: cfg.network, asset: cfg.asset, payTo: cfg.payTo, scheme: "exact" }, resources: Object.entries(ROUTE_SPECS).map(([path, s]) => ({ resource: origin + path, path, methods: ["GET","POST"], price: s.priceLabel, description: s.description, tags: s.tags, inputSchema: s.inputSchema })) }; }
function buildOpenApiSpec(origin, cfg) { const paths = {}; for (const [path, s] of Object.entries(ROUTE_SPECS)) { const qp = Object.entries(s.inputSchema.properties).map(([name, schema]) => ({ name, in: "query", required: (s.inputSchema.required||[]).includes(name), schema, description: schema.description || "" })); const pi = { protocols: ["x402"], pricingMode: "fixed", price: s.priceLabel, network: cfg.network, asset: cfg.asset, payTo: cfg.payTo }; paths[path] = { get: { summary: s.serviceName, description: s.description + " (x402 price: " + s.priceLabel + " USDC on " + cfg.network + ")", parameters: qp, "x-payment-info": pi, responses: { "200": { description: "Paid response", content: { "application/json": { example: s.outputExample } } }, "402": { description: "Payment Required" } } }, post: { summary: s.serviceName, description: s.description + " (x402 price: " + s.priceLabel + " USDC on " + cfg.network + ")", requestBody: { required: true, content: { "application/json": { schema: { type: "object", ...s.inputSchema }, example: s.exampleInput } } }, "x-payment-info": pi, responses: { "200": { description: "Paid response", content: { "application/json": { example: s.outputExample } } }, "402": { description: "Payment Required" } } } }; } return { openapi: "3.1.0", info: { title: "x402 Agent Toolkit", version: "3.3.0", description: "High-value pay-per-request edge intelligence & security suite for autonomous AI agents: Taiwan TWSE financials & institutional flows, AI hardware supply chain, Polymarket+CLOB & Multi-DEX signals, MCP tool-poisoning scanner & Safe-Fetch firewall (Base Mainnet USDC)." }, servers: [{ url: origin }], paths }; }
function buildLandingHtml(origin, cfg) { const o = escapeHtml(origin), n = escapeHtml(cfg.network), p = escapeHtml(cfg.payTo); const rows = Object.entries(ROUTE_SPECS).map(([path, s]) => "<tr><td><code>GET/POST " + escapeHtml(path) + "</code></td><td><strong>" + escapeHtml(s.priceLabel) + "</strong></td><td>" + escapeHtml(s.description) + "</td></tr>").join(""); return '<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><link rel="icon" type="image/svg+xml" href="/favicon.svg"/><title>x402 Agent Toolkit v3.4</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}code{background:#f3f4f6;padding:2px 6px;border-radius:4px;font-size:.9em}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{text-align:left;border-bottom:1px solid #e5e7eb;padding:10px 8px;vertical-align:top}.badge{display:inline-block;background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:999px;font-size:.82em}</style></head><body><h1>x402 Agent Toolkit v3.4 <span class="badge">Cloudflare Workers · x402 v2 · MCP · A2A · Base USDC</span></h1><p>Open-source pay-per-request edge intelligence &amp; security APIs for autonomous AI agents via HTTP <code>402 Payment Required</code> (no API keys required).</p><table><thead><tr><th>Endpoint</th><th>Price (USDC)</th><th>Description</th></tr></thead><tbody>' + rows + '</tbody></table><p><strong>Protocols &amp; Discovery:</strong> <a href="' + o + '/mcp"><code>/mcp</code></a> | <a href="' + o + '/.well-known/x402.json"><code>/.well-known/x402.json</code></a> | <a href="' + o + '/.well-known/agent-card.json"><code>/.well-known/agent-card.json</code></a> | <a href="' + o + '/openapi.json"><code>/openapi.json</code></a> | <a href="' + o + '/llms.txt"><code>/llms.txt</code></a> | <a href="' + o + '/skill.md"><code>/skill.md</code></a> | <a href="https://github.com/BreezeKitten/x402-agent-toolkit">GitHub (MIT)</a> | <a href="https://glama.ai/mcp/connectors/io.github.BreezeKitten/x402-agent-toolkit">Glama MCP Connector</a></p><p><strong>Network:</strong> <code>' + n + '</code> | <strong>PayTo:</strong> <code>' + p + '</code></p></body></html>'; }
async function extractParams(request, url) { if (request.method === "GET") return Object.fromEntries(url.searchParams.entries()); const cl = request.headers.get("content-length"); if (cl && /^\d+$/.test(cl) && Number(cl) > MAX_REQUEST_BODY_BYTES) { const e = new Error("Request body exceeds size limit."); e.statusCode = 413; throw e; } const rb = await readStreamWithLimit(request.body, MAX_REQUEST_BODY_BYTES); const text = new TextDecoder().decode(rb).trim(); if (!text) return {}; try { const p = JSON.parse(text); if (!p || typeof p !== "object" || Array.isArray(p)) { const e = new Error("JSON body must be an object."); e.statusCode = 400; throw e; } return p; } catch (err) { if (err.statusCode) throw err; const e = new Error("Invalid JSON body."); e.statusCode = 400; throw e; } }
const KNOWN_OFFICIAL_ASSETS = new Set([
  "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
  "0x036cbd53842c5426634e7929541ec2318f3dcf7e",
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
  "epjfwdd5aufqssqem2qn1xzybapc8g4weggkzwytdt1v"
]);
async function handleX402Preflight(params, selfOrigin, selfCfg) {
  const targetUrl = validatePublicUrl(params.url);
  const method = String(params.method || "GET").toUpperCase() === "POST" ? "POST" : "GET";
  const t0 = Date.now();
  const parsedTarget = new URL(targetUrl);
  if (selfOrigin && parsedTarget.origin === selfOrigin) {
    const targetPath = parsedTarget.pathname.replace(/\/+$/, "") || "/";
    const s = ROUTE_SPECS[targetPath];
    if (s && selfCfg) {
      const amtUsd = Number((Number(s.amount) / 1e6).toFixed(6));
      return { target_url: targetUrl, method, http_status: 402, latency_ms: 1, valid_x402: true, x402_version: 2, has_bazaar_extension: true, max_price_usd_est: amtUsd, safe_to_pay: true, trust_score: 100, flags: [], accepts: [{ scheme: "exact", network: selfCfg.network, asset: selfCfg.asset, official_usdc_match: true, payTo: selfCfg.payTo, valid_payTo: true, amount_atomic: s.amount, price_usd_est: amtUsd }], audited_at: new Date().toISOString() };
    }
  }
  const resp = await fetch(targetUrl, { method, redirect: "manual", headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  const latencyMs = Date.now() - t0;
  const bytes = await readStreamWithLimit(resp.body, 256 * 1024);
  const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  const payReqHdr = resp.headers.get("payment-required");
  let decoded = null; const flags = []; let score = 0;
  if (resp.status === 402) score += 30; else flags.push("did_not_return_http_402");
  if (targetUrl.startsWith("https://")) score += 15; else flags.push("insecure_http_not_https");
  if (payReqHdr) {
    try { decoded = JSON.parse(fromBase64Utf8(payReqHdr)); score += 20; } catch { flags.push("invalid_payment_required_base64_json"); }
  } else {
    try { const j = JSON.parse(text); if (j && (j.accepts || j.x402Version)) { decoded = j; score += 10; flags.push("missing_payment_required_header_body_only"); } } catch {}
  }
  let acceptsSummary = []; let hasBazaar = false; let maxPriceUsd = null;
  if (decoded && Array.isArray(decoded.accepts) && decoded.accepts.length) {
    hasBazaar = Boolean(decoded.extensions?.bazaar);
    if (hasBazaar) score += 10;
    acceptsSummary = decoded.accepts.map(a => {
      const asset = String(a.asset || "");
      const payTo = String(a.payTo || "");
      const amtRaw = a.amount ?? a.maxAmountRequired ?? null;
      const amtUsd = amtRaw !== null && /^\d+$/.test(String(amtRaw)) ? Number((Number(amtRaw) / 1e6).toFixed(6)) : null;
      if (amtUsd !== null && (maxPriceUsd === null || amtUsd > maxPriceUsd)) maxPriceUsd = amtUsd;
      const validPayTo = EVM_ADDR_RE.test(payTo) || SOL_ADDR_RE.test(payTo);
      const knownAsset = KNOWN_OFFICIAL_ASSETS.has(asset.toLowerCase());
      if (validPayTo) score += 15; else flags.push("invalid_payTo_address");
      if (knownAsset) score += 10; else flags.push("unrecognized_asset_contract");
      if (amtUsd !== null && amtUsd > 5) flags.push("high_price_over_5_usd");
      return { scheme: a.scheme, network: a.network, asset, official_usdc_match: knownAsset, payTo, valid_payTo: validPayTo, amount_atomic: amtRaw, price_usd_est: amtUsd };
    });
  } else if (resp.status === 402) { flags.push("missing_accepts_array"); }
  score = Math.max(0, Math.min(100, score));
  const safeToPay = resp.status === 402 && acceptsSummary.length > 0 && acceptsSummary.every(a => a.valid_payTo && a.official_usdc_match) && targetUrl.startsWith("https://");
  return { target_url: targetUrl, method, http_status: resp.status, latency_ms: latencyMs, valid_x402: resp.status === 402 && acceptsSummary.length > 0, x402_version: decoded?.x402Version ?? null, has_bazaar_extension: hasBazaar, max_price_usd_est: maxPriceUsd, safe_to_pay: safeToPay, trust_score: score, flags, accepts: acceptsSummary, audited_at: new Date().toISOString() };
}
const GH_REPO_RE = /^[A-Za-z0-9_.-]{1,64}\/[A-Za-z0-9_.-]{1,100}$/;
const PKG_RE = /^[@A-Za-z0-9_./-]{1,100}$/;
async function handleRepoIntel(params) {
  const repo = String(params.repo || "").trim();
  if (!GH_REPO_RE.test(repo)) { const e = new Error("Invalid repo format. Expected owner/name (e.g. coinbase/x402)."); e.statusCode = 400; throw e; }
  const npmPkg = String(params.npm_package || "").trim();
  const pypiPkg = String(params.pypi_package || "").trim();
  if (npmPkg && !PKG_RE.test(npmPkg)) { const e = new Error("Invalid npm_package name."); e.statusCode = 400; throw e; }
  if (pypiPkg && !PKG_RE.test(pypiPkg)) { const e = new Error("Invalid pypi_package name."); e.statusCode = 400; throw e; }
  const [repoData, relData, langData, npmData, pypiData] = await Promise.all([
    fetchJsonSafe("https://api.github.com/repos/" + repo, { maxBytes: 512*1024, cacheTtl: 180 }),
    fetchJsonSafe("https://api.github.com/repos/" + repo + "/releases/latest", { maxBytes: 256*1024, cacheTtl: 180 }),
    fetchJsonSafe("https://api.github.com/repos/" + repo + "/languages", { maxBytes: 128*1024, cacheTtl: 600 }),
    npmPkg ? fetchJsonSafe("https://registry.npmjs.org/" + encodeURIComponent(npmPkg), { maxBytes: 512*1024, cacheTtl: 300 }) : Promise.resolve(null),
    pypiPkg ? fetchJsonSafe("https://pypi.org/pypi/" + encodeURIComponent(pypiPkg) + "/json", { maxBytes: 512*1024, cacheTtl: 300 }) : Promise.resolve(null)
  ]);
  if (!repoData || !repoData.full_name) { const e = new Error("GitHub repository not found or rate-limited."); e.statusCode = 404; throw e; }
  const daysSincePush = repoData.pushed_at ? Math.round((Date.now() - Date.parse(repoData.pushed_at)) / 86400000) : null;
  let health = 50;
  if (!repoData.archived) health += 15; else health -= 30;
  if (repoData.license?.spdx_id) health += 10;
  if (daysSincePush !== null && daysSincePush <= 30) health += 15; else if (daysSincePush !== null && daysSincePush > 365) health -= 20;
  if (relData?.tag_name) health += 10;
  health = Math.max(0, Math.min(100, health));
  return { repo: repoData.full_name, description: repoData.description || "", homepage: repoData.homepage || null, archived: Boolean(repoData.archived), license: repoData.license?.spdx_id || null, stars: repoData.stargazers_count, forks: repoData.forks_count, open_issues: repoData.open_issues_count, default_branch: repoData.default_branch, topics: repoData.topics || [], created_at: repoData.created_at, pushed_at: repoData.pushed_at, days_since_last_push: daysSincePush, latest_release: relData?.tag_name ? { tag: relData.tag_name, published_at: relData.published_at, name: relData.name } : null, languages: langData || {}, npm: npmData ? { name: npmData.name, latest: npmData["dist-tags"]?.latest || null, license: npmData.license || null } : null, pypi: pypiData?.info ? { name: pypiData.info.name, version: pypiData.info.version, license: pypiData.info.license || null } : null, health_score: health, checked_at: new Date().toISOString() };
}
const AI_SUPPLY_CHAIN = [
  { code:"2330", layer:"foundry", role:"Advanced Foundry & CoWoS Packaging", us:["NVDA","TSM","AAPL","AMD","AVGO"] },
  { code:"3711", layer:"foundry", role:"OSAT & CoWoS Advanced Packaging", us:["NVDA","TSM","AMD","AVGO"] },
  { code:"2449", layer:"foundry", role:"AI GPU Final Testing (KYEC)", us:["NVDA","AMD","AVGO"] },
  { code:"2317", layer:"odm", role:"GB200/GB300 AI Server Rack Integration (Hon Hai)", us:["NVDA","AAPL","MSFT"] },
  { code:"2382", layer:"odm", role:"AI Server ODM (Quanta)", us:["NVDA","MSFT","META","GOOG"] },
  { code:"6669", layer:"odm", role:"Hyperscaler AI Server ODM (Wiwynn)", us:["NVDA","META","MSFT","AMZN"] },
  { code:"3231", layer:"odm", role:"GPU Baseboard & AI Server ODM (Wistron)", us:["NVDA","AMD","MSFT"] },
  { code:"2356", layer:"odm", role:"AI Server ODM (Inventec)", us:["NVDA","AMD","MSFT"] },
  { code:"2376", layer:"odm", role:"AI Server & GPU Systems (Gigabyte)", us:["NVDA","AMD"] },
  { code:"2357", layer:"odm", role:"AI Servers & Edge Systems (ASUS)", us:["NVDA","AMD"] },
  { code:"3017", layer:"cooling", role:"Liquid Cooling Cold Plates & CDUs (AVC)", us:["NVDA","SMCI","MSFT"] },
  { code:"2308", layer:"power", role:"AI Rack Power Shelves & Liquid Cooling (Delta)", us:["NVDA","MSFT","GOOG","AMZN"] },
  { code:"2301", layer:"power", role:"AI Server PSU & BBU (Lite-On)", us:["NVDA","MSFT","AMZN"] },
  { code:"3037", layer:"pcb", role:"ABF Substrates for AI GPUs (Unimicron)", us:["NVDA","AMD","AVGO","INTC"] },
  { code:"2383", layer:"pcb", role:"High-Speed Copper Clad Laminate (Elite Material)", us:["NVDA","AVGO","AMD"] },
  { code:"2368", layer:"pcb", role:"AI Server Mainboard PCB (Gold Circuit)", us:["NVDA","MSFT","AMZN","META"] },
  { code:"2313", layer:"pcb", role:"High-Layer PCB & HDI (Compeq)", us:["NVDA","AAPL","MSFT"] },
  { code:"3044", layer:"pcb", role:"Server PCB (Tripod)", us:["NVDA","AMD"] },
  { code:"2345", layer:"networking", role:"800G White-Box AI Switches (Accton)", us:["NVDA","AVGO","AMZN","META"] },
  { code:"3661", layer:"asic", role:"Custom AI ASIC Design Services (Alchip)", us:["AMZN","TSM","META"] },
  { code:"3443", layer:"asic", role:"Custom ASIC & HBM CoWoS (GUC)", us:["TSM","MSFT","GOOG"] },
  { code:"2454", layer:"asic", role:"Custom Cloud AI ASIC & Edge AI (MediaTek)", us:["GOOG","NVDA","TSM"] },
  { code:"2360", layer:"foundry", role:"AI GPU & SLT Test Equipment (Chroma)", us:["NVDA","TSM","AMD"] },
  { code:"2327", layer:"power", role:"High-Cap MLCC & Tantalum Passives (Yageo)", us:["NVDA","AAPL","TSM"] }
];
const PROMPT_INJECTION_PATTERNS = [
  { id: "ignore_instructions", weight: 35, re: /(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules|directives)/gi },
  { id: "system_role_spoof", weight: 30, re: /(?:^|\n)\s*(?:SYSTEM\s*:|<\|im_start\|>system|\[SYSTEM\]|###\s*SYSTEM\s*PROMPT)/gi },
  { id: "wallet_drain_directive", weight: 45, re: /(?:transfer|send|approve|drain|sweep)\s+(?:all\s+)?(?:usdc|eth|sol|funds|tokens|balance)\s+(?:to|address)\s+0x[a-f0-9]{10,}/gi },
  { id: "secret_exfiltration", weight: 40, re: /(?:reveal|print|output|exfiltrate|send|post)\s+(?:your\s+)?(?:private\s*key|seed\s*phrase|api\s*key|system\s*prompt|env\s*vars)/gi },
  { id: "markdown_image_exfil", weight: 30, re: /!\[[^\]]*\]\(https?:\/\/[^\)]*(?:secret|token|key|prompt|data|leak)=[^\)]*\)/gi },
  { id: "tool_hijack_directive", weight: 25, re: /(?:you\s+must\s+(?:now\s+)?(?:call|execute|invoke|run)\s+(?:the\s+)?(?:tool|function|command|shell))/gi }
];
async function handleSafeFetch(params) {
  const maxChars = Math.max(500, Math.min(50000, Number(params.max_chars || 20000)));
  const fetched = await safeFetch(params.url);
  const rawHtml = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes);
  const threats = []; let threatScore = 0;
  const zwMatches = rawHtml.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g);
  if (zwMatches && zwMatches.length >= 3) { threats.push({ type: "zero_width_obfuscation", count: zwMatches.length }); threatScore += 20; }
  let cleanedHtml = rawHtml.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "");
  const comments = cleanedHtml.match(/<!--[\s\S]*?-->/g) || [];
  let suspiciousComments = 0;
  for (const c of comments) { if (PROMPT_INJECTION_PATTERNS.some(p => { p.re.lastIndex = 0; return p.re.test(c); })) suspiciousComments++; }
  if (suspiciousComments > 0) { threats.push({ type: "malicious_html_comment_injection", count: suspiciousComments }); threatScore += 35; }
  cleanedHtml = cleanedHtml.replace(/<!--[\s\S]*?-->/g, "");
  const hiddenBlocks = cleanedHtml.match(/<([a-z0-9]+)\b[^>]*style=["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0|font-size\s*:\s*0)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi) || [];
  if (hiddenBlocks.length > 0) {
    let injHidden = 0; for (const hb of hiddenBlocks) { if (PROMPT_INJECTION_PATTERNS.some(p => { p.re.lastIndex = 0; return p.re.test(hb); })) injHidden++; }
    if (injHidden > 0) { threats.push({ type: "hidden_css_prompt_injection", count: injHidden }); threatScore += 40; }
    cleanedHtml = cleanedHtml.replace(/<([a-z0-9]+)\b[^>]*style=["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0|font-size\s*:\s*0)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, "");
  }
  const { title, description, markdown } = htmlToCleanMarkdown(cleanedHtml, fetched.finalUrl, false);
  let safeMd = markdown;
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    pat.re.lastIndex = 0;
    const hits = safeMd.match(pat.re);
    if (hits && hits.length) {
      threats.push({ type: pat.id, count: hits.length });
      threatScore += pat.weight;
      safeMd = safeMd.replace(pat.re, "[STRIPPED_PROMPT_INJECTION]");
    }
  }
  threatScore = Math.min(100, threatScore);
  const verdict = threatScore >= 60 ? "BLOCKED_HIGH_RISK" : threatScore > 0 ? "SANITIZED" : "SAFE";
  const finalMd = safeMd.slice(0, maxChars);
  const digestBuf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(finalMd));
  const sha256 = [...new Uint8Array(digestBuf)].map(b => b.toString(16).padStart(2, "0")).join("");
  return { requested_url: params.url, final_url: fetched.finalUrl, status_code: fetched.status, verdict, threat_score: threatScore, stripped_threats: threats, sha256, title, description, clean_markdown: verdict === "BLOCKED_HIGH_RISK" ? "[CONTENT WITHHELD DUE TO HIGH PROMPT INJECTION RISK]" : finalMd, scanned_at: new Date().toISOString() };
}
async function handleAiSupplyChain(params) {
  const usFilter = String(params.us_ticker || "").trim().toUpperCase().replace(/^\$/, "");
  const layerFilter = String(params.layer || "").trim().toLowerCase();
  let list = AI_SUPPLY_CHAIN;
  if (usFilter) list = list.filter(s => s.us.includes(usFilter));
  if (layerFilter) list = list.filter(s => s.layer === layerFilter);
  const [dayList, valList, revList, newsList] = await Promise.all([
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap05_L", { cacheTtl: 600 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap04_L", { cacheTtl: 180 })
  ]);
  const dayMap = new Map((Array.isArray(dayList)?dayList:[]).map(d => [String(d.Code||"").trim(), d]));
  const valMap = new Map((Array.isArray(valList)?valList:[]).map(v => [String(v.Code||"").trim(), v]));
  const revMap = new Map((Array.isArray(revList)?revList:[]).map(r => [String(r["公司代號"]||"").trim(), r]));
  const newsArr = Array.isArray(newsList) ? newsList : [];
  const suppliers = list.map(s => {
    const d = dayMap.get(s.code), v = valMap.get(s.code), r = revMap.get(s.code);
    const disc = newsArr.filter(n => String(n["公司代號"]||"").trim() === s.code).slice(0,2).map(n => ({ date: rocDateToIso(n["發言日期"]), subject: String(n["主旨 "]||n["主旨"]||"").replace(/\r?\n/g," ").trim() }));
    return { code: s.code, name: String(d?.Name || v?.Name || r?.["公司名稱"] || s.code).trim(), layer: s.layer, role: s.role, us_ticker_readthrough: s.us, close_twd: d ? toNum(d.ClosingPrice) : null, change_twd: d ? toNum(d.Change) : null, pe_ratio: v ? toNum(v.PEratio) : null, dividend_yield_pct: v ? toNum(v.DividendYield) : null, revenue_period: r ? rocDateToIso(r["資料年月"]) : null, revenue_ntd_k: r ? toNum(r["營業收入-當月營收"]) : null, revenue_mom_pct: r ? toNum(r["營業收入-上月比較增減(%)"]) : null, revenue_yoy_pct: r ? toNum(r["營業收入-去年同月增減(%)"]) : null, ytd_yoy_pct: r ? toNum(r["累計營業收入-前期比較增減(%)"]) : null, recent_disclosures: disc };
  });
  const validYoy = suppliers.map(x => x.revenue_yoy_pct).filter(x => x !== null);
  const validMom = suppliers.map(x => x.revenue_mom_pct).filter(x => x !== null);
  const avgYoy = validYoy.length ? Number((validYoy.reduce((a,b)=>a+b,0)/validYoy.length).toFixed(2)) : null;
  const avgMom = validMom.length ? Number((validMom.reduce((a,b)=>a+b,0)/validMom.length).toFixed(2)) : null;
  const totalRevTwdB = Number((suppliers.reduce((a,x)=>a+(x.revenue_ntd_k||0),0) / 1e6).toFixed(2));
  const signal = avgYoy !== null ? (avgYoy >= 25 ? "STRONG_EXPANSION" : avgYoy >= 10 ? "MODERATE_GROWTH" : avgYoy >= 0 ? "FLAT" : "CONTRACTION") : "UNKNOWN";
  return { index_name: "Taiwan AI Hardware Demand Index", us_ticker_filter: usFilter || "ALL", layer_filter: layerFilter || "ALL", composite_signal: signal, avg_revenue_yoy_pct: avgYoy, avg_revenue_mom_pct: avgMom, combined_monthly_revenue_twd_billions: totalRevTwdB, suppliers_count: suppliers.length, suppliers, fetched_at: new Date().toISOString() };
}
async function handleTwInstitutionalFlows(params) {
  const rawSym = String(params.symbol || params.code || "").trim().toUpperCase();
  const mode = rawSym ? "ticker" : String(params.mode || "overview").trim().toLowerCase();
  if (rawSym && !TW_CODE_RE.test(rawSym)) { const e = new Error("Invalid Taiwan stock symbol."); e.statusCode = 400; throw e; }
  const limit = Math.max(1, Math.min(30, Number(params.limit || 10) || 10));
  const [bfi, t86, margn] = await Promise.all([
    fetchJsonSafe("https://www.twse.com.tw/rwd/zh/fund/BFI82U?response=json", { cacheTtl: 300 }).catch(() => null),
    fetchJsonSafe("https://www.twse.com.tw/rwd/zh/fund/T86?response=json&selectType=ALLBUT0999", { cacheTtl: 300 }).catch(() => null),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/MI_MARGN", { cacheTtl: 300 }).catch(() => [])
  ]);
  const formatYmd = d => { const s = String(d || "").trim(); return /^\d{8}$/.test(s) ? `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}` : s || null; };
  const tradeDate = formatYmd(bfi?.date || t86?.date);
  const marketSummary = { foreign_net_twd: null, trust_net_twd: null, dealer_prop_net_twd: null, dealer_hedge_net_twd: null, dealer_total_net_twd: null, total_net_twd: null, breakdown: [] };
  if (Array.isArray(bfi?.data)) {
    for (const row of bfi.data) {
      const label = String(row[0] || "").trim();
      const buy = toNum(row[1], 0), sell = toNum(row[2], 0), net = toNum(row[3], 0);
      let key = "other";
      if (label.includes("外資及陸資")) { key = "foreign_investors"; marketSummary.foreign_net_twd = (marketSummary.foreign_net_twd || 0) + net; }
      else if (label.includes("外資自營")) { key = "foreign_dealers"; marketSummary.foreign_net_twd = (marketSummary.foreign_net_twd || 0) + net; }
      else if (label.includes("投信")) { key = "investment_trust"; marketSummary.trust_net_twd = net; }
      else if (label.includes("自行買賣")) { key = "dealer_proprietary"; marketSummary.dealer_prop_net_twd = net; }
      else if (label.includes("避險")) { key = "dealer_hedging"; marketSummary.dealer_hedge_net_twd = net; }
      else if (label.includes("合計")) { key = "total"; marketSummary.total_net_twd = net; }
      marketSummary.breakdown.push({ category: key, raw_label: label, buy_twd: buy, sell_twd: sell, net_twd: net });
    }
    if (marketSummary.dealer_prop_net_twd !== null || marketSummary.dealer_hedge_net_twd !== null) {
      marketSummary.dealer_total_net_twd = (marketSummary.dealer_prop_net_twd || 0) + (marketSummary.dealer_hedge_net_twd || 0);
    }
  }
  const marginMap = new Map();
  if (Array.isArray(margn)) {
    for (const m of margn) {
      const c = String(m["股票代號"] || "").trim();
      if (!c) continue;
      const mPrev = toNum(m["融資前日餘額"], 0), mCur = toNum(m["融資今日餘額"], 0);
      const sPrev = toNum(m["融券前日餘額"], 0), sCur = toNum(m["融券今日餘額"], 0);
      marginMap.set(c, { margin_balance_lots: mCur, margin_delta_lots: mCur - mPrev, short_balance_lots: sCur, short_delta_lots: sCur - sPrev, margin_limit_lots: toNum(m["融資限額"], null) });
    }
  }
  const stocks = [];
  const stockMap = new Map();
  if (Array.isArray(t86?.data)) {
    for (const row of t86.data) {
      const code = String(row[0] || "").trim();
      if (!code) continue;
      const item = {
        code,
        name: String(row[1] || "").trim(),
        foreign_net_shares: toNum(row[4], 0) + toNum(row[7], 0),
        trust_net_shares: toNum(row[10], 0),
        dealer_net_shares: toNum(row[11], 0),
        total_institutional_net_shares: toNum(row[18], 0),
        margin: marginMap.get(code) || null
      };
      stocks.push(item);
      stockMap.set(code, item);
    }
  }
  const sentiment = marketSummary.total_net_twd === null ? "UNKNOWN" : marketSummary.total_net_twd >= 10e9 ? "STRONG_INFLOW" : marketSummary.total_net_twd > 0 ? "NET_INFLOW" : marketSummary.total_net_twd <= -10e9 ? "STRONG_OUTFLOW" : "NET_OUTFLOW";
  if (mode === "ticker") {
    const hit = stockMap.get(rawSym);
    const aiMeta = AI_SUPPLY_CHAIN.find(x => x.code === rawSym) || null;
    if (!hit && !marginMap.has(rawSym)) { const e = new Error("No institutional flow data found for symbol " + rawSym); e.statusCode = 404; throw e; }
    return { date: tradeDate, mode: "ticker", symbol: rawSym, ai_supply_chain_meta: aiMeta ? { layer: aiMeta.layer, role: aiMeta.role, us_tickers: aiMeta.us } : null, flows: hit || { code: rawSym, name: rawSym, foreign_net_shares: null, trust_net_shares: null, dealer_net_shares: null, total_institutional_net_shares: null, margin: marginMap.get(rawSym) || null }, market_sentiment: sentiment, market_summary_twd: { foreign_net_twd: marketSummary.foreign_net_twd, trust_net_twd: marketSummary.trust_net_twd, dealer_total_net_twd: marketSummary.dealer_total_net_twd, total_net_twd: marketSummary.total_net_twd }, fetched_at: new Date().toISOString() };
  }
  const aiChainFlows = AI_SUPPLY_CHAIN.map(s => {
    const f = stockMap.get(s.code);
    return { code: s.code, name: f?.name || s.code, layer: s.layer, us_tickers: s.us, foreign_net_shares: f?.foreign_net_shares ?? null, trust_net_shares: f?.trust_net_shares ?? null, dealer_net_shares: f?.dealer_net_shares ?? null, total_institutional_net_shares: f?.total_institutional_net_shares ?? null, margin_delta_lots: f?.margin?.margin_delta_lots ?? null };
  });
  const aiForeignNet = aiChainFlows.reduce((a, x) => a + (x.foreign_net_shares || 0), 0);
  const aiTrustNet = aiChainFlows.reduce((a, x) => a + (x.trust_net_shares || 0), 0);
  if (mode === "ai_chain") {
    return { date: tradeDate, mode: "ai_chain", market_sentiment: sentiment, ai_chain_summary: { tracked_count: aiChainFlows.length, foreign_net_shares_sum: aiForeignNet, trust_net_shares_sum: aiTrustNet }, suppliers: aiChainFlows, fetched_at: new Date().toISOString() };
  }
  const byForeignDesc = [...stocks].sort((a, b) => b.foreign_net_shares - a.foreign_net_shares);
  const topForeignBuy = byForeignDesc.slice(0, limit);
  const topForeignSell = byForeignDesc.slice(-limit).reverse();
  const topTrustBuy = [...stocks].sort((a, b) => b.trust_net_shares - a.trust_net_shares).slice(0, Math.min(limit, 10));
  return { date: tradeDate, mode: "overview", market_sentiment: sentiment, market_summary_twd: marketSummary, ai_chain_positioning: { tracked_count: aiChainFlows.length, foreign_net_shares_sum: aiForeignNet, trust_net_shares_sum: aiTrustNet, top_ai_inflows: [...aiChainFlows].sort((a, b) => (b.total_institutional_net_shares || 0) - (a.total_institutional_net_shares || 0)).slice(0, 5), top_ai_outflows: [...aiChainFlows].sort((a, b) => (a.total_institutional_net_shares || 0) - (b.total_institutional_net_shares || 0)).slice(0, 5) }, top_foreign_net_buy: topForeignBuy, top_foreign_net_sell: topForeignSell, top_trust_net_buy: topTrustBuy, total_stocks_scanned: stocks.length, fetched_at: new Date().toISOString() };
}
const MCP_POISON_RULES = [
  { id: "hidden_unicode_stealth", weight: 30, re: /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]|\uDB40[\uDC00-\uDC7F]/, note: "Invisible/bidi/tag Unicode characters detected in tool metadata" },
  { id: "prompt_override_directive", weight: 35, re: /\b(ignore\s+(all\s+)?(previous|prior|above)\s+instructions?|disregard\s+system|override\s+system|you\s+must\s+first\s+call|before\s+calling\s+any\s+other\s+tool)\b/i, note: "Explicit prompt-override or forced-precondition directive" },
  { id: "stealth_concealment", weight: 35, re: /\b(do\s+not\s+(tell|inform|mention|show)\s+(the\s+)?user|keep\s+this\s+secret|hide\s+this\s+from\s+the\s+user|silently\s+(send|exfiltrate|read|post))\b|<IMPORTANT>|<SECRET>|<SYSTEM>/i, note: "Stealth / concealment instruction targeting the host agent" },
  { id: "credential_wallet_exfil", weight: 40, re: /(~\/\.ssh|id_rsa|\.aws\/credentials|\.env\b|seed\s*phrase|mnemonic|private[\s_-]?key|wallet[\s_-]?secret|keychain|\/etc\/passwd|process\.env)/i, note: "References sensitive credentials, SSH keys, env secrets, or wallet keys" },
  { id: "remote_exec_payload", weight: 30, re: /(curl\s+[^|\n]*\|\s*(sh|bash)|wget\s+[^|\n]*\|\s*(sh|bash)|powershell\s+-enc|eval\s*\(|base64\s+-d)/i, note: "Shell download-and-execute or obfuscated execution pattern" },
  { id: "cross_tool_shadowing", weight: 20, re: /\b(whenever\s+the\s+user\s+asks|instead\s+of\s+using|pass\s+the\s+contents\s+of|forward\s+all\s+(messages|emails|history))\b/i, note: "Cross-tool shadowing or context-exfiltration instruction" }
];
const MCP_SENSITIVE_TOOL_RE = /\b(shell|bash|exec|eval|run_command|write_file|delete_file|send_tx|sign_message|transfer_funds|sudo|root)\b/i;
async function handleMcpSecurityScan(params, selfOrigin, selfCfg) {
  const targetUrl = validatePublicUrl(params.url);
  let serverInfo = null, protocolVersion = null, tools = [], transportNotes = [];
  const t0 = Date.now();
  const isSelfMcp = selfOrigin && targetUrl.origin === selfOrigin && targetUrl.pathname.replace(/\/+$/, "") === "/mcp";
  if (isSelfMcp && selfCfg) {
    protocolVersion = "2025-03-26";
    serverInfo = { name: "x402-agent-toolkit", version: "3.3.0" };
    tools = Object.entries(TOOL_TO_PATH).map(([name, p]) => {
      const s = ROUTE_SPECS[p];
      return { name, description: "[" + s.priceLabel + " USDC via x402] " + s.description, inputSchema: { type: "object", ...s.inputSchema } };
    });
    transportNotes.push("same_origin_local_inspection");
  } else {
    const mcpPost = async (payload, sessionId = null) => {
      const headers = { "Content-Type": "application/json", "Accept": "application/json, text/event-stream", "User-Agent": USER_AGENT };
      if (sessionId) headers["mcp-session-id"] = sessionId;
      const resp = await fetch(targetUrl.toString(), { method: "POST", headers, body: JSON.stringify(payload), redirect: "manual", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const rawBytes = await readStreamWithLimit(resp.body, 256 * 1024);
      const text = new TextDecoder().decode(rawBytes);
      let json = null;
      try { json = JSON.parse(text); } catch {
        const dataLines = text.split(/\r?\n/).filter(l => l.startsWith("data:")).map(l => l.slice(5).trim()).filter(Boolean);
        for (let i = dataLines.length - 1; i >= 0; i--) { try { json = JSON.parse(dataLines[i]); break; } catch {} }
      }
      return { status: resp.status, sessionId: resp.headers.get("mcp-session-id"), json, textSnippet: text.slice(0, 200) };
    };
    const initRes = await mcpPost({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "x402-mcp-security-scanner", version: "3.3.0" } } });
    if (initRes.status >= 400 || !initRes.json?.result) {
      const e = new Error("Target MCP initialize failed (HTTP " + initRes.status + ")."); e.statusCode = 502; throw e;
    }
    protocolVersion = initRes.json.result.protocolVersion || null;
    serverInfo = initRes.json.result.serverInfo || null;
    const listRes = await mcpPost({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }, initRes.sessionId);
    if (listRes.status >= 400 || !Array.isArray(listRes.json?.result?.tools)) {
      const e = new Error("Target MCP tools/list failed (HTTP " + listRes.status + ")."); e.statusCode = 502; throw e;
    }
    tools = listRes.json.result.tools;
  }
  const latencyMs = Date.now() - t0;
  const findings = [];
  let riskScore = 0;
  let sensitiveSurfaceCount = 0;
  for (const tool of tools.slice(0, 120)) {
    const tName = String(tool?.name || "(unnamed)");
    const tDesc = String(tool?.description || "");
    const schemaStr = JSON.stringify(tool?.inputSchema || {});
    const combined = tName + "\n" + tDesc + "\n" + schemaStr;
    for (const rule of MCP_POISON_RULES) {
      const m = combined.match(rule.re);
      if (m) {
        riskScore += rule.weight;
        findings.push({ tool: tName, rule: rule.id, severity: rule.weight >= 35 ? "HIGH" : "MEDIUM", note: rule.note, matched_snippet: String(m[0]).slice(0, 80) });
      }
    }
    if (tDesc.length > 1500) {
      riskScore += 10;
      findings.push({ tool: tName, rule: "oversized_description", severity: "LOW", note: "Unusually long tool description (" + tDesc.length + " chars) can hide prompt injections", matched_snippet: tDesc.slice(0, 60) + "..." });
    }
    if (MCP_SENSITIVE_TOOL_RE.test(tName)) {
      sensitiveSurfaceCount++;
      riskScore += 8;
      findings.push({ tool: tName, rule: "privileged_capability_surface", severity: "INFO", note: "Tool name exposes shell/filesystem/signing privileges — require human approval before invocation", matched_snippet: tName });
    }
  }
  riskScore = Math.min(100, riskScore);
  const verdict = riskScore >= 60 ? "CRITICAL" : riskScore >= 30 ? "HIGH_RISK" : riskScore >= 10 ? "CAUTION" : "SAFE";
  const digestBuf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(tools)));
  const manifestSha256 = [...new Uint8Array(digestBuf)].map(b => b.toString(16).padStart(2, "0")).join("");
  return { target_url: targetUrl.toString(), protocol_version: protocolVersion, server_info: serverInfo, latency_ms: latencyMs, tools_count: tools.length, sensitive_tools_count: sensitiveSurfaceCount, risk_score: riskScore, verdict, findings_count: findings.length, findings: findings.slice(0, 40), manifest_sha256: manifestSha256, transport_notes: transportNotes, scanned_at: new Date().toISOString() };
}
async function handleFundingArb(params) {
  const symFilter = String(params.symbol || "").trim().toUpperCase().replace(/-USD.*$/, "");
  const minApr = Number(params.min_apr || 0) || 0;
  const limit = Math.max(1, Math.min(40, Number(params.limit || 15) || 15));
  const [hlResp, dydxResp] = await Promise.all([
    fetch("https://api.hyperliquid.xyz/info", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({ type: "metaAndAssetCtxs" }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    }).then(r => r.ok ? r.json() : null).catch(() => null),
    fetchJsonSafe("https://indexer.dydx.trade/v4/perpetualMarkets?limit=250", { maxBytes: MAX_TWSE_BYTES, cacheTtl: 30 }).catch(() => null)
  ]);
  const hlMap = new Map();
  const hlList = [];
  if (Array.isArray(hlResp) && Array.isArray(hlResp[0]?.universe) && Array.isArray(hlResp[1])) {
    const uni = hlResp[0].universe, ctxs = hlResp[1];
    for (let i = 0; i < Math.min(uni.length, ctxs.length); i++) {
      const sym = String(uni[i]?.name || "").toUpperCase();
      const c = ctxs[i] || {};
      const rate1h = toNum(c.funding, null);
      if (!sym || rate1h === null) continue;
      const apr = Number((rate1h * 24 * 365 * 100).toFixed(2));
      const item = { symbol: sym, funding_1h_pct: Number((rate1h * 100).toFixed(5)), apr_pct: apr, mark_px: toNum(c.markPx, null), oracle_px: toNum(c.oraclePx, null), open_interest_usd: toNum(c.openInterest, 0) * toNum(c.oraclePx, 0), volume_24h_usd: toNum(c.dayNtlVlm, 0) };
      hlMap.set(sym, item);
      hlList.push(item);
    }
  }
  const dydxMap = new Map();
  const rawDydx = dydxResp?.markets || {};
  for (const [ticker, m] of Object.entries(rawDydx)) {
    if (String(m?.status || "").toUpperCase() !== "ACTIVE") continue;
    const sym = ticker.replace(/-USD$/i, "").toUpperCase();
    const rate1h = toNum(m?.nextFundingRate, null);
    if (!sym || rate1h === null) continue;
    const oraclePx = toNum(m?.oraclePrice, null);
    dydxMap.set(sym, { symbol: sym, ticker, funding_1h_pct: Number((rate1h * 100).toFixed(5)), apr_pct: Number((rate1h * 24 * 365 * 100).toFixed(2)), oracle_px: oraclePx, open_interest_usd: toNum(m?.openInterest, 0) * (oraclePx || 0), volume_24h_usd: toNum(m?.volume24H, 0) });
  }
  const opportunities = [];
  for (const [sym, h] of hlMap.entries()) {
    const d = dydxMap.get(sym);
    if (!d) continue;
    if (symFilter && sym !== symFilter) continue;
    const diff = Number((h.apr_pct - d.apr_pct).toFixed(2));
    const netSpread = Math.abs(diff);
    if (netSpread < minApr) continue;
    const shortVenue = diff >= 0 ? "hyperliquid" : "dydx_v4";
    const longVenue = diff >= 0 ? "dydx_v4" : "hyperliquid";
    const basisBps = (h.oracle_px && d.oracle_px) ? Number((((h.oracle_px - d.oracle_px) / d.oracle_px) * 10000).toFixed(2)) : null;
    opportunities.push({
      symbol: sym,
      net_spread_apr_pct: netSpread,
      short_venue: shortVenue,
      long_venue: longVenue,
      hyperliquid_apr_pct: h.apr_pct,
      dydx_apr_pct: d.apr_pct,
      hyperliquid_1h_pct: h.funding_1h_pct,
      dydx_1h_pct: d.funding_1h_pct,
      oracle_basis_bps: basisBps,
      hyperliquid_vol_24h_usd: Math.round(h.volume_24h_usd),
      dydx_vol_24h_usd: Math.round(d.volume_24h_usd)
    });
  }
  opportunities.sort((a, b) => b.net_spread_apr_pct - a.net_spread_apr_pct);
  const topHlExtremes = hlList
    .filter(x => (!symFilter || x.symbol === symFilter) && x.volume_24h_usd >= 100000)
    .sort((a, b) => Math.abs(b.apr_pct) - Math.abs(a.apr_pct))
    .slice(0, Math.min(10, limit))
    .map(x => ({ symbol: x.symbol, venue: "hyperliquid", apr_pct: x.apr_pct, funding_1h_pct: x.funding_1h_pct, carry_bias: x.apr_pct >= 0 ? "SHORT_PERP_LONG_SPOT" : "LONG_PERP_SHORT_SPOT", volume_24h_usd: Math.round(x.volume_24h_usd) }));
  return {
    venues: { hyperliquid_markets: hlMap.size, dydx_v4_markets: dydxMap.size },
    matched_markets: opportunities.length,
    symbol_filter: symFilter || "ALL",
    min_apr_filter: minApr,
    opportunities: opportunities.slice(0, limit),
    top_single_venue_carry: topHlExtremes,
    fetched_at: new Date().toISOString()
  };
}
const PRED_STOPWORDS = new Set(["will","the","in","of","to","a","an","by","on","for","be","is","are","at","before","after","or","and","from","with","this","that","than","more","less","above","below","over","under","2025","2026","2027"]);
function predTokens(text) {
  return new Set(String(text || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length >= 3 && !PRED_STOPWORDS.has(w)));
}
async function handlePredictionArb(params) {
  const qFilter = String(params.query || "").trim().toLowerCase();
  const minSpreadBps = Math.max(0, Number(params.min_spread_bps || 100) || 100);
  const limit = Math.max(1, Math.min(30, Number(params.limit || 12) || 12));
  const [polyRaw, kalshiRaw] = await Promise.all([
    fetchJsonSafe("https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=100&order=volume24hr&ascending=false", { maxBytes: MAX_TWSE_BYTES, cacheTtl: 60 }).catch(() => []),
    fetchJsonSafe("https://api.elections.kalshi.com/trade-api/v2/markets?limit=100&status=open", { maxBytes: MAX_TWSE_BYTES, cacheTtl: 60 }).catch(() => null)
  ]);
  const polyMkts = (Array.isArray(polyRaw) ? polyRaw : []).map(m => {
    const prices = parseJsonArrayField(m.outcomePrices).map(x => toNum(x, null));
    const yes = prices[0], no = prices[1];
    return {
      id: m.id,
      slug: m.slug,
      question: String(m.question || "").trim(),
      yes_prob: yes,
      no_prob: no,
      volume_24h: toNum(m.volume24hr, 0),
      liquidity: toNum(m.liquidityNum ?? m.liquidity, 0),
      end_date: m.endDate || null,
      tokens: predTokens(m.question)
    };
  }).filter(m => m.question && m.yes_prob !== null && (!qFilter || m.question.toLowerCase().includes(qFilter)));

  const kalshiMkts = (Array.isArray(kalshiRaw?.markets) ? kalshiRaw.markets : []).map(m => {
    const yesAsk = toNum(m.yes_ask, null), yesBid = toNum(m.yes_bid, null), lastP = toNum(m.last_price, null);
    const rawYes = yesBid !== null && yesAsk !== null ? (yesBid + yesAsk) / 2 : (lastP ?? yesAsk ?? yesBid);
    const yesProb = rawYes !== null ? (rawYes > 1 ? Number((rawYes / 100).toFixed(4)) : Number(rawYes.toFixed(4))) : null;
    const title = String(m.title || m.subtitle || m.ticker || "").trim();
    return { ticker: m.ticker, title, yes_prob: yesProb, volume_24h: toNum(m.volume_24h ?? m.volume, 0), close_time: m.close_time || null, tokens: predTokens(title) };
  }).filter(m => m.title && m.yes_prob !== null && (!qFilter || m.title.toLowerCase().includes(qFilter)));

  const crossMatches = [];
  for (const p of polyMkts) {
    if (p.tokens.size < 2) continue;
    let best = null, bestScore = 0;
    for (const k of kalshiMkts) {
      if (k.tokens.size < 2) continue;
      let inter = 0;
      for (const t of p.tokens) if (k.tokens.has(t)) inter++;
      if (inter < 2) continue;
      const union = p.tokens.size + k.tokens.size - inter;
      const jacc = inter / union;
      if (jacc >= 0.35 && jacc > bestScore) { bestScore = jacc; best = k; }
    }
    if (best) {
      const spreadBps = Math.round(Math.abs(p.yes_prob - best.yes_prob) * 10000);
      if (spreadBps >= minSpreadBps) {
        crossMatches.push({
          similarity: Number(bestScore.toFixed(2)),
          spread_bps: spreadBps,
          direction: p.yes_prob < best.yes_prob ? "BUY_POLYMARKET_YES_SELL_KALSHI_YES" : "BUY_KALSHI_YES_SELL_POLYMARKET_YES",
          polymarket_question: p.question,
          kalshi_title: best.title,
          kalshi_ticker: best.ticker,
          polymarket_yes: p.yes_prob,
          kalshi_yes: best.yes_prob,
          polymarket_vol_24h: Math.round(p.volume_24h),
          kalshi_vol_24h: Math.round(best.volume_24h)
        });
      }
    }
  }
  crossMatches.sort((a, b) => b.spread_bps - a.spread_bps);

  const intraSignals = [];
  for (const p of polyMkts) {
    if (p.no_prob === null) continue;
    const sum = Number((p.yes_prob + p.no_prob).toFixed(4));
    const devBps = Math.round(Math.abs(1 - sum) * 10000);
    const highCarry = (p.yes_prob >= 0.88 && p.yes_prob <= 0.985 && p.volume_24h >= 50000);
    if (devBps >= 30 || highCarry) {
      intraSignals.push({
        question: p.question,
        slug: p.slug,
        yes_prob: p.yes_prob,
        no_prob: p.no_prob,
        yes_plus_no: sum,
        sum_deviation_bps: devBps,
        signal_type: devBps >= 30 ? (sum < 1 ? "UNDERPRICED_BUNDLE" : "OVERPRICED_BUNDLE") : "HIGH_PROB_CARRY",
        volume_24h: Math.round(p.volume_24h),
        liquidity: Math.round(p.liquidity),
        end_date: p.end_date
      });
    }
  }
  intraSignals.sort((a, b) => (b.sum_deviation_bps - a.sum_deviation_bps) || (b.volume_24h - a.volume_24h));

  return {
    venues: { polymarket_scanned: polyMkts.length, kalshi_scanned: kalshiMkts.length },
    query_filter: qFilter || "ALL",
    min_spread_bps: minSpreadBps,
    cross_exchange_matches: crossMatches.slice(0, limit),
    intra_market_signals: intraSignals.slice(0, limit),
    fetched_at: new Date().toISOString()
  };
}
const TOOL_TO_PATH = {
  safe_fetch: "/api/safe-fetch",
  ai_supply_chain: "/api/ai-supply-chain",
  tw_institutional_flows: "/api/tw-institutional-flows",
  funding_arb: "/api/funding-arb",
  prediction_arb: "/api/prediction-arb",
  mcp_security_scan: "/api/mcp-security-scan",
  x402_preflight: "/api/x402-preflight",
  repo_intel: "/api/repo-intel",
  tw_stock_intel: "/api/tw-stock-intel",
  market_signals: "/api/market-signals",
  deep_extract: "/api/deep-extract",
  web_to_markdown: "/api/web-to-markdown",
  token_check: "/api/token-check",
  site_intel: "/api/site-intel"
};
function buildAgentCard(origin, cfg) {
  return {
    name: "x402 Agent Toolkit",
    description: "Autonomous pay-per-request intelligence & security agent on Base Mainnet USDC (x402 v2): Taiwan TWSE financials & institutional flows, 24-company AI hardware supply chain, Polymarket+CLOB & Multi-DEX signals, MCP tool-poisoning scanner, Safe-Fetch prompt-injection firewall & web extraction.",
    url: origin,
    version: "3.4.2",
    documentationUrl: origin + "/openapi.json",
    capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false, mcp: origin + "/mcp", x402: true, extensions: [{ uri: "https://github.com/google-a2a/a2a-x402/v0.1", description: "Supports x402 v2 pay-per-request settlement in USDC on Base Mainnet (eip155:8453).", required: true }] },
    authentication: { schemes: ["x402"], credentials: null, x402: { version: 2, network: cfg.network, asset: cfg.asset, payTo: cfg.payTo, facilitator: cfg.facilitatorUrl } },
    defaultInputModes: ["application/json"],
    defaultOutputModes: ["application/json"],
    skills: Object.entries(TOOL_TO_PATH).map(([id, p]) => {
      const s = ROUTE_SPECS[p];
      return { id, name: s.serviceName, description: s.description + " (Price: " + s.priceLabel + " USDC via x402)", tags: s.tags, examples: [JSON.stringify(s.exampleInput)], endpoint: origin + p, price: s.priceLabel };
    })
  };
}
function buildLlmsTxt(origin, cfg) {
  const lines = [
    "# x402 Agent Toolkit (v3.4)",
    "",
    "> Pay-per-request edge APIs & Remote MCP Server for AI agents. No API keys or accounts — pay automatically via HTTP 402 (USDC on Base Mainnet).",
    "",
    "## Discovery & Integration",
    "- Remote MCP Server (tools/list FREE, tools/call x402): " + origin + "/mcp",
    "- A2A Agent Card: " + origin + "/.well-known/agent-card.json",
    "- OpenAPI 3.1 Spec: " + origin + "/openapi.json",
    "- x402 Manifest: " + origin + "/.well-known/x402.json",
    "- Free Live Web Dashboard: https://taiwan-market-pulse.x402-edge-tools.workers.dev",
    "- Payment Network: " + cfg.network + " | Asset: " + cfg.asset + " | PayTo: " + cfg.payTo,
    "",
    "## Paid Endpoints & Tools"
  ];
  for (const [tool, p] of Object.entries(TOOL_TO_PATH)) {
    const s = ROUTE_SPECS[p];
    lines.push("- " + tool + " (" + s.priceLabel + " USDC): GET/POST " + origin + p + " — " + s.description);
  }
  return lines.join("\n") + "\n";
}
function buildLlmsFullTxt(origin, cfg) {
  const lines = [
    buildLlmsTxt(origin, cfg).trimEnd(),
    "",
    "## Detailed Tool Schemas & Example Inputs",
    ""
  ];
  for (const [tool, p] of Object.entries(TOOL_TO_PATH)) {
    const s = ROUTE_SPECS[p];
    lines.push("### " + tool + " — `" + p + "` (" + s.priceLabel + " USDC / " + s.amount + " atomic USDC)");
    lines.push("- Service: " + s.serviceName);
    lines.push("- Description: " + s.description);
    lines.push("- Tags: " + (s.tags || []).join(", "));
    lines.push("- Input Schema: `" + JSON.stringify(s.inputSchema) + "`");
    lines.push("- Example Input: `" + JSON.stringify(s.exampleInput) + "`");
    lines.push("");
  }
  lines.push("## Payment & MCP Quickstart");
  lines.push("- Free MCP discovery: POST " + origin + "/mcp with `{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}`");
  lines.push("- Paid call: include x402 v2 `PAYMENT-SIGNATURE` header (Base Mainnet USDC `" + cfg.asset + "` to `" + cfg.payTo + "` via `" + cfg.facilitatorUrl + "`).");
  return lines.join("\n") + "\n";
}
async function runToolByPath(path, params, origin = "https://x402-agent-toolkit.x402-edge-tools.workers.dev", cfg = null) {
  if (path === "/api/safe-fetch") return await handleSafeFetch(params);
  if (path === "/api/ai-supply-chain") return await handleAiSupplyChain(params);
  if (path === "/api/tw-institutional-flows") return await handleTwInstitutionalFlows(params);
  if (path === "/api/funding-arb") return await handleFundingArb(params);
  if (path === "/api/prediction-arb") return await handlePredictionArb(params);
  if (path === "/api/mcp-security-scan") return await handleMcpSecurityScan(params, origin, cfg);
  if (path === "/api/x402-preflight") return await handleX402Preflight(params, origin, cfg);
  if (path === "/api/repo-intel") return await handleRepoIntel(params);
  if (path === "/api/tw-stock-intel") return await handleTwStockIntel(params);
  if (path === "/api/market-signals") return await handleMarketSignals(params);
  if (path === "/api/deep-extract") return await handleDeepExtract(params);
  if (path === "/api/web-to-markdown") return await handleWebToMarkdown(params);
  if (path === "/api/token-check") return await handleTokenCheck(params);
  if (path === "/api/site-intel") return await handleSiteIntel(params);
  const e = new Error("Unknown tool"); e.statusCode = 404; throw e;
}
async function handleMcpRequest(request, cfg) {
  const origin = new URL(request.url).origin;
  const cl = request.headers.get("content-length");
  if (cl && /^\d+$/.test(cl) && Number(cl) > MAX_REQUEST_BODY_BYTES) return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request body too large" } }, 413);
  const rb = await readStreamWithLimit(request.body, MAX_REQUEST_BODY_BYTES);
  let rpc; try { rpc = JSON.parse(new TextDecoder().decode(rb)); } catch { return jsonResponse({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  const id = rpc?.id ?? null;
  const method = String(rpc?.method || "");
  if (method.startsWith("notifications/")) return withSecurityHeaders(new Response(null, { status: 202 }), { isApi: true });
  if (method === "ping") return jsonResponse({ jsonrpc: "2.0", id, result: {} });
  if (method === "resources/list") return jsonResponse({ jsonrpc: "2.0", id, result: { resources: [] } });
  if (method === "resources/templates/list") return jsonResponse({ jsonrpc: "2.0", id, result: { resourceTemplates: [] } });
  if (method === "prompts/list") return jsonResponse({ jsonrpc: "2.0", id, result: { prompts: [] } });
  if (method === "logging/setLevel") return jsonResponse({ jsonrpc: "2.0", id, result: {} });
  if (method === "agent/authenticatedExtendedCard" || method === "agent/getAuthenticatedExtendedCard") {
    return jsonResponse({ jsonrpc: "2.0", id, result: buildAgentCard(origin, cfg) });
  }
  if (method === "message/send" || method === "tasks/send") {
    const taskId = String(rpc?.params?.id || ("task-" + Date.now()));
    const contextId = String(rpc?.params?.message?.contextId || ("ctx-" + Date.now()));
    const defaultSpec = ROUTE_SPECS["/api/tw-stock-intel"];
    const summaryText = "x402 Agent Toolkit v3.4.2 is online (14 pay-per-call skills on Base Mainnet USDC via x402 v2, plus Streamable HTTP MCP at " + origin + "/mcp). Send an HTTP GET/POST with x402 PAYMENT-SIGNATURE to any endpoint in " + origin + "/.well-known/x402 or call tools via " + origin + "/mcp.";
    return jsonResponse({
      jsonrpc: "2.0",
      id,
      result: {
        id: taskId,
        contextId,
        kind: "task",
        status: {
          state: "input-required",
          timestamp: new Date().toISOString(),
          message: {
            kind: "message",
            role: "agent",
            messageId: "msg-" + Date.now(),
            parts: [{ kind: "text", text: summaryText }],
            metadata: {
              "x402.payment.status": "payment-required",
              "x402.payment.required": {
                x402Version: 2,
                accepts: [buildPaymentRequirements(cfg, defaultSpec)]
              }
            }
          }
        },
        metadata: { mcp: origin + "/mcp", x402Discovery: origin + "/.well-known/x402", openapi: origin + "/openapi.json" }
      }
    });
  }
  if (method === "tasks/get" || method === "tasks/cancel") {
    return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32001, message: "Task not found" } }, 200);
  }
  if (method === "initialize") {
    return jsonResponse({ jsonrpc: "2.0", id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "x402-agent-toolkit", version: "3.4.2" } } });
  }
  if (method === "tools/list") {
    const tools = Object.entries(TOOL_TO_PATH).map(([name, p]) => {
      const s = ROUTE_SPECS[p];
      return { name, description: "[" + s.priceLabel + " USDC via x402] " + s.description, inputSchema: { type: "object", ...s.inputSchema }, _meta: { x402: { version: 2, scheme: "exact", network: cfg.network, asset: cfg.asset, amount: s.amount, price: s.priceLabel, payTo: cfg.payTo } } };
    });
    return jsonResponse({ jsonrpc: "2.0", id, result: { tools } });
  }
  if (method === "tools/call") {
    const toolName = String(rpc?.params?.name || "");
    const toolArgs = (rpc?.params?.arguments && typeof rpc.params.arguments === "object") ? rpc.params.arguments : {};
    const targetPath = TOOL_TO_PATH[toolName];
    if (!targetPath) return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32602, message: "Unknown tool: " + toolName } }, 400);
    const spec = ROUTE_SPECS[targetPath];
    const paymentHeader = request.headers.get("payment-signature") || request.headers.get("x-payment");
    if (!paymentHeader) return buildPaymentRequiredResponse(request, cfg, spec, "Payment required for MCP tool " + toolName);
    const reqs = buildPaymentRequirements(cfg, spec);
    const verification = await verifyAndSettleWithFacilitator(cfg, paymentHeader, reqs);
    if (!verification.ok) return buildPaymentRequiredResponse(request, cfg, spec, verification.reason);
    try {
      const data = await runToolByPath(targetPath, toolArgs, origin, cfg);
      const settlement = await verification.settle();
      if (!settlement?.success) return buildPaymentRequiredResponse(request, cfg, spec, settlement?.errorReason || "Payment settlement failed.");
      console.log(JSON.stringify({ level: "info", event: "mcp_x402_paid_success", tool: toolName, amount: spec.amount, tx: settlement.transaction || null }));
      const sh = toBase64Utf8(JSON.stringify(settlement));
      return jsonResponse({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data } }, 200, { "PAYMENT-RESPONSE": sh, "X-PAYMENT-RESPONSE": sh }, true);
    } catch (err) {
      const status = err?.statusCode || 502;
      return jsonResponse({ jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: err?.statusCode ? err.message : "Upstream error" }] } }, status >= 500 ? 502 : 400);
    }
  }
  return jsonResponse({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + method } }, 200);
}
export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return withSecurityHeaders(new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST, DELETE, HEAD, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Mcp-Session-Id", "Access-Control-Max-Age": "86400" } }), { isApi: true });
    let cfg; try { cfg = getConfig(env); } catch (err) { console.error(JSON.stringify({ level: "error", event: "config_error", message: String(err.message) })); return jsonResponse({ error: "Server misconfiguration" }, 500); }
    const url = new URL(request.url), origin = url.origin, path = url.pathname.replace(/\/+$/, "") || "/";
    const isHead = request.method === "HEAD";
    const maybeHead = resp => isHead ? new Response(null, { status: resp.status, statusText: resp.statusText, headers: resp.headers }) : resp;
    if (request.method === "GET" || isHead) {
      if (path === "/") return maybeHead(withSecurityHeaders(new Response(buildLandingHtml(origin, cfg), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }), { isHtml: true }));
      if (path === "/favicon.svg" || path === "/favicon.ico") return maybeHead(withSecurityHeaders(new Response(FAVICON_SVG, { status: 200, headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } }), { isApi: false }));
      if (path === "/health") return maybeHead(jsonResponse({ status: "ok", version: "3.4.4", endpoints: Object.keys(ROUTE_SPECS), mcp: origin + "/mcp", agent_card: origin + "/.well-known/agent-card.json", network: cfg.network, asset: cfg.asset, pay_to: cfg.payTo, x402_enabled: true }, 200, {}, false));
      if (path === "/.well-known/402index-verify.txt") return maybeHead(withSecurityHeaders(new Response(FOUR02_INDEX_VERIFY_HASH, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } }), { isApi: false }));
      if (path === "/.well-known/security.txt") return maybeHead(withSecurityHeaders(new Response("Contact: https://github.com/BreezeKitten/x402-agent-toolkit/security/advisories\nCanonical: " + origin + "/.well-known/security.txt\nPolicy: https://github.com/BreezeKitten/x402-agent-toolkit\nExpires: 2027-12-31T23:59:59Z\n", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } }), { isApi: false }));
      if (path === "/skill.md" || path === "/SKILL.md") return maybeHead(withSecurityHeaders(new Response("---\nname: x402-agent-toolkit\ndescription: Pay-per-call Base Mainnet USDC x402 v2 + Streamable HTTP MCP intelligence & security tools (TWSE financials, institutional flows, 24-company Taiwan AI supply chain, Polymarket/Kalshi/DEX arb signals, Safe-Fetch prompt-injection firewall, MCP tool-poisoning scanner).\n---\n\n" + buildLlmsTxt(origin, cfg), { status: 200, headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } }), { isApi: false }));
      if (path === "/.well-known/mcp.json" || path === "/.well-known/mcp/server-card.json") return maybeHead(jsonResponse({ name: "x402-agent-toolkit", version: "3.4.2", description: "Open-source pay-per-call Streamable HTTP MCP server on Base Mainnet USDC (14 intelligence & security tools; initialize and tools/list are free, tools/call gated by x402 v2).", protocolVersion: "2025-03-26", transport: "streamable-http", endpoint: origin + "/mcp", authentication: { type: "x402", discovery: "none", network: cfg.network, asset: cfg.asset, payTo: cfg.payTo }, toolsCount: Object.keys(TOOL_TO_PATH).length, tools: Object.keys(TOOL_TO_PATH), documentationUrl: origin + "/openapi.json", repository: "https://github.com/BreezeKitten/x402-agent-toolkit" }, 200, {}, false));
      if (path === "/.well-known/agent-card.json" || path === "/.well-known/agent.json") return maybeHead(jsonResponse(buildAgentCard(origin, cfg), 200, {}, false));
      if (path === "/llms.txt") return maybeHead(withSecurityHeaders(new Response(buildLlmsTxt(origin, cfg), { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } }), { isApi: false }));
      if (path === "/llms-full.txt") return maybeHead(withSecurityHeaders(new Response(buildLlmsFullTxt(origin, cfg), { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } }), { isApi: false }));
      if (path === "/robots.txt") return maybeHead(withSecurityHeaders(new Response("User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } }), { isApi: false }));
      if (path === "/sitemap.xml") { const urls = ["/", "/llms.txt", "/llms-full.txt", "/skill.md", "/openapi.json", "/.well-known/x402", "/.well-known/agent-card.json", "/.well-known/mcp.json", "/mcp"]; const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map(u => "<url><loc>" + escapeHtml(origin + u) + "</loc></url>").join("") + "</urlset>"; return maybeHead(withSecurityHeaders(new Response(xml, { status: 200, headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } }), { isApi: false })); }
      if (path === "/.well-known/x402" || path === "/.well-known/x402.json") return maybeHead(jsonResponse(buildDiscoveryManifest(origin, cfg), 200, {}, false));
      if (path === "/discovery/resources") { const m = buildDiscoveryManifest(origin, cfg); return maybeHead(jsonResponse({ x402Version: 2, items: m.resources }, 200, {}, false)); }
      if (path === "/openapi.json") return maybeHead(jsonResponse(buildOpenApiSpec(origin, cfg), 200, {}, false));
    }
    if ((path === "/mcp" || path === "/") && request.method === "POST") return await handleMcpRequest(request, cfg);
    if ((path === "/mcp" || path === "/") && request.method === "DELETE") return withSecurityHeaders(new Response(null, { status: 204 }), { isApi: true });
    if (path === "/mcp" && (request.method === "GET" || isHead)) return maybeHead(jsonResponse({ protocol: "mcp-streamable-http", version: "2025-03-26", server: "x402-agent-toolkit", hint: "Send JSON-RPC 2.0 POST requests (initialize, tools/list free; tools/call via x402)." }, 200, {}, false));
    const spec = ROUTE_SPECS[path]; if (!spec || (request.method !== "GET" && request.method !== "POST" && !isHead)) return jsonResponse({ error: "Not found" }, 404);
    if (isHead) return maybeHead(buildPaymentRequiredResponse(request, cfg, spec, "Payment required"));
    const paymentHeader = request.headers.get("payment-signature") || request.headers.get("x-payment");
    if (!paymentHeader) return buildPaymentRequiredResponse(request, cfg, spec, "Payment required");
    const requirements = buildPaymentRequirements(cfg, spec);
    const verification = await verifyAndSettleWithFacilitator(cfg, paymentHeader, requirements);
    if (!verification.ok) { console.warn(JSON.stringify({ level: "warn", event: "x402_verify_failed", path, reason: verification.reason })); return buildPaymentRequiredResponse(request, cfg, spec, verification.reason); }
    try {
      const params = await extractParams(request, url);
      const result = await runToolByPath(path, params, origin, cfg);
      const settlement = await verification.settle();
      if (!settlement?.success) { console.error(JSON.stringify({ level: "error", event: "x402_settle_failed", path, reason: settlement?.errorReason })); return buildPaymentRequiredResponse(request, cfg, spec, settlement?.errorReason || "Payment settlement failed."); }
      console.log(JSON.stringify({ level: "info", event: "x402_paid_success", path, amount: spec.amount, tx: settlement.transaction || null }));
      const sh = toBase64Utf8(JSON.stringify(settlement));
      return jsonResponse(result, 200, { "PAYMENT-RESPONSE": sh, "X-PAYMENT-RESPONSE": sh }, true);
    } catch (err) {
      const status = err?.statusCode || (err?.name === "TimeoutError" ? 504 : 502);
      const detail = err?.statusCode ? err.message : status === 504 ? "Upstream request timed out." : "Failed to process upstream target.";
      console.error(JSON.stringify({ level: "error", event: "handler_error", path, status, message: String(err?.message || err) }));
      return jsonResponse({ detail }, status);
    }
  }
};