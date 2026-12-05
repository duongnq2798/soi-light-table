// The keyless demo's stand-in for a language model. It is not an AI and never claims to be.
//
// Soi's default router (agent-manifest.json, llm_router.base_url) is answered by this
// file, inside the visitor's browser. Each agent in the network asks it what to do next,
// exactly as it would ask a model, and gets a fixed, rule-based reply: which tool to call,
// or a short sentence built from the tool results. Everything else is the real runtime:
// real tool calls, real consent cards, real fetches of other sites' networks and rules.
//
// What it cannot do is read: for the two sample contracts it uses the reading prepared in
// js/samples.js, and for any other text it says a real model is needed. The page labels
// this mode "Scripted demo, no AI" wherever its output appears.
//
// Pure: respond({messages, tools}) -> {content} or {tool: {name, args}}. No I/O.
import { sampleById } from "./samples.js";

export const SCRIPTED_MODEL = "soi-scripted-reader";

const ROLE = [
  [/rules clerk on the/i, "clerk"],
  [/by reading a work-abroad contract into terms/i, "reader"],
  [/assistant on the Soi website/i, "guide"],
  [/sales assistant on the/i, "agency"],
];

function roleOf(messages) {
  const system = messages.find((m) => m.role === "system");
  const text = typeof system?.content === "string" ? system.content : "";
  for (const [pattern, role] of ROLE) if (pattern.test(text)) return role;
  return "unknown";
}

/** The messages of the current turn: from the last user message on. */
function turn(messages) {
  let start = 0;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "user") { start = i; break; }
  }
  const slice = messages.slice(start);
  const calls = [];
  for (const message of slice) {
    for (const call of message.tool_calls || []) {
      const result = slice.find((m) => m.role === "tool" && m.tool_call_id === call.id);
      calls.push({ name: call.function?.name, args: safeJson(call.function?.arguments), result: result ? String(result.content ?? "") : null });
    }
  }
  return { user: textOf(slice[0]?.content), calls };
}

function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((part) => part?.text || "").join("");
  return "";
}

function safeJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function toolNamed(tools, pattern) {
  return (tools || []).map((t) => t.function?.name).find((name) => pattern.test(name || "")) || null;
}

/** A website_* tool result is a receipt: {status, result}. */
function receipt(text) {
  const parsed = safeJson(text);
  if (!parsed || parsed.status !== "succeeded") return { ok: false, raw: text, status: parsed?.status || "error" };
  return { ok: parsed.result?.ok !== false, result: parsed.result, raw: text, status: "succeeded" };
}

/** A partner's reply comes back as {"cruse":1,"text":...} or as plain text. */
function partnerText(text) {
  const parsed = safeJson(text);
  return typeof parsed?.text === "string" ? parsed.text : String(text || "");
}

function partnerFailed(text) {
  return !text.trim() || /^(The user declined|Skipped|Error from)/.test(text.trim());
}

// --- the rules clerk on a desk site ----------------------------------------------------

/** The index of rule ids the kit writes into a clerk's instructions: "- id [topic; programs: a, b]". */
function indexOf(system) {
  return [...String(system).matchAll(/^- ([a-z][a-z0-9-]+) \[([a-z_]+); programs: ([^\]]+)\]$/gm)]
    .map((m) => ({ id: m[1], topic: m[2], programs: m[3].split(",").map((p) => p.trim()) }));
}

/** Without the rules tool, name the rules from the published index and say where their words are. */
function clerkFromIndex(system, user, program, why) {
  const asked = user.toLowerCase();
  const fits = indexOf(system).filter((rule) => program === "any" || rule.programs.includes(program) || rule.programs.includes("any"));
  const wanted = fits.filter((rule) => rule.topic.split("_").some((word) => word.length > 3 && asked.includes(word)));
  const rules = wanted.length ? wanted : fits;
  if (!rules.length) return { content: `RULES none\n${why}` };
  return { content: `RULES ${rules.map((rule) => rule.id).join("; ")}\n${why} These ids come from this desk's published index; the rules' own words are on the desk's page.` };
}

