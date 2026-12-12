# Test report

Date: 2026-12-05. Machine: Windows 10, Node.js 24.12. Browser: Chrome (the developer's
own) and the desktop app's built-in browser pane.

## Summary

| Check | Result |
| --- | --- |
| Unit tests | 45 of 45 pass |
| Official `build_network.mjs --check`, four networks, local and prod builds | Pass. One optional warning each: no CRUSE block |
| Official `check_partner.mjs` on the four live network URLs | OK for all four. One warning each: the host redirects `/bridge/action-bridge.html` to `/bridge/action-bridge`; the runtime follows it |
| Live CORS headers (curl) | `Access-Control-Allow-Origin: *` on manifests, network files and `rules.json` |
| End-to-end, live HTTPS, real Chrome, keyless | Pass: all four parties answered |
| Negotiation (arbiter), local, four origins, keyless | Pass: 9 points proposed, 7 agreed, 2 open. Not re-run on the live deployment |
| Reading with a real model, 9 fictional contracts (script) | `claude-haiku-5-5` 62/62 facts; `claude-sonnet-5-5` 62/62 facts |
| Flow with a real model (script, browser stood in for) | `claude-haiku-5-5` 9/9 and 5/5 checks; `claude-sonnet-5-5` 9/9 and 5/5 checks |
| In-browser run on the live site with a visitor's own key (BYOK) | Pass, 12 December: OpenRouter, `nvidia/nemotron-3.5-super-vl:free`; same 12 points and the same negotiation outcome as the site's reader. Otari connected, but its first request was refused for a zero balance |
| Lighthouse, axe | Not run |

## Unit tests

Command: `node --test "tests/*.test.mjs"`.

`tests/checks.test.mjs` (15 tests) covers:

- currency conversion through the base currency;
- the fee ceiling in months of wage: 36, 12 and 60 months, both sides of the limit, two
  fees added, missing wage, length or rate reported as unclear;
- a fixed-amount ceiling with program and contract-length conditions;
- prohibited practices, found and not found;
- floors and ceilings on hours and overtime at each boundary;
- the agency's answer compared with the contract;
- redaction keeps every money amount and removes names, document numbers, phones,
  e-mails and birth dates; a leaking request is refused;
- desk definition validation.

`tests/case.test.mjs` (22 tests) covers:

- reading numbers as contracts write them ("4.800", "150 triệu", "18万");
- both sample readings accepted; an invented number, a wrong clause and an unstated
  overtime rate refused with nothing recorded;
- what an agent can read contains no name or document number;
- a desk's rules are not fetched before consent; a decline keeps them unfetched;
- after consent: published rules applied, an unpublished id rejected, the fee finding's
  numbers (771,456 yen charged, 540,000 ceiling, 231,456 over);
- the receiving desk marks penalty, passport, savings, hours and overtime;
- the clean sample raises nothing;
- an unreachable desk is reported as unavailable with no findings;
- the agency's answer is recorded only after consent;
- erase clears the case and the consents; asking again keeps a standing consent only;
- splitting pasted text into clauses;
- the scripted demo policy: the clerk answers only with ids from the result, the reader
  refuses text that is not a sample, the guide never applies rules when a desk failed;
- the scripted clerk falls back to the desk's published index when the bridge does not
  answer;
- both languages have the same message keys and parameters; every recordable term has a
  question; the shipped desk files are valid;
- the hard corpus is well formed: every expected reading passes the page's own check;
- amounts written only in Vietnamese words are read ("một trăm triệu"), and ordinary
  words are not read as numbers ("3 năm" is not the number five).

`tests/arbiter.test.mjs` (7 tests) covers:

- an amount settles at the midpoint when the agency's lowest is at or under the
  worker's limit;
- no deal above the worker's limit, and a limit can never lift the published ceiling;
- removals and bounds settle only on accept; a missing answer leaves the item open;
- the agency's line is parsed strictly: unknown terms and malformed positions are
  ignored and reported;
- the proposal line never carries the private limit, a name or a number that looks
  private;
- the commitment binds the limit: the same limit verifies, a changed one does not;
- end to end on the sample: the agency's code answers and the arbiter settles 7 of 9.

## End-to-end runs

All with the first sample contract and the keyless scripted demo.

