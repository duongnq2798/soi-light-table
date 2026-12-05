# Product strategy

## Name

**Soi.** A Vietnamese verb: to hold something up to the light to look at it closely.
People say "soi hợp đồng" for going over a contract carefully. It is one syllable and is
said like "soy". The whole product follows that picture: a sheet on a light table, a
lamp you hold, and marks that appear where the light shows something.

## Positioning

**Expertise travels to your data; your data stays.**

Soi reads a work-abroad contract in the worker's own browser, asks independent rules
desks what the sending and receiving countries publish, and marks every term that
differs. The agency never learns the worker checked.

## The problem

- 605,906 Vietnamese people worked in Japan at the end of October 2025, the largest
  group among 2,571,037 foreign workers (MHLW, released January 2026).
- 144,345 Vietnamese workers went abroad in 2025, more than 64,600 of them to Japan
  (Vietnam Government news portal, January 2026, citing the overseas labour department).
- Vietnamese technical interns paid 688,143 yen on average to sending organisations or
  brokers before coming; those who borrowed owed 674,480 yen on average (Japan
  Immigration Services Agency survey, July 2022).
- Vietnam's law caps the service charge at three months of wage for a contract of 36
  months or more, lists brokerage fees charged to workers as a prohibited act, and sets
  no deposit for Japan. Japan's law does not allow fixed penalties, kept passports or
  compulsory savings. (Sources in [RESEARCH.md](RESEARCH.md).)

The rules exist and are public. The person who signs is the one least able to check
them: the contract is long, the rules are in two legal systems and two or three
languages, and the only party offering to explain is the one being paid.

A plain website cannot solve this. A rules page cannot read a contract. A comparison
site would need the contract uploaded, and would be paid by someone.

## Users

| Who | What they need |
| --- | --- |
| **The worker** (primary) | To know, before signing, which clauses to question and what to say. On a phone, in Vietnamese. |
| **The worker's family** (second reader) | They often borrow the money or hand over property papers. They did not choose the tool but live with the result. The printable "Before you sign" slip is written for them: plain questions, clause numbers, sources. |
| **Desk publishers** (adopters) | NGOs, unions, migrant support groups, schools, ministries. They hold the rules and want them used. Desk Kit lets them publish a desk from a JSON file. |
| **Other agentic websites** | Any site's agent can call a desk, or call Soi to learn what it checks. |

## Primary journey

1. Open Soi. A sample contract is on the table; the worker can paste their own.
2. Hold the lamp.
3. The agent reads the terms. Names and document numbers are replaced with tags first.
4. A card asks to contact the Vietnam desk and shows the exact request. Then the Japan
   desk. Then the agency's own assistant.
5. Clauses that differ from a published rule are marked, with the numbers and the rule's
   own words.
6. The slip lists the questions to ask before signing. Print it, save it, or erase everything.

## What makes it different

1. **Private cross-examination.** Under the spec, a peer's agents run in the caller's
   browser. The worker's agent can ask the agency's agent what it charges, and the
   agency's site sees only static file requests. The answer is then compared with the
   written contract.
2. **Code-verified rules.** A model relays only rule ids. The page fetches the desk's
   published rules itself, drops ids the desk does not publish, and does the arithmetic
   in code. Every number a model reports must be written in the clause it cites.
3. **Desks are an open ecosystem.** A desk is a static site. Anyone can publish one.
   Soi asks desks by URL; there is no registry and no account.
4. **A document, not a chat.** The agents mark the contract. The chat is in a drawer.

## Open-source contribution

**Desk Kit** (`kit/`): a command that turns a list of sourced rules into a conforming
open agentic website, with page, data file, one-agent network, shared read and hosting
headers. Documentation: [kit/README.md](../kit/README.md). Both live desks are its output.

Also reusable: `tools/serve.mjs`, a local server that applies a site's `_headers` file
the way the host will.

## Ecosystem strategy

- **Now:** two desks for one corridor, maintained in this repository.
- **Next:** more corridors and topics by adding desk files (for example fair-recruitment
  principles, other destination countries). Each is a JSON file and a deploy.
- **Then:** invite organisations that hold the rules to publish their own desks, so the
  word "unofficial" can go. Let a worker add a desk by URL at run time.
- **Discovery:** propose the four sites for the organizers' agentic websites list, and
  register with the NANDA Index. Neither is done yet.

No partnership exists today. None is claimed.

## Demo narrative

"Khoa is about to sign a three-year contract to work in Japan. He holds it up to the
light. His agent reads it in his browser, asks two independent desks what the law says,
and asks the agency's own assistant what it charges. Nine clauses differ from published
rules, and the agency's assistant quoted 3,600 dollars where the contract says 6,300.
The agency never knew he asked. He leaves with a page of questions."

## What Soi will not claim

- That a contract is legal or illegal.
- That "not found in this text" means safe.
- That the desks speak for any government.
- Any user numbers. There are none yet.
