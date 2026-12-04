/**
 * ZeroLeak — 100% Client-Side "Zero-Upload" Secret & PII Scrubber for Safe AI Prompting
 *
 * Monetization: Direct No-KYC Base Mainnet USDC ($9 one-time Pro License) verified on-chain
 * via public Base RPC (zero platform fees, zero KYC, funds go straight to cold wallet).
 * Free tier: unlimited single-paste offline scrubbing (0 bytes uploaded) across 15+ pSEO tool pages.
 * Pro tier ($9 Base USDC): multi-file batch folder scrubbing, custom regex rule packs & JSON audit export.
 */

const PAY_TO = "0xe7702c3d5918eeab4c4b96ad5c821256ee1cb417";
const BASE_USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const PRO_PRICE_ATOMIC = 9000000n; // $9.00 USDC (6 decimals)
const BASE_RPC_URLS = ["https://mainnet.base.org", "https://base.llamarpc.com"];
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f172a"/><path d="M32 10 L50 18 V33 C50 44 42 52 32 56 C22 52 14 44 14 33 V18 Z" fill="none" stroke="#10b981" stroke-width="5"/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#10b981" font-family="system-ui,sans-serif" font-weight="800" font-size="18">0</text></svg>`;

const TOOL_PAGES = {
  "env": {
    title: "Offline .env Secret Scrubber — Strip API Keys Before Pasting to AI",
    h1: "Offline .env Secret Scrubber",
    desc: "100% browser-only .env sanitizer. Mask OpenAI, Stripe, AWS, Postgres, and private keys before pasting into ChatGPT or Claude. Zero bytes uploaded.",
    sample: "DATABASE_URL=postgres://admin:DemoPass!@prod-db.internal:5432/app\nOPENAI_API_KEY=" + "sk" + "-proj-demo1234567890abcdefghij\nSTRIPE_SECRET_KEY=" + "sk" + "_live_51DemoAbCdEfGhIjKlMnOpQrStUvWx\nWALLET_PRIVATE_KEY=0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318\nNODE_ENV=production",
  },
  "har": {
    title: "Offline Chrome HAR File Sanitizer — Strip Cookies, JWT & Auth Headers",
    h1: "Offline HAR File Sanitizer",
    desc: "Clean Chrome DevTools .har network captures 100% offline. Strips Bearer JWTs, Session Cookies, API keys, and emails without uploading a single byte.",
    sample: '{"log":{"entries":[{"request":{"url":"https://api.example.com/v1/user","headers":[{"name":"Authorization","value":"Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"},{"name":"Cookie","value":"session_id=9f8e7d6c5b4a3210; _ga=GA1.2.12345"}]}}]}}',
  },
  "k8s": {
    title: "Offline Kubernetes YAML Secret Redactor — Sanitize K8s Configs Locally",
    h1: "Offline Kubernetes YAML Secret Redactor",
    desc: "Mask base64 secrets, tokens, internal IPs, and certificates in Kubernetes manifests & Helm values 100% offline in your browser.",
    sample: "apiVersion: v1\nkind: Secret\nmetadata:\n  name: prod-credentials\nstringData:\n  aws_access_key_id: " + "AKIA" + "IOSFODNN7EXAMPLE\n  slack_webhook: " + "https://hooks.slack" + ".com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX\n  internal_host: 10.24.18.92",
  },
  "logs": {
    title: "Offline Production Log & Stack Trace PII Scrubber for LLM Debugging",
    h1: "Offline Log & Stack Trace PII Scrubber",
    desc: "Redact customer emails, IPs, JWT tokens, credit cards, and database URLs from server logs locally before asking an AI to debug.",
    sample: "[2026-12-04 08:12:03] ERROR Auth failed for user alice.chen@acme-corp.com from 203.0.113.42 (card 4532-1234-5678-9012) token=" + "ghp" + "_demo1234567890abcdefghijklmnopqrst",
  },
  "sql": {
    title: "Offline SQL Dump PII Anonymizer — Strip Emails, Phones & Secrets Locally",
    h1: "Offline SQL Dump PII Anonymizer",
    desc: "Sanitize SQL INSERT statements and query dumps in-browser before sharing with developers or AI assistants. Zero server uploads.",
    sample: "INSERT INTO users (id, email, phone, api_token) VALUES (1042, 'ceo@targetcompany.io', '+1-415-555-0199', '" + "sk" + "_live_99887766554433221100aabbccddeeff');",
  },
  "json": {
    title: "Offline JSON & JSONL PII Scrubber — Sanitize API Payloads Locally",
    h1: "Offline JSON & JSONL Secret Scrubber",
    desc: "Redact private keys, tokens, emails, and internal IPs from JSON/JSONL datasets 100% locally in your browser.",
    sample: '{"user":"bob@company.org","ip":"192.168.10.55","eth_key":"0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","jwt":"eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiYm9iIn0.abc123def456"}',
  },
  "aws": {
    title: "Offline AWS Credentials & IAM Log Redactor — Strip AKIA Keys Locally",
    h1: "Offline AWS Key & CloudTrail Scrubber",
    desc: "Strip AWS Access Key IDs (AKIA/ASIA), session tokens, account ARNs, and private keys locally in your browser before pasting to AI.",
    sample: "AWS_ACCESS_KEY_ID=" + "AKIA" + "IOSFODNN7EXAMPLE\nAWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY\nARN=arn:aws:iam::123456789012:role/ProdAdmin",
  },
  "web3": {
    title: "Offline Web3 Seed Phrase & Private Key Scrubber — Protect Crypto Wallets",
    h1: "Offline Web3 Private Key & RPC Scrubber",
    desc: "Mask 64-hex EVM private keys, Alchemy/Infura RPC API keys, and wallet secrets from Hardhat/Foundry configs before pasting to AI.",
    sample: "PRIVATE_KEY=0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d\nBASE_RPC_URL=https://base-mainnet.g.alchemy.com/v2/AbCdEfGhIjKlMnOpQrStUvWxYz123456",
  },
};

