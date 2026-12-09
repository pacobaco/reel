"use client";

import { yin, NoteTracker } from "./pitch";

export type MicFrame = { hz: number; rms: number; note: number | null };

/** Opens the microphone and runs YIN on ~43 ms windows every ~20 ms. */
export class Mic {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  tracker = new NoteTracker();
  async start(onFrame: (f: MicFrame) => void) {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    const an = this.ctx.createAnalyser();
    an.fftSize = 2048;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    const sr = this.ctx.sampleRate;
    this.tracker.reset();
    this.timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const r = yin(buf, sr);
      const note = this.tracker.push(r.hz, r.rms);
      onFrame({ hz: r.hz, rms: r.rms, note });
    }, 20);
  }
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close();
    this.ctx = null;
  }
}
