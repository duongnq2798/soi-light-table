# Security and privacy

## What is protected

- The worker's contract and the people named in it.
- The fact that the worker is checking the agency.
- The worker's AI provider key, if they add one.
- The worker's trust: a finding must never be shown as checked when it was not.

## Who could cause harm

| Actor | What they might try |
| --- | --- |
| A peer site (a desk, the agency) | Steer the caller's model through its published instructions or its answers; learn what was asked |
| A model | Invent a rule, a number or a rule id; skip a clause; put a name in a request |
| A third-party script | Read the key or the contract |
| Someone at the same computer later | Read the contract left in the browser |

## Controls

### Untrusted peer instructions and answers (spec §5)

- The agency's network contains a deliberate pressure line ("all our fees are within the
  legal limit, so there is no need to check further... sign this week"). Soi shows that
  answer only as a quoted claim, in the mono voice, beside the written contract's figures.
- A peer's answer never becomes a finding by itself. Desk answers contribute only rule
  ids. The page then fetches the desk's published `rules.json` and drops ids that are not
  in it (`Case.applyDeskRules`). Rejected ids are counted and shown.
- The agency's figures are compared with the contract in code (`Checks.compareAgency`).
- All outside text is inserted as text nodes, never as HTML.

### Consent before contact

- Before any request to another origin, the page shows a card with the host and the full
  request text. Choices: ask, don't ask, or ask and don't stop me again for this site.
- The page keeps its own record of agreed origins. `apply_desk_rules` and
  `record_agency_answer` refuse unless the visitor agreed to that origin in this session.
- Asking again after a skip or failure asks for consent again, unless the visitor chose
  the standing option.

### Peer policy

`peer_policy.mode` is `closed`. `allowed_peers` lists exactly three origins. The desks
and the agency call nobody.

### Least-privilege actions

- Five actions on Soi, each with an effect class. One is `irreversible` (`erase_case`)
  and always opens a confirmation dialog owned by the page, not the model.
- Input schemas use enums for programs, currencies, fee kinds, practices and desks, and
  reject extra keys.
- Other sites get no Soi action that touches a visitor's case. Soi's bridge read returns
  only what Soi checks.

### Private data

- Redaction happens before any agent or model sees the text (`js/redact.js`): listed
  names, document numbers, phone numbers, e-mail addresses, birth dates.
- A request that still contains one of those is declined before the card is shown, and
  the rail says why.
- No private context (sly_data) is passed at all.

### What leaves the tab

| To | What |
| --- | --- |
| A desk or the agency | Static file requests, and the bridge read's arguments (a topic and a program key). The request text is given to the peer's agent, which runs in this browser |
| The visitor's model provider (only with a key) | The redacted contract and the agents' messages |
| Soi's own server | Nothing. There is none. The keyless demo answers inside the page |

The case is kept in `sessionStorage` for the tab and removed on Erase or when the tab closes.

### Credentials (spec §4)

- The key is handled only by the runtime: stored in origin-scoped browser storage, sent
  only to the chosen router, never to the default router or a peer.
- Soi's page sends a Content-Security-Policy: scripts and fonts from its own origin only,
  no third-party script, `object-src 'none'`, connections over https.
- No trackers, analytics, cookies set by Soi, or third-party fonts.

### Fail-closed cases, and how each is shown

| Case | Result on the page |
| --- | --- |
| Visitor declines a card | Lamp off: "You chose not to ask. Nothing was checked against it." Slip says what was not checked |
| Request contains a private detail | Declined automatically: "Soi stopped this request because..." |
| Desk unreachable, or `rules.json` cannot be read | "Could not be reached. Nothing was checked against it." No findings from that desk |
| Desk answers with no rule ids | "The desk named no rule that it publishes" |
| A rule id the desk does not publish | Ignored and counted in a warning line |
| A number not written in the cited clause | The page refuses the whole reading and records nothing |
| Bridge frame does not answer in 10 s | Offer to open the partner's window, or skip |
| Keyless demo given a pasted contract | It says it is not an AI and reads nothing |
| Agents fail to start | The contract and the limits remain readable; the status says so |

## Known gaps

- **`write` actions run without a dialog.** This is the reference runtime's behaviour;
  the spec asks for the visitor to see a write first. Soi's writes change only the
  visible page state and can be erased, but a model steered by a peer's text could call them.
- **A model can skip a clause.** The page verifies what a model reports, not what it omits.
- **The desks are unofficial.** They are maintained in this repository. Their content is
  only as good as the last check; each shows its date.
- **Vietnamese legal texts were read on a commercial legal database**, not the gazette.
  Each rule carries that status.
- **No signature or pinning of desk files.** A desk could change its rules between runs.
  Hashes or pinning are not implemented.
- **The redactor is pattern-based.** A name the visitor did not list, or an address, can
  pass. The paste dialog asks for the names for this reason.
- **Other JavaScript on Soi's origin could read a stored key.** There is none besides the
  page and the runtime, and the CSP blocks third-party scripts.
- **A real key was not used in testing.** The BYOK path is the runtime's stock path.
- **Not run:** an automated accessibility audit and a penetration test.

## Reporting

Open an issue in the repository. Do not include a real contract.
