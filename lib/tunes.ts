import data from "./tunes.json";

export type TuneType = "reel" | "jig" | "slip jig" | "hornpipe" | "set dance" | "march" | "air";

export type Tune = {
  id: string;
  title: string;
  type: TuneType;
  meter: string;
  key: string;
  /** Tune number in Francis O'Neill, "O'Neill's Music of Ireland" (Chicago, 1903). */
  oneill: number;
  transcriber: string;
  abc: string;
  lowest: number;
  highest: number;
};

export const tunes = data as Tune[];

export const TYPE_ORDER: TuneType[] = ["reel", "jig", "slip jig", "hornpipe", "set dance", "march", "air"];

export const TYPE_LABEL: Record<TuneType, string> = {
  reel: "Reels",
  jig: "Double jigs",
  "slip jig": "Slip jigs",
  hornpipe: "Hornpipes",
  "set dance": "Set dances",
  march: "Marches",
  air: "Slow airs",
};

export function getTune(id: string) {
  return tunes.find((t) => t.id === id);
}

const KEY_NAMES: Record<string, string> = { m: "minor", min: "minor", mix: "Mixolydian", dor: "Dorian" };

export function keyLabel(k: string) {
  const m = k.match(/^([A-G][b#]?)(.*)$/);
  if (!m) return k;
  const mode = m[2].toLowerCase();
  return `${m[1]} ${KEY_NAMES[mode] ?? (mode ? mode : "major")}`;
}

/** True when every note fits a D whistle (written D4–B5, plus C♮ by half-holing / cross-fingering). */
export function whistleFriendly(t: Tune) {
  return t.lowest >= 62 && t.highest <= 85;
}

export const SOURCE = {
  book: "O'Neill's Music of Ireland",
  compiler: "Francis O'Neill",
  year: 1903,
  corpus: "https://github.com/cuthbertLab/music21/tree/master/music21/corpus/oneills1850",
};
