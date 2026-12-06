| `11-desk-kit` | about 8 s | I built the desks with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you. || `10-measured` | about 9 s | I also tested it with real models, in scripts outside the browser: two Claude models read nine test contracts I wrote, with all sixty-two facts correct. || `09-negotiate` | about 9 s | The worker can also ask the agency to change the contract. Their limit is never sent. Code settles each point: seven changes agreed, two still open. || `08-slip` | about 6 s | The result is a page of questions to ask before signing, in Vietnamese, ready to print. || `07-notes` | about 9 s | Nine clauses differ from published rules. Every note shows the numbers and the rule's own words. The model only reads. My code does the checking. || `06-agency` | about 12 s | Then it asks the agency's own assistant what a worker pays, and the agency never sees that question. It said three thousand six hundred dollars. The contract says six thousand three hundred. || `05-desk-jp` | about 6 s | A second desk answers for Japan. Each desk's agent runs here, in the worker's own browser. || `04-desk-vn` | about 10 s | Then it asks another website: a rules desk for Vietnam. I made the card show the address and the exact words it will send, before anything leaves. || `03-lamp` | about 9 s | You hold the lamp, and an agent in your browser reads the terms. My code refuses any number that is not written in the contract. || `02-soi` | about 9 s | So I built Soi. It means: hold it up to the light. Before any agent reads a contract, names and passport numbers are replaced. || `01-problem` | about 10 s | I'm a solo developer from Vietnam. Every year, tens of thousands of Vietnamese workers sign a contract to work in Japan. Many pay more than the law allows. |# Recording your own narration

The picture is already recorded. You only record your voice, one short file per shot,
and the assembler fits each shot to your clip.

## Steps

1. Record each line below as its own file, with any recorder (the Windows "Sound
   Recorder" app or a phone both work). Read at a calm pace; a second take is normal.
2. Save the files in `demo/voice/` with exactly these names. `.wav`, `.m4a` and `.mp3`
   all work, for example `demo/voice/01-problem.m4a`.
3. Run `node tools/video/assemble.mjs`. It writes `demo/soi-demo.mp4` and prints the
   length of each clip and the total.

A shot with no file of yours keeps the generated clip in `demo/audio/`, so you can replace
them one at a time. Before you upload, make sure all eleven come from `demo/voice/`: the
last lines the assembler prints show which file each shot used.

## What to keep in mind

- The whole video must stay under 2:00. The eleven clips may add up to about 110 seconds;
  the assembler warns if the total reaches two minutes.
- The footage is sped up or slowed down to match your clip. A clip much longer than the
  guide time below makes its shot visibly slow; aim within about 2 seconds of the guide.
- Loudness is evened out for you. A quiet room matters more than the microphone.
- Leave no long silence at the start or end of a file: trim it, or start speaking right
  after you press record.

## The lines

They are written in the first person, as the person who built Soi explaining it. Add your name to the first line if you like ("I'm ..., a solo developer from Vietnam").

| File name | Guide time | Say |
| --- | --- | --- |
| `01-problem` | 9.6 s | Tens of thousands of Vietnamese workers sign a contract to work in Japan each year. Many pay more than the law allows. Who checks the contract? |
| `02-soi` | 6.9 s | This is Soi: hold it up to the light. Names and passport numbers are replaced before any agent reads this sample contract. |
| `03-lamp` | 7.9 s | I hold the lamp. An agent in my browser reads the terms. The page refuses any number not written in the contract. |
| `04-desk-vn` | 8.9 s | Now it wants to ask another website: a rules desk for Vietnam. I see the address and the exact words it will send. I say yes. |
| `05-desk-jp` | 5.8 s | The same for a second desk, for Japan. Each desk's agent runs here, in my browser. |
| `06-agency` | 12.5 s | Last, it asks the agency's own assistant what a worker pays. The agency never sees my question. It said three thousand six hundred dollars. The contract says six thousand three hundred. |
| `07-notes` | 8.8 s | Nine clauses differ from published rules. Each note shows the numbers and the rule's own words. The model reads. Code checks. |
| `08-slip` | 4.8 s | Then a page of questions to ask before signing, in Vietnamese, ready to print. |
| `09-negotiate` | 12.1 s | Now I ask the agency to change the contract. The card shows the exact proposal; my limit is not sent. Code settles each point: seven changes agreed, two still open. |
| `10-measured` | 9.7 s | With real models, in test scripts outside the browser, two Claude models read nine test contracts I wrote with all sixty-two facts correct. |
| `11-desk-kit` | 6.8 s | The desks are built with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you. |

You may change the wording, as long as it stays true to what is on screen in that shot.
The lines also live in `tools/video/shots.mjs`.
