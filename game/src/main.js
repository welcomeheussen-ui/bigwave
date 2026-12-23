import * as THREE from 'three';
import { C, smooth, localH, frontWidth, waveHeight, surfaceY, waveGrad } from './wave.js';
import { createWater } from './water.js';
import { createEnvironment, createSky, createScenery } from './scenery.js';
import { createSurfer, createJetski, createRope, createSpray } from './actors.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

// ---------------------------------------------------------------- Setup
const LEVELS = [
  { H: 12, name: 'Aufwärmen', note: 'Gutmütige Schulter' },
  { H: 18, name: 'Grosser Tag', note: 'Die Lippe wird schneller' },
  { H: 24, name: 'XXL-Swell', note: 'Nur für Tow-in-Profis' },
  { H: 30, name: 'Monster', note: 'Weltrekord-Territorium' },
];
const X_END = 700; // Ende des Rides vor der Landzunge
const DEBUG = new URLSearchParams(location.search).has('debug');

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const env = createEnvironment();
scene.fog = new THREE.Fog(env.fogColor, env.fogNear, env.fogFar);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 9000);

const sky = createSky(env);
scene.add(sky);
scene.add(createScenery(env));
const water = createWater(env);
scene.add(water.group);
const surfer = createSurfer();
scene.add(surfer);
const jetski = createJetski();
scene.add(jetski);
const rope = createRope();
scene.add(rope);
const spray = createSpray(1800);
scene.add(spray);

const input = createInput();
const audio = createAudio();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 72 : 60;
  camera.updateProjectionMatrix();
  spray.material.uniforms.uScale.value = h * 0.9;
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- DOM
const $ = (id) => document.getElementById(id);
const ui = {
  hud: $('hud'), topright: $('topright'), touch: $('touch'), menu: $('menu'), pause: $('pause'), results: $('results'),
  wave: $('h-wave'), speed: $('h-speed'), score: $('h-score'), msg: $('msg'), sub: $('sub'),
  meter: $('meter'), marker: $('meter-marker'), meterLabel: $('meter-label'), barrel: $('barrel'), danger: $('danger'),
  action: $('t-action'),
};
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);

let levelIndex = 0;
const best = JSON.parse(localStorage.getItem('nazare-best') || '{}');
function renderWaveList() {
  const list = $('wave-list');
  list.innerHTML = '';
  LEVELS.forEach((l, i) => {
    const b = document.createElement('button');
    b.className = 'wave-opt';
    b.setAttribute('aria-pressed', String(i === levelIndex));
    b.innerHTML = `<b>${l.H} m</b><span>${l.name}</span><small>${best[l.H] ? 'Bestwert: ' + best[l.H].toLocaleString('de-CH') : l.note}</small>`;
    b.onclick = () => { levelIndex = i; renderWaveList(); };
    list.appendChild(b);
  });
}
renderWaveList();

let msgTimer = 0;
function flash(msg, sub = '', time = 1.6) {
  ui.msg.textContent = msg;
  ui.sub.textContent = sub;
  msgTimer = time;
}

// ---------------------------------------------------------------- Spielzustand
const ws = { H: 18, zc: -420, breakX: 0, t: 0 };
const S = {
  phase: 'menu', // menu | intro | tow | ride | air | wipeout | done
  x: 0, d: 0, v: 0, th: 0, y: 0, vy: 0,
  spin: 0, spinTarget: 0, airClock: 0,
  phaseClock: 0, rideClock: 0,
  score: 0, maxV: 0, barrel: 0, airs: 0, inBarrel: false,
  peelBase: 12, peelAcc: 0.2,
  jetX: 0, jetD: 0, jetY: 0, jetActive: false, jetTh: 0,
  wipeVel: new THREE.Vector3(), wipeRot: new THREE.Vector3(),
  endTitle: '', endReason: '', success: false,
  camMode: 0, paused: false, shake: 0,
};

