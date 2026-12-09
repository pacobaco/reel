import abcjs from "abcjs";
import { readFileSync } from "node:fs";
import { buildModel, makePhrases, timeline } from "../lib/model.ts";
const tunes = JSON.parse(readFileSync(new URL("../lib/tunes.json", import.meta.url), "utf8"));
let bad = 0;
for (const t of tunes) {
  const [tune] = (abcjs as any).parseOnly(t.abc);
  const m = buildModel(tune, t.type);
  const ph = makePhrases(m, 2);
  const ph4 = makePhrases(m, 4);
  const empty = m.measures.filter((x) => !x.notes.length).length;
  const full = timeline(m, m.playOrder, 0);
  const audio = tune.setUpAudio({}).totalDuration;
  const flag = empty > 1 || Math.abs(full.length - audio) > 0.13 ? "  <-- check" : "";
  if (flag) bad++;
  if (flag || process.argv[2] === "-v") console.log(t.id.padEnd(32), `bars=${m.measures.length} parts=${m.parts} phrases2=${ph.length} phrases4=${ph4.length} empty=${empty} play=${full.length.toFixed(3)} audio=${audio}${flag}`, ph4.map((p) => p.label + ":" + p.measures.join(",")).join(" "));
}
console.log("tunes", tunes.length, "flagged", bad);
