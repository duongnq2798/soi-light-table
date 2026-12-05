// The agency page's own action. Its assistant gets it as a website_* tool; other sites get
// the same read through bridge/bridge-actions.js.
import { Offers, OFFERS } from "./js/offers.js";
import { Positions } from "./js/positions.js";

export class AgencyActions {
  static registerActions(actions) {
    actions.register(AgencyActions.programTerms());
    actions.register(AgencyActions.respondToProposal());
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

// The agency's answer to a proposal comes from its code (js/positions.js), not from a model.
AgencyActions.respondToProposal = (overrides = {}) => ({
  name: "respond_to_proposal",
  description: "Give this agency's position on each change in a proposal line that starts with PROPOSAL. Pass the whole line unchanged. Returns a line that starts with POSITIONS; repeat that line exactly. Changes nothing and agrees nothing.",
  effect: "read",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["proposal"],
    properties: { proposal: { type: "string", minLength: 8, maxLength: 900, description: "The proposal line, unchanged." } },
  },
  execute: (args) => Positions.respond(args.proposal),
  ...overrides,
});

export const registerActions = AgencyActions.registerActions;
