import type { Metadata } from "next";
import { tunes, SOURCE } from "@/lib/tunes";

export const metadata: Metadata = { title: "Sources & licenses · Reel" };

export default function About() {
  const credits = [...new Set(tunes.map((t) => t.transcriber))].sort();
  return (
    <main className="tune">
      <h1>Sources &amp; licenses</h1>
      <h2>The tunes</h2>
      <p>
        All {tunes.length} tunes come from {SOURCE.compiler}&apos;s <em>{SOURCE.book}</em>, published in Chicago in{" "}
        {SOURCE.year}. The book and its melodies are in the public domain. The ABC transcriptions were typed in by volunteers
        in the late 1990s and are distributed, with their permission, in the{" "}
        <a href={SOURCE.corpus}>music21 corpus</a> (folder <code>oneills1850</code>; music21 is BSD-licensed and its corpus
        notes cover permissions for each collection). Each tune page names its transcriber and O&apos;Neill number.
      </p>
      <p>Transcribers: {credits.join(", ")}.</p>
      <p>
        Reel doesn&apos;t invent or rewrite tunes. It trims the ABC headers, then splits each tune into parts and 2- or 4-bar
        phrases automatically. Swing, lilt and tempo are applied at playback, so the notation shows O&apos;Neill&apos;s
        setting as printed.
      </p>
      <h2>Why not The Session?</h2>
      <p>
        <a href="https://thesession.org">The Session</a> is the best-known tune site, but its data license forbids
        processing the material with large language models or using it in any LLM-related application. Saga Dog Labs
        builds with AI tools, so Reel uses a public-domain source instead. If you play in sessions, The Session is still
        the place to find today&apos;s common settings.
      </p>
      <h2>Sounds &amp; software</h2>
      <ul>
        <li>
          Instrument samples: FluidR3 GM soundfont (Frank Wen, MIT license), via{" "}
          <a href="https://github.com/gleitz/midi-js-soundfonts">gleitz/midi-js-soundfonts</a>: whistle, violin (fiddle)
          and flute.
        </li>
        <li>
          Notation and ABC parsing: <a href="https://www.abcjs.net">abcjs</a> (MIT). Audio: <a href="https://tonejs.github.io">Tone.js</a> (MIT).
        </li>
        <li>
          Mic pitch detection: the YIN algorithm (de Cheveigné &amp; Kawahara, 2002), running entirely in your browser.
          Nothing is recorded or uploaded.
        </li>
      </ul>
    </main>
  );
}
