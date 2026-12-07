#!/usr/bin/env node
// Draws the video's title cards as 1920x1080 PNGs with headless Chrome, in the product's
// own typefaces and colours. Every figure on a card is a published one, with its source
// printed on the card (see docs/RESEARCH.md for the links).
//   node tools/video/cards/make-cards.mjs      writes demo/cards/*.png
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CHROME = process.env.CHROME || [process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"].join("/");
const out = new URL("../../../demo/cards/", import.meta.url);
const fonts = new URL("../../../sites/soi/fonts/", import.meta.url).href;
mkdirSync(out, { recursive: true });

const CARDS = {
  "stat-workers": { big: "605,906", line: "Vietnamese workers in Japan: the largest group of foreign workers there, 23.6% of all.", source: "Ministry of Health, Labour and Welfare of Japan. Status of foreign workers, as of October 2025." },
  "stat-fees": { big: "688,143 yen", line: "What a Vietnamese technical intern paid, on average, to a sending organisation or broker before leaving. Average debt: 674,480 yen.", source: "Immigration Services Agency of Japan. Survey of costs paid by technical interns, published July 2022." },
  "measured": { big: "62 / 62", line: "Facts read correctly by two Claude models across nine test contracts. The contracts were written by the builder; measured in scripts, outside the browser.", source: "tools/eval-reader.mjs in the repository. Results: docs/reader-eval-hard.json." },
  "end": { brand: true, big: "Soi", line: "Hold a work-abroad contract up to the light.", source: "soi-light-table.pages.dev     github.com/duongnq2798/soi-light-table     Desk Kit, open source, Apache-2.0" },
};

const page = (card) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url("${fonts}bricolage-grotesque-200_800-latin.woff2") format("woff2")}
@font-face{font-family:"Be Vietnam Pro";font-weight:400;src:url("${fonts}be-vietnam-pro-400-latin.woff2") format("woff2")}
@font-face{font-family:"Xanh Mono";src:url("${fonts}xanh-mono-400-latin.woff2") format("woff2")}
html,body{margin:0;width:1920px;height:1080px;background:#0a101c;color:#eef2f7;overflow:hidden}
.wrap{position:absolute;left:150px;top:0;bottom:0;width:1500px;display:flex;flex-direction:column;justify-content:center;gap:34px}
.glow{position:absolute;right:-260px;top:-260px;width:1100px;height:1100px;border-radius:50%;background:radial-gradient(circle,rgba(255,221,120,.34),rgba(255,221,120,.1) 45%,transparent 68%)}
.ring{width:74px;height:74px;border-radius:50%;background:#ffd23f;position:relative;box-shadow:0 0 0 8px rgba(255,210,63,.14),0 0 60px 8px rgba(255,210,63,.45)}
.ring::after{content:"";position:absolute;inset:30%;border-radius:50%;background:#0a101c}
.big{font-family:"Bricolage Grotesque";font-weight:700;font-size:${card.brand ? 260 : 220}px;line-height:.95;letter-spacing:-.03em;color:${card.brand ? "#eef2f7" : "#ffd23f"}}
.line{font-family:"Be Vietnam Pro";font-size:50px;line-height:1.32;max-width:1380px;color:#eef2f7}
.source{font-family:"Xanh Mono";font-size:28px;line-height:1.5;color:#a9b6cc;white-space:pre-wrap}
</style><div class="glow"></div><div class="wrap"><div class="ring"></div><div class="big">${card.big}</div><div class="line">${card.line}</div><div class="source">${card.source}</div></div>`;

for (const [name, card] of Object.entries(CARDS)) {
  const html = new URL(`${name}.html`, out);
  writeFileSync(html, page(card));
  execFileSync(CHROME, ["--headless=new", `--user-data-dir=${fileURLToPath(new URL("profile/", out))}`, "--no-first-run", "--disable-gpu", "--hide-scrollbars", "--window-size=1920,1080", "--force-device-scale-factor=1", "--virtual-time-budget=4000", `--screenshot=${fileURLToPath(new URL(`${name}.png`, out))}`, html.href], { stdio: "ignore", timeout: 60000 });
  console.log(`${name}.png`);
}
