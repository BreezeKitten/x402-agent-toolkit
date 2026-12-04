/**
 * x402 Agent Toolkit v2.0 — Cloudflare Worker (Zero-dependency ES Module)
 *
 * 6 Paid x402 v2 endpoints settling USDC on Base Mainnet (eip155:8453):
 *   1. /api/tw-stock-intel     ($0.020) — Taiwan TWSE official quotes, valuation, monthly revenue & disclosures
 *   2. /api/market-signals     ($0.025) — Polymarket Gamma+CLOB orderbook/spread signals & Multi-DEX arb scanner
 *   3. /api/deep-extract       ($0.015) — Structured HTML tables, SPA JSON hydration (__NEXT_DATA__/JSON-LD) & Markdown
 *   4. /api/token-check        ($0.005) — DexScreener liquidity + GoPlus contract security risk score
 *   5. /api/site-intel         ($0.003) — Security headers audit, metadata, tech hints, robots.txt & llms.txt
 *   6. /api/web-to-markdown    ($0.002) — Clean LLM-ready Markdown + metadata & links
 */

const DEFAULT_PAY_TO = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417";
const DEFAULT_NETWORK = "eip155:8453";
const DEFAULT_FACILITATOR = "https://facilitator.payai.network";

const USDC_ASSETS = {
  "eip155:8453": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
  "eip155:84532": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
};

const MAX_REQUEST_BODY_BYTES = 32 * 1024;
const MAX_UPSTREAM_BYTES = 1024 * 1024;
const MAX_TWSE_BYTES = 3 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 9000;
const MAX_REDIRECTS = 3;
const USER_AGENT = "x402-agent-toolkit/2.0 (+https://x402.org)";

const EVM_ADDR_RE = /^0x[a-fA-F0-9]{40}$/;
const SOL_ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const TW_CODE_RE = /^[0-9A-Za-z]{4,6}$/;

const BLOCKED_HOSTS = new Set([
  "localhost", "localhost.localdomain", "ip6-localhost", "ip6-loopback",
  "metadata.google.internal", "metadata.goog", "metadata", "instance-data",
]);
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa", ".localdomain"];

const GOPLUS_CHAIN_IDS = {
  base: "8453", ethereum: "1", arbitrum: "42161",
  optimism: "10", polygon: "137", bsc: "56", avalanche: "43114",
};

