// Unit tests for the comparison engine and the redactor. Every expected number below is
// worked out by hand in the comment next to it. Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { Checks, Money, VERDICTS } from "../sites/soi/js/checks.js";
import { Redactor } from "../sites/soi/js/redact.js";
import { validateDesk, validateRule } from "../kit/lib/validate-desk.mjs";

// 1 JPY = 0.0065 USD = 170 VND  (round numbers chosen for hand arithmetic, not real rates)
const FX = { base: "JPY", per: { USD: 0.0065, VND: 170 } };

const feeRule = {
  id: "t-fee", topic: "service_fee", programs: ["any"],
  check: { kind: "max_months_wage", term: "service", per_12_months: 1, cap_months: 3 },
};
const amountRule = {
  id: "t-amount", topic: "service_fee", programs: ["titp"],
  check: { kind: "max_amount", term: "service", amount: 3600, currency: "USD", min_contract_months: 36 },
};
const passportRule = { id: "t-pass", topic: "documents", programs: ["any"], check: { kind: "prohibited", term: "passport_held" } };
const overtimeRule = { id: "t-ot", topic: "overtime", programs: ["any"], check: { kind: "min_value", term: "overtime_premium_percent", value: 25, unit: "percent" } };
const hoursRule = { id: "t-h", topic: "hours", programs: ["any"], check: { kind: "max_value", term: "weekly_hours", value: 40, unit: "hours" } };

function terms(extra = {}) {
  return {
    program: "titp", contract_months: 36, wage: { amount: 180000, currency: "JPY" },
    fees: [], practices: [], weekly_hours: null, overtime_premium_percent: null, ...extra,
  };
}

test("money converts through the base currency", () => {
  assert.equal(Money.convert(650, "USD", "JPY", FX), 100000); // 650 / 0.0065
  assert.equal(Money.convert(17000000, "VND", "JPY", FX), 100000); // 17,000,000 / 170
  assert.equal(Math.round(Money.convert(17000000, "VND", "USD", FX)), 650);
  assert.equal(Money.convert(5, "EUR", "JPY", FX), null);
  assert.equal(Money.convert(5, "JPY", "JPY", FX), 5);
});

test("fee in months of wage: 36 months allows 3 months of wage", () => {
  // limit = min(3, 1*36/12) * 180,000 = 540,000 JPY. Fee 4,550 USD = 700,000 JPY -> over by 160,000.
  const [f] = Checks.run(terms({ fees: [{ kind: "service", amount: 4550, currency: "USD", clause: "c4" }] }), [feeRule], FX, "sending");
  assert.equal(f.verdict, VERDICTS.over);
  assert.equal(f.numbers.limit, 540000);
  assert.equal(f.numbers.charged, 700000);
  assert.equal(f.numbers.excess, 160000);
  assert.equal(f.numbers.months_allowed, 3);
  assert.equal(f.numbers.months_charged, 3.89); // 700,000 / 180,000
  assert.equal(f.clause, "c4");
  assert.equal(f.desk, "sending");
  assert.equal(f.rule_id, "t-fee");
  assert.equal(f.numbers.fx_used, true);
});

test("fee in months of wage: a 12-month contract allows 1 month, and the limit itself is allowed", () => {
  const at = Checks.run(terms({ contract_months: 12, fees: [{ kind: "service", amount: 180000, currency: "JPY", clause: "c4" }] }), [feeRule], FX);
  assert.equal(at[0].verdict, VERDICTS.within);
  assert.equal(at[0].numbers.months_allowed, 1);
  assert.equal(at[0].numbers.fx_used, false);
  const above = Checks.run(terms({ contract_months: 12, fees: [{ kind: "service", amount: 180001, currency: "JPY", clause: "c4" }] }), [feeRule], FX);
  assert.equal(above[0].verdict, VERDICTS.over);
  assert.equal(above[0].numbers.excess, 1);
});

test("fee in months of wage: a 60-month contract is still capped at 3 months", () => {
  const [f] = Checks.run(terms({ contract_months: 60, fees: [{ kind: "service", amount: 540000, currency: "JPY", clause: "c4" }] }), [feeRule], FX);
  assert.equal(f.numbers.months_allowed, 3);
  assert.equal(f.verdict, VERDICTS.within);
});

