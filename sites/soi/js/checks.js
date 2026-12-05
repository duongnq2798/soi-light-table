// The comparison itself. Pure code, no model: a contract's terms against published rules.
//
// A model reads the contract into `terms` (and the page checks every number it reports
// against the clause it cites). A desk on another origin supplies `rules`, each quoted
// from a public source. Everything below is arithmetic and lookups, so the same input
// always gives the same findings, and a test can check each one by hand.
//
// Wording matters: a finding never says "legal" or "illegal". It says how a term compares
// with what a published rule says, and "not found in this text" never means "safe".

export const VERDICTS = {
  over: "over",             // a number in the contract is above a published ceiling
  under: "under",           // a number in the contract is below a published floor
  prohibited: "prohibited", // the contract contains a practice a published rule does not allow
  within: "within",         // the number is inside the published limit
  absent: "absent",         // a practice a rule does not allow was not found in this text
  unclear: "unclear",       // the contract does not state what the comparison needs
  info: "info",             // a right worth knowing; nothing to compute
};

/** Verdicts that mean "raise this before signing". */
export const RAISE = new Set([VERDICTS.over, VERDICTS.under, VERDICTS.prohibited, VERDICTS.unclear]);

export class Money {
  /**
   * Convert an amount between currencies with the given table.
   *
   * :param amount: The number.
   * :param from: Its currency code.
   * :param to: The currency wanted.
   * :param fx: {per: {CODE: units of CODE per 1 unit of fx.base}, base}.
   * :return: The converted number, or null when a rate is missing.
   */
  static convert(amount, from, to, fx) {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
    if (from === to) return amount;
    const per = { ...(fx?.per || {}), [fx?.base]: 1 };
    if (!per[from] || !per[to]) return null;
    return (amount / per[from]) * per[to];
  }

  /** Round to the precision people write that currency in. */
  static round(amount, currency) {
    const digits = currency === "USD" ? 2 : 0;
    const f = 10 ** digits;
    return Math.round(amount * f) / f;
  }
}

export class Checks {
  /**
   * Compare the contract's terms with a list of rules.
   *
   * :param terms: {program, contract_months, wage:{amount,currency}|null, fees:[{kind,amount,currency,clause}],
   *     practices:[{kind,clause}], weekly_hours:{value,clause}|null, overtime_premium_percent:{value,clause}|null}.
   * :param rules: Rules as a desk publishes them (see kit/lib/validate-desk.mjs).
   * :param fx: Exchange table for Money.convert.
   * :param desk: A short key for where the rules came from, copied onto each finding.
   * :return: One finding per rule that applies to this contract's program.
   */
  static run(terms, rules, fx, desk = "") {
    const findings = [];
    for (const rule of rules) {
      if (!Checks.applies(rule, terms)) continue;
      const handler = Checks.HANDLERS[rule.check?.kind];
      if (!handler) continue;
      for (const finding of handler(rule, terms, fx)) {
        findings.push({ rule_id: rule.id, desk, topic: rule.topic, ...finding });
      }
    }
    return findings;
  }

  static applies(rule, terms) {
    const programs = rule.programs || ["any"];
    if (!(programs.includes("any") || !terms.program || programs.includes(terms.program))) return false;
    const min = rule.check?.min_contract_months;
    if (typeof min === "number" && typeof terms.contract_months === "number" && terms.contract_months < min) return false;
    return true;
  }

  static feesOfKind(terms, kind) {
    return (terms.fees || []).filter((fee) => fee.kind === kind);
  }

  /** A fee ceiling expressed in months of the worker's own wage. */
  static maxMonthsWage(rule, terms, fx) {
    const fees = Checks.feesOfKind(terms, rule.check.term);
    if (!fees.length) return [];
    const missing = [];
    if (!terms.wage || typeof terms.wage.amount !== "number") missing.push("monthly_wage");
    if (typeof terms.contract_months !== "number") missing.push("contract_months");
    const clause = fees[0].clause;
    if (missing.length) return [{ verdict: VERDICTS.unclear, clause, missing }];
    const monthsAllowed = Math.min(rule.check.cap_months, (rule.check.per_12_months * terms.contract_months) / 12);
    const currency = terms.wage.currency;
    const limit = monthsAllowed * terms.wage.amount;
    let charged = 0;
    for (const fee of fees) {
      const converted = Money.convert(fee.amount, fee.currency, currency, fx);
      if (converted === null) return [{ verdict: VERDICTS.unclear, clause: fee.clause, missing: [`exchange_rate_${fee.currency}_${currency}`] }];
      charged += converted;
    }
    const numbers = {
      charged: Money.round(charged, currency),
      limit: Money.round(limit, currency),
      currency,
      months_allowed: monthsAllowed,
      months_charged: Math.round((charged / terms.wage.amount) * 100) / 100,
      original: fees.map((fee) => ({ amount: fee.amount, currency: fee.currency })),
      fx_used: fees.some((fee) => fee.currency !== currency),
    };
    // Compare on the rounded figures the reader sees, so a displayed tie is a tie.
    const over = numbers.charged > numbers.limit;
    if (over) numbers.excess = Money.round(numbers.charged - numbers.limit, currency);
    return [{ verdict: over ? VERDICTS.over : VERDICTS.within, clause, numbers }];
  }

