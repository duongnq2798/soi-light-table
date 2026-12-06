// The demo video's shots: what is said in each. Shared by narrate.mjs and record.mjs.
export const VOICE_ID = "cjVigY5qzO86Huf0OWal"; // ElevenLabs "Eric"
export const VOICE_MODEL = "eleven_v3";
export const SHOTS = [
  { id: "01-problem", say: "I'm a solo developer from Vietnam. Every year, tens of thousands of Vietnamese workers sign a contract to work in Japan. Many pay more than the law allows." },
  { id: "02-soi", say: "So I built Soi. It means: hold it up to the light. Before any agent reads a contract, names and passport numbers are replaced." },
  { id: "03-lamp", say: "You hold the lamp, and an agent in your browser reads the terms. My code refuses any number that is not written in the contract." },
  { id: "04-desk-vn", say: "Then it asks another website: a rules desk for Vietnam. I made the card show the address and the exact words it will send, before anything leaves." },
  { id: "05-desk-jp", say: "A second desk answers for Japan. Each desk's agent runs here, in the worker's own browser." },
  { id: "06-agency", say: "Then it asks the agency's own assistant what a worker pays, and the agency never sees that question. It said three thousand six hundred dollars. The contract says six thousand three hundred." },
  { id: "07-notes", say: "Nine clauses differ from published rules. Every note shows the numbers and the rule's own words. The model only reads. My code does the checking." },
  { id: "08-slip", say: "The result is a page of questions to ask before signing, in Vietnamese, ready to print." },
  { id: "09-negotiate", say: "The worker can also ask the agency to change the contract. Their limit is never sent. Code settles each point: seven changes agreed, two still open." },
  { id: "10-measured", say: "I also tested it with real models, in scripts outside the browser: two Claude models read nine test contracts I wrote, with all sixty-two facts correct." },
  { id: "11-desk-kit", say: "I built the desks with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you." },
];
