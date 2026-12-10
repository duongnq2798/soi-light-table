# Demo video script

This is the script for recording the screen by hand. The scripted route, with your voice
recorded first and the picture recorded to fit it, is in `VOICE_RECORDING.md`; both use the
same lines.

Target length: 1 minute 56 seconds. The rules say under 2 minutes, in a browser, with the
entrant explaining. Speak the lines yourself. The lines are short on purpose. About 250
words in total. There are four seconds of margin, so cut waiting time in editing and do
not add words.

## Before recording

- Use Chrome in a normal window, about 1440×900, zoom 100%. Keep the tab visible the
  whole time (a hidden tab makes the desks answer slowly).
- Open https://soi-light-table.pages.dev and run the check once, including "Ask the
  agency to change the contract", then reload. This warms the caches so the recorded run
  is fast. If the negotiation does not end with "7 changes agreed, 2 still open", stop
  and find out why before recording. A full run takes a little over a minute, because
  a real model reads the contract through the site's reader; cut the waiting in editing.
- Check the line under the lamp. It should say the contract was read by a real model
  paid for by this site. If it says "Scripted demo, no AI", the daily allowance is used
  up: record the next day, or say on camera that this run is the scripted demo.
- Leave the limit field at its default (the published ceiling).
- Switch the page to English. Close other tabs and hide bookmarks.
- Have a second tab ready on https://sending-rules-vn.pages.dev.
- Practise the lamp: press and hold for about one second.

## Shots

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:11 | The first screen. The headline "Is this contract safe to sign?" and the lamp. | "I'm a solo developer from Vietnam. Every year, tens of thousands of Vietnamese workers sign a contract to work in Japan. Many pay more than the law allows." |
| 0:11–0:20 | Scroll a little to show the sample contract on the sheet. Point at the line about names being replaced. | "So I built Soi: hold it up to the light. Before any agent reads a contract, names and passport numbers are replaced with tags." |
| 0:20–0:29 | Scroll up. Press and hold the lamp. The first step lights up. | "I hold the lamp. An agent in my browser reads the terms with a real model, Claude Haiku. My code refuses any number that is not written in the contract." |
| 0:29–0:41 | The first consent card. Move the pointer over the host name and the request text. Press "Ask". | "Then it asks another website: a rules desk for Vietnam. Before anything leaves, I see the address and the exact words it will send." |
| 0:41–0:48 | The second card. Press "Ask". The light passes down the sheet; marks appear. | "A second desk answers for Japan. Each desk's agent runs here, in the worker's own browser." |
| 0:48–1:01 | The third card (the agency). Press "Ask". Then scroll to clause 6 with its two notes. | "Then it asks the agency's own assistant what a worker pays. It never sees the contract. It said three thousand six hundred dollars. The contract says six thousand three hundred." |
| 1:01–1:11 | Scroll slowly down the marked clauses. Open one "The rule's own words and source". | "Nine clauses differ from published rules. Every note shows the numbers and the rule's own words. The model only reads. My code does the checking." |
| 1:11–1:18 | Scroll to the "Before you sign" slip. Switch the language to Tiếng Việt for two seconds, then back to English. | "The result is a page of questions to ask before signing, in Vietnamese, ready to print." |
| 1:18–1:33 | On the slip, press "Send the proposal for 9 points". The consent card appears: move the pointer along the proposal line (it starts with PROPOSAL). Press "Ask". The heading changes to "7 changes agreed, 2 still open". | "The worker can also ask the agency to change the contract. Their limit is never sent, only a sealed fingerprint. Code settles each point: seven agreed, two still open." |
| 1:33–1:44 | Stay on the outcome. Scroll once over the agreed and open points, down to "How your limit was sealed". | "I also tested it in scripts outside the browser: two Claude models read nine test contracts I wrote, with all sixty-two facts correct." |
| 1:44–1:56 | Switch to the rules desk tab. Scroll its rules once. | "I built the desks with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you." |

What was cut to make room: the opening and the two desk cards are shorter, the
marked-clauses and slip shots lost about ten seconds between them, and the closing line
lost its last clause.

## If a step is slow

- Keep talking through the line; the lamp next to each party shows it is working.
- If a card says a desk "did not answer inside this page", press "Skip it", then
  "Ask again". Or stop and record again after one more warm-up run.
- You may cut waiting time in editing. Do not speed up or fake any screen.

## Checklist

- [ ] Under 2:00.
- [ ] The project is shown running in a web browser.
- [ ] My own voice explains it. No AI-generated voice.
- [ ] No music. No third-party logos or trademarks on screen (hide the bookmarks bar and
      other tabs).
- [ ] The sample contract's "fictional sample" line is visible at least once.
- [ ] I say nothing that the page does not do: no "legal" or "illegal", no user numbers.
- [ ] Shot 3 says a real model (Claude Haiku) reads. If the recorded run fell back to the
      scripted demo, record again the next day; do not keep that line over a scripted run.
- [ ] What I say about the model matches the line under the lamp in the recorded run:
      the site's reader (a real model) or the scripted demo. The "sixty-two facts"
      measurement was made with scripts, and I say so.
- [ ] I do not call the negotiation result a contract or a deal that binds anyone. It is
      a record of positions with a fictional agency.
- [ ] Uploaded to YouTube as Public.
- [ ] The link is on the Devpost form and in `docs/SUBMISSION.md`.
- [ ] English narration. If any Vietnamese is spoken, add English subtitles.

## Numbers used in the narration

- "Tens of thousands": more than 64,600 Vietnamese workers went to Japan in 2025
  (Vietnam Government news portal, January 2026).
- "Nine clauses" and "3,600 against 6,300 dollars": what the page shows for the first
  sample. Check them on screen before recording; if the page shows different numbers,
  say the numbers on the page.
- "Seven changes agreed, two still open": the outcome heading for the first sample, 9
  points proposed (observed in a local run). The two open points are the passport kept
  by someone else and compulsory savings; the agency refused them. With the default
  limit the service charge line shows 520,000 yen.
- "Two Claude models", "nine test contracts", "sixty-two facts": `claude-haiku-5-5` and
  `claude-sonnet-5-5` each recorded 62 of 62 facts on 9 fictional contracts written by
  the builder (`tools/eval-reader.mjs --hard`, results in `docs/reader-eval-hard.json`).
  Say "test contracts I wrote", not "real contracts".
