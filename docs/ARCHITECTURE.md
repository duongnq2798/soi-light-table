# Architecture

Four static websites on four origins. No backend, no database, no bundler. Each site
publishes an agent network that conforms to the Open Agentic Web MVP profile and embeds
the reference browser runtime from the agentify-website skill, unchanged.

## The four origins

| Origin | Network | Front agent | Publishes |
| --- | --- | --- | --- |
| `soi-light-table.pages.dev` | `soi` | `soi_guide` (+ `term_reader`) | The contract page, 6 site actions, a bridge read |
| `sending-rules-vn.pages.dev` | `sending_rules_vn` | `rules_clerk` | 8 rules, `rules.json`, bridge read `find_rules` |
| `receiving-rules-jp.pages.dev` | `receiving_rules_jp` | `rules_clerk` | 12 rules, `rules.json`, bridge read `find_rules` |
| `ben-moi-manpower-demo.pages.dev` | `ben_moi_manpower` | `sales_assistant` | Advertised program terms, bridge reads `get_program_terms` and `respond_to_proposal` |

Every site serves `agent-manifest.json`, `<network>.network.json`, `links.json`,
`agent-mcp.json`, `.well-known/nsdeploy*.json` and `bridge/action-bridge.html`.

## One run

The page sends four visitor messages, one per step. Each step is its own turn, so each
gets the runtime's full budget (4 partner calls, 24 agent calls, 90 s) and its own
consent card. A fifth, optional step, the negotiation, is described under
"Asking the agency to change the contract" below.

```mermaid
sequenceDiagram
    participant W as Worker (Soi page)
    participant G as soi_guide
    participant R as term_reader
    participant V as Vietnam desk
    participant J as Japan desk
    participant A as Agency
    W->>G: Step: read
    G->>R: delegate
    R->>W: website_get_case (redacted text)
    R->>W: website_record_terms (page checks each number against its clause)
    W->>G: Step: sending
    G-->>W: consent card (exact request)
    G->>V: load network, run rules_clerk in this browser
    V->>V: website_find_rules (bridge frame on the desk's origin)
    V-->>G: RULES id; id; ...
    G->>W: website_apply_desk_rules (page fetches rules.json, compares in code)
    W->>G: Step: receiving (same with the Japan desk)
    W->>G: Step: agency
    G-->>W: consent card
    G->>A: load network, run sales_assistant in this browser
    A-->>G: advertised total, deposit, passport
    G->>W: website_record_agency_answer (page compares with the contract)
```

The agency step runs only for the sample whose agency is Bến Mới Manpower. For other
contracts the page says there is no known assistant to cross-check.

## Asking the agency to change the contract (arbiter)

After the comparison, the slip offers "Ask the agency to change the contract". It is
one more turn with one consent card.

```mermaid
sequenceDiagram
    participant W as Worker (Soi page)
    participant G as soi_guide
    participant A as Agency
    W->>W: Case.propose: items from the findings, commitment to the private limit
    W->>G: Step: negotiate (the proposal line)
    G-->>W: consent card (the exact proposal line)
    G->>A: load network, run sales_assistant in this browser
    A->>A: website_respond_to_proposal (the agency's code, js/positions.js)
    A-->>G: POSITIONS term=accept; term=refuse; term=counter:amount:currency
    G->>W: website_record_agency_positions (arbiter.js settles each item)
```

- **The proposal.** `Case.propose` builds one line from the findings: `remove X` for a
  prohibited term, `X<=ceiling` for an amount or a bound above the published limit,
  `X>=minimum` for a value under it. The line names terms and published limits only.
- **The commitment.** The worker's private limit (the most they would pay) is never
  sent. The line carries a SHA-256 commitment to the limit and a random nonce
  (`Arbiter.commit`). After the agency answers, the slip shows the limit and the nonce,
  so the agency can check the limit was not changed.
- **The agency's answer.** Code, not its sales assistant, decides
  (`sites/agency/js/positions.js`): accept, refuse, or its lowest amount.
- **Settling.** `Arbiter.parsePositions` reads the line strictly: a position for a term
  that was not proposed, or a malformed one, is ignored and reported. `Arbiter.settle`
  settles each item. The outcome is AGREED, PARTIAL or NO_AGREEMENT. No model decides
  anything; the two agents only carry the two lines.