test("fee in months of wage: two fees of the kind are added; other kinds are ignored", () => {
  const [f, ...rest] = Checks.run(terms({ fees: [
    { kind: "service", amount: 300000, currency: "JPY", clause: "c4" },
    { kind: "service", amount: 300000, currency: "JPY", clause: "c5" },
    { kind: "deposit", amount: 999999, currency: "JPY", clause: "c6" },
  ] }), [feeRule], FX);
  assert.equal(rest.length, 0);
  assert.equal(f.numbers.charged, 600000);
  assert.equal(f.verdict, VERDICTS.over);
});

test("fee check is unclear, never guessed, when wage, length or a rate is missing", () => {
  const fee = [{ kind: "service", amount: 1000, currency: "USD", clause: "c4" }];
  assert.deepEqual(Checks.run(terms({ wage: null, fees: fee }), [feeRule], FX)[0].missing, ["monthly_wage"]);
  assert.deepEqual(Checks.run(terms({ contract_months: undefined, fees: fee }), [feeRule], FX)[0].missing, ["contract_months"]);
  const noRate = Checks.run(terms({ fees: [{ kind: "service", amount: 1000, currency: "EUR", clause: "c4" }] }), [feeRule], FX)[0];
  assert.equal(noRate.verdict, VERDICTS.unclear);
  assert.deepEqual(noRate.missing, ["exchange_rate_EUR_JPY"]);
});

test("no fee of the kind means no finding at all", () => {
  assert.deepEqual(Checks.run(terms(), [feeRule], FX), []);
});

test("fixed-amount ceiling, with program and contract-length conditions", () => {
  const fee = [{ kind: "service", amount: 4550, currency: "USD", clause: "c4" }];
  const [f] = Checks.run(terms({ fees: fee }), [amountRule], FX);
  assert.equal(f.verdict, VERDICTS.over);
  assert.equal(f.numbers.excess, 950); // 4,550 - 3,600
  assert.equal(Checks.run(terms({ fees: [{ kind: "service", amount: 3600, currency: "USD", clause: "c4" }] }), [amountRule], FX)[0].verdict, VERDICTS.within);
  assert.deepEqual(Checks.run(terms({ program: "ssw", fees: fee }), [amountRule], FX), []); // other program
  assert.deepEqual(Checks.run(terms({ contract_months: 12, fees: fee }), [amountRule], FX), []); // shorter than the rule covers
});

test("a practice a rule does not allow: found, and not found (which is never called safe)", () => {
  const found = Checks.run(terms({ practices: [{ kind: "passport_held", clause: "c9" }] }), [passportRule], FX);
  assert.equal(found[0].verdict, VERDICTS.prohibited);
  assert.equal(found[0].clause, "c9");
  const none = Checks.run(terms(), [passportRule], FX);
  assert.equal(none[0].verdict, VERDICTS.absent);
  assert.equal(none[0].clause, null);
});

test("floors and ceilings on stated values, both sides of each boundary", () => {
  const ot = (v) => Checks.run(terms({ overtime_premium_percent: { value: v, clause: "c7" } }), [overtimeRule], FX)[0].verdict;
  assert.equal(ot(24), VERDICTS.under);
  assert.equal(ot(25), VERDICTS.within);
  const h = (v) => Checks.run(terms({ weekly_hours: { value: v, clause: "c6" } }), [hoursRule], FX)[0].verdict;
  assert.equal(h(40), VERDICTS.within);
  assert.equal(h(41), VERDICTS.over);
  assert.equal(Checks.run(terms(), [hoursRule], FX)[0].verdict, VERDICTS.unclear);
});

