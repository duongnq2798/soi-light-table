// The arbiter: code, not a model, decides what was agreed.
//
// After the comparison, the worker can ask the agency to change the contract. Each side
// states its position once:
//   - The worker's page sends a proposal built from the findings: remove this, cap that.
//     The worker's private limit (the most they would pay) is NOT sent. Only a SHA-256
//     commitment to it is, so the worker cannot change the limit after seeing the
//     agency's answer, and the agency can check that later.
//   - The agency's own code answers each item: accept, refuse, or the lowest amount it
//     would take.
// Then this file settles each item with fixed rules. A model carries the two lines between
// the sites and has no say in the result.
//
// Two rules a mandate cannot override:
//   1. Nothing is ever agreed above a published ceiling or against a published rule.
//   2. No agreement is better than a bad one: an item that does not settle stays open.
//
// The amount rule follows the deterministic arbiter described by the Cognizant AI Lab
// (sealed buyer ceiling B, seller floor S, deal only if S <= B, price at the midpoint),
// applied per contract term instead of to one price.

export const STANCES = ["accept", "counter", "refuse"];

export class Arbiter {
  /**
   * Turn findings into proposal items.
   *
   * :param groups: [{term, verdict, clause, numbers}] for the points to raise.
   * :return: [{term, kind: "amount"|"remove"|"at_most"|"at_least", ask, currency, clause}].
   */
  static items(groups) {
    const items = [];
    for (const group of groups) {
      const n = group.numbers || {};
      if (group.verdict === "prohibited" || (group.verdict === "over" && n.limit === 0)) {
        items.push({ term: group.term, kind: "remove", clause: group.clause });
      } else if (group.verdict === "over" && n.charged !== undefined) {
        items.push({ term: group.term, kind: "amount", ask: n.limit, currency: n.currency, was: n.charged, clause: group.clause });
      } else if (group.verdict === "over") {
        items.push({ term: group.term, kind: "at_most", ask: n.limit, clause: group.clause });
      } else if (group.verdict === "under") {
        items.push({ term: group.term, kind: "at_least", ask: n.limit, clause: group.clause });
      }
    }
    return items;
  }

  /** The one line that goes to the agency. It names terms and published limits only. */
  static proposalLine(items, commitment) {
    const parts = items.map((item) => {
      if (item.kind === "remove") return `remove ${item.term}`;
      if (item.kind === "amount") return `${item.term}<=${item.ask} ${item.currency}`;
      return `${item.term}${item.kind === "at_most" ? "<=" : ">="}${item.ask}`;
    });
    return `PROPOSAL commit=${commitment}; ${parts.join("; ")}`;
  }

  /**
   * Read the agency's answer: "POSITIONS service=counter:500000:JPY; brokerage=accept; ...".
   * Strict: anything that is not a known stance for a proposed term is ignored and reported.
   *
   * :return: {positions: {term: {stance, amount?, currency?}}, ignored: [string]}.
   */
  static parsePositions(line, items) {
    const body = String(line).replace(/^[\s\S]*?POSITIONS\s*/, "");
    const terms = new Set(items.map((item) => item.term));
    const positions = {};
    const ignored = [];
    for (const raw of body.split(";").map((part) => part.trim()).filter(Boolean)) {
      const match = raw.match(/^([a-z_]+)=(accept|counter|refuse)(?::(\d+(?:\.\d+)?):([A-Z]{3}))?$/);
      if (!match || !terms.has(match[1]) || (match[2] === "counter" && !match[3])) { ignored.push(raw.slice(0, 60)); continue; }
      positions[match[1]] = { stance: match[2], ...(match[3] ? { amount: Number(match[3]), currency: match[4] } : {}) };
    }
    return { positions, ignored };
  }

  /**
   * Settle every item.
   *
   * :param items: The proposal items.
   * :param mandate: {limits: {term: number}} the worker's private limits for amount items,
   *     in the item's currency. A limit above the published ceiling is cut down to it.
   * :param positions: The agency's positions by term.
   * :return: {outcome: "AGREED"|"PARTIAL"|"NO_AGREEMENT", items: [{..., result, agreed?, why}]}.
   */
  static settle(items, mandate, positions) {
    const settled = items.map((item) => {
      const position = positions[item.term];
      if (!position) return { ...item, result: "open", why: "no_answer" };
      if (item.kind !== "amount") {
        return position.stance === "accept" ? { ...item, result: "agreed" } : { ...item, result: "open", why: position.stance === "refuse" ? "refused" : "not_a_number_item" };
      }
      if (position.stance === "refuse") return { ...item, result: "open", why: "refused" };
      // Rule 1: the worker's limit can never sit above the published ceiling.
      const limit = Math.min(mandate.limits?.[item.term] ?? item.ask, item.ask);
      const floor = position.stance === "accept" ? Math.min(limit, item.ask) : position.amount;
      if (position.stance === "counter" && position.currency !== item.currency) return { ...item, result: "open", why: "other_currency" };
      if (floor > limit) return { ...item, result: "open", why: "above_limit", floor };
      return { ...item, result: "agreed", agreed: Math.round((floor + limit) / 2), floor };
    });
    const agreed = settled.filter((item) => item.result === "agreed").length;
    const outcome = agreed === settled.length && agreed > 0 ? "AGREED" : agreed === 0 ? "NO_AGREEMENT" : "PARTIAL";
    return { outcome, items: settled };
  }

  // --- the commitment to the worker's private limits ----------------------------------

  /** Hex digits written as letters a-p, so a commitment never looks like a phone or document number. */
  static letters(hex) {
    return hex.replace(/[0-9a-f]/g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
  }

  static canonical(limits, nonce) {
    return JSON.stringify({ limits: Object.fromEntries(Object.entries(limits).sort(([a], [b]) => a.localeCompare(b))), nonce });
  }

  /**
   * Commit to the private limits.
   *
   * :return: A promise of {commitment, nonce}. Publishing {limits, nonce} later lets anyone
   *     recompute the commitment.
   */
  static async commit(limits, nonce = Arbiter.nonce()) {
    const bytes = new TextEncoder().encode(Arbiter.canonical(limits, nonce));
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const hex = [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
    return { commitment: Arbiter.letters(hex), nonce };
  }

  static async verify(limits, nonce, commitment) {
    return (await Arbiter.commit(limits, nonce)).commitment === commitment;
  }

  static nonce() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Arbiter.letters([...bytes].map((b) => b.toString(16).padStart(2, "0")).join(""));
  }
}
