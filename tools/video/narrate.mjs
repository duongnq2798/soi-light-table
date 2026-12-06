#!/usr/bin/env node
// Generates one narration clip per shot with ElevenLabs text-to-speech.
//   ELEVENLABS_API_KEY=... node tools/video/narrate.mjs      writes demo/audio/<shot>.mp3
// The key comes from the environment and is never written anywhere.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { SHOTS, VOICE_ID, VOICE_MODEL } from "./shots.mjs";
const key = process.env.ELEVENLABS_API_KEY;
if (!key) { console.error("Set ELEVENLABS_API_KEY."); process.exit(2); }
const out = new URL("../../demo/audio/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const shot of SHOTS) {
  const file = new URL(`${shot.id}.mp3`, out);
  if (existsSync(file) && !process.argv.includes("--force")) { console.log(`${shot.id}: kept`); continue; }
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text: shot.say, model_id: VOICE_MODEL }),
  });
  if (!response.ok) { console.error(`${shot.id}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`); process.exit(1); }
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  console.log(`${shot.id}: written`);
}
