import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <span>
        Reel · the folk department of <a className="plain" href="https://schola.sagadoglabs.com">Schola Saga</a>. Tunes from
        Francis O&apos;Neill&apos;s <em>Music of Ireland</em> (1903, public domain), ABC by the volunteers credited on each tune
        page. <Link className="plain" href="/about">Sources &amp; licenses</Link>.
      </span>
      <a href="https://sagadoglabs.com" rel="noopener">
        by Saga Dog Labs
      </a>
    </footer>
  );
}
