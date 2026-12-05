// Boots the assistant on the desk page. The page works without it: the rules are plain HTML.
class AssistantMount {
  static GREETING = "Ask which published rules apply. I quote each rule with its source. I do not judge contracts.";

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      const needsKey = !booted.engine.mockLLM && !booted.engine.publisherFundedLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? "The assistant needs your AI provider key. Add it in AI model settings below. The rules above need no key."
        : "Assistant connected to this page.";
      if (!needsKey) {
        const first = document.querySelector("#ns-msgs .ns-msg.bot");
        if (first) first.textContent = AssistantMount.GREETING;
      }
    } catch (error) {
      status.textContent = "The assistant could not load. The rules above are complete without it.";
      console.error("Assistant startup failed", error);
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}