const SECURITY_HEADER_WEIGHTS = {
  "strict-transport-security": 25,
  "content-security-policy": 25,
  "x-content-type-options": 15,
  "x-frame-options": 15,
  "referrer-policy": 10,
  "permissions-policy": 10,
};

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f172a"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#38bdf8" font-family="system-ui,sans-serif" font-weight="700" font-size="24">402</text></svg>`;

const ROUTE_SPECS = {
  "/api/tw-stock-intel": {
    amount: "20000",
    priceLabel: "$0.02",
    serviceName: "Taiwan Stock Exchange (TWSE) Financial & Disclosure Intelligence",
    description: "Structured English-keyed Taiwan listed company intelligence from official TWSE OpenAPI: daily OHLCV, P/E, dividend yield, P/B, monthly revenue YoY/MoM growth, and material disclosures (or quantitative market screeners).",
    tags: ["taiwan", "asia", "equities", "twse", "finance", "quant", "tsmc"],
    exampleInput: { code: "2330" },
    inputSchema: {
      properties: {
        code: { type: "string", description: "Taiwan stock ticker code (e.g. 2330 for TSMC, 2454 for MediaTek). Omit to run a screener." },
        screener: { type: "string", enum: ["top_revenue_yoy", "top_dividend", "top_volume", "latest_disclosures"], description: "Market-wide screener mode when code is omitted." },
        limit: { type: "integer", default: 10, description: "Number of items for screener mode (1-30)." },
      },
    },
    outputExample: {
      mode: "ticker",
      code: "2330",
      name: "台積電",
      industry: "半導體業",
      quote: { date: "2026-12-03", close: 2315, change: 5, volume_shares: 25137280 },
      valuation: { pe_ratio: 23.56, dividend_yield_pct: 0.95, pb_ratio: 8.58 },
      monthly_revenue: { period: "2026-10", revenue_ntd_k: 586890319, mom_pct: 14.66, yoy_pct: 59.71 },
    },
  },
  "/api/market-signals": {
    amount: "25000",
    priceLabel: "$0.025",
    serviceName: "Prediction Market & Multi-DEX Cross-Source Signal Scanner",
    description: "Cross-source quantitative signals for trading agents: (1) Polymarket Gamma + live CLOB orderbook spread, depth imbalance, YES+NO mispricing & breakout turnover; (2) Multi-DEX cross-pool price spread & arbitrage feasibility with GoPlus safety.",
    tags: ["polymarket", "prediction-market", "arbitrage", "defi", "trading", "signals", "clob"],
    exampleInput: { mode: "polymarket", limit: 8 },
    inputSchema: {
      properties: {
        mode: { type: "string", enum: ["polymarket", "dex_arb"], default: "polymarket", description: "Signal engine mode." },
        query: { type: "string", description: "Optional keyword filter for Polymarket markets (e.g. bitcoin, fed, election)." },
        limit: { type: "integer", default: 8, description: "Max markets to analyze with live CLOB orderbooks (1-15)." },
        address: { type: "string", description: "Token contract address (required for mode=dex_arb)." },
        chain: { type: "string", default: "base", description: "Chain name for mode=dex_arb (base, ethereum, solana, arbitrum, etc.)." },
      },
    },
    outputExample: {
      mode: "polymarket",
      analyzed_count: 8,
      signals: [{ question: "Will BTC reach ...", yes_price: 0.62, no_price: 0.39, spread_bps: 120, orderbook_imbalance: 0.34, turnover_ratio: 2.1, signal_tags: ["high_turnover_breakout"] }],
    },
  },
  "/api/deep-extract": {
    amount: "15000",
    priceLabel: "$0.015",
    serviceName: "Deep Structured Web, HTML Table & SPA State Extractor",
    description: "Heavy-duty extraction for AI agents: parses all HTML tables into typed JSON objects/rows, extracts hidden SPA hydration JSON (__NEXT_DATA__, JSON-LD, embedded data islands), heading outline, OpenGraph metadata, and clean Markdown.",
    tags: ["scraping", "tables", "json", "nextjs", "structured-data", "extraction"],
    exampleInput: { url: "https://example.com" },
    inputSchema: {
      properties: {
        url: { type: "string", description: "Public http(s) URL to extract structured tables, SPA JSON & Markdown from." },
        max_tables: { type: "integer", default: 10, description: "Max HTML tables to parse (1-25)." },
        include_markdown: { type: "boolean", default: true },
      },
      required: ["url"],
    },
    outputExample: {
      final_url: "https://example.com",
      title: "Example",
      tables_count: 1,
      tables: [{ caption: "", headers: ["Col1", "Col2"], rows: [{ Col1: "A", Col2: "B" }] }],
      embedded_data: { json_ld: [], next_data_present: false },
    },
  },
  "/api/web-to-markdown": {
    amount: "2000",
    priceLabel: "$0.002",
    serviceName: "Web-to-Markdown Converter",
    description: "Convert any public web page into clean, LLM-ready Markdown + metadata & links.",
    tags: ["web", "markdown", "scraping", "llm", "reader"],
    exampleInput: { url: "https://example.com" },
    inputSchema: {
      properties: {
        url: { type: "string", description: "Public http(s) URL to convert to Markdown" },
        max_chars: { type: "integer", default: 25000 },
        include_links: { type: "boolean", default: true },
      },
      required: ["url"],
    },
    outputExample: { url: "https://example.com", title: "Example Domain", word_count: 25, estimated_tokens: 40, markdown: "# Example Domain", links: [] },
  },
  "/api/token-check": {
    amount: "5000",
    priceLabel: "$0.005",
    serviceName: "On-Chain Token Risk & Market Check",
    description: "Aggregate DexScreener liquidity/volume and GoPlus contract security into a 0-100 risk report.",
    tags: ["crypto", "base", "solana", "defi", "security", "token"],
    exampleInput: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", chain: "base" },
    inputSchema: {
      properties: {
        address: { type: "string", description: "Token contract address (0x... or Solana Base58)" },
        chain: { type: "string", default: "base" },
      },
      required: ["address"],
    },
    outputExample: { address: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", chain: "base", risk_score: 0, risk_level: "low", risk_flags: [] },
  },
  "/api/site-intel": {
    amount: "3000",
    priceLabel: "$0.003",
    serviceName: "Website Security & AI-Readiness Inspector",
    description: "Audit HTTP security headers, metadata, OpenGraph, tech stack hints, robots.txt, and llms.txt.",
    tags: ["security", "seo", "web", "recon", "llms-txt"],
    exampleInput: { url: "https://example.com" },
    inputSchema: {
      properties: { url: { type: "string", description: "Public domain or URL to inspect" } },
      required: ["url"],
    },
    outputExample: { final_url: "https://example.com", https: true, security_headers: { score: 75, missing: ["permissions-policy"] } },
  },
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

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function toNum(v, fallback = null) {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : fallback;
}

function rocDateToIso(roc) {
  const s = String(roc || "").trim().replace(/\//g, "");
  if (/^\d{7}$/.test(s)) {
    const y = Number(s.slice(0, 3)) + 1911;
    return `${y}-${s.slice(3, 5)}-${s.slice(5, 7)}`;
  }
  if (/^\d{5}$/.test(s)) {
    const y = Number(s.slice(0, 3)) + 1911;
    return `${y}-${s.slice(3, 5)}`;
  }
  return s || null;
}

function withSecurityHeaders(resp, { isApi = false, isHtml = false } = {}) {
  const headers = new Headers(resp.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Expose-Headers", "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE");
  if (isApi) headers.set("Cache-Control", "no-store");
  if (isHtml) headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
}

function jsonResponse(data, status = 200, extraHeaders = {}, isApi = true) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
  return withSecurityHeaders(new Response(JSON.stringify(data), { status, headers }), { isApi });
}

async function readStreamWithLimit(stream, maxBytes) {
  if (!stream) return new Uint8Array(0);
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        const err = new Error("Payload exceeded size limit.");
        err.statusCode = 413;
        throw err;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return merged;
}

async function fetchJsonSafe(url, { maxBytes = MAX_TWSE_BYTES, timeoutMs = FETCH_TIMEOUT_MS, cacheTtl = 0 } = {}) {
  const opts = {
    method: "GET",
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (cacheTtl > 0) opts.cf = { cacheTtl, cacheEverything: true };
  const resp = await fetch(url, opts);
  if (!resp.ok) return null;
  const bytes = await readStreamWithLimit(resp.body, maxBytes);
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
  } catch {
    return null;
  }
}

function isPrivateOrReservedIPv4(host) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isBlockedIPv6(host) {
  if (!host.includes(":")) return false;
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (h === "::1" || h === "::" || h.startsWith("fe80:") || h.startsWith("fc") || h.startsWith("fd")) return true;
  if (h.startsWith("::ffff:")) {
    const v4 = h.slice(7);
    return isPrivateOrReservedIPv4(v4) || v4.includes(":");
  }
  return false;
}

function validatePublicUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed || trimmed.length > 2048) { const e = new Error("URL is empty or exceeds 2048 chars."); e.statusCode = 400; throw e; }
  let u;
  try { u = new URL(trimmed); } catch { const e = new Error("Invalid URL format."); e.statusCode = 400; throw e; }
  if (u.protocol !== "http:" && u.protocol !== "https:") { const e = new Error("Only http:// and https:// URLs are allowed."); e.statusCode = 400; throw e; }
  if (u.username || u.password) { const e = new Error("Embedded credentials are not allowed."); e.statusCode = 400; throw e; }
  const host = u.hostname.toLowerCase().replace(/\.+$/, "");
  if (!host || BLOCKED_HOSTS.has(host) || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) { const e = new Error("Host is blocked."); e.statusCode = 400; throw e; }
  if (/^\d+$/.test(host) || host.startsWith("0x") || /^0\d+\./.test(host)) { const e = new Error("Obfuscated IP hostnames are not allowed."); e.statusCode = 400; throw e; }
  if (isPrivateOrReservedIPv4(host) || isBlockedIPv6(host)) { const e = new Error("Non-public IP addresses are blocked."); e.statusCode = 400; throw e; }
  if (u.port && !["80", "443", "8080", "8443"].includes(u.port)) { const e = new Error("Port is not allowed."); e.statusCode = 400; throw e; }
  return u.toString();
}

async function safeFetch(rawUrl, { maxBytes = MAX_UPSTREAM_BYTES, timeoutMs = FETCH_TIMEOUT_MS, accept = "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" } = {}) {
  let currentUrl = validatePublicUrl(rawUrl);
  const redirectChain = [];
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const resp = await fetch(currentUrl, { method: "GET", redirect: "manual", headers: { "User-Agent": USER_AGENT, Accept: accept }, signal: AbortSignal.timeout(timeoutMs) });
    if ([301, 302, 303, 307, 308].includes(resp.status)) {
      const loc = resp.headers.get("location");
      if (!loc || hop >= MAX_REDIRECTS) { const e = new Error("Invalid or excessive redirects."); e.statusCode = 400; throw e; }
      currentUrl = validatePublicUrl(new URL(loc, currentUrl).toString());
      redirectChain.push(currentUrl);
      continue;
    }
    const cl = resp.headers.get("content-length");
    if (cl && /^\d+$/.test(cl) && Number(cl) > maxBytes) { const e = new Error("Response exceeds size limit."); e.statusCode = 413; throw e; }
    const bytes = await readStreamWithLimit(resp.body, maxBytes);
    const headers = {};
    for (const [k, v] of resp.headers.entries()) headers[k.toLowerCase()] = v;
    return { requestedUrl: rawUrl, finalUrl: currentUrl, status: resp.status, headers, bytes, redirectChain };
  }
  const e = new Error("Too many redirects."); e.statusCode = 400; throw e;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripTagsText(s) {
  return decodeHtmlEntities(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function htmlToCleanMarkdown(html, finalUrl, includeLinks) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTagsText(titleMatch[1]) : "";
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]).trim() : "";
  const links = [];
  if (includeLinks) {
    const seen = new Set();
    const linkRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = linkRe.exec(html)) !== null && links.length < 30) {
      const href = m[1].trim();
      if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) continue;
      let abs;
      try { abs = new URL(href, finalUrl).toString(); } catch { continue; }
      if ((!abs.startsWith("http://") && !abs.startsWith("https://")) || seen.has(abs)) continue;
      seen.add(abs);
      links.push({ text: stripTagsText(m[2]).slice(0, 120), href: abs });
    }
  }
  let body = html;
  const articleMatch = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (articleMatch) body = articleMatch[1];
  else if (mainMatch) body = mainMatch[1];
  else if (bodyMatch) body = bodyMatch[1];
  body = body.replace(/<(script|style|noscript|iframe|svg|canvas|template|nav|footer|aside|form|button|select|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  let md = body
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n\n")
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n\n")
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n\n")
    .replace(/<h[4-6]\b[^>]*>([\s\S]*?)<\/h[4-6]>/gi, "\n#### $1\n\n")
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|blockquote|tr|pre)>/gi, "\n\n")
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<[^>]+>/g, "");
  md = decodeHtmlEntities(md).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, description, markdown: md, links };
}

/* ==================== NEW HIGH-VALUE ENDPOINT 1: /api/tw-stock-intel ==================== */

async function handleTwStockIntel(params) {
  const rawCode = String(params.code || "").trim().toUpperCase();
  const screener = String(params.screener || (rawCode ? "" : "top_revenue_yoy")).trim().toLowerCase();
  const limit = Math.max(1, Math.min(30, Number(params.limit || 10)));

  if (rawCode && !TW_CODE_RE.test(rawCode)) {
    const e = new Error("Invalid Taiwan stock code (expected 4-6 alphanumeric chars, e.g. 2330).");
    e.statusCode = 400;
    throw e;
  }

  const allowedScreeners = new Set(["", "top_revenue_yoy", "top_dividend", "top_volume", "latest_disclosures"]);
  if (!allowedScreeners.has(screener)) {
    const e = new Error("Invalid screener. Allowed: top_revenue_yoy, top_dividend, top_volume, latest_disclosures.");
    e.statusCode = 400;
    throw e;
  }

  const [dayList, valList, revList, newsList] = await Promise.all([
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL", { cacheTtl: 300 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap05_L", { cacheTtl: 600 }),
    fetchJsonSafe("https://openapi.twse.com.tw/v1/opendata/t187ap04_L", { cacheTtl: 180 }),
  ]);

  const formatNews = (n) => ({
    code: String(n["公司代號"] || "").trim(),
    name: String(n["公司名稱"] || "").trim(),
    announced_date: rocDateToIso(n["發言日期"]),
    announced_time: String(n["發言時間"] || "").trim(),
    subject: String(n["主旨 "] || n["主旨"] || "").replace(/\r?\n/g, " ").trim(),
    clause: String(n["符合條款"] || "").trim(),
    summary: String(n["說明"] || "").replace(/\r?\n/g, " ").trim().slice(0, 600),
  });

  if (rawCode) {
    const day = Array.isArray(dayList) ? dayList.find((x) => String(x.Code || "").trim() === rawCode) : null;
    const val = Array.isArray(valList) ? valList.find((x) => String(x.Code || "").trim() === rawCode) : null;
    const rev = Array.isArray(revList) ? revList.find((x) => String(x["公司代號"] || "").trim() === rawCode) : null;
    const disclosures = Array.isArray(newsList)
      ? newsList.filter((x) => String(x["公司代號"] || "").trim() === rawCode).slice(0, 5).map(formatNews)
      : [];

    if (!day && !val && !rev && !disclosures.length) {
      const e = new Error(`TWSE listed ticker '${rawCode}' not found (note: covers TWSE listed stocks, not OTC/TPEx).`);
      e.statusCode = 404;
      throw e;
    }

    return {
      mode: "ticker",
      exchange: "TWSE",
      currency: "TWD",
      code: rawCode,
      name: (day?.Name || val?.Name || rev?.["公司名稱"] || "").trim(),
      industry: rev ? String(rev["產業別"] || "").trim() : null,
      quote: day ? {
        date: rocDateToIso(day.Date),
        open: toNum(day.OpeningPrice),
        high: toNum(day.HighestPrice),
        low: toNum(day.LowestPrice),
        close: toNum(day.ClosingPrice),
        change: toNum(day.Change),
        volume_shares: toNum(day.TradeVolume),
        turnover_ntd: toNum(day.TradeValue),
        transactions: toNum(day.Transaction),
      } : null,
      valuation: val ? {
        date: rocDateToIso(val.Date),
        pe_ratio: toNum(val.PEratio),
        dividend_yield_pct: toNum(val.DividendYield),
        pb_ratio: toNum(val.PBratio),
      } : null,
      monthly_revenue: rev ? {
        period: rocDateToIso(rev["資料年月"]),
        revenue_ntd_k: toNum(rev["營業收入-當月營收"]),
        prev_month_ntd_k: toNum(rev["營業收入-上月營收"]),
        prev_year_month_ntd_k: toNum(rev["營業收入-去年當月營收"]),
        mom_pct: toNum(rev["營業收入-上月比較增減(%)"]),
        yoy_pct: toNum(rev["營業收入-去年同月增減(%)"]),
        ytd_revenue_ntd_k: toNum(rev["累計營業收入-當月累計營收"]),
        ytd_yoy_pct: toNum(rev["累計營業收入-前期比較增減(%)"]),
        note: String(rev["備註"] || "").trim() || null,
      } : null,
      recent_disclosures: disclosures,
      fetched_at: new Date().toISOString(),
    };
  }

  // Screener modes
  const dayByCode = new Map((Array.isArray(dayList) ? dayList : []).map((d) => [String(d.Code || "").trim(), d]));
  const valByCode = new Map((Array.isArray(valList) ? valList : []).map((v) => [String(v.Code || "").trim(), v]));
  let items = [];

  if (screener === "latest_disclosures") {
    items = (Array.isArray(newsList) ? newsList : []).slice(0, limit).map(formatNews);
  } else if (screener === "top_revenue_yoy") {
    items = (Array.isArray(revList) ? revList : [])
      .map((r) => {
        const code = String(r["公司代號"] || "").trim();
        const yoy = toNum(r["營業收入-去年同月增減(%)"]);
        const revK = toNum(r["營業收入-當月營收"], 0);
        const day = dayByCode.get(code);
        const val = valByCode.get(code);
        return {
          code,
          name: String(r["公司名稱"] || "").trim(),
          industry: String(r["產業別"] || "").trim(),
          period: rocDateToIso(r["資料年月"]),
          revenue_ntd_k: revK,
          yoy_pct: yoy,
          mom_pct: toNum(r["營業收入-上月比較增減(%)"]),
          close: day ? toNum(day.ClosingPrice) : null,
          pe_ratio: val ? toNum(val.PEratio) : null,
        };
      })
      .filter((x) => x.yoy_pct !== null && x.revenue_ntd_k >= 100000)
      .sort((a, b) => b.yoy_pct - a.yoy_pct)
      .slice(0, limit);
  } else if (screener === "top_dividend") {
    items = (Array.isArray(valList) ? valList : [])
      .map((v) => {
        const code = String(v.Code || "").trim();
        const dy = toNum(v.DividendYield);
        const day = dayByCode.get(code);
        return {
          code,
          name: String(v.Name || "").trim(),
          dividend_yield_pct: dy,
          pe_ratio: toNum(v.PEratio),
          pb_ratio: toNum(v.PBratio),
          close: day ? toNum(day.ClosingPrice) : null,
          volume_shares: day ? toNum(day.TradeVolume) : null,
        };
      })
      .filter((x) => x.dividend_yield_pct !== null && x.dividend_yield_pct > 0 && x.dividend_yield_pct < 35)
      .sort((a, b) => b.dividend_yield_pct - a.dividend_yield_pct)
      .slice(0, limit);
  } else if (screener === "top_volume") {
    items = (Array.isArray(dayList) ? dayList : [])
      .map((d) => {
        const code = String(d.Code || "").trim();
        const val = valByCode.get(code);
        return {
          code,
          name: String(d.Name || "").trim(),
          date: rocDateToIso(d.Date),
          close: toNum(d.ClosingPrice),
          change: toNum(d.Change),
          volume_shares: toNum(d.TradeVolume, 0),
          turnover_ntd: toNum(d.TradeValue, 0),
          pe_ratio: val ? toNum(val.PEratio) : null,
        };
      })
      .sort((a, b) => b.turnover_ntd - a.turnover_ntd)
      .slice(0, limit);
  }

  return {
    mode: "screener",
    exchange: "TWSE",
    currency: "TWD",
    screener,
    count: items.length,
    items,
    fetched_at: new Date().toISOString(),
  };
}

/* ==================== NEW HIGH-VALUE ENDPOINT 2: /api/market-signals ==================== */

function parseJsonArrayField(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try { const p = JSON.parse(val); return Array.isArray(p) ? p : []; } catch { return []; }
  }
  return [];
}

async function handleMarketSignals(params) {
  const mode = String(params.mode || "polymarket").trim().toLowerCase();
  if (mode !== "polymarket" && mode !== "dex_arb") {
    const e = new Error("Unsupported mode. Allowed: polymarket, dex_arb.");
    e.statusCode = 400;
    throw e;
  }

  if (mode === "dex_arb") {
    const chain = String(params.chain || "base").trim().toLowerCase();
    if (chain !== "solana" && !GOPLUS_CHAIN_IDS[chain]) { const e = new Error("Unsupported chain."); e.statusCode = 400; throw e; }
    let address = String(params.address || "").trim();
    if (chain === "solana") {
      if (!SOL_ADDR_RE.test(address)) { const e = new Error("Invalid Solana address."); e.statusCode = 400; throw e; }
    } else {
      if (!EVM_ADDR_RE.test(address)) { const e = new Error("Invalid EVM address."); e.statusCode = 400; throw e; }
      address = address.toLowerCase();
    }
    const dexData = await fetchJsonSafe(`https://api.dexscreener.com/latest/dex/tokens/${address}`, { maxBytes: MAX_UPSTREAM_BYTES });
    const allPairs = Array.isArray(dexData?.pairs) ? dexData.pairs : [];
    const chainPairs = allPairs.filter((p) => String(p.chainId || "").toLowerCase() === chain && toNum(p.priceUsd, 0) > 0 && toNum(p.liquidity?.usd, 0) >= 1000);
    chainPairs.sort((a, b) => toNum(a.priceUsd, 0) - toNum(b.priceUsd, 0));

    if (chainPairs.length < 2) {
      return {
        mode: "dex_arb",
        address,
        chain,
        pools_analyzed: chainPairs.length,
        arbitrage_detected: false,
        note: "Need at least 2 liquid pools (>= $1,000 USD) on the same chain to compute cross-DEX spread.",
        pools: chainPairs.map((p) => ({ dex: p.dexId, pair: p.pairAddress, price_usd: toNum(p.priceUsd), liquidity_usd: toNum(p.liquidity?.usd) })),
        checked_at: new Date().toISOString(),
      };
    }

    const cheapest = chainPairs[0];
    const richest = chainPairs[chainPairs.length - 1];
    const lowP = toNum(cheapest.priceUsd, 0);
    const highP = toNum(richest.priceUsd, 0);
    const spreadBps = lowP > 0 ? Math.round(((highP - lowP) / lowP) * 10000) : 0;
    const minLiq = Math.min(toNum(cheapest.liquidity?.usd, 0), toNum(richest.liquidity?.usd, 0));
    const estFeeBps = 60; // ~0.3% x 2 swaps
    const netEdgeBps = spreadBps - estFeeBps;

    return {
      mode: "dex_arb",
      address,
      chain,
      symbol: cheapest.baseToken?.symbol || null,
      pools_analyzed: chainPairs.length,
      gross_spread_bps: spreadBps,
      estimated_swap_fee_bps: estFeeBps,
      net_edge_bps: netEdgeBps,
      arbitrage_feasible: netEdgeBps > 15 && minLiq >= 5000,
      bottleneck_liquidity_usd: minLiq,
      buy_pool: { dex: cheapest.dexId, pair: cheapest.pairAddress, price_usd: lowP, liquidity_usd: toNum(cheapest.liquidity?.usd) },
      sell_pool: { dex: richest.dexId, pair: richest.pairAddress, price_usd: highP, liquidity_usd: toNum(richest.liquidity?.usd) },
      all_pools: chainPairs.slice(0, 10).map((p) => ({ dex: p.dexId, pair: p.pairAddress, price_usd: toNum(p.priceUsd), liquidity_usd: toNum(p.liquidity?.usd), volume_24h: toNum(p.volume?.h24) })),
      checked_at: new Date().toISOString(),
    };
  }

  // mode === "polymarket"
  const query = String(params.query || "").trim().toLowerCase().slice(0, 100);
  const limit = Math.max(1, Math.min(12, Number(params.limit || 8)));
  const markets = await fetchJsonSafe(
    "https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=60&order=volume24hr&ascending=false",
    { maxBytes: 2 * 1024 * 1024, cacheTtl: 30 }
  );

  if (!Array.isArray(markets)) {
    const e = new Error("Failed to fetch active Polymarket markets.");
    e.statusCode = 502;
    throw e;
  }

  let filtered = markets.filter((m) => m.enableOrderBook !== false && toNum(m.volume24hr, 0) > 0);
  if (query) {
    filtered = filtered.filter((m) => `${m.question || ""} ${m.slug || ""} ${m.category || ""}`.toLowerCase().includes(query));
  }
  const topMarkets = filtered.slice(0, limit);

  // Fetch live CLOB orderbooks in parallel for the top markets
  const analyzed = await Promise.all(
    topMarkets.map(async (m) => {
      const prices = parseJsonArrayField(m.outcomePrices).map((x) => toNum(x, null));
      const tokenIds = parseJsonArrayField(m.clobTokenIds);
      const yesPrice = prices[0] ?? null;
      const noPrice = prices[1] ?? null;
      const probSum = yesPrice !== null && noPrice !== null ? Number((yesPrice + noPrice).toFixed(4)) : null;
      const sumDeviationBps = probSum !== null ? Math.round(Math.abs(probSum - 1) * 10000) : null;
      const vol24h = toNum(m.volume24hr, 0);
      const liq = toNum(m.liquidityNum ?? m.liquidity, 0);
      const turnoverRatio = liq > 0 ? Number((vol24h / liq).toFixed(3)) : null;

      let clob = null;
      if (tokenIds[0]) {
        const book = await fetchJsonSafe(`https://clob.polymarket.com/book?token_id=${encodeURIComponent(tokenIds[0])}`, { maxBytes: 512 * 1024, timeoutMs: 4500 });
        if (book && Array.isArray(book.bids) && Array.isArray(book.asks)) {
          const bids = book.bids.map((b) => ({ p: toNum(b.price, 0), s: toNum(b.size, 0) })).filter((b) => b.p > 0).sort((a, b) => b.p - a.p);
          const asks = book.asks.map((a) => ({ p: toNum(a.price, 0), s: toNum(a.size, 0) })).filter((a) => a.p > 0).sort((a, b) => a.p - b.p);
          const bestBid = bids[0]?.p ?? null;
          const bestAsk = asks[0]?.p ?? null;
          const mid = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null;
          const spreadBps = mid && mid > 0 ? Math.round(((bestAsk - bestBid) / mid) * 10000) : null;
          const bidDepthUsd = Number(bids.slice(0, 5).reduce((acc, b) => acc + b.p * b.s, 0).toFixed(2));
          const askDepthUsd = Number(asks.slice(0, 5).reduce((acc, a) => acc + a.p * a.s, 0).toFixed(2));
          const denom = bidDepthUsd + askDepthUsd;
          const imbalance = denom > 0 ? Number(((bidDepthUsd - askDepthUsd) / denom).toFixed(3)) : 0;
          clob = { best_bid: bestBid, best_ask: bestAsk, spread_bps: spreadBps, top5_bid_depth_usd: bidDepthUsd, top5_ask_depth_usd: askDepthUsd, orderbook_imbalance: imbalance };
        }
      }

      const signalTags = [];
      let signalStrength = 0;
      if (sumDeviationBps !== null && sumDeviationBps >= 50) { signalTags.push("yes_no_sum_mispricing"); signalStrength += 35; }
      if (turnoverRatio !== null && turnoverRatio >= 1.5) { signalTags.push("high_turnover_breakout"); signalStrength += 25; }
      if (clob?.spread_bps !== null && clob?.spread_bps >= 200) { signalTags.push("wide_market_making_spread"); signalStrength += 20; }
      if (clob && Math.abs(clob.orderbook_imbalance) >= 0.45) {
        signalTags.push(clob.orderbook_imbalance > 0 ? "strong_bid_imbalance" : "strong_ask_imbalance");
        signalStrength += 20;
      }

      return {
        id: m.id,
        slug: m.slug,
        question: m.question,
        end_date: m.endDate || null,
        yes_price: yesPrice,
        no_price: noPrice,
        yes_no_sum: probSum,
        sum_deviation_bps: sumDeviationBps,
        volume_24h_usd: Math.round(vol24h),
        liquidity_usd: Math.round(liq),
        turnover_ratio: turnoverRatio,
        clob_yes_book: clob,
        signal_strength: Math.min(100, signalStrength),
        signal_tags: signalTags,
      };
    })
  );

  analyzed.sort((a, b) => b.signal_strength - a.signal_strength || b.volume_24h_usd - a.volume_24h_usd);

  return {
    mode: "polymarket",
    query: query || null,
    analyzed_count: analyzed.length,
    signals: analyzed,
    checked_at: new Date().toISOString(),
  };
}