function startLevel(i) {
  levelIndex = i;
  const L = LEVELS[i];
  ws.H = L.H;
  ws.t = 0;
  ws.zc = -430;
  ws.breakX = -90;
  S.peelBase = 9 + 0.2 * L.H;
  S.peelAcc = 0.05 + 0.0075 * L.H;
  S.phase = 'intro';
  S.phaseClock = 0;
  S.rideClock = 0;
  S.score = 0; S.maxV = 0; S.barrel = 0; S.airs = 0;
  S.x = ws.breakX + 48;
  S.d = -42;
  S.v = 0; S.th = 0.4;
  S.spin = 0; S.spinTarget = 0;
  S.jetActive = true;
  S.shake = 0;
  surfer.rotation.set(0, 0, 0);
  spray.reset();
  input.clearAction();
  ui.menu.classList.add('hidden');
  ui.results.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.topright.classList.remove('hidden');
  ui.touch.classList.toggle('hidden', !isTouch);
  ui.wave.textContent = `${L.H} m`;
  ui.action.textContent = 'LOS!';
  flash(`Welle ${i + 1}: ${L.H} m`, 'Ein Set baut sich auf…', 2.2);
  // Kamera direkt in die Totale setzen
  placeIntroCamera(true);
  audio.start();
}

function peelSpeed() {
  return S.peelBase + S.peelAcc * S.rideClock;
}

function endRide(success, title, reason) {
  S.phase = success ? 'done' : 'wipeout';
  S.success = success;
  S.endTitle = title;
  S.endReason = reason;
  S.phaseClock = 0;
  ui.meter.classList.add('hidden');
  ui.barrel.classList.add('hidden');
  if (!success) {
    audio.crash();
    S.shake = 1;
    S.wipeVel.set(S.v * 0.3, 4, C + 6);
    S.wipeRot.set(3 + Math.random() * 3, 2, 5 + Math.random() * 4);
    burst(S.x, S.y, ws.zc + S.d, 160, 9);
  }
  flash(title, reason, 2.4);
}

function showResults() {
  S.phase = 'results';
  const L = LEVELS[levelIndex];
  const score = Math.round(S.score);
  const prev = best[L.H] || 0;
  if (score > prev) {
    best[L.H] = score;
    localStorage.setItem('nazare-best', JSON.stringify(best));
  }
  $('r-kicker').textContent = `Welle ${levelIndex + 1} · ${L.name}`;
  $('r-title').textContent = S.endTitle;
  $('r-reason').textContent = S.endReason + (score > prev && score > 0 ? ' Neuer Bestwert!' : '');
  $('r-score').textContent = score.toLocaleString('de-CH');
  $('r-speed').textContent = Math.round(S.maxV * 3.6);
  $('r-height').textContent = L.H;
  $('r-barrel').textContent = S.barrel.toFixed(1);
  $('r-airs').textContent = S.airs;
  $('r-best').textContent = Math.max(score, prev).toLocaleString('de-CH');
  const next = $('b-next');
  const canNext = S.success && levelIndex < LEVELS.length - 1;
  next.classList.toggle('hidden', !canNext);
  ui.results.classList.remove('hidden');
  ui.touch.classList.add('hidden');
  (canNext ? next : $('b-retry')).focus();
  renderWaveList();
}

function toMenu() {
  S.phase = 'menu';
  S.paused = false;
  ui.pause.classList.add('hidden');
  ui.results.classList.add('hidden');
  ui.hud.classList.add('hidden');
  ui.topright.classList.add('hidden');
  ui.touch.classList.add('hidden');
  ui.menu.classList.remove('hidden');
  renderWaveList();
  $('b-start').focus();
}

function setPaused(p) {
  if (S.phase === 'menu' || S.phase === 'results') return;
  S.paused = p;
  ui.pause.classList.toggle('hidden', !p);
  if (p) $('b-resume').focus();
}

