// Synthetisches Meeresrauschen (kein Asset nötig). Startet erst nach Nutzer-Geste.

export function createAudio() {
  let ctx = null;
  let master, roarGain, roarFilter, rumbleGain, engOsc, engOsc2, engGain, engFilter;
  let muted = false;

  function noiseBuffer(c) {
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02; // Brown noise
      d[i] = last * 3.5;
    }
    return buf;
  }

  function start() {
    if (ctx) {
      ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    const buf = noiseBuffer(ctx);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'lowpass';
    roarFilter.frequency.value = 600;
    roarGain = ctx.createGain();
    roarGain.gain.value = 0.25;
    src.connect(roarFilter).connect(roarGain).connect(master);
    src.start();

    const src2 = ctx.createBufferSource();
    src2.buffer = buf;
    src2.loop = true;
    src2.playbackRate.value = 0.5;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 0.2;
    src2.connect(lp).connect(rumbleGain).connect(master);
    src2.start();

    // Jetski-Motor: zwei verstimmte Sägezähne durch einen Tiefpass
    engOsc = ctx.createOscillator();
    engOsc.type = 'sawtooth';
    engOsc.frequency.value = 60;
    engOsc2 = ctx.createOscillator();
    engOsc2.type = 'square';
    engOsc2.frequency.value = 61.5;
    engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 500;
    engGain = ctx.createGain();
    engGain.gain.value = 0;
    engOsc.connect(engFilter);
    engOsc2.connect(engFilter);
    engFilter.connect(engGain).connect(master);
    engOsc.start();
    engOsc2.start();
  }

  // Jetski-Motor: on (0..1 Lautstärke), rpm 0..1
  function engine(on, rpm) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engGain.gain.setTargetAtTime(on * 0.07, t, 0.15);
    const f = 55 + rpm * 95;
    engOsc.frequency.setTargetAtTime(f, t, 0.1);
    engOsc2.frequency.setTargetAtTime(f * 1.02, t, 0.1);
    engFilter.frequency.setTargetAtTime(350 + rpm * 1200, t, 0.1);
  }

  // kurzer Erfolgs-Ton (z. B. Combo, Rettung)
  function ding(pitch = 1) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(660 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(990 * pitch, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.4);
  }

  // speed 0..1, curl 0..1 (Nähe zur brechenden Lippe)
  function update(speed, curl) {
    if (!ctx) return;
    const t = ctx.currentTime;
    roarGain.gain.setTargetAtTime(0.18 + speed * 0.35, t, 0.2);
    roarFilter.frequency.setTargetAtTime(450 + speed * 1400 + curl * 600, t, 0.2);
    rumbleGain.gain.setTargetAtTime(0.15 + curl * 0.8, t, 0.3);
  }

  function crash() {
    if (!ctx) return;
    const t = ctx.currentTime;
    rumbleGain.gain.cancelScheduledValues(t);
    rumbleGain.gain.setValueAtTime(1.4, t);
    rumbleGain.gain.setTargetAtTime(0.2, t + 0.4, 0.8);
    roarGain.gain.setValueAtTime(0.9, t);
    roarGain.gain.setTargetAtTime(0.2, t + 0.3, 0.6);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.8;
    return muted;
  }

  return { start, update, crash, engine, ding, toggleMute, get muted() { return muted; } };
}
