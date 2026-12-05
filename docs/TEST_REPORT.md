# Test report

Date: 2026-12-05. Machine: Windows 10, Node.js 24.12. Browser: Chrome (the developer's
own) and the desktop app's built-in browser pane.

## Summary

| Check | Result |
| --- | --- |
| Unit tests | 35 of 35 pass |
| Official `build_network.mjs --check`, four networks, local and prod builds | Pass. One optional warning each: no CRUSE block |
| Official `check_partner.mjs` on the four live network URLs | OK for all four. One warning each: the host redirects `/bridge/action-bridge.html` to `/bridge/action-bridge`; the runtime follows it |
| Live CORS headers (curl) | `Access-Control-Allow-Origin: *` on manifests, network files and `rules.json` |
| End-to-end, live HTTPS, real Chrome, keyless | Pass: all four parties answered |
| Run with a real model key | Not tested |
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

`tests/case.test.mjs` (19 tests) covers:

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
- both languages have the same message keys and parameters; every recordable term has a
  question; the shipped desk files are valid.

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

## Manual checks

- Screens looked at: 375 px (phone preset), about 800 px, 1440 px and 1920 px wide.
- Languages: English and Vietnamese, including the slip in Vietnamese.
- No sideways scroll at 375 px (`scrollWidth` 375).
- The lamp button is inside the first viewport at 375×812: top at 597 px in English and
  583 px in Vietnamese.
- Console: no errors on load or during the local run.

## Not tested

- A real model with a real key (BYOK), including small models. The scripted demo does not
  show how a model follows the instructions.
- A pasted contract read by a model.
- The erase dialog and the paste dialog clicked through in a browser.
- The consent choices "Don't ask" and "don't stop me again" clicked in a browser (covered
  by unit tests of the case logic only).
- Print output of the slip.
- Keyboard-only use from start to finish, a screen reader, reduced-motion mode.
- Lighthouse, axe, web vitals, frame rate. Not measured.
- Firefox and Safari.
- The runtime's own cycle, depth and budget limits.
- The organizers' validator (not released).
