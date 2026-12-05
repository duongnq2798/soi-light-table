// Checks a desk definition before a site is generated from it. Pure: no I/O.
// The same checks run in the Soi page before it trusts a rule a desk returned.

export const CHECK_KINDS = {
  // fee of kind `term` must not exceed `per_12_months` months of wage per 12 contract
  // months, and never more than `cap_months` months of wage in total.
  max_months_wage: ["term", "per_12_months", "cap_months"],
  // amount of kind `term` must not exceed `amount` in `currency` (optionally only for
  // contracts of at least `min_contract_months`).
  max_amount: ["term", "amount", "currency"],
  // the practice `term` must not appear in the contract at all.
  prohibited: ["term"],
  // the numeric term must be at least `value` (for example an overtime premium in percent).
  min_value: ["term", "value", "unit"],
  // the numeric term must be at most `value` (for example weekly hours).
  max_value: ["term", "value", "unit"],
  // nothing to compute: a right the reader should know about.
  info: [],
};

// How the quote was checked. "full-text-on-database": the full official text was read on a
// legal database that reproduces it, not on the issuing body's own site.
export const STATUS = ["verified-primary", "verified-official-translation", "full-text-on-database", "secondary"];

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validate one rule.
 *
 * :param rule: The rule object.
 * :return: A list of problems, empty when the rule is well formed.
 */
export function validateRule(rule) {
  const problems = [];
  const need = (cond, text) => { if (!cond) problems.push(`${rule?.id || "(rule without id)"}: ${text}`); };
  need(rule && typeof rule === "object", "is not an object");
  if (!rule || typeof rule !== "object") return problems;
  need(/^[a-z][a-z0-9-]{2,60}$/.test(rule.id || ""), "id must be lowercase letters, digits and dashes");
  need(/^[a-z][a-z_]{1,40}$/.test(rule.topic || ""), "topic must be a lowercase word such as service_fee");
  need(typeof rule.quote === "string" && rule.quote.trim().length >= 12, "quote (the source's own words) is missing");
  need(typeof rule.quote_lang === "string", "quote_lang is missing");
  need(rule.plain && typeof rule.plain.en === "string" && rule.plain.en.length >= 8, "plain.en is missing");
  need(rule.source && typeof rule.source.title === "string", "source.title is missing");
  need(rule.source && typeof rule.source.locator === "string", "source.locator (article or section) is missing");
  need(rule.source && isHttpsUrl(rule.source.url), "source.url must be an https link");
  need(rule.source && STATUS.includes(rule.source.status), `source.status must be one of ${STATUS.join(", ")}`);
  need(Array.isArray(rule.programs) && rule.programs.length > 0, "programs must list at least one program, or [\"any\"]");
  const kind = rule.check?.kind;
  need(Object.hasOwn(CHECK_KINDS, kind || ""), `check.kind must be one of ${Object.keys(CHECK_KINDS).join(", ")}`);
  for (const field of CHECK_KINDS[kind] || []) {
    need(rule.check[field] !== undefined && rule.check[field] !== "", `check.${field} is missing for kind ${kind}`);
  }
  for (const field of ["per_12_months", "cap_months", "amount", "value"]) {
    if (rule.check && rule.check[field] !== undefined) {
      need(typeof rule.check[field] === "number" && Number.isFinite(rule.check[field]) && rule.check[field] >= 0, `check.${field} must be a number`);
    }
  }
  return problems;
}

/**
 * Validate a whole desk definition.
 *
 * :param desk: The parsed desk JSON.
 * :return: {errors, warnings}.
 */
export function validateDesk(desk) {
  const errors = [];
  const warnings = [];
  const need = (cond, text) => { if (!cond) errors.push(text); };
  need(/^[a-z][a-z0-9_]{2,60}$/.test(desk.network || ""), "network must be a name such as sending_rules_vn");
  for (const field of ["brand", "tagline", "disclaimer", "scope", "as_of"]) {
    need(typeof desk[field] === "string" && desk[field].trim(), `${field} is missing`);
  }
  need(/^\d{4}-\d{2}-\d{2}$/.test(desk.as_of || ""), "as_of must be a date such as 2026-12-05");
  need(Array.isArray(desk.rules) && desk.rules.length > 0, "rules must list at least one rule");
  const seen = new Set();
  for (const rule of desk.rules || []) {
    errors.push(...validateRule(rule));
    if (seen.has(rule.id)) errors.push(`${rule.id}: id is used twice`);
    seen.add(rule.id);
    if (rule.source?.status === "secondary") warnings.push(`${rule.id}: quoted from a secondary source; the page will say so`);
  }
  if (/official/i.test(desk.brand || "") && !/unofficial/i.test(desk.brand || "")) {
    warnings.push("brand contains \"official\": make sure the desk really is the authority it quotes");
  }
  return { errors, warnings };
}
