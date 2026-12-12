# Research

Research done on 2026-12-05. Sources are named with each item. Anything not opened
directly is labelled.

## 1. The competition

Source: https://cognizant-agenticweb.devpost.com/ and its Rules, Resources and Updates pages.

- **Name:** Open Agentic Web Challenge. Sponsor and administrator: Cognizant. Partners:
  Cognizant AI Lab, Mozilla, NANDA (MIT Media Lab), AWS, UT Austin School of Computing, AI Commons.
- **Submission period:** 11 Nov 2026 (8:00 pm PT) to 11 Jan 2027 (8:00 am PT).
  Judging: 11–18 Jan 2027. Winners announced on or around 19 Jan 2027.
- **Prizes:** first 5,000 USD + 1,500 USD Otari credits; second 3,000 USD + 750 USD Otari
  credits; third 2,000 USD + 500 USD Otari credits; an employee prize of 250 USD Otari credits.
  No tracks; a submission can win at most one prize. An entrant may submit more than once,
  if each submission is unique and substantially different (rules page, read 12 December).
- **Eligibility:** individuals at the age of majority, teams, organisations. Vietnam is not
  among the excluded jurisdictions.
- **Judges:** Babak Hodjat (Chief AI Officer, Cognizant), Ramesh Raskar (MIT, Project NANDA),
  Risto Miikkulainen (UT Austin).
- **Judging:** Stage one is pass/fail: is the project a conforming open agentic website?
  Stage two scores four equally weighted criteria: Technological Implementation, Design,
  Potential Impact, Quality of the Idea. Ties are broken in that order.
