#!/usr/bin/env node
// Builds the demo video from the recorded frames, the narration clips and the music.
//
//   node tools/video/assemble.mjs        writes demo/soi-demo.mp4
//
// Each shot is cut to the length of its narration. A shot that took longer on screen
// (waiting for another site to answer) is played faster and labelled "sped up".
// A bar at the top shows the address of the site on screen: the recording is of a
// headless browser, which has no address bar of its own.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const demo = new URL("../../demo/", import.meta.url);
const path = (name) => fileURLToPath(new URL(name, demo));
const timeline = JSON.parse(readFileSync(new URL("timeline.json", demo), "utf8"));
const FONT = "C\\:/Windows/Fonts/segoeui.ttf";
const BAR = 48;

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
  const target = shot.narration;
  const factor = Math.min(1, target / actual);
  const address = shot.id.startsWith("11") ? timeline.desk : timeline.site;
  const speed = actual / target;
  let chain = `[0:v]trim=start=${shot.from.toFixed(3)}:end=${shot.to.toFixed(3)},setpts=(PTS-STARTPTS)*${factor.toFixed(5)},fps=30,trim=duration=${target.toFixed(3)},setpts=PTS-STARTPTS,`
    + `pad=1920:1080:0:${BAR}:color=0x16223b,drawtext=fontfile='${FONT}':text='${esc(address)}':x=28:y=12:fontsize=22:fontcolor=0xe6edea`;
  if (speed > 1.15) chain += `,drawtext=fontfile='${FONT}':text='${esc(`waiting for the other site, sped up x${speed.toFixed(1)}`)}':x=w-tw-28:y=12:fontsize=22:fontcolor=0xffd23f`;
  video.push(`${chain}[v${i}]`);
  inputs.push("-i", path(`audio/${shot.id}.mp3`));
  audio.push(`[${i + 1}:a]adelay=${Math.round(at * 1000)}:all=1,volume=1.0[a${i}]`);
  at += target;
});
const total = at;
inputs.push("-i", path("music.mp3"));
const music = timeline.shots.length + 1;
const filter = [
  ...video,
  `${timeline.shots.map((_, i) => `[v${i}]`).join("")}concat=n=${timeline.shots.length}:v=1:a=0[v]`,
  ...audio,
  `[${music}:a]atrim=duration=${total.toFixed(3)},volume=0.11,afade=t=in:d=1.5,afade=t=out:st=${(total - 2.5).toFixed(3)}:d=2.5[m]`,
  `${timeline.shots.map((_, i) => `[a${i}]`).join("")}[m]amix=inputs=${timeline.shots.length + 1}:normalize=0:duration=longest,atrim=duration=${total.toFixed(3)}[a]`,
].join(";\n");
writeFileSync(new URL("filter.txt", demo), filter);
execFileSync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex_script", path("filter.txt"), "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", path("soi-demo.mp4")], { stdio: "inherit" });
console.log(`demo/soi-demo.mp4: ${total.toFixed(1)} s`);
for (const shot of timeline.shots) {
  const speed = (shot.to - shot.from) / shot.narration;
  if (speed > 1.15) console.log(`  ${shot.id}: sped up x${speed.toFixed(1)}`);
}
