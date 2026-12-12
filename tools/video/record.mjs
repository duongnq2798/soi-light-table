#!/usr/bin/env node
// Records the demo: drives the live Soi site in headless Chrome through the DevTools
// protocol and saves every screencast frame with its timestamp.
//
//   node tools/video/record.mjs        writes demo/frames/*.jpg and demo/timeline.json
//
// Everything on screen is the real site doing the real run. The only thing added is a
// drawn pointer (a headless browser has none), so a viewer can see what is pressed.
// Each shot lasts at least as long as its narration clip: the entrant's own recording in
// demo/voice/ when there is one, else the placeholder in demo/audio/. Record your voice first.
// The run must be read by the site's reader (a real model): if it falls back to the scripted
// demo, recording stops, because the narration says a real model reads. VIDEO_ALLOW_SCRIPTED=1 overrides.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SHOTS, clipFor } from "./shots.mjs";

const SITE = process.env.SOI_URL || "https://soi-light-table.pages.dev/";
const DESK = process.env.DESK_URL || "https://sending-rules-vn.pages.dev/";
const CHROME = process.env.CHROME || `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`;
const PORT = 9333;
const VIEW = { width: 1280, height: 688, scale: 1.5 }; // 1920 x 1032 frames; the editor adds a 48 px address bar
const PAD = 0.35; // seconds of quiet after each narration clip (the clips keep a little air of their own)
const demo = new URL("../../demo/", import.meta.url);
const frames = new URL("frames/", demo);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clipSeconds = (id) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", fileURLToPath(new URL(clipFor(id, (name) => existsSync(new URL(name, demo))), demo))]).toString().trim());

const profile = fileURLToPath(new URL("chrome-profile/", demo));
rmSync(profile, { recursive: true, force: true });
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--lang=en-US", `--window-size=${VIEW.width},${VIEW.height}`, "about:blank"], { stdio: "ignore" });

