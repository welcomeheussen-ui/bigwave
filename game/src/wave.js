// Wellenmodell: dieselbe Höhenfunktion in JS (Physik) und GLSL (Rendering).
//
// Koordinaten: +x = Richtung Landzunge/Leuchtturm (Fahrtrichtung),
// +z = Richtung Strand. Die Welle läuft mit Tempo C in +z.
// d = z - zc ist der Abstand zum Wellenkamm (d > 0 = Wellenfront / Face).
// Die Welle bricht von links nach rechts: alles mit x < breakX ist Weisswasser.

export const C = 9; // Wellengeschwindigkeit Richtung Strand (m/s), arcade-langsam

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Im Rettungs-Modus ist die ganze Linie Weisswasser (die nächste Welle des Sets)
let allBroken = false;
export function setAllBroken(v) { allBroken = v; }
export function isAllBroken() { return allBroken; }

export function shoulder(u) {
  if (allBroken) return 0.4;
  // u = x - breakX. Am Peak volle Höhe, Richtung Schulter flacher,
  // hinter dem Bruch fällt die Welle zu Weisswasser zusammen.
  if (u >= 0) return 1 - 0.6 * smooth(0, 280, u) - 0.4 * smooth(300, 700, u);
  return 1 - 0.68 * smooth(0, 55, -u) - 0.3 * smooth(140, 420, -u);
}

export function brokenAmount(u) {
  if (allBroken) return 1;
  return u < 0 ? smooth(0, 55, -u) : 0;
}

export function localH(ws, x) {
  return ws.H * shoulder(x - ws.breakX);
}

export function frontWidth(Hx, u) {
  return (0.62 * Hx + 5) * (1 + 1.6 * brokenAmount(u));
}

// Länge des Abschnitts, in dem die Lippe wirft (vor dem Bruchpunkt)
export function lipLength(H) {
  return 1.15 * H + 20;
}
// Weisswasser-Breite im Rettungs-Modus
export function wwWidth(H) {
  const Hx = 0.4 * H;
  return (0.62 * Hx + 5) * 2.6;
}

export function ambient(x, z, t) {
  return (
    0.45 * Math.sin(0.045 * x + 0.35 * t) +
    0.35 * Math.sin(0.06 * z - 0.03 * x + 0.55 * t) +
    0.2 * Math.sin(0.12 * x + 0.1 * z + 0.9 * t)
  );
}

// Reine Wellenhöhe (ohne Dünung) an (x, d)
export function waveHeight(ws, x, d) {
  const u = x - ws.breakX;
  const Hx = ws.H * shoulder(u);
  const Wf = frontWidth(Hx, u);
  if (d >= 0) {
    const s = clamp(d / Wf, 0, 1);
    return Hx * (1 - s) * (1 - s);
  }
  const Wb = 2.2 * Hx + 24;
  const q = d / Wb;
  return Hx * Math.exp(-2 * q * q);
}

export function surfaceY(ws, x, d) {
  return waveHeight(ws, x, d) + ambient(x, ws.zc + d, ws.t) * 0.6;
}

// Gradient der Wellenhöhe (numerisch)
export function waveGrad(ws, x, d) {
  const e = 0.25;
  const hx = (waveHeight(ws, x + e, d) - waveHeight(ws, x - e, d)) / (2 * e);
  const hd = (waveHeight(ws, x, d + e) - waveHeight(ws, x, d - e)) / (2 * e);
  return [hx, hd];
}

// GLSL-Spiegel der obigen Funktionen
export const waveGLSL = /* glsl */ `
uniform float uH;
uniform float uBreakX;
uniform float uZc;
uniform float uTime;
uniform float uAllBroken;

float shoulderF(float u){
  if(uAllBroken > 0.5) return 0.4;
  if(u >= 0.0) return 1.0 - 0.6 * smoothstep(0.0, 280.0, u) - 0.4 * smoothstep(300.0, 700.0, u);
  return 1.0 - 0.68 * smoothstep(0.0, 55.0, -u) - 0.3 * smoothstep(140.0, 420.0, -u);
}
float brokenF(float u){ if(uAllBroken > 0.5) return 1.0; return u < 0.0 ? smoothstep(0.0, 55.0, -u) : 0.0; }
float frontW(float Hx, float u){ return (0.62 * Hx + 5.0) * (1.0 + 1.6 * brokenF(u)); }
float ambientF(float x, float z, float t){
  return 0.45 * sin(0.045 * x + 0.35 * t)
       + 0.35 * sin(0.06 * z - 0.03 * x + 0.55 * t)
       + 0.2  * sin(0.12 * x + 0.1 * z + 0.9 * t);
}
float waveHeightF(float x, float d){
  float u = x - uBreakX;
  float Hx = uH * shoulderF(u);
  float Wf = frontW(Hx, u);
  if(d >= 0.0){
    float s = clamp(d / Wf, 0.0, 1.0);
    return Hx * (1.0 - s) * (1.0 - s);
  }
  float Wb = 2.2 * Hx + 24.0;
  float q = d / Wb;
  return Hx * exp(-2.0 * q * q);
}
float surfaceF(float x, float d){
  return waveHeightF(x, d) + ambientF(x, uZc + d, uTime) * 0.6;
}
`;
