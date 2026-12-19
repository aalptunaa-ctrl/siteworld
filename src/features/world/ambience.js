/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Quiet city ambience, synthesized with Web Audio (no sound files): a soft
 * wind bed, birds by day and crickets by night. Off until the viewer turns
 * it on, and always started from a click, so browsers allow it.
 */

const VOLUME = 0.55;

export function createAmbience() {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // ── Wind: looping brown noise through a slowly breathing low-pass ─────────
  const seconds = 6;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  // Cross-fade the loop seam.
  const fade = ctx.sampleRate * 0.25;
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    data[data.length - fade + i] = data[data.length - fade + i] * (1 - k) + data[i] * k;
  }
  const wind = ctx.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  wind.loopStart = fade / ctx.sampleRate;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 420;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 180;
  lfo.connect(lfoDepth).connect(lowpass.frequency);
  const windGain = ctx.createGain();
  windGain.gain.value = 0.16;
  wind.connect(lowpass).connect(windGain).connect(master);
  wind.start();
  lfo.start();

  let day = false;
  let timer = null;
  let running = false;

  const voice = (pan) => {
    const g = ctx.createGain();
    g.gain.value = 0;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(master);
    return g;
  };

  /** A bird: a few quick rising-and-falling whistles. */
  const bird = (at) => {
    const g = voice(Math.random() * 1.6 - 0.8);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.connect(g);
    const base = 2300 + Math.random() * 1900;
    const notes = 2 + Math.floor(Math.random() * 5);
    const loud = 0.05 + Math.random() * 0.05;
    let t = at;
    for (let n = 0; n < notes; n++) {
      const len = 0.06 + Math.random() * 0.08;
      const up = base * (1.2 + Math.random() * 0.6);
      osc.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), t);
      osc.frequency.exponentialRampToValueAtTime(up, t + len * 0.6);
      osc.frequency.exponentialRampToValueAtTime(base, t + len);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + len);
      t += len + 0.04 + Math.random() * 0.09;
    }
    osc.start(at);
    osc.stop(t + 0.05);
    osc.onended = () => g.disconnect();
  };

  /** A cricket: a short train of high chirps. */
  const cricket = (at) => {
    const g = voice(Math.random() * 1.4 - 0.7);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 4200 + Math.random() * 600;
    osc.connect(g);
    const pulses = 3 + Math.floor(Math.random() * 3);
    const loud = 0.018 + Math.random() * 0.014;
    let t = at;
    for (let n = 0; n < pulses; n++) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.006);
      g.gain.linearRampToValueAtTime(0, t + 0.022);
      t += 0.05;
    }
    osc.start(at);
    osc.stop(t + 0.05);
    osc.onended = () => g.disconnect();
  };

  const schedule = () => {
    if (!running) return;
    const now = ctx.currentTime + 0.05;
    if (day) bird(now);
    else for (let k = 0; k < 2; k++) cricket(now + k * 0.4);
    const wait = day ? 1.4 + Math.random() * 4 : 0.7 + Math.random() * 1.6;
    timer = setTimeout(schedule, wait * 1000);
  };

  return {
    start() {
      if (running) return;
      running = true;
      ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.6);
      schedule();
    },
    stop() {
      running = false;
      clearTimeout(timer);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    },
    setDay(isDay) {
      day = Boolean(isDay);
      // Wind is a little brighter by day.
      lowpass.frequency.setTargetAtTime(day ? 560 : 380, ctx.currentTime, 1.5);
    },
    close() {
      running = false;
      clearTimeout(timer);
      ctx.close();
    },
  };
}