$('b-start').onclick = () => startLevel(levelIndex);
$('b-retry').onclick = () => startLevel(levelIndex);
$('b-next').onclick = () => startLevel(Math.min(levelIndex + 1, LEVELS.length - 1));
$('b-menu').onclick = toMenu;
$('b-quit').onclick = toMenu;
$('b-resume').onclick = () => setPaused(false);
$('b-pause').onclick = () => setPaused(!S.paused);
const camNames = ['Strand-Kamera', 'Verfolger', 'Drohne von vorne'];
function toggleCam() {
  S.camMode = (S.camMode + 1) % 3;
  flash('', camNames[S.camMode], 1);
}
$('b-cam').onclick = toggleCam;
function toggleMute() {
  const m = audio.toggleMute();
  $('b-mute').textContent = m ? '🔇' : '🔊';
}
$('b-mute').onclick = toggleMute;
input.on('KeyC', toggleCam);
input.on('KeyM', toggleMute);
input.on('KeyP', () => setPaused(!S.paused));
input.on('Escape', () => setPaused(!S.paused));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

// ---------------------------------------------------------------- Gischt
function burst(x, y, z, n, power) {
  for (let i = 0; i < n; i++) {
    spray.emit(x + (Math.random() - 0.5) * 3, y + Math.random() * 2, z + (Math.random() - 0.5) * 3,
      (Math.random() - 0.5) * power, Math.random() * power * 1.2, (Math.random() - 0.2) * power,
      2 + Math.random() * 3, 1 + Math.random() * 1.5);
  }
}

const emitAcc = { lip: 0, ww: 0, crest: 0, rail: 0 };
function emitWaveSpray(dt) {
  const H = ws.H;
  const Lc = 0.9 * H + 14;
  const sc = 0.4 + H / 30;
  // Aufprall der Lippe
  emitAcc.lip += dt * 260 * sc;
  while (emitAcc.lip > 1) {
    emitAcc.lip--;
    const u = Math.random() * Lc * 0.35;
    const x = ws.breakX + u;
    const Hx = localH(ws, x);
    const Wf = frontWidth(Hx, u);
    const d = 0.58 * Wf;
    const y = waveHeight(ws, x, d);
    spray.emit(x, y, ws.zc + d, (Math.random() - 0.5) * 4, 4 + Math.random() * Hx * 0.5, C + Math.random() * 6,
      2.5 + Math.random() * Hx * 0.18, 1 + Math.random() * 1.2);
  }
  // Weisswasser-Walze
  emitAcc.ww += dt * 220 * sc;
  while (emitAcc.ww > 1) {
    emitAcc.ww--;
    const u = -Math.random() * 70;
    const x = ws.breakX + u;
    const Hx = localH(ws, x);
    const Wf = frontWidth(Hx, u);
    const d = Math.random() * Wf * 0.5;
    const y = waveHeight(ws, x, d);
    spray.emit(x, y + 1, ws.zc + d, (Math.random() - 0.5) * 3, 2 + Math.random() * 5, C + Math.random() * 3,
      3 + Math.random() * Hx * 0.22, 1.2 + Math.random() * 1.4);
  }
  // Ablandiger Wind bläst Gischt vom Kamm ("Mähne")
  emitAcc.crest += dt * 120 * sc;
  while (emitAcc.crest > 1) {
    emitAcc.crest--;
    const u = Math.random() * 160;
    const x = ws.breakX + u;
    const Hx = localH(ws, x);
    if (Hx < 9) continue;
    spray.emit(x, Hx + 0.5, ws.zc + 1, (Math.random() - 0.5) * 2, 1 + Math.random() * 3, -4 - Math.random() * 5,
      0.8 + Math.random() * 1.4, 0.5 + Math.random() * 0.6);
  }
}

// ---------------------------------------------------------------- Physik
const H_STEP = 1 / 120;

function towStep(h) {
  const peel = peelSpeed();
  S.x += peel * h;
  S.d += 6.8 * h;
  S.th = Math.atan2(6.8, peel);
  S.v = Math.hypot(6.8, peel);
  S.y = surfaceY(ws, S.x, S.d);
  const Hx = localH(ws, S.x);
  const Wf = frontWidth(Hx, S.x - ws.breakX);
  if (S.d > 0.6 * Wf) release(true);
}

