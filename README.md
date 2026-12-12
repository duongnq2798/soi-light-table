<div align="center">

# Soi

### Hold a work-abroad contract up to the light

*Soi* (Vietnamese): to hold something up to the light and look at it closely.

[![Live site](https://img.shields.io/badge/live-soi--light--table.pages.dev-ffd23f?labelColor=0a101c)](https://soi-light-table.pages.dev)
[![Open Agentic Web](https://img.shields.io/badge/spec-Open%20Agentic%20Web%20MVP%200.3-16223b)](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
[![Tests](https://img.shields.io/badge/unit%20tests-45%20passing-0b6b58)](tests)
[![Licence](https://img.shields.io/badge/licence-Apache--2.0-16223b)](LICENSE)

<a href="https://soi-light-table.pages.dev"><img src="docs/media/devpost/01-first-screen.png" alt="Soi's first screen: the question 'Is this contract safe to sign?', the lamp to hold, and beside it the first questions from the sample contract" width="820"></a>

**[Open the live site](https://soi-light-table.pages.dev)** · [Watch the demo (1:55)](https://youtu.be/cOQUxIO8oA0) · [How it works](#how-it-works) · [Try it](#try-it) · [Desk Kit](kit/README.md) · [Test report](docs/TEST_REPORT.md)

</div>

An entry for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). Built by one developer in Vietnam.

> **Tiếng Việt.** Soi đọc hợp đồng đi làm việc ở Nhật ngay trong trình duyệt của người lao động, hỏi hai bàn quy định độc lập xem luật Việt Nam và Nhật Bản viết gì, rồi đánh dấu từng điều khoản khác với quy định đã công bố. Công ty phái cử không biết bạn đã kiểm tra. Trang có tiếng Việt: bấm **Tiếng Việt** ở góc trên.

---

## The problem

<img src="docs/media/08-research-card.jpg" alt="605,906 Vietnamese workers in Japan, the largest group of foreign workers there" width="100%">

Vietnamese workers are the largest group of foreign workers in Japan: **605,906 people, 23.6% of all** (Ministry of Health, Labour and Welfare of Japan, as of October 2025).

Before they leave, many pay far more than the published rules allow. In the Immigration Services Agency of Japan's survey (published July 2022), Vietnamese technical interns had paid **688,143 yen on average** to a sending organisation or broker, and carried **674,480 yen of debt** on average.

The rules that would protect them are public, but they sit in two countries' law, in two languages, and the contract arrives from the one party with a reason not to explain them. A worker who asks the agency "is this fee allowed?" is asking the wrong person.

Sources and confidence labels for every figure and legal quote are in [docs/RESEARCH.md](docs/RESEARCH.md).

## What Soi does

A worker puts a contract on the table: a sample, pasted text, or photos of the paper. Then they hold the lamp.

| | |
|---|---|
| <img src="docs/media/devpost/01-first-screen.png" alt="The first screen: the question, the lamp, and the sample's first questions"> | **1. The page opens on the worker's own question.** Beside the lamp, the first questions from the sample contract, worked out by the page's own code. Holding the lamp starts a run; the line under it says which model reads. |
| <img src="docs/media/devpost/02-contract-tags.png" alt="A fictional contract with names and numbers replaced by tags"> | **2. Private details become tags first.** Names, document numbers, phone numbers and birth dates are replaced before any model or other site sees the text. |
| <img src="docs/media/devpost/03-consent-card.png" alt="A consent card showing the exact request to a rules desk"> | **3. It asks independent rules desks on other websites,** one for Vietnam and one for Japan. Before each contact, a card shows the address and the exact words that will be sent. Nothing leaves before the worker says yes. |
| <img src="docs/media/devpost/04-agency-card.png" alt="The card before asking the agency's own assistant"> | **4. It asks the agency's own assistant** what a worker pays. That assistant runs in the worker's tab; the contract, the names and any key stay there. |
| <img src="docs/media/devpost/05-marked-contract.png" alt="Clauses marked with notes: a fee above the ceiling, and the agency's answer against its contract"> | **5. Code, not the model, compares.** 4,800 USD against a 540,000 yen ceiling; the agency's own answer against what it wrote. The page refuses any number that is not written in the clause the model cites. |
| <img src="docs/media/devpost/06-rule-words.png" alt="A note opened to the rule's own words and its source"> | **6. Every note opens to the rule's own words** and a link to where it was read. |
| <img src="docs/media/devpost/07-slip-vietnamese.png" alt="The Before you sign slip in Vietnamese"> | **7. The worker gets a page of questions to ask before signing,** in Vietnamese or English, ready to print. |
| <img src="docs/media/devpost/08-negotiation.png" alt="Negotiation outcome: points agreed and points still open"> | **8. The worker can ask the agency to change the contract.** One proposal goes to the agency's assistant, the agency's code answers each point, and an arbiter in code settles it. The worker's private limit is never sent. |

All screenshots come from one run on the live site with the site's reader (a real model, Claude Haiku), taken on 10 December 2026. `node tools/screenshots.mjs` retakes them, and keeps the old ones if the run falls back to the scripted demo.

## Why this needs an open agentic web

Three things here cannot be done by an ordinary website, and each comes straight from the specification.

- **The other side's agent runs in your browser.** When Soi loads a rules desk's network, or the agency's, that network runs in the worker's tab on the worker's model. The site it came from serves static files and does not see the question. A worker can cross-examine an agency's public agent without the agency learning they checked.
- **Expertise travels to the data.** The contract never goes to a desk. The desk's published agent and rules come to the contract.
- **Anyone can publish a desk.** A union, an NGO or a ministry can publish its rules as a static site with [Desk Kit](kit/README.md), and any agentic website can call it. There is no registry to join and no API to negotiate.

## How it works

```mermaid
sequenceDiagram
    autonumber
    participant W as Worker's browser (Soi)
    participant V as Rules desk: Vietnam
    participant J as Rules desk: Japan
    participant A as Agency site
    Note over W: Contract is redacted in the page
    W->>W: term_reader agent reads terms, page checks every number
    W-->>W: Consent card (exact request)
    W->>V: fetch public network + rules (static files)
    Note over W,V: Desk's agent runs in the worker's browser
    W->>W: code applies only rule ids the desk really publishes
    W-->>W: Consent card
    W->>J: fetch public network + rules
    W->>W: code compares, marks the contract
    W-->>W: Consent card
    W->>A: agency's agent runs in the worker's browser
    W->>W: code compares its answer with the written contract
    W->>A: proposal line (commitment to a private limit, not the limit)
    A->>W: positions, decided by the agency's code
    W->>W: arbiter settles each point
```

Four independent origins, all static:

| Origin | What it is | Network |
|---|---|---|
| [soi-light-table.pages.dev](https://soi-light-table.pages.dev) | The light table | `soi` (agents: `soi_guide`, `term_reader`) |
| [sending-rules-vn.pages.dev](https://sending-rules-vn.pages.dev) | Rules desk for Vietnam, 8 rules, unofficial | `sending_rules_vn` |
| [receiving-rules-jp.pages.dev](https://receiving-rules-jp.pages.dev) | Rules desk for Japan, 12 rules, unofficial | `receiving_rules_jp` |
| [ben-moi-manpower-demo.pages.dev](https://ben-moi-manpower-demo.pages.dev) | A fictional agency, the counterparty in the sample | `ben_moi_manpower` |

Each site has its own link-preview card, drawn from the project's own data by `node tools/cards.mjs` (the rule counts, a quoted rule, the agency's two figures):

| | |
|---|---|
| <a href="https://soi-light-table.pages.dev"><img src="docs/media/social/soi.png" alt="Soi card: Is this contract safe to sign?"></a> | <a href="https://sending-rules-vn.pages.dev"><img src="docs/media/social/desk-vn.png" alt="Rules desk for Vietnam card"></a> |
| <a href="https://receiving-rules-jp.pages.dev"><img src="docs/media/social/desk-jp.png" alt="Rules desk for Japan card"></a> | <a href="https://ben-moi-manpower-demo.pages.dev"><img src="docs/media/social/agency.png" alt="Fictional agency card"></a> |

### What the model does, and what code does

| Step | Model | Code |
|---|---|---|
| Reading the contract | Finds the terms and cites the clause | Refuses any number not written in that clause, including amounts written in Vietnamese words |
| Asking a desk | Carries the request and the rule ids | Fetches the desk's published rules, rejects any id the desk does not publish |
| Comparing | Nothing | Arithmetic and lookups in [`checks.js`](sites/soi/js/checks.js) |
| Negotiating | Carries two lines between the sites | [`arbiter.js`](sites/soi/js/arbiter.js) settles every point |

### How it uses the specification

- **Portable networks.** Four data-only network files, built and checked with the organisers' `build_network.mjs`. The runtime is the agentify-website skill's copy, byte for byte.
- **Site actions with effects.** Six actions on Soi: one `read`, four `write`, one `irreversible` (erase), which asks for confirmation.
- **Peer loading with consent.** A closed peer policy, three allowed origins, and a consent card drawn by the page that shows the whole request.
- **Bridge reads.** Each desk shares `find_rules` with every site; the agency shares its advertised terms and its positions.
- **Pluggable inference.** With no key, the default router is the site's free reader (a real model behind a small proxy with a daily allowance). With a key, the page talks straight to the visitor's provider.
- **Fail closed.** An unreachable desk, a declined card, a request that still carries a private detail, an invented rule id: each stops that step and is shown as such.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/COMPLIANCE_MATRIX.md](docs/COMPLIANCE_MATRIX.md).

## Try it

**In the browser, no key, a little over a minute:**

<img src="docs/media/devpost/10-phone-vietnamese.png" alt="The first screen on a phone, in Vietnamese" width="240" align="right">

1. Open <https://soi-light-table.pages.dev> (on a phone too; **Tiếng Việt** switches the language).
2. Press and hold the lamp (or focus it and press Enter).
3. Read each card and press **Ask**. There are three.
4. Scroll the marked contract, then the **Before you sign** slip.
5. On the slip, press **Send the proposal** to see the negotiation.

If the day's free allowance is used up, the page says so and runs a labelled scripted demo instead.

**Your own contract:** press **Paste your own**. Paste text, or choose photos or a PDF and press **Read the pages into text**, then check the text against your paper. A photo cannot have names removed before it is read; the dialog says so.

**Your own model:** press **AI model**, add a key for any OpenAI-compatible provider that accepts browser calls, and save. The page then talks to your provider directly.

<br clear="right">

## Run it locally

Needs Node.js 22 or newer. No install step and no dependencies.

```shell
git clone https://github.com/duongnq2798/soi-light-table.git
cd soi-light-table
node tools/build.mjs local     # builds the four sites into dist/local, with the official checks
node tools/serve.mjs           # serves them on four local origins
```

Open <http://127.0.0.1:8080/>. Locally the default router is a scripted stand-in (no AI, no network), so the two samples run offline; everything else is the real runtime.

```shell
node --test "tests/*.test.mjs"            # 45 unit tests
node tools/build.mjs prod --check          # official build_network.mjs --check on all four networks
node tools/eval-reader.mjs --hard          # real-model reading evaluation (needs ANTHROPIC_API_KEY in .env)
node tools/eval-flow.mjs                   # real-model evaluation of the desk, agency and negotiation steps
node tools/cards.mjs                       # redraws the four link-preview cards (needs Chrome)
```

## Repository layout

```text
sites/soi/          the light table: page, agents, actions, checks, arbiter
sites/agency/       the fictional agency (counterparty)
desks/              the two desk definitions: rules quoted from public sources
kit/                Desk Kit: turns a desk definition into a callable agentic website
workers/soi-reader/ the site's free reader: a small proxy with a daily allowance
vendor/             the organisers' agentify-website skill and runtime, unchanged
tools/              build, local server, evaluations, screenshots, link cards, video tooling
tests/              unit tests and the hard contract corpus
docs/               research, architecture, security, compliance, test report, media
```

## What was measured

| What | Result |
|---|---|
| Official `build_network.mjs --check` | Passes for all four networks (one optional warning: no CRUSE block) |
| Official `check_partner.mjs` on the live network URLs | OK for all four |
| Unit tests | 45 of 45 |
| Real model in the browser, live sites, no key | Full run correct: 7 + 12 rules applied, 12 points on the slip, 21 model calls, 72.5 s |
| Reading, two Claude models, nine test contracts | 62 of 62 facts each, after two defects the evaluation found were fixed |
| Desk, agency and negotiation steps, two Claude models | All protocol checks pass; no private detail in any outgoing request |
| Photos and PDF | Three clean, generated pages copied out correctly |

Every row, with how it was run and what was not tested, is in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Shared with the community: Desk Kit

[Desk Kit](kit/README.md) turns one JSON file of sourced rules into a conforming agentic website: a page for people, the rules as data with CORS, a one-agent network, and a bridge read any site can call. Both desks in this project are generated by it.

```shell
node kit/create-desk.mjs my-desk.json --out out/my-desk
```

## Limits

- **Not legal advice.** Soi compares terms with rules that two unofficial, community-run desks quote from public sources. It never says a contract is legal or illegal.
- **The desks are unofficial.** Vietnamese legal texts were read in full on a commercial legal database, not on the official gazette. Each rule shows how it was checked.
- **The agency is fictional and static,** so its "lowest amount" in the negotiation is readable in its source, and the arbiter runs on the worker's page, not on neutral ground. The result is a record of positions, not a contract.
- **The evaluation contracts were written by the builder.** 62 of 62 means no known error remains, not real-world accuracy. No real paper contract has been tested yet.
- **A model can skip a clause.** The page catches invented numbers, not omissions. The worker should read the marked clauses.
- **One corridor.** Vietnam to Japan, technical intern training and specified skilled worker.

## Licence and credits

Apache-2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). The browser runtime in `vendor/agentify-website` is the Open Agentic Web project's copy of nsdeploy, Apache-2.0, unchanged (commit in `UPSTREAM_COMMIT`). Typefaces: Bricolage Grotesque, Be Vietnam Pro and Xanh Mono, under the SIL Open Font License.
