// The case on the table: one contract, what was read from it, which desks were asked and
// what the comparison found. The page's buttons and the agents' actions both go through
// the operations here, so there is one set of rules.
//
// Operations refuse by returning {ok: false, reason, field} and change nothing.
// Nothing here talks to a model. applyDeskRules() fetches a desk's public rules.json, and
// only after the visitor agreed to contact that desk in this session.
import { Checks, RAISE } from "./checks.js";
import { Redactor } from "./redact.js";
import { validateRule } from "./rule-shape.js";
import { Arbiter } from "./arbiter.js";

export const PROGRAMS = ["titp", "ssw", "other"];
export const CURRENCIES = ["JPY", "USD", "VND"];
export const FEE_KINDS = ["service", "brokerage", "training", "deposit", "other"];
export const PRACTICES = ["passport_held", "penalty_for_quitting", "forced_savings", "movement_restricted", "other_security", "wage_offset"];
export const DESK_KEYS = ["sending", "receiving"];

export class Numbers {
  static MULTIPLIERS = [
    [/^\s*(?:tỷ|tỉ|billion)/iu, 1e9],
    [/^\s*(?:triệu|million)/iu, 1e6],
    [/^\s*(?:nghìn|ngàn|thousand)/iu, 1e3],
    [/^\s*万/u, 1e4],
    [/^\s*千/u, 1e3],
  ];

  /**
   * Every number a text states, read the way people write them in contracts:
   * "4.550", "4,550", "180,000", "150 triệu", "18万", "1.25", "25%".
   *
   * :param text: The clause text.
   * :return: A list of numeric values.
   */
  static in(text) {
    const values = [];
    const re = /\d[\d.,]*/g;
    let match;
    while ((match = re.exec(String(text))) !== null) {
      const raw = match[0].replace(/[.,]+$/, "");
      const rest = text.slice(match.index + match[0].length);
      const candidates = Numbers.readings(raw);
      let multiplier = 1;
      for (const [pattern, factor] of Numbers.MULTIPLIERS) {
        if (pattern.test(rest)) { multiplier = factor; break; }
      }
      for (const value of candidates) values.push(value * multiplier);
    }
    return values;
  }

  static DIGIT_WORDS = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5, sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9 };
  static SCALE_WORDS = { nghìn: 1e3, ngàn: 1e3, triệu: 1e6, tỷ: 1e9, tỉ: 1e9 };

  /**
   * Amounts written only in Vietnamese words, such as "một trăm triệu" (100,000,000).
   * A run of number words counts only when it has a scale word (mười, mươi, trăm, nghìn,
   * triệu, tỷ), so that "3 năm" (three years) is never read as the number five.
   *
   * :param text: The clause text.
   * :return: A list of numeric values.
   */
  static inWords(text) {
    const values = [];
    const tokens = String(text).toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
    let run = [];
    const flush = () => {
      const scaled = run.some((t) => t === "mười" || t === "mươi" || t === "trăm" || Object.hasOwn(Numbers.SCALE_WORDS, t));
      if (scaled) {
        let total = 0;
        let current = 0;
        let pending = null;
        for (const token of run) {
          if (Object.hasOwn(Numbers.DIGIT_WORDS, token)) { if (pending !== null) current += pending; pending = Numbers.DIGIT_WORDS[token]; }
          else if (token === "mười") { current += 10; pending = null; }
          else if (token === "mươi") { current += (pending ?? 1) * 10; pending = null; }
          else if (token === "trăm") { current += (pending ?? 1) * 100; pending = null; }
          else if (Object.hasOwn(Numbers.SCALE_WORDS, token)) {
            current += pending ?? 0;
            total += (current || 1) * Numbers.SCALE_WORDS[token];
            current = 0;
            pending = null;
          }
        }
        values.push(total + current + (pending ?? 0));
      }
      run = [];
    };
    for (const token of tokens) {
      const numeric = Object.hasOwn(Numbers.DIGIT_WORDS, token) || Object.hasOwn(Numbers.SCALE_WORDS, token) || ["mười", "mươi", "trăm", "linh", "lẻ"].includes(token);
      if (numeric) run.push(token); else flush();
    }
    flush();
    return values;
  }

  /** "4.550" can be 4550 (grouping) or 4.55 (decimal): return each reading that is possible. */
  static readings(raw) {
    const out = new Set();
    const grouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(raw);
    if (grouped) out.add(Number(raw.replace(/[.,]/g, "")));
    const decimal = raw.match(/^(\d+)[.,](\d+)$/);
    if (decimal) out.add(Number(`${decimal[1]}.${decimal[2]}`));
    if (/^\d+$/.test(raw)) out.add(Number(raw));
    return [...out].filter(Number.isFinite);
  }

  static states(text, value) {
    return [...Numbers.in(text), ...Numbers.inWords(text)].some((found) => Math.abs(found - value) < 0.005);
  }
}

