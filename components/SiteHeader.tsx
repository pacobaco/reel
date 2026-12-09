import Link from "next/link";
import { ScholaButton } from "./ScholaButton";

export function SiteHeader() {
  return (
    <div className="site-bar">
      <Link href="/" className="site-brand" aria-label="Reel home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/emblem.svg" alt="" width={40} height={40} className="site-emblem" />
        <span className="site-wordmark">Reel</span>
      </Link>
      <nav className="site-nav">
        <Link href="/about">Sources</Link>
        <a href="https://schola.sagadoglabs.com" rel="noopener">Schola Saga</a>
        <ScholaButton />
        <a className="site-credit" href="https://sagadoglabs.com" rel="noopener">
          by Saga Dog Labs
        </a>
      </nav>
    </div>
  );
}
