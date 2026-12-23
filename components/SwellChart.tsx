import { dayLabel, type SpotConditions } from "@/lib/conditions";

/** 7-day hourly swell chart with the spot's big-wave threshold. */
export function SwellChart({ c }: { c: SpotConditions }) {
  const h = c.hourly;
  if (!h || h.time.length === 0) return null;
  const W = 840;
  const H = 220;
  const pad = { l: 36, r: 12, t: 16, b: 28 };
  const vals = h.swell.map((v, i) => v ?? h.wave[i] ?? 0);
  const waves = h.wave.map((v) => v ?? 0);
  const max = Math.max(c.spot.bigSwell * 1.25, ...waves, ...vals) * 1.1;
  const x = (i: number) => pad.l + (i / (h.time.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = (arr: number[]) => arr.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const area = `${line(vals)}L${x(vals.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const ticks = [];
  for (let v = 0; v <= max; v += max > 8 ? 2 : 1) ticks.push(v);
  const dayStarts = h.time.map((t, i) => (t.endsWith("T00:00") ? i : -1)).filter((i) => i >= 0);
  const nowIdx = h.time.findIndex((t) => t >= c.now.time);
  const peak = vals.reduce((best, v, i) => (v > vals[best] ? i : best), 0);

  return (
    <figure className="chart">
      <figcaption>
        Swell-Prognose 7 Tage (stündlich) · gestrichelt: Big-Wave-Schwelle {c.spot.bigSwell} m
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Swell-Prognose für ${c.spot.name}, Maximum ${vals[peak].toFixed(1)} Meter`}>
        <defs>
          <linearGradient id="swellFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="chart__grid" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="chart__tick">{v}m</text>
          </g>
        ))}
        {dayStarts.map((i) => (
          <g key={i}>
            <line x1={x(i)} x2={x(i)} y1={pad.t} y2={H - pad.b} className="chart__grid" />
            <text x={x(i) + 4} y={H - 8} className="chart__tick">{dayLabel(h.time[i].slice(0, 10))}</text>
          </g>
        ))}
        <path d={area} fill="url(#swellFill)" />
        <path d={line(waves)} className="chart__wave" />
        <path d={line(vals)} className="chart__swell" />
        <line x1={pad.l} x2={W - pad.r} y1={y(c.spot.bigSwell)} y2={y(c.spot.bigSwell)} className="chart__threshold" />
        {nowIdx > 0 && <line x1={x(nowIdx)} x2={x(nowIdx)} y1={pad.t} y2={H - pad.b} className="chart__now" />}
        <circle cx={x(peak)} cy={y(vals[peak])} r="4" className="chart__peak" />
        <text x={x(peak)} y={y(vals[peak]) - 8} textAnchor="middle" className="chart__peaklabel">
          {vals[peak].toFixed(1)} m
        </text>
      </svg>
      <div className="chart__legend">
        <span className="lg lg--swell">Swell</span>
        <span className="lg lg--wave">Wellenhöhe gesamt</span>
        <span className="lg lg--now">Jetzt</span>
      </div>
    </figure>
  );
}