export class Case {
  constructor({ storage = null, fx, deskSources = {}, fetchImpl = null, now = () => new Date() } = {}) {
    this.storage = storage;
    this.fx = fx;
    this.deskSources = deskSources; // {sending: {label, origin, rulesUrl}, receiving: {...}}
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.listeners = new Set();
    this.allowedOrigins = new Set(); // origins the visitor agreed to contact, this session
    this.alwaysOrigins = new Set(); // origins the visitor said not to be asked about again
    this.reset();
  }

  reset() {
    this.version = (this.version || 0) + 1;
    this.source = { kind: "empty" };
    this.title = "";
    this.clauses = [];
    this.names = [];
    this.terms = null;
    this.desks = Object.fromEntries(DESK_KEYS.map((key) => [key, { state: "idle", cited: [], rejected: [], rules: [], findings: [] }]));
    this.agency = { state: "idle", said: null, comparison: [] };
    this.negotiation = null;
  }

  onChange(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  changed(what) {
    this.version += 1;
    this.save();
    for (const listener of this.listeners) listener(what);
  }

  // --- loading a contract -------------------------------------------------------------

  /**
   * Put a contract on the table. Clears everything read or found so far.
   *
   * :param doc: {kind: "sample"|"pasted", sampleId?, title, clauses: [{id?, text, en?}], names: [{value, tag}]}.
   * :return: {ok, version} or a refusal.
   */
  load(doc) {
    const clauses = (doc.clauses || []).filter((c) => c && typeof c.text === "string" && c.text.trim());
    if (!clauses.length) return { ok: false, reason: "There is no contract text to read.", field: "text" };
    if (clauses.length > 60) return { ok: false, reason: "This text has more than 60 clauses. Paste the part about money, documents and working hours.", field: "text" };
    this.reset();
    this.source = { kind: doc.kind, sampleId: doc.sampleId || null };
    this.title = doc.title || "";
    this.names = doc.names || [];
    this.clauses = clauses.map((clause, index) => ({
      id: clause.id || `c${index + 1}`,
      text: clause.text.trim(),
      en: clause.en || null,
      lang: clause.lang || doc.lang || "vi",
    }));
    this.changed("contract");
    return { ok: true, version: this.version };
  }

  /** Split pasted text into clauses: blank lines, or lines that start like "Điều 3", "Article 3", "3.", "第3条". */
  static split(text) {
    const lines = String(text).replace(/\r/g, "").split("\n");
    const clauses = [];
    let current = [];
    const starts = /^\s*(?:điều\s+\d+|article\s+\d+|clause\s+\d+|第\s*\d+\s*条|\d{1,2}[.)]\s)/iu;
    const flush = () => {
      const body = current.join("\n").trim();
      if (body) clauses.push({ text: body });
      current = [];
    };
    for (const line of lines) {
      if (!line.trim()) { flush(); continue; }
      if (starts.test(line) && current.length) flush();
      current.push(line);
    }
    flush();
    return clauses;
  }

  // --- what an agent may read ---------------------------------------------------------

