import { G, A, $, go, start, retry, scare, replayTape, store, die, fmt, controls, lock, pause, step, ui } from './game2.js';
import { levels } from './levels1.js';
import { ENDS } from './levels2.js';
Object.assign(G.levels, levels);
const show = (id, v) => { $(id).style.display = v ? 'flex' : 'none'; };
const E_ORDER = ['cold', 'new', 'gift', 'ash', 'empty', 'warm'];
const resetHud = () => ['hpw', 'other', 'bell', 'pcs', 'dot'].forEach(k => { $(k).style.visibility = ''; });
let sel = 0, inTest = false;
/* ---------- test mode: pick a level and what happened before it (F2 in the menu, or ./play.sh test) ---------- */
const THINGS = { light: true, coat: true, bell: true, sack: true }, END_N = { cold: 'left Pip behind', new: 'Santa in the chair, Pip flies', gift: 'gave the letter, Pip alive', ash: 'burned half of the gifts', empty: 'Santa in the chair, Pip dead', warm: 'gave the letter, Pip dead' };
const TL = [
  ['bath', '1 THE BATHROOM', [['the beginning', {}], ['the tape already heard', { woke: 1, bathHeard: 1 }]]],
  ['pit', '2 THE NUTCRACKER', [['the corridor', {}], ['device on the head, before the tape', { trapped: 1 }], ['device on the head, after the tape', { trapped: 1, pitHeard: 1 }], ['device off, door open', { trapped: 1, pitHeard: 1, pitFree: 1 }]]],
  ['maze', '3 THE MAZE', [['the beginning', {}], ['after the tape', { mazeHeard: 1 }], ['all three things found', { mazeHeard: 1 }]]],
  ['coop', '4 PIP', [['the beginning', {}], ["Santa's code", { coop: 1 }], ['the levers', { coop: 2 }], ['the blood machine', { coop: 3 }]]],
  ['chase', '5 THE ESCAPE', [['the beginning', {}]]], ['final', '6 THE CHOICE', [['the beginning', {}], ['straight to the choice', { talked: 1 }]]],
  ['sleigh', '7 THE SLEIGH / ENDING', E_ORDER.map(e => [END_N[e], { end: e }])]];
