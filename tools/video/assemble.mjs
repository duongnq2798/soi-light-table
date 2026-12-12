#!/usr/bin/env node
// Builds the demo video from the recorded frames and the narration clips. No music: the
// rules forbid copyrighted music, and the narration carries the video.
//
//   node tools/video/assemble.mjs        writes demo/soi-demo.mp4
//
// Each shot is cut to the length of its narration. A shot that took longer on screen
// (waiting for another site to answer) is played faster and labelled "sped up".
// A bar at the top shows the address of the site on screen: the recording is of a
// headless browser, which has no address bar of its own. English subtitles of the
// narration run along the bottom (tools/video/shots.mjs has the words), so the video can
// be followed without the sound; the label of what a shot shows sits at the top.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { clipFor as pickClip, SHOTS } from "./shots.mjs";

const demo = new URL("../../demo/", import.meta.url);
const path = (name) => fileURLToPath(new URL(name, demo));
const timeline = JSON.parse(readFileSync(new URL("timeline.json", demo), "utf8"));
const PAD = 0.35; // seconds of quiet after each narration clip (the clips keep a little air of their own)

// The entrant's own voice wins: demo/voice/<shot>.(wav|m4a|mp3) replaces demo/audio/<shot>.mp3.
const clipFor = (id) => pickClip(id, (name) => existsSync(new URL(name, demo)));
const seconds = (name) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path(name)]).toString().trim());
const FONT = "C\\:/Windows/Fonts/segoeui.ttf";
const BAR = 48;
const BOLD = "C\\:/Windows/Fonts/seguisb.ttf";

// What each shot is showing, as a caption along the bottom.
const CAPTIONS = {
  "02-soi": "Names and document numbers are replaced before any model reads the text",
  "03-lamp": "Hold the lamp. An agent in this browser reads the contract",
  "04-desk-vn": "Consent card. The exact request, before any contact with another site",
  "05-desk-jp": "A second rules desk, on another origin",
  "06-agency": "The agency assistant, checked against the written contract",
  "07-notes": "Code compares each term with the words of the rule",
  "08-slip": "Questions to ask before signing, in Vietnamese",
  "09-negotiate": "One proposal. Code, not a model, settles each point",
};
// Push in on the detail that matters: {from: fraction of the shot, fx, fy: where to look (0..1)}.
const ZOOMS = {
  "04-desk-vn": { from: 0.3, fx: 0.0, fy: 0.85 },
  "07-notes": { from: 0.15, fx: 1.0, fy: 0.45 },
};
const ZOOM = 0.42; // how far to push in
// Title cards over the footage: {shot, file, from, to} as fractions of that shot.
const CARDS = [
  { shot: "01-problem", file: "cards/stat-workers.png", from: 0, to: 0.36 },
  { shot: "01-problem", file: "cards/stat-fees.png", from: 0.36, to: 0.74 },
  { shot: "10-measured", file: "cards/measured.png", from: 0.42, to: 0.97 },
  { shot: "11-desk-kit", file: "cards/end.png", from: 0.6, to: 1 },
];

// 1. The frames as one video with their real timing.
const lines = [];
timeline.frames.forEach((frame, i) => {
  const next = i + 1 < timeline.frames.length ? timeline.frames[i + 1].t : timeline.end;
  lines.push(`file 'frames/${frame.name}'`, `duration ${Math.max(0.001, next - frame.t).toFixed(4)}`);
});
lines.push(`file 'frames/${timeline.frames[timeline.frames.length - 1].name}'`);
writeFileSync(new URL("frames.txt", demo), lines.join("\n") + "\n");
execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path("frames.txt"), "-vf", "fps=30,scale=1920:1032:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "16", path("raw.mp4")], { stdio: "inherit" });

// 2. Each shot cut to its narration, with the address bar; then all joined, with sound.
const esc = (text) => text.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
const video = [];
const audio = [];
const inputs = ["-i", path("raw.mp4")];
let at = 0;
timeline.shots.forEach((shot, i) => {
  const actual = shot.to - shot.from;
  // The shot lasts as long as its clip: the footage is played faster or slower to fit.
  const clip = clipFor(shot.id);
  const target = seconds(clip) + PAD;
  const factor = target / actual;
  shot.clip = clip;
  shot.target = target;
  const address = shot.id.startsWith("11") ? timeline.desk : timeline.site;
  const speed = actual / target;
  let chain = `[0:v]trim=start=${shot.from.toFixed(3)}:end=${shot.to.toFixed(3)},setpts=(PTS-STARTPTS)*${factor.toFixed(5)},fps=30,trim=duration=${target.toFixed(3)},setpts=PTS-STARTPTS,`
    + (ZOOMS[shot.id] ? (() => {
      // zoompan counts output frames (30 a second): push in over 0.9 s, then hold.
      const z = ZOOMS[shot.id];
      const ramp = `min(max((on/30-${(z.from * target).toFixed(2)})/0.9\,0)\,1)`;
      return `zoompan=z='1+${ZOOM}*${ramp}':x='(iw-iw/zoom)*${z.fx}':y='(ih-ih/zoom)*${z.fy}':d=1:s=1920x1032:fps=30,`;
    })() : "")
    + `pad=1920:1080:0:${BAR}:color=0x16223b,drawtext=fontfile='${FONT}':text='${esc(address)}':x=28:y=12:fontsize=22:fontcolor=0xe6edea`
    + (CAPTIONS[shot.id] ? `,drawtext=fontfile='${BOLD}':text='${esc(CAPTIONS[shot.id])}':x=44:y=${BAR + 22}:fontsize=30:fontcolor=0xffffff:box=1:boxcolor=0x0a101c@0.86:boxborderw=18` : "");
  shot.at = at;
  if (speed > 1.15) chain += `,drawtext=fontfile='${FONT}':text='${esc(`waiting for the other site, sped up x${speed.toFixed(1)}`)}':x=w-tw-28:y=12:fontsize=22:fontcolor=0xffd23f`;
  video.push(`${chain}[v${i}]`);
  inputs.push("-i", path(clip));
  // Same loudness for every clip, whatever microphone recorded it.
  audio.push(`[${i + 1}:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(at * 1000)}:all=1[a${i}]`);
  at += target;
});
const total = at;

