#!/usr/bin/env node
// Takes the Devpost gallery screenshots from the live site: one real run in headless Chrome,
// pressed through the DevTools protocol. Nothing is drawn on the page; no captions.
//
//   node tools/screenshots.mjs        writes docs/media/devpost/*.png (1800 x 1200, 3:2)
//
// The run uses the site's own reader, so it spends one run of the daily allowance (per
// visitor address, per UTC day). If the run falls back to the scripted demo, the script
// stops and keeps the screenshots already there: the gallery shows a real model's run.
// SHOTS_OUT=<folder> writes elsewhere; SHOTS_ALLOW_SCRIPTED=1 accepts a scripted run (for
// trying the script against a local build, whose reader is always the scripted one).
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, existsSync, readdirSync, renameSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = process.env.SOI_URL || "https://soi-light-table.pages.dev/";
const DESK = process.env.DESK_URL || "https://sending-rules-vn.pages.dev/";
const CHROME = process.env.CHROME || `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`;
const PORT = 9334;
const VIEW = { width: 1200, height: 800, scale: 1.5 };
const PHONE = { width: 390, height: 844, scale: 3 };
const finalOut = process.env.SHOTS_OUT ? pathToFileURL(resolve(process.env.SHOTS_OUT) + sep) : new URL("../docs/media/devpost/", import.meta.url);
const out = new URL(".staging/", finalOut);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fileURLToPath(new URL("../demo/chrome-profile-shots/", import.meta.url));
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
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id && waiting.has(message.id)) {
    const { resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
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
async function until(expression, seconds, what) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await js(expression)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for: ${what}`);
}
// Scroll so the element's top sits `offset` px below the top of the viewport, instantly.
const scrollTo = (selector, offset = 24) => js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - ${offset}, behavior: "instant" }); return true; })()`);
const click = (selector) => js(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error("Nothing to press: ${selector.replace(/"/g, "'")}"); el.click(); return true; })()`);
async function view({ width, height, scale }, mobile = false) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile });
}
async function shoot(name) {
  await sleep(700); // let transitions and the lamp's light settle
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(new URL(`${name}.png`, out), Buffer.from(data, "base64"));
  console.log(`saved ${name}.png`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await view(VIEW);
  await send("Page.navigate", { url: SITE });
  await until("document.readyState === 'complete' && !!document.querySelector('.clause')", 60, "the page");
  await until("!!window.__nsweb && /Agents ready/.test(document.querySelector('#assistant-status').textContent)", 90, "the agents");
  await sleep(800);

  await shoot("01-first-screen");
  await scrollTo(".sheet-head", 90);
  await shoot("02-contract-tags");

  // Hold the lamp (a long press, as a visitor would).
  await js("window.scrollTo({ top: 0, behavior: 'instant' })");
  const lamp = await js("(() => { const r = document.querySelector('#lamp').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
  await send("Input.dispatchMouseEvent", { type: "mousePressed", ...lamp, button: "left", clickCount: 1 });
  await sleep(800);
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...lamp, button: "left", clickCount: 1 });
  const started = Date.now();
  await until("!!document.querySelector('[data-step=\"sending\"] .ask-card')", 90, "the first consent card");
  console.log("reader line:", await js("document.querySelector('#assistant-status')?.textContent.trim()"));
  // The whole card, down to its buttons, at the bottom of the screen.
  // The "Who was asked" column scrolls on its own, so let the browser scroll every ancestor.
  await js(`document.querySelector("[data-step='sending'] .ask-card").scrollIntoView({ block: "end", behavior: "instant" })`);
  await shoot("03-consent-card");
  await click("[data-step='sending'] .ask-card .btn-primary");

  await until("!!document.querySelector('[data-step=\"receiving\"] .ask-card')", 90, "the second consent card");
  await click("[data-step='receiving'] .ask-card .btn-primary");
  await until("!!document.querySelector('[data-step=\"agency\"] .ask-card')", 90, "the third consent card");
  await scrollTo("[data-step='agency']", 160);
  await shoot("04-agency-card");
  await click("[data-step='agency'] .ask-card .btn-primary");
  await until("!!document.querySelector('#slip-title')", 150, "the end of the run");
  console.log(`run: ${((Date.now() - started) / 1000).toFixed(0)} s from the lamp to the slip`);
  const scripted = await js("/scripted demo/i.test(document.querySelector('#slip').innerText)");
  console.log(`reader: ${scripted ? "the scripted demo, no AI" : "a real model"}`);
  if (scripted && process.env.SHOTS_ALLOW_SCRIPTED !== "1") throw new Error("This run fell back to the scripted demo (the reader's allowance may be used up for today). Nothing was replaced.");

  await scrollTo("#clause-c6", 40);
  await shoot("05-marked-contract");
  await js("document.querySelector('#clause-c11 .note details')?.setAttribute('open', '')");
  await scrollTo("#clause-c11", 40);
  await shoot("06-rule-words");

  await js("document.querySelector('[data-lang=vi]').click()");
  await sleep(600);
  await scrollTo("#slip", 30);
  await shoot("07-slip-vietnamese");
  await js("document.querySelector('[data-lang=en]').click()");
  await sleep(600);

  await scrollTo(".negotiation", 40);
  await click(".negotiation .btn-primary");
  await until("!!document.querySelector('[data-step=\"agency\"] .ask-card')", 60, "the proposal card");
  await click("[data-step='agency'] .ask-card .btn-primary");
  await until("!!document.querySelector('.negotiation[data-outcome]')", 150, "the arbiter's outcome");
  await scrollTo(".negotiation", 40);
  await shoot("08-negotiation");

  await send("Page.navigate", { url: DESK });
  await until("document.readyState === 'complete' && !!document.querySelector('.rule')", 60, "the desk page");
  await sleep(800);
  await shoot("09-rules-desk");

  // The first screen on a phone, in Vietnamese, as a new visitor sees it: forget the run.
  await send("Storage.clearDataForOrigin", { origin: new URL(SITE).origin, storageTypes: "all" });
  await view(PHONE, true);
  await send("Page.navigate", { url: SITE });
  await until("document.readyState === 'complete' && !!document.querySelector('.clause')", 60, "the page on a phone");
  await js("document.querySelector('[data-lang=vi]').click()");
  await sleep(1200);
  await shoot("10-phone-vietnamese");
  for (const name of readdirSync(out)) renameSync(new URL(name, out), new URL(name, finalOut));
  console.log(`written to ${fileURLToPath(finalOut)}`);
} finally {
  try { ws.close(); } catch { /* closing */ }
  chrome.kill();
  await sleep(500);
  rmSync(out, { recursive: true, force: true });
  // Chrome can hold its profile a moment after it exits: a leftover folder (git-ignored) is not a failed run.
  try {
    if (existsSync(profile)) rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  } catch (error) {
    console.warn(`left the Chrome profile in place (${error.code}): ${fileURLToPath(profile)}`);
  }
}