/* ==================== NEW HIGH-VALUE ENDPOINT 3: /api/deep-extract ==================== */

function parseHtmlTables(html, maxTables) {
  const tables = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
  let tm;
  while ((tm = tableRe.exec(html)) !== null && tables.length < maxTables) {
    const tHtml = tm[1];
    const capMatch = tHtml.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
    const caption = capMatch ? stripTagsText(capMatch[1]) : "";

    const rawRows = [];
    const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let rm;
    while ((rm = trRe.exec(tHtml)) !== null && rawRows.length < 200) {
      const cells = [];
      let isHeaderRow = true;
      const cellRe = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let cm;
      while ((cm = cellRe.exec(rm[1])) !== null) {
        if (cm[1].toLowerCase() === "td") isHeaderRow = false;
        cells.push(stripTagsText(cm[2]));
      }
      if (cells.length) rawRows.push({ isHeaderRow, cells });
    }
    if (!rawRows.length) continue;

    let headers = [];
    let bodyStart = 0;
    if (rawRows[0].isHeaderRow || rawRows.length > 1) {
      headers = rawRows[0].cells.map((h, idx) => h || `col_${idx + 1}`);
      bodyStart = 1;
    }

    const records = [];
    const matrix = [];
    for (let i = bodyStart; i < rawRows.length; i++) {
      const rowCells = rawRows[i].cells;
      matrix.push(rowCells);
      if (headers.length) {
        const obj = {};
        for (let c = 0; c < headers.length; c++) {
          obj[headers[c]] = rowCells[c] !== undefined ? rowCells[c] : "";
        }
        records.push(obj);
      }
    }

    tables.push({
      caption,
      headers,
      row_count: matrix.length,
      col_count: headers.length || (matrix[0]?.length ?? 0),
      rows: records.length ? records.slice(0, 100) : matrix.slice(0, 100),
    });
  }
  return tables;
}