let target;
for (let i = 0; i < 50 && !target; i += 1) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page"); } catch { /* not up yet */ }
}
if (!target) { chrome.kill(); throw new Error("Chrome did not start."); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 0;
const waiting = new Map();
const saved = [];
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  } else if (message.method === "Page.screencastFrame") {
    const { data, metadata, sessionId } = message.params;
    const name = `f${String(saved.length).padStart(5, "0")}.jpg`;
    writeFileSync(new URL(name, frames), Buffer.from(data, "base64"));
    saved.push({ name, t: clock0 === null ? 0 : (Date.now() - clock0) / 1000 });
    send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  }
};
function send(method, params = {}) {
  const id = ++nextId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }));
}
async function js(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
let clock0 = null;
const clock = () => (Date.now() - clock0) / 1000;

// --- the drawn pointer and small helpers that run in the page --------------------------
const HELPERS = `
  (() => {
    if (window.__demo) return;
    const dot = document.createElement("div");
    dot.style.cssText = "position:fixed;left:0;top:0;width:22px;height:22px;margin:-4px 0 0 -4px;z-index:2147483647;pointer-events:none;transition:transform 700ms cubic-bezier(.2,.8,.2,1);transform:translate(640px,360px)";
    dot.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 17 L7.5 13.2 L10.4 19.6 L13 18.4 L10.2 12.2 L16 12 Z" fill="#16223b" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.documentElement.append(dot);
    window.__demo = {
      move(x, y) { dot.style.transform = "translate(" + x + "px," + y + "px)"; },
      rect(selector, text) {
        const all = [...document.querySelectorAll(selector)];
        const el = text ? all.find((e) => e.textContent.includes(text)) : all[0];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      },
      scroll(selector, block, offset) {
        const el = document.querySelector(selector);
        if (!el) return false;
        const top = el.getBoundingClientRect().top + scrollY - (block === "center" ? (innerHeight - el.getBoundingClientRect().height) / 2 : 0) + (offset || 0);
        window.scrollTo({ top, behavior: "smooth" });
        return true;
      },
    };
  })();
`;
const move = async (x, y, wait = 750) => { await js(`window.__demo.move(${Math.round(x)}, ${Math.round(y)})`); await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y }); await sleep(wait); };
const rect = (selector, text) => js(`window.__demo.rect(${JSON.stringify(selector)}, ${JSON.stringify(text || "")})`);
const scroll = async (selector, block = "start", offset = 0, wait = 900) => { await js(`window.__demo.scroll(${JSON.stringify(selector)}, ${JSON.stringify(block)}, ${offset})`); await sleep(wait); };
async function press(x, y, holdMs = 90) {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await sleep(holdMs);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function click(selector, text, holdMs) {
  // A control inside a scrolling panel can be in the viewport yet hidden by the panel's
  // edge: scroll the panel first.
  const clipped = await js(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const r = el.getBoundingClientRect();
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === "visible") continue;
      const q = p.getBoundingClientRect();
      if (r.top < q.top || r.bottom > q.bottom) { el.scrollIntoView({block: "nearest", behavior: "smooth"}); return true; }
    }
    return false;
  })()`);
  if (clipped) await sleep(900);
  let r = await rect(selector, text);
  if (!r) throw new Error(`Nothing to press: ${selector} ${text || ""}`);
  // Bring the control into view first: a press outside the viewport lands on nothing.
  if (r.bottom > VIEW.height - 24 || r.top < 70) {
    await js(`window.scrollBy({top: ${Math.round(r.y - VIEW.height / 2)}, behavior: "smooth"})`);
    await sleep(800);
    r = await rect(selector, text);
  }
  await move(r.x, r.y);
  await press(r.x, r.y, holdMs);
  return r;
}
async function until(expression, seconds, what) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await js(expression)) return;
    await sleep(250);
  }
  const state = await js(`JSON.stringify({status: document.querySelector('#lamp-status')?.textContent, asked: [...document.querySelectorAll('.asked-item')].map(li => (li.dataset.step||'') + ':' + li.dataset.lamp + ':' + (li.querySelector('.asked-state')?.textContent||'')), cards: [...document.querySelectorAll('.ask-card h3')].map(h => h.textContent)})`).catch(() => '');
  throw new Error(`Timed out waiting for: ${what}. Page state: ${state}`);
}

// --- the shots -------------------------------------------------------------------------
const timeline = [];
async function shot(id, action) {
  const start = clock();
  const from = start;
  await action();
  const need = clipSeconds(id) + PAD;
  const left = need - (clock() - start);
  if (left > 0) await sleep(left * 1000);
  await js("document.title"); // settle
  timeline.push({ id, from, to: null, wall: clock() - start, narration: need });
  console.log(`${id}: ${(clock() - start).toFixed(1)}s on screen for ${need.toFixed(1)}s of narration`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: VIEW.width, height: VIEW.height, deviceScaleFactor: VIEW.scale, mobile: false });
  await send("Page.navigate", { url: SITE });
  await until("document.readyState === 'complete' && !!document.querySelector('.clause')", 60, "the page");
  await until("!!window.__nsweb && /Agents ready/.test(document.querySelector('#assistant-status').textContent)", 90, "the agents");
  await js(HELPERS);
  await sleep(600);
  await send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  clock0 = Date.now();
  await sleep(400);

  await shot("01-problem", async () => { await move(430, 250, 1200); });
  await shot("02-soi", async () => {
    await scroll(".sheet-head", "start", -90);
    const r = await rect(".sheet-redaction");
    if (r) await move(r.left + 120, r.y);
  });
  await shot("03-lamp", async () => {
    await scroll(".hero", "start", -20, 800);
    const r = await rect("#lamp");
    await move(r.x, r.y);
    await press(r.x, r.y, 800); // hold to light
    await until("!!document.querySelector('.ask-card')", 60, "the first consent card");
    await scroll("[data-step='sending']", "start", -120);
  });
  await shot("04-desk-vn", async () => {
    const host = await rect("[data-step='sending'] .ask-card .ledger");
    await move(host.x, host.y, 1500);
    const request = await rect("[data-step='sending'] .ask-request");
    await move(request.left + 60, request.y, 1500);
    await move(request.right - 80, request.y, 1500);
    await sleep(Math.max(0, (clipSeconds("04-desk-vn") - 6.2) * 1000));
    await click("[data-step='sending'] .ask-card .btn-primary");
  });
  await shot("05-desk-jp", async () => {
    await until("!!document.querySelector('[data-step=\"receiving\"] .ask-card')", 90, "the second consent card");
    await scroll("[data-step='receiving']", "start", -160);
    await sleep(1800);
    await click("[data-step='receiving'] .ask-card .btn-primary");
  });
  await shot("06-agency", async () => {
    await until("!!document.querySelector('[data-step=\"agency\"] .ask-card')", 90, "the third consent card");
    await scroll("[data-step='agency']", "start", -220);
    await sleep(1600);
    await click("[data-step='agency'] .ask-card .btn-primary");
    await until("!!document.querySelector('#slip-title')", 120, "the end of the run");
    const scripted = await js("/scripted demo/i.test(document.querySelector('#slip').innerText)");
    console.log(`reader: ${scripted ? "the scripted demo, no AI" : "a real model"}`);
    if (scripted && process.env.VIDEO_ALLOW_SCRIPTED !== "1") throw new Error("This run fell back to the scripted demo (the reader's allowance may be used up for today), but the narration says a real model reads. Record again after 07:00 Vietnam time.");
    await scroll("#clause-c6", "start", -40);
    const note = await rect("#clause-c6 .note[data-verdict='differs'] .note-numbers");
    if (note) await move(note.x, note.y);
  });
  await shot("07-notes", async () => {
    await scroll("#clause-c8", "start", -40, 1500);
    await scroll("#clause-c10", "start", -40, 1300);
    await click("#clause-c11 .note details summary");
    await sleep(600);
    await scroll("#clause-c11", "start", -40, 1200);
  });
  await shot("08-slip", async () => {
    await scroll("#slip", "start", -30, 1100);
    await js("window.scrollTo({top: 0}); document.querySelector('[data-lang=vi]').click(); document.querySelector('#slip').scrollIntoView({block: 'start'}); window.scrollBy(0, -30)");
    await sleep(2400);
    await js("document.querySelector('[data-lang=en]').click(); document.querySelector('#slip').scrollIntoView({block: 'start'}); window.scrollBy(0, -30)");
    await sleep(500);
  });
  await shot("09-negotiate", async () => {
    await scroll(".negotiation", "center", 0, 1100);
    await click(".negotiation .btn-primary");
    await until("!!document.querySelector('[data-step=\"agency\"] .ask-card')", 60, "the proposal card");
    await sleep(900);
    const request = await rect("[data-step='agency'] .ask-request");
    await move(request.left + 60, request.top + 14, 1300);
    await move(request.right - 120, request.bottom - 14, 1500);
    await click("[data-step='agency'] .ask-card .btn-primary");
    await until("!!document.querySelector('.negotiation[data-outcome]')", 120, "the arbiter's outcome");
    await scroll(".negotiation", "start", -40, 900);
    const title = await rect("#negotiation-title");
    await move(title.left + 200, title.y);
  });
  await shot("10-measured", async () => {
    await scroll(".neg-open", "center", 0, 1500);
    await click(".negotiation details summary");
    await sleep(700);
    await scroll(".negotiation details", "center", 0, 900);
  });
  await shot("11-desk-kit", async () => {
    await send("Page.navigate", { url: DESK });
    await until("document.readyState === 'complete' && !!document.querySelector('.rule')", 60, "the desk page");
    await js(HELPERS);
    await sleep(1200);
    await scroll(".topic", "start", -20, 1600);
    await js("window.scrollBy({top: 520, behavior: 'smooth'})");
    await sleep(1800);
    await js("window.scrollTo({top: 0, behavior: 'smooth'})");
  });
  await sleep(500);
  await send("Page.stopScreencast");
  for (let i = 0; i < timeline.length; i += 1) timeline[i].to = i + 1 < timeline.length ? timeline[i + 1].from : clock();
  writeFileSync(new URL("timeline.json", demo), JSON.stringify({ site: SITE, desk: DESK, view: VIEW, end: clock(), frames: saved, shots: timeline }, null, 1));
  console.log(`${saved.length} frames, ${clock().toFixed(1)}s recorded`);
} finally {
  try { ws.close(); } catch { /* closing */ }
  chrome.kill();
  await sleep(500);
  // Chrome can hold its profile a moment after it exits: a leftover folder (git-ignored) is not a failed run.
  try {
    if (existsSync(profile)) rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  } catch (error) {
    console.warn(`left the Chrome profile in place (${error.code}): ${profile}`);
  }
}