- **Spec version:** MVP Profile 0.2 or 0.3 (repo README FAQ: "the same apart from fixed
  links and typos"). The rules say the spec "as of the start of the Submission Period".

### What must be submitted

- The URL of a public open agentic website that contains: a conforming public `.json`
  file describing an agent network; a runtime that runs it in the browser; an interface
  for users or agents; optionally an interface to configure LLMs and keys. The network
  should interact with the website, optionally with other agentic websites, and/or be
  callable by them.
- A text description of features and functionality.
- A demo video: under two minutes, shows the project running in a browser, includes the
  entrant explaining the project, public on YouTube, no third-party trademarks or
  copyrighted music.
- One or more screenshots.
- If Otari is used: the Otari account e-mail, and a sentence or two on a problem met.
- Optional: tools or services built and shared with the community (counted under Potential Impact).
- The site must stay available free of charge until the judging period ends.

### Office-hour Q&A (24 Nov 2026, Devpost update)

- What matters most is usefulness: "Show a problem agents solve that the plain site can't."
- Judges look first at the submission text. An automated script filters invalid entries;
  automated tools may rank entries.
- The runtime and UI from the repo are not mandatory. "Many submissions share the same UI."
- Bring your own key is the model; judges pay for their own tokens. Sites should work
  with small models too.
- Synthetic data is acceptable; a real site with real users is better.
- Sites should stay live until one week after judging. Winners are expected to be
  announced at Davos.
- An official validation script is planned before the deadline.

## 2. Organizer intent

From the organizers' Substack, Cognizant AI Lab blog posts, worldwideagenticweb.org, the
agent-commerce-demo README and repository discussions (read by a research agent).

- People's agents "should work for you, not a platform". A business speaks through its
  own agent.
- Concern about concentration: platform deals deciding which businesses are found.
- Build on the existing web: static hosting, browsers, JSON, CORS.
- "Establishing an agent's identity doesn't automatically establish its authority."
- Hodjat's arbiter posts: models are sycophantic and should not set binding numbers.
  The model proposes, code decides.
- Raskar (MIT Sloan, July 2026): the agent economy needs market infrastructure: identity
  and discovery registries, trust, reputation, dispute and legal services.
- No organizer said they are tired of any category. Saturation is our own reading of the
  community list.
- Not accessed: the Devpost forum threads (bot check). Their answers on AI narration and
  on whether a public repository is required are unknown to us.

## 3. Technology findings

"Probed" means response headers were checked with curl by a research agent.

| Topic | Finding |
| --- | --- |
| NANDA Index | Public read API at `https://api.nandaindex.org` (`/api/v1/index`, `/resolve`, `/search`), no key, GETs echo the request Origin (probed). Registration needs an account and DNS or e-mail verification. No documented integration with the Open Agentic Web manifest. AgentFacts is a JSON Schema; no signing format in the repo. |
| Mozilla Otari | OpenAI-compatible, `https://api.otari.ai/api/v1` (EU: `https://eu.api.otari.ai/api/v1`). `Access-Control-Allow-Origin: *` (probed). "Connect with Otari" is OAuth with PKCE, no app registration. Default model in the examples: `alibaba/qwen3.8-flash`. |
| Other providers | OpenAI, OpenRouter and self-hosted LiteLLM allow browser calls per the repo's providers.md. Anthropic works with the runtime's opt-in header if the organisation allows it. |
| WebMCP | Chrome origin trial; API moved to `document.modelContext`; shape changes between milestones. Listed as future work in the repo. Not used in Soi. |
| Built-in AI | Chrome Prompt API is desktop only with heavy hardware needs; tool calling is behind a flag. WebLLM tool calling needs multi-GB models. Verdict: not realistic as the default keyless mode. |
| MCP | Streamable HTTP from a browser needs server CORS. Not used in Soi. |
| A2A Agent Card | Spec 1.0.0 at `/.well-known/agent-card.json`. The runtime does not read it; a static site has no real A2A endpoint. Not published. |
| Hosting | Cloudflare Pages: `_headers` file, one `*.pages.dev` origin per project. GitHub Pages gives one origin per account, so it cannot host several distinct origins. Chosen: Cloudflare Pages. |
| Runtime limits | Per visitor message: 4 partner calls, 1 per partner network, 24 agent calls, 90 s. Bridge handshake timeout 10 s, then a partner-window fallback. |

## 4. Legal facts for the Vietnam to Japan corridor

Verified by a research agent on 2026-12-05. Confidence labels are the agent's.
All English renderings of Vietnamese and Japanese text are ours, not official.

Three corrections to our first assumptions:

- **Law 69/2020/QH14 is amended by Law 22/2026/QH16**, in force 1 March 2027. The
  ceilings in Articles 23 and 25 are unchanged; the ministry's name changes.
- **Circular 21/2021's Japan fee table (Annex XI) was replaced by Circular 09/2026/TT-BNV**,
  in force 30 June 2026.
- **The Department of Overseas Labour Management (DOLAB) now sits under the Ministry of
  Home Affairs**, at dolab.moha.gov.vn.

### Vietnam (sending side)

Confidence for the legal texts: full text read on luatvietnam.vn, a commercial legal
database that reproduces the text. Not read on the government gazette.

| Rule | Source | Content |
| --- | --- | --- |
| Service charge ceiling | Law 69/2020/QH14, Art. 23(4)(a) | Not more than 1 month of contract wage per 12 months of work; not more than 3 months of wage for contracts of 36 months or more. |
| Collected only after signing | Art. 23(2)(c) | Only after the supply contract is approved and the worker's contract is signed. |
| No brokerage fee from workers | Art. 7(8) | "Thu tiền môi giới của người lao động." listed as a prohibited act. |
| No other security | Art. 7(10) | Any security measure other than the deposit and guarantee in the Law is prohibited. |
| Deposit | Art. 25; Decree 112/2021/ND-CP, Art. 29 and Annex II row 3 | Japan, all occupations: no deposit. Amending Decree 372/2025 was keyword-checked only. |
| Contract content | Art. 21(2) | The contract must state the service charge and other costs. |
| Japan programs | Circular 09/2026/TT-BNV, Annex XI | Technical intern (iii) and specified skilled workers who completed training (ii) or (iii): 0 dong. Engineers and specialists: 0.7 month per 12 months, at most 2 months. Technical interns (i) and (ii) are not listed, so the general ceiling applies (our reading). |
| DOLAB contact | dolab.moha.gov.vn footer (verified from primary) | Address, telephone and e-mail as printed. No number is labelled a hotline. |

Not verified: an explicit right to receive a copy of the contract. Not read: the
transition clause of Circular 09/2026 for contracts signed before 30 June 2026.

### Japan (receiving side)

Confidence: verified from the official English translations at japaneselawtranslation.go.jp.

| Rule | Source |
| --- | --- |
| No contract fixing penalties or damages | Technical Intern Training Act (Act No. 89 of 2016), Art. 47(1); Labor Standards Act (Act No. 49 of 1947), Art. 16 |
| No compulsory savings contract | TITA Art. 47(2); LSA Art. 18(1) |
| No retaining passports or residence cards | TITA Art. 48(1) |
| No improper restriction of going out or private life | TITA Art. 48(2) |
| Trainee may report breaches | TITA Art. 49(1) |
| No offsetting wages against advances | LSA Art. 17 |
| Wages paid in full, directly | LSA Art. 24(1) |
| 40 hours a week, 8 hours a day | LSA Art. 32 |
| Overtime premium at least 25 percent | LSA Art. 37(1) |

TITA Art. 47 binds supervising organisations; the employer is covered by LSA Art. 16 and 18.

Other verified items (from primary sources):

- Employment for Skill Development (育成就労) replaces technical intern training from
  1 April 2027 (Immigration Services Agency, Act No. 60 of 2024 and its Q&A).
- OTIT runs a free consultation line in Vietnamese, 0120-250-168, with a web form
  (support.otit.go.jp/soudan/vi/).

### International

- ILO General Principles and Operational Guidelines for Fair Recruitment (2016),
  Principle 7: "No recruitment fees or related costs should be charged to, or otherwise
  borne by, workers or jobseekers." (ILO page read through a summariser.)
- ILO C181 Art. 7(1): "Private employment agencies shall not charge directly or
  indirectly, in whole or in part, any fees or costs to workers." Ratification status of
  Japan and Vietnam was not checked. These two are not in a desk yet.

## 5. Statistics

| Statistic | Value | Source and year | Confidence |
| --- | --- | --- | --- |
| Foreign workers in Japan | 2,571,037 | MHLW, status at end of October 2025, released January 2026 | Verified from primary |
| Vietnamese workers in Japan | 605,906 (23.6%), the largest nationality | Same | Verified from primary |
| Average paid by Vietnamese technical interns to sending organisations or brokers before coming | 688,143 yen (n=659); all nationalities 542,311 yen | Immigration Services Agency survey, 26 July 2022 | Verified from a government copy (MAFF document) |
| Average debt of Vietnamese interns who borrowed | 674,480 yen (n=618) | Same | Same |
| Share of all interns who borrowed | about 55% | Same | Same. The Vietnam-only share (80.0%) was seen in a search snippet only: unverified, not used. |
| Vietnamese workers sent abroad in 2025 | 144,345; more than 64,600 to Japan | Vietnam Government news portal, 8 January 2026, citing DOLAB | Read through a summariser |
| International migrant workers | 167.7 million in 2022 (4.7% of the labour force) | ILO Global Estimates, 4th edition, December 2024 | ILO news page, through a summariser |

## 6. Exchange rate used in the page

1 JPY = 0.006222 USD = 162.246973 VND, read on 2026-12-05 from exchangerate-api.com
(open.er-api.com), base JPY. Stored in `sites/soi/js/samples.js` and shown next to every
converted figure.
