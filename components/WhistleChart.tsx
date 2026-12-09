import { whistleFingering } from "@/lib/whistle";
import { midiName } from "@/lib/pitch";

export function WhistleChart({ midi, size = "sm", active = false, hidden = false }: { midi: number; size?: "sm" | "lg"; active?: boolean; hidden?: boolean }) {
  const f = whistleFingering(midi);
  const w = size === "lg" ? 34 : 20;
  const r = w * 0.34;
  const gap = w * 0.92;
  const h = gap * 6 + w * 0.7;
  return (
    <figure className={`whistle ${size} ${active ? "active" : ""} ${hidden ? "veiled" : ""}`} title={f ? `${f.note}${f.octave === 2 ? " (second octave, blow harder)" : ""}${f.alt ? ` · ${f.alt}` : ""}` : "Out of D-whistle range"}>
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
        <rect x={w * 0.18} y={0} width={w * 0.64} height={h} rx={w * 0.2} className="body" />
        {f
          ? f.holes.map((c, i) => {
              const cy = w * 0.5 + i * gap + (i >= 3 ? w * 0.22 : 0) - (i >= 3 ? w * 0.22 : 0);
              return (
                <g key={i}>
                  <circle cx={w / 2} cy={cy} r={r} className="hole" />
                  {c === 1 && <circle cx={w / 2} cy={cy} r={r} className="cover" />}
                  {c === 0.5 && <path d={`M${w / 2} ${cy - r} A${r} ${r} 0 0 0 ${w / 2} ${cy + r}Z`} className="cover" />}
                </g>
              );
            })
          : null}
      </svg>
      <figcaption>
        {hidden ? "?" : f ? `${f.note}${f.octave === 2 ? "+" : ""}` : midiName(midi)}
      </figcaption>
    </figure>
  );
}
