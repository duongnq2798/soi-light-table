# Compliance matrix

Results are those observed on 2026-12-05. "PASS" means we saw it work. Anything we did
not see is marked NOT TESTED or NOT IMPLEMENTED. The organizers' own validator had not
been released; it must be run when it is.

Evidence keys:

- **B** = official `build_network.mjs --check` passed for all four networks (one optional
  warning each: no CRUSE block).
- **P** = official `check_partner.mjs` returned OK for all four live network URLs (one
  warning each: Cloudflare redirects `/bridge/action-bridge.html` to
  `/bridge/action-bridge`, which the runtime follows).
- **C** = live response headers read with curl.
- **U** = unit tests, 44 of 44 pass (`node --test "tests/*.test.mjs"`).
- **E** = end-to-end run in real Chrome on the live HTTPS sites, keyless scripted demo:
  7 + 12 rules applied, 9 clause findings and 3 agency differences, 12 points on the slip.
- **L** = local end-to-end run on four loopback origins, keyless scripted demo, including
  the negotiation: 9 points proposed, 7 agreed, 2 open. Not re-run on the live sites.
- **M** = evaluation scripts (`tools/eval-reader.mjs --hard`, `tools/eval-flow.mjs`) with
  the published instructions and tools and the runtime's own model client against
  `api.anthropic.com`. `claude-haiku-5-5` and `claude-sonnet-5-5`: 62/62 facts each on 9
  fictional contracts; 9/9 and 5/5 flow checks each. Not in the browser: partner agents
  run in-process and consent is granted automatically. See [TEST_REPORT.md](TEST_REPORT.md).

## Devpost submission requirements

| Requirement | Where | How tested | Result | Evidence |
| --- | --- | --- | --- | --- |
| Public open agentic website URL | https://soi-light-table.pages.dev | Opened in Chrome | PASS | E |
| Public conforming `.json` describing an agent network | `/soi.network.json`, `/agent-manifest.json` (source `sites/soi/soi.hocon`) | Official build and partner checker | PASS | B, P, C |
| A runtime that runs the network in the browser | `/runtime/` (agentify-website skill, unchanged) | Live run | PASS | E |
| Interface for users or agents | `sites/soi/index.html`, `js/app.js`; network callable at `/soi` | Live run; partner checker | PASS | E, P |
| Optional interface to configure LLMs and keys | Stock settings panel in the "AI model" drawer | Panel opens; not used with a real key. The model path was exercised through the evaluation scripts, not through this panel | PARTLY TESTED | manual, M |
| Network interacts with the website | 6 site actions, `sites/soi/site-actions.js` | Live run for the first four steps; local run for `record_agency_positions`; unit tests of the operations | PASS | E, L, U |
| Interacts with other agentic websites | 3 peer networks on 3 origins | Live run | PASS | E |
| Can be called by other agentic websites | Manifest, bridge, CORS | Partner checker with no `--origin` | PASS | P |
| Built with standard web technology | HTML, CSS, ES modules, static hosting | Inspection | PASS | repo |
| Text description | `docs/SUBMISSION.md` | n/a | READY | file |
| Video under 2 minutes, entrant explains, public on YouTube | `docs/DEMO_SCRIPT.md` | n/a | NOT DONE (entrant records it) | n/a |
| Screenshots | `tools/screenshots.mjs`, `docs/media/devpost/` | One live run with the site's reader | PARTLY DONE (4 of 10; the in-run six need a real-model run) | E |
| Site available until judging ends | Cloudflare Pages | n/a | Deployed; must stay up to 18 Jan 2027 17:00 PT | E |

## Spec section 6: interoperability checks