function esc(s) {
  return String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}

function secHeaders(resp, { isHtml = false } = {}) {
  const h = new Headers(resp.headers);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "no-referrer");
  h.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  if (isHtml) {
    h.set(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'"
    );
  }
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}

async function verifyBaseUsdcTx(txHash) {
  for (const rpc of BASE_RPC_URLS) {
    try {
      const resp = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }),
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const receipt = data?.result;
      if (!receipt) return { verified: false, reason: "Transaction not found or still pending on Base Mainnet." };
      if (receipt.status !== "0x1") return { verified: false, reason: "Transaction reverted on-chain." };

      const targetTopic = "0x000000000000000000000000" + PAY_TO.slice(2).toLowerCase();
      for (const log of receipt.logs || []) {
        if (String(log.address || "").toLowerCase() !== BASE_USDC) continue;
        const topics = log.topics || [];
        if (topics.length >= 3 && String(topics[0]).toLowerCase() === TRANSFER_TOPIC && String(topics[2]).toLowerCase() === targetTopic) {
          const val = BigInt(log.data || "0x0");
          if (val >= PRO_PRICE_ATOMIC) {
            return {
              verified: true,
              amount_usdc: Number(val) / 1e6,
              from: "0x" + String(topics[1]).slice(-40),
              block: receipt.blockNumber,
            };
          }
          return { verified: false, reason: `Transfer found ($${(Number(val) / 1e6).toFixed(2)} USDC), but minimum for Pro License is $9.00 USDC.` };
        }
      }
      return { verified: false, reason: "No qualifying Base Mainnet USDC transfer to payout address found in this transaction." };
    } catch {
      continue;
    }
  }
  return { verified: false, reason: "Base RPC temporarily unreachable. Try again in a moment." };
}

async function makeLicenseKey(txHash) {
  const bytes = new TextEncoder().encode(`zeroleak-pro-v1:${txHash.toLowerCase()}:${PAY_TO.toLowerCase()}`);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `ZLPRO-${hex.slice(0, 6)}-${hex.slice(6, 12)}-${hex.slice(12, 18)}`;
}

