import { SPOTS, type Spot } from "./spots";

export type Level = "ruhig" | "solide" | "big" | "xxl";

export type DayForecast = {
  date: string;
  waveMax: number | null;
  swellMax: number | null;
  period: number | null;
  direction: number | null;
  level: Level;
};

export type SpotConditions = {
  spot: Spot;
  now: {
    time: string;
    waveHeight: number | null;
    wavePeriod: number | null;
    swellHeight: number | null;
    swellPeriod: number | null;
    swellDirection: number | null;
    seaTemp: number | null;
    windSpeed: number | null;
    windGusts: number | null;
    windDirection: number | null;
    airTemp: number | null;
  };
  days: DayForecast[];
  hourly?: { time: string[]; wave: (number | null)[]; swell: (number | null)[]; period: (number | null)[] };
  nextBig: DayForecast | null;
};

/** XXL rule from the agreed plan: 8 m+ swell at 15 s+ period. */
export const XXL_SWELL = 8;
export const XXL_PERIOD = 15;
export const BIG_PERIOD = 13;

export function classify(spot: Spot, swell: number | null, period: number | null): Level {
  if (swell == null) return "ruhig";
  const p = period ?? 0;
  if (swell >= XXL_SWELL && p >= XXL_PERIOD) return "xxl";
  if (swell >= spot.bigSwell && p >= BIG_PERIOD) return "big";
  if (swell >= spot.bigSwell * 0.6) return "solide";
  return "ruhig";
}

export const LEVEL_LABEL: Record<Level, string> = {
  ruhig: "Ruhig",
  solide: "Solide",
  big: "Big Wave",
  xxl: "XXL",
};

/** Rough deep-water wave power in kW per metre of wave crest: P ≈ 0.49 · H² · T. */
export function wavePower(h: number | null, t: number | null): number | null {
  if (h == null || t == null) return null;
  return 0.49 * h * h * t;
}

const BEAUFORT = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
export function beaufort(kmh: number | null): number | null {
  if (kmh == null) return null;
  const i = BEAUFORT.findIndex((b) => kmh < b);
  return i === -1 ? 12 : i;
}

export function windType(spot: Spot, from: number | null): "offshore" | "sideshore" | "onshore" | null {
  if (from == null) return null;
  let d = Math.abs(from - spot.offshoreFrom) % 360;
  if (d > 180) d = 360 - d;
  if (d <= 60) return "offshore";
  if (d >= 120) return "onshore";
  return "sideshore";
}

const DIRS = ["N", "NNO", "NO", "ONO", "O", "OSO", "SO", "SSO", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function compass(deg: number | null): string {
  if (deg == null) return "–";
  return DIRS[Math.round(((deg % 360) / 22.5)) % 16];
}

type MarineResp = {
  current: Record<string, number | string | null>;
  daily: Record<string, (number | null)[]> & { time: string[] };
  hourly?: Record<string, (number | null)[]> & { time: string[] };
};
type WeatherResp = { current: Record<string, number | string | null> };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export async function loadConditions(spots: Spot[] = SPOTS, days = 7): Promise<SpotConditions[]> {
  const lat = spots.map((s) => s.sea[0]).join(",");
  const lon = spots.map((s) => s.sea[1]).join(",");
  const wlat = spots.map((s) => s.land[0]).join(",");
  const wlon = spots.map((s) => s.land[1]).join(",");

  const marineUrl =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}` +
    `&current=wave_height,wave_period,swell_wave_height,swell_wave_period,swell_wave_peak_period,swell_wave_direction,sea_surface_temperature` +
    `&daily=wave_height_max,swell_wave_height_max,swell_wave_period_max,swell_wave_peak_period_max,swell_wave_direction_dominant` +
    `&hourly=wave_height,swell_wave_height,swell_wave_period` +
    `&timezone=auto&forecast_days=${days}`;
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${wlat}&longitude=${wlon}` +
    `&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m&timezone=auto&wind_speed_unit=kmh`;

  const [mRes, wRes] = await Promise.all([fetch(marineUrl), fetch(weatherUrl)]);
  if (!mRes.ok) throw new Error(`Marine API ${mRes.status}`);
  const mJson = await mRes.json();
  const wJson = wRes.ok ? await wRes.json() : null;
  const marine: MarineResp[] = Array.isArray(mJson) ? mJson : [mJson];
  const weather: (WeatherResp | null)[] = wJson ? (Array.isArray(wJson) ? wJson : [wJson]) : spots.map(() => null);

  return spots.map((spot, i) => {
    const m = marine[i];
    const w = weather[i];
    const d = m.daily;
    const dayList: DayForecast[] = d.time.map((date, k) => {
      const swell = num(d.swell_wave_height_max?.[k]);
      const period = Math.max(num(d.swell_wave_peak_period_max?.[k]) ?? 0, num(d.swell_wave_period_max?.[k]) ?? 0) || null;
      return {
        date,
        waveMax: num(d.wave_height_max?.[k]),
        swellMax: swell,
        period,
        direction: num(d.swell_wave_direction_dominant?.[k]),
        level: classify(spot, swell, period),
      };
    });
    const c = m.current;
    const swellPeriod = Math.max(num(c.swell_wave_peak_period) ?? 0, num(c.swell_wave_period) ?? 0) || null;
    return {
      spot,
      now: {
        time: String(c.time ?? ""),
        waveHeight: num(c.wave_height),
        wavePeriod: num(c.wave_period),
        swellHeight: num(c.swell_wave_height),
        swellPeriod,
        swellDirection: num(c.swell_wave_direction),
        seaTemp: num(c.sea_surface_temperature),
        windSpeed: num(w?.current?.wind_speed_10m),
        windGusts: num(w?.current?.wind_gusts_10m),
        windDirection: num(w?.current?.wind_direction_10m),
        airTemp: num(w?.current?.temperature_2m),
      },
      days: dayList,
      hourly: m.hourly
        ? { time: m.hourly.time, wave: m.hourly.wave_height ?? [], swell: m.hourly.swell_wave_height ?? [], period: m.hourly.swell_wave_period ?? [] }
        : undefined,
      nextBig: dayList.find((x) => x.level === "big" || x.level === "xxl") ?? null,
    };
  });
}

export function fmt(v: number | null, digits = 1, unit = ""): string {
  if (v == null) return "–";
  return `${v.toFixed(digits)}${unit}`;
}

export function dayLabel(date: string): string {
  const d = new Date(date + "T12:00:00");
  return d.toLocaleDateString("de-CH", { weekday: "short", day: "numeric", month: "numeric" });
}