  redacted(clause) {
    return Redactor.redact(clause.text, this.names).text;
  }

  /** The case as agents see it: redacted text, the terms on record, and what was found. */
  getCase() {
    const today = this.now();
    return {
      version: this.version,
      today: today.toISOString().slice(0, 10),
      contract: this.clauses.length
        ? { source: this.source.kind, sample: this.source.sampleId, clauses: this.clauses.map((c) => ({ id: c.id, text: this.redacted(c) })) }
        : null,
      note: this.clauses.length ? "Names, document numbers, phone numbers and dates of birth were replaced with [TAGS] before you saw this text." : "No contract is on the table. Ask the visitor to choose a sample or paste their text on the page.",
      terms: this.terms,
      desks: Object.fromEntries(DESK_KEYS.map((key) => [key, {
        label: this.deskSources[key]?.label || key,
        state: this.desks[key].state,
        rules_applied: this.desks[key].cited.length,
        to_raise: this.desks[key].findings.filter((f) => RAISE.has(f.verdict)).length,
      }])),
      agency: { state: this.agency.state, differences: this.agency.comparison.filter((c) => c.verdict === "differs").length },
      findings: this.findings().filter((f) => RAISE.has(f.verdict)).map(Case.briefFinding),
    };
  }

  static briefFinding(finding) {
    return { rule: finding.rule_id, desk: finding.desk, clause: finding.clause, verdict: finding.verdict, numbers: finding.numbers || null, missing: finding.missing || null };
  }

  findings() {
    return DESK_KEYS.flatMap((key) => this.desks[key].findings);
  }

  clause(id) {
    return this.clauses.find((c) => c.id === id) || null;
  }

  // --- recording what a reader found in the text --------------------------------------

  /**
   * Check a reading of the contract against the text itself. Changes nothing.
   * Every number must be written in the clause it cites; a model cannot add one.
   *
   * :param args: The arguments of record_terms.
   * :return: {ok: true, terms} or {ok: false, reason, field}.
   */
  checkTerms(args) {
    if (!this.clauses.length) return { ok: false, reason: "No contract is on the table.", field: "contract" };
    const refuse = (reason, field) => ({ ok: false, reason, field });
    const cited = (id, field) => (this.clause(id) ? null : refuse(`There is no clause "${id}". Use a clause id from the contract.`, field));
    const stated = (value, id, field, what) => {
      const clause = this.clause(id);
      if (!clause) return refuse(`There is no clause "${id}". Use a clause id from the contract.`, field);
      if (!Numbers.states(clause.text, value)) return refuse(`${what} ${value} is not written in clause ${id}. Copy the number exactly as the contract states it, or leave it out.`, field);
      return null;
    };
    const terms = {
      program: args.program,
      contract_months: null,
      wage: null,
      fees: [],
      practices: [],
      weekly_hours: null,
      overtime_premium_percent: null,
    };
    if (args.contract_months) {
      // A length may be written in years: accept the months or the years being stated.
      const clause = this.clause(args.contract_months.clause);
      const bad = cited(args.contract_months.clause, "contract_months");
      if (bad) return bad;
      const m = args.contract_months.value;
      if (!(Numbers.states(clause.text, m) || (m % 12 === 0 && Numbers.states(clause.text, m / 12)))) {
        return refuse(`A length of ${m} months is not written in clause ${clause.id}.`, "contract_months");
      }
      terms.contract_months = m;
      terms.contract_months_clause = clause.id;
    }
    if (args.monthly_wage) {
      const bad = stated(args.monthly_wage.amount, args.monthly_wage.clause, "monthly_wage", "A wage of");
      if (bad) return bad;
      terms.wage = { amount: args.monthly_wage.amount, currency: args.monthly_wage.currency, clause: args.monthly_wage.clause };
    }
    for (const [index, fee] of (args.fees || []).entries()) {
      const bad = stated(fee.amount, fee.clause, `fees[${index}]`, "An amount of");
      if (bad) return bad;
      terms.fees.push({ kind: fee.kind, amount: fee.amount, currency: fee.currency, clause: fee.clause });
    }
    for (const [index, practice] of (args.practices || []).entries()) {
      const bad = cited(practice.clause, `practices[${index}]`);
      if (bad) return bad;
      terms.practices.push({ kind: practice.kind, clause: practice.clause });
    }
    if (args.weekly_hours) {
      const bad = stated(args.weekly_hours.value, args.weekly_hours.clause, "weekly_hours", "A working week of");
      if (bad) return bad;
      terms.weekly_hours = { value: args.weekly_hours.value, clause: args.weekly_hours.clause };
    }
    if (args.overtime_premium_percent) {
      // Contracts write the premium as "125%" of the normal wage or as "25%" extra: accept either.
      const { value, clause: id } = args.overtime_premium_percent;
      const clause = this.clause(id);
      if (!clause) return refuse(`There is no clause "${id}". Use a clause id from the contract.`, "overtime_premium_percent");
      if (!(Numbers.states(clause.text, value) || Numbers.states(clause.text, 100 + value))) {
        return refuse(`An overtime premium of ${value} percent is not written in clause ${id} (neither ${value}% nor ${100 + value}%).`, "overtime_premium_percent");
      }
      terms.overtime_premium_percent = { value, clause: id };
    }
    return { ok: true, terms };
  }

