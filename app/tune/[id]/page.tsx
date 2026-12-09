import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trainer } from "@/components/Trainer";
import { getTune, keyLabel, tunes, SOURCE } from "@/lib/tunes";

export function generateStaticParams() {
  return tunes.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = getTune(id);
  if (!t) return {};
  return {
    title: `${t.title} (${t.type}, ${keyLabel(t.key)}) · Reel`,
    description: `Learn ${t.title}, a ${t.type} in ${keyLabel(t.key)}, by ear, phrase by phrase, on tin whistle, fiddle or flute. From O'Neill's Music of Ireland (1903), no. ${t.oneill}.`,
  };
}

export default async function TunePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = getTune(id);
  if (!t) notFound();
  const meter = t.meter === "C|" ? "2/2" : t.meter === "C" ? "4/4" : t.meter;
  return (
    <main className="tune">
      <nav className="crumbs">
        <Link href="/">← All tunes</Link>
      </nav>
      <header className="tune-head">
        <p className="kicker">
          {t.type} · {keyLabel(t.key)} · {meter}
        </p>
        <h1>{t.title}</h1>
      </header>
      <Trainer tune={t} />
      <aside className="credit">
        <h3>Source &amp; credit</h3>
        <p>
          Tune no. {t.oneill} in {SOURCE.compiler}, <em>{SOURCE.book}</em> (Chicago, {SOURCE.year}), public domain. ABC
          transcription by <strong>{t.transcriber}</strong>, distributed in the{" "}
          <a href={SOURCE.corpus} rel="noopener">
            music21 corpus (oneills1850)
          </a>
          . Reel plays this setting exactly as transcribed (headers trimmed); swing and tempo are applied at playback.
        </p>
        <details>
          <summary>Show the ABC</summary>
          <pre>{t.abc}</pre>
        </details>
      </aside>
    </main>
  );
}
