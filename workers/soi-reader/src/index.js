// Soi's site-funded reader: a small proxy so a visitor can read their own contract with a
// real model and no key (spec section 4, "Default inference").
//
// It accepts the OpenAI-style request the browser runtime sends, adds the site's own
// provider key from a Worker secret, and streams the provider's reply back unchanged.
// A visitor's key never comes here: with their own key the page talks to their provider
// directly. Anyone can find this URL in agent-manifest.json, so the limits live here:
//   - only Soi's own pages may call it from a browser (Origin check),
//   - one fixed, inexpensive model, whatever the request names,
//   - a ceiling on request size and on the reply's length,
//   - a daily allowance per visitor address and for everyone together.
// Nothing is logged or stored except two daily counters.
const PROVIDER = "https://api.anthropic.com/v1/chat/completions";
const MODEL = "claude-haiku-5-5";
const MAX_BODY = 90_000; // characters
const MAX_TOKENS = 1500;

function cors(origin) {
  return { "Access-Control-Allow-Origin": origin, "Vary": "Origin", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" };
}
const plain = (text, status, origin) => new Response(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...cors(origin) } });

async function allowance(env, ip) {
  const day = new Date().toISOString().slice(0, 10);
  const keys = { all: `${day}:all`, ip: `${day}:ip:${ip}` };
  const [all, mine] = await Promise.all([env.COUNTERS.get(keys.all), env.COUNTERS.get(keys.ip)]);
  const used = { all: Number(all || 0), ip: Number(mine || 0) };
  if (used.all >= Number(env.DAILY_TOTAL)) return "Today's free allowance on this site is used up. The two samples still run as a scripted demo, or add your own key in the AI model settings.";
  if (used.ip >= Number(env.DAILY_PER_VISITOR)) return "You have used today's free allowance on this site. The two samples still run as a scripted demo, or add your own key in the AI model settings.";
  const ttl = { expirationTtl: 172800 };
  await Promise.all([env.COUNTERS.put(keys.all, String(used.all + 1), ttl), env.COUNTERS.put(keys.ip, String(used.ip + 1), ttl)]);
  return null;
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const origin = request.headers.get("Origin") || "";
    const reply = allowed.includes(origin) ? origin : allowed[0] || "null";
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(reply) });
    if (url.pathname !== "/v1/chat/completions") return plain("Not found.", 404, reply);
    if (request.method !== "POST") return plain("Use POST.", 405, reply);
    if (!allowed.includes(origin)) return plain("This reader only serves the Soi site.", 403, reply);
    if (!env.ANTHROPIC_API_KEY) return plain("The site's reader is not set up yet. The two samples still run as a scripted demo, or add your own key in the AI model settings.", 503, reply);

    const text = await request.text();
    if (text.length > MAX_BODY) return plain("This contract is too long for the site's free reader. Paste the part about money, documents and working hours, or add your own key.", 413, reply);
    let body;
    try { body = JSON.parse(text); } catch { return plain("The request was not valid JSON.", 400, reply); }
    if (!Array.isArray(body.messages) || !body.messages.length) return plain("The request has no messages.", 400, reply);

    const over = await allowance(env, request.headers.get("CF-Connecting-IP") || "unknown");
    if (over) return plain(over, 429, reply);

    // Only what the runtime sends is forwarded; the model and the reply length are fixed here.
    const forward = { model: MODEL, messages: body.messages, stream: true, max_tokens: MAX_TOKENS };
    if (Array.isArray(body.tools) && body.tools.length) { forward.tools = body.tools; forward.tool_choice = "auto"; }
    let upstream;
    try {
      upstream = await fetch(PROVIDER, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.ANTHROPIC_API_KEY}` }, body: JSON.stringify(forward) });
    } catch {
      return plain("The site's reader could not reach its model provider. Try again, or add your own key.", 502, reply);
    }
    if (!upstream.ok) {
      // Never pass the provider's error body through: it can describe the site's account.
      return plain(`The site's reader got an error from its model provider (HTTP ${upstream.status}). Try again, or add your own key.`, 502, reply);
    }
    return new Response(upstream.body, { status: 200, headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Soi-Reader-Model": MODEL, "Access-Control-Expose-Headers": "X-Soi-Reader-Model", ...cors(reply) } });
  },
};
