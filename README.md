# Reel

Irish traditional tunes, learned by ear, phrase by phrase. The folk department of [Schola Saga](https://schola.sagadoglabs.com), by [Saga Dog Labs](https://sagadoglabs.com). Live at https://reel.sagadoglabs.com.

- 57 tunes (reels, double and slip jigs, hornpipes, a set dance, a march, slow airs) from Francis O'Neill, *O'Neill's Music of Ireland* (Chicago, 1903), public domain. ABC transcriptions by the volunteers credited on each tune page, from the music21 corpus (`oneills1850`).
- abcjs parses and engraves the ABC; `lib/model.ts` splits each tune into parts and 2/4-bar phrases (pickups, 1st/2nd endings) and applies swing / jig lilt at playback.
- Tone.js sampler with FluidR3 GM samples (MIT) for whistle, fiddle (violin) and flute.
- Mic checking: YIN pitch detection + a forgiving note follower (`lib/pitch.ts`), all in the browser.
- D-whistle fingering charts, ear mode, call-and-response loops with tempo ramp, "tunes I know" in localStorage, optional Schola sign-in / progress events.

Why not The Session? Its data license prohibits processing the material with LLMs or using it in LLM-related applications, so Reel uses a public-domain source.

Rebuild data: `node scripts/parse-oneills.mjs` (expects the corpus ABC files in `oneills/`), then `node scripts/build-tunes.mjs all.json`. Tests: `node scripts/test-model.ts`, `node scripts/test-pitch.ts`.
