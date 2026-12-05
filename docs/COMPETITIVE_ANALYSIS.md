# Competitive analysis

Basis: the community list `docs/agentic_websites.md` in the organizers' repository
(79 rows, about 60 distinct projects, read 2026-12-05) and a survey of 20 entries by a
research agent. The survey fetched HTML, CSS and manifests; nothing was rendered in a
browser, so design scores (1–5) are judged from markup and are our opinion.

## The 20 entries surveyed

| Site | What it does | UI | Design | Keyless | Origins | Weakest point |
| --- | --- | --- | --- | --- | --- | --- |
| Second Helping | Plans surplus-food pickups from 3 shop feeds | Stock chat + form | 2 | Yes | 4 | Thin styling, fictional town |
| One Notice | Change of address to 3 organisations, with receipts | Custom flow, stock chat inside | 3.5 | Yes (scripted) | 4 | Invented organisations |
| Overlap | Yes/no availability between personal pages | Profile + stock chat | 3 | Yes | 3 | Scheduling is a solved problem |
| CommonTable | Checks a debt-restructuring term against parties' quotes | React SPA | 3.5 | Replay only | 5 | Tiny audience |
| Ankommen | Orders German arrival steps, asks 4 office guides | Custom board + stock chat | 4 | No | 5 | Key needed for the core |
| Lot Trace Chain | Traces a quality claim through 3 suppliers | Graph + stock chat | 2.5 | No | 4 | Key only, fictional data |
| OpenRFQ | Sealed RFQ to 3 suppliers, one rogue | Stepper + stock chat | 3 | Yes | 4 | Dense; crowded category |
| Face Value | Resale price against organiser's cap | Stock chat + form | 2.5 | Yes | 4 | One lookup |
| Lantern Lane | Food-crawl planner asking stall agents | Map + stock chat | 2.5 | Yes (slow) | 2 | Slow, fictional market |
| Holovessel | Astrolabe UI over sky data and a map of listed sites | Fully bespoke | 4 | Yes | 2 | Unclear whose problem |
| Gatehouse | Crawl, 14-check passport, pinning | Tables + stock chat | 3.5 | Checks yes | 1 | One of about 18 trust tools |
| Pinned | Lock file and change feed for networks | Tables + stock chat | 2.5 | Yes | 1 | Very long landing page |
| Rayo | Ranked search over networks | Next app + stock chat | 3.5 | Search yes | 1 | Third directory |
| Agent Atlas | Directory and conformance check | Stock chat + form | 3 | Checks yes | 1 | Same space as Rayo, Gatehouse |
| Petri | Benchmarks other sites' agents | Custom dashboard | 3.5 | Yes | 1 | Audience is other contestants |
| Speciate | Evolves prompt variants per model | Lab form + stock chat | 2 | Yes (scripted) | 1 | No end user |
| FlightRights | Passenger compensation calculator + evidence peer | Calculator + stock chat | 2.5 | Yes | 2 | Jargon; calculators exist |
| Retrofit | Scores a site and generates an agent | Custom product | 4 | Yes | 2 | Still a meta tool |
| Kasirku | Real Indonesian shop: catalogue, cart, order | Storefront + stock chat | 3 | Storefront yes | 1 | Agent adds little; one origin |
| Harborlight | Fictional library of things + repair café | Reference clone | 1.5 | No | 2 | Template with new nouns |

Headline: 16 of the 20 embed the reference chat skeleton.

## Saturation by category (whole list)

| Category | Projects |
| --- | --- |
| The agentic web inspecting itself: validators, trust checkers, directories, red-team tools | 18, plus about 5 partial |
| Developer and FinOps tools | 6 |
| Civic and life admin | 5 |
| Procurement and supply chain | 4 |
| Recalls and hazards | 4 |
| Web3 trust | 4 |
| Travel | 3 |
| Contest meta | 3 |
| Health and pharma | 2 |
| Translation | 2 |

The dominant pattern, in at least ten entries: a hub plus 3–4 fictional partner origins,
a consent card and a SHA-256 receipt, described as "code decides, model explains".

## Gaps

- **Problem spaces with no entry:** labour and migrant workers, education, journalism,
  small-business back office, agriculture, housing, caregiving, personal finance and
  remittances, community organising.
- **Geography:** at least six Vietnamese builders, none building for Vietnam. South-East
  Asia appears only through two Indonesian entries.
- **Interaction shape:** almost everything is a chat panel beside a form. Few entries let
  agents drive a purpose-built object.
- **Real stakes:** one real business (Kasirku). Most writes are "demo, nothing is sent".

## What Soi does differently

| Point | Soi |
| --- | --- |
| Problem space | Labour migration, Vietnam to Japan. Not represented in the list. |
| Main surface | A contract sheet with margin notes. The agents mark the document; the chat sits in a closed developer drawer. |
| What the open web adds | The check needs two independent rule publishers plus the counterparty's own agent. No single site holds all three. |
| Privacy property used | A peer's agent runs in the caller's browser, so the agency's site never sees the question. |
| Rules | Real rules, quoted word for word with links and a check status. Not invented partner data. |
| Verification | The page keeps only rule ids the desk publishes, and only numbers written in the cited clause. |
| First result without a key | Yes, with a labelled scripted demo. |
| Output | A slip of questions to ask before signing, printable, in Vietnamese or English. |
| Community tool | Desk Kit: publish a rules desk from a JSON file. |

Honest overlap: Ankommen (office guides, cited sources) and CommonTable (verbatim-quote
checks by code) use related patterns. Soi's hub-and-desks shape is not new. The domain,
the document surface, the cross-check of the counterparty and the kit are what differ.

## Peers worth calling later

All serve their network JSON with CORS (checked by the research agent). Soi does not call
them today.

- Rayo (discovery): `https://akshit9162.github.io/rayo/rayo.network.json`
- Ankommen registration guide (same rules-desk shape): `https://ankommen-registration.pages.dev/registration_desk.network.json`
- Overlap (person-to-person primitive): `https://overlap-ana.vercel.app/overlap_pass.network.json`
- Recalled?: `https://chen931222.github.io/recalled/recall_check.network.json`

Avoid: Deadline Desk's and Spare Hours' Vercel URLs returned HTTP 402 when checked.
