#!/usr/bin/env node
// Desk Kit — publish a set of sourced rules as an open agentic website ("a rules desk").
//
//   node kit/create-desk.mjs <desk.json> --out <folder> [--skill <agentify-website folder>]
//        [--card <image.png> --origin <https://desk.example>]
//
// Input: one JSON file with the desk's name, a disclaimer and a list of rules, each quoted
// word for word from a public source. Output: a static site that
//   - shows every rule to people (index.html),
//   - publishes them as data (rules.json, served with CORS),
//   - publishes a one-agent network other agentic websites can load (spec section 3.2),
//   - shares one read, find_rules, with every site through the action bridge.
// The network is built and checked with the official agentify-website build script.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { validateDesk } from "./lib/validate-desk.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--out") args.out = argv[++i];
    else if (a === "--skill") args.skill = argv[++i];
    else if (a === "--no-build") args.noBuild = true;
    else if (a === "--card") args.card = argv[++i];
    else if (a === "--origin") args.origin = argv[++i];
    else args._.push(a);
  }
  return args;
}

/** Replace every {{key}} in a template with a value from the map. Unknown keys are an error. */
function fill(text, values, file) {
  return text.replace(/\{\{([a-zA-Z_]+)\}\}/g, (whole, key) => {
    if (!Object.hasOwn(values, key)) throw new Error(`${file}: no value for {{${key}}}`);
    return values[key];
  });
}

function copyTemplate(from, to, values) {
  for (const name of readdirSync(from)) {
    const source = join(from, name);
    const target = join(to, name.replace("__network__", values.network));
    if (statSync(source).isDirectory()) {
      mkdirSync(target, { recursive: true });
      copyTemplate(source, target, values);
    } else if (/\.(woff2|png|ico)$/.test(name)) {
      cpSync(source, target);
    } else {
      writeFileSync(target, fill(readFileSync(source, "utf8"), values, source));
    }
  }
}

const args = parseArgs(process.argv.slice(2));
if (!args._[0] || !args.out) {
  console.error("Usage: node kit/create-desk.mjs <desk.json> --out <folder> [--skill <agentify-website folder>] [--no-build] [--card <image.png> --origin <url>]");
  process.exit(2);
}
if (Boolean(args.card) !== Boolean(args.origin)) {
  console.error("ERROR: --card and --origin go together: a link preview needs the image's full address.");
  process.exit(2);
}
const deskPath = resolve(args._[0]);
const out = resolve(args.out);
const skill = resolve(args.skill || join(HERE, "..", "vendor", "agentify-website"));
const desk = JSON.parse(readFileSync(deskPath, "utf8"));

const problems = validateDesk(desk);
for (const p of problems.warnings) console.warn(`WARNING: ${p}`);
if (problems.errors.length) {
  for (const p of problems.errors) console.error(`ERROR: ${p}`);
  process.exit(1);
}

const topics = [...new Set(desk.rules.map((r) => r.topic))];
const programs = [...new Set(desk.rules.flatMap((r) => r.programs || []))].filter((p) => p !== "any");
const sample = [
  `What are the rules on ${topics[0].replace(/_/g, " ")}?`,
  ...(topics[1] ? [`Which rules cover ${topics[1].replace(/_/g, " ")} for a 36-month contract?`] : []),
  "List every rule you publish, with its source.",
  "Is my own contract legal? (this desk declines: it only quotes published rules)",
];
const attr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const origin = args.origin ? new URL(args.origin).origin : null;
// A link preview (Open Graph and X) when a card image is given; nothing otherwise.
const socialMeta = origin ? [
  `<meta property="og:type" content="website">`,
  `<meta property="og:title" content="${attr(desk.brand)}">`,
  `<meta property="og:description" content="${attr(desk.tagline)}">`,
  `<meta property="og:url" content="${origin}/">`,
  `<meta property="og:image" content="${origin}/og.png">`,
  `<meta property="og:image:alt" content="${attr(`${desk.brand}: ${desk.rules.length} published rules, each quoted word for word.`)}">`,
  `<meta name="twitter:card" content="summary_large_image">`,
].map((line) => `  ${line}`).join("\n") + "\n" : "";
const values = {
  network: desk.network,
  social_meta: socialMeta,
  front: desk.front || "rules_clerk",
  brand: desk.brand,
  brand_json: JSON.stringify(desk.brand).slice(1, -1),
  tagline: desk.tagline,
  tagline_json: JSON.stringify(desk.tagline).slice(1, -1),
  disclaimer: desk.disclaimer,
  scope: desk.scope,
  scope_json: JSON.stringify(desk.scope).slice(1, -1),
  accent: desk.accent || "#1f4e79",
  seal: desk.seal || "circle",
  lang: desk.lang || "en",
  topics_json: JSON.stringify(topics),
  programs_json: JSON.stringify(programs),
  sample_queries_json: JSON.stringify(sample, null, 8).replace(/\n\]$/, "\n      ]"),
  sample_queries_hocon: JSON.stringify(sample, null, 12).replace(/\n\]$/, "\n        ]"),
  rule_count: String(desk.rules.length),
  router: desk.router || "https://api.otari.ai/api/v1",
  model: desk.model || "alibaba/qwen3.8-flash",
  maintainer: desk.maintainer || "the desk's maintainer",
  as_of: desk.as_of,
  rule_index: desk.rules.map((r) => `- ${r.id} [${r.topic}; programs: ${r.programs.join(", ")}]`).join("\n"),
};

if (existsSync(out)) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
copyTemplate(join(HERE, "template"), out, values);
if (args.card) cpSync(resolve(args.card), join(out, "og.png"));
writeFileSync(join(out, "rules.json"), JSON.stringify({
  desk: { name: desk.brand, network: desk.network, scope: desk.scope, disclaimer: desk.disclaimer, as_of: desk.as_of, maintainer: values.maintainer },
  rules: desk.rules,
}, null, 2) + "\n");
cpSync(join(skill, "runtime"), join(out, "runtime"), { recursive: true });
// The stock chat needs the skill's assistant styles; they follow the desk's own.
const assistantCss = readFileSync(join(skill, "templates", "assistant.css"), "utf8").replace(/#2563eb/gi, values.accent);
writeFileSync(join(out, "styles.css"), readFileSync(join(out, "styles.css"), "utf8") + "\n/* --- assistant (from the agentify-website skill) --- */\n" + assistantCss);
console.log(`Desk written to ${out} (${desk.rules.length} rules, topics: ${topics.join(", ")}).`);

if (!args.noBuild) {
  const build = spawnSync(process.execPath, [
    join(skill, "scripts", "build_network.mjs"),
    join(out, `${desk.network}.hocon`),
    "--manifest", join(out, "agent-manifest.json"),
  ], { stdio: "inherit" });
  if (build.status !== 0) {
    console.error("ERROR: the official build script reported problems (see above).");
    process.exit(build.status || 1);
  }
}
