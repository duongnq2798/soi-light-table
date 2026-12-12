#!/usr/bin/env node
// Splits one recording of all eleven lines into the eleven clips the video needs.
//
//   node tools/video/split.mjs                 reads demo/voice/take.(wav|m4a|mp3)
//   node tools/video/split.mjs my-take.m4a     reads that file instead
//   options: --out <folder> (default demo/voice/), --force (replace clips already there)
//
// Read the lines in order, with a pause of about two seconds between them. The pauses are
// found with ffmpeg's silencedetect; the script tries a few thresholds and keeps the one
// that gives exactly eleven pieces of speech, so a breath or a short pause inside a line
// does not split it. Each clip keeps a little air before and after the words.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOTS } from "./shots.mjs";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--out");
const out = resolve(option("--out") || join(ROOT, "demo", "voice"));
const input = positional[0]
  ? resolve(positional[0])
  : ["wav", "m4a", "mp3"].map((ext) => join(ROOT, "demo", "voice", `take.${ext}`)).find(existsSync);
if (!input || !existsSync(input)) {
  console.error("No recording found. Save it as demo/voice/take.m4a (or .wav, .mp3), or pass its path.");
  process.exit(2);
}

const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", input]).toString().trim());

/** Pieces of speech between the silences ffmpeg reported. */
function pieces(log) {
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const found = [];
  let from = 0;
  starts.forEach((start, i) => {
    if (start - from > 0.6) found.push({ from, to: start });
    from = ends[i] ?? duration;
  });
  if (duration - from > 0.6) found.push({ from, to: duration });
  return found;
}

// silencedetect reports on stderr.
function detect(noise, min) {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", input, "-af", `silencedetect=noise=${noise}dB:d=${min}`, "-f", "null", "-"], { encoding: "utf8" });
  return run.stderr || "";
}

const tried = [];
let chosen = null;
search: for (const min of [2.0, 1.7, 1.4, 1.2, 1.0, 0.8, 0.65, 2.5]) {
  for (const noise of [-35, -30, -40, -45]) {
    const found = pieces(detect(noise, min));
    tried.push(`${noise} dB, ${min} s: ${found.length}`);
    if (found.length === SHOTS.length) { chosen = { noise, min, found }; break search; }
  }
}
if (!chosen) {
  console.error(`Could not find exactly ${SHOTS.length} lines in ${input}. Pieces found at each setting:\n  ${tried.join("\n  ")}`);
  console.error("Record again with a clear pause (about two seconds) between lines and no long pause inside a line.");
  process.exit(1);
}

mkdirSync(out, { recursive: true });
const AIR = 0.15;
let total = 0;
console.log(`${input}: ${duration.toFixed(1)} s, split at silences of ${chosen.min} s below ${chosen.noise} dB`);
chosen.found.forEach((piece, i) => {
  const file = join(out, `${SHOTS[i].id}.wav`);
  if (existsSync(file) && !flag("--force")) { console.error(`${file} already exists. Use --force to replace it.`); process.exit(1); }
  const from = Math.max(0, piece.from - AIR);
  const to = Math.min(duration, piece.to + AIR);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", from.toFixed(3), "-to", to.toFixed(3), "-i", input, "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", file]);
  total += to - from;
  console.log(`  ${SHOTS[i].id}.wav  ${(to - from).toFixed(1)} s   "${SHOTS[i].say.slice(0, 48)}…"`);
});
console.log(`Total ${total.toFixed(1)} s of speech (the video stays under 2:00 if this is under about 110 s).`);
console.log("Listen to two or three clips: each should start with the words shown beside it.");
