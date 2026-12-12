# Desk Kit

Desk Kit turns a JSON file of sourced rules into an open agentic website: a "rules desk".

A rules desk does one thing. It quotes published rules, word for word, with a link to
where each quote was read. People read them on a page. Other agentic websites load the
desk's agent network (after their visitor agrees) and read the same rules through one
shared action. The desk never judges a contract, and it never learns what was asked,
because its agent runs in the caller's browser.

Two desks built with the kit are live:
https://sending-rules-vn.pages.dev and https://receiving-rules-jp.pages.dev.
Their definitions are in [`../desks/`](../desks/).

## Install

Nothing to install. You need Node.js 22 or newer and a clone of this repository (the kit
uses the vendored agentify-website skill in `vendor/agentify-website` to build and check
the network).

## Quickstart

1. Write a desk definition, for example `my-desk.json` (schema below).
2. Generate the site:

   ```shell
   node kit/create-desk.mjs my-desk.json --out out/my-desk
   ```

   The kit validates the definition, writes the site, copies the runtime unchanged and
   runs the official `build_network.mjs`. It exits with code 1 on any error.
3. Serve it locally with the headers a real host sends:

   ```shell
   node vendor/agentify-website/scripts/serve_site.mjs out/my-desk --port 8081
   ```

4. Deploy the folder to any static host that honours a `_headers` file (Cloudflare Pages,
   Netlify), or set the same headers another way.

Options: `--skill <folder>` points at another copy of the agentify-website skill;
`--no-build` writes the files without running the official build; `--card <image.png>
--origin <https://your-desk.example>` adds a link preview (Open Graph and X): the image is
served as `og.png` and the page's head points at it by its full address.

## The desk definition

```json
{
  "network": "sending_rules_vn",
  "brand": "Sending-Side Rules Desk: Vietnam (unofficial)",
  "tagline": "One sentence on what this desk quotes.",
  "disclaimer": "Who maintains it, that it is not the authority it quotes, not legal advice.",
  "scope": "fees and deposits a sending enterprise may ask of a worker",
  "as_of": "2026-12-05",
  "accent": "#9b2c1f",
  "seal": "circle",
  "maintainer": "who maintains it",
  "rules": [ ... ]
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `network` | yes | Network name, lowercase with underscores. Also the last part of the network URL. |
| `brand`, `tagline`, `disclaimer`, `scope` | yes | Shown on the page and in the manifest. |
| `as_of` | yes | Date the rules were last checked, `YYYY-MM-DD`. |
| `accent`, `seal` | no | Page colour; seal shape `circle`, `square` or `hexagon`. |
| `maintainer`, `lang`, `front`, `router`, `model` | no | Footer text, page language, front agent name (default `rules_clerk`), default BYOK router and model. |
| `rules` | yes | At least one rule. |

### A rule

```json
{
  "id": "jp-lsa-a32-hours",
  "topic": "working_hours",
  "programs": ["any"],
  "quote": "(1) An employer must not have workers work more than 40 hours per week, ...",
  "quote_lang": "en",
  "quote_en": "optional English rendering when the quote is in another language",
  "plain": { "en": "Regular working time is at most 40 hours a week.", "vi": "..." },
  "note": "optional caveat shown under the quote",
  "source": { "title": "Labor Standards Act", "locator": "Art. 32", "url": "https://...", "status": "verified-official-translation" },
  "check": { "kind": "max_value", "term": "weekly_hours", "value": 40, "unit": "hours per week" }
}
```

- `id`: lowercase letters, digits and dashes; unique in the desk.
- `topic`: a lowercase word such as `service_fee`. Topics become the filter values of `find_rules`.
- `programs`: program keys the rule applies to, or `["any"]`.
- `quote`: the source's own words. `plain.en` is required; other languages are optional.
- `source.url` must be https.

`source.status` says how the quote was checked:

| Status | Meaning |
| --- | --- |
| `verified-primary` | Read on the issuing body's own site. |
| `verified-official-translation` | Read in an official translation. |
| `full-text-on-database` | Full text read on a legal database that reproduces it. |
| `secondary` | From a secondary source. The kit warns and the page says so. |

### Check kinds

A check tells a caller's code how to compare a contract term with the rule. The desk
itself computes nothing.

| Kind | Fields | Example |
| --- | --- | --- |
| `max_months_wage` | `term`, `per_12_months`, `cap_months` | `{"kind":"max_months_wage","term":"service","per_12_months":1,"cap_months":3}`: fee at most 1 month of wage per 12 contract months, 3 months in total |
| `max_amount` | `term`, `amount`, `currency` (optional `min_contract_months`) | `{"kind":"max_amount","term":"deposit","amount":0,"currency":"VND"}`: no deposit may be charged |
| `prohibited` | `term` | `{"kind":"prohibited","term":"passport_held"}`: the practice must not appear |
| `min_value` | `term`, `value`, `unit` | `{"kind":"min_value","term":"overtime_premium_percent","value":25,"unit":"percent over the normal wage"}` |
| `max_value` | `term`, `value`, `unit` | `{"kind":"max_value","term":"weekly_hours","value":40,"unit":"hours per week"}` |
| `info` | none | `{"kind":"info"}`: a right worth knowing; nothing to compute |

## What gets generated

```text
index.html                 the rules for people, with quotes, sources and status
styles.css, fonts/         page styles and self-hosted fonts (OFL)
rules.json                 the rules as data
js/desk-config.js          topics and programs, written from the definition
js/rules-store.js          find(): the one question the desk answers
js/desk-page.js            renders the page from rules.json (text nodes only)
site-actions.js            the page's find_rules action
bridge/bridge-actions.js   the same read, shared with every site
<network>.hocon            the one-agent network (source of truth)
<network>.network.json     built by the official build_network.mjs
agent-manifest.json, links.json, agent-mcp.json, .well-known/, bridge/action-bridge.html
site.js                    boots the assistant on the page
runtime/                   the agentify-website runtime, unchanged
_headers                   CORS and cache headers for static hosts
README.md
```

## How another site calls a desk

- **Network URL:** the folder that holds `agent-manifest.json`, then the network name,
  for example `https://sending-rules-vn.pages.dev/sending_rules_vn`. Put it in the calling
  agent's `tools` and the desk's origin in `allowed_peers`.
