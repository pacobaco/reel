/**
 * Turns an abcjs tune object into practice phrases.
 * Pure logic, no DOM: works on the result of abcjs.renderAbc (browser) or abcjs.parseOnly (Node).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type AbcEl = any;

export type Measure = {
  index: number;
  startChar: number;
  endChar: number;
  /** Written duration in whole notes. */
  duration: number;
  /** Where this measure starts inside a full bar (non-zero for a pickup). */
  metricOffset: number;
  ending?: number;
  part: number;
  els: AbcEl[];
  notes: PNote[];
};

export type PNote = {
  midi: number;
  /** Offset in whole notes from the start of the measure (written, unswung). */
  at: number;
  dur: number;
  grace: boolean;
  startChar?: number;
};

export type Phrase = {
  index: number;
  label: string;
  part: number;
  measures: number[];
};

export type TuneModel = {
  measures: Measure[];
  parts: number;
  barLen: number;
  /** Musical beat used for tempo/metronome (whole-note units). */
  beat: number;
  /** Swing pair length: 0.25 for simple time, 0.375 (three eighths) for compound time. */
  swingUnit: number;
  compound: boolean;
  /** Measure order when the whole tune is played with its repeats. */
  playOrder: number[];
};

const PART_END = new Set(["bar_thin_thin", "bar_right_repeat", "bar_dbl_repeat", "bar_thin_thick", "bar_thick_thin"]);

export function buildModel(tune: AbcEl, type: string): TuneModel {
  const meter = tune.getMeterFraction ? tune.getMeterFraction() : { num: 4, den: 4 };
  const barLen = meter.num / meter.den;
  const compound = meter.den === 8 && meter.num % 3 === 0;
  const twoBeat = !compound && barLen === 1 && type !== "air";
  const beat = compound ? 0.375 : twoBeat ? 0.5 : 1 / meter.den;
  const swingUnit = compound ? 0.375 : 0.25;

  // 1. Written measures from the parsed staff.
  const measures: Measure[] = [];
  let cur: AbcEl[] = [];
  let curDur = 0;
  let pendingEnding: number | undefined;
  let curEnding: number | undefined;
  let part = 0;
  let partBreakPending = false;
  let triplet = 1;
  let tripletLeft = 0;
  const close = (bar?: AbcEl) => {
    if (cur.some((e) => e.el_type === "note")) {
      const first = cur.find((e) => e.el_type === "note");
      if (partBreakPending && measures.length) part++;
      partBreakPending = false;
      measures.push({
        index: measures.length,
        startChar: first.startChar,
        endChar: bar ? bar.startChar : cur[cur.length - 1].endChar,
        duration: Math.round(curDur * 1e6) / 1e6,
        metricOffset: 0,
        ending: curEnding,
        part,
        els: cur,
        notes: [],
      });
    }
    cur = [];
    curDur = 0;
    if (bar) {
      // ":|2" closes a first ending but stays in the same part.
      if (PART_END.has(bar.type) && !bar.startEnding) partBreakPending = true;
      if (bar.type === "bar_left_repeat" && measures.length) partBreakPending = true;
      if (bar.endEnding) curEnding = undefined;
      if (bar.startEnding) pendingEnding = parseInt(bar.startEnding, 10) || 1;
    }
    if (pendingEnding !== undefined) {
      curEnding = pendingEnding;
      pendingEnding = undefined;
    }
  };
  for (const line of tune.lines) {
    if (!line.staff) continue;
    for (const el of line.staff[0].voices[0]) {
      if (el.el_type === "bar") {
        close(el);
        continue;
      }
      if (el.el_type !== "note") continue;
      cur.push(el);
      if (el.startTriplet) {
        triplet = el.tripletMultiplier ?? 2 / 3;
        tripletLeft = el.startTriplet;
      }
      const d = (el.duration || 0) * (tripletLeft > 0 ? triplet : 1);
      if (tripletLeft > 0) tripletLeft--;
      curDur += d;
      el.__offset = curDur - d;
    }
  }
  close();
  // A pickup (first measure, or first measure of a part, shorter than a bar) sits at the end of a bar.
  measures.forEach((m, i) => {
    const firstOfPart = i === 0 || measures[i - 1].part !== m.part;
    if (m.duration < barLen - 1e-6 && firstOfPart) m.metricOffset = barLen - m.duration;
  });

  // 2. Sounding notes from abcjs's own audio expansion (resolves key, accidentals, ties, triplets, grace notes).
  const audio = tune.setUpAudio({});
  const raw: AbcEl[] = audio.tracks[0].filter((n: AbcEl) => n.cmd === "note");
  const charToMeasure = (c: number) => measures.findIndex((m) => c >= m.startChar && c < m.endChar);
  const elByChar = new Map<number, AbcEl>();
  measures.forEach((m) => m.els.forEach((e) => elByChar.set(e.startChar, e)));
  // Assign grace notes to the next real note.
  const tagged = raw.map((n, i) => {
    let c = n.startChar;
    let grace = false;
    if (c === undefined) {
      grace = true;
      for (let j = i + 1; j < raw.length; j++) if (raw[j].startChar !== undefined) { c = raw[j].startChar; break; }
    }
    return { n, c, grace, m: c === undefined ? -1 : charToMeasure(c) };
  });
  // Visits: contiguous runs through one measure, in play order.
  const visits: { m: number; notes: typeof tagged }[] = [];
  for (const t of tagged) {
    if (t.m < 0) continue;
    const last = visits[visits.length - 1];
    const lastStart = last?.notes[last.notes.length - 1]?.n.start ?? -1;
    if (last && last.m === t.m && t.n.start >= lastStart - 1e-6) last.notes.push(t);
    else visits.push({ m: t.m, notes: [t] });
  }
  const filled = new Set<number>();
  for (const v of visits) {
    if (filled.has(v.m)) continue;
    filled.add(v.m);
    const meas = measures[v.m];
    // Audio time at which this measure starts: min over real notes of (audio start - written offset).
    let base = Infinity;
    for (const t of v.notes) if (!t.grace) base = Math.min(base, t.n.start - (elByChar.get(t.c)?.__offset ?? 0));
    if (!isFinite(base)) base = v.notes[0].n.start;
    meas.notes = v.notes.map((t) => ({
      midi: t.n.pitch,
      at: Math.max(0, Math.round((t.n.start - base) * 1e6) / 1e6),
      dur: t.n.duration,
      grace: t.grace,
      startChar: t.grace ? undefined : t.c,
    }));
  }
  // Play order of the whole tune, filling silent (tied-over or rest) measures that sit between visits.
  const playOrder: number[] = [];
  for (const v of visits) {
    const prev = playOrder[playOrder.length - 1];
    if (prev !== undefined && v.m > prev + 1) for (let k = prev + 1; k < v.m; k++) if (!filled.has(k)) playOrder.push(k);
    if (prev !== v.m || v.notes.length) playOrder.push(v.m);
  }
  return { measures, parts: part + 1, barLen, beat, swingUnit, compound, playOrder };
}