function release(auto) {
  const Hx = localH(ws, S.x);
  const Wf = frontWidth(Hx, S.x - ws.breakX);
  const d = S.d;
  ui.meter.classList.add('hidden');
  ui.action.textContent = 'TRICK';
  if (!auto && d < -4) {
    S.jetActive = true;
    S.phase = 'done';
    S.phaseClock = 0;
    S.success = false;
    S.endTitle = 'Welle verpasst';
    S.endReason = 'Zu früh losgelassen – die Welle ist unter dir durchgelaufen.';
    S.v = 4;
    flash('Zu früh!', 'Die Welle läuft unter dir durch…', 2.4);
    return;
  }
  let v, label, bonus = 0;
  if (auto) { v = 10; label = 'Zu spät!'; }
  else if (d < 0.5) { v = 16; label = 'Gut!'; bonus = 150; }
  else if (d <= 0.32 * Wf) { v = 21; label = 'Perfekter Drop!'; bonus = 500; }
  else { v = 13; label = 'Spät…'; bonus = 50; }
  S.d = Math.max(d, 0.8);
  S.v = v;
  S.th = 0.55;
  S.score += bonus;
  S.phase = 'ride';
  S.phaseClock = 0;
  S.jetD = S.d + 6; S.jetX = S.x + 12; S.jetTh = -0.8;
  flash(label, auto ? 'Der Fahrer hat dich reingeschleudert' : bonus ? `+${bonus}` : '', 1.4);
}

function rideStep(h) {
  const steer = input.steer;
  const tuck = input.tuck;
  const H = ws.H;
  const u = S.x - ws.breakX;
  const Hx = localH(ws, S.x);
  const Wf = frontWidth(Hx, u);
  const sN = S.d / Wf;
  const [gx, gd] = waveGrad(ws, S.x, S.d);

  // Lenken
  const turnRate = tuck ? 1.25 : 2.2;
  if (steer !== 0) S.th += steer * turnRate * h;
  else S.th -= S.th * 0.9 * h;
  S.th = Math.max(-1.3, Math.min(1.3, S.th));

  const sin = Math.sin(S.th), cos = Math.cos(S.th);
  const maxSlope = (2 * Hx) / Wf + 1e-3;
  const face = Math.max(0, Math.min(1, -gd / maxSlope));
  const drive = 2 + 0.12 * H;
  const drag = tuck ? 0.0085 : 0.0125;
  let acc = -9.8 * (gd * sin + gx * cos) * 0.95 + drive * face - drag * S.v * S.v - 0.4;
  if (sN > 1) acc -= 2.5;
  S.v = Math.max(2, Math.min(40, S.v + acc * h));

  const s01 = Math.max(0, Math.min(1, sN));
  // Wasser zieht dich das Face hoch; ganz oben am Kamm drückt dich die Schwerkraft wieder runter
  const climb = (4 + 0.15 * H) * 4 * s01 * (1 - s01) + C * smooth(0.75, 1.15, sN) - 4 * (1 - smooth(0.02, 0.14, sN));
  S.d += (S.v * sin - climb) * h;
  S.x += S.v * cos * h;
  S.y = surfaceY(ws, S.x, S.d);

  // Barrel / Lippe
  const Lc = 0.9 * H + 14;
  const inTubeX = u > 0.5 && u < 0.45 * Lc;
  S.inBarrel = false;
  if (inTubeX) {
    if (sN < 0.18) return endRide(false, 'Wipeout!', 'Die Lippe hat dich von oben erwischt.');
    if (sN < 0.6) S.inBarrel = true;
  }
  if (S.inBarrel) S.barrel += h;

  // Punkte
  S.score += S.v * (Hx / 10) * 3 * (S.inBarrel ? 3 : 1) * h;
  S.maxV = Math.max(S.maxV, S.v);

  // Air vom Kamm
  if (sN < 0.05 && S.th < -0.35 && S.v * -sin > 6.5) {
    S.phase = 'air';
    S.vy = 0.55 * S.v * -sin + 2;
    S.airClock = 0;
    S.spin = 0;
    S.spinTarget = 0;
    S.d = Math.max(S.d, 0.3);
    input.clearAction();
    flash('AIR!', 'Leertaste/TRICK für 360°', 0.9);
    return;
  }

  commonChecks(u, sN, Lc);
}

