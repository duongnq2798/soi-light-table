// Tests for the case on the table, the scripted demo policy and the page's words.
// Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Case, Numbers, PRACTICES, FEE_KINDS } from "../sites/soi/js/case.js";
import { SAMPLES, FX, sampleById } from "../sites/soi/js/samples.js";
import { respond } from "../sites/soi/js/scripted-policy.js";
import { M, fmt } from "../sites/soi/js/messages.js";
import { validateDesk } from "../kit/lib/validate-desk.mjs";
import { PREVIEW } from "../sites/soi/js/preview.js";
import { computePreview } from "../tools/preview.mjs";

const sendingDesk = JSON.parse(readFileSync(new URL("../desks/sending-vn.json", import.meta.url), "utf8"));
const receivingDesk = JSON.parse(readFileSync(new URL("../desks/receiving-jp.json", import.meta.url), "utf8"));
const SOURCES = {
  sending: { label: "Sending desk", host: "sending.test", rulesUrl: "https://sending.test/rules.json" },
  receiving: { label: "Receiving desk", host: "receiving.test", rulesUrl: "https://receiving.test/rules.json" },
  agency: { label: "Agency", host: "agency.test" },
};

function newCase({ fail = false } = {}) {
  const fetched = [];
  const fetchImpl = async (url) => {
    fetched.push(url);
    if (fail) throw new Error("Failed to fetch");
    const desk = url.includes("sending") ? sendingDesk : receivingDesk;
    return { ok: true, json: async () => ({ desk: { name: desk.brand, as_of: desk.as_of }, rules: desk.rules }) };
  };
  const c = new Case({ fx: FX, deskSources: SOURCES, fetchImpl, now: () => new Date("2026-12-05T10:00:00Z") });
  return { c, fetched };
}

function loaded(sampleId = "offer-with-problems", options) {
  const made = newCase(options);
  const sample = sampleById(sampleId);
  assert.equal(made.c.load({ kind: "sample", sampleId, title: sample.title.vi, lang: "vi", names: sample.names, clauses: sample.clauses }).ok, true);
  return { ...made, sample };
}

test("numbers are read the way contracts write them", () => {
  assert.ok(Numbers.states("tiền dịch vụ 4.800 USD", 4800));
  assert.ok(Numbers.states("a service charge of 4,800 USD", 4800));
  assert.ok(Numbers.states("lương 180.000 yên/tháng", 180000));
  assert.ok(Numbers.states("ký quỹ 150 triệu đồng", 150000000));
  assert.ok(Numbers.states("基本給 18万円", 180000));
  assert.ok(Numbers.states("trả 125% lương", 125));
  assert.ok(Numbers.states("hệ số 1,25", 1.25));
  assert.ok(!Numbers.states("tiền dịch vụ 4.800 USD", 3600));
  assert.ok(!Numbers.states("no numbers here", 1));
});

test("both sample readings are accepted by the page, number by number", () => {
  for (const sample of SAMPLES) {
    const { c } = loaded(sample.id);
    const result = c.recordTerms(sample.reading, "scripted");
    assert.equal(result.ok, true, `${sample.id}: ${result.reason}`);
    assert.deepEqual(result.not_stated_in_contract, []);
  }
});

test("a number that is not written in the cited clause is refused and nothing is recorded", () => {
  const { c, sample } = loaded();
  const invented = structuredClone(sample.reading);
  invented.fees[0].amount = 3600; // the agency's advertised figure, not the contract's
  const refused = c.recordTerms(invented);
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /3600 is not written in clause c6/);
  assert.equal(c.terms, null);
  const wrongClause = structuredClone(sample.reading);
  wrongClause.practices[0].clause = "c99";
  assert.match(c.recordTerms(wrongClause).reason, /no clause "c99"/);
  const overtime = structuredClone(sample.reading);
  overtime.overtime_premium_percent.value = 25; // the contract says 110%, so 25 is not stated
  assert.equal(c.recordTerms(overtime).ok, false);
});