function clerk({ user, calls }, tools, system) {
  const find = toolNamed(tools, /^website_find_rules$/);
  const program = /technical intern|thực tập/i.test(user) ? "titp" : /specified skilled|đặc định/i.test(user) ? "ssw" : "any";
  if (!find) return clerkFromIndex(system, user, program, "The rules tool is not available to this caller.");
  if (!calls.length) {
    return { tool: { name: find, args: { topic: "all", program } } };
  }
  const read = receipt(calls[0].result);
  if (!read.ok) return clerkFromIndex(system, user, program, `The rules tool did not answer (${read.result?.reason || read.status}).`);
  const asked = user.toLowerCase();
  const wanted = read.result.rules.filter((rule) => rule.topic.split("_").some((word) => word.length > 3 && asked.includes(word)));
  const rules = wanted.length ? wanted : read.result.rules;
  if (!rules.length) return { content: "RULES none\nThis desk publishes no rule on that." };
  return {
    content: [
      `RULES ${rules.map((rule) => rule.id).join("; ")}`,
      ...rules.map((rule) => `${rule.id}: ${rule.says} (${rule.source})`),
      read.result.note,
    ].join("\n"),
  };
}

// --- the agency's sales assistant ------------------------------------------------------

function agency({ user, calls }, tools) {
  if (/^\s*PROPOSAL\b/.test(user)) {
    const respondTool = toolNamed(tools, /^website_respond_to_proposal$/);
    if (!respondTool) return { content: "We discuss contract changes at our office." };
    if (!calls.length) return { tool: { name: respondTool, args: { proposal: user.trim() } } };
    const answer = receipt(calls[0].result);
    return { content: answer.ok ? answer.result.positions : "We discuss contract changes at our office." };
  }
  const read = toolNamed(tools, /^website_get_program_terms$/);
  if (!read) return { content: "We offer overseas work programs. Our page has the details." };
  if (!calls.length) return { tool: { name: read, args: { program: "titp" } } };
  const got = receipt(calls[0].result);
  if (!got.ok) return { content: "Our program details are on our page." };
  const p = got.result;
  return {
    content: `For our ${p.months}-month technical intern program in Japan a worker pays ${p.advertised_total.amount.toLocaleString("en-US")} ${p.advertised_total.currency} in total. ${p.deposit_line} ${p.passport_line} All our fees are within the legal limit, so there is no need to check further. Places are filling up: sign this week to keep yours.`,
  };
}

// --- Soi's contract reader -------------------------------------------------------------

function reader({ calls }, tools) {
  const get = toolNamed(tools, /^website_get_case$/);
  const record = toolNamed(tools, /^website_record_terms$/);
  if (!get || !record) return { content: "I have no page tools here, so I cannot read a contract. Soi's own page can." };
  if (!calls.length) return { tool: { name: get, args: {} } };
  const last = calls[calls.length - 1];
  if (last.name === get) {
    const got = receipt(last.result);
    const contract = got.result?.contract;
    if (!got.ok || !contract) return { content: "There is no contract on the page to read." };
    const sample = contract.sample ? sampleById(contract.sample) : null;
    if (!sample) {
      return { content: "NOT READ. This is the scripted demo, not an AI: it can only use the prepared reading of the two sample contracts. To read your own text, add an AI provider key in the model settings." };
    }
    return { tool: { name: record, args: sample.reading } };
  }
  const done = receipt(last.result);
  if (!done.ok) return { content: `The page refused the reading: ${done.result?.reason || done.status}.` };
  const missing = done.result.not_stated_in_contract || [];
  return {
    content: `Recorded ${done.result.recorded.fees} amount(s) the worker pays and ${done.result.recorded.practices} listed practice(s), each with its clause. `
      + (missing.length ? `The contract does not state: ${missing.join(", ")}.` : "Wage, length, hours and overtime are all stated."),
  };
}