| Where | Result | Time |
| --- | --- | --- |
| Local, four loopback origins | Read: 3 amounts, 4 practices. Vietnam desk: 7 rules applied, 4 to raise. Japan desk: 12 applied, 6 to raise. Agency: 3 differences | 8 to 15 s |
| Live HTTPS, real Chrome, first run after a deploy | Same findings. Slip: 12 points | 53.5 s (CDN caches cold; one manifest took 5.2 s and one network file 8.2 s) |
| Live HTTPS, real Chrome, after the speed changes below | Same findings, all four lamps lit. Slip: 12 points | 23.3 s (one run; network conditions varied a lot between runs that evening) |

The live requests went to exactly four hosts: the Soi origin, the two desks and the agency.

After those runs the scripted stream was made faster and cache headers were added for
the desks' bridge files, and Soi's page now preloads the runtime modules in parallel. The one run timed afterwards is the 23.3 s row above. In one earlier live run a desk's bridge did not answer within the runtime's 10 second limit; the page then showed its "needs its own window" card, as designed. Each desk's clerk now also carries an index of the desk's rule ids, so it can still name the rules when its tool does not answer; that path is covered by a unit test, not by a live run.

### Failure paths seen during development

- A desk's `rules.json` blocked by CORS (local server without the header): the rail showed
  "Could not be reached. Nothing was checked against it." and no findings appeared.
- A bridge frame that did not answer in 10 seconds while the browser pane was hidden: the
  desk step ended with no rules applied and the slip said that desk was not asked. The
  page now also shows the runtime's "open its window" offer and an "Ask again" button.
  That new card was not clicked through in a browser.
- An invalid tool argument (an unknown program key) was refused by the runtime's schema
  check. The desks now accept any program key.
- A CSP that listed an IPv6 literal blocked one local desk; the step failed closed.

## Negotiation run (arbiter)

Keyless scripted run, local, four origins, first sample contract. After the comparison
the slip offers "Ask the agency to change the contract". The page builds one proposal
line from the findings. The agency's code (bridge read `respond_to_proposal`) answers
each point. Soi's site action `record_agency_positions` records the POSITIONS line and
`sites/soi/js/arbiter.js` settles each item. No model decides anything.

| Observed | Result |
| --- | --- |
| Points proposed | 9 |
| Agreed | 7 |
| Open | 2: passport kept by someone else; compulsory savings. The agency refused |
| Service charge, private limit 510,000 yen | Settled at 505,000 yen, down from 771,456 yen. The agency's lowest was 500,000 |
| Service charge, default limit (the published ceiling, 540,000 yen) | Settled at 520,000 yen |

The private limit is never sent. The proposal line carries a SHA-256 commitment to it,
and the slip afterwards shows the limit and the nonce, so the agency can check that it
was not changed. A unit test checks that the line does not carry the limit.

Limits of this run:

- It was run end to end locally. It was not re-run on the live deployment.
- The agency site is fictional and static, so its "lowest amount" is readable in
  `sites/agency/js/positions.js`.
- The arbiter runs on the worker's page, not on neutral ground.
- The commitment only proves the worker did not change the limit. It does not hide the
  agency's floor.
- The result is a record of positions, not a contract.

## Evaluation with real models

Provider: Anthropic's API, with a key supplied by the entrant in a local, git-ignored
`.env`. The key is never printed or committed. Both scripts use the runtime's own model
client (`runtime/llm.js`) and the instructions and tools as published. Build first:
`node tools/build.mjs prod`.

### Reading (`node tools/eval-reader.mjs --hard`)

The script runs the `term_reader` agent's published instructions and tools against a
real case object, so the page's own number-in-clause check refuses any number that is
not in the cited clause. It then compares what was recorded with the expected reading,
fact by fact.

Contracts: 9, all fictional. The 2 samples and 7 harder ones in
`tests/corpus/hard-contracts.mjs`: a merged clause; amounts with "triệu" and in words;
Japanese-only working conditions; a broker payment and a wage deduction hidden in an
appendix; distractor numbers with weekly hours not stated; a specified-skilled-worker
program of 60 months; negations.

| Model | Facts | Extra | Page refusals |
| --- | --- | --- | --- |
| `claude-haiku-5-5` | 62/62 | 0 | 0 |
| `claude-sonnet-5-5` | 62/62 | 0 | 0 |

