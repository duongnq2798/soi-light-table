# Idea selection

Twelve concepts were considered. Scores are the builder's own judgement on a 1–10 scale,
made after the research in [RESEARCH.md](RESEARCH.md) and
[COMPETITIVE_ANALYSIS.md](COMPETITIVE_ANALYSIS.md). They are not measurements.

## Method

- The four official criteria are weighted equally, as in the rules: Technological
  Implementation (T), Design (D), Potential Impact (I), Quality of the Idea (Q).
- Solo feasibility (F) is a gate, not a score: a concept with F below 6 is dropped
  whatever its total, because one builder must ship it before 11 January 2027.
- Two questions from the organizers' office hour were asked of every concept: does an
  agent solve something the plain site cannot, and is the category already crowded?

## The concepts

1. **Contract check for migrant workers with independent rules desks (chosen).** A worker's
   contract is compared with rules published by sending-side and receiving-side desks, and
   with the agency's own agent.
2. **Fair-loan true-cost comparison.** The borrower's agent asks lenders' agents, recomputes
   the real cost in code and checks legal caps. Nobody pays a commission.
3. **EUDR coffee traceability chain.** Deforestation due-diligence evidence gathered across
   cooperative, processor and exporter sites.
4. **Remittance fee comparison.** Quotes from several providers' agents, compared by the
   sender's own agent.
5. **Group buying with an arbiter.** Small buyers pool demand; agents negotiate with
   suppliers through a deterministic arbiter.
6. **Scholarship eligibility matching.** A student's private profile stays local while
   university agents answer eligibility questions.
7. **Disaster relief matching.** Shelters and aid points publish needs; a coordinator matches them.
8. **Drop-in agent trace component.** An embeddable view of the runtime's execution stream.
9. **Portable worker reputation.** Past employers' sites confirm a worker's record.
10. **Customs desk for small exporters.** Steps and documents gathered from authority and
    carrier agents.
11. **Farm-gate sealed-bid price discovery.** A farmer's agent collects sealed bids from buyers.
12. **Self-redesigning page for accessibility.** Agents reshape the page from context and behaviour.

## Matrix

| # | Concept | T | D | I | Q | Total /40 | F (gate) | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Contract check with rules desks | 8 | 9 | 9 | 8 | **34** | 7 | Empty category; real rules; document surface |
| 2 | Fair-loan comparison | 8 | 8 | 8 | 8 | 32 | 7 | Strong; fictional lenders; legal caps vary by country |
| 3 | EUDR traceability | 8 | 6 | 8 | 6 | 28 | 4 | Same shape as Lot Trace Chain; heavy geodata |
| 4 | Remittance comparison | 6 | 7 | 7 | 5 | 25 | 8 | A plain comparison site already does this |
| 5 | Group buying with arbiter | 8 | 6 | 7 | 7 | 28 | 4 | Needs state across people; the tab-scoped runtime has none |
| 6 | Scholarship matching | 7 | 7 | 7 | 6 | 27 | 6 | Fictional universities; weak cross-site need |
| 7 | Disaster relief matching | 7 | 7 | 8 | 5 | 27 | 5 | Same shape as Second Helping; needs live data |
| 8 | Agent trace component | 8 | 7 | 6 | 6 | 27 | 8 | A tool for contestants; no end user |
| 9 | Portable worker reputation | 8 | 6 | 8 | 8 | 30 | 4 | Needs signing and real employers to mean anything |
| 10 | Exporter customs desk | 7 | 6 | 7 | 5 | 25 | 5 | Same shape as Ankommen; large legal surface |
| 11 | Farm-gate price discovery | 7 | 6 | 7 | 6 | 26 | 6 | Sealed-bid procurement is crowded |
| 12 | Self-redesigning page | 6 | 8 | 6 | 7 | 27 | 6 | Hard to show a real problem solved |

## Why concept 1 won

- **It needs the open web.** The answer depends on two independent rule publishers and
  on the counterparty's own agent. No single site should hold all three.
- **It uses a property of the spec that is easy to miss.** A peer's network runs in the
  caller's browser. So a worker can question the agency's agent, and the agency's site
  never sees the question.
- **The model is needed, and bounded.** Contracts are prose in another language, so a
  model has to read them. Everything after the reading is code: the page checks each
  number against the clause, and the comparison is arithmetic.
- **A real audience with sourced numbers.** 605,906 Vietnamese workers in Japan (MHLW,
  October 2025). Vietnamese technical interns paid 688,143 yen on average before coming
  (Immigration Services Agency, 2022).
- **The builder is in Vietnam** and can write for Vietnamese readers first.
- **The category is empty** in the community list.
- **The contribution falls out of the product.** The desks had to be built anyway; the
  generator that builds them is Desk Kit.

## Why the runners-up lost

- **Fair-loan comparison (32).** Close. It shares the private-questioning property. It
  lost on evidence: usable legal caps differ by jurisdiction and lender data would be
  entirely invented, while the labour corridor has two clear bodies of published rules.
- **Portable reputation (30).** Fails the feasibility gate. Without signatures and real
  employers it would be a mock-up.
- **EUDR chain and group buying (28).** Both fail the gate, and both repeat shapes
  already in the list.
- **Trace component (27).** Useful to contestants, but the organizers asked for
  usefulness to people, not to other entries.

## Risks accepted with the choice

- Legal content must be exact. Mitigation: every rule is a verbatim quote with a link and
  a check status; the desks are labelled unofficial; the page never says "legal" or "illegal".
- The hub-and-desks pattern exists in other entries. Mitigation: the document surface, the
  counterparty cross-check and the kit.
- The sample agency and contracts are fictional. Stated on every page that shows them.
