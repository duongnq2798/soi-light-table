#!/usr/bin/env node
// Measures how a real model reads the sample contracts, with the same instructions, the
// same tools and the same model client (runtime/llm.js) as the Soi page.
//
//   node tools/eval-reader.mjs [model ...]        needs ANTHROPIC_API_KEY in .env or the environment
//
// For each model and sample it runs the term_reader agent's loop against a real Case
// (so the page's own check refuses any number that is not in the cited clause), then
// compares what was recorded with the prepared reading in js/samples.js, field by field.
// The key is read from the environment and never printed or written anywhere.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { LlmClient } from "../vendor/agentify-website/runtime/llm.js";
import { AgentNetwork } from "../vendor/agentify-website/runtime/kernel.js";
import { Case } from "../sites/soi/js/case.js";
import { SAMPLES, FX } from "../sites/soi/js/samples.js";

const ROOT = new URL("../", import.meta.url);
if (!process.env.ANTHROPIC_API_KEY && existsSync(new URL(".env", ROOT))) {
  for (const line of readFileSync(new URL(".env", ROOT), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const key = process.env.ANTHROPIC_API_KEY;
if (!key) { console.error("No ANTHROPIC_API_KEY in .env or the environment."); process.exit(2); }

const network = new AgentNetwork(JSON.parse(readFileSync(new URL("dist/prod/soi/soi.network.json", ROOT), "utf8")), "soi");
const system = network.getAgentSpec("term_reader").instructions;
// The action definitions, exactly as the page registers them.
const defs = [];
const { registerActions } = await import("../dist/prod/soi/site-actions.js");
registerActions({ register: (d) => defs.push(d) });
const tools = defs.filter((d) => ["get_case", "record_terms"].includes(d.name))
  .map((d) => ({ type: "function", function: { name: `website_${d.name}`, description: d.description, parameters: d.inputSchema } }));

/** Flatten terms into comparable facts: "fee:service:4800:USD:c6", "practice:passport_held:c11", ... */
function facts(reading) {
  const out = new Set();
  if (!reading) return out;
  out.add(`program:${reading.program}`);
  const months = reading.contract_months?.value ?? reading.contract_months;
  if (months) out.add(`months:${months}`);
  const wage = reading.monthly_wage || reading.wage;
  if (wage) out.add(`wage:${wage.amount}:${wage.currency}`);
  for (const fee of reading.fees || []) out.add(`fee:${fee.kind}:${fee.amount}:${fee.currency}:${fee.clause}`);
  for (const p of reading.practices || []) out.add(`practice:${p.kind}:${p.clause}`);
  if (reading.weekly_hours) out.add(`hours:${reading.weekly_hours.value}`);
  if (reading.overtime_premium_percent) out.add(`overtime:${reading.overtime_premium_percent.value}`);
  return out;
}

async function readOnce(model, sample) {
  const c = new Case({ fx: FX, deskSources: {} });
  c.load({ kind: "sample", sampleId: sample.id, names: sample.names, clauses: sample.clauses });
  const llm = new LlmClient({ baseUrl: "https://api.anthropic.com/v1", apiKey: key });
  const messages = [
    { role: "system", content: system },
    { role: "user", content: "Read the contract on the page with your tools and record its terms. Then say what the contract does not state." },
  ];
  let refusals = 0;
  let calls = 0;
  const started = Date.now();
  for (let step = 0; step < 8; step += 1) {
    const reply = await llm.chat({ model, messages, tools, origin: "eval" });
    calls += 1;
    messages.push({ role: "assistant", content: reply.content || "", ...(reply.toolCalls.length ? { tool_calls: reply.toolCalls } : {}) });
    if (!reply.toolCalls.length) break;
    for (const call of reply.toolCalls) {
      let result;
      try {
        const args = JSON.parse(call.function.arguments || "{}");
        if (call.function.name === "website_get_case") {
          const view = c.getCase();
          view.contract.sample = null; // the model must read the text, not recognise a sample
          result = { status: "succeeded", result: view };
        } else if (call.function.name === "website_record_terms") {
          const recorded = c.recordTerms(args, "model");
          if (!recorded.ok) refusals += 1;
          result = { status: "succeeded", result: recorded };
        } else result = `Error from tool '${call.function.name}': no such tool.`;
      } catch (error) {
        result = `Error from tool '${call.function.name}': ${error.message}`;
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: typeof result === "string" ? result : JSON.stringify(result) });
    }
  }
  const want = facts(sample.reading);
  const got = facts(c.terms ? { ...c.terms, monthly_wage: c.terms.wage } : null);
  const missed = [...want].filter((f) => !got.has(f));
  const extra = [...got].filter((f) => !want.has(f));
  return { model, sample: sample.id, model_calls: calls, page_refusals: refusals, seconds: Math.round((Date.now() - started) / 100) / 10, expected: want.size, correct: want.size - missed.length, missed, extra };
}

const models = process.argv.slice(2).length ? process.argv.slice(2) : ["claude-haiku-5-5", "claude-sonnet-5-5"];
const rows = [];
for (const model of models) {
  for (const sample of SAMPLES) {
    try {
      const row = await readOnce(model, sample);
      rows.push(row);
      console.log(`${model} | ${sample.id} | ${row.correct}/${row.expected} facts | missed: ${row.missed.join(", ") || "none"} | extra: ${row.extra.join(", ") || "none"} | page refusals: ${row.page_refusals} | ${row.model_calls} calls, ${row.seconds}s`);
    } catch (error) {
      // Never echo the key: provider errors can quote request headers.
      const message = String(error.message || error).split(key).join("[key]").slice(0, 300);
      rows.push({ model, sample: sample.id, error: message });
      console.log(`${model} | ${sample.id} | ERROR: ${message}`);
    }
  }
}
writeFileSync(new URL("docs/reader-eval.json", ROOT), JSON.stringify({ ran_at: new Date().toISOString(), note: "term_reader instructions and tools as published; the runtime's extra per-agent notes are not included.", rows }, null, 2) + "\n");
