// One-off: turn the Google Fonts CSS (gf.css) into self-hosted woff2 files + fonts.css.
// Fonts are OFL-licensed; licences are written next to them. Run: node tools/fetch-fonts.mjs
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL("../sites/soi/fonts/", import.meta.url);
const css = readFileSync(new URL("gf.css", dir), "utf8");
const blocks = [...css.matchAll(/\/\* ([a-z-]+) \*\/\s*@font-face \{([^}]+)\}/g)];
let out = "/* Self-hosted subsets (vietnamese + latin). Licences: OFL-*.txt in this folder. */\n";
for (const [, subset, body] of blocks) {
  if (subset !== "vietnamese" && subset !== "latin") continue;
  const get = (k) => body.match(new RegExp(k + ":\s*([^;]+);"))[1].trim();
  const family = get("font-family").replace(/'/g, "");
  const style = get("font-style"), weight = get("font-weight");
  const url = body.match(/url\(([^)]+)\)/)[1];
  const range = get("unicode-range");
  const file = `${family.toLowerCase().replace(/ /g, "-")}-${style === "italic" ? "italic-" : ""}${weight.replace(" ", "_")}-${subset}.woff2`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  writeFileSync(new URL(file, dir), Buffer.from(await res.arrayBuffer()));
  out += `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url("./${file}") format("woff2");unicode-range:${range}}\n`;
}
writeFileSync(new URL("fonts.css", dir), out);
console.log(out.split("\n").length - 2, "faces written");
