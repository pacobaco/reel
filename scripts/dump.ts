import abcjs from "abcjs";
import { readFileSync } from "node:fs";
import { buildModel, makePhrases } from "../lib/model.ts";
const tunes = JSON.parse(readFileSync(new URL("../lib/tunes.json", import.meta.url), "utf8"));
for (const id of process.argv.slice(2)) {
  const t = tunes.find((x: any) => x.id === id);
  console.log(t.abc);
  const [tune] = (abcjs as any).parseOnly(t.abc);
  const m = buildModel(tune, t.type);
  for (const x of m.measures) console.log(x.index, "part", x.part, "end", x.ending, "dur", x.duration, "off", x.metricOffset, t.abc.slice(x.startChar, x.endChar).trim());
  console.log("order", m.playOrder.join(","));
  console.log(makePhrases(m, 4).map((p) => p.label + ":" + p.measures.join(",")).join(" "));
}