3 model calls per contract, about 7 to 15 seconds each. This is the final run.

### Flow (`node tools/eval-flow.mjs`)

The script runs Soi's guide, each desk's clerk and the agency's sales assistant with
their published instructions and tools. Steps on the problem sample: sending desk,
receiving desk, agency cross-check, negotiation. Steps on the clean sample: the two
desks.

| Model | Problem sample | Clean sample | Model calls | Time |
| --- | --- | --- | --- | --- |
| `claude-haiku-5-5` | 9/9 checks | 5/5 checks | 20 and 10 | 39 s and 24 s |
| `claude-sonnet-5-5` | 9/9 checks | 5/5 checks | 21 and 11 | 60 s and 33 s |

What the checks found, for both models:

- rules applied: 7 + 12;
- points to raise: 4 and 6 on the problem sample, 0 and 0 on the clean sample;
- rule ids rejected: 0;
- agency differences: 3;
- negotiation: PARTIAL, 7 agreed, service charge 520,000 yen;
- no judgement of legality in the answers;
- outgoing requests that contained a private detail: 0. Longest outgoing request: 280
  characters.

### Defects found by the evaluation, both fixed

1. An amount written only in Vietnamese words ("một trăm triệu đồng") was refused by the
   page's check and then silently dropped by the model. That deposit was missed. The
   page now reads Vietnamese number words (`Numbers.inWords` in `sites/soi/js/case.js`).
2. `claude-sonnet-5-5` left out the contract length when it was written as "3 năm",
   because the instructions forbade converting numbers. The tool description now says a
   length in years counts.

A defect in the evaluator itself was also found and fixed. It first counted any use of
the word "legal", which flagged "not legal advice". It now counts only judgements.

### Limits of the evaluation

- All contracts were written by the builder, and the product was fixed until they
  passed. So 62/62 means no known error remains. It is not real-world accuracy.
- One run per model and case in the final pass.
- In the flow evaluation the browser is stood in for: partner agents run in-process,
  consent is granted automatically, and the notes the runtime appends to each agent's
  instructions are absent.
- The reading step is preloaded in the flow evaluation. Reading is measured only by
  the reading script.
- The in-browser flow on the live site with a visitor's own key was run once, on 12 December
  (see "A visitor's own key in the browser" below).

Result files: `docs/reader-eval.json`, `docs/reader-eval-hard.json`,
`docs/flow-eval.json`.

## Manual checks

- Screens looked at: 375 px (phone preset), about 800 px, 1440 px and 1920 px wide.
- Languages: English and Vietnamese, including the slip in Vietnamese.
- No sideways scroll at 375 px (`scrollWidth` 375).
- The lamp button is inside the first viewport at 375×812: top at 597 px in English and
  583 px in Vietnamese.
- Console: no errors on load or during the local run.

## Not tested

