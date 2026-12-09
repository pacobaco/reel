import { TuneBrowser } from "@/components/TuneBrowser";
import { tunes } from "@/lib/tunes";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="home">
      <header className="hero">
        <p className="kicker">Schola Saga · Department of Folk Traditions</p>
        <h1>Reel</h1>
        <p className="lede">
          Learn Irish tunes the way they have always been passed on: by ear, one phrase at a time. Hear two bars, play them
          back, loop until they sit under your fingers, then move on. The dots stay hidden in ear mode until you&apos;ve
          played the phrase.
        </p>
        <ul className="features">
          <li>Tin whistle, fiddle or flute</li>
          <li>Call &amp; response loops</li>
          <li>Swing &amp; jig lilt</li>
          <li>Speed up each pass</li>
          <li>Mic note checking</li>
          <li>D-whistle fingerings</li>
        </ul>
        <p className="start">
          New to this? Try <Link href="/tune/kerry-cobbler">The Kerry Cobbler</Link> (jig) or{" "}
          <Link href="/tune/drowsy-maggie">Drowsy Maggie</Link> (reel).
        </p>
      </header>
      <section className="shelf">
        <h2>The tune book</h2>
        <TuneBrowser tunes={tunes} />
      </section>
      <section className="about-blurb">
        <h2>Where the tunes come from</h2>
        <p>
          Every tune is taken note-for-note from Francis O&apos;Neill&apos;s <em>Music of Ireland</em> (Chicago, 1903), the
          great collection of Irish dance music, now in the public domain. The ABC transcriptions were made by volunteers
          and are distributed in the music21 corpus; each tune page credits its transcriber and O&apos;Neill number.
          Settings played in sessions today often differ a little from O&apos;Neill&apos;s, which is part of the tradition.
          <Link href="/about"> Sources &amp; licenses →</Link>
        </p>
        <p className="small">Progress (&ldquo;tunes I know&rdquo;, learned phrases) is saved in this browser only.</p>
      </section>
    </main>
  );
}
