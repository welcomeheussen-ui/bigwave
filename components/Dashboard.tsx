"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { SPOTS, photoUrl } from "@/lib/spots";
import { loadConditions, type SpotConditions } from "@/lib/conditions";
import { CamView, PhotoCredit } from "./CamView";
import { ConditionPanel } from "./ConditionPanel";
import { SwellChart } from "./SwellChart";
import { RadarTable } from "./RadarTable";

const WorldMap = dynamic(() => import("./WorldMap").then((m) => m.WorldMap), {
  ssr: false,
  loading: () => <div className="worldmap worldmap--loading">Karte lädt …</div>,
});

const REFRESH_MS = 15 * 60 * 1000;

export function Dashboard() {
  const [data, setData] = useState<SpotConditions[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    try {
      const d = await loadConditions(SPOTS, 7);
      setData(d);
      setError(null);
      setUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unbekannter Fehler");
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(t);
  }, [refresh]);

  const byId = (id: string) => data?.find((c) => c.spot.id === id);
  const nazare = SPOTS.find((s) => s.focus)!;
  const nazareC = byId(nazare.id);
  const portugal = SPOTS.filter((s) => s.portugal && !s.focus);
  const world = SPOTS.filter((s) => !s.portugal);

  return (
    <>
      <section id="nazare" className="hero" aria-labelledby="nazare-title">
        <div className="hero__intro" style={{ backgroundImage: `linear-gradient(90deg, rgba(6,18,31,.92) 0%, rgba(6,18,31,.6) 55%, rgba(6,18,31,.15) 100%), url("${photoUrl(nazare.photo, 1600)}")` }}>
          <p className="eyebrow">Fokus-Spot · Portugal</p>
          <h1 id="nazare-title">Nazaré live: Cams, Bedingungen und die nächste grosse Welle</h1>
          <p className="lead">{nazare.blurb}</p>
          <div className="hero__credit"><PhotoCredit photo={nazare.photo} /></div>
        </div>
        <div className="hero__grid">
          <CamView cams={nazare.cams} large spotName={nazare.name} />
          <aside aria-label="Aktuelle Bedingungen Nazaré">
            {nazareC ? <ConditionPanel c={nazareC} /> : <PanelSkeleton error={error} onRetry={refresh} />}
          </aside>
        </div>
        {nazareC && <SwellChart c={nazareC} />}
        <p className="note">
          Hinweis: Die Werte stammen aus dem Open-Meteo-Meeresmodell für einen Punkt vor der Küste. Der Nazaré-Canyon verstärkt
          die Wellen an der Praia do Norte stark, die Brecher am Leuchtturm sind an grossen Tagen oft zwei- bis dreimal so hoch.
        </p>
      </section>

      <section id="portugal" className="section" aria-labelledby="pt-title">
        <h2 id="pt-title">Algarve-Westküste: Monte Clérigo und Arrifana</h2>
        <div className="spot-grid spot-grid--two">
          {portugal.map((s) => (
            <SpotCard key={s.id} spotId={s.id} data={byId(s.id)} error={error} onRetry={refresh} />
          ))}
        </div>
      </section>

      <section id="radar" className="section" aria-labelledby="radar-title">
        <div className="section__head">
          <h2 id="radar-title">Big-Wave-Radar: Wo läuft es in den nächsten 7 Tagen?</h2>
          <p className="forecast-flag">Prognose · Open-Meteo Marine</p>
        </div>
        <div className="legend" aria-label="Legende">
          <span className="lvl-chip lvl--ruhig">Ruhig</span>
          <span className="lvl-chip lvl--solide">Solide (ab 60 % der Spot-Schwelle)</span>
          <span className="lvl-chip lvl--big">Big Wave (Spot-Schwelle und 13 s+)</span>
          <span className="lvl-chip lvl--xxl">XXL (8 m+ Swell bei 15 s+)</span>
        </div>
        {data ? (
          <div className="radar">
            <WorldMap data={data} />
            <RadarTable data={data} />
          </div>
        ) : (
          <PanelSkeleton error={error} onRetry={refresh} />
        )}
        <p className="note">
          Werte pro Tag: maximaler Swell in Metern und längste Swell-Periode in Sekunden. Big-Wave-Schwelle je Spot: Nazaré,
          Jaws, Mavericks und Mullaghmore 4,5 m, Teahupoʻo, Monte Clérigo und Arrifana 3 m, Puerto Escondido 2,5 m. Wind,
          Gezeiten und Swell-Richtung entscheiden zusätzlich, ob ein Spot wirklich bricht.
        </p>
      </section>

      <section id="spots" className="section" aria-labelledby="world-title">
        <h2 id="world-title">Big-Wave-Spots weltweit</h2>
        <div className="spot-grid">
          {world.map((s) => (
            <SpotCard key={s.id} spotId={s.id} data={byId(s.id)} error={error} onRetry={refresh} />
          ))}
        </div>
      </section>

      <p className="updated" aria-live="polite">
        {updated ? `Aktualisiert um ${updated.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })} · lädt alle 15 Minuten neu` : "Lade Live-Daten …"}
      </p>
    </>
  );
}

function SpotCard({
  spotId,
  data,
  error,
  onRetry,
}: {
  spotId: string;
  data?: SpotConditions;
  error: string | null;
  onRetry: () => void;
}) {
  const spot = SPOTS.find((s) => s.id === spotId)!;
  return (
    <article id={`spot-${spot.id}`} className="spot">
      <header className="spot__head">
        <h3>{spot.name}</h3>
        <p>
          {spot.region}, {spot.country}
        </p>
      </header>
      <CamView cams={spot.cams} spotName={spot.name} photo={spot.photo} />
      {data ? <ConditionPanel c={data} compact /> : <PanelSkeleton error={error} onRetry={onRetry} />}
      <p className="spot__blurb">{spot.blurb}</p>
    </article>
  );
}

function PanelSkeleton({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (error)
    return (
      <div className="cond cond--error" role="alert">
        <p>Die Live-Daten konnten gerade nicht geladen werden ({error}).</p>
        <button onClick={onRetry}>Erneut laden</button>
      </div>
    );
  return <div className="cond cond--loading" aria-busy="true">Lade Bedingungen …</div>;
}