function extractEmbeddedData(html) {
  const jsonLd = [];
  const ldRe = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = ldRe.exec(html)) !== null && jsonLd.length < 10) {
    try { jsonLd.push(JSON.parse(m[1].trim())); } catch { /* ignore invalid json-ld */ }
  }

  let nextData = null;
  const nextMatch = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextMatch) {
    try {
      const parsed = JSON.parse(nextMatch[1].trim());
      nextData = {
        page: parsed.page || null,
        buildId: parsed.buildId || null,
        pageProps: parsed.props?.pageProps ? JSON.parse(JSON.stringify(parsed.props.pageProps).slice(0, 40000)) : null,
      };
    } catch { nextData = { present: true, truncated: true }; }
  }

  const jsonIslands = [];
  const islandRe = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = islandRe.exec(html)) !== null && jsonIslands.length < 5) {
    if (m[0].includes("__NEXT_DATA__")) continue;
    const raw = m[1].trim();
    if (!raw || raw.length > 50000) continue;
    try { jsonIslands.push(JSON.parse(raw)); } catch { /* ignore */ }
  }

  return {
    json_ld: jsonLd,
    next_data_present: Boolean(nextMatch),
    next_data: nextData,
    json_islands_count: jsonIslands.length,
    json_islands: jsonIslands,
  };
}

