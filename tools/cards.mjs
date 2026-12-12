#!/usr/bin/env node
// Draws the four link-preview cards (Open Graph, X, Telegram), one per site, 1200 x 630.
//
//   node tools/cards.mjs        writes docs/media/social/{soi,desk-vn,desk-jp,agency}.png
//
// Every number and quote on a card is read from the project's own data: the first-screen
// preview (tools/preview.mjs), the sample contract, the desk definitions and the agency's
// advertised offer. Nothing is typed in by hand. The build copies each card into its site
// as og.png. Needs Chrome (CHROME=<path> to point elsewhere).
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PREVIEW } from "../sites/soi/js/preview.js";
import { SAMPLES } from "../sites/soi/js/samples.js";
import { OFFERS } from "../sites/agency/js/offers.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "docs", "media", "social");
const FONTS = pathToFileURL(join(ROOT, "sites", "soi", "fonts", "fonts.css")).href;
const ORIGINS = JSON.parse(readFileSync(join(ROOT, "deploy", "origins.json"), "utf8")).prod;
const CHROME = process.env.CHROME || `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`;
const PORT = 9336;
const W = 1200, H = 630, SCALE = 2;

const host = (origin) => new URL(origin).host;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (x) => x.toLocaleString("en-US");
const desk = (file) => JSON.parse(readFileSync(join(ROOT, "desks", file), "utf8"));

// --- the facts ------------------------------------------------------------------------
const sample = SAMPLES.find((s) => s.id === "offer-with-problems");
const preview = PREVIEW.samples["offer-with-problems"];
const service = sample.reading.fees.find((f) => f.kind === "service");
const serviceItem = preview.items.find((i) => i.term === "service");
// The total a worker pays, as Soi's own check adds it up (checks.js: fees_total).
const feesTotal = sample.reading.fees.filter((f) => ["service", "brokerage", "training", "other"].includes(f.kind));
if (new Set(feesTotal.map((f) => f.currency)).size !== 1) throw new Error("Fees in more than one currency; the agency card needs one total.");
const contractTotal = { amount: feesTotal.reduce((sum, f) => sum + f.amount, 0), currency: feesTotal[0].currency };
const advertised = OFFERS.titp.advertised_total;

const vn = desk("sending-vn.json");
const jp = desk("receiving-jp.json");
const vnRule = vn.rules.find((r) => r.id === "vn-l69-a23-4a-service-charge");
const jpRule = jp.rules.find((r) => r.id === "jp-tita-a48-1-no-passport-retention");
const vnQuote = vnRule.quote.split(";")[0];
const jpQuote = "… " + jpRule.quote.slice(jpRule.quote.indexOf("must not retain"));
for (const [label, value] of [["vn quote", vnQuote], ["jp quote", jpQuote]]) {
  if (!value || value.length < 20) throw new Error(`Could not cut the ${label} from the desk definition.`);
}

// --- the drawings ---------------------------------------------------------------------
const base = `
  @import url("${FONTS}");
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; }
  body { font-family: "Be Vietnam Pro", sans-serif; -webkit-font-smoothing: antialiased; }
  .proclaim { font-family: "Bricolage Grotesque", sans-serif; }
  .ledger { font-family: "Xanh Mono", monospace; font-variant-ligatures: none; font-variant-numeric: tabular-nums; }
  .card { position: relative; width: ${W}px; height: ${H}px; padding: 64px 72px; display: flex; flex-direction: column; }
  .foot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; font-size: 22px; }
  h1, p { margin: 0; }
  h1 { text-wrap: balance; }
`;

