// What Soi shares with other agent sites: the list of things it checks, and where its
// rules come from. Public facts only, so every site may read them. Soi never shares a
// visitor's contract, terms or findings: the bridge frame cannot even see them.
import { CONFIG } from "../js/config.js";
import { FEE_KINDS, PRACTICES } from "../js/case.js";

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      name: "get_case",
      description: "Read what Soi checks in a work-abroad contract and which rules desks it asks. A caller gets no visitor's contract: Soi shares none. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({
        contract: null,
        note: "Soi shares no visitor's contract with other sites. To check a contract, the worker opens Soi's own page.",
        page: new URL("../", import.meta.url).href,
        checks: { amounts_the_worker_pays: FEE_KINDS, practices: PRACTICES, also: ["weekly working hours", "overtime premium", "contract length", "monthly wage"] },
        rules_desks: Object.fromEntries(Object.entries(CONFIG.desks).filter(([key]) => key !== "agency").map(([key, site]) => [key, { label: site.label, network: site.url, page: site.page }])),
      }),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
