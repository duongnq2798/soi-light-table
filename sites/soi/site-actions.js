// Registers what the agents may do on the Soi page. agent-manifest.json lists these
// names under actions.agentTools, and the runtime offers them as website_* tools.
// Every action wraps an operation of the page's own case (js/case.js): the page's
// buttons use the same operations, so there is one set of rules.
import { App } from "./js/app.js";
import { PROGRAMS, CURRENCIES, FEE_KINDS, PRACTICES, DESK_KEYS } from "./js/case.js";

const clauseRef = { type: "string", minLength: 2, maxLength: 8, description: "The id of the clause that states it, such as c6." };
const stated = (what) => ({
  type: "object",
  additionalProperties: false,
  required: ["value", "clause"],
  properties: {
    value: { type: "number", minimum: 0, maximum: 1000, description: what },
    clause: clauseRef,
  },
});

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getCase());
    actions.register(SiteActions.recordTerms());
    actions.register(SiteActions.applyDeskRules());
    actions.register(SiteActions.recordAgencyAnswer());
    actions.register(SiteActions.recordAgencyPositions());
    actions.register(SiteActions.eraseCase());
  }

  static getCase() {
    return {
      name: "get_case",
      description: "Read the contract on the page (clause ids and text, with names and document numbers already replaced by [TAGS]), the terms recorded so far, which rules desks were asked and what the comparison found. Changes nothing. Call it before answering about the contract, and again in each turn that needs it: the visitor can change the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.case.getCase(),
    };
  }

  static recordTerms() {
    return {
      name: "record_terms",
      description: "Record what the contract states, read from website_get_case in this same turn: program, length, wage, each amount the worker pays, hours, overtime and listed practices. The page shows them beside the contract and refuses any number that is not written in the clause you cite, so copy numbers exactly and leave out what the contract does not state. Never estimate. Returns what was recorded, or ok false with the reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["program", "fees", "practices"],
        properties: {
          program: { type: "string", enum: PROGRAMS, description: "titp: technical intern training. ssw: specified skilled worker. other: anything else or not stated." },
          contract_months: {
            type: "object", additionalProperties: false, required: ["value", "clause"],
            properties: { value: { type: "integer", minimum: 1, maximum: 120, description: "Contract length in months. A length written in years counts: for \"3 năm\" or \"3 years\" give 36." }, clause: clauseRef },
          },
          monthly_wage: {
            type: "object", additionalProperties: false, required: ["amount", "currency", "clause"],
            properties: {
              amount: { type: "number", minimum: 0, description: "Basic monthly wage as written." },
              currency: { type: "string", enum: CURRENCIES },
              clause: clauseRef,
            },
          },
          fees: {
            type: "array", maxItems: 12,
            description: "Each amount the worker pays to the agency or a broker. Use [] when the contract states none.",
            items: {
              type: "object", additionalProperties: false, required: ["kind", "amount", "currency", "clause"],
              properties: {
                kind: { type: "string", enum: FEE_KINDS, description: "service: service charge. brokerage: broker or introducer fee. training: pre-departure training. deposit: refundable deposit. other: any other payment." },
                amount: { type: "number", minimum: 0, description: "The amount as written, without separators." },
                currency: { type: "string", enum: CURRENCIES },
                clause: clauseRef,
              },
            },
          },
          practices: {
            type: "array", maxItems: 12,
            description: "Practices the contract contains. Use [] when it contains none of them.",
            items: {
              type: "object", additionalProperties: false, required: ["kind", "clause"],
              properties: {
                kind: { type: "string", enum: PRACTICES, description: "passport_held: someone else keeps the passport or residence card. penalty_for_quitting: a fixed sum to pay for leaving early. forced_savings: wages withheld as compulsory savings. movement_restricted: limits on going out or private life. other_security: property or papers held as security. wage_offset: a debt or advance taken out of wages." },
                clause: clauseRef,
              },
            },
          },
          weekly_hours: stated("Regular working hours per week."),
          overtime_premium_percent: stated("Extra pay for overtime in percent over the normal wage: for \"125% of the normal wage\" give 25."),
        },
      },
      execute: (args) => App.page.case.recordTerms(args, App.page.readerKind()),
    };
  }

  static applyDeskRules() {
    return {
      name: "apply_desk_rules",
      description: "Call it right after a rules desk answered in this turn, with the rule ids from its RULES line. The page fetches that desk's own published rules, keeps only ids the desk really publishes, compares them with the recorded terms in code and marks the contract. Returns each finding with its numbers, and the ids it rejected. Report only what it returns. If the desk did not answer, do not call it.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["desk", "rule_ids"],
        properties: {
          desk: { type: "string", enum: DESK_KEYS, description: "sending: the Vietnam rules desk. receiving: the Japan rules desk." },
          rule_ids: { type: "array", minItems: 1, maxItems: 16, items: { type: "string", minLength: 3, maxLength: 64 }, description: "Rule ids exactly as the desk wrote them." },
        },
      },
      execute: (args) => App.page.case.applyDeskRules(args),
    };
  }

  static recordAgencyAnswer() {
    return {
      name: "record_agency_answer",
      description: "Call it right after the agency's assistant answered in this turn. Record only what it said about the worker's total fees, any deposit and who keeps the passport; the page compares that with the written contract in code. Leave out anything it did not say. Returns where its answer matches the contract and where it differs.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["quote"],
        properties: {
          fees_total_amount: { type: "number", minimum: 0, description: "The total the agency's assistant said the worker pays, deposit excluded." },
          fees_total_currency: { type: "string", enum: CURRENCIES },
          deposit_amount: { type: "number", minimum: 0, description: "The deposit it said it asks for; 0 when it said there is none." },
          deposit_currency: { type: "string", enum: CURRENCIES },
          keeps_passport: { type: "boolean", description: "true when it said someone other than the worker keeps the passport; false when it said the worker keeps it." },
          quote: { type: "string", minLength: 1, maxLength: 280, description: "Its answer in its own words, shortened." },
        },
      },
      execute: (args) => App.page.case.recordAgencyAnswer(args),
    };
  }

  static recordAgencyPositions() {
    return {
      name: "record_agency_positions",
      description: "Call it right after the agency answered a proposal in this turn, with its line that starts with POSITIONS, copied exactly. The page's arbiter, which is code, settles each item against the visitor's private limits and the published rules. Returns what was agreed and what stays open. Report only that. You cannot agree anything yourself.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["positions"],
        properties: { positions: { type: "string", minLength: 9, maxLength: 900, description: "The agency's POSITIONS line, unchanged." } },
      },
      execute: (args) => App.page.case.recordPositions(args),
    };
  }

  static eraseCase() {
    return {
      name: "erase_case",
      description: "Erase the contract, everything read from it and every finding from this browser tab. It cannot be undone, and the browser asks the visitor to confirm. Call it only when the visitor asks to erase or clear everything.",
      effect: "irreversible",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.case.erase(),
    };
  }
}

export const registerActions = SiteActions.registerActions;
