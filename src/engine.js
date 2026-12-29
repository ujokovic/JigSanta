// Small renderer and level builder. Three.js is only used for drawing.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = irnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/* ---------- textures ---------- */
const texCache = {};
export function canvasTex(w, h, draw, { smooth = false, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const speck = (g, w, h, n, cols, s = 1) => { for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.fillRect(Math.floor(rnd(w)), Math.floor(rnd(h)), Math.ceil(rnd(s)), Math.ceil(rnd(s))); } };
const stain = (g, w, h, n, col, r = 20) => { for (let i = 0; i < n; i++) { const x = rnd(w), y = rnd(h), R = rnd(r * .4, r); const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox + R < 0 || x + ox - R > w || y + oy + R < 0 || y + oy - R > h) continue; g.save(); g.translate(ox, oy); g.fillRect(x - R, y - R, R * 2, R * 2); g.restore(); } } };
const drips = (g, w, h, n, col) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = Math.floor(rnd(w)), y = rnd(h * .6), l = rnd(h * .1, h * .4); for (let k = 0; k < l; k++) if (Math.random() < .9) g.fillRect(x, y + k, k < l * .5 ? 2 : 1, 1); } };
const TEX = {
  tile: g => { g.fillStyle = '#20241f'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = irnd(120, 150); if (Math.random() < .04) continue; g.fillStyle = `rgb(${v},${v + 8},${v - 8})`; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 2); if (Math.random() < .15) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.moveTo(x * 16 + rnd(16), y * 16 + 1); g.lineTo(x * 16 + rnd(16), y * 16 + 15); g.stroke(); } } stain(g, 128, 128, 14, 'rgba(52,38,14,.55)', 44); drips(g, 128, 128, 14, 'rgba(60,36,12,.45)'); speck(g, 128, 128, 300, ['rgba(0,0,0,.25)', 'rgba(70,60,30,.3)'], 2); },
  tileFloor: g => { g.fillStyle = '#15160f'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = (x + y) % 2 ? irnd(66, 84) : irnd(38, 50); g.fillStyle = `rgb(${v},${v},${v - 8})`; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 15); } stain(g, 128, 128, 16, 'rgba(20,14,4,.7)', 40); speck(g, 128, 128, 400, ['rgba(0,0,0,.3)', 'rgba(100,90,60,.2)'], 2); },
  concrete: g => { g.fillStyle = '#5b5a55'; g.fillRect(0, 0, 128, 128); speck(g, 128, 128, 1600, ['#53524d', '#63625c', '#4b4a45', '#5f5d55'], 3); stain(g, 128, 128, 12, 'rgba(20,18,12,.55)', 46); drips(g, 128, 128, 18, 'rgba(24,20,12,.4)'); g.strokeStyle = 'rgba(15,14,10,.7)'; for (let i = 0; i < 4; i++) { g.beginPath(); let x = rnd(128), y = rnd(128); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += rnd(-14, 14), y += rnd(-14, 14)); g.stroke(); } },
  floor: g => { g.fillStyle = '#3b3934'; g.fillRect(0, 0, 128, 128); speck(g, 128, 128, 1500, ['#35332e', '#423f39', '#2d2b27'], 3); stain(g, 128, 128, 10, 'rgba(10,8,5,.7)', 50); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 0, 2, 128); },
  brick: g => { g.fillStyle = '#1d1713'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { const v = rnd(.7, 1.1); g.fillStyle = `rgb(${92 * v | 0},${48 * v | 0},${38 * v | 0})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 8 + 1, 30, 6); } stain(g, 128, 128, 14, 'rgba(12,8,6,.7)', 44); drips(g, 128, 128, 10, 'rgba(0,0,0,.4)'); speck(g, 128, 128, 300, ['rgba(0,0,0,.3)', 'rgba(200,190,170,.08)'], 2); },
  metal: g => { g.fillStyle = '#4d5052'; g.fillRect(0, 0, 128, 128); speck(g, 128, 128, 900, ['#45484a', '#55585a', '#3e4042'], 3); stain(g, 128, 128, 18, 'rgba(98,48,16,.6)', 30); drips(g, 128, 128, 16, 'rgba(90,42,14,.5)'); g.fillStyle = '#2b2d2e'; g.fillRect(0, 0, 128, 3); g.fillRect(0, 0, 3, 128); g.fillStyle = '#74787a'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (!i || !k) g.fillRect(8 + i * 32, 8 + k * 32, 3, 3); },
  rust: g => { g.fillStyle = '#5a3018'; g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 700, ['#6b3a1c', '#4a2612', '#7a4a26', '#3a1e10'], 3); },
  wood: g => { for (let i = 0; i < 4; i++) { const v = rnd(.8, 1.1); g.fillStyle = `rgb(${84 * v | 0},${56 * v | 0},${32 * v | 0})`; g.fillRect(0, i * 32, 128, 31); g.fillStyle = 'rgba(20,10,4,.35)'; for (let k = 0; k < 14; k++) g.fillRect(rnd(128), i * 32 + rnd(30), rnd(10, 60), 1); g.fillStyle = '#160d06'; g.fillRect(0, i * 32 + 31, 128, 1); g.fillStyle = '#222'; g.fillRect(6, i * 32 + 14, 3, 3); g.fillRect(118, i * 32 + 14, 3, 3); } stain(g, 128, 128, 8, 'rgba(10,6,2,.6)', 40); },
  ice: g => { g.fillStyle = '#8fb6c8'; g.fillRect(0, 0, 128, 128); stain(g, 128, 128, 16, 'rgba(230,248,255,.6)', 40); g.strokeStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 12; i++) { g.beginPath(); let x = rnd(128), y = rnd(128); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x += rnd(-20, 20), y += rnd(-20, 20)); g.stroke(); } speck(g, 128, 128, 200, ['#fff', '#6d98ac'], 2); },
  snow: g => { g.fillStyle = '#c9d6e6'; g.fillRect(0, 0, 128, 128); stain(g, 128, 128, 20, 'rgba(255,255,255,.5)', 40); stain(g, 128, 128, 10, 'rgba(130,150,190,.35)', 40); speck(g, 128, 128, 200, ['#fff', '#b4c4da'], 2); },
  cloth: g => { g.fillStyle = '#888'; g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 900, ['#7a7a7a', '#969696', '#828282'], 2); stain(g, 64, 64, 8, 'rgba(0,0,0,.4)', 20); },
  fur: g => { g.fillStyle = '#999'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 700; i++) { const v = irnd(90, 200); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd(64), rnd(64), 1, rnd(2, 6)); } },
  candy: g => { g.fillStyle = '#ddd'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#a11'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 32, 64); g.lineTo(i * 32 + 16, 64); g.lineTo(i * 32 + 80, 0); g.lineTo(i * 32 + 64, 0); g.fill(); } stain(g, 64, 64, 6, 'rgba(30,10,5,.4)', 20); },
};
export function tex(n) { if (!texCache[n]) { const s = ['rust', 'cloth', 'fur', 'candy'].includes(n) ? 64 : 128; texCache[n] = canvasTex(s, s, TEX[n]); } return texCache[n]; }

/* PS1 vertex jitter - models only */
export function jitter(m, amt = 260) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    if(gl_Position.w>0.15){ vec2 g=vec2(${(amt * 1.6).toFixed(1)},${amt.toFixed(1)}); gl_Position.xy=floor(gl_Position.xy/gl_Position.w*g+.5)/g*gl_Position.w; }`); };
  m.customProgramCacheKey = () => 'jit' + amt; return m;
}
const matCache = {};
export function mat(name, color = 0xffffff, opt = {}) {
  const k = name + color + JSON.stringify(opt);
  if (matCache[k]) return matCache[k];
  const m = new THREE.MeshLambertMaterial({ color, map: name ? tex(name) : null, ...opt });
  if (opt.flat !== false) m.flatShading = !name;
  delete m.flat; m.userData.keep = true; return matCache[k] = m;
}
export const mmat = (color, name = 'cloth', opt = {}) => { const k = 'm' + name + color + JSON.stringify(opt); return matCache[k] || (matCache[k] = Object.assign(jitter(new THREE.MeshLambertMaterial({ color, map: name ? tex(name) : null, flatShading: true, ...opt })), { userData: { keep: true } })); };
export const glow = (color, i = 1) => { const k = 'g' + color + '_' + i; return matCache[k] || (matCache[k] = Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i), fog: i < 3 }), { userData: { keep: true } })); };

