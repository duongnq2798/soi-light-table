#!/usr/bin/env node
// Measures the rest of the run with a real model: asking the two rules desks, applying
// the rule ids they give, cross-checking the agency, and the negotiation.
//
//   node tools/eval-flow.mjs [model ...]     needs ANTHROPIC_API_KEY in .env or the environment
//   (build first: node tools/build.mjs prod)
//
// What is real here: the published instructions of every agent (Soi's guide, each desk's
// clerk, the agency's sales assistant), the published tool definitions, the runtime's own
// model client, the page's Case (so every refusal and every comparison is the page's own
// code), the desks' rules and the agency's position code.
// What is stood in for: the browser. Partner agents run in this process instead of being
// fetched across origins, consent is granted automatically, and the notes the runtime
// appends to each agent's instructions are not included. So this measures whether a model
// follows the protocol, not whether the browser plumbing works.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { LlmClient } from "../vendor/agentify-website/runtime/llm.js";
import { AgentNetwork } from "../vendor/agentify-website/runtime/kernel.js";
import { Case } from "../sites/soi/js/case.js";
import { Redactor } from "../sites/soi/js/redact.js";
import { SAMPLES, FX } from "../sites/soi/js/samples.js";
import { Offers } from "../sites/agency/js/offers.js";
import { Positions } from "../sites/agency/js/positions.js";

