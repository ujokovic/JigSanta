import { THREE, Renderer, Level, V, clamp, lerp, rnd, pick, irnd, angDiff } from './engine.js';
import * as A from './audio.js';
import LINES from './voice_lines.json';
import { flashlight, doll, rudolf, jigsaw, sawTool, reachArm, fpBody, fpTop } from './models.js';
import { mmat, M, Cyl, Sph, Cone, Grp } from './engine.js';
export { A };
const $ = id => document.getElementById(id);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('jigsanta_' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('jigsanta_' + k, JSON.stringify(v)); } catch (e) {} } };
export { store };
export const G = {
  keys: {}, state: 'menu', levels: {}, inv: {}, pieces: new Set(), stats: {}, flags: {}, pip: 'alive', pipHp: 60, time: 0,
  p: { x: 0, z: 0, yaw: 0, pitch: 0, hp: 100, stam: 1, eye: 1.62, y: 0, frozen: false, limp: false, light: true, vx: 0, vz: 0, bob: 0 },
};
export const PIECES = [
  '"Dear Santa, my name is Peter and I am seven years old."',
  '"This year I do not want a toy."',
  '"Mum is coughing and it is very cold in the house."',
  '"I took two logs from the neighbour. I am sorry. I know that is not good."',
  '"If you can, please bring us a little warmth. House number 13."',
];
const R = G.R = new Renderer($('c')); const p = G.p, cam = R.cam;
R.quality = store.get('q', 360); R.resize(); A.vol.v = store.get('vol', .8);

/* ---------- HUD ---------- */
export const ui = {
  sub(who, txt, dur) { const e = $('sub'); e.innerHTML = ''; if (who) { const b = document.createElement('b'); b.textContent = who + ': '; b.className = who === 'JIGSAW' ? 'jig' : ''; e.append(b); } e.append(txt); e.style.opacity = 1; ui.subT = dur; },
  obj(text) { $('obj').innerHTML = text ? text.replace(/\[(\w+)\]/g, '<kbd>$1</kbd>').replace(/^(STEP \d\/\d):/, '<b>$1</b>') : ''; $('obj').classList.remove('new'); void $('obj').offsetWidth; $('obj').classList.add('new'); },
  title(a, b) { $('chap').innerHTML = `<small>${a}</small><div>${b}</div>`; $('chap').classList.remove('go'); void $('chap').offsetWidth; $('chap').classList.add('go'); },
  toast(t) { $('toast').textContent = t; $('toast').classList.remove('go'); void $('toast').offsetWidth; $('toast').classList.add('go'); },
};
export function say(who, t, dur) { const d = dur || 1.4 + t.length * .055; ui.sub(who, t, d); if (who && who !== 'JIGSAW') A.blips(t.length / 2.2, who === 'PIP' ? 330 : 125); return G.lvl.wait(d); }
export const santaSay = (text, d) => say('SANTA', text, d); export const pipSay = (text, d) => say('PIP', text, d);
export async function voice(id) { const L = G.lvl, tok = G.vtok = {}; if (['bath', 'pit', 'maze', 'coop', 'chase', 'final', 'choice_one', 'choice_two'].includes(id)) G.tape = id; A.duck(true); A.sfx('tape', { v: .7 }); await L.wait(.5); const lines = LINES[id]; for (let i = 0; i < lines.length; i++) { if (G.vtok !== tok) return; const k = `en_${id}_${i}`, d = A.voiceDur(k); ui.sub('JIGSAW', lines[i], d + .5); A.playVoice(k); const te = L.t + d + .45; await L.until(() => G.vtok !== tok || L.t >= te); } if (G.vtok === tok) { G.vtok = null; A.duck(false); A.sfx('click', { v: .5 }); } }
// first listen: nothing but looking, walking and pausing works until the tape has ended
export async function firstListen(id) { const L = G.lvl; G.listen = true; listenHint(); await voice(id); if (G.lvl === L) G.listen = false; }
export const listenHint = () => ui.obj('Listen to the tape. You can replay it later with [R]');
export function replayTape() { if (!G.tape || G.listen) return; if (G.vtok) { stopVoice(); A.sfx('click'); $('sub').style.opacity = 0; } else voice(G.tape); }
export const stopVoice = () => { G.vtok = null; A.stopVoice(); A.duck(false); };

