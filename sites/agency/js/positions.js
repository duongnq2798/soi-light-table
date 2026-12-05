// How this fictional agency answers a proposal to change its contract. Code, not its
// sales assistant, decides: for each proposed change it accepts, refuses, or names the
// lowest amount it would take. A real agency would keep these limits on its own server;
// this demo site is static, so they are readable here.
export const LIMITS = {
  // The lowest service charge the agency would take, whatever the contract first said.
  floors: { service: { amount: 500000, currency: "JPY" } },
  accepts: ["brokerage", "deposit", "other_security", "penalty_for_quitting", "weekly_hours", "overtime_premium_percent"],
  // It says these are the receiving company's decision, not its own.
  refuses: ["passport_held", "forced_savings", "movement_restricted", "wage_offset"],
};

export class Positions {
  /**
   * Answer one proposal line.
   *
   * :param line: "PROPOSAL commit=...; service<=540000 JPY; remove brokerage; weekly_hours<=40".
   * :return: {ok, positions, sealed_against} or {ok: false, reason}.
   */
  static respond(line) {
    const text = String(line || "");
    if (!/^\s*PROPOSAL\b/.test(text)) return { ok: false, reason: "A proposal starts with the word PROPOSAL.", field: "proposal" };
    const parts = text.replace(/^\s*PROPOSAL\s*/, "").split(";").map((part) => part.trim()).filter(Boolean);
    const commitment = (parts.find((part) => part.startsWith("commit=")) || "").slice(7);
    const out = [];
    for (const part of parts) {
      if (part.startsWith("commit=")) continue;
      const remove = part.match(/^remove ([a-z_]+)$/);
      const bound = part.match(/^([a-z_]+)(<=|>=)(\d+(?:\.\d+)?)(?: ([A-Z]{3}))?$/);
      if (remove) {
        out.push(`${remove[1]}=${LIMITS.accepts.includes(remove[1]) ? "accept" : "refuse"}`);
      } else if (bound && bound[4]) {
        const floor = LIMITS.floors[bound[1]];
        out.push(floor && floor.currency === bound[4] ? `${bound[1]}=counter:${floor.amount}:${floor.currency}` : `${bound[1]}=refuse`);
      } else if (bound) {
        out.push(`${bound[1]}=${LIMITS.accepts.includes(bound[1]) ? "accept" : "refuse"}`);
      }
    }
    if (!out.length) return { ok: false, reason: "The proposal names no change this agency can read.", field: "proposal" };
    return {
      ok: true,
      positions: `POSITIONS ${out.join("; ")}`,
      sealed_against: commitment,
      note: "Each position is this agency's own. Nothing is agreed until both sides sign an amended contract.",
    };
  }
}