const soi = `
  <style>
    body { background: #0a101c; color: #f3f7f5; }
    .glow { position: absolute; inset: 0; background:
      radial-gradient(520px 420px at 88% 46%, rgba(255,210,63,0.30), rgba(255,210,63,0.08) 55%, transparent 75%),
      radial-gradient(900px 600px at 10% 110%, rgba(31,63,122,0.35), transparent 70%); }
    .brand { display: flex; align-items: baseline; gap: 14px; position: relative; }
    .mark { font-weight: 700; font-size: 44px; letter-spacing: -0.02em; display: inline-flex; align-items: center; line-height: 1; }
    .o { display: inline-block; width: 0.62em; height: 0.62em; margin: 0.1em 0.04em 0; border-radius: 50%; background: #ffd23f; box-shadow: 0 0 22px 4px rgba(255,210,63,0.55); }
    .sub { font-size: 22px; color: #aeb8c9; }
    .left { position: relative; width: 640px; margin-top: 56px; }
    h1 { font-size: 86px; line-height: 0.98; letter-spacing: -0.035em; font-weight: 750; }
    .lead { margin-top: 26px; font-size: 25px; line-height: 1.45; color: #c9d1de; max-width: 600px; }
    .slip { position: absolute; right: 72px; top: 132px; width: 410px; background: #fdfefc; color: #16223b;
      border-radius: 6px 6px 14px 14px; padding: 30px 30px 28px; transform: rotate(2.2deg);
      box-shadow: 0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,210,63,0.35), 0 0 90px rgba(255,210,63,0.22);
      border-top: 4px dashed #16223b; }
    .slip .from { font-size: 16px; color: #4a566f; font-weight: 500; }
    .slip .big { margin-top: 10px; font-size: 38px; line-height: 1.04; letter-spacing: -0.02em; font-weight: 700; }
    .slip .big b { color: #a3261b; }
    .slip .line { margin-top: 22px; padding-top: 18px; border-top: 1px solid #cbd5d0; font-size: 21px; line-height: 1.55; }
    .hl { background: #ffd23f; padding: 0 5px; border-radius: 3px; }
    .slip .over { color: #a3261b; }
    .foot { position: relative; color: #aeb8c9; }
    .foot .url { color: #ffd23f; font-size: 24px; }
  </style>
  <div class="card">
    <div class="glow"></div>
    <div class="brand"><span class="mark proclaim">S<span class="o"></span>i</span><span class="sub">a light table for contracts</span></div>
    <div class="left">
      <h1 class="proclaim">Is this contract safe to sign?</h1>
      <p class="lead">An agent in your browser checks a work-abroad contract against the rules Vietnam and Japan publish. The agency never learns you checked.</p>
    </div>
    <div class="slip">
      <p class="from">From the sample contract</p>
      <p class="big proclaim"><b>${preview.raise}</b> terms differ from published rules</p>
      <p class="line ledger">Service charge <span class="hl">${n(service.amount)}&nbsp;${esc(service.currency)}</span><br>
        <span class="over">≈ ${n(serviceItem.numbers.charged)} yen</span><br>
        Ceiling ${n(serviceItem.numbers.limit)} yen</p>
    </div>
    <div class="foot"><span class="url ledger">${esc(host(ORIGINS.SOI_ORIGIN))}</span><span>Open Agentic Web Challenge</span></div>
  </div>`;

function deskCard(d, { origin, quote, quoteLang, source, seal }) {
  const accent = d.accent;
  const title = d.brand.replace(/\s*\(unofficial\)\s*$/i, "");
  const [kind, place] = title.split(":").map((s) => s.trim());
  return `
  <style>
    body { background: #e6edea; color: #16223b; }
    .wash { position: absolute; inset: 0; background: radial-gradient(700px 500px at 100% 0%, #f3f7f5, transparent 70%); }
    .top { position: relative; display: flex; align-items: center; gap: 30px; }
    .seal { flex: none; width: 108px; height: 108px; border: 9px solid ${accent}; display: grid; place-items: center; }
    .seal::after { content: ""; width: 46px; height: 46px; border: 5px solid ${accent}; }
    .seal-circle, .seal-circle::after { border-radius: 50%; }
    .seal-square { border-radius: 10px; } .seal-square::after { border-radius: 4px; }
    .eyebrow { font-size: 20px; letter-spacing: 0.08em; color: #4a566f; text-transform: uppercase; }
    h1 { margin-top: 6px; font-size: 54px; line-height: 1.0; letter-spacing: -0.03em; font-weight: 700; }
    h1 .place { color: ${accent}; }
    .count { position: relative; margin-top: 34px; display: flex; align-items: baseline; gap: 18px; }
    .count b { font-size: 96px; line-height: 0.9; letter-spacing: -0.04em; font-weight: 750; color: ${accent}; }
    .count span { font-size: 28px; line-height: 1.3; font-weight: 500; max-width: 760px; }
    .quote { position: relative; margin-top: 30px; background: #fdfefc; border-left: 6px solid ${accent}; border-radius: 0 12px 12px 0; padding: 20px 26px; box-shadow: 0 10px 30px rgba(22,34,59,0.08); }
    .quote p { font-size: 25px; line-height: 1.45; }
    .quote .src { margin-top: 8px; font-family: "Be Vietnam Pro", sans-serif; font-size: 18px; color: #4a566f; }
    .foot { position: relative; color: #4a566f; }
    .foot .url { color: ${accent}; font-size: 24px; }
  </style>
  <div class="card">
    <div class="wash"></div>
    <div class="top">
      <span class="seal seal-${seal}"></span>
      <div>
        <p class="eyebrow ledger">Unofficial · community-run · open source</p>
        <h1 class="proclaim">${esc(kind)}: <span class="place">${esc(place)}</span></h1>
      </div>
    </div>
    <div class="count"><b class="proclaim">${d.rules.length}</b><span>published rules, each quoted word for word</span></div>
    <div class="quote"><p class="ledger" lang="${quoteLang}">${esc(quote)}</p><p class="src">${esc(source)}</p></div>
    <div class="foot"><span class="url ledger">${esc(host(origin))}</span><span>Any agentic website can ask this desk</span></div>
  </div>`;
}

