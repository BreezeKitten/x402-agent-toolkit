/**
 * Taiwan Market Pulse — Free Auto-Updating Public Intelligence & SEO Funnel Site
 *
 * Runs 24/7 on Cloudflare Workers + KV + Cron Trigger ($0 cost).
 * Gives humans, Google SEO, and AI crawlers free live previews of:
 *   - Taiwan Stock Exchange (TWSE) Top Revenue YoY, High Dividend & Material Disclosures
 *   - Dedicated stock pages (/stock/2330, /stock/2454, etc.)
 *   - Live Polymarket High-Turnover & Spread Radar (/polymarket)
 * And funnels autonomous AI agents & quant developers straight to our paid x402 API & MCP Server!
 */

const PAID_API_BASE = "https://x402-agent-toolkit.x402-edge-tools.workers.dev";
const PAY_TO = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417";
const USER_AGENT = "taiwan-market-pulse/1.0 (+https://x402-agent-toolkit.x402-edge-tools.workers.dev)";
const TW_CODE_RE = /^[0-9A-Za-z]{4,6}$/;
const TOP_SITEMAP_CODES = [
  "2330","2317","2454","2308","2382","2881","2882","2412","2891","3711",
  "2303","2886","1216","2884","2002","3231","2357","2345","3008","2379",
  "3034","2885","2892","2880","5880","2395","2301","2327","2603","2609",
  "2615","3017","6669","2376","2383","2353","2356","2408","2344","3037",
];

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#064e3b"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#34d399" font-family="system-ui,sans-serif" font-weight="700" font-size="22">TW</text></svg>`;

function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function toNum(v, fb = null) {
  if (v === null || v === undefined || v === "") return fb;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : fb;
}

function rocDateToIso(roc) {
  const s = String(roc || "").trim().replace(/\//g, "");
  if (/^\d{7}$/.test(s)) return `${Number(s.slice(0,3))+1911}-${s.slice(3,5)}-${s.slice(5,7)}`;
  if (/^\d{5}$/.test(s)) return `${Number(s.slice(0,3))+1911}-${s.slice(3,5)}`;
  return s || "";
}

function fmtNum(n, digits = 2) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return "—";
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits });
}

function secHeaders(resp, { isHtml = false } = {}) {
  const h = new Headers(resp.headers);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "no-referrer");
  h.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  if (isHtml) h.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}

async function fetchJson(url, timeoutMs = 9000) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs), cf: { cacheTtl: 300, cacheEverything: true } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

async function refreshSnapshot(env) {
  const [dayList, valList, revList, newsList, polyList] = await Promise.all([
    fetchJson("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"),
    fetchJson("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL"),
    fetchJson("https://openapi.twse.com.tw/v1/opendata/t187ap05_L"),
    fetchJson("https://openapi.twse.com.tw/v1/opendata/t187ap04_L"),
    fetchJson("https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=25&order=volume24hr&ascending=false"),
  ]);

  const dayMap = new Map((Array.isArray(dayList) ? dayList : []).map(d => [String(d.Code||"").trim(), d]));
  const valMap = new Map((Array.isArray(valList) ? valList : []).map(v => [String(v.Code||"").trim(), v]));

  const topRev = (Array.isArray(revList) ? revList : [])
    .map(r => {
      const code = String(r["公司代號"]||"").trim();
      const day = dayMap.get(code), val = valMap.get(code);
      return { code, name: String(r["公司名稱"]||"").trim(), industry: String(r["產業別"]||"").trim(), period: rocDateToIso(r["資料年月"]), revK: toNum(r["營業收入-當月營收"], 0), yoy: toNum(r["營業收入-去年同月增減(%)"]), mom: toNum(r["營業收入-上月比較增減(%)"]), close: day ? toNum(day.ClosingPrice) : null, pe: val ? toNum(val.PEratio) : null };
    })
    .filter(x => x.yoy !== null && x.revK >= 100000)
    .sort((a,b) => b.yoy - a.yoy)
    .slice(0, 15);

  const topDiv = (Array.isArray(valList) ? valList : [])
    .map(v => {
      const code = String(v.Code||"").trim(), day = dayMap.get(code);
      return { code, name: String(v.Name||"").trim(), dy: toNum(v.DividendYield), pe: toNum(v.PEratio), pb: toNum(v.PBratio), close: day ? toNum(day.ClosingPrice) : null };
    })
    .filter(x => x.dy !== null && x.dy > 0 && x.dy < 35)
    .sort((a,b) => b.dy - a.dy)
    .slice(0, 15);

  const disclosures = (Array.isArray(newsList) ? newsList : []).slice(0, 12).map(n => ({
    code: String(n["公司代號"]||"").trim(),
    name: String(n["公司名稱"]||"").trim(),
    date: rocDateToIso(n["發言日期"]),
    subject: String(n["主旨 "]||n["主旨"]||"").replace(/\r?\n/g," ").trim().slice(0, 180),
  }));

  const polySignals = (Array.isArray(polyList) ? polyList : [])
    .filter(m => toNum(m.volume24hr, 0) > 0)
    .map(m => {
      let prices = [];
      try { prices = typeof m.outcomePrices === "string" ? JSON.parse(m.outcomePrices) : (m.outcomePrices || []); } catch {}
      const yes = toNum(prices[0]), vol = toNum(m.volume24hr, 0), liq = toNum(m.liquidityNum ?? m.liquidity, 0);
      return { slug: m.slug, question: String(m.question||""), yes, vol24h: Math.round(vol), liq: Math.round(liq), turnover: liq > 0 ? Number((vol / liq).toFixed(2)) : 0 };
    })
    .sort((a,b) => b.turnover - a.turnover)
    .slice(0, 12);

  const snapshot = { updatedAt: new Date().toISOString(), topRev, topDiv, disclosures, polySignals };
  if (env?.MARKET_PULSE_KV) {
    await env.MARKET_PULSE_KV.put("snapshot:v1", JSON.stringify(snapshot), { expirationTtl: 14400 });
  }
  return snapshot;
}

