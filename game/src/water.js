import * as THREE from 'three';
import { waveGLSL, waveHeight, localH, frontWidth, shoulder, isAllBroken, lipLength } from './wave.js';

const noiseGLSL = /* glsl */ `
float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0; float a = 0.5;
  for(int i = 0; i < 4; i++){ v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
`;

const sharedFrag = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vThin;
varying float vFoam;
varying vec3 vFace; // x: 0..1 Position am Face (0 = Kamm), y: Face-Maske, z: Schatten der Lippe
${noiseGLSL}

vec3 skyCol(vec3 r){
  float h = clamp(r.y, 0.0, 1.0);
  vec3 c = mix(uSkyHorizon, uSkyTop, pow(h, 0.6));
  float sun = max(dot(r, uSunDir), 0.0);
  c += vec3(1.0, 0.85, 0.6) * (pow(sun, 8.0) * 0.35 + pow(sun, 600.0) * 6.0);
  return c;
}

vec4 shadeWater(vec3 Nb){
  vec3 N = normalize(Nb);
  vec2 p = vWorld.xz;
  // feine Kräuselung
  float n1 = vnoise(p * 0.35 + vec2(uTime * 0.6, uTime * 0.2));
  float n2 = vnoise(p * 0.9 - vec2(uTime * 0.4, -uTime * 0.7));
  float camDist = length(cameraPosition - vWorld);
  float rip = 0.22 * (1.0 - smoothstep(120.0, 650.0, camDist));
  N = normalize(N + vec3(n1 - 0.5, 0.0, n2 - 0.5) * rip);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  vec3 refl = skyCol(R);
  // Durchscheinen: dünne Wellenlippe leuchtet türkis (Gegenlicht)
  float back = pow(max(dot(-V, uSunDir), 0.0), 2.0);
  vec3 water = mix(uDeep, uShallow, clamp(vThin * (0.55 + 0.6 * back), 0.0, 1.0));
  // Face: Wasser wird hochgezogen -> vertikale Streifen und Schaumadern, dunkler Fuss
  float streak = vnoise(vec2(p.x * 0.55, vFace.x * 2.2 + uTime * 0.55));
  float streak2 = vnoise(vec2(p.x * 1.9 + 31.0, vFace.x * 5.0 + uTime * 0.9));
  water *= 1.0 + vFace.y * ((streak - 0.5) * 0.45 + (streak2 - 0.5) * 0.25);
  water = mix(water, uDeep * 0.55, vFace.y * smoothstep(0.45, 1.0, vFace.x) * 0.55);
  water *= 1.0 - 0.5 * vFace.z;
  float diff = 0.65 + 0.35 * max(dot(N, uSunDir), 0.0);
  vec3 col = mix(water * diff, refl, fres * 0.85 * (1.0 - 0.6 * vFace.z));
  float spec = pow(max(dot(R, uSunDir), 0.0), 220.0) * 2.5 * (1.0 - 0.7 * smoothstep(200.0, 800.0, camDist));
  col += vec3(1.0, 0.9, 0.75) * spec;
  // Schaum
  float f = fbm(p * 0.18 + vec2(0.0, uTime * 0.15));
  float lace = fbm(p * 0.6 - vec2(uTime * 0.1, 0.0));
  float foam = smoothstep(0.3, 0.85, vFoam * (0.45 + 0.9 * f) + (lace - 0.5) * 0.7 * min(vFoam, 1.0));
  // Schaumadern, die das Face hochlaufen
  float veins = vnoise(vec2(p.x * 1.7 + streak * 1.5, vFace.x * 2.4 + uTime * 0.7));
  float upper = 1.0 - smoothstep(0.15, 0.75, vFace.x);
  foam += vFace.y * smoothstep(0.76, 0.9, veins) * (0.12 + 0.4 * streak2) * (0.2 + 0.8 * upper) * (1.0 - vFace.z);
  // Schaum hat Struktur: Schattierung statt reinem Weiss
  float foamShade = 0.78 + 0.22 * fbm(p * 1.3 + vec2(uTime * 0.3, 0.0));
  vec3 foamCol = vec3(0.93, 0.96, 0.97) * foamShade * (0.8 + 0.2 * max(dot(normalize(Nb), uSunDir), 0.0)) * (1.0 - 0.3 * vFace.z);
  col = mix(col, foamCol, clamp(foam, 0.0, 1.0));
  // Nebel
  float dist = length(cameraPosition - vWorld);
  float fog = smoothstep(uFogNear, uFogFar, dist);
  col = mix(col, uFogColor, fog);
  return vec4(col, 1.0);
}
`;

function baseUniforms(env) {
  return {
    uH: { value: 20 },
    uBreakX: { value: 0 },
    uZc: { value: 0 },
    uTime: { value: 0 },
    uAllBroken: { value: 0 },
    uCenterX: { value: 0 },
    uSunDir: { value: env.sunDir },
    uDeep: { value: new THREE.Color('#0d3a40') },
    uShallow: { value: new THREE.Color('#4aa697') },
    uSkyTop: { value: env.skyTop },
    uSkyHorizon: { value: env.skyHorizon },
    uFogColor: { value: env.fogColor },
    uFogNear: { value: env.fogNear },
    uFogFar: { value: env.fogFar },
  };
}

const oceanVert = /* glsl */ `
uniform float uCenterX;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vThin;
varying float vFoam;
varying vec3 vFace; // x: 0..1 Position am Face (0 = Kamm), y: Face-Maske, z: Schatten der Lippe
${waveGLSL}
// Klumpige Weisswasser-Walze (nur Optik, Physik ignoriert sie)
float wwBump(float x, float d){
  float u = x - uBreakX;
  float b = brokenF(u) * smoothstep(-8.0, 0.0, d) * (1.0 - smoothstep(20.0, 70.0, d));
  if(b <= 0.0) return 0.0;
  float n = sin(x * 0.31 + uTime * 1.7) * sin(d * 0.42 - uTime * 2.3)
          + 0.5 * sin(x * 0.83 - d * 0.6 + uTime * 3.1);
  return b * (1.2 + n) * (0.6 + uH * 0.05);
}
void main(){
  float x = position.x + uCenterX;
  float d = position.z;
  float e = 0.6;
  float h = surfaceF(x, d) + wwBump(x, d);
  float hx = surfaceF(x + e, d) + wwBump(x + e, d) - surfaceF(x - e, d) - wwBump(x - e, d);
  float hd = surfaceF(x, d + e) + wwBump(x, d + e) - surfaceF(x, d - e) - wwBump(x, d - e);
  vNormal = normalize(vec3(-hx, 2.0 * e, -hd));
  vec3 wp = vec3(x, h, uZc + d);
  vWorld = wp;

  float u = x - uBreakX;
  float Hx = uH * shoulderF(u);
  float Wf = frontW(Hx, u);
  float wh = waveHeightF(x, d);
  float rel = wh / max(Hx, 0.001);
  vThin = d > 0.0 ? mix(0.18, 1.0, smoothstep(0.15, 1.0, rel)) * (1.0 - 0.6 * smoothstep(Wf * 0.7, Wf, d)) : smoothstep(0.35, 1.0, rel) * 0.45;
  // Schaum: Weisswasser hinter dem Bruchpunkt, Kammschaum, Schaumteppich
  float broken = brokenF(u);
  float wwFront = smoothstep(-6.0, 2.0, d) * (1.0 - smoothstep(Wf * 0.9, Wf * 1.7, d));
  float trail = smoothstep(Wf * 0.8, Wf * 1.2, d) * (1.0 - smoothstep(Wf * 1.5, Wf * 4.0, d)) * 0.55;
  float foam = broken * (wwFront + trail);
  // anrollender Weisswasser-Rand direkt am Bruch
  foam += smoothstep(-10.0, 0.0, -abs(u + 4.0)) * smoothstep(-4.0, 0.0, d) * (1.0 - smoothstep(Wf * 0.6, Wf, d));
  // feiner Schaum am Kamm grosser Wellen
  foam += smoothstep(0.9, 1.0, rel) * smoothstep(15.0, 30.0, Hx) * 0.35;
  vFoam = clamp(foam, 0.0, 1.4);
  float sN = d / Wf;
  float faceMask = smoothstep(-0.02, 0.05, sN) * (1.0 - smoothstep(0.85, 1.15, sN)) * smoothstep(4.0, 12.0, Hx) * (1.0 - broken);
  // Schatten unter der werfenden Lippe
  float Lc = 1.15 * uH + 20.0;
  float thrown = 1.0 - clamp(u / Lc, 0.0, 1.0);
  thrown = thrown * thrown * (3.0 - 2.0 * thrown);
  float sh = step(0.0, u) * thrown * smoothstep(0.02, 0.12, sN) * (1.0 - smoothstep(0.7 * thrown, 0.86 * thrown + 0.02, sN));
  vFace = vec3(sN, faceMask, sh);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const farVert = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying float vThin;
varying float vFoam;
varying vec3 vFace; // x: 0..1 Position am Face (0 = Kamm), y: Face-Maske, z: Schatten der Lippe
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = vec3(0.0, 1.0, 0.0);
  vThin = 0.0;
  vFoam = 0.0;
  vFace = vec3(0.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const lipVert = /* glsl */ `
attribute float aFoam;
attribute float aThin;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vThin;
varying float vFoam;
varying vec3 vFace; // x: 0..1 Position am Face (0 = Kamm), y: Face-Maske, z: Schatten der Lippe
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vThin = aThin;
  vFoam = aFoam;
  vFace = vec3(0.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragMain = /* glsl */ `
${sharedFrag}
void main(){
  vec3 nn = vNormal;
  if(!gl_FrontFacing) nn = -nn;
  gl_FragColor = shadeWater(nn);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// Nicht-uniforme Zeilen in d: dicht an der Wellenfront
function buildRows() {
  const rows = [];
  let d = -420;
  while (d < 520) {
    rows.push(d);
    let step;
    if (d < -160) step = 14;
    else if (d < -40) step = 2.5;
    else if (d < -12) step = 1.0;
    else if (d < 95) step = 0.55;
    else if (d < 160) step = 1.6;
    else if (d < 260) step = 5;
    else step = 16;
    d += step;
  }
  return rows;
}

export function createWater(env) {
  const uniforms = baseUniforms(env);

  // Ozean-Gitter (wandert mit der Welle und der Kamera in x)
  const cols = 230;
  const xHalf = 460;
  const rows = buildRows();
  const pos = new Float32Array(cols * rows.length * 3);
  let k = 0;
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < cols; i++) {
      pos[k++] = -xHalf + (2 * xHalf * i) / (cols - 1);
      pos[k++] = 0;
      pos[k++] = rows[j];
    }
  }
  const idx = [];
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols;
      const dd = c + 1;
      idx.push(a, c, b, b, c, dd);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: oceanVert,
    fragmentShader: fragMain,
    side: THREE.DoubleSide,
  });
  const ocean = new THREE.Mesh(geo, oceanMat);
  ocean.frustumCulled = false;

  // Ferner, flacher Ozean bis zum Horizont
  const farGeo = new THREE.PlaneGeometry(9000, 9000, 1, 1);
  farGeo.rotateX(-Math.PI / 2);
  const farMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: farVert,
    fragmentShader: fragMain,
  });
  const far = new THREE.Mesh(farGeo, farMat);
  far.position.y = -0.9;
  far.frustumCulled = false;
  far.renderOrder = -1;

  // Brechende Lippe (Curl): dicker Wasservorhang (Aussen- und Innenseite),
  // wird pro Frame auf der CPU aufgebaut
  const LU = 56;
  const LT = 20;
  const LR = LT * 2; // Querschnitt: aussen hin, innen zurück
  const lipPos = new Float32Array(LU * LR * 3);
  const lipFoam = new Float32Array(LU * LR);
  const lipThin = new Float32Array(LU * LR);
  const lipIdx = [];
  for (let i = 0; i < LU - 1; i++) {
    for (let j = 0; j < LR - 1; j++) {
      const a = i * LR + j;
      const b = a + 1;
      const c = a + LR;
      const dd = c + 1;
      lipIdx.push(a, b, c, b, dd, c);
    }
  }
  const lipGeo = new THREE.BufferGeometry();
  lipGeo.setAttribute('position', new THREE.BufferAttribute(lipPos, 3));
  lipGeo.setAttribute('aFoam', new THREE.BufferAttribute(lipFoam, 1));
  lipGeo.setAttribute('aThin', new THREE.BufferAttribute(lipThin, 1));
  lipGeo.setIndex(lipIdx);
  const lipMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: lipVert,
    fragmentShader: fragMain,
    side: THREE.DoubleSide,
  });
  const lip = new THREE.Mesh(lipGeo, lipMat);
  lip.frustumCulled = false;

  const group = new THREE.Group();
  group.add(far, ocean, lip);

  // Lippen-Geometrie: Wurfbahn vom Kamm hoch, weit nach vorne und von oben herab
  const outer = new Float32Array(LT * 2);
  function updateLip(ws) {
    const H = ws.H;
    const Lc = lipLength(H);
    const uMin = -14;
    for (let i = 0; i < LU; i++) {
      const u = uMin + ((Lc - uMin) * i) / (LU - 1);
      const x = ws.breakX + u;
      const Hx = localH(ws, x);
      const Wf = frontWidth(Hx, u);
      // wie weit die Lippe schon geworfen ist (0..1)
      let a = 1 - Math.min(Math.max(u / Lc, 0), 1);
      a = a * a * (3 - 2 * a);
      const collapse = u < 0 ? Math.min(-u / -uMin, 1) : 0; // hinter dem Bruch stürzt sie ein
      const L = 0.82 * Wf;
      const hLand = waveHeight(ws, x, L);
      const thick = 0.11 * Hx * Math.min(1, a * 3 + 0.2);
      for (let j = 0; j < LT; j++) {
        const t = (j / (LT - 1)) * a;
        const dd = t * L;
        let y = Hx * (1 + 0.42 * t) - t * t * (1.42 * Hx - hLand);
        y = y * (1 - collapse * 0.6);
        const yFace = waveHeight(ws, x, dd);
        if (y < yFace + 0.05 && j > 0) y = yFace + 0.05;
        outer[j * 2] = dd;
        outer[j * 2 + 1] = y;
      }
      for (let k = 0; k < LR; k++) {
        const inner = k >= LT;
        const j = inner ? LR - 1 - k : k;
        const t = (j / (LT - 1)) * a;
        let dd = outer[j * 2];
        let y = outer[j * 2 + 1];
        if (inner) {
          // Innenseite: entlang der Normalen nach innen versetzt, zur Spitze hin dünner
          const j0 = Math.max(0, j - 1), j1 = Math.min(LT - 1, j + 1);
          const tx = outer[j1 * 2] - outer[j0 * 2];
          const ty = outer[j1 * 2 + 1] - outer[j0 * 2 + 1];
          const len = Math.hypot(tx, ty) || 1;
          const th = thick * (1 - 0.75 * (j / (LT - 1)));
          dd += (ty / len) * th;
          y += (-tx / len) * th;
          const yFace = waveHeight(ws, x, dd);
          if (y < yFace + 0.02) y = yFace + 0.02;
        }
        const idx = i * LR + k;
        lipPos[idx * 3] = x;
        lipPos[idx * 3 + 1] = y + 0.1;
        lipPos[idx * 3 + 2] = ws.zc + dd - 0.4 * (1 - t);
        const tipFoam = a > 0.02 ? Math.max(0, (t / a - 0.72) / 0.28) : 0;
        lipFoam[idx] = Math.min(1.4, tipFoam * (0.6 + a) + collapse * 1.3 + (u < 8 ? 0.3 : 0) + (inner ? 0 : 0.05));
        lipThin[idx] = inner ? 0.95 : 0.55 + 0.45 * (1 - t);
      }
    }
    lipGeo.attributes.position.needsUpdate = true;
    lipGeo.attributes.aFoam.needsUpdate = true;
    lipGeo.attributes.aThin.needsUpdate = true;
    lipGeo.computeVertexNormals();
  }

  // focusX: um diese x-Position wird das dichte Wellengitter gelegt (der Surfer)
  function update(ws, focusX, camX, camZ) {
    uniforms.uH.value = ws.H;
    uniforms.uBreakX.value = ws.breakX;
    uniforms.uZc.value = ws.zc;
    uniforms.uTime.value = ws.t;
    uniforms.uAllBroken.value = isAllBroken() ? 1 : 0;
    lip.visible = !isAllBroken();
    // Gitter auf ganze Zellen einrasten, damit es nicht "schwimmt"
    const cell = (2 * xHalf) / (cols - 1);
    uniforms.uCenterX.value = Math.round(focusX / cell) * cell;
    far.position.x = camX;
    far.position.z = camZ;
    if (lip.visible) updateLip(ws);
  }

  return { group, update, uniforms };
}

export { shoulder };