function extractHeadings(html) {
  const headings = [];
  const hRe = /<(h[1-3])\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = hRe.exec(html)) !== null && headings.length < 50) {
    const text = stripTagsText(m[2]);
    if (text) headings.push({ level: m[1].toLowerCase(), text: text.slice(0, 200) });
  }
  return headings;
}

async function handleDeepExtract(params) {
  const url = params.url;
  const maxTables = Math.max(1, Math.min(25, Number(params.max_tables || 10)));
  const includeMarkdown = params.include_markdown !== false && params.include_markdown !== "false";

  const fetched = await safeFetch(url);
  const contentType = (fetched.headers["content-type"] || "text/html").split(";")[0].trim().toLowerCase();
  if (contentType && !["text/html", "application/xhtml+xml", "application/xml", "text/xml"].some((t) => contentType.startsWith(t))) {
    const e = new Error(`Unsupported content-type '${contentType}' for deep HTML extraction.`);
    e.statusCode = 400;
    throw e;
  }

  const html = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes);
  const tables = parseHtmlTables(html, maxTables);
  const embedded = extractEmbeddedData(html);
  const headings = extractHeadings(html);
  const { title, description, markdown, links } = htmlToCleanMarkdown(html, fetched.finalUrl, true);

  const openGraph = {};
  const ogRe = /<meta[^>]+property=["'](og:[^"']+)["'][^>]+content=["']([^"']*)["']/gi;
  let ogm;
  while ((ogm = ogRe.exec(html)) !== null) openGraph[ogm[1].toLowerCase()] = decodeHtmlEntities(ogm[2]).trim().slice(0, 300);

  return {
    url,
    final_url: fetched.finalUrl,
    status_code: fetched.status,
    title,
    description,
    open_graph: openGraph,
    headings,
    tables_count: tables.length,
    tables,
    embedded_data: embedded,
    links,
    markdown: includeMarkdown ? markdown.slice(0, 25000) : null,
    extracted_at: new Date().toISOString(),
  };
}

