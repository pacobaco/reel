// Offline check of YIN + tracker + follower with synthetic whistle/fiddle-like tones.
import { yin, NoteTracker, PhraseFollower } from "../lib/pitch.ts";
const sr = 48000, hop = 1024, win = 2048;
function synth(notes: number[], noteSec: number, timbre: "whistle" | "fiddle", gap = 0.02) {
  const out = new Float32Array(Math.ceil(notes.length * noteSec * sr) + win);
  let i0 = 0;
  for (const m of notes) {
    const f = 440 * 2 ** ((m - 69) / 12);
    const n = Math.floor(noteSec * sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.01) * (t > noteSec - gap ? 0.05 : 1);
      const vib = timbre === "fiddle" ? 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t) : 1;
      const ph = 2 * Math.PI * f * vib * t;
      let s = Math.sin(ph) + (timbre === "fiddle" ? 0.6 * Math.sin(2 * ph) + 0.4 * Math.sin(3 * ph) + 0.25 * Math.sin(4 * ph) : 0.12 * Math.sin(2 * ph));
      s += (Math.random() - 0.5) * 0.04; // breath / bow noise
      out[i0 + i] = 0.25 * env * s;
    }
    i0 += n;
  }
  return out;
}
let fails = 0;
const melody = [74, 76, 78, 79, 81, 83, 81, 79, 78, 76, 74, 74, 79, 86, 88]; // includes a repeated note
for (const timbre of ["whistle", "fiddle"] as const) for (const shift of timbre === "whistle" ? [12] : [0, -5]) {
  const notes = melody.map((m) => m + shift);
  const audio = synth(notes, 0.16, timbre);
  const tr = new NoteTracker();
  const got: number[] = [];
  for (let i = 0; i + win <= audio.length; i += hop) {
    const r = yin(audio.subarray(i, i + win), sr);
    const m = tr.push(r.hz, r.rms);
    if (m !== null) got.push(m);
  }
  const f = new PhraseFollower(melody.map((m) => m + (timbre === "whistle" ? 0 : shift)), timbre === "whistle");
  got.forEach((m) => f.play(m));
  const ok = f.done && f.slips === 0;
  if (!ok) fails++;
  console.log(timbre, "shift", shift, ok ? "PASS" : "FAIL", "detected", got.join(" "), "slips", f.slips);
}
// Wrong note test
const f = new PhraseFollower([62, 64, 66], false);
console.log("wrong-note:", f.play(62), f.play(65), f.play(64), f.play(66), "done", f.done, "slips", f.slips);
process.exit(fails ? 1 : 0);
