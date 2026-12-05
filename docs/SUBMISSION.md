# Devpost submission text

Ready to paste. Items marked TODO need the entrant.

## Title

Soi — hold a work-abroad contract up to the light

## Tagline (128 characters)

Your agent checks a work-abroad contract against published rules from independent sites. The agency never learns you checked.

## Links

- Website: https://soi-light-table.pages.dev
- Source: https://github.com/duongnq2798/soi-light-table (public)
- Desk Kit (community tool): https://github.com/duongnq2798/soi-light-table/tree/main/kit
- Rules desks built with the kit: https://sending-rules-vn.pages.dev and https://receiving-rules-jp.pages.dev
- Fictional counterparty: https://ben-moi-manpower-demo.pages.dev
- Video: TODO (YouTube link)

## Which model a judge needs

None to try it. Open the site, hold the lamp, approve three cards. The default mode is a
scripted demo, labelled "Scripted demo, no AI": a rule-based stand-in answers in place of
a model, inside the page. Every tool call, consent card, cross-site fetch and comparison
is real, including the step that asks the agency to change the contract. To read your
own contract, add a key under "AI model": any OpenAI-compatible provider that allows
browser calls, with a model that makes tool calls.

Two models were measured with a real key: `claude-haiku-5-5` and `claude-sonnet-5-5`,
through Anthropic's API. Both read 9 fictional contracts with 62 of 62 facts correct and
passed every check of the flow evaluation (figures under "The four judging criteria" and
in [TEST_REPORT.md](TEST_REPORT.md)). That measurement was made with the evaluation
scripts in `tools/`, which use the runtime's own model client. It was not made in the
browser: the in-browser flow on the live site with a real key has not been run by anyone.

## Inspiration

