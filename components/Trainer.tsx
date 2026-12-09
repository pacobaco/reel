"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Tune } from "@/lib/tunes";
import { buildModel, expectedNotes, makePhrases, timeline, type Phrase, type TuneModel } from "@/lib/model";
import { INSTRUMENTS, type Instrument, loadInstrument, playOne, unlock, now } from "@/lib/audio";
import { Player, type Pass } from "@/lib/player";
import { Mic } from "@/lib/mic";
import { PhraseFollower, midiName } from "@/lib/pitch";
import { WhistleChart } from "./WhistleChart";
import { trackSchola } from "@/lib/schola";
import { isKnown, learnedPhrases, setKnown, setPhraseLearned } from "@/lib/progress";

/* eslint-disable @typescript-eslint/no-explicit-any */

const DEFAULT_BPM: Record<string, number> = { reel: 50, jig: 66, "slip jig": 66, hornpipe: 48, "set dance": 70, march: 80, air: 56 };
const TARGET_BPM: Record<string, number> = { reel: 100, jig: 110, "slip jig": 110, hornpipe: 80, "set dance": 100, march: 110, air: 70 };
const DEFAULT_SWING: Record<string, number> = { reel: 0.25, jig: 0.6, "slip jig": 0.6, hornpipe: 0.75, "set dance": 0.5, march: 0.2, air: 0 };

type Mode = "echo" | "loop";