test("the agency's spoken answer is compared with the written contract", () => {
  const t = terms({ fees: [
    { kind: "service", amount: 4550, currency: "USD", clause: "c4" },
    { kind: "training", amount: 17000000, currency: "VND", clause: "c5" }, // = 650 USD
    { kind: "deposit", amount: 3000, currency: "USD", clause: "c6" },
  ], practices: [{ kind: "passport_held", clause: "c9" }] });
  const out = Checks.compareAgency(t, { fees_total: { amount: 3600, currency: "USD" }, deposit: null, passport_held: false }, FX);
  const by = Object.fromEntries(out.map((o) => [o.subject, o]));
  assert.equal(by.fees_total.verdict, "differs");
  assert.equal(by.fees_total.contract.amount, 5200); // 4,550 + 650; the deposit is not a fee
  assert.equal(by.deposit.verdict, "not_said");
  assert.equal(by.passport_held.verdict, "differs");
  const same = Checks.compareAgency(t, { fees_total: { amount: 5200, currency: "USD" }, deposit: { amount: 3000, currency: "USD" }, passport_held: true }, FX);
  assert.ok(same.every((o) => o.verdict === "matches"));
});

test("tally counts findings by verdict", () => {
  assert.deepEqual(Checks.tally([{ verdict: "over" }, { verdict: "over" }, { verdict: "absent" }]), { over: 2, absent: 1 });
});

test("redaction removes people and document numbers but keeps every money amount", () => {
  const names = [{ value: "Nguyễn Văn An", tag: "WORKER" }, { value: "Công ty Bến Mới", tag: "AGENCY" }];
  const text = "Bên B: Nguyễn Văn An, sinh ngày 12/03/2001, hộ chiếu số C1234567, CCCD: 012345678901, điện thoại 090 123 4567, an@example.com. "
    + "Công ty Bến Mới thu phí dịch vụ 4.550 USD và 150000000 đồng tiền ký quỹ; lương 180,000 yên/tháng.";
  const { text: out, removed } = Redactor.redact(text, names);
  for (const secret of ["Nguyễn Văn An", "12/03/2001", "C1234567", "012345678901", "090 123 4567", "an@example.com", "Bến Mới"]) {
    assert.ok(!out.includes(secret), `still contains ${secret}`);
  }
  for (const amount of ["4.550 USD", "150000000 đồng", "180,000 yên"]) {
    assert.ok(out.includes(amount), `lost the amount ${amount}`);
  }
  assert.ok(out.includes("[WORKER]") && out.includes("[AGENCY]") && out.includes("sinh ngày [BIRTH-DATE]"));
  assert.deepEqual(removed.find((r) => r.tag === "WORKER"), { tag: "WORKER", count: 1 });
});

test("an outgoing request is refused when it still names a person or a document", () => {
  const names = [{ value: "Nguyễn Văn An", tag: "WORKER" }];
  assert.equal(Redactor.leak("Fee rules for a 36-month technical intern contract, Vietnam to Japan", names), null);
  assert.match(Redactor.leak("Is the contract of nguyễn văn an legal?", names), /worker's name/);
  assert.match(Redactor.leak("Passport C1234567 fee rules", names), /document number/);
  assert.match(Redactor.leak("call 090 123 4567", names), /phone number/);
  // Twice in a row: the global regexes keep no state between calls.
  assert.match(Redactor.leak("Passport C1234567", []), /document number/);
  assert.match(Redactor.leak("Passport C1234567", []), /document number/);
});

test("desk definitions are validated before a site is built", () => {
  const good = {
    id: "ok-rule", topic: "service_fee", programs: ["any"], quote: "A quote of the source's words.", quote_lang: "en",
    plain: { en: "What it says." }, source: { title: "Law", locator: "Art. 1", url: "https://example.org/law", status: "verified-primary" },
    check: { kind: "prohibited", term: "passport_held" },
  };
  assert.deepEqual(validateRule(good), []);
  assert.ok(validateRule({ ...good, source: { ...good.source, url: "http://example.org" } }).some((p) => /https/.test(p)));
  assert.ok(validateRule({ ...good, quote: "" }).some((p) => /quote/.test(p)));
  assert.ok(validateRule({ ...good, check: { kind: "max_amount", term: "service" } }).some((p) => /check\.amount/.test(p)));
  const desk = { network: "d_rules", brand: "D", tagline: "t", disclaimer: "d", scope: "s", as_of: "2026-12-05", rules: [good, good] };
  assert.ok(validateDesk(desk).errors.some((p) => /used twice/.test(p)));
  assert.deepEqual(validateDesk({ ...desk, rules: [good] }).errors, []);
});