function commonChecks(u, sN, Lc) {
  if (S.phase !== 'ride' && S.phase !== 'air') return;
  if (u < 0.5) return endRide(false, 'Wipeout!', 'Das Weisswasser hat dich eingeholt. Mehr Speed durch Auf-und-ab-Carven!');
  if (S.d < -1.5) {
    if (u < Lc) return endRide(false, 'Wipeout!', 'Über die Fälle gezogen – zu weit oben am Curl.');
    return endRide(true, 'Über den Kamm', 'Du bist hinten über die Welle rausgefahren. Ride beendet.');
  }
  if (sN > 2.4) return endRide(true, 'Welle verloren', 'Du bist der Welle davongefahren. Bleib näher am Face.');
  if (S.x > X_END) {
    const bonus = Math.round(1500 * ws.H / 12);
    S.score += bonus;
    return endRide(true, 'Ride geschafft!', `Sauber in den Kanal rausgefahren. Kick-out-Bonus +${bonus.toLocaleString('de-CH')}.`);
  }
}

function airStep(h) {
  S.airClock += h;
  S.x += S.v * Math.cos(S.th) * h;
  S.d += 2.6 * h;
  S.y += S.vy * h;
  S.vy -= 9.8 * h;
  if (input.consumeAction()) S.spinTarget = Math.floor(S.spinTarget) + 1;
  if (S.spin < S.spinTarget) S.spin = Math.min(S.spinTarget, S.spin + 1.6 * h);
  const ground = surfaceY(ws, S.x, S.d);
  const u = S.x - ws.breakX;
  const Lc = 0.9 * ws.H + 14;
  if (S.y <= ground && S.vy < 0) {
    S.y = ground;
    const unfinished = S.spinTarget - S.spin;
    if (unfinished > 0.18) return endRide(false, 'Wipeout!', 'Der Spin war noch nicht fertig bei der Landung.');
    const spins = Math.round(S.spin);
    S.airs++;
    const pts = Math.round((300 + 700 * spins) * ws.H / 12);
    S.score += pts;
    S.phase = 'ride';
    S.th = 0.6;
    S.v *= 0.93;
    S.spin = 0;
    S.spinTarget = 0;
    flash(spins ? `${spins * 360}° gelandet!` : 'Air gelandet!', `+${pts.toLocaleString('de-CH')}`, 1.3);
    return;
  }
  commonChecks(u, S.d / frontWidth(localH(ws, S.x), u), Lc);
}

function wipeStep(h) {
  S.x += S.wipeVel.x * h;
  S.d += (S.wipeVel.z - C) * h;
  S.wipeVel.multiplyScalar(1 - 1.2 * h);
  S.y = Math.max(surfaceY(ws, S.x, S.d) - 1.2 * Math.min(1, S.phaseClock), S.y + (S.wipeVel.y - 6 * S.phaseClock) * h);
}