- A request through hosted Otari, the configured BYOK router: "Connect with Otari" gave the
  page a key, but the account had no balance, so no model call went through (see "A
  visitor's own key in the browser" below).
- In the evaluation scripts, models other than `claude-haiku-5-5` and `claude-sonnet-5-5`,
  and providers other than Anthropic's API.
- Contracts not written by the builder, and real contracts.
- More than one run per model and case.
- Print output of the slip.
- A screen reader. Reduced-motion mode in a browser (checked in the stylesheet only; see
  "Keyboard, consent choices and erase" below).
- Lighthouse, axe, web vitals, frame rate. Not measured.
- Firefox and Safari.
- The runtime's own cycle, depth and budget limits.
- The organizers' validator (not released).

## Real model in the browser, on the live sites (6 December 2026)

Run in real Chrome on https://soi-light-table.pages.dev through the site's free reader
(`workers/soi-reader`, `claude-haiku-5-5`), with no key in the browser. One run each.

| What | Result | Time |
| --- | --- | --- |
| Sample "An offer with problems", full run | Read: 3 amounts, 4 practices. Vietnam desk: 7 rules applied, 4 to raise. Japan desk: 12 applied, 6 to raise. Agency: 3 differences. Slip: 12 points. 21 model calls | 72.5 s |
| Negotiation on that sample | 7 changes agreed, 2 still open; service charge 520,000 yen | not timed |
| A pasted contract (not a sample): service charge 640,000 yen, a 1,200 USD "introducer support" payment in an appendix, passport kept by the receiving company | Read: 2 amounts, 1 practice. Vietnam desk: 2 to raise. Japan desk: 2 to raise. The agency step was skipped, as designed, because the contract's agency has no known assistant | 53.5 s |

The proxy's refusals were checked with curl: no Origin 403, another origin 403, Soi's
origin without the secret 503 with a plain message. Not tested: reaching the daily
allowance, and the scripted fallback after a refusal in a real browser run.

## Photos and PDFs (6 December 2026)

Run on the live site in real Chrome, through the page's own code (`js/pages.js`) and the
site's reader. One run each.

| Input | Result | Time |
| --- | --- | --- |
| A PNG image of five Vietnamese clauses drawn in the browser (2400 x 1300) | All five clauses copied out with every number and diacritic correct | 9.8 s |
| A one-page PDF with three English clauses | All three clauses copied out correctly | not timed |
| A JPEG with slight rotation and noise, sent to the reader with curl | Four clauses copied out correctly | not timed |

Not tested: a real photo of a paper contract (shadows, folds, stamps, handwriting, skew),
several pages at once, a long contract that reaches the reply limit, pages that are not a
contract, and choosing the files by hand in the dialog (the test passed File objects to
the same function the button calls). All three test inputs were clean, generated pages,
so this shows the path works, not how well real photos are read.

## Runtime update and bridge rewrite (9 December 2026)

The vendored runtime was moved to the organizers' commit `349b090` (8 December): limits
are checked before the consent card, time on a card no longer counts against the 90 s,
provider HTTP errors become short messages. The four sites also gained a `_redirects`
rule so that `bridge/action-bridge.html` is served with status 200 instead of a 308 from
Cloudflare Pages. Checked as follows; the browser was the Claude desktop app's built-in
Chromium pane, driven by script (`element.click()` and synthetic pointer events), not by
hand.

| What | Result |
| --- | --- |
| `vendor/agentify-website` against `git archive` of `349b090` | Identical except the two added files (`LICENSE-agentic-web`, `UPSTREAM_COMMIT`) |
| Unit tests, `build.mjs prod --check`, Desk Kit generating a desk | 44 of 44; build passes; desk generated with the new runtime |
| Local, scripted router, problem sample | 3 cards, slip with 12 points on 9 clauses, negotiation "7 changes agreed, 2 still open", no console errors |
| Local, "Don't ask" on the Vietnam desk card | That step shows "You chose not to ask. Nothing was checked against it."; the run goes on to the Japan desk card |
| Live, each site's `runtime/engine.js` | Same SHA-256 as the vendored file on all four |
| Live, official `check_partner.mjs` | OK for all four, no warnings (before the rewrite: one warning each about the bridge redirect) |
| Live, site's reader, problem sample, after the rewrite | Card 1 at 27 s (reading: 7 reader calls), slip at 91 s with 12 points; the three bridges loaded at their `.html` paths; no console errors |
| Live, negotiation (before the rewrite, same runtime) | "7 changes agreed, 2 still open" |

## Keyboard, consent choices and erase (9 December 2026)

Local build, scripted router, the Claude desktop app's built-in Chromium pane. Keys were
real key events (Enter, Tab, Escape); a few steps used `element.focus()` to start.

| What | Result |
| --- | --- |
| Whole run by keyboard: focus the lamp, Enter; on each card Tab to a button, Enter | Each new consent card takes focus on its heading; the run ends with focus on "Before you sign" |
| "Ask, and don't stop me again for this site" on the Vietnam desk, then hold the lamp again | Second run asks the Vietnam desk with no card; the Japan desk still shows its card |
| Erase dialog: open, Escape | Dialog is modal and takes focus; Escape closes it, nothing is removed, focus returns to the button |
| Erase dialog: confirm "Erase everything" (English and Vietnamese) | Clauses and findings removed; `sessionStorage` keeps only an empty case (no contract text) |
| Defects found and fixed | After erasing, focus fell to the page body and the status still said "Held to the light at …". Now focus goes to "Nothing on the table yet" and the status says the contract was erased |
| Reduced motion | Not emulated (the pane cannot). In `styles.css` every animation sits under `prefers-reduced-motion: no-preference`; under `reduce` the colour fades drop to 120 ms and the torch is hidden. The lamp's hold fill still moves, as the progress of the hold |

## Shorter reading step (9 December 2026)

The read step made 7 reader calls before the first consent card: term_reader wrote a long
summary after recording the terms, and the front agent then read the case again to say
what the contract does not state. The page's reply to `record_terms` already lists that
(`not_stated_in_contract`, computed by code), so term_reader now answers in at most two
sentences from it, and the front agent passes that on without reading the case.

Live, site's reader (`claude-haiku-5-5`), problem sample, one run each, timed from the
lamp in the built-in Chromium pane, cards approved by script:

| | Before | After |
| --- | --- | --- |
| Model calls before the first card | 7 | 6 |
| term_reader's last call | 5.7 s | 2.3 s |
| Front agent after term_reader | 2 calls, 6.8 s | 1 call, 1.8 s |
| First consent card | 24–27 s | 15.4 s and 15.9 s |
| Slip | 91 s | 73 s, 12 points, same as before |

The reply in the read step for this sample: 3 amounts and 4 practices recorded, nothing
missing, which matches the code's list (wage, length, hours and overtime are all stated).

Seen once, not explained: in a run where the page's `fetch` was wrapped to log model
calls, the Vietnam desk's bridge did not answer inside the page and the page offered the
desk's own window (the designed fallback). The next run, without the wrapper, finished
normally. Not reproduced since.


## Consent card out of reach on short screens (9 December 2026)

Found while taking the Devpost screenshots. On wide screens the "Who was asked" column
stays in view (`position: sticky`) while the contract scrolls. It had no height limit, so
when the column grew taller than the window, its lower part could not be scrolled into
view until the page reached the end of the contract. At 1366 × 657 (a common laptop
window), the first consent card's Ask button sat at y = 850 and stayed there while the
page scrolled from 783 to 1,200 px; it came into view only near 2,000 px. Tab still
reached it.

Fix: the column is limited to the window's height and scrolls on its own, and when a
consent card appears the page brings the whole card into view in that column before
focusing its title. Checked on the local build at 1366 × 657: card from y = 105 to the
Ask button's bottom at y = 586, focus on the card's title; tests pass (44).

The reader's allowance is per visitor address per UTC day (120 model calls). Three live
runs for screenshots, after the day's earlier testing from the same address, used it up:
the third run fell back to the labelled scripted demo, as designed. `tools/screenshots.mjs`
now checks the slip's reader line and keeps the old screenshots if a run was scripted.

## A visitor's own key in the browser (12 December 2026)

Run in real Chrome on https://soi-light-table.pages.dev with the entrant's own accounts,
connected through the page's "Connect with ..." buttons (the runtime's OAuth sign-in; the
key stays in the browser). Sample "An offer with problems", one run.