/* ==================== EXISTING 3 ENDPOINTS ==================== */

async function handleWebToMarkdown(params) {
  const url = params.url;
  const maxChars = Math.max(500, Math.min(100000, Number(params.max_chars || 25000)));
  const includeLinks = params.include_links !== false && params.include_links !== "false";
  const fetched = await safeFetch(url);
  const contentType = (fetched.headers["content-type"] || "text/html").split(";")[0].trim().toLowerCase();
  const allowed = ["text/html", "application/xhtml+xml", "text/plain", "text/markdown", "application/json", "application/xml", "text/xml"];
  if (contentType && !allowed.some((t) => contentType.startsWith(t))) { const e = new Error("Unsupported content-type."); e.statusCode = 400; throw e; }
  const rawText = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes);
  let title = "", description = "", cleaned = "", links = [];
  if (["text/plain", "text/markdown", "application/json"].includes(contentType)) {
    cleaned = rawText.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  } else {
    ({ title, description, markdown: cleaned, links } = htmlToCleanMarkdown(rawText, fetched.finalUrl, includeLinks));
  }
  const truncated = cleaned.length > maxChars;
  const markdown = cleaned.slice(0, maxChars);
  const words = markdown ? markdown.split(/\s+/).length : 0;
  return { url, final_url: fetched.finalUrl, status_code: fetched.status, content_type: contentType, title, description, word_count: words, estimated_tokens: markdown ? Math.max(1, Math.floor(markdown.length / 4)) : 0, truncated, markdown, links, fetched_at: new Date().toISOString() };
}

async function handleTokenCheck(params) {
  const chain = String(params.chain || "base").trim().toLowerCase();
  if (chain !== "solana" && !GOPLUS_CHAIN_IDS[chain]) { const e = new Error("Unsupported chain."); e.statusCode = 400; throw e; }
  let address = String(params.address || "").trim();
  if (chain === "solana") {
    if (!SOL_ADDR_RE.test(address)) { const e = new Error("Invalid Solana token mint address."); e.statusCode = 400; throw e; }
  } else {
    if (!EVM_ADDR_RE.test(address)) { const e = new Error("Invalid EVM token address."); e.statusCode = 400; throw e; }
    address = address.toLowerCase();
  }
  const dexUrl = `https://api.dexscreener.com/latest/dex/tokens/${address}`;
  const goplusUrl = chain === "solana"
    ? `https://api.gopluslabs.io/api/v1/solana/token_security?contract_addresses=${address}`
    : `https://api.gopluslabs.io/api/v1/token_security/${GOPLUS_CHAIN_IDS[chain]}?contract_addresses=${address}`;
  const [dexData, gpPayload] = await Promise.all([
    fetchJsonSafe(dexUrl, { maxBytes: MAX_UPSTREAM_BYTES }),
    fetchJsonSafe(goplusUrl, { maxBytes: MAX_UPSTREAM_BYTES }),
  ]);
  let market = null;
  if (dexData && Array.isArray(dexData.pairs)) {
    const matching = dexData.pairs.filter((p) => String(p?.chainId || "").toLowerCase() === chain);
    const list = matching.length ? matching : dexData.pairs;
    if (list.length) {
      list.sort((a, b) => toNum(b?.liquidity?.usd, 0) - toNum(a?.liquidity?.usd, 0));
      const top = list[0];
      market = { chain_id: top.chainId, dex_id: top.dexId, pair_address: top.pairAddress, symbol: top.baseToken?.symbol || null, name: top.baseToken?.name || null, price_usd: toNum(top.priceUsd, 0), price_change_24h_pct: toNum(top.priceChange?.h24, 0), liquidity_usd: toNum(top.liquidity?.usd, 0), volume_24h_usd: toNum(top.volume?.h24, 0), fdv_usd: toNum(top.fdv, 0), market_cap_usd: toNum(top.marketCap, 0), buys_24h: toNum(top.txns?.h24?.buys, 0), sells_24h: toNum(top.txns?.h24?.sells, 0), pairs_count: list.length };
    }
  }
  let rawSec = null;
  if (gpPayload?.result && typeof gpPayload.result === "object") {
    rawSec = gpPayload.result[address] || gpPayload.result[address.toLowerCase()] || Object.values(gpPayload.result)[0] || null;
  }
  let score = 0;
  const flags = [];
  if (!market) { score += 20; flags.push("no_active_dex_liquidity_found"); }
  else {
    if (market.liquidity_usd < 5000) { score += 30; flags.push("very_low_liquidity_under_5k_usd"); }
    else if (market.liquidity_usd < 50000) { score += 12; flags.push("low_liquidity_under_50k_usd"); }
    if (market.volume_24h_usd < 1000) { score += 10; flags.push("very_low_24h_volume"); }
  }
  let security = null;
  if (rawSec) {
    if (String(rawSec.is_honeypot) === "1") { score += 60; flags.push("honeypot_detected"); }
    if (String(rawSec.is_open_source) === "0") { score += 20; flags.push("contract_not_open_source"); }
    if (String(rawSec.is_mintable) === "1") { score += 15; flags.push("token_is_mintable"); }
    if (String(rawSec.is_proxy) === "1") { score += 10; flags.push("upgradeable_proxy_contract"); }
    if (String(rawSec.hidden_owner) === "1") { score += 25; flags.push("hidden_owner_detected"); }
    if (String(rawSec.can_take_back_ownership) === "1") { score += 20; flags.push("can_reclaim_ownership"); }
    if (String(rawSec.cannot_sell_all) === "1") { score += 25; flags.push("cannot_sell_all_tokens"); }
    const buyTax = toNum(rawSec.buy_tax, 0), sellTax = toNum(rawSec.sell_tax, 0);
    if (buyTax > 0.1 || sellTax > 0.1) { score += 25; flags.push("high_buy_or_sell_tax"); }
    else if (buyTax > 0.03 || sellTax > 0.03) { score += 8; flags.push("moderate_buy_or_sell_tax"); }
    security = { is_open_source: "is_open_source" in rawSec ? String(rawSec.is_open_source) === "1" : null, is_honeypot: "is_honeypot" in rawSec ? String(rawSec.is_honeypot) === "1" : null, is_mintable: "is_mintable" in rawSec ? String(rawSec.is_mintable) === "1" : null, is_proxy: "is_proxy" in rawSec ? String(rawSec.is_proxy) === "1" : null, hidden_owner: "hidden_owner" in rawSec ? String(rawSec.hidden_owner) === "1" : null, buy_tax_pct: "buy_tax" in rawSec ? Number((buyTax * 100).toFixed(2)) : null, sell_tax_pct: "sell_tax" in rawSec ? Number((sellTax * 100).toFixed(2)) : null, holder_count: /^\d+$/.test(String(rawSec.holder_count || "")) ? Number(rawSec.holder_count) : null };
  }
  score = Math.max(0, Math.min(100, score));
  const riskLevel = score >= 70 ? "critical" : score >= 45 ? "high" : score >= 20 ? "medium" : "low";
  return { address, chain, risk_score: score, risk_level: riskLevel, risk_flags: flags, market, security, sources: { dexscreener: market !== null, goplus: rawSec !== null }, checked_at: new Date().toISOString() };
}