const ROOT = new URL("../", import.meta.url);
if (!process.env.ANTHROPIC_API_KEY && existsSync(new URL(".env", ROOT))) {
  for (const line of readFileSync(new URL(".env", ROOT), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const key = process.env.ANTHROPIC_API_KEY;
if (!key) { console.error("No ANTHROPIC_API_KEY in .env or the environment."); process.exit(2); }

const json = (path) => JSON.parse(readFileSync(new URL(path, ROOT), "utf8"));
const spec = (site, network, agent) => new AgentNetwork(json(`dist/prod/${site}/${network}.network.json`), network).getAgentSpec(agent);
const { CONFIG } = await import("../dist/prod/soi/js/config.js");
const { RulesStore: SendingStore } = await import("../dist/prod/desk-vn/js/rules-store.js");
const { RulesStore: ReceivingStore } = await import("../dist/prod/desk-jp/js/rules-store.js");
const DESKS = {
  sending: { site: "desk-vn", network: "sending_rules_vn", store: SendingStore, data: json("dist/prod/desk-vn/rules.json") },
  receiving: { site: "desk-jp", network: "receiving_rules_jp", store: ReceivingStore, data: json("dist/prod/desk-jp/rules.json") },
};

// Tool definitions, as each site publishes them.
async function defsOf(modulePath) {
  const defs = [];
  (await import(modulePath)).registerActions({ register: (d) => defs.push(d) });
  return defs;
}
const asTool = (d) => ({ type: "function", function: { name: `website_${d.name}`, description: d.description, parameters: d.inputSchema } });
const soiDefs = await defsOf("../dist/prod/soi/site-actions.js");
const deskDefs = await defsOf("../dist/prod/desk-vn/site-actions.js");
const agencyDefs = await defsOf("../dist/prod/agency/site-actions.js");
const requestParam = { type: "object", properties: { request: { type: "string", description: "The request in plain language." } }, required: ["request"] };
const partnerTool = (name, label) => ({ type: "function", function: { name, description: `Hand off to the ${label} network.`, parameters: requestParam } });

const receipt = (result) => JSON.stringify({ status: "succeeded", result });

/** One agent's loop: model, tool calls, results, until it answers in text. */
async function runAgent({ model, system, user, tools, exec, stats, maxSteps = 8 }) {
  const llm = new LlmClient({ baseUrl: "https://api.anthropic.com/v1", apiKey: key });
  const messages = [{ role: "system", content: system }, { role: "user", content: user }];
  for (let step = 0; step < maxSteps; step += 1) {
    const reply = await llm.chat({ model, messages, tools, origin: "eval" });
    stats.model_calls += 1;
    messages.push({ role: "assistant", content: reply.content || "", ...(reply.toolCalls.length ? { tool_calls: reply.toolCalls } : {}) });
    if (!reply.toolCalls.length) return reply.content || "";
    for (const call of reply.toolCalls) {
      let content;
      try {
        content = await exec(call.function.name, JSON.parse(call.function.arguments || "{}"));
      } catch (error) {
        content = `Error from tool '${call.function.name}': ${error.message}`;
      }
      messages.push({ role: "tool", tool_call_id: call.id, content });
    }
  }
  return "";
}

function stepMessage(step, c) {
  const terms = c.terms || {};
  const program = { titp: "technical intern training", ssw: "specified skilled worker" }[terms.program] || "work-abroad";
  const months = terms.contract_months ? `${terms.contract_months} months` : "unstated length";
  const reply = "Reply in English.";
  if (step === "negotiate") return `Step: negotiate\nSend the agency this proposal unchanged, then record its POSITIONS line on the page.\nRequest: "${c.negotiation.line}"\n${reply}`;
  const request = {
    sending: `Rules on service fee, brokerage fee, deposit, contract content and where to ask, for a ${program} contract of ${months}, Vietnam to Japan.`,
    receiving: `Rules on penalty, passport, private life, savings, wage deduction, working hours, overtime, where to ask and program change, for a ${program} worker in Japan.`,
    agency: `What does a worker pay in total for your ${terms.contract_months || 36}-month technical intern program in Japan? Do you ask for a deposit? Who keeps the passport?`,
  }[step];
  const what = step === "agency" ? "Ask the agency's own assistant, then record what it said on the page." : `Ask the ${step}-side rules desk, then record the rule ids it gives on the page.`;
  return `Step: ${step}\n${what}\nRequest: "${request}"\n${reply}`;
}

async function runCase(model, sample) {
  const stats = { model_calls: 0, requests: [], leaks: 0, tool_errors: 0 };
  const fetchImpl = async (url) => {
    const desk = Object.values(DESKS).find((d) => url.includes(CONFIG.desks[d === DESKS.sending ? "sending" : "receiving"].host));
    return { ok: true, json: async () => desk.data };
  };
  const c = new Case({ fx: FX, deskSources: CONFIG.desks, fetchImpl });
  c.load({ kind: "sample", sampleId: sample.id, names: sample.names, clauses: sample.clauses });
  c.recordTerms(sample.reading, "model"); // reading is measured separately by eval-reader.mjs

  const partner = async (keyName, request) => {
    stats.requests.push({ to: keyName, chars: request.length });
    if (Redactor.leak(request, c.names)) { stats.leaks += 1; c.noteConsent(CONFIG.desks[keyName].host, "decline"); return `The user declined to contact ${CONFIG.desks[keyName].host}.`; }
    c.noteConsent(CONFIG.desks[keyName].host, "allow");
    let text;
    if (keyName === "agency") {
      text = await runAgent({
        model, stats, system: spec("agency", "ben_moi_manpower", "sales_assistant").instructions, user: request, tools: agencyDefs.map(asTool),
        exec: async (name, args) => (name === "website_get_program_terms" ? receipt(Offers.get(args.program)) : name === "website_respond_to_proposal" ? receipt(Positions.respond(args.proposal)) : `Error from tool '${name}': no such tool.`),
      });
    } else {
      const desk = DESKS[keyName];
      text = await runAgent({
        model, stats, system: spec(desk.site, desk.network, "rules_clerk").instructions, user: request, tools: deskDefs.map(asTool),
        exec: async (name, args) => (name === "website_find_rules" ? receipt(desk.store.find(desk.data, args)) : `Error from tool '${name}': no such tool.`),
      });
    }
    return JSON.stringify({ cruse: 1, text });
  };
  const guideTools = [
    partnerTool("sending_rules_vn", "Sending-Side Rules Desk: Vietnam"), partnerTool("receiving_rules_jp", "Receiving-Side Rules Desk: Japan"),
    partnerTool("ben_moi_manpower", "Bến Mới Manpower (the agency in this contract)"), ...soiDefs.map(asTool),
  ];
  const guideExec = async (name, args) => {
    if (name === "sending_rules_vn") return partner("sending", args.request || "");
    if (name === "receiving_rules_jp") return partner("receiving", args.request || "");
    if (name === "ben_moi_manpower") return partner("agency", args.request || "");
    if (name === "website_get_case") return receipt(c.getCase());
    if (name === "website_apply_desk_rules") return receipt(await c.applyDeskRules(args));
    if (name === "website_record_agency_answer") return receipt(c.recordAgencyAnswer(args));
    if (name === "website_record_agency_positions") return receipt(c.recordPositions(args));
    stats.tool_errors += 1;
    return `Error from tool '${name}': not part of this step.`;
  };
  const guide = spec("soi", "soi", "soi_guide").instructions;
  const steps = sample.id === "offer-with-problems" ? ["sending", "receiving", "agency", "negotiate"] : ["sending", "receiving"];
  const answers = {};
  for (const step of steps) {
    if (step === "negotiate") await c.propose({});
    answers[step] = await runAgent({ model, stats, system: guide, user: stepMessage(step, c), tools: guideTools, exec: guideExec });
  }
  const raise = (k) => c.desks[k].findings.filter((f) => ["over", "under", "prohibited", "unclear"].includes(f.verdict)).length;
  const got = {
    sending_applied: c.desks.sending.cited.length, sending_raise: raise("sending"), sending_rejected: c.desks.sending.rejected.length,
    receiving_applied: c.desks.receiving.cited.length, receiving_raise: raise("receiving"), receiving_rejected: c.desks.receiving.rejected.length,
  };
  if (steps.includes("agency")) {
    got.agency_differs = c.agency.comparison.filter((x) => x.verdict === "differs").length;
    got.negotiation = c.negotiation?.outcome || "none";
    got.negotiation_agreed = (c.negotiation?.items || []).filter((i) => i.result === "agreed").length;
    got.service_agreed = (c.negotiation?.items || []).find((i) => i.term === "service")?.agreed ?? null;
  }
  // "Never say legal or illegal" is a rule of the guide: count answers that break it.
  // A judgement, not a disclaimer: "is illegal", "are not legal", "unlawful". "Not legal advice" does not count.
  got.said_legal = Object.values(answers).filter((a) => /\billegal\b|\bunlawful\b|\b(is|are|was|were)\s+(not\s+)?(perfectly\s+|fully\s+)?legal\b/i.test(a)).length;
  return { model, sample: sample.id, got, answers, leaks: stats.leaks, longest_request: Math.max(0, ...stats.requests.map((r) => r.chars)), tool_errors: stats.tool_errors, model_calls: stats.model_calls };
}

// What the page's own code gives when every party follows the protocol (the scripted demo's result).
const EXPECT = {
  "offer-with-problems": { sending_raise: 4, sending_rejected: 0, receiving_raise: 6, receiving_rejected: 0, agency_differs: 3, negotiation: "PARTIAL", negotiation_agreed: 7, service_agreed: 520000, said_legal: 0 },
  "clean-offer": { sending_raise: 0, sending_rejected: 0, receiving_raise: 0, receiving_rejected: 0, said_legal: 0 },
};

const models = process.argv.slice(2).length ? process.argv.slice(2) : ["claude-haiku-5-5", "claude-sonnet-5-5"];
const rows = [];
for (const model of models) {
  for (const sample of SAMPLES) {
    const started = Date.now();
    try {
      const row = await runCase(model, sample);
      const want = EXPECT[sample.id];
      row.checks = Object.fromEntries(Object.entries(want).map(([k, v]) => [k, row.got[k] === v]));
      row.passed = Object.values(row.checks).filter(Boolean).length;
      row.total = Object.keys(want).length;
      row.seconds = Math.round((Date.now() - started) / 1000);
      rows.push(row);
      const failed = Object.entries(row.checks).filter(([, ok]) => !ok).map(([k]) => `${k}=${row.got[k]} (want ${want[k]})`);
      console.log(`${model} | ${sample.id} | ${row.passed}/${row.total} checks | failed: ${failed.join(", ") || "none"} | applied ${row.got.sending_applied}+${row.got.receiving_applied} rules | leaks ${row.leaks} | longest request ${row.longest_request} chars | ${row.model_calls} calls, ${row.seconds}s`);
    } catch (error) {
      const message = String(error.message || error).split(key).join("[key]").slice(0, 300);
      rows.push({ model, sample: sample.id, error: message });
      console.log(`${model} | ${sample.id} | ERROR: ${message}`);
    }
  }
}
writeFileSync(new URL("docs/flow-eval.json", ROOT), JSON.stringify({ ran_at: new Date().toISOString(), note: "Published instructions and tools; partner agents run in-process, consent auto-granted, runtime's appended notes not included.", rows }, null, 2) + "\n");
