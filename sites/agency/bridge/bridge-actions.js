// The read this agency shares with every other agent site: its public, advertised terms.
import { AgencyActions } from "../site-actions.js";

class BridgeActions {
  static registerActions(actions) {
    actions.register(AgencyActions.programTerms({ availability: "bridge", callerOrigins: ["*"] }));
    actions.register(AgencyActions.respondToProposal({ availability: "bridge", callerOrigins: ["*"] }));
  }
}

export const registerActions = BridgeActions.registerActions;
