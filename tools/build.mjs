#!/usr/bin/env node
// Builds the four sites for one deployment into dist/<env>/.
//
//   node tools/build.mjs local          origins from deploy/origins.json -> "local"
//   node tools/build.mjs prod           ... -> "prod"
//   node tools/build.mjs local --check  also runs the official build with --check afterwards
//
// The two rules desks come out of Desk Kit. Soi and the agency are copied, their
// %%NAME%% origins filled in, the runtime added unchanged, and their networks built and
// checked by the official agentify-website build script.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL = join(ROOT, "vendor", "agentify-website");
const env = process.argv[2];
const check = process.argv.includes("--check");
const all = JSON.parse(readFileSync(join(ROOT, "deploy", "origins.json"), "utf8"));
if (!env || !all[env]) {
  console.error(`Usage: node tools/build.mjs <${Object.keys(all).join("|")}> [--check]`);
  process.exit(2);
}
const origins = all[env];
const values = {
  ...origins,
  SENDING_URL: `${origins.SENDING_ORIGIN}/sending_rules_vn`,
  RECEIVING_URL: `${origins.RECEIVING_ORIGIN}/receiving_rules_jp`,
  AGENCY_URL: `${origins.AGENCY_ORIGIN}/ben_moi_manpower`,
};
const dist = join(ROOT, "dist", env);

function run(args, label) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: ROOT });
  if (result.status !== 0) {
    console.error(`ERROR: ${label} failed.`);
    process.exit(result.status || 1);
  }
}

function fillTree(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== "runtime" && name !== "fonts") fillTree(path);
    } else if (/\.(hocon|json|js|mjs|html|css|md)$/.test(name) || name === "_headers") {
      const before = readFileSync(path, "utf8");
      const after = before.replace(/%%([A-Z_]+)%%/g, (whole, key) => {
        if (!Object.hasOwn(values, key)) throw new Error(`${path}: no value for %%${key}%%`);
        return values[key];
      });
      if (after !== before) writeFileSync(path, after);
    }
  }
}

function buildNetwork(site, network, extra = []) {
  run([join(SKILL, "scripts", "build_network.mjs"), join(dist, site, `${network}.hocon`), "--manifest", join(dist, site, "agent-manifest.json"), ...extra], `network build for ${site}`);
}

function copySite(site, network) {
  const out = join(dist, site);
  cpSync(join(ROOT, "sites", site), out, { recursive: true });
  cpSync(join(SKILL, "runtime"), join(out, "runtime"), { recursive: true });
  fillTree(out);
  return out;
}

if (existsSync(dist)) rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// 1. The rules desks, from their definitions.
// Each site's link-preview card (drawn by tools/cards.mjs) is served as og.png.
const card = (site) => join(ROOT, "docs", "media", "social", `${site}.png`);
for (const [file, site, origin] of [["sending-vn.json", "desk-vn", origins.SENDING_ORIGIN], ["receiving-jp.json", "desk-jp", origins.RECEIVING_ORIGIN]]) {
  run([join(ROOT, "kit", "create-desk.mjs"), join(ROOT, "desks", file), "--out", join(dist, site), "--skill", SKILL, "--card", card(site), "--origin", origin], `Desk Kit for ${site}`);
}

// 2. The fictional agency.
{
  const out = copySite("agency", "ben_moi_manpower");
  cpSync(card("agency"), join(out, "og.png"));
  cpSync(join(ROOT, "kit", "template", "fonts"), join(out, "fonts"), { recursive: true });
  const assistantCss = readFileSync(join(SKILL, "templates", "assistant.css"), "utf8").replace(/#2563eb/gi, "#3d3d3d");
  writeFileSync(join(out, "styles.css"), readFileSync(join(out, "styles.css"), "utf8") + "\n/* --- assistant (from the agentify-website skill) --- */\n" + assistantCss);
  buildNetwork("agency", "ben_moi_manpower");
}

// 3. Soi.
{
  const out = copySite("soi", "soi");
  cpSync(card("soi"), join(out, "og.png"));
  // One copy of the rule checker: the kit's, as a browser module.
  writeFileSync(join(out, "js", "rule-shape.js"), readFileSync(join(ROOT, "kit", "lib", "validate-desk.mjs"), "utf8"));
  // The stock chat in the developer console keeps the skill's own styles.
  writeFileSync(join(out, "assistant.css"), readFileSync(join(SKILL, "templates", "assistant.css"), "utf8").replace(/#2563eb/gi, "#16223b"));
  buildNetwork("soi", "soi");
}

if (check) {
  buildNetwork("desk-vn", "sending_rules_vn", ["--check"]);
  buildNetwork("desk-jp", "receiving_rules_jp", ["--check"]);
  buildNetwork("agency", "ben_moi_manpower", ["--check"]);
  buildNetwork("soi", "soi", ["--check"]);
}
writeFileSync(join(dist, "origins.json"), JSON.stringify(values, null, 2) + "\n");
console.log(`\nBuilt ${env}: ${Object.entries(origins).map(([k, v]) => `${k}=${v}`).join("  ")}`);
