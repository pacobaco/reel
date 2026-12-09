/**
 * Monophonic pitch detection (YIN, de Cheveigné & Kawahara 2002) and a small note tracker
 * that turns a stream of pitch frames into played notes. Pure TypeScript, no DOM, testable in Node.
 */

export function yin(buf: Float32Array, sampleRate: number, threshold = 0.12, minHz = 150, maxHz = 3000) {
  const n = buf.length;
  const half = Math.floor(n / 2);
  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(half - 1, Math.floor(sampleRate / minHz));
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < 1e-4) return { hz: 0, clarity: 0, rms };
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < half; i++) {
      const x = buf[i] - buf[i + tau];
      s += x * x;
    }
    d[tau] = s;
  }
  // Cumulative mean normalised difference.
  const cm = new Float32Array(tauMax + 1);
  cm[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += d[tau];
    cm[tau] = run > 0 ? (d[tau] * tau) / run : 1;
  }
  let tau = -1;
  for (let t = tauMin; t <= tauMax; t++) {
    if (cm[t] < threshold) {
      while (t + 1 <= tauMax && cm[t + 1] < cm[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return { hz: 0, clarity: 0, rms };
  // Parabolic interpolation.
  let better = tau;
  if (tau > 1 && tau < tauMax) {
    const a = cm[tau - 1], b = cm[tau], c = cm[tau + 1];
    const den = a + c - 2 * b;
    if (den !== 0) better = tau + (a - c) / (2 * den);
  }
  return { hz: sampleRate / better, clarity: 1 - cm[tau], rms };
}

export const hzToMidi = (hz: number, a4 = 440) => 69 + 12 * Math.log2(hz / a4);

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];
export const midiName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

export type TrackerOptions = {
  /** Frames a pitch must hold before it counts as a note (each frame ≈ one analysis hop). */
  holdFrames: number;
  /** Gate in dBFS. */
  gateDb: number;
  /** Max distance in cents from an equal-tempered note. */
  tolCents: number;
  a4: number;
};

export const DEFAULT_TRACKER: TrackerOptions = { holdFrames: 3, gateDb: -48, tolCents: 45, a4: 440 };

/**
 * Feed one analysis frame at a time. Emits a note when a stable pitch appears that differs from the
 * last emitted note, or the same pitch after a re-attack (a dip in level or a silent gap).
 */
export class NoteTracker {
  opts: TrackerOptions;
  private cand = -1;
  private candCount = 0;
  private last = -1;
  private quiet = 0;
  private peakRms = 0;
  private dipped = false;
  constructor(opts: Partial<TrackerOptions> = {}) {
    this.opts = { ...DEFAULT_TRACKER, ...opts };
  }
  reset() {
    this.cand = -1;
    this.candCount = 0;
    this.last = -1;
    this.quiet = 0;
    this.peakRms = 0;
    this.dipped = false;
  }
  /** Returns the MIDI note number when a new note starts, otherwise null. */
  push(hz: number, rms: number): number | null {
    const db = 20 * Math.log10(Math.max(rms, 1e-9));
    if (db < this.opts.gateDb || hz <= 0) {
      this.quiet++;
      if (this.quiet >= 3) {
        this.last = -1; // silence: the same note may be played again
        this.peakRms = 0;
      }
      this.cand = -1;
      this.candCount = 0;
      return null;
    }
    this.quiet = 0;
    // Re-attack on the same pitch: level falls well below the note's peak, then rises again.
    if (rms > this.peakRms) this.peakRms = rms;
    if (this.last >= 0 && rms < this.peakRms * 0.45) this.dipped = true;
    const f = hzToMidi(hz, this.opts.a4);
    const m = Math.round(f);
    if (Math.abs(f - m) * 100 > this.opts.tolCents) {
      this.cand = -1;
      this.candCount = 0;
      return null;
    }
    if (m === this.cand) this.candCount++;
    else {
      this.cand = m;
      this.candCount = 1;
    }
    if (this.candCount === this.opts.holdFrames) {
      const reattack = m === this.last && this.dipped && rms > this.peakRms * 0.7;
      if (m !== this.last || reattack) {
        this.last = m;
        this.dipped = false;
        this.peakRms = rms;
        return m;
      }
    }
    return null;
  }
}

/**
 * Follows a player through the expected melody. Forgiving: a wrong note is counted as a slip and
 * the follower can skip one expected note if the player is already on the next one.
 */
export class PhraseFollower {
  expected: number[];
  pos = 0;
  slips = 0;
  hits: boolean[];
  octaveFree: boolean;
  constructor(expected: number[], octaveFree: boolean) {
    // Repeated same-pitch notes are hard to separate by ear on whistle/fiddle slurs, so they collapse.
    this.expected = expected.filter((m, i) => i === 0 || m !== expected[i - 1]);
    this.hits = this.expected.map(() => false);
    this.octaveFree = octaveFree;
  }
  private same(a: number, b: number) {
    return this.octaveFree ? ((a - b) % 12 + 12) % 12 === 0 : a === b;
  }
  get done() {
    return this.pos >= this.expected.length;
  }
  /** Returns "hit" | "skip" | "slip" | "done". */
  play(m: number): "hit" | "skip" | "slip" | "done" {
    if (this.done) return "done";
    if (this.same(m, this.expected[this.pos])) {
      this.hits[this.pos] = true;
      this.pos++;
      return "hit";
    }
    if (this.pos + 1 < this.expected.length && this.same(m, this.expected[this.pos + 1])) {
      this.slips++;
      this.pos += 2;
      this.hits[this.pos - 1] = true;
      return "skip";
    }
    // Ignore the note we just matched being held/re-detected.
    if (this.pos > 0 && this.same(m, this.expected[this.pos - 1])) return "slip";
    this.slips++;
    return "slip";
  }
}
