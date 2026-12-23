import { LEVEL_LABEL, dayLabel, fmt, type SpotConditions } from "@/lib/conditions";

export function RadarTable({ data }: { data: SpotConditions[] }) {
  const dates = data[0]?.days.map((d) => d.date) ?? [];
  return (
    <div className="radar-table" role="region" aria-label="Big-Wave-Radar Tabelle" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th scope="col">Spot</th>
            {dates.map((d) => (
              <th key={d} scope="col">{dayLabel(d)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((c) => (
            <tr key={c.spot.id} className={c.spot.focus ? "is-focus" : ""}>
              <th scope="row">
                <a href={`#spot-${c.spot.id}`}>{c.spot.name}</a>
              </th>
              {c.days.map((d) => (
                <td key={d.date} className={`lvl lvl--${d.level}`} title={`${LEVEL_LABEL[d.level]}: Swell ${fmt(d.swellMax, 1, " m")}, Periode ${fmt(d.period, 0, " s")}`}>
                  <span className="lvl__h">{fmt(d.swellMax, 1)}</span>
                  <span className="lvl__p">{fmt(d.period, 0, "s")}</span>
                  <span className="sr-only">{LEVEL_LABEL[d.level]}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