function update(dt) {
  if (S.phase === 'menu' || S.phase === 'results' || S.paused) return;
  S.phaseClock += dt;
  const steps = Math.max(1, Math.round(dt / H_STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    ws.t += h;
    ws.zc += C * h;
    if (S.phase !== 'intro') S.rideClock += h;
    ws.breakX += peelSpeed() * h;
    if (S.phase === 'intro') {
      S.x += peelSpeed() * h;
      S.y = surfaceY(ws, S.x, S.d);
      if (S.phaseClock > 2.6) {
        S.phase = 'tow';
        S.phaseClock = 0;
        ui.meter.classList.remove('hidden');
        input.clearAction();
        flash('Tow-in!', isTouch ? 'Tippe LOS! über dem Kamm' : 'Leertaste über dem Kamm', 2);
      }
    } else if (S.phase === 'tow') {
      if (input.consumeAction()) { release(false); continue; }
      towStep(h);
    } else if (S.phase === 'ride') {
      rideStep(h);
    } else if (S.phase === 'air') {
      airStep(h);
    } else if (S.phase === 'wipeout') {
      wipeStep(h);
    } else if (S.phase === 'done') {
      S.x += S.v * h;
      S.d -= (C - 2) * h * (S.d < 0 ? 1 : 0.3);
      S.y = surfaceY(ws, S.x, S.d);
    }
  }
  if ((S.phase === 'wipeout' || S.phase === 'done') && S.phaseClock > 2.8) showResults();

  // Jetski
  if (S.phase === 'intro' || S.phase === 'tow') {
    S.jetTh = S.th;
    S.jetX = S.x + Math.cos(S.th) * 13;
    S.jetD = S.d + Math.sin(S.th) * 13;
  } else if (S.jetActive) {
    // dreht über den Rücken der Welle ab
    S.jetX += 16 * Math.cos(S.jetTh) * dt;
    S.jetD += (16 * Math.sin(S.jetTh) - 2) * dt;
    S.jetTh = Math.max(-1.4, S.jetTh - 0.8 * dt);
    if (S.jetD < -80) S.jetActive = false;
  }
  S.jetY = surfaceY(ws, S.jetX, S.jetD);

  // Spray vom Surfer
  if (S.phase === 'ride') {
    const carve = Math.abs(input.steer) * Math.min(1, S.v / 20);
    emitAcc.rail += dt * (40 + 260 * carve) * Math.min(1, S.v / 12);
    while (emitAcc.rail > 1) {
      emitAcc.rail--;
      const side = input.steer < 0 ? 1 : -1;
      spray.emit(S.x - Math.cos(S.th) * 0.8, S.y + 0.2, ws.zc + S.d - Math.sin(S.th) * 0.8,
        -Math.cos(S.th) * 3 + (Math.random() - 0.5) * 2, 2 + Math.random() * 4 * (0.3 + carve),
        C + side * Math.cos(S.th) * (2 + carve * 6) + (Math.random() - 0.5) * 2,
        0.8 + Math.random() * 1.2 * (0.4 + carve), 0.5 + Math.random() * 0.6);
    }
  }
  if (S.phase === 'tow' || S.phase === 'intro') {
    emitAcc.rail += dt * 90;
    while (emitAcc.rail > 1) {
      emitAcc.rail--;
      spray.emit(S.jetX - Math.cos(S.jetTh) * 2, S.jetY + 0.3, ws.zc + S.jetD - Math.sin(S.jetTh) * 2,
        (Math.random() - 0.5) * 3, 1 + Math.random() * 3, C + (Math.random() - 0.5) * 3, 1 + Math.random(), 0.6 + Math.random() * 0.5);
    }
  }
  emitWaveSpray(dt);
  spray.step(dt);

  updateHud(dt);
  audio.update(Math.min(1, S.v / 30), S.phase === 'ride' ? Math.max(0, 1 - (S.x - ws.breakX) / 60) : 0.3);
}

// ---------------------------------------------------------------- HUD
function updateHud(dt) {
  ui.speed.textContent = Math.round(S.v * 3.6);
  ui.score.textContent = Math.round(S.score).toLocaleString('de-CH');
  if (msgTimer > 0) {
    msgTimer -= dt;
    if (msgTimer <= 0) { ui.msg.textContent = ''; ui.sub.textContent = ''; }
  }
  if (S.phase === 'tow') {
    // Marker: d von -40 (links) bis 0.6*Wf (rechts); Zonen siehe index.html
    const Wf = frontWidth(localH(ws, S.x), S.x - ws.breakX);
    let p;
    if (S.d < -4) p = ((S.d + 42) / 38) * 0.4;
    else if (S.d < 0.5) p = 0.4 + ((S.d + 4) / 4.5) * 0.12;
    else if (S.d < 0.32 * Wf) p = 0.52 + ((S.d - 0.5) / (0.32 * Wf - 0.5)) * 0.2;
    else p = 0.72 + ((S.d - 0.32 * Wf) / (0.28 * Wf)) * 0.28;
    ui.marker.style.left = `${Math.max(0, Math.min(1, p)) * 100}%`;
  }
  ui.barrel.classList.toggle('hidden', !S.inBarrel || S.phase !== 'ride');
  const gap = S.x - ws.breakX;
  const danger = S.phase === 'ride' || S.phase === 'air' ? Math.max(0, 1 - (gap - 2) / 22) : 0;
  ui.danger.style.boxShadow = `inset 0 0 ${80 * danger}px ${30 * danger}px rgba(255,60,60,${0.45 * danger})`;
}

// ---------------------------------------------------------------- Darstellung
const tmpV = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 40, 0);
const camLook = new THREE.Vector3();
const upV = new THREE.Vector3();
const fwdV = new THREE.Vector3();
const rightV = new THREE.Vector3();
const basis = new THREE.Matrix4();

