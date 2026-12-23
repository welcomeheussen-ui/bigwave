"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { LEVEL_LABEL, dayLabel, fmt, type Level, type SpotConditions } from "@/lib/conditions";

const COLORS: Record<Level, string> = { ruhig: "#4b6b85", solide: "#2bb3c0", big: "#ffb020", xxl: "#ff3d5a" };
const RANK: Record<Level, number> = { ruhig: 0, solide: 1, big: 2, xxl: 3 };

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
}

export function WorldMap({ data }: { data: SpotConditions[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | null = null;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !ref.current) return;
      map = L.map(ref.current, { worldCopyJump: true, scrollWheelZoom: false, zoomControl: true }).setView([25, -40], 2);
      // Esri basemap: works without an API key (CARTO now answers keyless requests with an "API key required" tile).
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        attribution: "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
        maxZoom: 16,
      }).addTo(map);
      for (const c of data) {
        const best = c.days.reduce<SpotConditions["days"][number] | null>(
          (b, d) => (!b || RANK[d.level] > RANK[b.level] || (RANK[d.level] === RANK[b.level] && (d.swellMax ?? 0) > (b.swellMax ?? 0)) ? d : b),
          null,
        );
        const level = best?.level ?? "ruhig";
        const marker = L.circleMarker(c.spot.land, {
          radius: c.spot.focus ? 12 : 8 + RANK[level] * 2,
          color: "#fff",
          weight: c.spot.focus ? 3 : 1.5,
          fillColor: COLORS[level],
          fillOpacity: 0.9,
          className: level === "big" || level === "xxl" ? "pulse" : "",
        }).addTo(map);
        const win = c.nextBig
          ? `Big-Wave-Fenster: <b>${escapeHtml(dayLabel(c.nextBig.date))}</b> (${fmt(c.nextBig.swellMax, 1, " m")} @ ${fmt(c.nextBig.period, 0, " s")})`
          : `Max. in 7 Tagen: ${fmt(best?.swellMax ?? null, 1, " m")} · ${LEVEL_LABEL[level]}`;
        marker.bindPopup(
          `<strong>${escapeHtml(c.spot.name)}</strong><br>${escapeHtml(c.spot.country)}<br>Jetzt: ${fmt(c.now.waveHeight, 1, " m")} · ${fmt(c.now.swellPeriod, 0, " s")}<br>${win}<br><a href="#spot-${c.spot.id}">Zum Spot</a><br><em>Prognose</em>`,
        );
        marker.bindTooltip(escapeHtml(c.spot.name), { direction: "top" });
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [data]);

  return <div ref={ref} className="worldmap" aria-label="Weltkarte der Big-Wave-Spots mit Prognose" role="application" />;
}