// Subtitles: each line split into sentences, shown one after another, each for a share of
// the clip as long as its share of the words.
const stamp = (t) => { const cs = Math.round(t * 100); const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, sec = Math.floor(cs / 100) % 60; return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`; };
const events = [];
for (const shot of timeline.shots) {
  const say = SHOTS.find((s) => s.id === shot.id)?.say;
  if (!say) continue;
  const parts = [];
  for (const sentence of say.match(/[^.!?]+[.!?]*\s*/g).map((x) => x.trim()).filter(Boolean)) {
    if (parts.length && (parts[parts.length - 1].length < 28 || sentence.length < 22)) parts[parts.length - 1] += ` ${sentence}`;
    else parts.push(sentence);
  }
  const spoken = shot.target - PAD;
  const chars = parts.reduce((sum, part) => sum + part.length, 0);
  let t = shot.at;
  for (const part of parts) {
    const length = spoken * (part.length / chars);
    events.push(`Dialogue: 0,${stamp(t)},${stamp(t + length + (part === parts[parts.length - 1] ? PAD * 0.8 : 0))},Sub,,0,0,0,,${part.replace(/[{}]/g, "")}`);
    t += length;
  }
}
writeFileSync(new URL("subs.ass", demo), [
  "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1920", "PlayResY: 1080", "WrapStyle: 0", "",
  "[V4+ Styles]",
  "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
  "Style: Sub,Segoe UI Semibold,44,&H00FFFFFF,&H00FFFFFF,&H281C100A,&H281C100A,0,0,0,0,100,100,0,0,3,14,0,2,260,260,44,1",
  "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ...events, "",
].join("\n"));
const cardBase = timeline.shots.length + 1; // input index of the first title card
// Cards fade in and out over the joined footage.
const cardFilters = [];
CARDS.forEach((card, k) => {
  const shot = timeline.shots.find((s) => s.id === card.shot);
  const a = shot.at + card.from * shot.target;
  const b = shot.at + card.to * shot.target;
  inputs.push("-loop", "1", "-t", total.toFixed(2), "-i", path(card.file));
  const input = cardBase + k;
  const last = k === CARDS.length - 1;
  cardFilters.push(`[${input}:v]format=rgba,fade=t=in:st=${a.toFixed(2)}:d=0.35:alpha=1,fade=t=out:st=${(b - 0.35).toFixed(2)}:d=0.35:alpha=1[card${k}]`);
  cardFilters.push(`[vc${k}][card${k}]overlay=enable='between(t\,${a.toFixed(2)}\,${b.toFixed(2)})'${last ? "[vs]" : `[vc${k + 1}]`}`);
});
const filter = [
  ...video,
  `${timeline.shots.map((_, i) => `[v${i}]`).join("")}concat=n=${timeline.shots.length}:v=1:a=0[vc0]`,
  ...cardFilters,
  "[vs]subtitles=subs.ass:fontsdir='C\\:/Windows/Fonts'[v]",
  ...audio,
  `${timeline.shots.map((_, i) => `[a${i}]`).join("")}amix=inputs=${timeline.shots.length}:normalize=0:duration=longest,atrim=duration=${total.toFixed(3)}[a]`,
].join(";\n");
writeFileSync(new URL("filter.txt", demo), filter);
execFileSync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex_script", path("filter.txt"), "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", path("soi-demo.mp4")], { stdio: "inherit", cwd: fileURLToPath(demo) });
console.log(`demo/soi-demo.mp4: ${total.toFixed(1)} s`);
if (total >= 120) console.log("WARNING: the video is 2 minutes or longer. The rules ask for less than 2:00: shorten a clip.");
for (const shot of timeline.shots) {
  const speed = (shot.to - shot.from) / shot.target;
  const note = speed > 1.15 ? `, footage sped up x${speed.toFixed(1)}` : speed < 0.87 ? `, footage slowed to x${speed.toFixed(2)}` : "";
  console.log(`  ${shot.id}: ${shot.clip} ${(shot.target - PAD).toFixed(1)} s${note}`);
}