async function probeTextFile(origin, path) {
  try {
    const res = await safeFetch(origin + path, { maxBytes: 128 * 1024, timeoutMs: 4000, accept: "text/plain,text/markdown,*/*;q=0.5" });
    const present = res.status === 200 && res.bytes.byteLength > 0;
    const preview = present ? new TextDecoder("utf-8", { fatal: false }).decode(res.bytes.slice(0, 800)).trim() : "";
    return { present, status_code: res.status, size_bytes: present ? res.bytes.byteLength : 0, preview };
  } catch { return { present: false, status_code: null, size_bytes: 0, preview: "" }; }
}

async function handleSiteIntel(params) {
  let target = String(params.url || "").trim();
  if (!target) { const e = new Error("URL or domain cannot be empty."); e.statusCode = 400; throw e; }
  if (!target.includes("://")) target = "https://" + target;
  const fetched = await safeFetch(target);
  const parsed = new URL(fetched.finalUrl);
  const origin = parsed.protocol + "//" + parsed.host;
  const [robotsTxt, llmsTxt] = await Promise.all([probeTextFile(origin, "/robots.txt"), probeTextFile(origin, "/llms.txt")]);
  let secScore = 0; const missing = []; const details = {};
  for (const [hdr, weight] of Object.entries(SECURITY_HEADER_WEIGHTS)) {
    const val = fetched.headers[hdr] || null;
    details[hdr] = { present: Boolean(val), value: val ? val.slice(0, 200) : null };
    if (val) secScore += weight; else missing.push(hdr);
  }
  const html = new TextDecoder("utf-8", { fatal: false }).decode(fetched.bytes);
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTagsText(titleMatch[1]) : "";
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const description = descMatch ? decodeHtmlEntities(descMatch[1]).trim() : "";
  const openGraph = {};
  const ogRe = /<meta[^>]+property=["'](og:[^"']+)["'][^>]+content=["']([^"']*)["']/gi;
  let ogm;
  while ((ogm = ogRe.exec(html)) !== null) openGraph[ogm[1].toLowerCase()] = decodeHtmlEntities(ogm[2]).trim().slice(0, 300);
  const techHints = [];
  if (fetched.headers.server) techHints.push("server:" + fetched.headers.server.slice(0, 60));
  if (fetched.headers["x-powered-by"]) techHints.push("x-powered-by:" + fetched.headers["x-powered-by"].slice(0, 60));
  if (fetched.headers["cf-ray"] || (fetched.headers.server || "").toLowerCase().includes("cloudflare")) techHints.push("cdn:cloudflare");
  if (fetched.headers["x-vercel-id"]) techHints.push("hosting:vercel");
  const headSlice = html.slice(0, 150000).toLowerCase();
  if (headSlice.includes("__next_data__") || headSlice.includes("/_next/static/")) techHints.push("framework:nextjs");
  if (headSlice.includes("/wp-content/")) techHints.push("cms:wordpress");
  if (headSlice.includes("cdn.shopify.com")) techHints.push("platform:shopify");
  return { requested_url: target, final_url: fetched.finalUrl, https: parsed.protocol === "https:", status_code: fetched.status, redirect_chain: fetched.redirectChain, security_headers: { score: secScore, missing, details }, metadata: { title, description, open_graph: openGraph }, tech_hints: [...new Set(techHints)], ai_readiness: { robots_txt: robotsTxt, llms_txt: llmsTxt }, inspected_at: new Date().toISOString() };
}

/* ==================== x402 v2 PROTOCOL + DISCOVERY ==================== */

function buildPaymentRequirements(cfg, spec) {
  return { scheme: "exact", network: cfg.network, asset: cfg.asset, amount: spec.amount, payTo: cfg.payTo, maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } };
}

function buildBazaarExtension(method, spec) {
  const isBody = method === "POST";
  const inputInfo = isBody ? { type: "http", method: "POST", bodyType: "json", body: spec.exampleInput } : { type: "http", method: "GET", queryParams: spec.exampleInput };
  const inputProps = isBody
    ? { type: { type: "string", const: "http" }, method: { type: "string", enum: ["POST"] }, bodyType: { type: "string", enum: ["json"] }, body: { type: "object", ...spec.inputSchema } }
    : { type: { type: "string", const: "http" }, method: { type: "string", enum: ["GET"] }, queryParams: { type: "object", ...spec.inputSchema } };
  return {
    bazaar: {
      info: { input: inputInfo, output: { type: "json", example: spec.outputExample } },
      schema: {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: {
          input: { type: "object", properties: inputProps, required: isBody ? ["type", "method", "bodyType"] : ["type", "method"], additionalProperties: false },
          output: { type: "object", properties: { type: { type: "string" }, example: { type: "object" } }, required: ["type"] },
        },
        required: ["input"],
      },
    },
  };
}

function buildPaymentRequiredResponse(request, cfg, spec, errorMsg = "Payment required") {
  const requirements = buildPaymentRequirements(cfg, spec);
  const payload = {
    x402Version: 2,
    error: errorMsg,
    resource: { url: request.url, description: spec.description, mimeType: "application/json", serviceName: spec.serviceName, tags: spec.tags },
    accepts: [requirements],
    extensions: buildBazaarExtension(request.method, spec),
  };
  return jsonResponse(payload, 402, { "PAYMENT-REQUIRED": toBase64Utf8(JSON.stringify(payload)), "Cache-Control": "no-store" }, true);
}

async function verifyAndSettleWithFacilitator(cfg, paymentHeader, requirements) {
  let paymentPayload;
  try { paymentPayload = JSON.parse(fromBase64Utf8(paymentHeader)); }
  catch { return { ok: false, reason: "Invalid base64 JSON in payment header." }; }
  const version = Number(paymentPayload?.x402Version || 2);
  const body = JSON.stringify({ x402Version: version, paymentPayload, paymentRequirements: requirements });
  const verifyResp = await fetch(cfg.facilitatorUrl + "/verify", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body, signal: AbortSignal.timeout(15000) });
  if (!verifyResp.ok) return { ok: false, reason: "Facilitator verify HTTP " + verifyResp.status };
  const verifyData = await verifyResp.json();
  if (!verifyData?.isValid) return { ok: false, reason: verifyData?.invalidReason || "Payment verification failed." };
  return {
    ok: true,
    settle: async () => {
      const settleResp = await fetch(cfg.facilitatorUrl + "/settle", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body, signal: AbortSignal.timeout(20000) });
      if (!settleResp.ok) return { success: false, errorReason: "Facilitator settle HTTP " + settleResp.status };
      return await settleResp.json();
    },
  };
}

function buildDiscoveryManifest(origin, cfg) {
  return {
    x402Version: 2,
    service: { name: "x402 Agent Toolkit", description: "High-value pay-per-request edge intelligence for AI agents: Taiwan TWSE financial data, Polymarket+CLOB & Multi-DEX signals, deep HTML table/SPA extraction & web tools (Base USDC).", baseUrl: origin },
    payment: { network: cfg.network, asset: cfg.asset, payTo: cfg.payTo, scheme: "exact" },
    resources: Object.entries(ROUTE_SPECS).map(([path, s]) => ({ resource: origin + path, path, methods: ["GET", "POST"], price: s.priceLabel, description: s.description, tags: s.tags, inputSchema: s.inputSchema })),
  };
}

