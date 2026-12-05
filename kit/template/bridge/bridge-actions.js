// The read this desk shares with every other agent site, through its action bridge.
// It returns only what the public page and rules.json already show, so callerOrigins is "*".
import { DeskActions } from "../site-actions.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(DeskActions.findRulesAction({
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
    }));
  }
}

export const registerActions = BridgeActions.registerActions;
