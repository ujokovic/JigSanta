// All sound is synthesised live (except the tape voice).
import VOICE from './voice_data.json';
import { clamp, rnd, pick } from './engine.js';
let ac, master, musicBus, sfxBus, voiceBus, rev, nbuf, analyser;
export const lis = { x: 0, z: 0, yaw: 0 };
export const vol = { v: .8 };
const mf = m => 440 * 2 ** ((m - 69) / 12);
export function initAudio() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = vol.v; master.connect(comp);
  musicBus = ac.createGain(); musicBus.gain.value = .55; musicBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master);
  voiceBus = ac.createGain(); voiceBus.gain.value = 1.0; voiceBus.connect(master);
  nbuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 2.6, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
  rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .5; rev.connect(rg); rg.connect(master);
  setInterval(sched, 60);
}
export const setVol = v => { vol.v = clamp(v, 0, 1); if (master) master.gain.value = vol.v; };
export const suspend = s => { if (ac) s ? ac.suspend() : ac.resume(); };
export const actx = () => ac;

function env(g, t, a, p, d, sus = 0) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus || .0001), t + a + d); }
function osc(out, type, f0, f1, t, dur, p, a = .004) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); env(g, t, a, p, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + .05); return o; }
function noise(out, type, f0, f1, q, t, dur, p, a = .003) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nbuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, a, p, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, rnd(1.5)); s.stop(t + a + dur + .05); }
const S = {
  step: (o, t) => { noise(o, 'lowpass', rnd(420, 640), 140, 1, t, .12, 1.1); osc(o, 'sine', 95, 50, t, .08, .5); },
  link: (o, t, a = 1) => { const f = rnd(1250, 2700); for (const [m, v, d] of [[1, .2, .11], [2.76, .15, .07], [5.4, .08, .035]]) osc(o, 'sine', f * m, f * m * .995, t, d * rnd(.8, 1.5), v * a, .001); noise(o, 'bandpass', rnd(3200, 5200), 2600, 3, t, .025, .5 * a, .001); },
  clink: (o, t) => { const n = 2 + Math.floor(rnd(3)); for (let i = 0; i < n; i++) S.link(o, t + i * rnd(.03, .07), rnd(.5, 1)); },
  drag: (o, t) => { noise(o, 'bandpass', rnd(1300, 1900), 850, 1.6, t, .3, .35, .05); for (let i = 0; i < 6; i++) S.link(o, t + rnd(.3), rnd(.3, .8)); },
  chain: (o, t) => { for (let i = 0; i < 10; i++) S.link(o, t + i * rnd(.02, .045), rnd(.6, 1.2)); osc(o, 'sine', 190, 80, t, .12, .5); noise(o, 'bandpass', 1500, 700, 2, t, .16, .6); },
  stroke: (o, t) => { for (let i = 0; i < 9; i++) noise(o, 'bandpass', rnd(1500, 2300), 1100, 2, t + i * .022, .035, 2.6, .002); noise(o, 'bandpass', 700, 420, 1.2, t, .24, 1.8, .02); },
  snowstep: (o, t) => noise(o, 'bandpass', 1500, 700, 1, t, .12, .2),
  stinger: (o, t) => { for (const f of [233, 247, 311, 466, 494, 932, 988]) osc(o, 'sawtooth', f * 1.5, f * rnd(.9, 1.1), t, 1.5, .11); noise(o, 'highpass', 900, 3000, .6, t, .5, .5); osc(o, 'sine', 95, 28, t, 1.1, .9); },
  scream: (o, t) => { const w = ac.createWaveShaper(); w.curve = Float32Array.from({ length: 256 }, (_, i) => Math.tanh((i / 128 - 1) * 6)); const g = ac.createGain(); g.gain.value = .5; w.connect(g); g.connect(o); for (const m of [1, 1.06, 1.49, 2.03]) { const x = osc(w, 'sawtooth', 520 * m, 260 * m, t, 1.15, .32, .01); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 31 * m; lg.gain.value = 90; l.connect(lg); lg.connect(x.frequency); l.start(t); l.stop(t + 1.2); } noise(o, 'bandpass', 2600, 1100, 1.4, t, 1.1, .9); osc(o, 'sine', 120, 25, t, .9, 1); },
  metal: (o, t) => { for (const f of [311, 743, 1187, 1693, 2411]) osc(o, 'square', f * rnd(.97, 1.03), f * .98, t, rnd(.3, .9), .05); noise(o, 'bandpass', 1800, 500, 2, t, .16, .5); osc(o, 'sine', 110, 45, t, .25, .5); },
  door: (o, t) => { osc(o, 'sawtooth', 70, 48, t, 1.1, .16, .1); noise(o, 'bandpass', 500, 180, 6, t, 1.2, .5, .1); for (let i = 0; i < 5; i++) osc(o, 'sawtooth', rnd(300, 700), rnd(300, 800), t + i * .2, .16, .025); noise(o, 'lowpass', 300, 60, 1, t + 1.15, .3, .9); osc(o, 'sine', 80, 30, t + 1.15, .35, .8); },
  slam: (o, t) => { noise(o, 'lowpass', 900, 70, 1, t, .5, 1); osc(o, 'sine', 95, 26, t, .6, 1); S.metal(o, t); },
  click: (o, t) => { noise(o, 'highpass', 2500, 2000, 1, t, .02, .4); osc(o, 'square', 320, 180, t, .02, .15); },
  buzz: (o, t) => { osc(o, 'square', 98, 96, t, .5, .2); osc(o, 'sawtooth', 147, 145, t, .5, .12); },
  ok: (o, t) => { osc(o, 'triangle', 660, 660, t, .12, .2); osc(o, 'triangle', 990, 990, t + .1, .3, .2); },
  jingle: (o, t) => { for (let i = 0; i < 5; i++) for (const f of [3100, 4180, 5230]) osc(o, 'sine', f * rnd(.98, 1.02), f, t + i * rnd(.05, .08), .18, .12); },
  bell: (o, t) => { for (const [f, a] of [[523, .4], [1046, .25], [1571, .18], [2093, .1], [2811, .08]]) osc(o, 'sine', f, f * .998, t, 2.4, a); },
  tick: (o, t) => { osc(o, 'square', 1900, 1500, t, .014, .18); noise(o, 'highpass', 4000, 4000, 1, t, .012, .2); },
  hurt: (o, t) => { osc(o, 'sawtooth', 170, 85, t, .28, .3); noise(o, 'bandpass', 900, 300, 2, t, .22, .5); },
  glass: (o, t) => { for (let i = 0; i < 9; i++) osc(o, 'triangle', rnd(2200, 6500), rnd(2000, 6000), t + rnd(.16), rnd(.04, .14), .08); noise(o, 'highpass', 3500, 5000, 1, t, .14, .35); },
  heart: (o, t) => { osc(o, 'sine', 62, 38, t, .13, .9); osc(o, 'sine', 55, 34, t + .2, .15, .65); },
  squeak: (o, t) => { osc(o, 'sine', 1250, 1720, t, .16, .11, .03); osc(o, 'sine', 1650, 1180, t + .24, .16, .09, .03); },
  lever: (o, t) => { noise(o, 'bandpass', 900, 260, 3, t, .2, .5); S.metal(o, t + .16); },
  snap: (o, t) => { S.slam(o, t); noise(o, 'highpass', 1200, 600, 1, t, .2, 1); S.glass(o, t + .03); },
  whoosh: (o, t) => noise(o, 'bandpass', 260, 1300, 1.2, t, .45, .5, .16),
  splash: (o, t) => { noise(o, 'lowpass', 2600, 260, .8, t, .7, 1.3, .004); noise(o, 'bandpass', 900, 380, 1.5, t + .08, .9, .6, .03); for (let i = 0; i < 8; i++) osc(o, 'sine', rnd(500, 1100), rnd(1200, 2200), t + rnd(.15, 1), .06, .08); },
  slosh: (o, t) => { noise(o, 'lowpass', rnd(500, 800), 220, 1.2, t, .38, .55, .09); osc(o, 'sine', rnd(260, 420), rnd(520, 800), t + rnd(.1), .07, .12); },
  drip: (o, t) => osc(o, 'sine', rnd(900, 1300), rnd(1900, 2500), t, .05, .09),
  pickup: (o, t) => { osc(o, 'triangle', 520, 780, t, .1, .16); osc(o, 'triangle', 780, 1170, t + .08, .16, .14); },
  piece: (o, t) => { [74, 77, 81, 86].forEach((n, i) => osc(o, 'sine', mf(n), mf(n), t + i * .14, .8, .16)); },
  growl: (o, t) => { const x = osc(o, 'sawtooth', 68, 40, t, 1.3, .4, .15); const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = 23; g.gain.value = 26; l.connect(g); g.connect(x.frequency); l.start(t); l.stop(t + 1.4); noise(o, 'bandpass', 420, 190, 3, t, 1.3, .5, .2); },
  hoof: (o, t) => { osc(o, 'sine', 130, 48, t, .12, .8); noise(o, 'lowpass', 800, 140, 1, t, .09, .6); },
  gas: (o, t) => noise(o, 'highpass', 2600, 1800, .7, t, 3, .28, .3),
  saw: (o, t) => { for (let i = 0; i < 9; i++) noise(o, 'bandpass', i % 2 ? 1700 : 1100, i % 2 ? 1100 : 1700, 4, t + i * .24, .2, .6, .04); },
  drill: (o, t) => { osc(o, 'sawtooth', 190, 215, t, .32, .12, .03); noise(o, 'bandpass', 1500, 1700, 5, t, .32, .2, .03); },
  fire: (o, t) => { noise(o, 'lowpass', 500, 900, 1, t, 2.4, .7, .4); for (let i = 0; i < 14; i++) noise(o, 'highpass', 2200, 1800, 1, t + rnd(2.4), .03, .4); },
  tape: (o, t) => { S.click(o, t); noise(o, 'bandpass', 2400, 2400, .6, t + .04, .5, .1, .1); },
  static: (o, t) => noise(o, 'highpass', 900, 1400, .5, t, .7, .35, .01),
  laugh: (o, t) => { for (let i = 0; i < 7; i++) { const f = 250 - i * 13 + rnd(-8, 8); osc(o, 'sawtooth', f * 1.25, f, t + i * .19, .13, .24, .02); noise(o, 'bandpass', 900, 600, 4, t + i * .19, .12, .3, .02); } },
  low: (o, t) => { osc(o, 'sine', 52, 31, t, 3, .9, .05); osc(o, 'triangle', 104, 61, t, 2, .2, .05); },
};
// opts: {v, x,z (world position), range, wet, pan}
export function sfx(name, opts = {}) {
  if (!ac || ac.state !== 'running') return;
  let v = opts.v ?? 1, pan = opts.pan ?? 0;
  if (opts.x !== undefined) { const dx = opts.x - lis.x, dz = opts.z - lis.z, d = Math.hypot(dx, dz), R = opts.range || 16; v *= clamp(1 - d / R, 0, 1) ** 1.5; if (v < .004) return; pan = d < .3 ? 0 : clamp((dx * Math.cos(lis.yaw) - dz * Math.sin(lis.yaw)) / d, -1, 1) * .85; }
  const g = ac.createGain(), p = ac.createStereoPanner(); g.gain.value = v; p.pan.value = pan; g.connect(p); p.connect(sfxBus);
  const w = ac.createGain(); w.gain.value = opts.wet ?? .3; p.connect(w); w.connect(rev);
  S[name](g, ac.currentTime + .005); setTimeout(() => { g.disconnect(); p.disconnect(); w.disconnect(); }, 7000);
}
/* voice */
const vb = {}; let vsrc;
async function vbuf(k) { if (vb[k]) return vb[k]; const s = atob(VOICE[k].b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return vb[k] = await ac.decodeAudioData(a.buffer); }
export const voiceDur = k => VOICE[k] ? VOICE[k].d : 2;
export async function playVoice(k) { stopVoice(); if (!ac || !VOICE[k]) return; try { const b = await vbuf(k); stopVoice(); vsrc = ac.createBufferSource(); vsrc.buffer = b; vsrc.connect(voiceBus); const w = ac.createGain(); w.gain.value = .22; vsrc.connect(w); w.connect(rev); vsrc.start(); } catch (e) { console.warn('voiceClip', e); } }
export function stopVoice() { if (vsrc) { try { vsrc.stop(); } catch (e) {} vsrc = null; } }
export function blips(n, base) { if (!ac) return; const t = ac.currentTime; for (let i = 0; i < Math.min(n, 34); i++) osc(voiceBus, base > 250 ? 'square' : 'sawtooth', base * rnd(.85, 1.2), base * rnd(.8, 1.1), t + i * .062, .045, .05, .006); }

/* ---------- music ---------- */
let mode = '', nodes = [], step = 0, next = 0, bus; export const mus = { danger: 0 };
const JB = [64, 64, 64, 0, 64, 64, 64, 0, 64, 67, 60, 62, 64, 0, 0, 0, 65, 65, 65, 65, 65, 64, 64, 64, 64, 62, 62, 64, 62, 0, 67, 0];
const minor = n => n && [64, 69, 71].includes(n) ? n - 1 : n;
const SN = [[67, 3], [69, 1], [67, 2], [64, 6], [67, 3], [69, 1], [67, 2], [64, 6], [74, 4], [74, 2], [71, 6], [72, 4], [72, 2], [67, 6], [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6], [74, 4], [74, 2], [77, 3], [74, 1], [71, 2], [72, 6], [76, 6], [72, 2], [67, 2], [64, 2], [67, 3], [65, 1], [62, 2], [60, 12]];
const SNs = []; for (const [n, l] of SN) { SNs.push(n); for (let i = 1; i < l; i++) SNs.push(0); }
const box = (n, t, v = .12, det = 0) => { const f = mf(n + 12) * (1 + det); osc(bus, 'sine', f, f, t, 1.1, v); osc(bus, 'triangle', f * 2.01, f * 2, t, .35, v * .3); osc(bus, 'sine', f * 5.4, f * 5.4, t, .06, v * .3); };
const str = (n, t, d, v) => { for (const k of [-.006, .005]) osc(bus, 'sawtooth', mf(n) * (1 + k), mf(n) * (1 + k), t, d, v, .012); };
const drum = (t, v) => { osc(bus, 'sine', 110, 34, t, .3, v); noise(bus, 'lowpass', 400, 80, 1, t, .1, v * .5); };
const MODES = {
  menu: { bpm: 74, drone: [36, 43, 48.3], lp: 420, dv: .09, s: (i, t) => { if (i % 2 === 0) { const n = minor(JB[(i / 2) % 32]); if (n) box(n, t + rnd(.02), .1, rnd(-.012, .006)); } if (i % 32 === 0) drum(t, .35); } },
  drone: { bpm: 60, drone: [31, 38.15, 43.9], lp: 300, dv: .13, s: (i, t) => { if (Math.random() < .02) str(pick([75, 76, 82, 87]), t, rnd(1.5, 3), .012); if (i % 64 === 40) { const k = Math.floor(rnd(4)) * 8; for (let j = 0; j < 8; j++) { const n = minor(JB[k + j]); if (n) box(n, t + j * .42, .035, -.02 * j / 8); } } if (Math.random() < .012) noise(bus, 'bandpass', rnd(200, 600), rnd(100, 400), 9, t, 2, .25, .7); } },
  trap: { bpm: 126, drone: [33, 39.1], lp: 600, dv: .1, s: (i, t) => { if (i % 4 === 0) drum(t, .4); str([45, 45, 48, 45, 51, 45, 48, 46][i % 8], t, .1, .035); if (i % 32 === 28) str(76, t, .9, .03); } },
  maze: { bpm: 66, drone: [29, 36.2, 41], lp: 260, dv: .14, s: (i, t) => { const d = mus.danger; if (Math.random() < .015) str(pick([80, 81, 87]), t, 2, .01); if (i % 8 === 0 && d > .2) drum(t, .3 * d); if (d > .75) { str([38, 39, 38, 44][i % 4], t, .12, .05); if (i % 2 === 0) drum(t, .35); } if (i % 96 === 50) [64, 63, 59, 56].forEach((n, j) => box(n, t + j * .5, .03, -.01)); } },
  coop: { bpm: 96, drone: [32, 39.1, 44], lp: 420, dv: .1, s: (i, t) => { if (i % 8 === 0) drum(t, .3); if (i % 4 === 2) str([56, 55, 51, 56, 60, 59, 55, 51][(i >> 2) % 8], t, .22, .025); if (i % 16 === 12) box(pick([75, 80, 79]), t, .04); } },
  chase: { bpm: 158, drone: [26, 32], lp: 900, dv: .11, s: (i, t) => { if (i % 4 === 0) drum(t, .7); if (i % 8 === 6) drum(t, .4); str([38, 38, 50, 38, 39, 38, 44, 45][i % 8], t, .09, .06); if (i % 16 === 0) for (const n of [62, 63, 69]) str(n + ((i >> 4) % 4), t, .5, .025); noise(bus, 'highpass', 6000, 6000, 1, t, .03, i % 2 ? .05 : .1); } },
  final: { bpm: 104, drone: [38, 45], lp: 460, dv: .12, s: (i, t) => { const bar = (i >> 4) % 8, r = [50, 50, 46, 46, 43, 43, 45, 45][bar], c = [[0, 7, 12, 15], [0, 7, 12, 14], [0, 7, 12, 16], [0, 7, 11, 16], [0, 7, 12, 15], [0, 7, 10, 15], [0, 7, 12, 16], [0, 7, 10, 13]][bar]; str(r + c[[0, 2, 1, 3, 2, 1, 3, 1][i % 8]], t, .11, .075); if (i > 128 && i % 4 === 0) drum(t, .35); if (i > 64 && i % 16 === 0) { str(r - 12, t, 1.8, .09); str(r + 24 + c[2] - 12, t, 1.7, .04); } if (i > 192 && i % 8 === 4) box(r + 24 + pick(c), t, .06); } },
  sleigh: { bpm: 168, drone: [36, 48], lp: 900, dv: .025, s: (i, t) => { if (i % 2 === 0) { noise(bus, 'highpass', 7000, 7500, 2, t, .05, i % 4 ? .09 : .16); const k = (i >> 1) % 32, n = JB[k]; if (n) { box(n, t, .16); if (k % 2 === 0) str(n - 12, t, .16, .012); } } const c = [48, 48, 48, 48, 53, 48, 50, 55][(i >> 3) % 8]; if (i % 8 === 0) { osc(bus, 'triangle', mf(c - 12), mf(c - 12), t, .28, .2); } if (i % 8 === 4) for (const k of [0, 4, 7]) osc(bus, 'triangle', mf(c + k), mf(c + k), t, .14, .05); } },
  warm: { bpm: 92, drone: [36, 48, 55], lp: 700, dv: .06, s: (i, t) => { if (i % 2 === 0) { const k = (i >> 1) % SNs.length, n = SNs[k]; if (n) box(n, t, .26); if (k % 6 === 0) for (const q of [48, 55, 64]) osc(bus, 'sine', mf(q), mf(q), t, 2.2, .05, .3); } } },
  sad: { bpm: 56, drone: [33, 40, 45], lp: 420, dv: .07, s: (i, t) => { if (i % 2 === 0) { const k = (i >> 1) % SNs.length, n = SNs[k]; if (n) box(minor(n), t, .2, -.006); if (k % 12 === 0) str(45, t, 3, .02); } } },
  none: { bpm: 60, drone: [], lp: 300, dv: 0, s: () => {} },
};
export const musicModes = MODES;
export function music(m) {
  if (!ac || m === mode) return; mode = m; const t = ac.currentTime;
  const old = bus, on = nodes; if (old) { old.gain.setTargetAtTime(0, t, .5); setTimeout(() => { on.forEach(o => { try { o.stop(); } catch (e) {} }); old.disconnect(); }, 3500); }
  bus = ac.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(1, t, .8); bus.connect(musicBus); const w = ac.createGain(); w.gain.value = .45; bus.connect(w); w.connect(rev); nodes = [];
  const D = MODES[m], f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = D.lp; f.Q.value = 3; f.connect(bus);
  const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = D.lp * .45; l.connect(lg); lg.connect(f.frequency); l.start(); nodes.push(l);
  for (const n of D.drone) for (const k of [-.004, .004]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = mf(n) * (1 + k); g.gain.value = D.dv; o.connect(g); g.connect(f); o.start(); nodes.push(o); }
  step = 0; next = t + .15;
}
function sched() { if (!ac || ac.state !== 'running' || !mode) return; const D = MODES[mode], sp = 60 / D.bpm / 4; if (next < ac.currentTime - .5) next = ac.currentTime + .05; while (next < ac.currentTime + .16) { D.s(step++, next); next += sp; } }
export function duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(on ? .26 : .55, ac.currentTime, .3); }
export const dbg = () => ac ? ac.state + '/' + mode : 'no audio';