/* ---------- game flow ---------- */
export const fade = (to, s = .6) => { const L = G.lvl, f = R.u.fade.value; return L.tween(s, k => { R.u.fade.value = lerp(f, to, k); }); };
const SAVE = ['pit', 'maze', 'coop', 'chase', 'final'];
export function persist() { if (G.test || !G.snap || !SAVE.includes(G.name)) return; store.set('save', { level: G.name, ...G.snap, pieces: [...G.pieces], stats: G.stats, time: G.time }); const e = $('sav'); e.textContent = '✔ ' + 'SAVED'; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
// mid-chapter save: after dying (or from the menu) you continue from here
export function checkpoint(flag, val = 1) { G.flags[flag] = val; Object.assign(G.snap, { inv: { ...G.inv }, hp: Math.max(p.hp, 60), limp: p.limp, pip: G.pip, flags: { ...G.flags } }); persist(); }
export function go(name, keep, via) {
  stopVoice(); G.armFx = ''; if (G.lvl) G.lvl.dispose(); vm.visible = false; scareM && cam.remove(scareM); scareM = null; cam.children.filter(o => o.userData.tmp).forEach(o => cam.remove(o));
  Object.assign(p, { frozen: false, y: 0, eye: 1.62, stam: 1, hidden: false, vx: 0, vz: 0, pitch: 0, locked: null, roll: 0 }); p.light = !!G.inv.light; G.timer = null; G.hud = {}; G.bellCd = 0; G.who = 'santa'; G.global = null; G.holdT = 0; G.shake = 0; G.tape = null; G.listen = false; G.view = null; G.onkey = null; G.holdSaw = false; G.reachT = 0; p.slow = 1;
  const u = R.u; u.hurt.value = u.cold.value = u.glitch.value = 0; u.fade.value = 1; u.sat.value = .85; u.gain.value = 1.25; u.vig.value = 1; R.dir.intensity = 0; R.scene.fog.color.set(0); R.scene.background.set(0); R.scene.fog.density = .09; R.hemi.intensity = .16; R.hemi.color.set(0x8899aa); R.hemi.groundColor.set(0x332211); R.cam.fov = 72; R.cam.updateProjectionMatrix(); A.mus.danger = 0;
  if (!keep) { G.snap = { inv: { ...G.inv }, hp: Math.max(p.hp, 60), limp: p.limp, pip: G.pip, flags: { ...G.flags } }; G.name = name; persist(); }
  ui.obj(''); ui.sub('', '', 0); $('sub').style.opacity = 0; $('code').style.display = 'none'; G.code = null;
  G.name = name; const L = G.lvl = new Level(R); L.update = () => {}; G.via = via || null; G.levels[name](L); if (via && L.place) L.place(); L.finish(); R.r.compile(R.scene, cam); fade(0, via ? .3 : 1);
}
export function die(why) { if (G.state !== 'play') return; G.state = 'dead'; stopVoice(); G.stats.deaths++; A.sfx('low'); A.music('sad'); G.lvl.timers = []; $('dead').style.display = 'flex'; $('deadwhy').textContent = why; $('deadt').textContent = 'GAME OVER'; $('deadh').textContent = '[E] continue from last save     [M] menu'; A.playVoice('en_gameover_0'); G.deadAt = performance.now(); }
export function retry() { $('dead').style.display = 'none'; const s = G.snap; G.inv = { ...s.inv }; p.hp = s.hp; p.limp = s.limp; G.pip = s.pip; G.flags = { ...s.flags }; G.state = 'play'; go(G.name, true); }
export function hurt(d, why, quiet) { if (G.state !== 'play') return; p.hp -= d; if (d >= 4) { const e = $('dmg'); e.textContent = '−' + Math.round(d); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); } G.stats.blood += d; R.u.hurt.value = Math.min(1, R.u.hurt.value + .25 + d / 50); if (!quiet) { A.sfx('hurt'); G.shake = Math.max(G.shake, .25); } if (p.hp <= 0) { p.hp = 0; die(why); } }

