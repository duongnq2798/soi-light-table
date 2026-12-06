// Serves Soi's default router from inside the page, so the keyless demo sends nothing to
// any model provider. Requests to the manifest's llm_router.base_url are answered here in
// the OpenAI streaming format the runtime expects; every other request goes to the network
// untouched. The answers come from js/scripted-policy.js, which is rules, not a model.
import { respond, SCRIPTED_MODEL } from "./scripted-policy.js";

const encoder = new TextEncoder();

function chunk(delta, finish = null) {
  const payload = {
    id: "scripted",
    object: "chat.completion.chunk",
    model: SCRIPTED_MODEL,
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

/** Build the streamed reply for one decision of the policy. */
export function streamFor(decision, { delayMs = 12, wordsPerChunk = 5 } = {}) {
  const wait = () => new Promise((resolve) => setTimeout(resolve, delayMs));
  return new ReadableStream({
    async start(controller) {
      if (decision.tool) {
        controller.enqueue(chunk({
          role: "assistant",
          tool_calls: [{
            index: 0,
            id: `call_${Math.random().toString(36).slice(2, 10)}`,
            type: "function",
            function: { name: decision.tool.name, arguments: JSON.stringify(decision.tool.args) },
          }],
        }));
        controller.enqueue(chunk({}, "tool_calls"));
      } else {
        // Stream a few words at a time: the text arrives as it would from a model, without
        // making anyone wait for a script to "type".
        const words = String(decision.content || "").split(/(?<=\s)/);
        for (let i = 0; i < words.length; i += wordsPerChunk) {
          controller.enqueue(chunk({ content: words.slice(i, i + wordsPerChunk).join("") }));
          if (delayMs) await wait();
        }
        controller.enqueue(chunk({}, "stop"));
      }
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
}

/**
 * Watch the site's free reader and stand in for it when it cannot answer.
 *
 * Requests to `readerUrl` go to the network as they are. If the reader refuses (its daily
 * allowance is used up, it is not set up, or it is unreachable), the scripted policy
 * answers instead, so the two samples still run, and `onRoute` is told which one
 * answered so the page can say so.
 *
 * :param readerUrl: The reader's address from the manifest.
 * :param onRoute: Called with ("model") or ("scripted", reason).
 * :param scope: The object whose fetch is wrapped (window).
 */
export function installReaderFallback(readerUrl, onRoute, scope = globalThis) {
  const target = `${readerUrl.replace(/\/$/, "")}/chat/completions`;
  const network = scope.fetch.bind(scope);
  scope.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (url !== target) return network(input, init);
    let reason;
    try {
      const response = await network(input, init);
      if (response.ok) { onRoute("model"); return response; }
      reason = (await response.text()).slice(0, 200) || `HTTP ${response.status}`;
    } catch (error) {
      if (init.signal?.aborted) throw error;
      reason = "it could not be reached";
    }
    onRoute("scripted", reason);
    let body;
    try { body = JSON.parse(String(init.body)); } catch { body = { messages: [] }; }
    return new Response(streamFor(respond(body)), { headers: { "Content-Type": "text/event-stream", "X-Nsdeploy-LLM-Route": "mock" } });
  };
}

/**
 * Answer requests to `baseUrl` in this page.
 *
 * :param baseUrl: The router address from the manifest, such as https://site/scripted-reader/v1.
 * :param scope: The object whose fetch is wrapped (window).
 */
export function installScriptedRouter(baseUrl, scope = globalThis) {
  const base = baseUrl.replace(/\/$/, "");
  const network = scope.fetch.bind(scope);
  scope.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input?.url || String(input);
    if (!url.startsWith(base + "/")) return network(input, init);
    const path = url.slice(base.length);
    if (path.startsWith("/models")) {
      return new Response(JSON.stringify({ object: "list", data: [{ id: SCRIPTED_MODEL, object: "model" }] }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    if (path.startsWith("/chat/completions")) {
      let body;
      try {
        body = JSON.parse(typeof init.body === "string" ? init.body : await new Response(init.body).text());
      } catch {
        return new Response("The scripted demo router could not read the request.", { status: 400, headers: { "Content-Type": "text/plain" } });
      }
      return new Response(streamFor(respond(body)), {
        headers: { "Content-Type": "text/event-stream", "X-Nsdeploy-LLM-Route": "mock" },
      });
    }
    return new Response("Not found on the scripted demo router.", { status: 404, headers: { "Content-Type": "text/plain" } });
  };
}
