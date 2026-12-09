"use client";

import * as Tone from "tone";

export type Instrument = "whistle" | "fiddle" | "flute";

export const INSTRUMENTS: { id: Instrument; label: string; transpose: number; notes: string[] }[] = [
  // A D whistle sounds an octave above the written note.
  { id: "whistle", label: "Tin whistle (D)", transpose: 12, notes: ["C5", "Eb5", "Gb5", "A5", "C6", "Eb6", "Gb6", "A6", "C7", "Eb7"] },
  { id: "fiddle", label: "Fiddle", transpose: 0, notes: ["G3", "A3", "C4", "Eb4", "Gb4", "A4", "C5", "Eb5", "Gb5", "A5", "C6", "Eb6", "Gb6", "A6"] },
  { id: "flute", label: "Wooden flute", transpose: 0, notes: ["C4", "Eb4", "Gb4", "A4", "C5", "Eb5", "Gb5", "A5", "C6", "Eb6", "Gb6", "A6"] },
];

const samplers = new Map<Instrument, Promise<Tone.Sampler>>();
let click: Tone.Synth | null = null;
let accentClick: Tone.Synth | null = null;
let out: Tone.Volume | null = null;

function bus() {
  if (!out) {
    const reverb = new Tone.Reverb({ decay: 1.6, wet: 0.18 }).toDestination();
    out = new Tone.Volume(-4).connect(reverb);
  }
  return out;
}

export function loadInstrument(id: Instrument): Promise<Tone.Sampler> {
  let p = samplers.get(id);
  if (!p) {
    const inst = INSTRUMENTS.find((i) => i.id === id)!;
    p = new Promise((resolve, reject) => {
      const s = new Tone.Sampler({
        urls: Object.fromEntries(inst.notes.map((n) => [n, `${n}.mp3`])),
        baseUrl: `/samples/${id}/`,
        release: id === "fiddle" ? 0.25 : 0.12,
        onload: () => resolve(s),
        onerror: (e) => reject(e),
      }).connect(bus());
    });
    samplers.set(id, p);
  }
  return p;
}

function clicks() {
  if (!click) {
    click = new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, volume: -14 }).toDestination();
    accentClick = new Tone.Synth({ oscillator: { type: "triangle" }, envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.02 }, volume: -9 }).toDestination();
  }
  return { click: click!, accent: accentClick! };
}

export async function unlock() {
  await Tone.start();
}

export const now = () => Tone.now();

export type SchedNote = { midi: number; time: number; dur: number; grace?: boolean };

export async function scheduleNotes(id: Instrument, notes: SchedNote[], at: number) {
  const s = await loadInstrument(id);
  const tr = INSTRUMENTS.find((i) => i.id === id)!.transpose;
  for (const n of notes) {
    const f = Tone.Frequency(n.midi + tr, "midi").toFrequency();
    s.triggerAttackRelease(f, Math.max(0.04, n.dur * 0.92), at + n.time, n.grace ? 0.45 : 0.8);
  }
}

export function scheduleClicks(times: { time: number; accent: boolean }[], at: number) {
  const c = clicks();
  for (const t of times) (t.accent ? c.accent : c.click).triggerAttackRelease(t.accent ? "E6" : "B5", 0.03, at + t.time);
}

export function stopAll() {
  samplers.forEach((p) => p.then((s) => s.releaseAll()));
}

export async function playOne(id: Instrument, midi: number) {
  await unlock();
  await scheduleNotes(id, [{ midi, time: 0, dur: 0.5 }], Tone.now() + 0.02);
}
