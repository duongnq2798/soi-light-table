// The agency page's own action. Its assistant gets it as a website_* tool; other sites get
// the same read through bridge/bridge-actions.js.
import { Offers, OFFERS } from "./js/offers.js";

export class AgencyActions {
  static registerActions(actions) {
    actions.register(AgencyActions.programTerms());
  }

  static programTerms(overrides = {}) {
    return {
      name: "get_program_terms",
      description: "Read what this agency advertises for a program: length, the total a worker pays, deposit and passport lines, and the starting wage. Changes nothing. Call it before answering about costs.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["program"],
        properties: {
          program: { type: "string", enum: Object.keys(OFFERS), description: "titp: technical intern training in Japan." },
        },
      },
      execute: (args) => Offers.get(args.program),
      ...overrides,
    };
  }
}

export const registerActions = AgencyActions.registerActions;