export function Trainer({ tune }: { tune: Tune }) {
  const scoreRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<TuneModel | null>(null);
  const [instrument, setInstrument] = useState<Instrument>("whistle");
  const [bars, setBars] = useState(2);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [bpm, setBpm] = useState(DEFAULT_BPM[tune.type] ?? 60);
  const [target, setTarget] = useState(TARGET_BPM[tune.type] ?? 100);
  const [ramp, setRamp] = useState(true);
  const [swing, setSwing] = useState(DEFAULT_SWING[tune.type] ?? 0);
  const [metro, setMetro] = useState(true);
  const [mode, setMode] = useState<Mode>("echo");
  const [ear, setEar] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [learned, setLearned] = useState<string[]>([]);
  const [known, setKnownState] = useState(false);
  const [playing, setPlaying] = useState<"phrase" | "tune" | null>(null);
  const [passKind, setPassKind] = useState<Pass["kind"] | null>(null);
  const [liveBpm, setLiveBpm] = useState<number | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [micErr, setMicErr] = useState("");
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState<number | null>(null);
  const [anyOctave, setAnyOctave] = useState(true);
  const [follow, setFollow] = useState<{ hits: boolean[]; pos: number; slips: number; done: boolean } | null>(null);
  const [flash, setFlash] = useState("");
  const [loading, setLoading] = useState(false);

  const charEls = useRef(new Map<number, Element[]>());
  const measureEls = useRef(new Map<number, Element[]>());
  const playerRef = useRef<Player | null>(null);
  const instrumentRef = useRef(instrument);
  const micRef = useRef<Mic | null>(null);
  const followerRef = useRef<PhraseFollower | null>(null);
  const bpmRef = useRef(bpm);
  const rafRef = useRef(0);
  const passNotesRef = useRef<{ start: number; notes: { time: number; dur: number; startChar?: number; midi: number }[] } | null>(null);
  const [nowNote, setNowNote] = useState<number | null>(null);

  const phrases: Phrase[] = useMemo(() => (model ? makePhrases(model, bars) : []), [model, bars]);
  const phrasesRef = useRef<Phrase[]>([]);
  useEffect(() => {
    phrasesRef.current = phrases;
  });
  const phrase = phrases[Math.min(phraseIdx, Math.max(0, phrases.length - 1))];
  const phraseKey = (i: number) => `${bars}:${i}`;

  // Render notation with abcjs and build the practice model from the same object.
  useEffect(() => {
    let alive = true;
    (async () => {
      const abcjs: any = (await import("abcjs")).default;
      if (!alive || !scoreRef.current) return;
      const narrow = scoreRef.current.clientWidth < 640;
      const [visual] = abcjs.renderAbc(scoreRef.current, tune.abc, {
        add_classes: true,
        ...(narrow
          ? { staffwidth: Math.max(260, scoreRef.current.clientWidth - 24), wrap: { minSpacing: 1.6, maxSpacing: 2.6, preferredMeasuresPerLine: 2 }, scale: 0.95 }
          : { responsive: "resize" }),
        paddingtop: 0,
        paddingbottom: 4,
        paddingleft: 4,
        paddingright: 4,
        foregroundColor: "#13251b",
        selectionColor: "#b8862b",
        clickListener: (el: any) => {
          const m = el?.midiPitches?.[0]?.pitch;
          if (typeof m === "number") void playOne(instrumentRef.current, m);
        },
      });
      const md = buildModel(visual, tune.type);
      // startChar → SVG nodes, measure → SVG nodes
      const byChar = new Map<number, Element[]>();
      const byMeasure = new Map<number, Element[]>();
      for (const m of md.measures) {
        const list: Element[] = [];
        for (const el of m.els) {
          const nodes: Element[] = (el.abselem?.elemset ?? []).filter(Boolean);
          byChar.set(el.startChar, nodes);
          list.push(...nodes);
        }
        byMeasure.set(m.index, list);
      }
      charEls.current = byChar;
      measureEls.current = byMeasure;
      setModel(md);
    })();
    return () => {
      alive = false;
    };
  }, [tune.abc, tune.type]);

  useEffect(() => {
    instrumentRef.current = instrument;
    if (playerRef.current) playerRef.current.instrument = instrument;
  }, [instrument]);

  useEffect(() => {
    const load = () => {
      setLearned(learnedPhrases(tune.id));
      setKnownState(isKnown(tune.id));
    };
    load();
    window.addEventListener("reel-progress", load);
    return () => window.removeEventListener("reel-progress", load);
  }, [tune.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- phrases change shape with the bar count
    setRevealed(new Set());
  }, [bars]);

  // Highlight the selected phrase and hide unrevealed phrases in ear mode.
  useEffect(() => {
    if (!model) return;
    const inPhrase = new Set(phrase?.measures ?? []);
    const visible = new Set<number>();
    phrases.forEach((p, i) => {
      if (revealed.has(i) || learned.includes(phraseKey(i))) p.measures.forEach((m) => visible.add(m));
    });
    measureEls.current.forEach((nodes, mi) => {
      for (const n of nodes) {
        n.classList.toggle("ph-cur", inPhrase.has(mi));
        n.classList.toggle("ear-hidden", ear && !visible.has(mi));
      }
    });
    scoreRef.current?.classList.toggle("ear-on", ear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, phrase, phrases, ear, revealed, learned]);

  const expected = useMemo(() => {
    if (!model || !phrase) return [];
    return expectedNotes(timeline(model, phrase.measures, 0).notes);
  }, [model, phrase]);

  const resetFollower = useCallback(() => {
    if (!expected.length) return;
    const f = new PhraseFollower(expected.map((n) => n.midi), anyOctave);
    followerRef.current = f;
    setFollow({ hits: [...f.hits], pos: 0, slips: 0, done: false });
  }, [expected, anyOctave]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- new phrase, new follower
    resetFollower();
  }, [resetFollower]);

  const phraseIdxRef = useRef(phraseIdx);
  useEffect(() => {
    phraseIdxRef.current = phraseIdx;
  });
  const passKindRef = useRef<Pass["kind"] | null>(null);
  useEffect(() => {
    passKindRef.current = passKind;
  });

  const onPhraseHeard = useCallback(
    (slips: number) => {
      const i = phraseIdxRef.current;
      setRevealed((r) => new Set(r).add(i));
      setFlash(slips === 0 ? "Clean! Phrase learned ✓" : `Got it with ${slips} slip${slips > 1 ? "s" : ""} ✓`);
      if (slips <= 2) setPhraseLearned(tune.id, `${bars}:${i}`, true);
      const ph = phrasesRef.current[i];
      const total = followerRef.current?.expected.length ?? 0;
      trackSchola("reel", {
        kind: "practice",
        piece: tune.id,
        pieceTitle: tune.title,
        segment: ph?.label ?? i,
        score: total ? Math.max(0, 1 - slips / total) : null,
        mastered: slips <= 2,
        meta: { bars, total: phrasesRef.current.length, instrument: instrumentRef.current, source: "mic" },
      });
      setTimeout(() => setFlash(""), 2600);
    },
    [tune.id, tune.title, bars],
  );

  const toggleMic = async () => {
    if (micOn) {
      micRef.current?.stop();
      micRef.current = null;
      setMicOn(false);
      setLevel(0);
      setHeard(null);
      return;
    }
    setMicErr("");
    const mic = new Mic();
    try {
      await mic.start((f) => {
        setLevel(Math.min(1, Math.max(0, (20 * Math.log10(Math.max(f.rms, 1e-6)) + 60) / 50)));
        if (f.note === null) return;
        setHeard(f.note);
        // While the app itself is playing the phrase, don't listen (the mic would hear the speaker).
        if (passKindRef.current === "listen") return;
        const fl = followerRef.current;
        if (!fl || fl.done) return;
        fl.play(f.note);
        setFollow({ hits: [...fl.hits], pos: fl.pos, slips: fl.slips, done: fl.done });
        if (fl.done) onPhraseHeardRef.current(fl.slips);
      });
      micRef.current = mic;
      setMicOn(true);
      resetFollower();
    } catch (e) {
      setMicErr(e instanceof Error ? e.message : "Microphone unavailable");
    }
  };
  const onPhraseHeardRef = useRef(onPhraseHeard);
  useEffect(() => {
    onPhraseHeardRef.current = onPhraseHeard;
  });

  useEffect(() => () => {
    micRef.current?.stop();
    playerRef.current?.stop(false);
    cancelAnimationFrame(rafRef.current);
  }, []);

  // Cursor: highlight the sounding note.
  const startCursor = () => {
    cancelAnimationFrame(rafRef.current);
    let lastChar: number | undefined;
    const tick = () => {
      const p = passNotesRef.current;
      let cur: { startChar?: number; midi: number } | undefined;
      if (p) {
        const t = now() - p.start;
        cur = p.notes.find((n) => t >= n.time && t < n.time + n.dur);
      }
      const c = cur?.startChar;
      if (c !== lastChar) {
        if (lastChar !== undefined) charEls.current.get(lastChar)?.forEach((n) => n.classList.remove("now"));
        if (c !== undefined) charEls.current.get(c)?.forEach((n) => n.classList.add("now"));
        lastChar = c;
        setNowNote(cur ? cur.midi : null);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };
  const stopCursor = () => {
    cancelAnimationFrame(rafRef.current);
    charEls.current.forEach((nodes) => nodes.forEach((n) => n.classList.remove("now")));
    setNowNote(null);
    passNotesRef.current = null;
  };

  const stop = () => {
    playerRef.current?.stop();
  };

  const start = async (what: "phrase" | "tune") => {
    if (!model || !phrase) return;
    playerRef.current?.stop(false);
    setLoading(true);
    await unlock();
    await loadInstrument(instrument);
    setLoading(false);
    bpmRef.current = bpm;
    const measures = what === "tune" ? model.playOrder : phrase.measures;
    const first = model.measures[measures[0]];
    const countLen = first.metricOffset > 0 ? first.metricOffset : model.barLen;
    const secPerWhole = () => 60 / bpmRef.current / model.beat;
    const tl = timeline(model, measures, swing);
    const player = new Player(
      (n) => {
        const spw = secPerWhole();
        if (n === 0) {
          const cc: { time: number; accent: boolean }[] = [];
          for (let b = 0; b < countLen - 1e-9; b += model.beat) cc.push({ time: b * spw, accent: b === 0 });
          return { kind: "countin", notes: [], clicks: cc, length: countLen * spw };
        }
        if (what === "tune" && n > 1) return null;
        const turn = what === "phrase" && mode === "echo" && n % 2 === 0;
        if (!turn && n > 1 && what === "phrase" && ramp) bpmRef.current = Math.min(Math.max(target, bpm), bpmRef.current + 3);
        const s = secPerWhole();
        // On your turn the clicks always run, so you keep time.
        const withClicks = turn || metro;
        return {
          kind: turn ? "turn" : "listen",
          notes: turn ? [] : tl.notes.map((x) => ({ midi: x.midi, time: x.time * s, dur: x.dur * s, grace: x.grace })),
          clicks: withClicks ? tl.clicks.map((c) => ({ time: c.time * s, accent: c.accent })) : [],
          length: tl.length * s,
          meta: tl.notes.map((x) => ({ time: x.time * s, dur: x.dur * s, startChar: x.startChar, midi: x.midi })),
        };
      },
      (pass, at) => {
        setPassKind(pass.kind);
        setLiveBpm(Math.round(bpmRef.current));
        if (pass.kind === "listen") passNotesRef.current = { start: at, notes: pass.meta as never };
        else passNotesRef.current = null;
        if (pass.kind === "turn" || (pass.kind === "listen" && mode === "loop")) resetFollower();
      },
      () => {
        setPlaying(null);
        setPassKind(null);
        setLiveBpm(null);
        stopCursor();
      },
    );
    player.instrument = instrument;
    playerRef.current = player;
    setPlaying(what);
    startCursor();
    player.start();
  };

  const selectPhrase = (i: number) => {
    const wasPlaying = playing === "phrase";
    playerRef.current?.stop();
    setPhraseIdx(i);
    if (wasPlaying) setTimeout(() => void startRef.current("phrase"), 60);
  };
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });

  const isLearned = (i: number) => learned.includes(phraseKey(i));
  const phraseVisible = !ear || revealed.has(phraseIdx) || isLearned(phraseIdx);
  const learnedCount = phrases.filter((_, i) => isLearned(i)).length;

  return (
    <section className="trainer">
      <div className="known-row">
        <button
          className={known ? "known on" : "known"}
          onClick={() => {
            setKnown(tune.id, !known);
            if (!known) trackSchola("reel", { kind: "mastered", piece: tune.id, pieceTitle: tune.title, segment: "all", mastered: true });
          }}
          aria-pressed={known}
        >
          {known ? "★ In my tunes I know" : "☆ I know this tune"}
        </button>
        <span className="small">
          {learnedCount}/{phrases.length || "–"} phrases learned ({bars}-bar phrases)
        </span>
      </div>

      <div className="controls">
        <label>
          Sound
          <select value={instrument} onChange={(e) => setInstrument(e.target.value as Instrument)}>
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Phrase
          <select value={bars} onChange={(e) => { playerRef.current?.stop(); setBars(Number(e.target.value)); setPhraseIdx(0); }}>
            <option value={2}>2 bars</option>
            <option value={4}>4 bars</option>
          </select>
        </label>
        <label>
          Method
          <select value={mode} onChange={(e) => { playerRef.current?.stop(); setMode(e.target.value as Mode); }}>
            <option value="echo">Call &amp; response</option>
            <option value="loop">Loop (play along)</option>
          </select>
        </label>
        <label className="range">
          Tempo <b>{liveBpm ?? bpm}</b> bpm
          <input type="range" min={30} max={140} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} disabled={!!playing} />
        </label>
        <label className="range">
          {tune.type === "jig" || tune.type === "slip jig" ? "Lilt" : "Swing"} <b>{Math.round(swing * 100)}%</b>
          <input type="range" min={0} max={100} value={Math.round(swing * 100)} onChange={(e) => setSwing(Number(e.target.value) / 100)} disabled={!!playing} />
        </label>
        <label className="check">
          <input type="checkbox" checked={ramp} onChange={(e) => setRamp(e.target.checked)} /> Speed up each loop to
          <input type="number" min={40} max={160} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="num" />
        </label>
        <label className="check">
          <input type="checkbox" checked={metro} onChange={(e) => setMetro(e.target.checked)} /> Metronome
        </label>
        <label className="check">
          <input type="checkbox" checked={ear} onChange={(e) => setEar(e.target.checked)} /> Ear mode (hide the dots)
        </label>
      </div>

      <div className="phrases" role="tablist" aria-label="Phrases">
        {phrases.map((p, i) => (
          <button
            key={i}
            role="tab"
            aria-selected={i === phraseIdx}
            className={`chip ${i === phraseIdx ? "sel" : ""} ${isLearned(i) ? "learned" : ""}`}
            onClick={() => selectPhrase(i)}
            title={`Bars ${p.measures.map((m) => m + 1).join(", ")}`}
          >
            {p.label}
            {isLearned(i) ? " ✓" : ""}
          </button>
        ))}
      </div>

      <div className="transport">
        {playing ? (
          <button className="primary" onClick={stop}>
            ■ Stop
          </button>
        ) : (
          <>
            <button className="primary" onClick={() => start("phrase")} disabled={!model || loading}>
              {loading ? "Loading sound…" : `▶ Learn ${phrase?.label ?? ""}`}
            </button>
            <button onClick={() => start("tune")} disabled={!model || loading}>
              ▶ Whole tune
            </button>
          </>
        )}
        <button className={micOn ? "mic on" : "mic"} onClick={toggleMic}>
          {micOn ? "● Mic on" : "🎤 Check me with the mic"}
        </button>
        {ear && !phraseVisible && (
          <button className="link" onClick={() => setRevealed((r) => new Set(r).add(phraseIdx))}>
            Reveal this phrase
          </button>
        )}
        <button
          className="link"
          onClick={() => {
            const on = !isLearned(phraseIdx);
            setPhraseLearned(tune.id, phraseKey(phraseIdx), on);
            if (on) trackSchola("reel", { kind: "practice", piece: tune.id, pieceTitle: tune.title, segment: phrase?.label ?? phraseIdx, mastered: true, meta: { bars, total: phrases.length, source: "self" } });
          }}
        >
          {isLearned(phraseIdx) ? "Unmark phrase" : "Mark phrase learned"}
        </button>
      </div>

      <div className={`status ${passKind ?? ""}`} aria-live="polite">
        {passKind === "countin" && <span>Count-in…</span>}
        {passKind === "listen" && <span>🎧 Listen{mode === "loop" ? " and play along" : ""}…</span>}
        {passKind === "turn" && <span>🎶 Your turn: play it back</span>}
        {!passKind && <span>{phrase ? `${phrase.label}: bars ${phrase.measures.map((m) => m + 1).join("–").replace(/–.*–/, "–")}` : "Loading tune…"}</span>}
        {flash && <strong className="flash">{flash}</strong>}
      </div>

      {micOn || micErr ? (
        <div className="micpanel">
          {micErr ? (
            <p className="err">Microphone: {micErr}</p>
          ) : (
            <>
              <span className="meter" aria-label="Input level">
                <i style={{ width: `${level * 100}%` }} />
              </span>
              <span className="heard" data-testid="heard">
                {heard !== null ? `Heard ${midiName(heard)}` : "Play a note…"}
              </span>
              <label className="check">
                <input type="checkbox" checked={anyOctave} onChange={(e) => setAnyOctave(e.target.checked)} /> Any octave
              </label>
              <button className="link" onClick={resetFollower}>
                Restart check
              </button>
              {follow && (
                <span className="dots" data-testid="follow" data-done={follow.done ? "1" : "0"} data-pos={follow.pos}>
                  {follow.hits.map((h, i) => (
                    <i key={i} className={h ? "hit" : i === follow.pos ? "next" : ""} />
                  ))}
                  <small>
                    {follow.pos}/{follow.hits.length} notes{follow.slips ? ` · ${follow.slips} slips` : ""}
                  </small>
                </span>
              )}
              <p className="small">Headphones help: in call-and-response mode the mic only listens on your turn.</p>
            </>
          )}
        </div>
      ) : null}

      <div className="score-wrap">
        <div ref={scoreRef} className="score" aria-label={`Notation for ${tune.title}`} />
        {ear && <p className="ear-note">Ear mode: notes stay hidden until you play the phrase back (mic) or reveal it.</p>}
      </div>

      {instrument === "whistle" && (
        <div className="fingering">
          <div className="big">
            {nowNote !== null || heard !== null ? (
              <WhistleChart midi={(nowNote ?? heard)!} size="lg" active />
            ) : (
              <p className="small">D whistle fingering for the note being played appears here.</p>
            )}
          </div>
          <div className="row" aria-label="Fingerings for this phrase">
            {expected.map((n, i) => (
              <WhistleChart key={i} midi={n.midi} hidden={!phraseVisible} active={follow?.pos === i && micOn} />
            ))}
          </div>
          <p className="small">● covered · ○ open · ◐ half-holed · “+” = second octave (blow a little harder).</p>
        </div>
      )}
    </section>
  );
}
