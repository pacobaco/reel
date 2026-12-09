/**
 * Fingerings for a D tin whistle, by written pitch (the whistle sounds an octave higher than written).
 * Holes top to bottom: L1 L2 L3 R1 R2 R3. 1 = covered, 0 = open, 0.5 = half-holed.
 */
export type Fingering = { holes: number[]; octave: 1 | 2; note: string; alt?: string };

const LOW: Record<number, { holes: number[]; note: string; alt?: string }> = {
  0: { holes: [1, 1, 1, 1, 1, 1], note: "D" },
  1: { holes: [1, 1, 1, 1, 1, 0.5], note: "E♭", alt: "half-hole R3" },
  2: { holes: [1, 1, 1, 1, 1, 0], note: "E" },
  3: { holes: [1, 1, 1, 1, 0.5, 0], note: "F", alt: "half-hole R2" },
  4: { holes: [1, 1, 1, 1, 0, 0], note: "F♯" },
  5: { holes: [1, 1, 1, 0, 0, 0], note: "G" },
  6: { holes: [1, 1, 0.5, 0, 0, 0], note: "G♯", alt: "half-hole L3" },
  7: { holes: [1, 1, 0, 0, 0, 0], note: "A" },
  8: { holes: [1, 0.5, 0, 0, 0, 0], note: "B♭", alt: "half-hole L2" },
  9: { holes: [1, 0, 0, 0, 0, 0], note: "B" },
  10: { holes: [0, 1, 1, 0, 0, 0], note: "C♮", alt: "or half-hole L1" },
  11: { holes: [0, 0, 0, 0, 0, 0], note: "C♯" },
};

/** Written MIDI pitch → fingering, or null when the note is out of the whistle's range (D4–C♯6). */
export function whistleFingering(midi: number): Fingering | null {
  const rel = midi - 62;
  if (rel < 0 || rel > 23) return null;
  const octave = rel >= 12 ? 2 : 1;
  const f = LOW[rel % 12];
  // Top D (D6) is usually fingered with L1 lifted to help it sound.
  const holes = rel === 12 ? [0, 1, 1, 1, 1, 1] : f.holes;
  return { holes, octave, note: f.note, alt: f.alt };
}