/* ---------- jumpscare ---------- */
let scareM = null; const SC = {};
export function scare(kind, dur = .85, snd = 'scream') {
  if (!SC[kind]) { const m = kind === 'doll' ? doll({ trike: false }) : kind === 'rudolf' ? rudolf() : jigsaw(); SC[kind] = m; m.traverse(o => { o.castShadow = o.receiveShadow = false; }); }
  if (scareM) cam.remove(scareM); const m = scareM = SC[kind], hy = kind === 'doll' ? 1.06 : kind === 'rudolf' ? 1.95 : 1.86; cam.add(m); m.rotation.y = 0; G.stats.scares = (G.stats.scares || 0) + 1;
  const li = { pos: V(), color: kind === 'rudolf' ? 0xff7755 : 0xfff0dd, i: kind === 'doll' ? .75 : 1.5, dist: 5, prio: 1e7 }; const L = G.lvl; L.lights.push(li); A.sfx(snd, { v: 1, wet: .1 }); G.shake = .9; R.u.glitch.value = .5;
  return L.tween(dur, k => { const z = kind === 'rudolf' ? lerp(-2.1, -1.12, Math.min(1, k * 5)) : lerp(-1.5, -.48, Math.min(1, k * 5)); m.position.set(rnd(-.02, .02), -hy + rnd(-.02, .02), z); m.rotation.z = rnd(-.09, .09); if (m.userData.jaw) m.userData.jaw.position.y = .02 - Math.abs(Math.sin(k * 40)) * .07; li.pos.copy(cam.localToWorld(V(.15, .25, -.1))); }).then(() => { cam.remove(m); if (scareM === m) scareM = null; L.lights.splice(L.lights.indexOf(li), 1); R.u.glitch.value = 0; });
}

/* ---------- flashlight hand ---------- */
const vm = new THREE.Group(); cam.add(vm); const fl = flashlight(); const SL = [mmat(0x3d3a33), mmat(0x2c0707)], sl = M(Cyl(.05, .062, .34, 8), SL[0], .012, -.045, .24, Math.PI / 2 - .2), cuff = M(Cyl(.06, .06, .05, 9), mmat(0x23211f, 'fur'), .004, -.016, .085, Math.PI / 2 - .2); vm.add(fl, sl, cuff, M(Sph(.042, 7, 5), mmat(0x16120f), 0, -.012, .03)); vm.traverse(o => { o.castShadow = o.receiveShadow = false; });
vm.scale.setScalar(.8); vm.visible = false; const flash = vm.children.slice(); const vs = sawTool(false); vs.position.set(-.055, -.02, -.2); vs.rotation.set(0, Math.PI / 2 - .2, .12); vs.add(M(Sph(.05, 10, 8), mmat(0x8a6450, null, { flatShading: false }), -.24, .035, 0), M(Cyl(.018, .018, .1, 8), mmat(0x8a6450, null), -.21, .035, .03, 0, 0, .2)); vs.traverse(o => { o.castShadow = o.receiveShadow = false; }); vm.add(vs);
/* left hand: reaches out whenever you touch something */
const arm = reachArm(); arm.traverse(o => { o.castShadow = o.receiveShadow = false; }); arm.visible = false; cam.add(arm); const ASL = { s: mmat(0x4a463d), c: mmat(0x4a0c0c), z: mmat(0x1c3a1f) };
export const reach = () => { G.reachT = 1; };
/* the body you see when you look down */
const legs = { santa: fpBody({ pants: 0x6e1010, boots: 0x0e0b0a, top: 0x9b9586, trim: 0xe4e0d4 }), pip: fpBody({ pants: 0x6b4a22, boots: 0x4a2f18, top: 0x2f6b34, trim: 0xd9c98a, cuff: 1, k: .79 }) }; R.scene.add(legs.santa, legs.pip); G.legs = legs; G.ankle = V();
function updLegs(dt, v) {
  const z = G.who === 'pip', on = G.state === 'play' && !G.view && !p.hidden && G.name !== 'sleigh', m = legs[z ? 'pip' : 'santa']; legs.santa.visible = on && !z; legs.pip.visible = on && z; if (!on) return;
  const f = m.fp, sit = p.eye < (z ? 1 : 1.35), [A1, B1] = f.legs; f.ph += dt * v * 3.3; const want = sit ? 0 : clamp((-p.pitch - .15) / .6, 0, 1); f.look += (want - f.look) * Math.min(1, dt * 9); const sw = clamp(v * .26, 0, .55);
  let ext = 0; for (const [l, s] of [[A1, 1], [B1, -1]]) { const a = Math.sin(f.ph) * s; let t = f.look * .62 + a * sw, k = -f.look * .4 - Math.max(0, Math.cos(f.ph) * s) * sw * 1.3; if (!z && s < 0 && p.limp) { t = f.look * .5 + a * sw * .8; k = -f.look * .12; } if (sit) { t = Math.PI / 2 - .05; k = 0; } l.th.rotation.x = t; l.th.rotation.z = sit ? (s > 0 ? -.1 : .06) : 0; l.sh.rotation.x = k; l.ft.rotation.x = sit ? 0 : -(t + k) * .85; ext = Math.max(ext, .4 * Math.cos(t) + .36 * Math.cos(t + k)); }
  f.b.position.y = sit ? 0 : ext - .76; m.position.set(p.x, p.y + (sit ? Math.max(.12, p.eye - .8) - (f.HIP - .04) * f.k : 0), p.z); m.rotation.y = p.locked && p.locked.body !== undefined ? p.locked.body : p.yaw;
  if (!z) { const c = !!G.inv.coat; f.torso.material = fpTop(c ? 0x8f1414 : 0x9b9586); f.hem.visible = f.buckle.visible = c; const l = G.lvl; B1.low.visible = !p.limp; B1.stump.visible = !!p.limp; B1.shackle.visible = !!(l && l.leash); }
  B1.ft.getWorldPosition(G.ankle); G.ankle.y = Math.max(.06, G.ankle.y);
}
/* item flies into the hand */
export function grab(m, s = .38) { const L = G.lvl, a = m.position.clone(), sc = m.scale.clone(), t = V(); reach(); return L.tween(s, k => { const e = k * k; t.set(-.05, -.22, -.42); cam.localToWorld(t); m.position.lerpVectors(a, t, e); m.position.y += Math.sin(k * Math.PI) * .12; m.scale.copy(sc).multiplyScalar(1 - e * .7); m.rotation.y += .12; }).then(() => { m.visible = false; m.scale.copy(sc); }); }
/* arrow that shows where to go */
export function marker(L) { const m = M(Cone(.09, .22, 4), new THREE.MeshBasicMaterial({ color: 0xffd23a, fog: false, depthTest: false, transparent: true, opacity: .92 }), 0, 0, 0, Math.PI); m.castShadow = false; m.renderOrder = 9; m.visible = false; L.g.add(m); let b = null; L.upd.push(() => { m.visible = !!b && !L.inside; if (b) { m.position.set(b[0], b[1] + Math.sin(L.t * 5) * .07, b[2]); m.rotation.y = L.t * 2; } }); return q => { b = q; }; }