const PART_NAMES = "ABCDEFGH";

export function makePhrases(model: TuneModel, barsPerPhrase: number): Phrase[] {
  const phrases: Phrase[] = [];
  for (let p = 0; p < model.parts; p++) {
    const ms = model.measures.filter((m) => m.part === p);
    const main = ms.filter((m) => m.ending === undefined || m.ending === 1);
    const alt = ms.filter((m) => m.ending !== undefined && m.ending !== 1);
    const groups: number[][] = [];
    let g: number[] = [];
    let full = 0;
    for (const m of main) {
      g.push(m.index);
      if (m.duration >= model.barLen - 1e-6) full++;
      if (full >= barsPerPhrase) {
        groups.push(g);
        g = [];
        full = 0;
      }
    }
    if (g.length) {
      if (groups.length && full === 0) groups[groups.length - 1].push(...g);
      else groups.push(g);
    }
    if (alt.length && groups.length) {
      // Second-time ending: replay the last phrase with the alternative ending bars.
      const last = groups[groups.length - 1];
      const firstEnding = last.findIndex((i) => model.measures[i].ending === 1);
      const lead = firstEnding >= 0 ? last.slice(0, firstEnding) : last.slice(0, Math.max(0, last.length - alt.length));
      groups.push([...lead, ...alt.map((m) => m.index)]);
    }
    const name = PART_NAMES[p] ?? String(p + 1);
    groups.forEach((gr, i) => {
      const isAlt = alt.length > 0 && i === groups.length - 1;
      phrases.push({
        index: phrases.length,
        part: p,
        label: isAlt ? `${name} part · 2nd ending` : `${name}${i + 1}`,
        measures: gr,
      });
    });
  }
  return phrases;
}

export type TimedNote = { midi: number; time: number; dur: number; grace: boolean; startChar?: number; measure: number };
export type Click = { time: number; accent: boolean };

/** Piecewise-linear swing inside one swing unit. amount 0 = straight. */
function warp(frac: number, compound: boolean, amount: number) {
  const pts = compound
    ? [[0, 0], [1 / 3, 1 / 3 + 0.07 * amount], [2 / 3, 2 / 3 + 0.035 * amount], [1, 1]]
    : [[0, 0], [0.5, 0.5 + 0.17 * amount], [1, 1]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (frac <= x1 + 1e-9) return y0 + ((frac - x0) / (x1 - x0)) * (y1 - y0);
  }
  return frac;
}

/**
 * Lay out a list of measures on a timeline in whole-note units (swing applied), plus metronome clicks.
 */
export function timeline(model: TuneModel, measureIdx: number[], swing: number) {
  const notes: TimedNote[] = [];
  const clicks: Click[] = [];
  let t = 0;
  const sw = (pos: number) => {
    const u = model.swingUnit;
    const k = Math.floor(pos / u + 1e-9);
    return k * u + u * warp(pos / u - k, model.compound, swing);
  };
  for (const mi of measureIdx) {
    const m = model.measures[mi];
    const off = m.metricOffset;
    for (const n of m.notes) {
      const s = sw(off + n.at) - off;
      const e = Math.min(sw(off + n.at + n.dur) - off, m.duration + 4);
      notes.push({ midi: n.midi, time: t + s, dur: Math.max(0.02, e - s), grace: n.grace, startChar: n.startChar, measure: mi });
    }
    for (let b = Math.ceil((off - 1e-9) / model.beat) * model.beat; b < off + m.duration - 1e-9; b += model.beat)
      clicks.push({ time: t + b - off, accent: Math.abs(b) < 1e-9 });
    t += m.duration;
  }
  return { notes, clicks, length: t };
}

/** Notes the player is expected to play (melody line: grace notes skipped, top note of chords, repeats merged). */
export function expectedNotes(notes: TimedNote[]) {
  const out: TimedNote[] = [];
  for (const n of notes) {
    if (n.grace) continue;
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.time - n.time) < 1e-6) {
      if (n.midi > prev.midi) out[out.length - 1] = n;
      continue;
    }
    out.push(n);
  }
  return out;
}