const agency = `
  <style>
    body { background: #f3efe6; color: #1c1c1c; }
    .strip { position: absolute; left: 0; right: 0; top: 0; background: #1c1c1c; color: #fff; font-size: 20px; padding: 14px 72px; }
    .card { padding-top: 96px; }
    .brand { display: flex; align-items: center; gap: 18px; color: #b3541e; font-size: 26px; font-weight: 600; }
    .tri { width: 0; height: 0; border-left: 22px solid transparent; border-right: 22px solid transparent; border-bottom: 38px solid #b3541e; }
    h1 { margin-top: 18px; font-size: 58px; line-height: 1.05; letter-spacing: -0.025em; font-weight: 700; max-width: 1000px; }
    .pair { margin-top: 42px; display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
    .box { background: #fff; border: 1px solid #d9d2c3; border-radius: 16px; padding: 24px 28px; }
    .box .k { font-size: 22px; color: #555; }
    .box .v { margin-top: 6px; font-size: 64px; line-height: 1; letter-spacing: -0.03em; font-weight: 700; }
    .box .v small { font-size: 28px; letter-spacing: 0; margin-left: 8px; }
    .box.contract { border-color: #a3261b; box-shadow: inset 6px 0 0 #a3261b; }
    .box.contract .v { color: #a3261b; }
    .foot { color: #555; }
    .foot .url { color: #b3541e; font-size: 24px; }
  </style>
  <div class="card">
    <p class="strip ledger">Fictional demo site · this agency does not exist</p>
    <p class="brand"><span class="tri"></span><span lang="vi">Bến Mới Manpower</span></p>
    <h1 class="proclaim">The agency in Soi’s sample. Its own assistant and its contract disagree.</h1>
    <div class="pair">
      <div class="box"><p class="k">Its assistant says a worker pays</p><p class="v proclaim">${n(advertised.amount)}<small>${esc(advertised.currency)}</small></p></div>
      <div class="box contract"><p class="k">Its contract says</p><p class="v proclaim">${n(contractTotal.amount)}<small>${esc(contractTotal.currency)}</small></p></div>
    </div>
    <div class="foot"><span class="url ledger">${esc(host(ORIGINS.AGENCY_ORIGIN))}</span><span>Asked in the worker’s browser, unseen by the agency</span></div>
  </div>`;

const CARDS = {
  soi,
  "desk-vn": deskCard(vn, { origin: ORIGINS.SENDING_ORIGIN, quote: vnQuote, quoteLang: vnRule.quote_lang, source: `${vnRule.source.title.split(" on ")[0]}, ${vnRule.source.locator}`, seal: vn.seal }),
  "desk-jp": deskCard(jp, { origin: ORIGINS.RECEIVING_ORIGIN, quote: jpQuote, quoteLang: jpRule.quote_lang, source: `Technical Intern Training Act (Act No. 89 of 2016), ${jpRule.source.locator}`, seal: jp.seal }),
  agency,
};

// --- render ---------------------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const work = mkdtempSync(join(tmpdir(), "soi-cards-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(work, "profile")}`, "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
try {
  let target;
  for (let i = 0; i < 50 && !target; i += 1) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page"); } catch { /* not up yet */ }
  }
  if (!target) throw new Error("Chrome did not start.");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 0;
  const waiting = new Map();
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id && waiting.has(m.id)) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.reject(new Error(m.error.message)); else w.resolve(m.result); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });
  mkdirSync(OUT, { recursive: true });
  for (const [name, body] of Object.entries(CARDS)) {
    const file = join(work, `${name}.html`);
    writeFileSync(file, `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${base}</style></head><body>${body}</body></html>`);
    await send("Page.navigate", { url: pathToFileURL(file).href });
    for (let i = 0; i < 40 && (await js("document.readyState")) !== "complete"; i += 1) await sleep(100);
    await js("document.fonts.ready.then(() => document.fonts.size)");
    const fallback = await js(`[...document.fonts].filter((f) => f.status === "error").map((f) => f.family)`);
    if (fallback?.length) throw new Error(`${name}: fonts failed to load: ${fallback.join(", ")}`);
    const overflow = await js(`[...document.querySelectorAll(".card *")].some((el) => { const r = el.getBoundingClientRect(); return r.right > ${W} + 0.5 || r.bottom > ${H} + 0.5; })`);
    if (overflow) throw new Error(`${name}: something runs off the card.`);
    await sleep(150);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
    console.log(`saved docs/media/social/${name}.png`);
  }
  ws.close();
} finally {
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  chrome.kill();
  await Promise.race([exited, sleep(3000)]);
  // Chrome's helpers can hold the profile a moment longer; a leftover temp folder is harmless.
  try { rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch { console.warn(`note: could not remove ${work}`); }
}
