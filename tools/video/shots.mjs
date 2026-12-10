// The demo video's shots: what is said in each. Shared by narrate.mjs and record.mjs.
export const VOICE_ID = "cjVigY5qzO86Huf0OWal"; // ElevenLabs "Eric"
export const VOICE_MODEL = "eleven_v3";
export const SHOTS = [
  { id: "01-problem", say: "I'm a solo developer from Vietnam. Every year, tens of thousands of Vietnamese workers sign a contract to work in Japan. Many pay more than the law allows." },
  { id: "02-soi", say: "So I built Soi: hold it up to the light. Before any agent reads a contract, names and passport numbers are replaced with tags." },
  { id: "03-lamp", say: "I hold the lamp. An agent in my browser reads the terms with a real model, Claude Haiku. My code refuses any number that is not written in the contract." },
  { id: "04-desk-vn", say: "Then it asks another website: a rules desk for Vietnam. Before anything leaves, I see the address and the exact words it will send." },
  { id: "05-desk-jp", say: "A second desk answers for Japan. Each desk's agent runs here, in the worker's own browser." },
  { id: "06-agency", say: "Then it asks the agency's own assistant what a worker pays. It never sees the contract. It said three thousand six hundred dollars. The contract says six thousand three hundred." },
  { id: "07-notes", say: "Nine clauses differ from published rules. Every note shows the numbers and the rule's own words. The model only reads. My code does the checking." },
  { id: "08-slip", say: "The result is a page of questions to ask before signing, in Vietnamese, ready to print." },
  { id: "09-negotiate", say: "The worker can also ask the agency to change the contract. Their limit is never sent, only a sealed fingerprint. Code settles each point: seven agreed, two still open." },
  { id: "10-measured", say: "I also tested it in scripts outside the browser: two Claude models read nine test contracts I wrote, with all sixty-two facts correct." },
  { id: "11-desk-kit", say: "I built the desks with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you." },
];

// The entrant's own voice wins: demo/voice/<shot>.(wav|m4a|mp3) replaces demo/audio/<shot>.mp3.
// Paths are relative to the demo/ folder.
export function clipFor(id, exists) {
  for (const ext of ["wav", "m4a", "mp3"]) if (exists(`voice/${id}.${ext}`)) return `voice/${id}.${ext}`;
  return `audio/${id}.mp3`;
}
