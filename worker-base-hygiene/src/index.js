/**
 * Base Wallet Hygiene Check — Live Base Mainnet ERC-20 Approval Scanner & Farcaster Mini App
 *
 * Scans Base Mainnet ERC-20 allowances (USDC, WETH, cbBTC, cbETH) across major DeFi spenders
 * (Permit2, Uniswap Universal Router, Aerodrome, 1inch), generates dynamic shareable SVG grade
 * cards (/card/<address>.svg), exposes /.well-known/farcaster.json, and unlocks downloadable
 * CSV revoke reports via $1.00 Base Mainnet USDC verified directly on-chain.
 */

const PAY_TO = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417";
const BASE_USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const UNLOCK_ATOMIC = 1000000n;
const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
const TX_RE = /^0x[a-fA-F0-9]{64}$/;
const BASE_RPCS = ["https://mainnet.base.org", "https://base-rpc.publicnode.com"];

const TOKENS = [
  { sym: "USDC", addr: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", dec: 6 },
  { sym: "WETH", addr: "0x4200000000000000000000000000000000000006", dec: 18 },
  { sym: "cbBTC", addr: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", dec: 8 },
  { sym: "cbETH", addr: "0x2Ae3F1Ec7F1F5012CFEab0185bfc7aa3cf0DEc22", dec: 18 },
];

const SPENDERS = [
  { name: "Permit2 (Uniswap)", addr: "0x000000000022D473030F116dDEE9F6B43aC78BA3" },
  { name: "Uniswap Universal Router", addr: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD" },
  { name: "Aerodrome Router", addr: "0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43" },
  { name: "1inch Aggregation Router v6", addr: "0x111111125421cA6dc452d289314280a0f8842A65" },
];

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0052ff"/><circle cx="32" cy="32" r="18" fill="none" stroke="#fff" stroke-width="5"/><path d="M23 32 L29 38 L42 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;

function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function secHeaders(resp, { isHtml = false } = {}) {
  const h = new Headers(resp.headers);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "no-referrer");
  h.set("Access-Control-Allow-Origin", "*");
  if (isHtml) h.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}

async function rpcSingle(call) {
  for (const rpc of BASE_RPCS) {
    try {
      const r = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(call), signal: AbortSignal.timeout(4000) });
      if (r.ok) { const d = await r.json(); if (d && !d.error) return d; }
    } catch {}
  }
  return { id: call.id, result: "0x0" };
}

async function rpcBatch(calls) {
  return await Promise.all(calls.map(rpcSingle));
}

