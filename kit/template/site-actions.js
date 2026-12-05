// The desk page's own actions. The page's assistant gets them as website_* tools.
// Other sites get the same reads through bridge/bridge-actions.js.
import { RulesStore } from "./js/rules-store.js";
import { TOPICS, PROGRAMS, DESK } from "./js/desk-config.js";

export class DeskActions {
  static registerActions(actions) {
    actions.register(DeskActions.findRulesAction());
  }

  /**
   * The one read this desk offers. `overrides` lets the bridge share the same definition.
   */
  static findRulesAction(overrides = {}) {
    return {
      name: "find_rules",
      description: `Read the rules this desk publishes (${DESK.scope}), each with the source's own words and a link. Changes nothing. Call it once before answering, with the topic and program named in the request; use topic "all" when unsure. It never judges a specific contract.`,
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["topic"],
        properties: {
          topic: {
            type: "string",
            enum: ["all", ...TOPICS],
            description: "The subject asked about. \"all\" returns every rule.",
          },
          program: {
            type: "string",
            maxLength: 40,
            description: `The work program named in the request, as a short key${PROGRAMS.length ? ` (this desk has special rules for: ${PROGRAMS.join(", ")})` : ""}, or "any". An unknown program gets the general rules.`,
          },
        },
      },
      execute: DeskActions.findRules,
      ...overrides,
    };
  }

  static async findRules(args) {
    return RulesStore.find(await RulesStore.load(), args);
  }
}

export const registerActions = DeskActions.registerActions;