  /** A fee ceiling expressed as a fixed amount. */
  static maxAmount(rule, terms, fx) {
    const fees = Checks.feesOfKind(terms, rule.check.term);
    if (!fees.length) return [];
    const currency = rule.check.currency;
    let charged = 0;
    for (const fee of fees) {
      const converted = Money.convert(fee.amount, fee.currency, currency, fx);
      if (converted === null) return [{ verdict: VERDICTS.unclear, clause: fee.clause, missing: [`exchange_rate_${fee.currency}_${currency}`] }];
      charged += converted;
    }
    const numbers = {
      charged: Money.round(charged, currency),
      limit: rule.check.amount,
      currency,
      original: fees.map((fee) => ({ amount: fee.amount, currency: fee.currency })),
      fx_used: fees.some((fee) => fee.currency !== currency),
    };
    const over = numbers.charged > numbers.limit;
    if (over) numbers.excess = Money.round(numbers.charged - numbers.limit, currency);
    return [{ verdict: over ? VERDICTS.over : VERDICTS.within, clause: fees[0].clause, numbers }];
  }

  /** A practice the rule does not allow at all. */
  static prohibited(rule, terms) {
    const found = (terms.practices || []).filter((practice) => practice.kind === rule.check.term);
    if (!found.length) return [{ verdict: VERDICTS.absent, clause: null }];
    return found.map((practice) => ({ verdict: VERDICTS.prohibited, clause: practice.clause }));
  }

  static bound(rule, terms, direction) {
    const term = terms[rule.check.term];
    if (!term || typeof term.value !== "number") return [{ verdict: VERDICTS.unclear, clause: null, missing: [rule.check.term] }];
    const numbers = { stated: term.value, limit: rule.check.value, unit: rule.check.unit };
    const bad = direction === "min" ? term.value < rule.check.value : term.value > rule.check.value;
    const verdict = bad ? (direction === "min" ? VERDICTS.under : VERDICTS.over) : VERDICTS.within;
    return [{ verdict, clause: term.clause, numbers }];
  }

  static HANDLERS = {
    max_months_wage: Checks.maxMonthsWage,
    max_amount: Checks.maxAmount,
    prohibited: Checks.prohibited,
    min_value: (rule, terms) => Checks.bound(rule, terms, "min"),
    max_value: (rule, terms) => Checks.bound(rule, terms, "max"),
    info: () => [{ verdict: VERDICTS.info, clause: null }],
  };

  /**
   * Compare what the agency's own assistant said with what the contract says.
   *
   * :param terms: The contract's terms.
   * :param said: {fees_total:{amount,currency}|null, deposit:{amount,currency}|null, passport_held:boolean|null}.
   * :param fx: Exchange table.
   * :return: A list of {subject, verdict: "matches"|"differs"|"not_said", said, contract}.
   */
  static compareAgency(terms, said, fx) {
    const out = [];
    const sumKinds = (kinds, currency) => {
      let total = 0;
      let any = false;
      for (const fee of terms.fees || []) {
        if (!kinds.includes(fee.kind)) continue;
        const converted = Money.convert(fee.amount, fee.currency, currency, fx);
        if (converted === null) return null;
        total += converted;
        any = true;
      }
      return any ? Money.round(total, currency) : 0;
    };
    const money = (subject, saidAmount, kinds) => {
      if (!saidAmount || typeof saidAmount.amount !== "number") {
        out.push({ subject, verdict: "not_said" });
        return;
      }
      const contract = sumKinds(kinds, saidAmount.currency);
      if (contract === null) {
        out.push({ subject, verdict: "not_said" });
        return;
      }
      // Allow one percent for rounding between currencies; anything larger is a difference.
      const tolerance = Math.max(1, Math.abs(saidAmount.amount) * 0.01);
      out.push({
        subject,
        verdict: Math.abs(contract - saidAmount.amount) <= tolerance ? "matches" : "differs",
        said: { amount: saidAmount.amount, currency: saidAmount.currency },
        contract: { amount: contract, currency: saidAmount.currency },
      });
    };
    money("fees_total", said.fees_total, ["service", "brokerage", "training", "other"]);
    money("deposit", said.deposit, ["deposit"]);
    if (typeof said.passport_held === "boolean") {
      const inContract = (terms.practices || []).some((p) => p.kind === "passport_held");
      out.push({ subject: "passport_held", verdict: inContract === said.passport_held ? "matches" : "differs", said: said.passport_held, contract: inContract });
    }
    return out;
  }

  /** Count findings by verdict, for the slip's first line. */
  static tally(findings) {
    const counts = {};
    for (const finding of findings) counts[finding.verdict] = (counts[finding.verdict] || 0) + 1;
    return counts;
  }
}