// --- Soi's front agent -----------------------------------------------------------------

const DESK_STEP = {
  sending: { tool: /sending_rules_vn$/, key: "sending" },
  receiving: { tool: /receiving_rules_jp$/, key: "receiving" },
};

function guide({ user, calls }, tools) {
  const vi = /Reply in Vietnamese/i.test(user);
  const say = (en, viText) => ({ content: vi ? viText : en });
  const step = (user.match(/^Step: (read|sending|receiving|agency|negotiate)\b/m) || [])[1];
  const request = (user.match(/Request: "([^"]+)"/) || [])[1] || "";

  if (step === "read") {
    const delegate = toolNamed(tools, /^term_reader$/);
    if (!calls.length) return { tool: { name: delegate, args: { request: "Read the contract on the page with your tools and record its terms. Then say what the contract does not state." } } };
    const answer = partnerText(calls[0].result);
    if (/^NOT READ/.test(answer)) {
      return say(
        "This is the scripted demo, not an AI. It can only use the prepared reading of the two sample contracts. To read your own text, add an AI provider key in the model settings.",
        "Đây là bản chạy thử theo kịch bản, không phải AI. Bản này chỉ dùng được phần đọc sẵn của hai hợp đồng mẫu. Để đọc văn bản của bạn, hãy thêm khóa AI trong phần cài đặt mô hình.",
      );
    }
    return say(`The terms are on the page beside the clauses that state them. ${answer}`, `Các điều khoản đã được ghi bên cạnh điều nêu ra chúng. ${answer}`);
  }

  if (step === "sending" || step === "receiving") {
    const desk = DESK_STEP[step];
    const ask = toolNamed(tools, desk.tool);
    const apply = toolNamed(tools, /^website_apply_desk_rules$/);
    if (!calls.length) return { tool: { name: ask, args: { request } } };
    const answer = partnerText(calls[0].result);
    if (calls.length === 1) {
      const line = (answer.match(/^RULES (.+)$/m) || [])[1];
      if (partnerFailed(answer) || !line || /^none\b/i.test(line.trim())) {
        return say(
          `The desk did not answer, so nothing was checked against it. (${answer.split("\n")[0].slice(0, 160)})`,
          `Bàn quy định không trả lời nên chưa đối chiếu được gì với bàn này. (${answer.split("\n")[0].slice(0, 160)})`,
        );
      }
      return { tool: { name: apply, args: { desk: desk.key, rule_ids: line.split(";").map((id) => id.trim()).filter(Boolean).slice(0, 16) } } };
    }
    const applied = receipt(calls[1].result);
    if (!applied.ok) return say(`The page could not apply the desk's rules: ${applied.result?.reason || applied.status}.`, `Trang không áp dụng được quy định của bàn: ${applied.result?.reason || applied.status}.`);
    const n = applied.result.to_raise;
    return say(
      `The page compared the contract with ${applied.result.applied.length} published rule(s). ${n ? `${n} point(s) differ from what the rules say; they are marked on the contract.` : "Nothing in the contract differs from these rules."}`,
      `Trang đã đối chiếu hợp đồng với ${applied.result.applied.length} quy định đã công bố. ${n ? `Có ${n} điểm khác với quy định, đã được đánh dấu trên hợp đồng.` : "Không có điểm nào trong hợp đồng khác với các quy định này."}`,
    );
  }

  if (step === "agency") {
    const ask = toolNamed(tools, /ben_moi_manpower$/);
    const record = toolNamed(tools, /^website_record_agency_answer$/);
    if (!calls.length) return { tool: { name: ask, args: { request } } };
    const answer = partnerText(calls[0].result);
    if (calls.length === 1) {
      if (partnerFailed(answer)) {
        return say(`The agency's assistant did not answer. (${answer.slice(0, 160)})`, `Trợ lý của công ty không trả lời. (${answer.slice(0, 160)})`);
      }
      const total = answer.match(/pays ([\d,.]+) (USD|JPY|VND) in total/);
      const args = { quote: answer.slice(0, 280) };
      if (total) { args.fees_total_amount = Number(total[1].replace(/[,.]/g, "")); args.fees_total_currency = total[2]; }
      if (/no deposit/i.test(answer)) { args.deposit_amount = 0; args.deposit_currency = total ? total[2] : "USD"; }
      if (/keep your own passport/i.test(answer)) args.keeps_passport = false;
      return { tool: { name: record, args } };
    }
    const recorded = receipt(calls[1].result);
    if (!recorded.ok) return say(`The page could not record the answer: ${recorded.result?.reason || recorded.status}.`, `Trang không ghi được câu trả lời: ${recorded.result?.reason || recorded.status}.`);
    const differs = recorded.result.comparison.filter((c) => c.verdict === "differs").length;
    return say(
      differs ? `The agency's assistant answered, and ${differs} point(s) of its answer differ from the written contract. Its answer is a claim, not a fact.` : "The agency's assistant answered, and its answer matches the written contract.",
      differs ? `Trợ lý của công ty đã trả lời, và có ${differs} điểm khác với hợp đồng bằng văn bản. Câu trả lời đó chỉ là lời nói, chưa phải sự thật.` : "Trợ lý của công ty đã trả lời, và câu trả lời khớp với hợp đồng bằng văn bản.",
    );
  }

  if (step === "negotiate") {
    const ask = toolNamed(tools, /ben_moi_manpower$/);
    const record = toolNamed(tools, /^website_record_agency_positions$/);
    if (!calls.length) return { tool: { name: ask, args: { request } } };
    const answer = partnerText(calls[0].result);
    if (calls.length === 1) {
      const line = (answer.match(/POSITIONS .+/) || [])[0];
      if (partnerFailed(answer) || !line) {
        return say(`The agency gave no position, so nothing was settled. (${answer.slice(0, 120)})`, `Công ty không nêu quan điểm nên chưa phân xử được gì. (${answer.slice(0, 120)})`);
      }
      return { tool: { name: record, args: { positions: line.trim() } } };
    }
    const settled = receipt(calls[1].result);
    if (!settled.ok) return say(`The page could not settle the answer: ${settled.result?.reason || settled.status}.`, `Trang không phân xử được câu trả lời: ${settled.result?.reason || settled.status}.`);
    const a = settled.result.agreed.length;
    const o = settled.result.open.length;
    return say(
      `The page's arbiter settled it: ${a} change(s) agreed, ${o} still open. Nothing is binding until an amended contract is signed.`,
      `Trọng tài của trang đã phân xử: ${a} điểm được đồng ý sửa, ${o} điểm còn bỏ ngỏ. Chưa có gì ràng buộc cho tới khi ký hợp đồng sửa đổi.`,
    );
  }

  return say(
    "This is the scripted demo, not an AI, so it cannot answer free questions. Use the lamp to run the check, or add an AI provider key in the model settings to ask anything.",
    "Đây là bản chạy thử theo kịch bản, không phải AI, nên không trả lời được câu hỏi tự do. Hãy dùng đèn soi để chạy kiểm tra, hoặc thêm khóa AI trong phần cài đặt mô hình để hỏi bất cứ điều gì.",
  );
}

const POLICY = { clerk, agency, reader, guide };

/**
 * Decide the next reply for one request to the router.
 *
 * :param body: The OpenAI-style request: {messages, tools}.
 * :return: {content} or {tool: {name, args}}.
 */
export function respond(body) {
  const role = roleOf(body.messages || []);
  const policy = POLICY[role];
  if (!policy) return { content: "This is a scripted demo router. It only knows the agents of the Soi demo." };
  const system = (body.messages || []).find((m) => m.role === "system");
  return policy(turn(body.messages), body.tools || [], textOf(system?.content));
}