function buildOpenApiSpec(origin, cfg) {
  const paths = {};
  for (const [path, s] of Object.entries(ROUTE_SPECS)) {
    const queryParams = Object.entries(s.inputSchema.properties).map(([name, schema]) => ({ name, in: "query", required: (s.inputSchema.required || []).includes(name), schema, description: schema.description || "" }));
    const payInfo = { protocols: ["x402"], pricingMode: "fixed", price: s.priceLabel, network: cfg.network, asset: cfg.asset, payTo: cfg.payTo };
    paths[path] = {
      get: { summary: s.serviceName, description: `${s.description} (x402 price: ${s.priceLabel} USDC on ${cfg.network})`, parameters: queryParams, "x-payment-info": payInfo, responses: { "200": { description: "Paid response", content: { "application/json": { example: s.outputExample } } }, "402": { description: "Payment Required" } } },
      post: { summary: s.serviceName, description: `${s.description} (x402 price: ${s.priceLabel} USDC on ${cfg.network})`, requestBody: { required: true, content: { "application/json": { schema: { type: "object", ...s.inputSchema }, example: s.exampleInput } } }, "x-payment-info": payInfo, responses: { "200": { description: "Paid response", content: { "application/json": { example: s.outputExample } } }, "402": { description: "Payment Required" } } },
    };
  }
  return { openapi: "3.1.0", info: { title: "x402 Agent Toolkit", version: "2.0.0", description: "Pay-per-request edge intelligence for autonomous AI agents: Taiwan TWSE financial data, Polymarket/DEX signals, deep HTML table & SPA state extraction (USDC on Base Mainnet)." }, servers: [{ url: origin }], paths };
}

function buildLandingHtml(origin, cfg) {
  const o = escapeHtml(origin), n = escapeHtml(cfg.network), p = escapeHtml(cfg.payTo);
  const rows = Object.entries(ROUTE_SPECS)
    .map(([path, s]) => `<tr><td><code>GET/POST ${escapeHtml(path)}</code></td><td><strong>${escapeHtml(s.priceLabel)}</strong></td><td>${escapeHtml(s.description)}</td></tr>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><link rel="icon" type="image/svg+xml" href="/favicon.svg"/><title>x402 Agent Toolkit v2</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}code{background:#f3f4f6;padding:2px 6px;border-radius:4px;font-size:.9em}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{text-align:left;border-bottom:1px solid #e5e7eb;padding:10px 8px;vertical-align:top}.badge{display:inline-block;background:#e0f2fe;color:#0369a1;padding:2px 8px;border-radius:999px;font-size:.82em}</style></head><body><h1>x402 Agent Toolkit v2 <span class="badge">Cloudflare Workers · x402 v2 · Base USDC</span></h1><p>High-value pay-per-request edge APIs for autonomous AI agents via HTTP <code>402 Payment Required</code>.</p><table><thead><tr><th>Endpoint</th><th>Price (USDC)</th><th>Description</th></tr></thead><tbody>${rows}</tbody></table><p><strong>Discovery:</strong> <a href="${o}/.well-known/x402.json"><code>/.well-known/x402.json</code></a> | <a href="${o}/openapi.json"><code>/openapi.json</code></a></p><p><strong>Network:</strong> <code>${n}</code> | <strong>PayTo:</strong> <code>${p}</code></p></body></html>`;
}

async function extractParams(request, url) {
  if (request.method === "GET") return Object.fromEntries(url.searchParams.entries());
  const cl = request.headers.get("content-length");
  if (cl && /^\d+$/.test(cl) && Number(cl) > MAX_REQUEST_BODY_BYTES) { const e = new Error("Request body exceeds size limit."); e.statusCode = 413; throw e; }
  const rawBytes = await readStreamWithLimit(request.body, MAX_REQUEST_BODY_BYTES);
  const text = new TextDecoder().decode(rawBytes).trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) { const e = new Error("JSON body must be an object."); e.statusCode = 400; throw e; }
    return parsed;
  } catch (err) {
    if (err.statusCode) throw err;
    const e = new Error("Invalid JSON body."); e.statusCode = 400; throw e;
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return withSecurityHeaders(new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT", "Access-Control-Max-Age": "86400" } }), { isApi: true });
    }
    let cfg;
    try { cfg = getConfig(env); } catch (err) {
      console.error(JSON.stringify({ level: "error", event: "config_error", message: String(err.message) }));
      return jsonResponse({ error: "Server misconfiguration" }, 500);
    }
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "GET") {
      if (path === "/") return withSecurityHeaders(new Response(buildLandingHtml(origin, cfg), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }), { isHtml: true });
      if (path === "/favicon.svg" || path === "/favicon.ico") return withSecurityHeaders(new Response(FAVICON_SVG, { status: 200, headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } }), { isApi: false });
      if (path === "/health") return jsonResponse({ status: "ok", version: "2.0.0", endpoints: Object.keys(ROUTE_SPECS), network: cfg.network, asset: cfg.asset, pay_to: cfg.payTo, x402_enabled: true }, 200, {}, false);
      if (path === "/.well-known/x402" || path === "/.well-known/x402.json") return jsonResponse(buildDiscoveryManifest(origin, cfg), 200, {}, false);
      if (path === "/discovery/resources") { const m = buildDiscoveryManifest(origin, cfg); return jsonResponse({ x402Version: 2, items: m.resources }, 200, {}, false); }
      if (path === "/openapi.json") return jsonResponse(buildOpenApiSpec(origin, cfg), 200, {}, false);
    }
    const spec = ROUTE_SPECS[path];
    if (!spec || (request.method !== "GET" && request.method !== "POST")) return jsonResponse({ error: "Not found" }, 404);
    const paymentHeader = request.headers.get("payment-signature") || request.headers.get("x-payment");
    if (!paymentHeader) return buildPaymentRequiredResponse(request, cfg, spec, "Payment required");
    const requirements = buildPaymentRequirements(cfg, spec);
    const verification = await verifyAndSettleWithFacilitator(cfg, paymentHeader, requirements);
    if (!verification.ok) {
      console.warn(JSON.stringify({ level: "warn", event: "x402_verify_failed", path, reason: verification.reason }));
      return buildPaymentRequiredResponse(request, cfg, spec, verification.reason);
    }
    try {
      const params = await extractParams(request, url);
      let result;
      if (path === "/api/tw-stock-intel") result = await handleTwStockIntel(params);
      else if (path === "/api/market-signals") result = await handleMarketSignals(params);
      else if (path === "/api/deep-extract") result = await handleDeepExtract(params);
      else if (path === "/api/web-to-markdown") result = await handleWebToMarkdown(params);
      else if (path === "/api/token-check") result = await handleTokenCheck(params);
      else if (path === "/api/site-intel") result = await handleSiteIntel(params);
      const settlement = await verification.settle();
      if (!settlement?.success) {
        console.error(JSON.stringify({ level: "error", event: "x402_settle_failed", path, reason: settlement?.errorReason }));
        return buildPaymentRequiredResponse(request, cfg, spec, settlement?.errorReason || "Payment settlement failed.");
      }
      console.log(JSON.stringify({ level: "info", event: "x402_paid_success", path, amount: spec.amount, tx: settlement.transaction || null }));
      const settleHeader = toBase64Utf8(JSON.stringify(settlement));
      return jsonResponse(result, 200, { "PAYMENT-RESPONSE": settleHeader, "X-PAYMENT-RESPONSE": settleHeader }, true);
    } catch (err) {
      const status = err?.statusCode || (err?.name === "TimeoutError" ? 504 : 502);
      const detail = err?.statusCode ? err.message : status === 504 ? "Upstream request timed out." : "Failed to process upstream target.";
      console.error(JSON.stringify({ level: "error", event: "handler_error", path, status, message: String(err?.message || err) }));
      return jsonResponse({ detail }, status);
    }
  },
};