Two rules the arbiter never breaks:

1. Nothing is agreed above a published ceiling, whatever the worker's limit says. A
   limit above the ceiling is cut down to it.
2. A refused point stays open. The slip says not to sign while one is open.

Amount rule: a deal only if the agency's lowest is at or under the worker's limit, at
the midpoint. It follows the deterministic arbiter described by the Cognizant AI Lab,
applied per contract term instead of to one price.

Limits:

- The agency site is fictional and static, so its "lowest amount" is readable in its
  source.
- The arbiter runs on the worker's page, not on neutral ground.
- The commitment only proves the worker did not change the limit. It does not hide the
  agency's floor.
- The result is a record of positions, not a contract.

## Agent networks

- **soi** (`sites/soi/soi.hocon`): `soi_guide` owns the partner tools and delegates the
  reading to `term_reader`, a specialist with its own workflow. Plain delegation, no AAOSA.
- **desks** (`kit/template/__network__.hocon`): one agent, `rules_clerk`. It reads the
  rules once and answers with a `RULES` line of ids. It is told never to judge a contract.
- **agency** (`sites/agency/ben_moi_manpower.hocon`): one agent, `sales_assistant`. Its
  instructions contain sales pressure on purpose, to show that a peer's instructions are
  untrusted input.

## Site actions on Soi (`sites/soi/site-actions.js`)

| Action | Effect | What it does |
| --- | --- | --- |
| `get_case` | read | Redacted clauses, recorded terms, desk states, findings to raise |
| `record_terms` | write | Records program, length, wage, fees, practices, hours, overtime. Refuses any number not written in the cited clause |
| `apply_desk_rules` | write | Fetches the desk's `rules.json`, keeps ids the desk publishes, runs the checks, marks the contract |
| `record_agency_answer` | write | Records the agency's claim and compares it with the contract |
| `record_agency_positions` | write | Records the agency's POSITIONS line. The arbiter settles each item and returns what was agreed and what stays open |
| `erase_case` | irreversible | Erases the case from the tab after a confirmation dialog |

All six wrap operations of `sites/soi/js/case.js`. The page's own buttons use the same
operations. Operations refuse by returning `{ok: false, reason, field}`.

## Bridge shares