| Provider and model | Result | Time |
| --- | --- | --- |
| Otari, `alibaba/qwen3.8-flash` | Sign-in and key: worked; the page said "Agents ready on your model". First request: HTTP 402, "Insufficient funds ($0.00)", because the new account had no balance. The page stopped and showed Otari's own message under the lamp | |
| OpenRouter, `google/gemma-4-31b-it:free` | HTTP 429 from the free model's provider, twice a minute apart. The page stopped and said to wait or choose another provider | |
| OpenRouter, `nvidia/nemotron-3.5-super-vl:free` | Read: 3 amounts, 4 practices. Vietnam desk: 7 rules applied, 4 to raise. Japan desk: 12 applied, 6 to raise. Agency: 3 differences (3,600 USD said, 6,300 USD written). Slip: 12 points. Negotiation: 9 points proposed, 7 agreed, 2 open; service charge 520,000 yen. The same as the site's reader on 6 December | 104.4 s to the slip; negotiation 10.1 s |

Two defects found and fixed: the line under the lamp ended in the word "null" when a
visitor's own model was in use, and it named the network file's model
(`alibaba/qwen3.8-flash`) instead of the visitor's chosen one. Both lines now name the
model the visitor's setup uses (`Page.modelName()` in `sites/soi/js/app.js`).
