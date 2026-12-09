// Writes a WAV of the first 2-bar phrase of a tune (whistle-like tones) for fake-mic browser tests.
import abcjs from "abcjs";
import { readFileSync, writeFileSync } from "node:fs";
import { buildModel, makePhrases, timeline, expectedNotes } from "../lib/model.ts";
const [id, out, shiftArg] = process.argv.slice(2);
const t = JSON.parse(readFileSync(new URL("../lib/tunes.json", import.meta.url), "utf8")).find((x: any) => x.id === id);
const [tune] = (abcjs as any).parseOnly(t.abc);
const m = buildModel(tune, t.type);
const ph = makePhrases(m, 2)[0];
const notes = expectedNotes(timeline(m, ph.measures, 0).notes).map((n) => n.midi + Number(shiftArg || 0));
console.log(notes.join(" "));
const sr = 48000, noteSec = 0.22;
const total = Math.ceil((1 + notes.length * noteSec + 2) * sr);
const pcm = new Int16Array(total);
let i0 = sr;
for (const mid of notes) {
  const f = 440 * 2 ** ((mid - 69) / 12);
  const n = Math.floor(noteSec * sr);
  for (let i = 0; i < n; i++) {
    const tt = i / sr;
    const env = Math.min(1, tt / 0.01) * (tt > noteSec - 0.03 ? 0.03 : 1);
    const ph = 2 * Math.PI * f * tt;
    const s = Math.sin(ph) + 0.15 * Math.sin(2 * ph) + (Math.random() - 0.5) * 0.03;
    pcm[i0 + i] = Math.round(9000 * env * s);
  }
  i0 += n;
}
const buf = Buffer.alloc(44 + pcm.length * 2);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + pcm.length * 2, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sr, 24);
buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(pcm.length * 2, 40);
Buffer.from(pcm.buffer).copy(buf, 44);
writeFileSync(out, buf);