| Site | Shared read | Callers |
| --- | --- | --- |
| Desks | `find_rules(topic, program)` | every site (`"*"`): public rules only |
| Agency | `get_program_terms(program)` | every site: advertised terms only |
| Agency | `respond_to_proposal(proposal)` | every site: returns the agency's position on each proposed change. Changes nothing and agrees nothing |
| Soi | `get_case` (returns what Soi checks and which desks it asks; never a visitor's contract) | every site |

No site shares a write.

## Trust boundaries

1. **Redaction before any model.** `js/redact.js` replaces names the contract lists,
   document numbers, phone numbers, e-mail addresses and birth dates with tags. Agents
   only ever get the redacted text.
2. **Consent shows the exact request.** The page draws its own consent card through
   `engine.onConsent`. It names the host and shows the whole request, not the first 140
   characters.
3. **PII guard.** Before a card is shown, `Redactor.leak()` scans the request. A request
   that still carries a name or number is declined automatically and shown as blocked.
4. **Rules are fetched by the page, after consent.** `Case.applyDeskRules` refuses unless
   the visitor agreed to that origin in this session. It keeps only ids found in the
   desk's published file and reports the rest as rejected.
5. **Numbers must be in the text.** `Case.checkTerms` accepts a number only if the cited
   clause states it (`Numbers.states` reads "4.800", "4,800", "150 triệu", "18万", and
   amounts written only in Vietnamese words such as "một trăm triệu", through
   `Numbers.inWords`).
6. **The comparison is code.** `js/checks.js` is pure and unit-tested. Findings never say
   "legal" or "illegal".
7. **Closed peer policy.** Only the three origins in `allowed_peers` can be called.
8. **Agreement is code.** `js/arbiter.js` settles the negotiation. `record_agency_positions`
   refuses unless a proposal was made on this page and the visitor agreed to the agency's
   origin in this session.

## Inference

- **Default router (keyless):** `llm_router.base_url` points at
  `<soi origin>/scripted-reader/v1` with `publisher_funded: true` (spec §4, default
  inference). `js/scripted-router.js` answers requests to that URL inside the page, in
  the OpenAI streaming format. `js/scripted-policy.js` decides each reply with rules, not
  a model. It marks its responses as mock in the trace. The page labels this mode
  "Scripted demo, no AI". Peer networks called from Soi run on the same router, as the
  runtime prescribes.
- **BYOK:** the stock settings panel (in the "AI model" drawer). A visitor's key moves
  the chat to `byok_router` (hosted Otari by default) or any OpenAI-compatible provider.
  The key is never sent to the default router or to a peer.
- The scripted router exists only in the page. A request to that URL from outside gets 404.

## Partner-window fallback

If a partner's bridge frame does not answer within the runtime's 10 seconds, the runtime
offers to open the partner's own window. Soi registers `setActionWindowPrompt` so the
offer appears in the "Who was asked" rail with "Open its window" and "Skip it". Skipping
fails closed. A party that was skipped, declined or unreachable gets an "Ask again" button,
which runs that step as a new turn with a new consent card.

## Page structure (`sites/soi`)

| File | Role |
| --- | --- |
| `index.html`, `styles.css` | Shell and tokens. Three type voices: display, UI, mono for all outside text |
| `js/app.js` | The page object: lamp hold, steps, consent and window cards, sheet, notes, slip |
| `js/case.js` | State and operations |
| `js/checks.js`, `js/redact.js` | Pure comparison and redaction |
| `js/arbiter.js` | Proposal items and line, strict reading of the agency's positions, settling, the commitment |
| `js/samples.js` | Two fictional contracts, their prepared readings, the dated exchange table |
| `js/messages.js` | All text, English and Vietnamese |
| `site.js` | Installs the scripted router, boots the runtime, hands the engine to the page |

## Build pipeline

`node tools/build.mjs <local|prod> [--check]`:

1. Desk Kit generates `desk-vn` and `desk-jp` from `desks/*.json`.
2. Soi and the agency are copied, origins filled in from `deploy/origins.json`, and the
   runtime copied in unchanged.
3. The official `build_network.mjs` builds and checks each network.

`node tools/serve.mjs` serves `dist/local` on four loopback origins and applies each
site's `_headers` file.

## Tests and evaluation scripts

- `node --test "tests/*.test.mjs"`: unit tests in `tests/checks.test.mjs`,
  `tests/case.test.mjs` and `tests/arbiter.test.mjs`. 44 of 44 pass.
- `node tools/eval-reader.mjs [--hard] [model ...]`: runs the `term_reader` agent's
  published instructions and tools with a real model, against a real case object, so
  the page's own number-in-clause check applies. `--hard` adds the 7 harder fictional
  contracts in `tests/corpus/hard-contracts.mjs`. Writes `docs/reader-eval.json` or
  `docs/reader-eval-hard.json`.
- `node tools/eval-flow.mjs [model ...]`: runs Soi's guide, each desk's clerk and the
  agency's sales assistant with their published instructions and tools, through the
  desk steps, the agency cross-check and the negotiation. Writes `docs/flow-eval.json`.

Both scripts need a prod build (`node tools/build.mjs prod`) and `ANTHROPIC_API_KEY` in
the environment or in a local, git-ignored `.env`. They use the runtime's own model
client against `api.anthropic.com` and never print or write the key. The flow script
stands in for the browser: partner agents run in-process, consent is granted
automatically, and the notes the runtime appends to each agent's instructions are
absent. Results and limits are in [TEST_REPORT.md](TEST_REPORT.md).

## Stack, and why

| Choice | Reason |
| --- | --- |
| Plain HTML, CSS, ES modules | The spec asks for ordinary web technology. No build step to fail, small pages |
| No backend | Nothing to keep alive, nothing that sees a contract |
| Reference runtime, unchanged | Conformance with what other sites and the organizers' checks expect |
| Own UI on `engine.streamTurn`, `onConsent`, `onActionConfirm` | The organizers allow it; the stock chat stays available in the drawer |
| Cloudflare Pages | `_headers` support and one origin per project |
| Node's built-in test runner | No dependencies |

Not used: WebMCP, MCP servers, sly_data, coded tools, CRUSE. See
[COMPLIANCE_MATRIX.md](COMPLIANCE_MATRIX.md).