  recordTerms(args, by = "model") {
    const check = this.checkTerms(args);
    if (!check.ok) return check;
    this.terms = check.terms;
    this.termsBy = by;
    // Terms changed: findings computed from the old terms no longer hold.
    for (const key of DESK_KEYS) {
      const desk = this.desks[key];
      if (desk.rules.length) desk.findings = Checks.run(this.terms, desk.rules, this.fx, key);
    }
    if (this.agency.said) this.agency.comparison = Checks.compareAgency(this.terms, this.agency.said, this.fx);
    this.changed("terms");
    const notStated = [];
    if (!this.terms.wage) notStated.push("monthly wage");
    if (!this.terms.contract_months) notStated.push("contract length");
    if (!this.terms.weekly_hours) notStated.push("weekly hours");
    if (!this.terms.overtime_premium_percent) notStated.push("overtime premium");
    return {
      ok: true,
      version: this.version,
      recorded: { fees: this.terms.fees.length, practices: this.terms.practices.length },
      not_stated_in_contract: notStated,
    };
  }

  // --- asking a desk ------------------------------------------------------------------

  /** Forget one party's answer, so it can be asked again. Consent is asked again too. */
  forget(key) {
    if (key === "agency") this.agency = { state: "idle", said: null, comparison: [] };
    else if (this.desks[key]) this.desks[key] = { state: "idle", cited: [], rejected: [], rules: [], findings: [] };
    const host = this.deskSources[key]?.host;
    // "Don't stop me again for this site" stands until the visitor erases the case.
    if (host && !this.alwaysOrigins.has(host)) this.allowedOrigins.delete(host);
    this.changed("forgot");
  }

  /** Called by the page when the visitor answers a consent card. */
  noteConsent(origin, decision) {
    if (decision === "allow" || decision === "always") this.allowedOrigins.add(origin);
    if (decision === "always") this.alwaysOrigins.add(origin);
    for (const key of DESK_KEYS) {
      if (this.deskSources[key]?.host === origin && this.desks[key].state === "idle") {
        this.desks[key].state = decision === "decline" ? "declined" : "asked";
      }
    }
    if (this.deskSources.agency?.host === origin && this.agency.state === "idle") {
      this.agency.state = decision === "decline" ? "declined" : "asked";
    }
    this.changed("consent");
  }