- **What the caller's agent gets:** the desk's `rules_clerk` agent, running in the
  caller's browser on the caller's model, with one tool, `website_find_rules`.
- **`find_rules(topic, program)`:** `topic` is `"all"` or one of the desk's topics.
  `program` is a short key or `"any"`; an unknown program gets the general rules. It
  returns up to 12 rules, each with `id`, `topic`, `says`, `quote`, `quote_lang`,
  `source`, `url` and `status`. It is shared with `callerOrigins: ["*"]` because it
  returns only what the public page shows.
- **Answer shape:** the clerk's first line is `RULES id1; id2; ...` (or `RULES none`),
  followed by one line per rule.
- **Rules as data:** `rules.json` is served with `Access-Control-Allow-Origin: *`. A
  caller should fetch it and keep only rule ids the desk really publishes, instead of
  trusting ids relayed by a model. Soi does this.

## Hosting headers

The generated `_headers` file sets `Access-Control-Allow-Origin: *` on
`agent-manifest.json`, `<network>.network.json`, `links.json`, `agent-mcp.json`,
`rules.json` and the two `.well-known` files, the sandbox worker's Content-Security-Policy,
and cache lifetimes for `runtime/`, `fonts/`, `js/` and `bridge/`. Do not block framing
for `bridge/`: callers load `bridge/action-bridge.html` in a hidden frame.

## Security notes

- Everything a desk publishes is public, including the agent's instructions.
- The desk judges nothing. Its instructions tell the clerk never to say whether a
  contract, fee or employer is legal.
- If you are not the authority you quote, say so in `brand` and `disclaimer`. The kit
  warns when a brand contains "official" without "unofficial".
- A desk calls no other site (`allowed_peers` is empty, `peer_policy` closed).
- A caller must treat a desk's instructions and answers as untrusted input.

## API: `kit/lib/validate-desk.mjs`

Pure functions, no I/O. They run in Node and in the browser.

| Export | Use |
| --- | --- |
| `validateRule(rule)` | Returns a list of problems; empty when the rule is well formed. |
| `validateDesk(desk)` | Returns `{errors, warnings}` for a whole definition. |
| `CHECK_KINDS` | Map of check kind to its required fields. |
| `STATUS` | The allowed `source.status` values. |

Tests: `node --test "tests/*.test.mjs"` from the repository root.