/* ---------- renderer + post ---------- */
export class Renderer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0);
    this.scene.fog = new THREE.FogExp2(0x000000, .09);
    this.cam = new THREE.PerspectiveCamera(72, 1, .04, 90); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    this.u = { t: { value: this.rt.texture }, res: { value: new THREE.Vector2() }, time: { value: 0 }, hurt: { value: 0 }, cold: { value: 0 }, fade: { value: 0 }, glitch: { value: 0 }, sat: { value: .85 }, gain: { value: 1.25 }, vig: { value: 1 } };
    this.post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec2 res;uniform float time,hurt,cold,fade,glitch,sat,gain,vig;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      float bayer(vec2 p){ivec2 i=ivec2(mod(p,4.));int k=i.x+i.y*4;float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return m[k]/16.;}
      void main(){vec2 uv=v;vec2 px=floor(uv*res);
        if(glitch>0.){float b=h(vec2(floor(uv.y*24.),floor(time*18.)));uv.x+=(b-.5)*.14*glitch*step(.6,b);}
        vec2 c=uv-.5;float ab=.0012+hurt*.010+glitch*.012;vec2 o=c*ab*2.;
        vec3 col=vec3(texture2D(t,uv+o).r,texture2D(t,uv).g,texture2D(t,uv-o).b)*gain;
        col=col/(col+.85)*1.55; col=pow(max(col,0.),vec3(1./2.2));
        float l=dot(col,vec3(.3,.59,.11));col=mix(vec3(l),col,sat);
        float d=dot(c,c);col*=1.-vig*smoothstep(.12,.62,d)*.85;
        col=mix(col,vec3(.45,.02,.02)*(.4+l),hurt*smoothstep(.02,.45,d));
        col=mix(col,vec3(.62,.8,.95)*(.5+.6*h(floor(px/2.))),cold*smoothstep(.10,.48,d+.05*h(floor(px/3.))));
        col+=(h(px+fract(time)*61.)-.5)*(.055+glitch*.25);
        col=floor(col*30.+bayer(px))/30.;
        gl_FragColor=vec4(col*(1.-fade),1.);}` }));
    this.post.frustumCulled = false; this.pscene = new THREE.Scene(); this.pscene.add(this.post); this.pcam = new THREE.Camera();
    // Constant number of lights => shaders never recompile mid-game
    this.hemi = new THREE.HemisphereLight(0x8899aa, 0x332211, .1); this.scene.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0x99aaff, 0); this.dir.position.set(-20, 40, 15); this.scene.add(this.dir);
    this.spot = new THREE.SpotLight(0xffe2b0, 0, 24, .6, .85, 1.3); this.spot.castShadow = true; this.spot.shadow.mapSize.set(512, 512); this.spot.shadow.camera.near = .3; this.spot.shadow.bias = -.004;
    this.cam.add(this.spot); this.cam.add(this.spot.target); this.spot.position.set(.22, -.16, 0); this.spot.target.position.set(0, -.05, -5);
    this.pool = []; for (let i = 0; i < 6; i++) { const p = new THREE.PointLight(0xffffff, 0, 10, 1.6); this.pool.push(p); this.scene.add(p); }
    this.quality = 360; addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() {
    const w = innerWidth || 16, h = innerHeight || 9, H = Math.min(this.quality, h), W = Math.round(H * w / h);
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.rt.setSize(W, H); this.u.res.value.set(W, H);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  lights(list, t, focus) {
    const p = focus || this.cam.position;
    for (const l of list) l._d = l.on === false ? 1e9 : (l.pos.x - p.x) ** 2 + (l.pos.z - p.z) ** 2 - (l.prio || 0);
    const s = list.length > 6 ? list.slice().sort((a, b) => a._d - b._d) : list;
    for (let i = 0; i < 6; i++) {
      const L = this.pool[i], l = s[i];
      if (!l || l.on === false) { L.intensity = 0; continue; }
      let k = l.i; if (l.flick) { const n = Math.sin(t * 13 + l.pos.x * 7) * Math.sin(t * 31.7 + l.pos.z) + Math.sin(t * 3.1 + l.pos.x); k *= n > 1.45 - l.flick ? .12 : 1; } if (l.candle) k *= .85 + .15 * Math.sin(t * 9 + l.pos.x * 5) * Math.sin(t * 5.3);
      if (l._d > 700) k = 0;
      L.position.copy(l.pos); L.color.set(l.color); L.intensity = k; L.distance = l.dist || 9;
    }
  }
  render(t) { this.u.time.value = t % 100; this.r.setRenderTarget(this.rt); this.r.render(this.scene, this.cam); this.r.setRenderTarget(null); this.r.render(this.pscene, this.pcam); }
}

/* ---------- level ---------- */
export class Level {
  constructor(R) { this.R = R; this.g = new THREE.Group(); R.scene.add(this.g); this.solids = []; this.lights = []; this.items = []; this.upd = []; this.b = new Map(); this.timers = []; this.dead = false; this.t = 0;
    // particles (blood, sparks, glass) - one instanced mesh
    const N = 170, m = this.fxm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), N), z = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color(1, 1, 1); for (let i = 0; i < N; i++) { m.setMatrixAt(i, z); m.setColorAt(i, c); } m.frustumCulled = false; this.g.add(m); this.fxp = []; this.fxi = 0; const o = new THREE.Object3D();
    this.upd.push(dt => { if (!this.fxp.some(Boolean)) return; this.fxp.forEach((q, i) => { if (!q) return; q.l -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const fy = this.ground ? this.ground(q.x, q.z) : 0; if (q.y < fy + .02) { q.y = fy + .02; q.vy *= -.25; q.vx *= .5; q.vz *= .5; } o.position.set(q.x, q.y, q.z); o.rotation.set(q.l * 9, q.l * 7, 0); o.scale.setScalar(q.l > 0 ? q.s * Math.min(1, q.l * 3) : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q.l <= 0) this.fxp[i] = null; }); m.instanceMatrix.needsUpdate = true; });
  }
  burst(x, y, z, col, n = 14, sp = 2.2, { size = .04, life = 1.1, g = 9, up = 1 } = {}) { const c = new THREE.Color(col); for (let k = 0; k < n; k++) { const i = this.fxi++ % 170, a = rnd(6.28), v = rnd(.3, 1) * sp; this.fxp[i] = { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rnd(.3, 1.2) * sp * up, l: rnd(.5, 1) * life, s: rnd(.5, 1.4) * size, g }; this.fxm.setColorAt(i, c.clone().multiplyScalar(rnd(.6, 1.2))); } this.fxm.instanceColor.needsUpdate = true; }
  // Box with UVs in world units; everything sharing a material is merged into one mesh
  box(x0, y0, z0, x1, y1, z1, m, { solid = true, s = .5, skip = '' } = {}) {
    let B = this.b.get(m); if (!B) this.b.set(m, B = { p: [], n: [], u: [], i: [] });
    const q = (a, b, c, d, n, uv) => { const o = B.p.length / 3; for (const v of [a, b, c, d]) { B.p.push(...v); B.n.push(...n); B.u.push(...uv(v)); } B.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    if (!skip.includes('x')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], v => [v[2] * s, v[1] * s]);
    if (!skip.includes('X')) q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], v => [-v[2] * s, v[1] * s]);
    if (!skip.includes('z')) q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], v => [-v[0] * s, v[1] * s]);
    if (!skip.includes('Z')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], v => [v[0] * s, v[1] * s]);
    if (!skip.includes('y')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], v => [v[0] * s, v[2] * s]);
    if (!skip.includes('Y')) q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], v => [v[0] * s, -v[2] * s]);
    if (solid) return this.solid(x0, z0, x1, z1);
  }
  solid(x0, z0, x1, z1, tall = true) { const s = { x0, z0, x1, z1, on: true, tall }; this.solids.push(s); return s; }
  finish() { for (const [m, B] of this.b) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setIndex(B.i); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = true; this.g.add(o); } this.b.clear(); }
  add(o, x, y, z, ry) { if (x !== undefined) o.position.set(x, y, z); if (ry !== undefined) o.rotation.y = ry; this.g.add(o); return o; }
  light(x, y, z, color, i, dist = 9, o = {}) { const l = { pos: V(x, y, z), color, i, dist, ...o }; this.lights.push(l); return l; }
  // interaction: {pos,label,r,hold,use}
  item(x, y, z, label, use, o = {}) { const it = { pos: V(x, y, z), label, use, r: 2.1, on: true, ...o }; this.items.push(it); return it; }
  wait(s) { return new Promise(r => this.timers.push({ t: this.t + s, r })); }
  until(f) { return new Promise(r => this.timers.push({ f, r })); }
  tween(s, f) { const t0 = this.t; return new Promise(r => { const u = () => { const k = clamp((this.t - t0) / s, 0, 1); f(k); if (k >= 1) { this.upd.splice(this.upd.indexOf(u), 1); r(); } }; this.upd.push(u); }); }
  tick(dt) { if (this.dead) return; this.t += dt; for (const u of this.upd.slice()) u(dt); for (const x of this.timers.slice()) if (x.f ? x.f() : this.t >= x.t) { this.timers.splice(this.timers.indexOf(x), 1); x.r(); } }
  blocked(ax, az, bx, bz, tallOnly = true) { for (const s of this.solids) { if (!s.on || (tallOnly && !s.tall)) continue; let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; let hit = true; for (const [p, d, a, b] of [[ax, dx, s.x0, s.x1], [az, dz, s.z0, s.z1]]) { if (Math.abs(d) < 1e-6) { if (p < a || p > b) { hit = false; break; } } else { let u = (a - p) / d, w = (b - p) / d; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) { hit = false; break; } } } if (hit) return true; } return false; }
  collide(p, r) { for (let k = 0; k < 2; k++) for (const s of this.solids) { if (!s.on) continue; const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else { const e = [p.x - s.x0, s.x1 - p.x, p.z - s.z0, s.z1 - p.z], m = Math.min(...e), i = e.indexOf(m); if (i === 0) p.x = s.x0 - r; else if (i === 1) p.x = s.x1 + r; else if (i === 2) p.z = s.z0 - r; else p.z = s.z1 + r; } } }
  dispose() { this.dead = true; this.timers = []; this.upd = []; this.R.scene.remove(this.g); this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) if (!m.userData.keep) { if (m.map && !Object.values(texCache).includes(m.map)) m.map.dispose(); m.dispose(); } }); }
}

/* small model builder */
export const M = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; o.receiveShadow = true; return o; };
export const Box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
export const Cyl = (a, b, h, n = 8, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const Sph = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
export const Cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
export const Tor = (r, t, a = 6, b = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const Grp = (...c) => { const g = new THREE.Group(); c.forEach(x => g.add(x)); return g; };
export const decal = (draw, w, h, x, y, z, { rx = 0, ry = 0, rz = 0, s = 64, basic = false, color = 0xffffff, smooth = false } = {}) => { const t = canvasTex(s, Math.max(1, Math.round(s * h / w)), draw, { repeat: false, smooth }); const m = basic ? new THREE.MeshBasicMaterial({ map: t, transparent: true, color, depthWrite: false }) : new THREE.MeshLambertMaterial({ map: t, transparent: true, color, depthWrite: false }); m.polygonOffset = true; m.polygonOffsetFactor = -2; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.receiveShadow = true; return o; };
// text shrinks itself so it always fits
export const textDecal = (txt, w, h, x, y, z, o = {}) => decal((g, W, H) => { const L = txt.split('\n'), f = o.font || '"Rubik Wet Paint"'; let fs = H / L.length * .82; g.font = `${fs}px ${f}`; const m = Math.max(...L.map(l => g.measureText(l).width)); if (m > W * .92) fs *= W * .92 / m; g.font = `${fs}px ${f}`; g.fillStyle = o.col || '#8a0f0f'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (L.length - 1) / 2) * fs * 1.12)); }, w, h, x, y, z, { s: 512, smooth: true, ...o });
export const bloodDecal = (w, x, y, z, o = {}) => decal((g, W, H) => { for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${irnd(50, 90)},4,4,${rnd(.5, .95)})`; const a = rnd(6.28), r = rnd(W * .32), s = rnd(1, W * .15); g.beginPath(); g.arc(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, s, 0, 7); g.fill(); } }, w, w, x, y, z, { rx: -Math.PI / 2, rz: rnd(6), s: 64, ...o });