| Check | Where | How tested | Result | Evidence |
| --- | --- | --- | --- | --- |
| Publish a two-agent network and manifest from an HTTPS host | `soi`: `soi_guide` + `term_reader` | Official build; live fetch | PASS | B, C |
| Run it in a browser with the site's default router and model | In-page default router (`publisher_funded`), `js/scripted-router.js` | Live run | PASS, with a scripted stand-in, not a language model | E |
| If BYOK is offered, demonstrate the user-selected path | Stock settings panel, `byok_router` | Not run with a real key in the browser. The model path was exercised through the evaluation scripts with the runtime's own model client against `api.anthropic.com` | NOT TESTED in the browser; model path PASS in scripts | M |
| Call an internal agent | `soi_guide` delegates to `term_reader` | Live run | PASS | E |
| Call a grounded capability through MCP or a local site action | `website_get_case`, `website_record_terms`, `website_apply_desk_rules`, `website_record_agency_answer` | Live run | PASS (site actions; no MCP) | E |
| Site action `record_agency_positions` (effect: write) | `sites/soi/site-actions.js`; settles in `sites/soi/js/arbiter.js` | Local run; unit tests of the arbiter; called by both real models in the flow evaluation | PASS locally; NOT TESTED on the live sites | L, U, M |
| Bridge read `respond_to_proposal` on the agency (effect: read, every caller) | `sites/agency/site-actions.js`, `sites/agency/js/positions.js`, `bridge/bridge-actions.js` | Local run on four origins; unit test of the agency's answer; in the flow evaluation the code is called in-process, not through the bridge | PASS locally; NOT TESTED on the live sites | L, U, M |
| After approval, load an exact named network from a second origin and run it locally | Three peers | Live run; card before contact | PASS | E, P |
| With a user key, show the second site never receives it and cannot change the router | Reference runtime behaviour | Not run with a key in the browser. The evaluation scripts run partner agents in-process, so they do not show this | NOT TESTED here | n/a |
| Private context absent at the peer unless allowed | No sly_data is passed at all; redaction happens before any model | Unit test of what an agent can read | NOT IMPLEMENTED as sly_data; redaction PASS | U |
| Stop an invalid network with a visible error | Reference runtime validation | Not exercised separately | NOT TESTED here | n/a |
| Stop a composition cycle | Reference runtime | Not exercised | NOT TESTED here | n/a |
| Stop an over-budget request | Reference runtime; Soi uses one step per turn to stay inside budgets | Not exercised | NOT TESTED here | n/a |
| Stop a denied origin with a visible error | Decline on the card; closed peer policy | Unit tests of decline and of refusal without consent; decline state seen in the rail | PASS for decline; a peer outside `allowed_peers` NOT TESTED | U |

## Key requirements from sections 2 to 5

| Requirement | Where | How tested | Result | Evidence |
| --- | --- | --- | --- | --- |
| §2 Data-only network in the Neuro SAN model, no includes or substitutions | `*.network.json` built by the official script | Official build | PASS | B |
| §2.1 Name, description, front agent, schemas | Manifests and HOCON files | Official build | PASS | B |
| §2.1 External capability unavailable: fail closed and report | `Case.applyDeskRules`, rail states | Unit tests; seen locally when a desk's file was blocked | PASS | U |
| §3.1 Validate action arguments | Runtime; schemas in `site-actions.js` | Seen: an invalid argument was refused during development | PASS | manual |
| §3.1 Show destination and arguments before an irreversible operation | `Page.review`, erase dialog | Code and unit test of the check; the dialog was not clicked through in a browser | PARTLY TESTED | U |
| §3.1 Show the visitor a write before it runs | Reference runtime runs `write` actions without a dialog | n/a | KNOWN GAP (runtime) | SECURITY.md |
| §3.2 Consent names the origin and purpose before each contact | `Page.askConsent`, consent card | Live run | PASS | E |
| §3.2 Exact network name resolution through the manifest | Runtime | Partner checker | PASS | P |
| §3.3 Public files with CORS | `_headers` | curl on live files | PASS | C |
| §3.3 `links.json` published | Each site | Partner checker | PASS | P |
| §3.3 HTTPS in production | Cloudflare Pages | curl | PASS | C |
| §4 Missing key stops the model call with a clear error | Runtime; Soi always has a default router | Not exercised | NOT TESTED | n/a |
| §4 Key only to the selected router | Runtime | Not run with a key in the browser. In the evaluation scripts the only model host is `api.anthropic.com` | NOT TESTED in the browser | M |
| §4 Restrictive CSP, few third-party scripts | `sites/soi/_headers`; no third-party script | Header seen on the live page; run completed under it | PASS | C, E |
| §5 Peer definitions treated as untrusted | Page keeps only published rule ids; agency answer shown as a claim; the agency's POSITIONS line is parsed strictly and settled by code | Unit tests; with real models, 0 rule ids rejected and 0 requests that contained a private detail | PASS | U, M |
| §5 Fail closed, never shown as successful | Rail and slip states | Unit tests; seen locally | PASS | U |
| §5 User-owned writes: runtime owns confirmation | `erase_case` is `irreversible` | Code | PARTLY TESTED | U |
| §5 Observable execution | "Who was asked" rail: hosts, exact request, result; full trace in the drawer | Live run | PASS | E |

## Not used

| Feature | Status |
| --- | --- |
| MCP tools | NOT IMPLEMENTED: no MCP server is called |
| WebMCP | NOT IMPLEMENTED |
| sly_data | NOT IMPLEMENTED: nothing private is passed to agents |
| Coded-tool bundles | NOT IMPLEMENTED |
| CRUSE generative UI | Off (the build warns; optional) |
| A2A Agent Card | NOT IMPLEMENTED |

## Not run

- The organizers' validator (not released yet).
- A run in the browser with a real model and a real key. The model path was run through
  the evaluation scripts only.
- The negotiation step on the live deployment.
- Lighthouse and axe.
- Browsers other than Chrome.
