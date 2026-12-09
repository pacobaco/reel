"use client";

const KEY = "reel:progress:v1";
type Store = { known: Record<string, number>; phrases: Record<string, number[]> };

function read(): Store {
  if (typeof window === "undefined") return { known: {}, phrases: {} };
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) || "{}");
    return { known: s.known ?? {}, phrases: s.phrases ?? {} };
  } catch {
    return { known: {}, phrases: {} };
  }
}
function write(s: Store) {
  window.localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("reel-progress"));
}

export const knownTunes = () => read().known;
export const isKnown = (id: string) => Boolean(read().known[id]);
export function setKnown(id: string, known: boolean) {
  const s = read();
  if (known) s.known[id] = Date.now();
  else delete s.known[id];
  write(s);
}
/** Learned phrases are keyed by "<barsPerPhrase>:<phraseIndex>". */
export const learnedPhrases = (id: string) => (read().phrases[id] ?? []) as unknown as string[];
export function setPhraseLearned(id: string, key: string, learned: boolean) {
  const s = read();
  const set = new Set((s.phrases[id] ?? []) as unknown as string[]);
  if (learned) set.add(key);
  else set.delete(key);
  (s.phrases as unknown as Record<string, string[]>)[id] = [...set];
  write(s);
}
export function resetTune(id: string) {
  const s = read();
  delete s.phrases[id];
  delete s.known[id];
  write(s);
}