test("what an agent reads has no name, document number, phone or birth date", () => {
  const { c } = loaded();
  const seen = JSON.stringify(c.getCase());
  for (const secret of ["Lê Văn Khoa", "C7654321", "090 555 0142", "14/08/2003", "Bến Mới", "Hoshizora"]) {
    assert.ok(!seen.includes(secret), `the agent's view contains ${secret}`);
  }
  assert.ok(seen.includes("[WORKER]") && seen.includes("4.800 USD"));
});

test("a desk's rules are never fetched before the visitor agrees to contact it (fail closed)", async () => {
  const { c, fetched, sample } = loaded();
  c.recordTerms(sample.reading);
  const refused = await c.applyDeskRules({ desk: "sending", rule_ids: ["vn-l69-a23-4a-service-charge"] });
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /has not agreed to contact sending\.test/);
  assert.deepEqual(fetched, []);
  c.noteConsent("sending.test", "decline");
  assert.equal(c.desks.sending.state, "declined");
  assert.equal((await c.applyDeskRules({ desk: "sending", rule_ids: ["x"] })).ok, false);
  assert.deepEqual(fetched, []);
});

test("after consent: published rules are applied, and an id the desk never published is rejected", async () => {
  const { c, sample } = loaded();
  c.recordTerms(sample.reading);
  c.noteConsent("sending.test", "allow");
  const result = await c.applyDeskRules({ desk: "sending", rule_ids: ["vn-l69-a23-4a-service-charge", "vn-l69-a7-8-no-brokerage-from-worker", "vn-d112-annex2-japan-no-deposit", "vn-l69-a7-10-no-other-security", "vn-invented-by-a-model"] });
  assert.equal(result.ok, true);
  assert.equal(result.applied.length, 4);
  assert.deepEqual(result.rejected, [{ id: "vn-invented-by-a-model", why: "the desk does not publish a rule with this id" }]);
  assert.equal(result.to_raise, 4);
  const fee = result.findings.find((f) => f.rule === "vn-l69-a23-4a-service-charge");
  // 4,800 USD / 0.006222 = 771,456 yen; ceiling 3 x 180,000 = 540,000; over by 231,456.
  assert.deepEqual([fee.verdict, fee.numbers.charged, fee.numbers.limit, fee.numbers.excess], ["over", 771456, 540000, 231456]);
  assert.equal(c.desks.sending.state, "applied");
});

test("the receiving desk's rules mark penalty, passport, savings, hours and overtime", async () => {
  const { c, sample } = loaded();
  c.recordTerms(sample.reading);
  c.noteConsent("receiving.test", "always");
  const result = await c.applyDeskRules({ desk: "receiving", rule_ids: receivingDesk.rules.map((r) => r.id) });
  const raised = result.findings.filter((f) => ["over", "under", "prohibited"].includes(f.verdict)).map((f) => `${f.clause}:${f.verdict}`).sort();
  assert.deepEqual(raised, ["c10:prohibited", "c10:prohibited", "c11:prohibited", "c12:prohibited", "c4:over", "c5:under"]);
  assert.ok(result.findings.some((f) => f.rule === "jp-tita-a48-2-no-movement-restriction" && f.verdict === "absent"));
});

test("the clean sample raises nothing against either desk", async () => {
  const { c, sample } = loaded("clean-offer");
  c.recordTerms(sample.reading);
  c.noteConsent("sending.test", "allow");
  c.noteConsent("receiving.test", "allow");
  const a = await c.applyDeskRules({ desk: "sending", rule_ids: sendingDesk.rules.map((r) => r.id) });
  const b = await c.applyDeskRules({ desk: "receiving", rule_ids: receivingDesk.rules.map((r) => r.id) });
  assert.equal(a.to_raise + b.to_raise, 0);
  // 555,000 yen is exactly 3 months of the 185,000 yen wage: at the ceiling, not over it.
  assert.equal(a.findings.find((f) => f.rule === "vn-l69-a23-4a-service-charge").verdict, "within");
});

