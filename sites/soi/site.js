// Starts the agent runtime for the Soi page and hands it to the page object.
//
// The runtime in ./runtime is the agentify-website skill's copy, unchanged. This file only
// (1) answers the site's default router inside the page (the keyless scripted demo),
// (2) boots the runtime, and (3) lets the page draw consent and confirmation itself.
// The contract page works without any of it: the sheet, the samples and the limits are
// plain page content.
import { App } from "./js/app.js";
import { CONFIG } from "./js/config.js";
import { installScriptedRouter, installReaderFallback } from "./js/scripted-router.js";

export class AssistantMount {
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      installScriptedRouter(CONFIG.scriptedRouter, window);
      // The site's free reader is a real model behind a small proxy. When it cannot answer,
      // the scripted demo stands in, and the page says which one ran.
      if (CONFIG.readerRouter !== CONFIG.scriptedRouter) {
        installReaderFallback(CONFIG.readerRouter, (kind, reason) => App.page.noteRoute(kind, reason), window);
      }
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      App.page.attach(booted.engine, booted.trace);
      // When a partner's bridge needs its own window, ask on the light table, not in the
      // developer console. Same module URL as the runtime's own import, so one instance.
      const { setActionWindowPrompt } = await import("./runtime/action-transport.js");
      setActionWindowPrompt((info) => App.page.askWindow(info));
      status.textContent = !booted.engine.publisherFundedLLM
        ? "Agents ready on your model."
        : CONFIG.readerRouter !== CONFIG.scriptedRouter
          ? "Agents ready on the site's free reader (a real model, daily allowance). Add your own key below to use your model instead."
          : "Agents ready on the scripted demo router (no AI). Add your own key below to use a real model.";
      return booted.engine;
    } catch (error) {
      status.textContent = "The agents could not start. You can still read the contract and the limits on this page.";
      App.page?.setStatus(`The agents could not start: ${error.message}`);
      console.error("Agent runtime startup failed", error);
      return null;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