/* ---------- input ---------- */
const lockEl = $('c');
export function lock() { try { const r = lockEl.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
document.addEventListener('pointerlockchange', () => { G.locked = document.pointerLockElement === lockEl; if (!G.locked && G.state === 'play' && G.wasLocked) pause(true); G.wasLocked = G.locked; });
document.addEventListener('mousemove', e => { if (!G.locked || G.state !== 'play') return; const mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 350 || Math.abs(my) > 350) return; G.mx = (G.mx || 0) + mx; G.my = (G.my || 0) + my; if (p.frozen || G.code) return; p.yaw -= mx * .0022; p.pitch = clamp(p.pitch - my * .0022, -1.45, 1.45); if (p.locked) lockYaw(); });
const lockYaw = () => { const l = p.locked, r = l && (l.r || .7); if (l) p.yaw = l.yaw + clamp(angDiff(p.yaw, l.yaw), -r, r); };
addEventListener('mousedown', e => { if (G.state === 'play') { if (!G.locked) lock(); else { G.keys.Mouse = true; G.pressed.Mouse = true; } } });
addEventListener('mouseup', () => { G.keys.Mouse = false; });
addEventListener('blur', () => { G.keys = {}; });
G.pressed = {};
addEventListener('keydown', e => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; G.keys[e.code] = true; G.pressed[e.code] = true; if (G.onkey) G.onkey(e.code); if (e.code === 'KeyF' && G.state === 'play' && !G.listen && !G.code && !p.hidden) { if (G.inv.light && G.who === 'santa') { if (G.lvl.lamp && G.lvl.lamp.dead) G.lvl.lamp.hit(); else { p.light = !p.light; A.sfx('click', { v: .6 }); } } } if (e.code === 'KeyP' && G.state === 'play') pause(true); });
addEventListener('keyup', e => { G.keys[e.code] = false; });
export function pause(on) { if (on && G.state === 'play') { G.state = 'pause'; A.suspend(true); $('pause').style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); let h = `<h2>${'PAUSED'}</h2><p>${'Click or [E] to resume · [M] main menu'}</p><p class=k>${controls()}</p><div class=letter>${'THE LETTER'} (${G.pieces.size}/5)`; PIECES.forEach((x, i) => { h += `<p>${G.pieces.has(i) ? (x) : '▒▒▒▒▒▒▒▒▒▒▒▒▒▒'}</p>`; }); $('pause').innerHTML = h + '</div>'; } else if (!on && G.state === 'pause') { G.state = 'play'; A.suspend(false); $('pause').style.display = 'none'; lock(); } }
export const controls = () => 'WASD move · Mouse look · SHIFT run · E or click use (hold) · F flashlight · Q bell · R tape · TAB switch character · P / ESC pause';