  /**
   * Apply the rules a desk's assistant cited. The page fetches the desk's own published
   * rules.json and keeps a rule only if the desk really publishes it and it is well
   * formed; an id the desk never published is rejected and shown as such.
   *
   * :param args: {desk: "sending"|"receiving", rule_ids: [string]}.
   * :return: A promise of {ok, applied, rejected, to_raise, findings} or a refusal.
   */
  async applyDeskRules(args) {
    const source = this.deskSources[args.desk];
    if (!source) return { ok: false, reason: `There is no desk "${args.desk}".`, field: "desk" };
    if (!this.terms) return { ok: false, reason: "The contract's terms are not recorded yet. Read the contract first.", field: "terms" };
    if (!this.allowedOrigins.has(source.host)) {
      return { ok: false, reason: `The visitor has not agreed to contact ${source.host} in this session, so its rules were not fetched. Ask that desk first.`, field: "desk" };
    }
    let published;
    try {
      const response = await this.fetchImpl(source.rulesUrl, { credentials: "omit" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      published = await response.json();
    } catch (error) {
      this.desks[args.desk].state = "unavailable";
      this.desks[args.desk].error = String(error.message || error);
      this.changed("desk");
      return { ok: false, reason: `The desk's published rules could not be read (${error.message || error}). Nothing was checked against this desk.`, field: "desk" };
    }
    const byId = new Map((published.rules || []).map((rule) => [rule.id, rule]));
    const applied = [];
    const rejected = [];
    for (const id of [...new Set(args.rule_ids)]) {
      const rule = byId.get(id);
      if (!rule) { rejected.push({ id, why: "the desk does not publish a rule with this id" }); continue; }
      const problems = validateRule(rule);
      if (problems.length) { rejected.push({ id, why: "the published rule is malformed" }); continue; }
      applied.push(rule);
    }
    const desk = this.desks[args.desk];
    desk.state = applied.length ? "applied" : "nothing";
    desk.rules = applied;
    desk.cited = applied.map((rule) => rule.id);
    desk.rejected = rejected;
    desk.meta = { name: published.desk?.name || source.label, as_of: published.desk?.as_of || null, disclaimer: published.desk?.disclaimer || "" };
    desk.findings = Checks.run(this.terms, applied, this.fx, args.desk);
    this.changed("desk");
    return {
      ok: true,
      applied: desk.cited,
      rejected,
      to_raise: desk.findings.filter((f) => RAISE.has(f.verdict)).length,
      findings: desk.findings.map(Case.briefFinding),
    };
  }

  // --- the agency's own answer --------------------------------------------------------

  recordAgencyAnswer(args) {
    if (!this.terms) return { ok: false, reason: "The contract's terms are not recorded yet. Read the contract first.", field: "terms" };
    if (!this.allowedOrigins.has(this.deskSources.agency?.host)) {
      return { ok: false, reason: "The visitor has not agreed to ask the agency's assistant in this session.", field: "agency" };
    }
    const money = (amount, currency) => (typeof amount === "number" ? { amount, currency: currency || "USD" } : null);
    this.agency.said = {
      fees_total: money(args.fees_total_amount, args.fees_total_currency),
      deposit: money(args.deposit_amount, args.deposit_currency),
      passport_held: typeof args.keeps_passport === "boolean" ? args.keeps_passport : null,
      quote: String(args.quote || "").slice(0, 280),
    };
    this.agency.state = "answered";
    this.agency.comparison = Checks.compareAgency(this.terms, this.agency.said, this.fx);
    this.changed("agency");
    return { ok: true, comparison: this.agency.comparison };
  }

  // --- asking the agency to change the contract ---------------------------------------

  /** The points to raise, one per clause and term, as the arbiter's proposal items. */
  raiseItems() {
    const seen = new Map();
    for (const finding of this.findings()) {
      if (!finding.clause || !RAISE.has(finding.verdict) || finding.verdict === "unclear") continue;
      const rule = this.desks[finding.desk].rules.find((r) => r.id === finding.rule_id);
      if (!rule) continue;
      const key = `${finding.clause}:${rule.check.term}`;
      if (!seen.has(key)) seen.set(key, { term: rule.check.term, verdict: finding.verdict, clause: finding.clause, numbers: finding.numbers });
    }
    return Arbiter.items([...seen.values()]);
  }

  /**
   * Build the proposal and commit to the worker's private limits. Nothing is sent here.
   *
   * :param limits: {term: number} the most the worker would pay for each amount item.
   * :return: A promise of {ok, line, items} or a refusal.
   */
  async propose(limits = {}) {
    const items = this.raiseItems();
    if (!items.length) return { ok: false, reason: "There is nothing to ask the agency to change.", field: "findings" };
    const kept = {};
    for (const item of items) {
      if (item.kind !== "amount") continue;
      const wanted = limits[item.term];
      if (wanted !== undefined && !(typeof wanted === "number" && wanted >= 0)) return { ok: false, reason: "The limit must be a number.", field: item.term };
      // A private limit above the published ceiling is cut down to the ceiling.
      kept[item.term] = Math.min(wanted ?? item.ask, item.ask);
    }
    const { commitment, nonce } = await Arbiter.commit(kept);
    this.negotiation = { state: "proposed", items, limits: kept, nonce, commitment, line: Arbiter.proposalLine(items, commitment), outcome: null, ignored: [] };
    this.changed("negotiation");
    return { ok: true, line: this.negotiation.line, items };
  }

  /**
   * Record the agency's positions and let the arbiter settle each item.
   *
   * :param args: {positions: string} the agency's line, starting with POSITIONS.
   * :return: {ok, outcome, agreed, open} or a refusal.
   */
  recordPositions(args) {
    if (!this.negotiation) return { ok: false, reason: "No proposal was made on this page, so there is nothing to settle.", field: "proposal" };
    if (!this.allowedOrigins.has(this.deskSources.agency?.host)) {
      return { ok: false, reason: "The visitor has not agreed to ask the agency in this session.", field: "agency" };
    }
    if (!/POSITIONS/.test(String(args.positions))) return { ok: false, reason: "The agency's answer has no POSITIONS line, so nothing was settled.", field: "positions" };
    const { positions, ignored } = Arbiter.parsePositions(args.positions, this.negotiation.items);
    const settled = Arbiter.settle(this.negotiation.items, { limits: this.negotiation.limits }, positions);
    Object.assign(this.negotiation, { state: "settled", outcome: settled.outcome, items: settled.items, ignored });
    this.changed("negotiation");
    return {
      ok: true,
      outcome: settled.outcome,
      agreed: settled.items.filter((item) => item.result === "agreed").map((item) => item.term),
      open: settled.items.filter((item) => item.result !== "agreed").map((item) => ({ term: item.term, why: item.why })),
      ignored,
    };
  }

  // --- erasing ------------------------------------------------------------------------

  checkErase() {
    if (this.source.kind === "empty") return { ok: false, reason: "There is nothing on the table to erase.", field: "contract" };
    return {
      ok: true,
      clauses: this.clauses.length,
      findings: this.findings().length,
      pasted: this.source.kind === "pasted",
    };
  }

  erase() {
    const check = this.checkErase();
    if (!check.ok) return check;
    this.reset();
    this.allowedOrigins.clear();
    this.alwaysOrigins.clear();
    if (this.storage) this.storage.removeItem(Case.KEY);
    this.changed("erased");
    return { ok: true, erased: true };
  }

  // --- keeping the case for this tab only ----------------------------------------------

  static KEY = "soi.case.v1";

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(Case.KEY, JSON.stringify({
        source: this.source, title: this.title, clauses: this.clauses, names: this.names, terms: this.terms, termsBy: this.termsBy,
      }));
    } catch { /* storage full or blocked: the case stays in memory */ }
  }

  restore() {
    if (!this.storage) return false;
    try {
      const saved = JSON.parse(this.storage.getItem(Case.KEY) || "null");
      if (!saved || !Array.isArray(saved.clauses) || !saved.clauses.length) return false;
      Object.assign(this, { source: saved.source, title: saved.title, clauses: saved.clauses, names: saved.names || [], terms: saved.terms || null, termsBy: saved.termsBy });
      return true;
    } catch {
      return false;
    }
  }
}