test("an unreachable desk is reported as unavailable, never as checked", async () => {
  const { c, sample } = loaded("offer-with-problems", { fail: true });
  c.recordTerms(sample.reading);
  c.noteConsent("sending.test", "allow");
  const result = await c.applyDeskRules({ desk: "sending", rule_ids: ["vn-l69-a23-4a-service-charge"] });
  assert.equal(result.ok, false);
  assert.match(result.reason, /Nothing was checked against this desk/);
  assert.equal(c.desks.sending.state, "unavailable");
  assert.deepEqual(c.findings(), []);
});

test("the agency's answer is recorded only after consent and compared with the contract", () => {
  const { c, sample } = loaded();
  c.recordTerms(sample.reading);
  assert.equal(c.recordAgencyAnswer({ quote: "x", fees_total_amount: 3600, fees_total_currency: "USD" }).ok, false);
  c.noteConsent("agency.test", "allow");
  const result = c.recordAgencyAnswer({ quote: "3,600 USD in total. No deposit.", fees_total_amount: 3600, fees_total_currency: "USD", deposit_amount: 0, deposit_currency: "USD", keeps_passport: false });
  const by = Object.fromEntries(result.comparison.map((x) => [x.subject, x]));
  assert.equal(by.fees_total.contract.amount, 6300); // 4,800 service + 1,500 brokerage
  assert.equal(by.deposit.contract.amount, 3000);
  assert.ok(result.comparison.every((x) => x.verdict === "differs"));
});

test("erasing removes the contract and the session's consents; an empty table refuses", () => {
  const { c, sample } = loaded();
  c.recordTerms(sample.reading);
  c.noteConsent("sending.test", "always");
  assert.equal(c.checkErase().ok, true);
  assert.equal(c.erase().ok, true);
  assert.equal(c.clauses.length, 0);
  assert.equal(c.terms, null);
  assert.equal(c.allowedOrigins.size, 0);
  assert.equal(c.erase().ok, false);
});

test("pasted text is split into clauses", () => {
  const clauses = Case.split("Điều 1. Các bên.\nBên A...\nĐiều 2. Tiền lương 180.000 yên.\n\n3. Làm thêm giờ 125%.");
  assert.equal(clauses.length, 3);
  assert.match(clauses[1].text, /^Điều 2/);
});

// --- the scripted demo policy ---------------------------------------------------------

const sys = (text) => ({ role: "system", content: text });
const tool = (name) => ({ type: "function", function: { name } });
const called = (id, name, args, result) => [
  { role: "assistant", content: "", tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] },
  { role: "tool", tool_call_id: id, content: typeof result === "string" ? result : JSON.stringify(result) },
];

test("scripted clerk reads the desk's rules, then answers only with ids from the result", () => {
  const messages = [sys("You are the rules clerk on the X website."), { role: "user", content: "Rules on service fee and deposit for a technical intern training contract of 36 months" }];
  const first = respond({ messages, tools: [tool("website_find_rules")] });
  assert.deepEqual(first.tool, { name: "website_find_rules", args: { topic: "all", program: "titp" } });
  const rules = [{ id: "a-1", topic: "service_fee", says: "Cap.", source: "Law, Art. 1" }, { id: "b-2", topic: "working_hours", says: "40h.", source: "Act, Art. 2" }];
  const second = respond({ messages: [...messages, ...called("1", "website_find_rules", {}, { status: "succeeded", result: { ok: true, rules, note: "Unofficial." } })], tools: [tool("website_find_rules")] });
  assert.match(second.content, /^RULES a-1\n/);
  assert.ok(!second.content.includes("b-2"));
  assert.match(respond({ messages, tools: [] }).content, /^RULES none/);
});

test("scripted clerk falls back to the published index when the bridge does not answer", () => {
  const system = sys("You are the rules clerk on the X website.\nIndex of the rules this desk publishes (id, topic, programs):\n- a-fee [service_fee; programs: any]\n- b-ssw [service_fee; programs: ssw]\n- c-hours [working_hours; programs: any]");
  const user = { role: "user", content: "Rules on service fee for a technical intern training contract" };
  const noTool = respond({ messages: [system, user], tools: [] });
  assert.match(noTool.content, /^RULES a-fee\n/); // not the ssw-only rule, not the hours rule
  const failed = respond({ messages: [system, user, ...called("1", "website_find_rules", {}, { status: "unknown", error: "Action bridge unavailable." })], tools: [tool("website_find_rules")] });
  assert.match(failed.content, /^RULES a-fee\n.*did not answer/s);
});