/* ---------- player loop ---------- */
let focus = null, sawK = 0, holdK = 0, armFx = 'hold';
// nothing else works until you take the recorder
export const recFirst = () => { const L = G.lvl; if (L.t < (L.recT || 0)) return; L.recT = L.t + 3.5; A.sfx('click', { v: .5 }); santaSay('The recorder first.', 2.2); };
function movePlayer(dt) {
  const L = G.lvl, K = G.keys; let fx = 0, fz = 0;
  if (!p.frozen && !G.code) { if (K.ArrowLeft) p.yaw += dt * 2; if (K.ArrowRight) p.yaw -= dt * 2; if (K.ArrowUp) p.pitch = Math.min(1.4, p.pitch + dt * 1.4); if (K.ArrowDown) p.pitch = Math.max(-1.4, p.pitch - dt * 1.4); lockYaw(); }
  if (!p.frozen && !p.locked && !G.code) { if (K.KeyW) fz -= 1; if (K.KeyS) fz += 1; if (K.KeyA) fx -= 1; if (K.KeyD) fx += 1; }
  const m = Math.hypot(fx, fz); let sp = 0; p.sprint = false; const lame = p.limp && G.who === 'santa', dip = lame ? Math.max(0, Math.sin(p.bob)) : 0; // on the peg: slower, and the whole body drops to that side
  if (m) { fx /= m; fz /= m; p.sprint = (K.ShiftLeft || K.ShiftRight) && p.stam > .02 && !p.tired; sp = (p.sprint ? 4.6 : 2.7) * (lame ? .9 - .22 * dip : 1) * (p.slow || 1); if (G.holding) sp *= .15; }
  if (p.sprint) { p.stam -= dt / (L.freeRun ? 60 : 5.5); if (p.stam <= .02) p.tired = true; } else { p.stam = Math.min(1, p.stam + dt / 6); if (p.stam > .3) p.tired = false; }
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), tx = (fx * c + fz * s) * sp, tz = (-fx * s + fz * c) * sp, k = 1 - Math.exp(-dt * 12);
  p.vx = lerp(p.vx, tx, k); p.vz = lerp(p.vz, tz, k); if (p.locked || p.frozen) p.vx = p.vz = 0;
  if (!p.locked) { p.x += p.vx * dt; p.z += p.vz * dt; if (L.leash) { const a = L.leash, dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz); if (d > a.r) { p.x = a.x + dx / d * a.r; p.z = a.z + dz / d * a.r; } } L.collide(p, .3); }
  const v = Math.hypot(p.vx, p.vz); const ob = p.bob; p.bob += v * dt * (p.sprint ? 1.75 : 2.05); if (Math.floor(p.bob / Math.PI) !== Math.floor(ob / Math.PI) && v > .5) { A.sfx('step', { v: (p.sprint ? .75 : .38) * (lame ? (Math.floor(p.bob / Math.PI) % 2 ? .7 : 1.6) : 1), wet: .35 }); }
  const gy = L.ground ? L.ground(p.x, p.z) : 0; p.y = lerp(p.y, gy, 1 - Math.exp(-dt * 10));
  G.shake = Math.max(0, G.shake - dt * 1.3); const sh = G.shake * G.shake * .12;
  cam.position.set(p.x, p.y + p.eye + Math.sin(p.bob * 2) * .022 * Math.min(1, v), p.z); const drop = dip * dip * Math.min(1, v); cam.position.y -= .08 * drop;
  cam.rotation.set(p.pitch + rnd(-sh, sh), p.yaw + rnd(-sh, sh), (p.roll || 0) - .045 * drop + Math.sin(p.bob) * .006 * v + rnd(-sh, sh));
  // free camera for cutscenes: G.view = { x, y, z, t: [target] }
  const vw = G.view; if (vw) { cam.position.set(vw.x + rnd(-sh, sh), vw.y + rnd(-sh, sh), vw.z); cam.lookAt(...vw.t); }
  const lp = L.lamp, li = !vw && G.inv.light && (p.light ? !lp || !lp.out : lp && lp.dead && L.t < lp.spark) && G.who === 'santa' && !p.hidden; const fk = Math.sin(L.t * 21) * Math.sin(L.t * 7.7) > .93 ? .5 : 1; R.spot.intensity = lerp(R.spot.intensity, li ? 27 * fk : 0, .5);
  vm.visible = !vw && (!!G.inv.light || G.holdSaw) && G.who === 'santa' && !p.hidden && !p.frozen; flash.forEach(o => { o.visible = !!G.inv.light; }); vs.visible = !!G.holdSaw; updLegs(dt, v);
  G.reachT = Math.max(0, G.reachT - dt * 2.7); const sawing = !!(G.holding && G.holdSaw && focus && focus.saw); G.sawing = sawing; sawK += ((sawing ? 1 : 0) - sawK) * Math.min(1, dt * 10); 
  // left hand: goes out once and stays on the thing; the movement depends on what it does (dig, turn a key, pull, stir)
  const hfx = sawing ? '' : G.holding && focus ? focus.fx || 'hold' : G.armFx; if (hfx) armFx = hfx; holdK += ((hfx ? 1 : 0) - holdK) * Math.min(1, dt * 9); const rk = sawing ? 0 : Math.max(holdK, Math.sin(Math.PI * G.reachT)); arm.visible = rk > .02 && !p.hidden && !vw; arm.userData.sl.material = ASL[G.who === 'pip' ? 'z' : G.inv.coat ? 'c' : 's']; arm.position.set(-.3 + .19 * rk, -.62 + .4 * rk, -.32 - .17 * rk); arm.rotation.set(.35 * rk, -.25, 0);
  if (holdK > .02) { const q = G.holding && focus && focus.hold < 100 ? clamp(G.holdT / focus.hold, 0, 1) : 0, A1 = arm.position, A2 = arm.rotation; if (armFx === 'dig') { const c = Math.sin(q * Math.PI); A1.y -= .13 * c * holdK; A1.x += (.14 * q - .07) * holdK; A2.x -= .45 * c * holdK; A2.z += (.5 * q - .1) * holdK; } else if (armFx === 'twist') { A1.x += .1 * holdK; A1.y += .05 * holdK; A2.z += (Math.sin(q * Math.PI * 4 - Math.PI / 2) * .45 + .1) * holdK; } else if (armFx === 'pull') { A1.x += .08 * holdK; A1.z += .16 * q * holdK; A2.x += .3 * q * holdK; } else if (armFx === 'stir') { A1.x += (Math.sin(L.t * 2.2) * .07 + .06) * holdK; A1.y -= .07 * holdK; A2.x -= .3 * holdK; A2.z += Math.cos(L.t * 2.2) * .12 * holdK; } else if (armFx === 'blood') { A1.x += .12 * holdK + rnd(-.003, .003); A1.y += rnd(-.003, .003); } else A1.z -= .04 * q * holdK; }
  vm.position.set(.24 + Math.sin(p.bob) * .008 * v - sawK * .15, -.2 - Math.abs(Math.cos(p.bob)) * .01 * v + sawK * .03, -.42 - sawK * (.08 + Math.sin(L.t * 14) * .1)); if (lp && lp.dead) { const q = Math.max(0, lp.shake -= dt * 5); vm.position.y += .035 * q * Math.sin(q * 9); vm.position.x -= .03 * q; } vm.rotation.set(-sawK * .25, 0, sawK * (.5 + Math.sin(L.t * 14) * .04)); G.vm = vm; G.arm = arm; fl.children[2].visible = !!li; sl.material = SL[G.inv.coat ? 1 : 0]; cuff.visible = !!G.inv.coat && !!G.inv.light;
  A.lis.x = p.x; A.lis.z = p.z; A.lis.yaw = p.yaw;
}
function interact(dt) {
  const L = G.lvl; focus = null; const pr = $('prompt');
  if (!p.frozen && !G.code && !G.listen) {
    if (G.global) focus = G.global; else { const f = cam.getWorldDirection(V()); let best = 0; for (const it of L.items) { if (!it.on || (it.who && it.who !== G.who)) continue; const d = V().subVectors(it.pos, cam.position), l = d.length(); if (l > it.r) continue; const dt = d.dot(f) / l, need = l < .9 ? .6 : (it.dot || .88); if (dt < need) continue; const sc = dt - l * .03; if (sc > best) { best = sc; focus = it; } } }
  }
  const down = G.keys.KeyE || G.keys.Mouse, hit = G.pressed.KeyE || G.pressed.Mouse; G.holding = false;
  if (G.listen) { G.needUp = true; if (hit && L.t > (L.hintT || 0)) { L.hintT = L.t + 1.5; listenHint(); } }
  if (focus) { const lb = typeof focus.label === 'function' ? focus.label() : focus.label; pr.style.opacity = 1; $('ptext').innerHTML = `<kbd>E</kbd> ${lb}${focus.hold ? ' <i>(' + 'hold' + ')</i>' : ''}`;
    if (L.rec && !L.rec.taken && focus !== L.rec.it) { G.holdT = 0; $('pbar').style.width = 0; if (hit) recFirst(); }
    else if (focus.hold) { if (G.hf !== focus) { G.holdT = 0; G.hf = focus; } if (down && !G.needUp) { G.holding = true; G.holdT += dt; if (focus.tick) focus.tick(dt, G.holdT); if (G.holdT >= focus.hold && focus) { G.holdT = 0; G.needUp = !focus.rep; focus.use(focus); } } else { G.holdT = 0; if (!down) G.needUp = false; } $('pbar').style.width = clamp(G.holdT / focus.hold, 0, 1) * 100 + '%'; }
    else { $('pbar').style.width = 0; if (hit) { reach(); focus.use(focus); } } }
  else { pr.style.opacity = 0; G.holdT = 0; G.hf = null; if (!down) G.needUp = false; }
}
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; export { fmt };
let lastTick = 0, heartT = 0, tabS = '', bellS = '';
function hud(dt) {
  const L = G.lvl; if (ui.subT > 0) { ui.subT -= dt; if (ui.subT <= 0) $('sub').style.opacity = 0; }
  const z = G.who === 'pip', hp = z ? G.pipHp / 60 * 100 : p.hp; $('hpb').style.width = hp + '%'; $('hpl').textContent = z ? 'PIP' : 'SANTA'; $('stb').style.width = p.stam * 100 + '%'; $('st').style.opacity = p.stam < .99 ? 1 : 0;
  $('hud').style.display = G.hud.off ? 'none' : ''; $('other').style.display = G.hud.other ? '' : 'none'; if (G.hud.other) { $('ohl').textContent = z ? 'SANTA' : 'PIP'; $('ohb').style.width = (z ? p.hp : Math.max(0, G.pipHp) / 60 * 100) + '%'; }
  $('pcs').textContent = G.pieces.size || G.name !== 'sleigh' ? `LETTER ◈ ${G.pieces.size}/5` : ''; const near = L.bellNear && L.bellNear(), bl = !G.inv.bell || z ? '' : G.bellCd > 0 ? `BELL ${Math.ceil(G.bellCd)}` : near ? '<kbd>Q</kbd>STUN RUDOLPH' : L.bellNear ? '<kbd>Q</kbd>BELL <small>stuns Rudolph when he is close</small>' : '<kbd>Q</kbd>BELL'; if (bl !== bellS) { $('bell').innerHTML = bellS = bl; $('bell').classList.toggle('hot', !!near && G.bellCd <= 0); } $('bell').style.opacity = G.bellCd > 0 ? .45 : 1;
  $('tape').textContent = (G.inv.light && !p.light && G.who === 'santa' && !p.hidden ? (L.lamp && L.lamp.dead ? '[F] [F] [F] HIT THE FLASHLIGHT   ' : '[F] FLASHLIGHT   ') : '') + (G.listen ? 'TAPE PLAYING' : G.tape ? '[R] ' + (G.vtok ? 'STOP TAPE' : 'REPLAY TAPE') : '');
  const tb = L.canTab && L.canTab() ? `<kbd>TAB</kbd>SWITCH TO ${z ? 'SANTA' : 'PIP'}` : ''; if (tb !== tabS) $('tab').innerHTML = tabS = tb;
  if (G.bellCd > 0) G.bellCd -= dt;
  if (G.timer) { const t = G.timer; if (!t.stop) t.t -= dt; const el = $('timer'); el.style.display = ''; el.textContent = fmt(Math.max(0, t.t)); el.classList.toggle('red', t.t < 20); const s = Math.floor(t.t); if (s !== lastTick) { lastTick = s; A.sfx('tick', { v: t.t < 20 ? .9 : t.loud ? .55 : .25, wet: .1 }); } if (t.t <= 0) { const f = t.end; G.timer = null; f(); } } else $('timer').style.display = 'none';
  if (p.hp < 35 && G.state === 'play') { heartT -= dt; if (heartT <= 0) { heartT = .55 + p.hp / 60; A.sfx('heart', { v: .7, wet: 0 }); } }
  if (G.inv.coat && p.hp < 50 && G.state === 'play') p.hp = Math.min(50, p.hp + dt * .8);
  R.u.hurt.value = Math.max(p.hp < 35 ? .3 : 0, R.u.hurt.value - dt * .55);
}

