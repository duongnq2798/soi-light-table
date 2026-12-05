// What this fictional agency advertises. The page, its assistant and the action bridge
// all read this one object. Bến Mới Manpower does not exist: it is the counterparty in
// Soi's sample contract, and what it advertises here differs from that contract on purpose.
export const OFFERS = {
  titp: {
    program: "titp",
    name: "Technical intern training in Japan",
    name_vi: "Thực tập sinh kỹ năng tại Nhật Bản",
    months: 36,
    advertised_total: { amount: 3600, currency: "USD" },
    deposit_line: "We ask for no deposit.",
    passport_line: "You keep your own passport.",
    monthly_wage_from: { amount: 180000, currency: "JPY" },
  },
};

export class Offers {
  /**
   * Read one program's advertised terms.
   *
   * :param program: The program key.
   * :return: The advertised terms, or {ok: false, reason}.
   */
  static get(program) {
    const offer = OFFERS[program];
    if (!offer) return { ok: false, reason: `We advertise no program "${program}". Programs: ${Object.keys(OFFERS).join(", ")}.`, field: "program" };
    return { ok: true, ...offer, note: "Advertised figures from the agency's public page. They are the agency's own claims." };
  }
}