test("scripted reader uses the prepared reading for a sample and refuses any other text", () => {
  const messages = [sys("You help the Soi assistant by reading a work-abroad contract into terms."), { role: "user", content: "Read the contract" }];
  const tools = [tool("website_get_case"), tool("website_record_terms")];
  assert.equal(respond({ messages, tools }).tool.name, "website_get_case");
  const sample = respond({ messages: [...messages, ...called("1", "website_get_case", {}, { status: "succeeded", result: { contract: { sample: "clean-offer", clauses: [] } } })], tools });
  assert.equal(sample.tool.name, "website_record_terms");
  assert.equal(sample.tool.args.monthly_wage.amount, 185000);
  const pasted = respond({ messages: [...messages, ...called("1", "website_get_case", {}, { status: "succeeded", result: { contract: { sample: null, clauses: [] } } })], tools });
  assert.match(pasted.content, /^NOT READ\. This is the scripted demo, not an AI/);
});

test("scripted guide never applies rules when the desk did not answer", () => {
  const user = { role: "user", content: 'Step: sending\nAsk the desk.\nRequest: "Rules on service fee"\nReply in English.' };
  const messages = [sys("You are the assistant on the Soi website."), user];
  const tools = [tool("http_localhost_8081_sending_rules_vn"), tool("website_apply_desk_rules")];
  assert.deepEqual(respond({ messages, tools }).tool, { name: "http_localhost_8081_sending_rules_vn", args: { request: "Rules on service fee" } });
  for (const failure of ["The user declined to contact localhost:8081. Proceed without it.", "Error from tool 'x': Failed to fetch", '{"cruse":1,"text":"RULES none\\nNothing."}', ""]) {
    const next = respond({ messages: [...messages, ...called("1", "http_localhost_8081_sending_rules_vn", {}, failure)], tools });
    assert.equal(next.tool, undefined, `applied rules after: ${failure}`);
    assert.match(next.content, /did not answer/);
  }
  const ok = respond({ messages: [...messages, ...called("1", "http_localhost_8081_sending_rules_vn", {}, '{"cruse":1,"text":"RULES a-1; b-2\\na-1: x"}')], tools });
  assert.deepEqual(ok.tool, { name: "website_apply_desk_rules", args: { desk: "sending", rule_ids: ["a-1", "b-2"] } });
});

// --- words and data -------------------------------------------------------------------

test("both languages have the same messages, with matching parameters and no broken escape", () => {
  const keys = Object.keys(M.en).sort();
  assert.deepEqual(Object.keys(M.vi).sort(), keys);
  for (const key of keys) {
    const params = (text) => [...String(text).matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1]).sort();
    if (Array.isArray(M.en[key])) { assert.equal(M.vi[key].length, M.en[key].length, key); continue; }
    assert.deepEqual(params(M.vi[key]), params(M.en[key]), `parameters differ in ${key}`);
    for (const lang of ["en", "vi"]) assert.ok(!/00a0|\\u|undefined|null/.test(M[lang][key]), `${lang}.${key} has a broken escape`);
  }
  assert.equal(fmt("a~b {n}", { n: 3 }), "a b 3");
});

test("every practice and fee kind the page records has a question a worker can ask", () => {
  for (const term of [...PRACTICES, "weekly_hours", "overtime_premium_percent", "service", "brokerage", "deposit"]) {
    for (const lang of ["en", "vi"]) assert.ok(M[lang][`q_${term}`], `no question for ${term} in ${lang}`);
  }
  assert.ok(FEE_KINDS.includes("service"));
});

