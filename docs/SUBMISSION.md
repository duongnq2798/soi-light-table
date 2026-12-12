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
- Video: https://youtu.be/cOQUxIO8oA0

## Which model a judge needs

None to try it. Open the site, hold the lamp, approve three cards. With no key, a real
model (`claude-haiku-5-5`) reads the contract through the site's own reader, a small
proxy this site pays for within a daily allowance (`workers/soi-reader`). The page says
so under the lamp. The contract goes to it with names and numbers replaced by tags, and
the page checks every number against the clause it cites. When the allowance is used up
or the reader is unavailable, the two samples replay a prepared reading instead and the
page says "Scripted demo, no AI". Every tool call, consent card, cross-site fetch and
comparison is real either way, including the step that asks the agency to change the
contract. To use your own model, add a key under "AI model": any OpenAI-compatible
provider that allows browser calls, with a model that makes tool calls.

A full run on the live sites through the site's reader took 72.5 s on 6 December and
73 s on 9 December, with the first consent card at 16 s (to the slip; one run each). Two models were also measured with the evaluation
scripts in `tools/`, through Anthropic's API: `claude-haiku-5-5` and `claude-sonnet-5-5`
both read 9 fictional contracts with 62 of 62 facts correct and passed every check of the
flow evaluation (figures under "The four judging criteria" and in
[TEST_REPORT.md](TEST_REPORT.md)). With a visitor's own key (BYOK), one full run on the
live site on 12 December through OpenRouter (`nvidia/nemotron-3.5-super-vl:free`, a free
model) gave the same 12 points and the same negotiation outcome, in 104 s to the slip.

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
- More runs with visitors' own keys and other models, including a request through Otari.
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
worker's page and the agency's code; no model decides anything in it. 45 unit tests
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

In the browser on the live sites, with the site's reader (`claude-haiku-5-5`) and no
key: the full run on the problem sample gave the same 12 points as the scripts, and the
negotiation ended "7 changes agreed, 2 still open".

Limits: the contracts were written by the builder and the product was fixed until they
passed; one run per model and case. With a visitor's own key the in-browser flow was run
once, through OpenRouter with a free model.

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

Otari account e-mail: entered on the form by the entrant.

Problem and suggestion, for the form:

> Otari is Soi's default bring-your-own-key router, with "Connect with Otari" built in. I
> connected a new account during testing; the first request returned HTTP 402
> ("Insufficient funds ($0.00)") because the consent screen issued a key without saying
> the workspace balance was zero. Showing the balance, or a top-up step, on the consent
> screen would avoid that surprise.

What was run: the sign-in and key worked and the page showed Otari's refusal as it came.
No model call went through Otari (the account had no balance); the BYOK run that did
complete used OpenRouter. See TEST_REPORT.md, "A visitor's own key in the browser".

## Agentic websites list

Soi is listed in the organizers' `docs/agentic_websites.md` (added 5 December, commit
`fb0c3f7`). That row still says "A labelled scripted demo needs no AI key; bring your own
key to read any contract", which was true before the site's reader. Replacement row, for
a pull request against `cognizant-ai-labs/agentic-web`:

```
|https://soi-light-table.pages.dev/|Soi| Hold a work-abroad contract up to the light before signing (first corridor: Vietnam to Japan). The page reads the contract in the tab, with names and document numbers replaced by tags, then asks two unofficial rules desks on other origins and the agency's own assistant, each after a consent card that shows the exact request. Code, not the model, compares fees, deposits, passports, hours and overtime with rules quoted word for word from public sources, refuses any number not written in the cited clause, and prints a "Before you sign" slip of questions in Vietnamese or English. No AI key needed: a real model reads through the site's own reader within a daily allowance, with a labelled scripted demo when it runs out; bring your own key to use your own model. Ships Desk Kit, which turns a JSON file of sourced rules into a callable rules desk. Callable by peers: the desks share `find_rules` with every site. Open source: https://github.com/duongnq2798/soi-light-table| duongnq2798 | [Link](https://soi-light-table.pages.dev/soi.network.json) |
```

## Screenshots to attach

`node tools/screenshots.mjs` takes them from one live run (1800 × 1200, 3:2, no captions or
drawn pointer) into `docs/media/devpost/`. It stops without replacing anything if the run
falls back to the scripted demo. Captions for the Devpost gallery:

1. `01-first-screen.png`: The first screen. Hold the lamp to start; the line under it says which model reads.
2. `02-contract-tags.png`: A fictional contract on the light table. Names and document numbers become tags before any model or site sees the text.
3. `03-consent-card.png`: Before asking another site, the card shows its address and the exact words it will send.
4. `04-agency-card.png`: Asking the agency's own assistant. Your contract, names and key stay in the tab.
5. `05-marked-contract.png`: Code compares each term with the rule: 4,800 USD against a 540,000 yen ceiling, and the agency's own answer against what it wrote.
6. `06-rule-words.png`: Every note opens to the rule's own words and its source.
7. `07-slip-vietnamese.png`: "Before you sign": the questions to ask, in Vietnamese, ready to print.
8. `08-negotiation.png`: Asking the agency to change the contract. Code settles each point; the worker's limit is never sent.
9. `09-rules-desk.png`: A rules desk built with Desk Kit: every rule quoted word for word, with its source.
10. `10-phone-vietnamese.png`: The first screen on a phone, in Vietnamese.

All ten taken on 10 December 2026, about 22:58 Vietnam time, in one run on the live site with
the site's reader (a real model, Claude Haiku), after the first-screen change in 613d5bd (the
slip's first questions beside the lamp, four short facts, plain or technical limits).

## Before submitting

- Video recorded and uploaded: https://youtu.be/cOQUxIO8oA0 (1:55, the entrant's own voice, English subtitles, no music).
- Run the organizers' validator when it is released.
- BYOK run on the live site: done on 12 December through OpenRouter (TEST_REPORT.md).
- Confirm the repository link.
- Keep the four sites live until 18 January 2027, 17:00 PT.
- Posts for X, Telegram and Facebook, with a card for each site: [SOCIAL.md](SOCIAL.md).
