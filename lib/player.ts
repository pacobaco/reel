"use client";

import { Instrument, now, scheduleClicks, scheduleNotes, SchedNote } from "./audio";

export type PassKind = "countin" | "listen" | "turn";
export type Pass = {
  kind: PassKind;
  /** Times in seconds from the start of the pass. */
  notes: SchedNote[];
  clicks: { time: number; accent: boolean }[];
  length: number;
  meta?: unknown;
};

/**
 * A small look-ahead scheduler: asks for one pass at a time, so tempo can change between loops
 * and Stop takes effect within ~0.2 s.
 */
export class Player {
  private timer: ReturnType<typeof setInterval> | null = null;
  private pass: Pass | null = null;
  private passStart = 0;
  private noteIdx = 0;
  private clickIdx = 0;
  private passNo = 0;
  instrument: Instrument = "whistle";
  constructor(
    private next: (passNo: number) => Pass | null,
    private onPass: (pass: Pass, startsAt: number, passNo: number) => void,
    private onEnd: () => void,
  ) {}
  get running() {
    return this.timer !== null;
  }
  get current() {
    return this.pass ? { pass: this.pass, start: this.passStart } : null;
  }
  start() {
    this.stop(false);
    this.passNo = 0;
    this.pass = this.next(0);
    if (!this.pass) return;
    this.passStart = now() + 0.12;
    this.noteIdx = this.clickIdx = 0;
    this.onPass(this.pass, this.passStart, 0);
    this.timer = setInterval(() => this.tick(), 40);
    this.tick();
  }
  stop(notify = true) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.pass = null;
    if (notify) this.onEnd();
  }
  private tick() {
    const horizon = now() + 0.25;
    for (let guard = 0; guard < 4 && this.pass; guard++) {
      const p = this.pass;
      const batch: SchedNote[] = [];
      while (this.noteIdx < p.notes.length && this.passStart + p.notes[this.noteIdx].time < horizon) batch.push(p.notes[this.noteIdx++]);
      if (batch.length) void scheduleNotes(this.instrument, batch, this.passStart);
      const cb: Pass["clicks"] = [];
      while (this.clickIdx < p.clicks.length && this.passStart + p.clicks[this.clickIdx].time < horizon) cb.push(p.clicks[this.clickIdx++]);
      if (cb.length) scheduleClicks(cb, this.passStart);
      const end = this.passStart + p.length;
      if (end > horizon) break;
      // Move on to the next pass.
      this.passNo++;
      const nxt = this.next(this.passNo);
      if (!nxt) {
        const wait = Math.max(0, (end - now()) * 1000);
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        this.pass = null;
        setTimeout(() => this.onEnd(), wait);
        return;
      }
      this.pass = nxt;
      this.passStart = end;
      this.noteIdx = this.clickIdx = 0;
      const startsAt = end;
      const passNo = this.passNo;
      setTimeout(() => this.onPass(nxt, startsAt, passNo), Math.max(0, (end - now()) * 1000));
    }
  }
}