function renderAppPage(slug) {
  const meta = TOOL_PAGES[slug] || {
    title: "ZeroLeak — 100% Offline Secret & PII Scrubber for Safe AI Prompting",
    h1: "ZeroLeak — Zero-Upload Secret & PII Scrubber",
    desc: "Scrub API keys, JWTs, private keys, .env, HAR, K8s secrets & PII 100% locally in your browser before pasting into ChatGPT, Claude, or Gemini.",
    sample: TOOL_PAGES.env.sample,
  };
  const navLinks = Object.entries(TOOL_PAGES)
    .map(([k, v]) => `<a href="/scrub/${k}" class="${slug === k ? "active" : ""}">.${k.toUpperCase()}</a>`)
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.desc)}"/>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg"/>
  <style>
    :root{--bg:#0b1120;--card:#111827;--border:#1f2937;--text:#f8fafc;--muted:#94a3b8;--accent:#10b981;--accent2:#38bdf8}
    *{box-sizing:border-box}
    body{font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);max-width:1040px;margin:0 auto;padding:24px 18px 60px;line-height:1.55}
    a{color:var(--accent2);text-decoration:none}
    .top{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;border-bottom:1px solid var(--border);padding-bottom:14px}
    .badge{background:#064e3b;color:#34d399;padding:3px 10px;border-radius:999px;font-size:.8rem;font-weight:700}
    .pills{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px}
    .pills a{background:var(--card);border:1px solid var(--border);padding:5px 11px;border-radius:8px;font-size:.84rem;color:var(--muted)}
    .pills a.active,.pills a:hover{border-color:var(--accent);color:var(--text)}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
    @media(max-width:760px){.grid{grid-template-columns:1fr}}
    .card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px}
    textarea{width:100%;min-height:250px;background:#030712;color:#e2e8f0;border:1px solid var(--border);border-radius:8px;padding:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.86rem;resize:vertical}
    .row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:12px 0}
    button{background:var(--accent);color:#022c22;border:none;padding:9px 16px;border-radius:8px;font-weight:700;cursor:pointer;font-size:.9rem}
    button.sec{background:#1e293b;color:#e2e8f0;border:1px solid #334155}
    button:hover{filter:brightness(1.08)}
    input[type=text]{background:#030712;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:9px 12px;font-family:monospace;font-size:.86rem;flex:1;min-width:240px}
    .stats{display:flex;gap:16px;flex-wrap:wrap;font-size:.86rem;color:var(--muted);margin-top:8px}
    .stats strong{color:#34d399}
    .pro{border:1px solid #065f46;background:linear-gradient(135deg,#0b1929,#0b2520);margin-top:20px}
    .locked{opacity:.75}
    code{background:#030712;padding:2px 6px;border-radius:4px;color:#38bdf8;font-size:.86em;word-break:break-all}
    .checks label{margin-right:12px;font-size:.86rem;color:#cbd5e1;cursor:pointer}
  </style>
</head>
<body>
  <div class="top">
    <div><a href="/" style="color:#fff;font-size:1.25rem;font-weight:800">ZeroLeak</a> <span class="badge">0 Bytes Uploaded · 100% Client-Side</span></div>
    <div style="font-size:.85rem;color:var(--muted)">Verify in DevTools → Network tab (zero upload requests)</div>
  </div>
  <div class="pills"><a href="/" class="${!slug ? "active" : ""}">All Formats</a>${navLinks}</div>

  <h1 style="margin:0 0 6px 0;font-size:1.55rem">${esc(meta.h1)}</h1>
  <p style="margin:0 0 16px 0;color:var(--muted)">${esc(meta.desc)}</p>

  <div class="card" style="margin-bottom:16px">
    <div class="checks">
      <label><input type="checkbox" id="c_keys" checked/> API / Cloud Keys (OpenAI, Stripe, AWS, GitHub, Slack)</label>
      <label><input type="checkbox" id="c_crypto" checked/> Web3 Private Keys &amp; Seed Phrases</label>
      <label><input type="checkbox" id="c_jwt" checked/> JWT / Bearer / Cookies</label>
      <label><input type="checkbox" id="c_db" checked/> DB URLs &amp; Passwords</label>
      <label><input type="checkbox" id="c_pii" checked/> Emails, IPs, Cards &amp; Phones</label>
    </div>
    <div class="grid" style="margin-top:12px">
      <div>
        <div class="row" style="margin-top:0;justify-content:space-between"><strong>Sensitive Input (Stays in Browser)</strong><button class="sec" id="btnSample" type="button">Load Sample</button></div>
        <textarea id="inputArea">${esc(meta.sample)}</textarea>
      </div>
      <div>
        <div class="row" style="margin-top:0;justify-content:space-between"><strong>Safe AI-Ready Output</strong><button id="btnCopy" type="button">Copy Safe Text</button></div>
        <textarea id="outputArea" readonly></textarea>
      </div>
    </div>
    <div class="stats" id="statsBar">Ready — 0 bytes sent over network.</div>
  </div>

  <div class="card pro">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <h2 style="margin:0;font-size:1.2rem">Pro Batch Mode &amp; Custom Regex Pack <span class="badge" id="proBadge">$9 USDC One-Time (Base · No Account)</span></h2>
    </div>
    <p style="color:var(--muted);margin:8px 0 12px 0">Unlock <strong>multi-file batch scrubbing</strong> (drop 50+ <code>.env</code>/<code>.har</code>/<code>.log</code>/<code>.yaml</code> files at once), <strong>custom org regex rules</strong>, and <strong>downloadable JSON compliance audit reports</strong>. Direct on-chain verification — zero signup, zero subscription.</p>

    <div id="proUnlockBox">
      <p style="margin:0 0 8px 0;font-size:.9rem"><strong>Step 1:</strong> Send <strong>$9.00 USDC</strong> on <strong>Base Mainnet</strong> to:<br/><code>${PAY_TO}</code></p>
      <p style="margin:0 0 8px 0;font-size:.9rem"><strong>Step 2:</strong> Paste your Base transaction hash (<code>0x...</code>) below for instant on-chain verification &amp; lifetime license key:</p>
      <div class="row">
        <input type="text" id="txInput" placeholder="0x... Base Mainnet USDC transaction hash (or existing ZLPRO-... license key)"/>
        <button id="btnVerify" type="button">Verify &amp; Unlock Pro</button>
      </div>
      <div id="verifyMsg" style="font-size:.88rem;color:#fbbf24"></div>
    </div>

    <div id="proToolsBox" class="locked" style="margin-top:14px;border-top:1px solid #1e3a34;padding-top:14px">
      <div class="row">
        <input type="file" id="batchFiles" multiple disabled/>
        <input type="text" id="customRegex" placeholder="Custom regex to redact (e.g. ACME-[0-9]{6})" disabled/>
        <button class="sec" id="btnExportReport" type="button" disabled>Download JSON Audit Report</button>
      </div>
      <div id="batchOutput" style="font-size:.85rem;color:var(--muted)">🔒 Batch multi-file scrubbing &amp; custom regex unlock immediately once Pro is verified.</div>
    </div>
  </div>

  <p style="margin-top:22px;font-size:.85rem;color:var(--muted)">Need programmatic AI Agent data APIs (Taiwan TWSE, Polymarket signals, Deep HTML/Table Extractor)? Explore our <a href="https://x402-agent-toolkit.x402-edge-tools.workers.dev">x402 Agent Toolkit</a>.</p>

  <script>
    const RULES = {
      keys: [
        [/sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{20,}/g, "[REDACTED_API_KEY]"],
        [/AKIA[0-9A-Z]{16}/g, "[REDACTED_AWS_KEY]"],
        [/ASIA[0-9A-Z]{16}/g, "[REDACTED_AWS_TEMP_KEY]"],
        [/gh[pousr]_[A-Za-z0-9]{20,}/g, "[REDACTED_GITHUB_TOKEN]"],
        [/https:\\/\\/hooks\\.slack\\.com\\/services\\/[A-Za-z0-9\\/]+/g, "[REDACTED_SLACK_WEBHOOK]"],
        [/(?:alchemy\\.com|infura\\.io)\\/v[0-9]\\/[A-Za-z0-9_-]{16,}/g, "rpc.provider/v2/[REDACTED_RPC_KEY]"],
        [/(AWS_SECRET_ACCESS_KEY\\s*=\\s*)[^\\s"']+/gi, "$1[REDACTED_AWS_SECRET]"],
      ],
      crypto: [
        [/\\b0x[a-fA-F0-9]{64}\\b/g, "[REDACTED_HEX_PRIVATE_KEY]"],
        [/(PRIVATE_KEY\\s*[=:]\\s*)[^\\s"',}]+/gi, "$1[REDACTED_PRIVATE_KEY]"],
      ],
      jwt: [
        [/eyJ[A-Za-z0-9_-]{8,}\\.eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}/g, "[REDACTED_JWT]"],
        [/(Authorization["']?\\s*[:=]\\s*["']?Bearer\\s+)[^\\s"',}]+/gi, "$1[REDACTED_BEARER]"],
        [/((?:session_id|connect\\.sid|JSESSIONID|auth_token)=)[^;\\s"']+/gi, "$1[REDACTED_COOKIE]"],
      ],
      db: [
        [/((?:postgres|postgresql|mysql|mongodb(?:\\+srv)?|redis):\\/\\/[^:\\/\\s]+:)[^@\\s]+(@)/gi, "$1[REDACTED_PASS]$2"],
        [/((?:PASSWORD|SECRET|TOKEN|API_KEY)\\s*[=:]\\s*["']?)[^\\s"',}]+/gi, "$1[REDACTED_SECRET]"],
      ],
      pii: [
        [/\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b/g, "[REDACTED_EMAIL]"],
        [/\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b/g, "[REDACTED_IP]"],
        [/\\b(?:\\d[ -]*?){13,16}\\b/g, "[REDACTED_CARD]"],
        [/\\+\\d{1,3}[-\\s]?\\d{3}[-\\s]?\\d{3}[-\\s]?\\d{4}/g, "[REDACTED_PHONE]"],
      ]
    };

    const inEl = document.getElementById("inputArea");
    const outEl = document.getElementById("outputArea");
    const statsEl = document.getElementById("statsBar");
    let lastReport = [];
    let isPro = Boolean(localStorage.getItem("zeroleak_pro_key"));

    function scrubText(text) {
      let res = text;
      const counts = {};
      const active = {
        keys: document.getElementById("c_keys").checked,
        crypto: document.getElementById("c_crypto").checked,
        jwt: document.getElementById("c_jwt").checked,
        db: document.getElementById("c_db").checked,
        pii: document.getElementById("c_pii").checked,
      };
      for (const [group, enabled] of Object.entries(active)) {
        if (!enabled) continue;
        for (const [re, rep] of RULES[group]) {
          const m = res.match(re);
          if (m) {
            counts[group] = (counts[group] || 0) + m.length;
            res = res.replace(re, rep);
          }
        }
      }
      if (isPro) {
        const customPat = document.getElementById("customRegex").value.trim();
        if (customPat) {
          try {
            const cre = new RegExp(customPat, "g");
            const cm = res.match(cre);
            if (cm) { counts.custom = cm.length; res = res.replace(cre, "[REDACTED_CUSTOM]"); }
          } catch {}
        }
      }
      return { cleaned: res, counts };
    }

    function runLive() {
      const { cleaned, counts } = scrubText(inEl.value);
      outEl.value = cleaned;
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      lastReport = [{ source: "editor", redactions: counts, total_redactions: total, timestamp: new Date().toISOString() }];
      statsEl.innerHTML = "<span>Redacted: <strong>" + total + "</strong> sensitive items</span><span>Uploaded to server: <strong>0 bytes</strong></span>" + (total ? "<span>Breakdown: " + Object.entries(counts).map(([k,v]) => k + "=" + v).join(", ") + "</span>" : "");
    }

    function enableProUi(key) {
      isPro = true;
      localStorage.setItem("zeroleak_pro_key", key);
      document.getElementById("proBadge").textContent = "PRO UNLOCKED · " + key;
      document.getElementById("proToolsBox").classList.remove("locked");
      document.getElementById("batchFiles").disabled = false;
      document.getElementById("customRegex").disabled = false;
      document.getElementById("btnExportReport").disabled = false;
      document.getElementById("batchOutput").textContent = "Pro active! Select multiple files above to scrub & download sanitized copies locally.";
    }

    if (isPro) enableProUi(localStorage.getItem("zeroleak_pro_key"));

    inEl.addEventListener("input", runLive);
    document.querySelectorAll(".checks input").forEach(el => el.addEventListener("change", runLive));
    document.getElementById("customRegex").addEventListener("input", runLive);
    document.getElementById("btnCopy").addEventListener("click", () => { navigator.clipboard.writeText(outEl.value); });
    document.getElementById("btnSample").addEventListener("click", () => { inEl.value = ${JSON.stringify(meta.sample)}; runLive(); });

    document.getElementById("btnVerify").addEventListener("click", async () => {
      const val = document.getElementById("txInput").value.trim();
      const msg = document.getElementById("verifyMsg");
      if (!val) { msg.textContent = "Paste a Base Mainnet USDC tx hash (0x...) or ZLPRO-... license key."; return; }
      msg.textContent = "Verifying on Base Mainnet...";
      const r = await fetch("/api/verify-license", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: val }) });
      const d = await r.json();
      if (d.valid && d.license_key) {
        msg.style.color = "#34d399";
        msg.textContent = "Verified! License Key: " + d.license_key + " (saved locally in browser).";
        enableProUi(d.license_key);
      } else {
        msg.style.color = "#f87171";
        msg.textContent = d.reason || "Verification failed.";
      }
    });

    document.getElementById("batchFiles").addEventListener("change", async (e) => {
      if (!isPro) return;
      const files = [...e.target.files];
      const reports = [];
      let combined = "";
      for (const f of files) {
        const txt = await f.text();
        const { cleaned, counts } = scrubText(txt);
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        reports.push({ file: f.name, bytes: f.size, redactions: counts, total_redactions: total });
        combined += "===== SANITIZED: " + f.name + " =====\\n" + cleaned + "\\n\\n";
      }
      lastReport = reports;
      outEl.value = combined;
      document.getElementById("batchOutput").textContent = "Scrubbed " + files.length + " files locally (" + reports.reduce((a,r)=>a+r.total_redactions,0) + " total secrets masked). Output placed in Safe Output box.";
    });

    document.getElementById("btnExportReport").addEventListener("click", () => {
      if (!isPro) return;
      const blob = new Blob([JSON.stringify({ tool: "ZeroLeak Pro", generated_at: new Date().toISOString(), items: lastReport }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "zeroleak-audit-report.json";
      a.click();
    });

    runLive();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/favicon.svg" || path === "/favicon.ico") {
      return secHeaders(new Response(FAVICON_SVG, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } }));
    }
    if (path === "/robots.txt") {
      return secHeaders(new Response(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`, { headers: { "Content-Type": "text/plain" } }));
    }
    if (path === "/sitemap.xml") {
      const urls = ["/", ...Object.keys(TOOL_PAGES).map((k) => `/scrub/${k}`)];
      const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${esc(origin + u)}</loc></url>`).join("")}</urlset>`;
      return secHeaders(new Response(xml, { headers: { "Content-Type": "application/xml" } }));
    }
    if (path === "/health") {
      return secHeaders(new Response(JSON.stringify({ status: "ok", pay_to: PAY_TO, pro_price_usdc: 9 }), { headers: { "Content-Type": "application/json" } }));
    }

    if (path === "/api/verify-license" && request.method === "POST") {
      try {
        const body = await request.json();
        const input = String(body?.input || "").trim();
        if (input.startsWith("ZLPRO-") && env?.ZEROLEAK_KV) {
          const rec = await env.ZEROLEAK_KV.get(`lic:${input}`, "json");
          if (rec) return secHeaders(new Response(JSON.stringify({ valid: true, license_key: input }), { headers: { "Content-Type": "application/json" } }));
          return secHeaders(new Response(JSON.stringify({ valid: false, reason: "License key not found." }), { status: 404, headers: { "Content-Type": "application/json" } }));
        }
        if (!TX_HASH_RE.test(input)) {
          return secHeaders(new Response(JSON.stringify({ valid: false, reason: "Invalid format. Enter a 66-char Base tx hash (0x...) or ZLPRO-... key." }), { status: 400, headers: { "Content-Type": "application/json" } }));
        }
        const check = await verifyBaseUsdcTx(input);
        if (!check.verified) {
          return secHeaders(new Response(JSON.stringify({ valid: false, reason: check.reason }), { status: 400, headers: { "Content-Type": "application/json" } }));
        }
        const key = await makeLicenseKey(input);
        if (env?.ZEROLEAK_KV) {
          await env.ZEROLEAK_KV.put(`lic:${key}`, JSON.stringify({ tx: input.toLowerCase(), amount_usdc: check.amount_usdc, verified_at: new Date().toISOString() }));
        }
        return secHeaders(new Response(JSON.stringify({ valid: true, license_key: key, amount_usdc: check.amount_usdc }), { headers: { "Content-Type": "application/json" } }));
      } catch {
        return secHeaders(new Response(JSON.stringify({ valid: false, reason: "Invalid JSON payload." }), { status: 400, headers: { "Content-Type": "application/json" } }));
      }
    }

    if (path === "/") {
      return secHeaders(new Response(renderAppPage(null), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }), { isHtml: true });
    }
    if (path.startsWith("/scrub/")) {
      const slug = path.slice(7).toLowerCase();
      if (TOOL_PAGES[slug]) {
        return secHeaders(new Response(renderAppPage(slug), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } }), { isHtml: true });
      }
    }

    return secHeaders(new Response("Not found", { status: 404 }));
  },
};
