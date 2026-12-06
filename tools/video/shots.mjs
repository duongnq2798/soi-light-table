// The demo video's shots: what is said in each. Shared by narrate.mjs and record.mjs.
export const VOICE_ID = "cjVigY5qzO86Huf0OWal"; // ElevenLabs "Eric"
export const VOICE_MODEL = "eleven_v3";
export const SHOTS = [
  { id: "01-problem", say: "Tens of thousands of Vietnamese workers sign a contract to work in Japan each year. Many pay more than the law allows. Who checks the contract?" },
  { id: "02-soi", say: "This is Soi: hold it up to the light. Names and passport numbers are replaced before any agent reads this sample contract." },
  { id: "03-lamp", say: "I hold the lamp. An agent in my browser reads the terms. The page refuses any number not written in the contract." },
  { id: "04-desk-vn", say: "Now it wants to ask another website: a rules desk for Vietnam. I see the address and the exact words it will send. I say yes." },
  { id: "05-desk-jp", say: "The same for a second desk, for Japan. Each desk's agent runs here, in my browser." },
  { id: "06-agency", say: "Last, it asks the agency's own assistant what a worker pays. The agency never sees my question. It said three thousand six hundred dollars. The contract says six thousand three hundred." },
  { id: "07-notes", say: "Nine clauses differ from published rules. Each note shows the numbers and the rule's own words. The model reads. Code checks." },
  { id: "08-slip", say: "Then a page of questions to ask before signing, in Vietnamese, ready to print." },
  { id: "09-negotiate", say: "Now I ask the agency to change the contract. The card shows the exact proposal; my limit is not sent. Code settles each point: seven changes agreed, two still open." },
  { id: "10-measured", say: "With real models, in test scripts outside the browser, two Claude models read nine test contracts I wrote with all sixty-two facts correct." },
  { id: "11-desk-kit", say: "The desks are built with Desk Kit, my open-source tool. Anyone who can quote a rule can publish one. Thank you." },
];
