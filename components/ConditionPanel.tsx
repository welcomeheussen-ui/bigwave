import {
  LEVEL_LABEL,
  beaufort,
  classify,
  compass,
  dayLabel,
  fmt,
  wavePower,
  windType,
  type SpotConditions,
} from "@/lib/conditions";

const WIND_LABEL = { offshore: "Offshore", sideshore: "Sideshore", onshore: "Onshore" } as const;

export function Arrow({ deg, label }: { deg: number | null; label: string }) {
  if (deg == null) return null;
  // Meteorological direction = where it comes FROM; arrow points where it goes.
  return (
    <span className="arrow" style={{ transform: `rotate(${deg + 180}deg)` }} role="img" aria-label={label}>
      ↑
    </span>
  );
}

export function ConditionPanel({ c, compact = false }: { c: SpotConditions; compact?: boolean }) {
  const n = c.now;
  const level = classify(c.spot, n.swellHeight, n.swellPeriod);
  const bft = beaufort(n.windSpeed);
  const wt = windType(c.spot, n.windDirection);
  const power = wavePower(n.swellHeight, n.swellPeriod);

  return (
    <div className={`cond ${compact ? "cond--compact" : ""}`}>
      <div className="cond__head">
        <span className={`badge badge--${level}`}>{LEVEL_LABEL[level]}</span>
        <span className="cond__time">Stand {n.time ? n.time.slice(11, 16) : "–"} Ortszeit</span>
      </div>

      <div className="cond__hero">
        <div>
          <div className="cond__big">{fmt(n.waveHeight, 1)}<span> m</span></div>
          <div className="cond__label">Wellenhöhe (signifikant)</div>
        </div>
        <div>
          <div className="cond__big cond__big--sm">{fmt(n.swellPeriod, 0)}<span> s</span></div>
          <div className="cond__label">Swell-Periode</div>
        </div>
      </div>

      <dl className="cond__grid">
        <div>
          <dt>Swell</dt>
          <dd>
            {fmt(n.swellHeight, 1, " m")} <Arrow deg={n.swellDirection} label={`Swell aus ${compass(n.swellDirection)}`} />{" "}
            {compass(n.swellDirection)}
          </dd>
        </div>
        <div>
          <dt>Wellenenergie</dt>
          <dd>{power == null ? "–" : `${Math.round(power)} kW/m`}</dd>
        </div>
        <div>
          <dt>Wind</dt>
          <dd>
            {fmt(n.windSpeed, 0, " km/h")} {bft != null && <>· {bft} Bft</>}{" "}
            <Arrow deg={n.windDirection} label={`Wind aus ${compass(n.windDirection)}`} /> {compass(n.windDirection)}
          </dd>
        </div>
        <div>
          <dt>Böen</dt>
          <dd>
            {fmt(n.windGusts, 0, " km/h")} {wt && <span className={`wind wind--${wt}`}>{WIND_LABEL[wt]}</span>}
          </dd>
        </div>
        {!compact && (
          <>
            <div>
              <dt>Wasser</dt>
              <dd>{fmt(n.seaTemp, 1, " °C")}</dd>
            </div>
            <div>
              <dt>Luft</dt>
              <dd>{fmt(n.airTemp, 0, " °C")}</dd>
            </div>
          </>
        )}
      </dl>

      <div className="cond__next">
        {c.nextBig ? (
          <>
            Nächstes Big-Wave-Fenster: <strong>{dayLabel(c.nextBig.date)}</strong> · {fmt(c.nextBig.swellMax, 1, " m")} @{" "}
            {fmt(c.nextBig.period, 0, " s")} <span className="muted">(Prognose)</span>
          </>
        ) : (
          <>Kein Big-Wave-Fenster in den nächsten 7 Tagen <span className="muted">(Prognose)</span></>
        )}
      </div>
    </div>
  );
}