605,906 Vietnamese people work in Japan, the largest group of foreign workers there
(Japan's Ministry of Health, Labour and Welfare, October 2025). A 2022 survey by Japan's
Immigration Services Agency found that Vietnamese technical interns had paid 688,143 yen
on average before leaving home, and those who borrowed owed 674,480 yen.

The rules are public. Vietnam's law caps the service charge at three months of wage for
a three-year contract, lists brokerage fees charged to workers as a prohibited act, and
sets no deposit for Japan. Japan's law does not allow a contract to fix a penalty for
quitting, or an employer to keep a passport. But the person who signs is the one least
able to check: two legal systems, three languages, and the only party offering to explain
is the one being paid.

I am a solo builder in Vietnam. Soi is the Vietnamese word for holding a sheet of paper
up to the light.

## What it does

A worker puts a contract on the page (two fictional samples are provided). They hold the
lamp. Then:

1. An agent in their browser reads the contract's terms. Names and document numbers are
   replaced with tags first. The page refuses any number that is not written in the
   clause the agent cites.
2. The agent asks a sending-side rules desk (Vietnam) and a receiving-side rules desk
   (Japan). These are separate websites on separate origins. Before each contact a card
   shows the host and the exact text that will be sent.
3. Each desk's agent answers with rule ids. The page then fetches the desk's published
   rules itself, keeps only ids the desk really publishes, and does the comparison in code.
4. The agent asks the recruitment agency's own assistant what a worker pays. The page
   compares that answer with the written contract.
5. Clauses that differ are marked on the contract, with the numbers and the rule's own
   words. A "Before you sign" slip lists the questions to ask, in Vietnamese or English,
   ready to print.

6. The slip then offers "Ask the agency to change the contract". The page builds one
   proposal line from the findings: remove this, cap that at the published ceiling. The
   worker's private limit is never sent. The proposal carries a SHA-256 commitment to
   it. The agency's own code answers each point: accept, refuse, or its lowest amount.
   Code on Soi's page, the arbiter, settles each point. No model decides anything.

On the first sample: nine clauses differ from published rules, and the agency's
assistant said 3,600 USD in total where the contract adds up to 6,300 USD. Nine points
were proposed: 7 agreed, 2 open (passport kept by someone else, and compulsory savings;
the agency refused both). With a private limit of 510,000 yen the service charge settled
at 505,000 yen, down from 771,456 yen; the agency's lowest was 500,000. With the default
limit, the published ceiling of 540,000 yen, it settles at 520,000 yen.

The agency's site never sees the cross-check question. Under the spec, a peer's agents
run in the caller's browser. The proposal is different: it is meant for the agency, and
the consent card shows the exact line before it goes.

## How I built it

- **Four static sites on four origins**, each a conforming open agentic website:
  manifest, resolved network JSON, `links.json`, action bridge, CORS headers.
- **The reference runtime, unchanged**, from the agentify-website skill. The interface is
  my own, driven by the runtime's `streamTurn`, consent and confirmation hooks.
- **A two-agent network** on Soi (`soi_guide` and `term_reader`) and six site actions
  with effect classes: one read, four writes, one irreversible action with a
  confirmation dialog.
- **Three peer networks loaded by URL** after consent, under a closed peer policy. Each
  desk shares one read, `find_rules`, with every site through its action bridge.
- **Pluggable inference:** a keyless default router and bring-your-own-key.
- **The model proposes, code decides.** Reading is the model's job. Checking numbers
  against the text, validating rule ids and comparing are plain, unit-tested code.
- **A deterministic arbiter** (`sites/soi/js/arbiter.js`). The agency's code answers a
  proposal through a bridge read, `respond_to_proposal`. Soi's site action
  `record_agency_positions` records its POSITIONS line and code settles each item. Two
  rules are never broken: nothing is agreed above a published ceiling, whatever the
  worker's limit says, and a refused point stays open, with the slip saying not to sign
  while one is. An amount settles only if the agency's lowest is at or under the
  worker's limit, at the midpoint. This follows the deterministic arbiter described by
  the Cognizant AI Lab, applied per contract term instead of to one price.
- **Evaluation with real models.** `tools/eval-reader.mjs` and `tools/eval-flow.mjs` run
  the published instructions and tools through the runtime's own model client against
  Anthropic's API. The key sits in a local, git-ignored `.env` and is never printed or
  committed.
- **Real rules.** Twenty rules quoted word for word from Vietnamese and Japanese law,
  each with a link and a note on how it was checked. The desks are unofficial and say so.
- No backend, no bundler, no dependencies, no trackers.

## Challenges

- **Budgets and consent.** Three consent cards inside one 90-second turn would time out,
  so the page runs one step per turn.
- **Getting the law right.** Research found that Vietnam's fee table for Japan was
  replaced in 2026 and the law itself was amended. The desks quote the current texts and
  state what was not verified.
- **Slow bridges.** When a partner's bridge frame does not answer in ten seconds, the
  runtime wants to open the partner's window. That prompt had to be brought into my own
  interface, with a way to skip it and ask again.
- **Honesty of the keyless mode.** It had to be useful without pretending to be an AI.
- **What the real-model evaluation found.** An amount written only in Vietnamese words
  ("một trăm triệu đồng") was refused by the page's check and then silently dropped by
  the model, so that deposit was missed. The page now reads Vietnamese number words.
  `claude-sonnet-5-5` left out the contract length when it was written as "3 năm",
  because the instructions forbade converting numbers. The tool description now says a
  length in years counts. The evaluator had a defect too: it counted any use of the word
  "legal", which flagged "not legal advice". It now counts only judgements.

## Accomplishments

- A check that needs the open web: two independent rule publishers and the counterparty,
  none of which should hold the contract.
- A use of the spec that is easy to miss: questioning a counterparty's public agent
  without the counterparty knowing.
- An interface that is a document with margin notes, not a chat window.
- Every failure is shown as "not checked", never as passed.
- A negotiation over contract terms, not one price, settled by code: 9 points proposed
  on the sample, 7 agreed, 2 left open and shown as open.
- A measured reading step: `claude-haiku-5-5` and `claude-sonnet-5-5` each recorded 62
  of 62 facts on 9 fictional contracts, with 0 extra facts and 0 refusals by the page.
  The contracts were written by the builder and the product was fixed until they passed,
  so this means no known error remains. It is not a measure of real-world accuracy.

## What I learned

- A peer network is portable expertise. It comes to the data; the data does not go to it.
- A model should carry ids, not facts. Let it point at a rule and let code fetch the rule.
- Consent is only meaningful when the card shows the whole request.

## What's next

- Hard contracts written by someone else, so the reading is measured independently.
- A neutral origin for the arbiter, instead of the worker's own page.
- A run in the browser on the live site with a real key.
- Desks for more corridors and for fair-recruitment principles.
- Let a worker add a desk by URL.
- Invite organisations that hold the rules to publish their own desks.
- Hashes or pinning for desk files, so a changed rule is noticed.
- List the sites in the agentic websites list and the NANDA Index.

## Built with

HTML, CSS, JavaScript (ES modules), JSON, HOCON, the agentify-website runtime (nsdeploy),
Neuro SAN network format, Node.js (build and tests), Cloudflare Pages.

## The four judging criteria

**Technological Implementation.** Four conforming sites on four origins, checked with
the official `build_network.mjs --check` and `check_partner.mjs`. The run uses internal
delegation, six site actions with effect classes, three cross-origin peer networks,
bridge reads, consent before every contact, a closed peer policy and a default router
plus BYOK. A deterministic arbiter in plain code settles a negotiation between the
worker's page and the agency's code; no model decides anything in it. 44 unit tests
cover the comparison, redaction, fail-closed paths and the arbiter.

The model path was measured with a real key through Anthropic's API, using the
published instructions and tools and the runtime's own model client:

- Reading, 9 fictional contracts (the 2 samples and 7 harder ones): `claude-haiku-5-5`
  62/62 facts, 0 extra, 0 page refusals; `claude-sonnet-5-5` 62/62 facts, 0 extra, 0
  page refusals.
- Flow (both desks, the agency cross-check and the negotiation on the problem sample;
  both desks on the clean sample): `claude-haiku-5-5` 9/9 and 5/5 checks;
  `claude-sonnet-5-5` 9/9 and 5/5 checks. 0 rule ids rejected, 0 outgoing requests that
  contained a private detail.

Limits: the contracts were written by the builder and the product was fixed until they
passed; one run per model and case; the flow evaluation stands in for the browser. The
in-browser flow on the live site with a real key has not been run; the docs say so.

**Design.** One picture carried through the product: a sheet on a light table. One
action with a ritual: hold the lamp. The agents mark the contract; the chat is in a
drawer. Vietnamese and English, phone first, with designed states for declined,
unreachable and blocked. The output is a printable slip written for the worker and
their family.

**Potential Impact.** A specific audience (workers leaving Vietnam for Japan; 64,600 in
2025 by the Vietnamese government's figure) and a specific moment (before signing).
The demonstration checks a contract against twenty real, quoted rules. The community
tool, Desk Kit, lets anyone who can quote a public rule publish a desk that any agentic
website can call. No users or partners are claimed.

**Quality of the Idea.** The agency's agent runs in the worker's browser, so the worker
can question it in private and compare its answer with the contract. Expertise travels
to the data; the data stays. The desks make rule publishers first-class sites on the
agentic web instead of text inside a prompt. The negotiation goes beyond price: each
contract term is a point, the worker's private limit stays sealed behind a commitment,
and published rules bound what can be agreed. The limits are stated: the agency is
fictional and its lowest amount is readable in its source, the arbiter runs on the
worker's page, and the result is a record of positions, not a contract.

## Community contribution

Desk Kit (`kit/`): `node kit/create-desk.mjs my-desk.json --out out/my-desk` produces a
complete rules desk: page, `rules.json`, one-agent network, shared read, hosting headers,
built and checked with the official script. Documentation in `kit/README.md`.

## Otari

TODO for the entrant. Hosted Otari is the configured bring-your-own-key router
(`byok_router`), but it was not exercised with a real key during development. The
provider exercised with a real key was Anthropic's API, not Otari, and only through the
evaluation scripts. Before
submitting: test with an Otari key, then give the Otari account e-mail on the form and
write one or two sentences on a problem met and how Otari could improve. If Otari is not
tested, answer that the project does not use Otari.

## Screenshots to attach

Six are in `docs/screenshots/` (desktop English: first screen, marked contract, slip; phone Vietnamese: first screen, marked contract, slip). Still to capture by the entrant: (1) the first screen on a phone in Vietnamese; (2) a consent card showing the exact
request; (3) the marked contract with margin notes on desktop; (4) the "Before you sign"
slip; (5) a rules desk page.

## Before submitting

- Record and upload the video ([DEMO_SCRIPT.md](DEMO_SCRIPT.md)).
- Run the organizers' validator when it is released.
- Run once in the browser on the live site with a real model key and update the "not
  tested" lines. The evaluation scripts have been run; the browser run has not.
- Run the negotiation step once on the live sites. It was run end to end locally only.
- Confirm the repository link.
- Keep the four sites live until 18 January 2027, 17:00 PT.