const tst = { lv: 0, st: 0, pip: 0, leg: 0, pcs: 0, hp: 0, ...store.get('test', {}) };
function testRows() {
  const [name, , starts] = TL[tst.lv], hps = [100, 60, 30], row = (k, label, vals) => { const go = d => { tst[k] = (tst[k] + d + vals.length) % vals.length; if (k === 'lv') tst.st = 0; store.set('test', tst); menu(); }; return [`${label}: ◂ ${vals[tst[k]]} ▸`, () => go(1), go]; };
  return [row('lv', 'LEVEL', TL.map(l => l[1])), row('st', name === 'sleigh' ? 'ENDING' : 'START FROM', starts.map(s => s[0])), ...(name === 'chase' || name === 'final' ? [row('pip', 'PIP', ['alive', 'dead'])] : []), ...(name !== 'bath' && name !== 'sleigh' ? [row('leg', 'LEG', ['whole (used the key)', 'sawn off'])] : []),
    ...(name !== 'sleigh' ? [row('pcs', 'LETTER PIECES', [0, 1, 2, 3, 4, 5].map(n => n + '/5')), row('hp', 'HEALTH', hps)] : []), ['PLAY', () => {
      const f = { ...starts[tst.st][1] }, id = f.end; delete f.end; const early = name === 'bath' || name === 'pit', inv = early ? {} : name === 'maze' && tst.st < 2 ? { light: true } : { ...THINGS };
      Object.assign(G, { test: true, inv, flags: f, pieces: new Set([0, 1, 2, 3, 4].slice(0, name === 'sleigh' ? (id === 'gift' || id === 'warm' ? 5 : 0) : tst.pcs)), stats: { deaths: 0, blood: 0, scares: 0 }, pip: (name === 'sleigh' ? ['ash', 'empty', 'warm'].includes(id) : (name === 'chase' || name === 'final') && tst.pip) ? 'dead' : 'alive', pipHp: 60, time: 0, delivered: 0, gave: 0, ending: id }); G.p.hp = name === 'sleigh' ? 100 : hps[tst.hp]; G.p.limp = name !== 'bath' && name !== 'sleigh' && !!tst.leg; play(id === 'empty' ? 'final' : name); if (id === 'empty') G.toEnd();
    }], ['BACK', () => { inTest = false; sel = 0; menu(); }]];
}
function menu() {
  const m = $('menu'), sv = store.get('save', null), done = store.get('ends', []); const it = inTest ? testRows() : [
    ['NEW GAME', newGame], ...(sv ? [['CONTINUE' + ': ' + { pit: 'THE NUTCRACKER', maze: 'THE MAZE', coop: 'PIP', chase: 'THE ESCAPE', final: 'THE CHOICE' }[sv.level], () => { G.inv = { ...sv.inv }; G.pieces = new Set(sv.pieces); G.stats = sv.stats; G.time = sv.time; G.flags = sv.flags || {}; G.pip = sv.pip; G.p.hp = sv.hp; G.p.limp = sv.limp; play(sv.level); }]] : []),
    ['GRAPHICS: ' + { 240: 'PS1 (240p)', 360: 'RETRO (360p)', 540: 'HD (540p)', 1080: 'MAX (1080p)' }[G.R.quality], () => { const q = [240, 360, 540, 1080]; G.R.quality = q[(q.indexOf(G.R.quality) + 1) % 4]; G.R.resize(); store.set('q', G.R.quality); menu(); }],
    ['VOLUME: ' + Math.round(A.vol.v * 100) + '%', () => { A.setVol(A.vol.v >= .99 ? 0 : Math.round(A.vol.v * 5 + 1) / 5); store.set('vol', A.vol.v); menu(); }], ['FULLSCREEN', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }], ...(/test|dev/.test(location.hash) ? [['TEST A LEVEL', openTest]] : [])];
  m.innerHTML = `<h1>${'JIGSANTA'}</h1><h3>${'THE LAST GIFT'}</h3>`; it.forEach(([l, f], i) => { const b = document.createElement('button'); b.textContent = l; b.className = i === sel ? 'sel' : ''; b.onmouseenter = () => { sel = i; mark(); }; b.onclick = () => { A.initAudio(); A.music('menu'); A.sfx('click'); sel = i; f(); }; m.append(b); }); const f = document.createElement('div'); f.className = 'f'; f.innerHTML = inTest ? 'TEST MODE · click or ←/→ changes a value · your real save and endings are not touched' : `${controls()}<br>${'Endings'}: ${done.length}/6 · ${'Best with headphones, in the dark.'}<br>${'Warning: jumpscares, blood, flashing lights.'}`; m.append(f); m._it = it; if (sel >= it.length) sel = 0;
}
function openTest() { inTest = true; sel = 0; menu(); }
const mark = () => [...$('menu').querySelectorAll('button')].forEach((b, i) => { b.className = i === sel ? 'sel' : ''; });
G.toMenu = () => { inTest = !!G.test; G.test = false; if (inTest) sel = 0; $('chap').classList.remove('go'); ['dead', 'pause', 'endt', 'cine'].forEach(k => show(k, false)); resetHud(); $('hud').style.display = 'none'; G.state = 'menu'; if (document.exitPointerLock) document.exitPointerLock(); go('menu', true); G.state = 'menu'; A.music('menu'); show('menu', true); menu(); };
function play(name) { show('menu', false); show('cine', false); resetHud(); $('hud').style.display = ''; G.state = 'play'; lock(); go(name); }
function newGame() {
  Object.assign(G, { inv: {}, pieces: new Set(), stats: { deaths: 0, blood: 0, scares: 0 }, flags: {}, pip: 'alive', pipHp: 60, time: 0, delivered: 0, gave: 0 }); G.p.hp = 100; G.p.limp = false; show('menu', false); lock(); G.state = 'cine'; A.music('drone'); A.sfx('low'); const L = ['December 31st. Eleven p.m.', 'A million children are already asleep. A million gifts are in the sack.', 'The sleigh landed on the roof of the last house. The number on the door was 13.', 'None of us remembered that address.', 'But in my pocket was an old letter from there. I had never read it.', 'Then someone turned off the light.']; $('cine').innerHTML = L.map(l => `<div class=l>${l}</div>`).join('') + '<div class=h></div>'; show('cine', true); const c = G.cine = { done: false, at: 0 }, ls = [...$('cine').querySelectorAll('.l')], h = $('cine').querySelector('.h');
  // the text stays on screen until the player clicks; a click while it is still appearing only shows the rest
  c.all = () => { if (c.done) return; c.done = true; c.at = performance.now(); ls.forEach(e => { e.style.opacity = 1; }); h.textContent = 'CLICK OR PRESS ANY KEY TO CONTINUE'; h.classList.add('on'); };
  c.next = () => { if (!c.done) c.all(); else if (performance.now() - c.at > 450) { G.cine = null; play('bath'); } };
  ls.forEach((e, i) => setTimeout(() => { if (G.cine !== c || c.done) return; e.style.opacity = 1; if (i === ls.length - 1) { A.sfx('buzz'); setTimeout(() => { if (G.cine === c) c.all(); }, 1200); } }, 500 + i * 2300));
}
G.toEnd = () => {
  const id = G.ending, e = ENDS[id], done = store.get('ends', []); if (!done.includes(id)) done.push(id); if (!G.test) store.set('ends', done); G.state = 'end'; $('hud').style.display = 'none'; ui.sub('', '', .01); $('sub').style.opacity = 0; if (document.exitPointerLock) document.exitPointerLock(); A.music(e.good ? 'warm' : 'sad'); const s = G.stats, fly = id !== 'empty'; let pts = 40 + G.pieces.size * 6 + (e.good ? 10 : 0) + (fly ? G.delivered / G.maxG * 25 : 12) - s.deaths * 6 - Math.max(0, G.time / 60 - 15); const gr = pts > 88 ? 'S' : pts > 74 ? 'A' : pts > 58 ? 'B' : pts > 42 ? 'C' : 'COAL'; const best = store.get('best', null); if (!G.test && (!best || G.time < best)) store.set('best', G.time);
  $('endt').innerHTML = `<h1 class="${e.good ? 'good' : ''}">${(e.n)}</h1><p>${(e.t)}</p><table><tr><td>${'Santa'}</td><td>${['new', 'empty'].includes(id) ? '✝' : 'survived'}</td></tr><tr><td>Pip</td><td>${['new', 'gift'].includes(id) ? 'survived' : '✝'}</td></tr>${fly ? `<tr><td>${'Gifts delivered'}</td><td>${G.delivered}/${G.maxG}</td></tr>` : ''}<tr><td>${'Letter pieces'}</td><td>${G.pieces.size}/5</td></tr><tr><td>${'Time'}</td><td>${fmt(G.time)} ${best ? `(${'best'} ${fmt(Math.min(best, G.time))})` : ''}</td></tr><tr><td>${'Deaths'}</td><td>${s.deaths}</td></tr><tr><td>${'Blood spilled'}</td><td>${Math.round(s.blood)}</td></tr><tr><td>${'Grade'}</td><td><b>${gr}</b></td></tr></table><div class=es>${E_ORDER.map(k => `<span class="${done.includes(k) ? 'on' : ''}">${done.includes(k) ? (ENDS[k].n) : '???'}</span>`).join('')}</div><p style="font-size:15px;color:#948b77">${G.pieces.size < 5 ? 'Hint: put the whole letter together (5 pieces) and there may be another way out.' : ''}<br>${'[E] or click for menu'}</p>`; show('endt', true); $('endt').scrollTop = 0; G.endAt = performance.now();
};
$('endt').addEventListener('click', () => { if (performance.now() - G.endAt > 1500) G.toMenu(); });
addEventListener('keydown', e => {
  if (e.repeat) return; const c = e.code; if (c === 'F3') { e.preventDefault(); G.showFps = !G.showFps; $('fps').textContent = ''; }
  if (G.state === 'menu') { const m = $('menu')._it; if (c === 'ArrowDown' || c === 'KeyS') { sel = (sel + 1) % m.length; mark(); } else if (c === 'ArrowUp' || c === 'KeyW') { sel = (sel + m.length - 1) % m.length; mark(); } else if (m[sel][2] && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(c)) m[sel][2](c === 'ArrowLeft' || c === 'KeyA' ? -1 : 1); else if (c === 'F2') openTest(); else if (c === 'Enter' || c === 'KeyE' || c === 'Space') { e.preventDefault(); $('menu').querySelectorAll('button')[sel].click(); } }
  else if (G.state === 'cine' && G.cine && !/^(F\d+|Alt|Control|Shift|Meta)/.test(c)) { e.preventDefault(); G.cine.next(); }
  else if (G.state === 'end' && c === 'KeyE' && performance.now() - G.endAt > 1500) G.toMenu();
  else if (G.state === 'play') { if (G.listen) return; if (c === 'KeyR') replayTape(); if (c === 'Tab' && G.lvl.swap) G.lvl.swap(); if (c === 'KeyQ' && G.inv.bell && G.who === 'santa' && G.bellCd <= 0 && !G.p.hidden && !G.p.frozen) { G.bellCd = 18; A.sfx('bell', { v: 1.1 }); A.sfx('jingle'); if (G.lvl.bell) G.lvl.bell(); } }
});
addEventListener('mousedown', () => { if (G.state === 'cine' && G.cine) G.cine.next(); });
if (location.hash.startsWith('#dev')) { window.G = G; window.GAME = { go, play, step, A, die, retry, scare, pause }; }
(document.fonts ? Promise.all([document.fonts.load('40px "Rubik Wet Paint"'), document.fonts.load('20px "Courier Prime"')]) : Promise.resolve()).catch(() => {}).then(() => { G.toMenu(); start(); splash(); });
// browsers only allow sound after the first click or key, so this screen comes first
function splash() { const e = $('splash'); e.innerHTML = `<b>${'CLICK TO BEGIN'}</b><small>${'Turn your sound on. Best with headphones.'}</small>`; show('splash', true); G.splash = true; const go = ev => { if (!G.splash || (ev.type === 'keydown' && /^(Escape|F\d+|Alt|Control|Shift|Meta)/.test(ev.code))) return; ev.preventDefault(); ev.stopImmediatePropagation(); G.splash = false; A.initAudio(); A.music('menu'); A.sfx('low'); show('splash', false); ['click', 'keydown'].forEach(k => removeEventListener(k, go, true)); }; ['click', 'keydown'].forEach(k => addEventListener(k, go, true)); }