function surfaceNormal(x, d) {
  const [gx, gd] = waveGrad(ws, x, d);
  return upV.set(-gx, 1, -gd).normalize();
}

function orientOnSurface(obj, x, d, th, extraRoll = 0, upright = 0) {
  const n = surfaceNormal(x, d);
  if (upright) n.lerp(tmpV.set(0, 1, 0), upright).normalize();
  fwdV.set(Math.cos(th), 0, Math.sin(th));
  fwdV.addScaledVector(n, -fwdV.dot(n)).normalize();
  rightV.crossVectors(fwdV, n).normalize();
  basis.makeBasis(fwdV, n, rightV);
  obj.quaternion.setFromRotationMatrix(basis);
  if (extraRoll) obj.rotateX(extraRoll);
}

function placeIntroCamera(snap) {
  const H = ws.H;
  camPos.set(S.x - 60 - H, 30 + H * 1.1, ws.zc + 170 + H * 2);
  camLook.set(S.x + 90, H * 0.4, ws.zc);
  if (snap) {
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }
}

const lookCur = new THREE.Vector3();
function updateCamera(dt) {
  const H = ws.H;
  const fast = S.phase === 'ride' && S.phaseClock < 1.5 && S.rideClock < 30 ? 5 : 3.2;
  const k = 1 - Math.exp(-dt * (S.phase === 'tow' ? 2.2 : fast));
  const Hx = localH(ws, S.x);
  const Wf = frontWidth(Hx, S.x - ws.breakX);
  const sz = ws.zc + S.d;
  if (S.phase === 'menu') {
    const t = performance.now() / 1000;
    camPos.set(250 + Math.sin(t * 0.05) * 60, 60, ws.zc + 260);
    camLook.set(520, 25, ws.zc - 40);
  } else if (S.phase === 'intro') {
    placeIntroCamera(false);
  } else if (S.phase === 'tow') {
    camPos.set(S.x - 26, S.y + 9 + H * 0.15, sz - 10);
    camLook.set(S.x + 20, S.y + 2, sz + 14);
  } else if (S.camMode === 1 && S.phase !== 'wipeout') {
    camPos.set(S.x - Math.cos(S.th) * 13, S.y + 5, sz - Math.sin(S.th) * 13 - 2);
    camLook.set(S.x + Math.cos(S.th) * 14, S.y + 1, sz + Math.sin(S.th) * 14);
  } else if (S.camMode === 2 && S.phase !== 'wipeout') {
    camPos.set(S.x + 35 + H, H * 1.3 + 18, ws.zc + Wf + 30 + H);
    camLook.set(S.x - 8, S.y * 0.7, sz);
  } else {
    camPos.set(S.x - 14 - H * 0.3, 5 + H * 0.45, ws.zc + Wf + 16 + H * 0.55);
    camLook.set(S.x + 12 + H * 0.2, S.y * 0.55 + H * 0.2, ws.zc + S.d * 0.5);
  }
  if (S.phase === 'menu') {
    camera.position.copy(camPos);
    lookCur.copy(camLook);
  } else {
    camera.position.lerp(camPos, k);
    lookCur.lerp(camLook, k);
  }
  // nie unter Wasser
  const minY = surfaceY(ws, camera.position.x, camera.position.z - ws.zc) + 2;
  if (camera.position.y < minY) camera.position.y = minY;
  camera.lookAt(lookCur);
  if (S.shake > 0) {
    S.shake = Math.max(0, S.shake - dt * 0.6);
    camera.position.x += (Math.random() - 0.5) * S.shake * 1.2;
    camera.position.y += (Math.random() - 0.5) * S.shake * 1.2;
  }
}