test("the shipped desk definitions are valid and every check term is one the page can record", () => {
  const known = new Set([...PRACTICES, ...FEE_KINDS, "weekly_hours", "overtime_premium_percent"]);
  for (const desk of [sendingDesk, receivingDesk]) {
    assert.deepEqual(validateDesk(desk).errors, []);
    assert.match(desk.brand, /unofficial/i);
    for (const rule of desk.rules) {
      if (rule.check.kind !== "info") assert.ok(known.has(rule.check.term), `${rule.id}: the page cannot record "${rule.check.term}"`);
      assert.ok(rule.plain.vi, `${rule.id}: no Vietnamese wording`);
    }
  }
});

test("asking again forgets the answer and the one-time consent, but keeps a standing consent", async () => {
  const { c, sample } = loaded();
  c.recordTerms(sample.reading);
  c.noteConsent("sending.test", "allow");
  await c.applyDeskRules({ desk: "sending", rule_ids: ["vn-l69-a23-4a-service-charge"] });
  c.forget("sending");
  assert.equal(c.desks.sending.state, "idle");
  assert.equal((await c.applyDeskRules({ desk: "sending", rule_ids: ["vn-l69-a23-4a-service-charge"] })).ok, false);
  c.noteConsent("receiving.test", "always");
  c.forget("receiving");
  assert.equal((await c.applyDeskRules({ desk: "receiving", rule_ids: ["jp-lsa-a32-hours"] })).ok, true);
  c.erase();
  assert.equal(c.alwaysOrigins.size, 0);
});

test("the hard corpus is well formed: every expected reading passes the page's own check", async () => {
  const { HARD } = await import("./corpus/hard-contracts.mjs");
  assert.ok(HARD.length >= 7);
  for (const item of HARD) {
    const { c } = newCase();
    c.load({ kind: "pasted", names: item.names, clauses: item.clauses });
    const skip = new Set(item.cannot_verify || []);
    const reading = structuredClone(item.reading);
    reading.fees = reading.fees.filter((f) => !skip.has(`fee:${f.kind}:${f.amount}:${f.currency}:${f.clause}`));
    const ok = c.recordTerms(reading);
    assert.equal(ok.ok, true, `${item.id}: ${ok.reason}`);
    if (skip.size) assert.equal(c.recordTerms(item.reading).ok, false, `${item.id}: the page verified a fact listed as unverifiable`);
    const seen = JSON.stringify(c.getCase());
    for (const name of item.names) assert.ok(!seen.includes(name.value), `${item.id}: the agent's view contains ${name.value}`);
  }
});

test("amounts written only in Vietnamese words are read, and ordinary words are not numbers", () => {
  const words = (text) => Numbers.inWords(text);
  assert.deepEqual(words("tiền ký quỹ một trăm triệu đồng"), [100000000]);
  assert.deepEqual(words("hai mươi lăm triệu đồng"), [25000000]);
  assert.deepEqual(words("một tỷ hai trăm triệu"), [1200000000]);
  assert.deepEqual(words("ba nghìn sáu trăm đô la"), [3600]);
  assert.deepEqual(words("mười lăm ngày"), [15]);
  assert.deepEqual(words("bốn mươi tư giờ một tuần"), [44]); // "một" after "giờ" stands alone and is not a number
  assert.deepEqual(words("thời hạn 3 năm, làm việc năm ngày một tuần"), []); // "năm" is "year" or a lone five: never counted
  assert.ok(Numbers.states("nộp tiền ký quỹ một trăm triệu đồng", 100000000));
  assert.ok(!Numbers.states("nộp tiền ký quỹ một trăm triệu đồng", 10000000));
});

test("the preview beside the lamp is what the page's own code works out from the samples and the desks", () => {
  // If a rule, a rate or a sample changes, run `node tools/preview.mjs` so the preview
  // never shows a number a real run would not.
  assert.deepEqual(PREVIEW, computePreview());
  assert.equal(PREVIEW.samples["offer-with-problems"].raise, 9);
  assert.equal(PREVIEW.samples["clean-offer"].raise, 0);
  for (const lang of ["en", "vi"]) {
    assert.equal(M[lang].limits_plain.length, M.en.limits_plain.length);
    assert.equal(M[lang].privacy_plain.length, M.en.privacy_plain.length);
  }
});