async function getSnapshot(env, ctx) {
  if (env?.MARKET_PULSE_KV) {
    const cached = await env.MARKET_PULSE_KV.get("snapshot:v1", "json");
    if (cached) return cached;
  }
  const fresh = await refreshSnapshot(env);
  return fresh;
}

function pageShell(title, desc, bodyHtml) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"/><link rel="icon" type="image/svg+xml" href="/favicon.svg"/><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;line-height:1.55;color:#0f172a;background:#f8fafc}a{color:#0369a1;text-decoration:none}a:hover{text-decoration:underline}header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;border-bottom:1px solid #e2e8f0;padding-bottom:16px;margin-bottom:24px}nav a{margin-right:16px;font-weight:600}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;margin-bottom:20px;box-shadow:0 1px 2px rgba(0,0,0,.03)}.cta{background:#0f172a;color:#f8fafc;border-radius:12px;padding:18px 22px;margin-bottom:22px}.cta code{background:#1e293b;color:#38bdf8;padding:2px 6px;border-radius:4px}.cta a{color:#38bdf8}table{width:100%;border-collapse:collapse;font-size:.93em}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #f1f5f9}th{color:#475569;font-size:.85em;text-transform:uppercase}.pos{color:#047857;font-weight:600}.neg{color:#b91c1c;font-weight:600}.muted{color:#64748b;font-size:.88em}code{background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:.88em}</style></head><body><header><div><strong>Taiwan Market Pulse</strong> <span class="muted">Live TWSE &amp; Polymarket Radar</span></div><nav><a href="/">TWSE Screener</a><a href="/stock/2330">TSMC (2330)</a><a href="/polymarket">Polymarket Radar</a><a href="/llms.txt">llms.txt</a></nav></header>${bodyHtml}<footer class="muted" style="margin-top:32px;padding-top:14px;border-top:1px solid #e2e8f0">Powered by official TWSE OpenAPI &amp; Polymarket Gamma. Full JSON / MCP / x402 API: <a href="${PAID_API_BASE}">${PAID_API_BASE}</a></footer></body></html>`;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshSnapshot(env));
  },

  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/favicon.svg" || path === "/favicon.ico") {
      return secHeaders(new Response(FAVICON_SVG, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } }));
    }
    if (path === "/robots.txt") {
      return secHeaders(new Response(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain; charset=utf-8" } }));
    }
    if (path === "/sitemap.xml") {
      const urls = ["/", "/polymarket", ...TOP_SITEMAP_CODES.map(c => `/stock/${c}`)];
      const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${esc(origin + u)}</loc></url>`).join("")}</urlset>`;
      return secHeaders(new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } }));
    }
    if (path === "/llms.txt") {
      const txt = `# Taiwan Market Pulse — Live TWSE & Polymarket Data\n\n> Free human web preview at ${origin}. For programmatic structured JSON, full orderbooks, and MCP integration, use our pay-per-request x402 v2 API (USDC on Base, no API keys required).\n\n## Paid Programmatic APIs (x402 v2 / Base Mainnet USDC)\n- Taiwan TWSE Financial & Disclosure API ($0.02/call): ${PAID_API_BASE}/api/tw-stock-intel?code=2330\n- Polymarket Gamma+CLOB & Multi-DEX Signals ($0.025/call): ${PAID_API_BASE}/api/market-signals?mode=polymarket\n- Deep HTML Table & SPA State Extractor ($0.015/call): ${PAID_API_BASE}/api/deep-extract?url=https://example.com\n- Remote MCP Server (tools/list free, tools/call x402): ${PAID_API_BASE}/mcp\n- OpenAPI 3.1 Spec: ${PAID_API_BASE}/openapi.json\n- A2A Agent Card: ${PAID_API_BASE}/.well-known/agent-card.json\n- PayTo (Base Mainnet USDC): ${PAY_TO}\n`;
      return secHeaders(new Response(txt, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } }));
    }
    if (path === "/health") {
      return secHeaders(new Response(JSON.stringify({ status: "ok", paid_api: PAID_API_BASE }), { headers: { "Content-Type": "application/json" } }));
    }

    if (path === "/") {
      const snap = await getSnapshot(env, ctx);
      const revRows = snap.topRev.map(r => `<tr><td><a href="/stock/${esc(r.code)}"><strong>${esc(r.code)}</strong></a></td><td>${esc(r.name)}</td><td>${esc(r.industry)}</td><td class="pos">+${fmtNum(r.yoy,1)}%</td><td>${fmtNum(r.close)}</td><td>${fmtNum(r.pe)}</td></tr>`).join("");
      const divRows = snap.topDiv.map(d => `<tr><td><a href="/stock/${esc(d.code)}"><strong>${esc(d.code)}</strong></a></td><td>${esc(d.name)}</td><td class="pos">${fmtNum(d.dy,2)}%</td><td>${fmtNum(d.pe)}</td><td>${fmtNum(d.pb)}</td><td>${fmtNum(d.close)}</td></tr>`).join("");
      const newsRows = snap.disclosures.map(n => `<tr><td><a href="/stock/${esc(n.code)}">${esc(n.code)}</a> ${esc(n.name)}</td><td>${esc(n.date)}</td><td>${esc(n.subject)}</td></tr>`).join("");
      const body = `
        <div class="cta">
          <h2 style="margin:0 0 8px 0">Building a Quant Bot or AI Research Agent?</h2>
          <p style="margin:0 0 8px 0">Skip scraping ROC dates and Chinese headers. Query clean English JSON via <strong>x402 v2</strong> (Base USDC, no API keys) or mount our <strong>Remote MCP Server</strong>:</p>
          <p style="margin:0"><code>GET ${PAID_API_BASE}/api/tw-stock-intel?code=2330</code> ($0.02) &nbsp;|&nbsp; <code>POST ${PAID_API_BASE}/mcp</code> &nbsp;|&nbsp; <a href="${PAID_API_BASE}/openapi.json">OpenAPI Spec</a></p>
        </div>
        <p class="muted">Auto-refreshed snapshot (UTC): ${esc(snap.updatedAt)}</p>
        <div class="card"><h2>Top Taiwan (TWSE) Monthly Revenue YoY Growth</h2><table><thead><tr><th>Code</th><th>Company</th><th>Industry</th><th>Rev YoY</th><th>Close (TWD)</th><th>P/E</th></tr></thead><tbody>${revRows}</tbody></table></div>
        <div class="card"><h2>Top Taiwan (TWSE) Dividend Yield Stocks</h2><table><thead><tr><th>Code</th><th>Company</th><th>Yield</th><th>P/E</th><th>P/B</th><th>Close (TWD)</th></tr></thead><tbody>${divRows}</tbody></table></div>
        <div class="card"><h2>Latest Official TWSE Material Disclosures</h2><table><thead><tr><th>Company</th><th>Date</th><th>Subject</th></tr></thead><tbody>${newsRows}</tbody></table></div>`;
      return secHeaders(new Response(pageShell("Taiwan Market Pulse — Live TWSE Financials, Revenue YoY & Disclosures", "Free auto-updating Taiwan Stock Exchange (TWSE) revenue growth, dividend yield, disclosures & Polymarket radar with x402 AI agent API.", body), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }), { isHtml: true });
    }

    if (path === "/polymarket") {
      const snap = await getSnapshot(env, ctx);
      const rows = snap.polySignals.map(p => `<tr><td>${esc(p.question)}</td><td>${p.yes !== null ? fmtNum(p.yes * 100, 1) + "%" : "—"}</td><td>$${fmtNum(p.vol24h, 0)}</td><td>$${fmtNum(p.liq, 0)}</td><td class="${p.turnover >= 1.5 ? "pos" : ""}">${fmtNum(p.turnover, 2)}x</td></tr>`).join("");
      const body = `
        <div class="cta">
          <h2 style="margin:0 0 8px 0">Need Live CLOB Orderbook Depth, Spread &amp; Imbalance Signals?</h2>
          <p style="margin:0">Call <code>GET ${PAID_API_BASE}/api/market-signals?mode=polymarket</code> ($0.025 USDC via x402) for live CLOB bid/ask depth, YES+NO mispricing bps, and ranked breakout signals.</p>
        </div>
        <div class="card"><h2>Polymarket High-Turnover Radar (Updated ${esc(snap.updatedAt)})</h2><table><thead><tr><th>Market Question</th><th>YES Prob</th><th>24h Volume</th><th>Liquidity</th><th>Turnover</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      return secHeaders(new Response(pageShell("Polymarket Live Turnover & Spread Radar — Taiwan Market Pulse", "Auto-updated Polymarket high-turnover prediction markets with paid x402 CLOB orderbook signal API.", body), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=180" } }), { isHtml: true });
    }

    if (path.startsWith("/stock/")) {
      const code = path.slice(7).trim().toUpperCase();
      if (!TW_CODE_RE.test(code)) return secHeaders(new Response("Invalid stock code", { status: 400 }));
      const [dayList, valList, revList, newsList] = await Promise.all([
        fetchJson("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"),
        fetchJson("https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL"),
        fetchJson("https://openapi.twse.com.tw/v1/opendata/t187ap05_L"),
        fetchJson("https://openapi.twse.com.tw/v1/opendata/t187ap04_L"),
      ]);
      const day = Array.isArray(dayList) ? dayList.find(x => String(x.Code||"").trim() === code) : null;
      const val = Array.isArray(valList) ? valList.find(x => String(x.Code||"").trim() === code) : null;
      const rev = Array.isArray(revList) ? revList.find(x => String(x["公司代號"]||"").trim() === code) : null;
      const news = Array.isArray(newsList) ? newsList.filter(x => String(x["公司代號"]||"").trim() === code).slice(0, 5) : [];
      if (!day && !val && !rev) return secHeaders(new Response("Ticker not found on TWSE", { status: 404 }));
      const name = String(day?.Name || val?.Name || rev?.["公司名稱"] || code).trim();
      const yoy = rev ? toNum(rev["營業收入-去年同月增減(%)"]) : null;
      const newsHtml = news.length
        ? `<ul>${news.map(n => `<li><strong>${esc(rocDateToIso(n["發言日期"]))}</strong>: ${esc(String(n["主旨 "]||n["主旨"]||"").trim())}</li>`).join("")}</ul>`
        : `<p class="muted">No recent material disclosures in the current TWSE feed.</p>`;
      const body = `
        <div class="cta">
          <p style="margin:0"><strong>Programmatic JSON for ${esc(code)} (${esc(name)}):</strong> <code>GET ${PAID_API_BASE}/api/tw-stock-intel?code=${esc(code)}</code> ($0.02 USDC via x402)</p>
        </div>
        <div class="card">
          <h1>${esc(code)} — ${esc(name)} <span class="muted">(${esc(rev ? rev["產業別"] : "TWSE")})</span></h1>
          <table><tbody>
            <tr><th>Latest Close (TWD)</th><td><strong>${day ? fmtNum(toNum(day.ClosingPrice)) : "—"}</strong> (${day ? esc(rocDateToIso(day.Date)) : ""})</td><th>P/E Ratio</th><td>${val ? fmtNum(toNum(val.PEratio)) : "—"}</td></tr>
            <tr><th>Dividend Yield</th><td>${val ? fmtNum(toNum(val.DividendYield)) + "%" : "—"}</td><th>P/B Ratio</th><td>${val ? fmtNum(toNum(val.PBratio)) : "—"}</td></tr>
            <tr><th>Monthly Revenue (NT$k)</th><td>${rev ? fmtNum(toNum(rev["營業收入-當月營收"]), 0) : "—"} (${rev ? esc(rocDateToIso(rev["資料年月"])) : ""})</td><th>Revenue YoY</th><td class="${yoy !== null && yoy >= 0 ? "pos" : "neg"}">${yoy !== null ? fmtNum(yoy, 2) + "%" : "—"}</td></tr>
          </tbody></table>
        </div>
        <div class="card"><h2>Recent Official Disclosures</h2>${newsHtml}</div>`;
      return secHeaders(new Response(pageShell(`${code} ${name} — TWSE Quote, Valuation & Monthly Revenue`, `Live Taiwan Stock Exchange (TWSE) data for ${code} ${name}: quote, P/E, dividend yield, monthly revenue YoY, and disclosures.`, body), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }), { isHtml: true });
    }

    return secHeaders(new Response("Not found", { status: 404 }));
  },
};