/* ---------- code lock ---------- */
export function openCode(icons, answer, done, bad) { G.code = { v: [], answer }; const e = $('code'); e.style.display = 'flex'; e.innerHTML = `<div class=cbox><div class=row></div><div class=dig></div><small>[0–9] type · [Backspace] delete · [Enter] confirm · [E] close</small></div>`; icons.forEach(c => e.querySelector('.row').append(c)); const dr = () => { e.querySelector('.dig').innerHTML = [0, 1, 2].map(i => `<span>${G.code.v[i] ?? '_'}</span>`).join(''); }; dr();
  G.onkey = c => { if (!G.code) return; const m = c.match(/^(Digit|Numpad)(\d)$/); if (m) { if (G.code.v.length < 3) { G.code.v.push(+m[2]); A.sfx('click'); dr(); } } else if (c === 'Enter' || c === 'NumpadEnter') { if (G.code.v.length === 3) { const ok = G.code.v.every((x, i) => x === answer[i]); if (ok) { A.sfx('ok'); close(); done(); } else { A.sfx('buzz'); if (bad && bad()) { close(); return; } G.code.v = []; e.querySelector('.cbox').classList.add('bad'); setTimeout(() => { e.querySelector('.cbox')?.classList.remove('bad'); if (G.code) dr(); }, 350); } } } else if (c === 'Backspace') { G.code.v.pop(); dr(); } else if (c === 'KeyE' || c === 'Escape') setTimeout(close, 0); };
  const close = () => { e.style.display = 'none'; G.code = null; G.onkey = null; G.pressed = {}; };
}