function pad32(addr) {
  return addr.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

async function scanWallet(address) {
  const calls = [
    { jsonrpc: "2.0", id: 1, method: "eth_getBalance", params: [address, "latest"] },
    { jsonrpc: "2.0", id: 2, method: "eth_getTransactionCount", params: [address, "latest"] },
  ];
  let id = 10;
  const meta = [];
  for (const t of TOKENS) {
    calls.push({ jsonrpc: "2.0", id, method: "eth_call", params: [{ to: t.addr, data: "0x70a08231" + pad32(address) }, "latest"] });
    meta.push({ kind: "bal", id: id++, token: t });
    for (const sp of SPENDERS) {
      calls.push({ jsonrpc: "2.0", id, method: "eth_call", params: [{ to: t.addr, data: "0xdd62ed3e" + pad32(address) + pad32(sp.addr) }, "latest"] });
      meta.push({ kind: "allow", id: id++, token: t, spender: sp });
    }
  }
  const res = await rpcBatch(calls);
  const byId = new Map(res.map((x) => [x.id, x.result]));
  const ethWei = BigInt(byId.get(1) || "0x0");
  const txCount = parseInt(byId.get(2) || "0x0", 16);
  const balances = {};
  const riskyApprovals = [];
  let activeApprovals = 0;
  const UNLIMITED_THRESH = 10n ** 30n;
  for (const m of meta) {
    const raw = byId.get(m.id);
    let val = 0n;
    try { if (typeof raw === "string" && /^0x[0-9a-fA-F]+$/.test(raw)) val = BigInt(raw); } catch {}
    if (m.kind === "bal") {
      balances[m.token.sym] = Number(val) / 10 ** m.token.dec;
    } else if (val > 0n) {
      activeApprovals++;
      const unlimited = val >= UNLIMITED_THRESH;
      riskyApprovals.push({ token: m.token.sym, spender: m.spender.name, spender_addr: m.spender.addr, unlimited, amount: unlimited ? "UNLIMITED" : (Number(val) / 10 ** m.token.dec).toFixed(4) });
    }
  }
  const unlimitedCount = riskyApprovals.filter((a) => a.unlimited).length;
  const score = Math.max(10, Math.min(100, 100 - unlimitedCount * 15 - (activeApprovals - unlimitedCount) * 5));
  const grade = score >= 90 ? "A+" : score >= 80 ? "A" : score >= 65 ? "B" : score >= 45 ? "C" : "D";
  return { address, network: "base-mainnet", eth_balance: Number(ethWei) / 1e18, tx_count: txCount, balances, active_approvals_count: activeApprovals, unlimited_approvals_count: unlimitedCount, score, grade, approvals: riskyApprovals, scanned_at: new Date().toISOString() };
}

function renderCardSvg(scan) {
  const color = scan.score >= 85 ? "#10b981" : scan.score >= 60 ? "#f59e0b" : "#ef4444";
  const short = `${scan.address.slice(0, 6)}...${scan.address.slice(-4)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="314" viewBox="0 0 600 314"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b1120"/><stop offset="100%" stop-color="#0f2557"/></linearGradient></defs><rect width="600" height="314" rx="20" fill="url(#g)"/><text x="36" y="54" fill="#38bdf8" font-family="system-ui,sans-serif" font-size="20" font-weight="700">BASE WALLET HYGIENE CHECK</text><text x="36" y="88" fill="#94a3b8" font-family="monospace" font-size="18">${esc(short)} · Base Mainnet</text><circle cx="490" cy="155" r="68" fill="none" stroke="${color}" stroke-width="10"/><text x="490" y="162" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif" font-size="44" font-weight="800">${esc(scan.grade)}</text><text x="490" y="192" text-anchor="middle" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="15">Score ${scan.score}/100</text><text x="36" y="150" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="20">Unlimited Approvals: <tspan fill="${color}" font-weight="700">${scan.unlimited_approvals_count}</tspan></text><text x="36" y="186" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="20">Total Active Approvals: ${scan.active_approvals_count}</text><text x="36" y="222" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="18">Base Transactions: ${scan.tx_count} | USDC: $${(scan.balances.USDC || 0).toFixed(2)}</text><text x="36" y="278" fill="#64748b" font-family="system-ui,sans-serif" font-size="14">base-hygiene.x402-edge-tools.workers.dev · Verified Live via Base RPC</text></svg>`;
}

async function verifyUnlockTx(txHash) {
  const res = await rpcBatch([{ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }]);
  const receipt = res[0]?.result;
  if (!receipt || receipt.status !== "0x1") return false;
  const targetTopic = "0x000000000000000000000000" + PAY_TO.slice(2).toLowerCase();
  for (const log of receipt.logs || []) {
    if (String(log.address || "").toLowerCase() !== BASE_USDC) continue;
    const t = log.topics || [];
    if (t.length >= 3 && String(t[0]).toLowerCase() === TRANSFER_TOPIC && String(t[2]).toLowerCase() === targetTopic && BigInt(log.data || "0x0") >= UNLOCK_ATOMIC) return true;
  }
  return false;
}

export default {
  async fetch(request) {
    const url = new URL(request.url), origin = url.origin, path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/favicon.svg") return secHeaders(new Response(FAVICON_SVG, { headers: { "Content-Type": "image/svg+xml" } }));
    if (path === "/health") return secHeaders(new Response(JSON.stringify({ status: "ok", pay_to: PAY_TO }), { headers: { "Content-Type": "application/json" } }));
    if (path === "/robots.txt") return new Response("User-agent: *\nAllow: /\nSitemap: " + url.origin + "/sitemap.xml\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (path === "/sitemap.xml") return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + url.origin + '/</loc></url></urlset>', { headers: { "Content-Type": "application/xml; charset=utf-8" } });
    if (path === "/.well-known/farcaster.json") return secHeaders(new Response(JSON.stringify({ frame: { version: "1", name: "Base Wallet Hygiene Check", iconUrl: `${origin}/favicon.svg`, homeUrl: origin, imageUrl: `${origin}/card/${PAY_TO}.svg`, buttonTitle: "Scan My Base Wallet", splashBackgroundColor: "#0b1120" } }), { headers: { "Content-Type": "application/json" } }));
    if (path === "/api/scan") {
      const addr = String(url.searchParams.get("address") || "").trim();
      if (!EVM_RE.test(addr)) return secHeaders(new Response(JSON.stringify({ error: "Invalid EVM address" }), { status: 400, headers: { "Content-Type": "application/json" } }));
      const scan = await scanWallet(addr);
      return secHeaders(new Response(JSON.stringify({ ...scan, approvals: scan.approvals.slice(0, 2) }), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" } }));
    }
    if (path.startsWith("/card/") && path.endsWith(".svg")) {
      const addr = path.slice(6, -4).trim();
      if (!EVM_RE.test(addr)) return secHeaders(new Response("Invalid address", { status: 400 }));
      const scan = await scanWallet(addr);
      return secHeaders(new Response(renderCardSvg(scan), { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=120" } }));
    }
    if (path === "/api/audit-csv") {
      const addr = String(url.searchParams.get("address") || "").trim(), tx = String(url.searchParams.get("tx") || "").trim();
      if (!EVM_RE.test(addr) || !TX_RE.test(tx)) return secHeaders(new Response("Invalid address or tx hash", { status: 400 }));
      if (!(await verifyUnlockTx(tx))) return secHeaders(new Response(`Payment not verified: send >= $1.00 Base USDC to ${PAY_TO}`, { status: 402 }));
      const scan = await scanWallet(addr);
      const rows = ["token,spender,spender_address,unlimited,allowance", ...scan.approvals.map((a) => [a.token, a.spender, a.spender_addr, a.unlimited, a.amount].join(","))];
      return secHeaders(new Response(rows.join("\n") + "\n", { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=base-hygiene.csv" } }));
    }
    return secHeaders(new Response("Not found", { status: 404 }));
  },
};