function updateVisuals(dt) {
  const sz = ws.zc + S.d;
  surfer.visible = S.phase !== 'menu';
  surfer.position.set(S.x, S.y, sz);
  if (S.phase === 'wipeout') {
    surfer.rotation.x += S.wipeRot.x * dt;
    surfer.rotation.y += S.wipeRot.y * dt;
    surfer.rotation.z += S.wipeRot.z * dt;
    S.wipeRot.multiplyScalar(1 - dt * 0.8);
  } else {
    const steer = input.steer;
    orientOnSurface(surfer, S.x, S.d, S.th, S.phase === 'air' ? 0 : -steer * 0.25, 0.45);
    if (S.phase === 'air') surfer.rotateY(-S.spin * Math.PI * 2);
    const crouch = S.phase === 'tow' || S.phase === 'intro' ? 0.25 : input.tuck ? 0.95 : 0.35 + Math.abs(steer) * 0.2;
    surfer.setPose(crouch, steer * 0.15, S.phase === 'air' ? 0.6 : 0, S.phase === 'tow' || S.phase === 'intro');
  }

  jetski.visible = S.jetActive && S.phase !== 'menu';
  if (jetski.visible) {
    jetski.position.set(S.jetX, S.jetY, ws.zc + S.jetD);
    orientOnSurface(jetski, S.jetX, S.jetD, S.jetTh);
  }
  rope.visible = S.phase === 'tow' || S.phase === 'intro';
  if (rope.visible) {
    tmpV.set(S.jetX - Math.cos(S.jetTh) * 2.6, S.jetY + 0.6, ws.zc + S.jetD - Math.sin(S.jetTh) * 2.6);
    const hand = new THREE.Vector3(0.6, 1.4, 0).applyQuaternion(surfer.quaternion).add(surfer.position);
    rope.setEnds(hand, tmpV);
  }

  water.update(ws, camera.position.x, camera.position.z);
  sky.position.copy(camera.position);
}

// ---------------------------------------------------------------- Loop
let last = performance.now();
let frozen = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) {
    if (S.phase === 'menu') {
      ws.t += dt;
      ws.zc = -420 + Math.sin(ws.t * 0.02) * 10;
      ws.H = 24;
      ws.breakX = 380;
      S.x = 520; S.d = 10;
    }
    update(dt);
    updateCamera(dt);
    updateVisuals(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test-Hilfen (nur mit ?debug): Zeit anhalten und gezielt Frames rendern
if (DEBUG) {
  window.__game = {
    S, ws, startLevel, update, updateCamera, updateVisuals, release,
    freeze(v = true) { frozen = v; },
    step(seconds, fps = 60, render = false) {
      const dt = 1 / fps;
      for (let t = 0; t < seconds - 1e-6; t += dt) { update(dt); updateCamera(dt); }
      updateVisuals(dt);
      if (render) renderer.render(scene, camera);
    },
    render() { renderer.render(scene, camera); },
  };
}