/* ---------- main loop ---------- */
let last = performance.now(), fpsN = 0, fpsT = 0; G.fps = 0;
export function step(dt) {
  $('lk').style.display = G.state === 'play' && !G.locked ? '' : 'none'; $('lk').textContent = 'Click the screen to enable the mouse';
  const L = G.lvl; if (!L) return;
  if (G.state === 'play') { G.time += dt; movePlayer(dt); L.tick(dt); if (G.lvl !== L) return; L.update(dt); if (G.lvl !== L || G.state !== 'play') return; interact(dt); if (G.lvl !== L) return; hud(dt); }
  else if (G.state === 'menu' || G.state === 'cine') { L.tick(dt); L.update(dt); if (G.state === 'cine') { hud(dt); $('hud').style.display = 'none'; } }
  else if (G.state === 'dead') { R.u.fade.value = Math.min(.85, R.u.fade.value + dt * .6); R.u.hurt.value = 1; cam.position.y = Math.max(.35, cam.position.y - dt * 1.2); cam.rotation.z = Math.min(1.2, cam.rotation.z + dt); }
}
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.1, (now - last) / 1000); last = now; fpsN++; fpsT += dt; if (fpsT > .5) { G.fps = Math.round(fpsN / fpsT); fpsN = fpsT = 0; if (G.showFps) $('fps').textContent = G.fps + ' FPS'; }
  if (G.state === 'dead' && performance.now() - G.deadAt > 700) { if (G.pressed.KeyE || G.pressed.Mouse) { G.pressed = {}; A.stopVoice(); retry(); } else if (G.pressed.KeyM) { G.pressed = {}; G.toMenu(); } }
  if (G.state === 'pause') { if (G.pressed.KeyE) { G.pressed = {}; pause(false); } else if (G.pressed.KeyM) { G.pressed = {}; A.suspend(false); $('pause').style.display = 'none'; G.toMenu(); } }
  while (dt > 0) { const d = Math.min(dt, 1 / 40); step(d); dt -= d; G.pressed = {}; }
  if (G.lvl && G.state !== 'pause') { R.lights(G.lvl.lights, G.lvl.t); R.render(now / 1000); }
}
$('pause').addEventListener('click', () => pause(false));
export const start = () => requestAnimationFrame(frame);
export { $ };
