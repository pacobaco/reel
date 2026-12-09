"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TYPE_LABEL, TYPE_ORDER, keyLabel, whistleFriendly, type Tune, type TuneType } from "@/lib/tunes";
import { knownTunes } from "@/lib/progress";

export function TuneBrowser({ tunes }: { tunes: Tune[] }) {
  const [type, setType] = useState<TuneType | "all">("all");
  const [key, setKey] = useState("all");
  const [onlyKnown, setOnlyKnown] = useState<"all" | "known" | "new">("all");
  const [q, setQ] = useState("");
  const [known, setKnown] = useState<Record<string, number>>({});
  useEffect(() => {
    const load = () => setKnown(knownTunes());
    load();
    window.addEventListener("reel-progress", load);
    return () => window.removeEventListener("reel-progress", load);
  }, []);
  const keys = useMemo(() => [...new Set(tunes.map((t) => t.key))].sort(), [tunes]);
  const shown = tunes.filter(
    (t) =>
      (type === "all" || t.type === type) &&
      (key === "all" || t.key === key) &&
      (onlyKnown === "all" || (onlyKnown === "known" ? known[t.id] : !known[t.id])) &&
      (!q || t.title.toLowerCase().includes(q.toLowerCase())),
  );
  const nKnown = Object.keys(known).filter((id) => tunes.some((t) => t.id === id)).length;
  return (
    <div className="browser">
      <div className="filters">
        <div className="types" role="group" aria-label="Tune type">
          <button className={type === "all" ? "chip sel" : "chip"} onClick={() => setType("all")}>
            All ({tunes.length})
          </button>
          {TYPE_ORDER.filter((ty) => tunes.some((t) => t.type === ty)).map((ty) => (
            <button key={ty} className={type === ty ? "chip sel" : "chip"} onClick={() => setType(ty)}>
              {TYPE_LABEL[ty]} ({tunes.filter((t) => t.type === ty).length})
            </button>
          ))}
        </div>
        <div className="row">
          <label>
            Key
            <select value={key} onChange={(e) => setKey(e.target.value)}>
              <option value="all">Any key</option>
              {keys.map((k) => (
                <option key={k} value={k}>
                  {keyLabel(k)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Show
            <select value={onlyKnown} onChange={(e) => setOnlyKnown(e.target.value as never)}>
              <option value="all">All tunes</option>
              <option value="known">Tunes I know ({nKnown})</option>
              <option value="new">Still to learn</option>
            </select>
          </label>
          <input type="search" placeholder="Search tunes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tunes" />
        </div>
      </div>
      <ul className="tunes">
        {shown.map((t) => (
          <li key={t.id}>
            <Link href={`/tune/${t.id}`}>
              <span className={`type t-${t.type.replace(" ", "-")}`}>{t.type}</span>
              <strong>{t.title}</strong>
              <span className="meta-row">
                <span>{keyLabel(t.key)}</span>
                <span>{t.meter === "C|" ? "2/2" : t.meter === "C" ? "4/4" : t.meter}</span>
                <span>O&apos;Neill #{t.oneill}</span>
              </span>
              <span className="badges">
                {known[t.id] ? <em className="known">★ I know it</em> : null}
                {whistleFriendly(t) ? <em>D whistle</em> : <em className="warn">beyond whistle range</em>}
              </span>
            </Link>
          </li>
        ))}
        {!shown.length && <li className="empty">No tunes match those filters.</li>}
      </ul>
    </div>
  );
}
