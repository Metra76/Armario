// Armario · muñeco 3D low-poly (three.js). Todo local, sin servidores.
import * as THREE from './three.module.min.js';

let ITEM = false;
let R = null, SCENE = null, CAM = null, ROOT = null, OK = false;
const TEX = new Map();

export function init() {
  if (OK) return true;
  try {
    const c = document.createElement('canvas');
    R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1);
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 1.05;
    SCENE = new THREE.Scene();
    lights(SCENE);
    CAM = new THREE.PerspectiveCamera(22, 0.5, 0.1, 100);
    OK = true;
  } catch (e) { OK = false; }
  return OK;
}

function lights(sc) {
  sc.add(new THREE.HemisphereLight(0xffffff, 0xb8a48c, 1.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(-2.5, 4, 4); sc.add(key);
  const fill = new THREE.DirectionalLight(0xfff1e0, 0.7); fill.position.set(3, 2, 2); sc.add(fill);
  const rim = new THREE.DirectionalLight(0xffffff, 1.1); rim.position.set(1, 3, -4); sc.add(rim);
}

/* ---------- utilidades de geometría ---------- */
function hash(x, y, z, s) {
  let h = Math.imul(Math.round(x * 997) ^ 0x9e3779b1, 2654435761) ^ Math.imul(Math.round(y * 991) + 7, 2246822519) ^ Math.imul(Math.round(z * 983) + 13, 3266489917) ^ s;
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) / 4294967295);
}
function jitter(g, amp, seed = 1) {
  if (!amp) return g;
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const kx = Math.round(x * 400) / 400, ky = Math.round(y * 400) / 400, kz = Math.round(z * 400) / 400;
    p.setXYZ(i, x + (hash(kx, ky, kz, seed) - .5) * amp, y + (hash(kx, ky, kz, seed + 7) - .5) * amp, z + (hash(kx, ky, kz, seed + 13) - .5) * amp);
  }
  p.needsUpdate = true; g.computeVertexNormals();
  return g;
}
function rbox(w, h, d, r = 0.05, seg = 3) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, v = new THREE.Vector3(), hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ix = Math.max(-hw, Math.min(hw, v.x)), iy = Math.max(-hh, Math.min(hh, v.y)), iz = Math.max(-hd, Math.min(hd, v.z));
    const dx = v.x - ix, dy = v.y - iy, dz = v.z - iz, l = Math.hypot(dx, dy, dz);
    if (l > 1e-6) p.setXYZ(i, ix + dx / l * r, iy + dy / l * r, iz + dz / l * r);
  }
  g.computeVertexNormals(); return g;
}
function tube(rt, rb, h, rs = 8, hs = 3) { const g = new THREE.CylinderGeometry(rt, rb, h, rs, hs); return g; }

/* ---------- materiales ---------- */
function canvasTex(key, draw, rep = 1) {
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); draw(x, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  TEX.set(key, t); return t;
}
function patTex(pat, a, b, cat) {
  if (a === 'multi') return canvasTex('multi', (x, n) => { const g = x.createLinearGradient(0, 0, n, n); ['#ee7d2b', '#f2c94c', '#2f6fd6', '#6a4c93'].forEach((c, i) => g.addColorStop(i / 3, c)); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const sec = b || (lumH(a) < .35 ? '#f2f2ee' : '#1b1b1b');
  if (pat === 'rayas') return canvasTex('r' + a + sec, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); x.fillStyle = sec; for (let y = 0; y < n; y += 32) x.fillRect(0, y, n, 11); }, 2);
  if (pat === 'cuadros') return canvasTex('c' + a + sec, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); x.globalAlpha = .55; x.fillStyle = sec; for (let k = 0; k < n; k += 42) { x.fillRect(k, 0, 14, n); x.fillRect(0, k, n, 14); } x.globalAlpha = 1; x.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 21; k < n; k += 42) { x.fillRect(k, 0, 3, n); x.fillRect(0, k, n, 3); } }, 2);
  if (pat === 'estampado') return canvasTex('e' + a + sec, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); x.fillStyle = sec; for (let k = 0; k < 14; k++) { x.beginPath(); x.arc(hash(k, 1, 2, 3) * n, hash(k, 4, 5, 6) * n, 5 + hash(k, 7, 8, 9) * 9, 0, 7); x.fill(); } }, 2);
  if (cat === 'vaqueros') return canvasTex('d' + a, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 2; for (let k = -n; k < n * 2; k += 6) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + n, n); x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.08)'; for (let k = -n; k < n * 2; k += 9) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + n, n); x.stroke(); } }, 3);
  return null;
}
const MATS = new Map();
function mat(hex, o = {}) {
  const key = hex + JSON.stringify(o);
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshStandardMaterial({ color: o.map ? 0xffffff : new THREE.Color(hex), roughness: o.r ?? .82, metalness: o.m ?? 0, flatShading: o.flat ?? true, map: o.map || null });
  MATS.set(key, m); return m;
}
function lumH(h) { if (!h || h[0] !== '#') return .5; const n = parseInt(h.slice(1), 16); return ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; }
function shadeH(h, k) { const c = new THREE.Color(h); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k))); return '#' + c.getHexString(); }
function cloth(it, extra = {}) {
  const map = patTex(it.pat, it.hex, it.hex2, it.cat);
  return mat(it.hex === 'multi' ? '#ffffff' : it.hex, { map, ...extra });
}
function detCol(it) { return it.hex2 || (it.hex === 'multi' ? '#222' : lumH(it.hex) < .35 ? shadeH(it.hex, .14) : shadeH(it.hex, -.16)); }

function mesh(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }

/* ---------- cara ---------- */
function faceTex(sp) {
  const key = 'face' + [sp.hc, sp.beard, sp.gender, sp.mood, sp.faceImg ? sp.faceImg.length : 0].join('|');
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const drawFace = () => {
    const bc = sp.hc || '#2b1d14';
    x.lineCap = 'round';
    // cejas
    x.strokeStyle = bc; x.lineWidth = 9;
    x.beginPath(); x.moveTo(56, 86); x.quadraticCurveTo(80, 70, 104, 84); x.stroke();
    x.beginPath(); x.moveTo(200, 86); x.quadraticCurveTo(176, 70, 152, 84); x.stroke();
    // ojos
    x.fillStyle = '#17110d';
    x.beginPath(); x.ellipse(82, 122, 13, 17, 0, 0, 7); x.fill();
    x.beginPath(); x.ellipse(174, 122, 13, 17, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(87, 115, 5, 0, 7); x.fill(); x.beginPath(); x.arc(179, 115, 5, 0, 7); x.fill();
    if (sp.gender === 'm') { x.strokeStyle = '#17110d'; x.lineWidth = 4; [[66, 108, 60, 100], [72, 104, 68, 95], [190, 108, 196, 100], [184, 104, 188, 95]].forEach(([a, b, c2, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c2, d); x.stroke(); }); }
    // mejillas
    x.fillStyle = 'rgba(255,110,110,.35)'; x.beginPath(); x.ellipse(52, 160, 20, 11, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(204, 160, 20, 11, 0, 0, 7); x.fill();
    // barba
    if (sp.beard === 'corta') { x.fillStyle = bc; x.globalAlpha = .9; x.beginPath(); x.moveTo(20, 140); x.quadraticCurveTo(30, 250, 128, 254); x.quadraticCurveTo(226, 250, 236, 140); x.quadraticCurveTo(226, 196, 128, 200); x.quadraticCurveTo(30, 196, 20, 140); x.fill(); x.globalAlpha = 1; }
    if (sp.beard === 'corta' || sp.beard === 'bigote') { x.fillStyle = bc; x.beginPath(); x.moveTo(96, 168); x.quadraticCurveTo(128, 150, 160, 168); x.quadraticCurveTo(128, 174, 96, 168); x.fill(); }
    // boca
    x.fillStyle = '#7a2420'; x.beginPath(); x.moveTo(100, 176); x.quadraticCurveTo(128, 214, 160, 176); x.quadraticCurveTo(128, 184, 100, 176); x.fill();
    x.fillStyle = '#e46d6a'; x.beginPath(); x.ellipse(132, 192, 12, 6, 0, 0, 7); x.fill();
  };
  if (sp.faceImg) {
    const img = new Image(); img.src = sp.faceImg;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const paint = () => { x.save(); x.beginPath(); x.roundRect ? x.roundRect(8, 8, 240, 240, 60) : x.rect(8, 8, 240, 240); x.clip(); const s = Math.max(240 / img.width, 240 / img.height); x.drawImage(img, 128 - img.width * s / 2, 128 - img.height * s / 2, img.width * s, img.height * s); x.restore(); t.needsUpdate = true; };
    if (img.complete && img.width) paint(); else img.onload = paint;
    TEX.set(key, t); return t;
  }
  drawFace();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; TEX.set(key, t); return t;
}

/* ---------- prendas ---------- */
const LONG = ['camisa', 'jersey', 'sudadera'];
function fitF(it) { return ((it.fit ?? 50) - 50) / 50; }

function sleeve(side, it, len, rad, sh, m, cuff) {
  const g = new THREE.Group(), dir = new THREE.Vector3(side * (ITEM ? .75 : .16), -1, .02).normalize();
  const s = mesh(jitter(tube(rad, rad * .9, len, 8, 3), .016, 3), m);
  s.position.copy(sh).addScaledVector(dir, len / 2); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(s);
  if (cuff) { const c = mesh(tube(rad * .92, rad * .92, .05, 8, 1), mat(cuff)); c.position.copy(sh).addScaledVector(dir, len - .02); c.quaternion.copy(s.quaternion); g.add(c); }
  return g;
}
function buildTop(it, B, layer) {
  const g = new THREE.Group(), fv = fitF(it), m = cloth(it), dc = detCol(it), c = it.cat;
  const w = B.tw + .07 + .1 * Math.max(0, fv) + .03 * Math.min(0, fv) + layer * .05, d = B.td + .06 + .06 * Math.max(0, fv) + layer * .05;
  const top = 1.63, hem = .9 - .07 * Math.max(0, fv) + layer * .04, h = top - hem;
  if (c === 'top') {
    g.add(mesh(jitter(rbox(w - .04, h - .05, d - .02, .07, 4), .014, 5), m, 0, hem + (h - .05) / 2, 0));
    [-1, 1].forEach(s => g.add(mesh(rbox(.07, .12, .05, .02, 1), m, s * .14, 1.62, .02)));
    return g;
  }
  g.add(mesh(jitter(rbox(w, h, d, .1, 4), .018, 5 + layer), m, 0, hem + h / 2, 0));
  const long = LONG.includes(c), sh = s => new THREE.Vector3(s * (B.sx + .02), 1.53, 0);
  const rad = .1 + .035 * Math.max(0, fv) + layer * .015;
  const len = long ? (.58 + .07 * Math.max(0, fv)) : (.24 + .1 * Math.max(0, fv));
  const cuffC = c === 'jersey' || c === 'sudadera' ? shadeH(it.hex === 'multi' ? '#888888' : it.hex, -.06) : null;
  [-1, 1].forEach(s => g.add(sleeve(s, it, len, rad, sh(s), m, long ? cuffC : null)));
  // detalles
  const fz = d / 2 + .004;
  if (c === 'camiseta') g.add(mesh(new THREE.TorusGeometry(.13, .022, 5, 16), mat(dc), 0, 1.62, .02, Math.PI / 2 - .25, 0, 0));
  if (c === 'jersey') { g.add(mesh(new THREE.TorusGeometry(.14, .035, 5, 16), mat(shadeH(it.hex === 'multi' ? '#888' : it.hex, -.07)), 0, 1.63, .02, Math.PI / 2 - .2)); g.add(mesh(jitter(rbox(w + .01, .08, d + .01, .04, 2), .008, 9), mat(shadeH(it.hex === 'multi' ? '#888' : it.hex, -.06)), 0, hem + .04, 0)); }
  if (c === 'sudadera') {
    g.add(mesh(jitter(new THREE.TorusGeometry(.17, .06, 6, 14), .015, 11), m, 0, 1.63, -.02, Math.PI / 2, 0, 0));
    g.add(mesh(jitter(rbox(.42, .3, .14, .07, 3), .02, 12), m, 0, 1.6, -d / 2 - .02, .35));
    g.add(mesh(jitter(rbox(w * .62, .2, .04, .02, 2), .01, 12), m, 0, hem + .17, fz));
    [-1, 1].forEach(s => g.add(mesh(tube(.009, .009, .2, 5, 1), mat(dc), s * .06, 1.5, fz + .01)));
    g.add(mesh(jitter(rbox(w + .01, .08, d + .01, .04, 2), .008, 9), mat(shadeH(it.hex === 'multi' ? '#888' : it.hex, -.06)), 0, hem + .04, 0));
  }
  if (c === 'camisa' || c === 'polo') {
    [-1, 1].forEach(s => g.add(mesh(rbox(.14, .03, .1, .012, 1), m, s * .085, 1.63, d / 2 - .03, .9, 0, s * .45)));
    const nb = c === 'camisa' ? 5 : 2; for (let k = 0; k < nb; k++) g.add(mesh(new THREE.CylinderGeometry(.013, .013, .01, 8), mat(dc, { r: .4 }), 0, 1.54 - k * .13, fz, Math.PI / 2));
    if (c === 'camisa') g.add(mesh(rbox(.035, h - .06, .01, .004, 1), mat(shadeH(it.hex === 'multi' ? '#888' : it.hex, -.05)), 0, hem + h / 2, fz - .002));
  }
  if (it.pat === 'logo') g.add(mesh(rbox(c === 'sudadera' || c === 'camiseta' ? .2 : .08, c === 'sudadera' || c === 'camiseta' ? .11 : .07, .015, .02, 1), mat(it.hex2 || (lumH(it.hex) < .4 ? '#f1f1ee' : '#161616'), { r: .5 }), c === 'sudadera' || c === 'camiseta' ? 0 : -.12, c === 'sudadera' ? 1.36 : 1.43, fz + .004));
  return g;
}
function buildOuter(it, B) {
  const g = new THREE.Group(), fv = fitF(it), m = cloth(it), c = it.cat, dc = detCol(it);
  const puffer = /plum|puffer|acolch|north|nuptse/i.test(it.name || '');
  const W = B.tw + .2 + .1 * Math.max(0, fv), D = B.td + .17 + .06 * Math.max(0, fv), top = 1.66;
  const hem = c === 'abrigo' && !puffer ? .42 : c === 'americana' ? .74 : c === 'abrigo' ? .78 : c === 'chaleco' ? .9 : .9 - .05 * Math.max(0, fv);
  const H = top - hem, gap = c === 'chaleco' || c === 'chaqueta' ? .14 : .1, hw = W / 2 - gap / 2;
  [-1, 1].forEach(s => {
    if (puffer || c === 'chaleco') {
      const n = Math.max(3, Math.round(H / .17)); for (let k = 0; k < n; k++) g.add(mesh(jitter(rbox(hw, H / n + .03, D, .07, 3), .015, 20 + k), m, s * (gap / 2 + hw / 2), hem + (k + .5) * H / n, 0));
    } else g.add(mesh(jitter(rbox(hw, H, D, .09, 4), .02, 21 + s), m, s * (gap / 2 + hw / 2), hem + H / 2, 0));
    if (c === 'americana' || (c === 'abrigo' && !puffer)) g.add(mesh(jitter(rbox(.1, .42, .03, .015, 2), .008, 30), mat(shadeH(it.hex === 'multi' ? '#888' : it.hex, -.08)), s * (gap / 2 + .05), top - .25, D / 2 + .01, 0, 0, s * .28));
    else if (c !== 'chaleco') { g.add(mesh(rbox(.018, H - .04, .012, .005, 1), mat('#cfd3d6', { m: .6, r: .35 }), s * (gap / 2 + .012), hem + H / 2, D / 2 + .004)); g.add(mesh(jitter(rbox(.18, .1, .2, .04, 2), .01, 33), m, s * .16, top - .02, -.04, -.3, 0, s * .2)); }
  });
  g.add(mesh(rbox(gap + .02, H, .08, .03, 1), m, 0, hem + H / 2, -D / 2 + .04));
  if (c !== 'chaleco') {
    const rad = .135 + .035 * Math.max(0, fv), len = .6 + .05 * Math.max(0, fv);
    [-1, 1].forEach(s => {
      const sh = new THREE.Vector3(s * (B.sx + .05), 1.55, 0);
      if (puffer) { const dir = new THREE.Vector3(s * .16, -1, .02).normalize(); for (let k = 0; k < 4; k++) { const t = mesh(jitter(tube(rad, rad, len / 4 + .02, 8, 1), .012, 40 + k), m); t.position.copy(sh).addScaledVector(dir, (k + .5) * len / 4); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); g.add(t); } }
      else g.add(sleeve(s, it, len, rad, sh, m, null));
    });
  }
  if (c === 'americana') g.add(mesh(new THREE.CylinderGeometry(.016, .016, .01, 8), mat(dc), gap / 2 + .03, hem + H * .45, D / 2 + .006, Math.PI / 2));
  return g;
}
function buildBottom(it, B) {
  const g = new THREE.Group(), fv = fitF(it), m = cloth(it), c = it.cat, dc = detCol(it);
  const hipW = B.hw + .03 * Math.max(0, fv);
  g.add(mesh(jitter(rbox(hipW, .2, B.td + .06, .08, 3), .012, 50), m, 0, .94, 0));
  if (c === 'falda') { g.add(mesh(jitter(tube(hipW / 2 + .02, .4 + .06 * fv, .42, 12, 2), .02, 51), m, 0, .66, 0)); return g; }
  const shorts = c === 'shorts', rt = .16 + .02 * Math.max(0, fv);
  const rb = shorts ? .175 + .03 * fv : fv > 0 ? .135 + .1 * fv : .135 + .035 * fv;
  const yb = shorts ? .56 : fv > .3 ? .05 : .13 + .04 * Math.max(0, -fv), top = .92, len = top - yb;
  [-1, 1].forEach(s => {
    const leg = mesh(jitter(tube(rt, rb, len, 9, 5), .022 + .01 * Math.max(0, fv), 52 + s), m, s * .155, yb + len / 2, 0);
    g.add(leg);
    if (!shorts && fv > .3) for (let k = 0; k < 2; k++) g.add(mesh(jitter(new THREE.TorusGeometry(rb - .01 - k * .012, .03, 5, 10), .02, 60 + k + s), m, s * .155, yb + .06 + k * .09, 0, Math.PI / 2));
    if (c === 'chandal') { const st = mesh(rbox(.03, len - .06, .02, .01, 1), mat(it.hex2 || '#f6f6f4'), s * (.155 + (rt + rb) / 2 - .005), yb + len / 2, 0, 0, 0, s * Math.atan2(rb - rt, len)); g.add(st); }
    if (c === 'vaqueros' && !shorts) g.add(mesh(tube(rb + .004, rb + .004, .03, 9, 1), mat(shadeH(it.hex, .1)), s * .155, yb + .02, 0));
  });
  if (c === 'vaqueros' || c === 'pantalon') g.add(mesh(rbox(.022, .14, .01, .004, 1), mat(dc), 0, .9, (B.td + .06) / 2 + .003));
  return g;
}
function buildShoe(it, s) {
  const g = new THREE.Group(), m = cloth(it), c = it.cat, hi = /jordan|high|\bhi\b|alta|alto|blazer|converse/i.test(it.name || '');
  const soleC = c === 'zapatos' || c === 'botas' ? '#2a2420' : (it.hex2 || '#f7f6f2');
  if (c === 'sandalias') {
    g.add(mesh(rbox(.24, .05, .42, .03, 2), mat('#d9cbb4'), 0, .025, .04));
    g.add(mesh(rbox(.2, .07, .36, .04, 2), mat(it.skin || '#e8b896', { flat: false, r: .6 }), 0, .08, .04));
    g.add(mesh(rbox(.25, .06, .1, .03, 2), m, 0, .1, .09));
    return g;
  }
  if (c === 'zapatos') {
    g.add(mesh(rbox(.27, .05, .5, .025, 2), mat(soleC), 0, .025, .05));
    g.add(mesh(jitter(rbox(.25, .13, .46, .07, 3), .008, 70), mat(it.hex, { r: .45 }), 0, .1, .04));
    return g;
  }
  if (c === 'botas') {
    g.add(mesh(rbox(.3, .09, .5, .03, 2), mat(soleC), 0, .045, .05));
    g.add(mesh(jitter(rbox(.27, .38, .4, .09, 3), .012, 71), m, 0, .25, 0));
    for (let k = 0; k < 4; k++) g.add(mesh(rbox(.12, .015, .02, .006, 1), mat(detCol(it)), 0, .16 + k * .07, .2));
    return g;
  }
  g.add(mesh(rbox(.31, .085, .52, .04, 2), mat(soleC, { r: .6 }), 0, .043, .05));
  g.add(mesh(jitter(rbox(.28, hi ? .32 : .17, .44, .085, 3), .012, 72), m, 0, hi ? .22 : .15, .02));
  g.add(mesh(jitter(rbox(.26, .1, .17, .05, 2), .008, 73), m, 0, .13, .17));
  for (let k = 0; k < (hi ? 5 : 3); k++) g.add(mesh(rbox(.13, .016, .03, .007, 1), mat(it.hex2 || (lumH(it.hex) < .4 ? '#e9e9e6' : '#ffffff')), 0, (hi ? .34 : .22) - k * .045, .1 + k * .025, -.5));
  g.add(mesh(rbox(.012, .07, .3, .006, 1), mat(it.hex2 || (lumH(it.hex) < .4 ? '#f1f1ee' : shadeH(it.hex, -.2))), s * .142, .13, .02));
  if (hi) g.add(mesh(tube(.14, .14, .04, 10, 1), mat(detCol(it)), 0, .38, -.02));
  return g;
}
function buildAcc(it, sp, B) {
  const g = new THREE.Group(), m = cloth(it), c = it.cat;
  if (c === 'gorra') {
    if (/gorro|beanie|lana/i.test(it.name || '')) { g.add(mesh(jitter(new THREE.SphereGeometry(.36, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), .02, 80), m, 0, 2.03, -.01)); g.add(mesh(jitter(tube(.36, .36, .14, 14, 1), .01, 81), mat(shadeH(it.hex, -.06)), 0, 2.06, -.01)); }
    else {
      const dome = mesh(jitter(new THREE.SphereGeometry(.35, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), .015, 82), m, 0, 2.06, -.01); dome.scale.set(1, .82, 1); g.add(dome);
      g.add(mesh(rbox(.48, .035, .32, .015, 2), m, 0, 2.08, .4, .12));
      g.add(mesh(new THREE.SphereGeometry(.03, 8, 6), mat(detCol(it)), 0, 2.35, -.01));
    }
  } else if (c === 'gafas') {
    const sun = lumH(it.hex) < .35, fr = mat(sun ? '#141414' : it.hex, { r: .3 }), ln = new THREE.MeshStandardMaterial({ color: sun ? 0x101014 : 0xffffff, transparent: !sun, opacity: sun ? 1 : .2, roughness: .1, metalness: .2 });
    [-1, 1].forEach(s => { g.add(mesh(rbox(.2, .13, .03, .04, 2), fr, s * .13, 1.96, .3)); g.add(mesh(rbox(.17, .1, .01, .03, 1), ln, s * .13, 1.96, .318)); g.add(mesh(rbox(.015, .02, .3, .005, 1), fr, s * .24, 1.97, .16)); });
    g.add(mesh(rbox(.07, .02, .02, .008, 1), fr, 0, 1.98, .3));
  } else if (c === 'reloj') {
    g.add(mesh(tube(.085, .085, .05, 12, 1), m, -(B.sx + .1), 1.03, .01, 0, 0, .17));
    g.add(mesh(new THREE.CylinderGeometry(.05, .05, .02, 14), mat('#f4f4f2', { r: .3 }), -(B.sx + .1) - .01, 1.03, .09, Math.PI / 2));
  } else if (c === 'cinturon') {
    g.add(mesh(rbox(B.hw + .05, .065, B.td + .12, .03, 2), m, 0, 1.0, 0));
    g.add(mesh(rbox(.14, .1, .03, .03, 2), mat('#d9b44a', { m: .7, r: .3 }), 0, 1.0, (B.td + .12) / 2 + .01));
  } else if (c === 'bolso') {
    if (/mochila/i.test(it.name || '')) { g.add(mesh(jitter(rbox(.46, .52, .2, .08, 3), .012, 85), m, 0, 1.3, -(B.td / 2 + .2))); [-1, 1].forEach(s => g.add(mesh(rbox(.06, .5, .04, .015, 1), m, s * .16, 1.38, B.td / 2 + .06))); }
    else { const st = mesh(rbox(.04, 1.0, .03, .01, 1), m, 0, 1.25, B.td / 2 + .08, 0, 0, .62); g.add(st); g.add(mesh(jitter(rbox(.3, .22, .12, .05, 2), .01, 86), m, .3, .98, B.td / 2 + .08)); }
  } else if (c === 'otro') {
    g.add(mesh(new THREE.TorusGeometry(.15, .012, 5, 24), mat('#d9b44a', { m: .8, r: .25 }), 0, 1.52, .08, Math.PI / 2 - .5));
  }
  return g;
}
function buildHair(sp, capped) {
  const g = new THREE.Group(), m = mat(sp.hc || '#2b1d14', { r: .9 }), st = sp.hair;
  if (!st || st === 'ninguno') return g;
  const back = (h, y) => g.add(mesh(jitter(rbox(.66, h, .16, .07, 3), .03, 91), m, 0, y, -.24));
  if (st === 'largo') { back(.72, 1.78); [-1, 1].forEach(s => g.add(mesh(jitter(rbox(.1, .5, .38, .05, 3), .03, 92 + s), m, s * .33, 1.86, -.04))); }
  if (st === 'mullet') back(.52, 1.8);
  if (capped) return g;
  if (st === 'rapado') { g.add(mesh(jitter(rbox(.65, .12, .6, .06, 3), .012, 93), m, 0, 2.17, -.01)); back(.3, 2.0); return g; }
  if (st === 'rizos') { for (let k = 0; k < 34; k++) { const a = hash(k, 1, 1, 9) * Math.PI * 2, e = hash(k, 2, 2, 9) * 1.2; const x = Math.cos(a) * Math.cos(e) * .33, z = Math.sin(a) * Math.cos(e) * .3 - .02, y = 2.04 + Math.sin(e) * .2; if (z > .2 && y < 2.12) continue; g.add(mesh(new THREE.IcosahedronGeometry(.1, 0), m, x, y, z)); } return g; }
  g.add(mesh(jitter(rbox(.68, .24, .62, .11, 4), .035, 94), m, 0, 2.15, -.02));
  if (st !== 'largo') back(.36, 1.98);
  g.add(mesh(jitter(rbox(.58, .1, .14, .05, 3), .035, 95), m, -.02, 2.12, .24, .2, 0, .06));
  if (st === 'tupe') g.add(mesh(jitter(rbox(.44, .18, .34, .08, 3), .04, 96), m, .02, 2.28, .1, -.35));
  if (st === 'mono') g.add(mesh(jitter(new THREE.IcosahedronGeometry(.14, 1), .02, 97), m, 0, 2.3, -.18));
  if (st === 'largo') g.add(mesh(jitter(rbox(.62, .12, .16, .05, 3), .03, 98), m, 0, 2.1, .23, .25));
  return g;
}

/* ---------- figura completa ---------- */
function body(sp) {
  const fem = sp.gender === 'm';
  return { tw: fem ? .5 : .56, td: .32, sx: fem ? .29 : .33, hw: fem ? .64 : .6 };
}
function buildFigure(sp) {
  const G = new THREE.Group(), B = body(sp), p = sp.pieces || {};
  const chrome = sp.skin === 'chrome';
  const skinM = chrome ? mat('#cfd6dd', { m: .9, r: .22, flat: false }) : mat(sp.skin || '#e8b896', { r: .62, flat: false });
  const bodyG = new THREE.Group();
  // piernas, torso, brazos
  [-1, 1].forEach(s => bodyG.add(mesh(tube(.095, .09, .8, 12, 1), skinM, s * .155, .55, 0)));
  bodyG.add(mesh(rbox(B.tw, .66, B.td, .1, 5), skinM, 0, 1.28, 0));
  bodyG.add(mesh(rbox(B.hw - .02, .2, B.td, .08, 4), skinM, 0, .94, 0));
  [-1, 1].forEach(s => {
    const sh = new THREE.Vector3(s * B.sx, 1.53, 0), dir = new THREE.Vector3(s * .16, -1, .02).normalize();
    const a = mesh(tube(.075, .07, .52, 12, 1), skinM); a.position.copy(sh).addScaledVector(dir, .26); a.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); bodyG.add(a);
    const hpos = sh.clone().addScaledVector(dir, .58); bodyG.add(mesh(rbox(.14, .17, .15, .06, 4), skinM, hpos.x, hpos.y, hpos.z + .01));
  });
  bodyG.add(mesh(tube(.085, .09, .16, 12, 1), skinM, 0, 1.64, 0));
  const it = k => p[k];
  const shortB = (it('bottom') && ['shorts', 'falda'].includes(it('bottom').cat)) || (it('full') && !it('bottom'));
  if (it('shoes') && shortB && !['botas', 'sandalias'].includes(it('shoes').cat)) [-1, 1].forEach(s => bodyG.add(mesh(tube(.1, .1, .22, 10, 1), mat('#f6f5f1'), s * .155, .27, 0)));
  if (it('shoes')) [-1, 1].forEach(s => { const sh = buildShoe({ ...it('shoes'), skin: sp.skin }, s); sh.position.set(s * .165, 0, .02); sh.rotation.y = s * .06; bodyG.add(sh); });
  if (it('bottom') && !it('full')) bodyG.add(buildBottom(it('bottom'), B));
  if (it('full')) {
    const f = it('full'), m = cloth(f), fv = fitF(f);
    bodyG.add(mesh(jitter(rbox(B.tw + .06, .7, B.td + .06, .1, 4), .015, 99), m, 0, 1.28, 0));
    bodyG.add(mesh(jitter(tube(B.hw / 2 + .02, .44 + .06 * fv, .55, 12, 2), .02, 100), m, 0, .68, 0));
    [-1, 1].forEach(s => bodyG.add(mesh(rbox(.08, .1, .05, .02, 1), m, s * .16, 1.62, .03)));
  }
  if (it('top')) bodyG.add(buildTop(it('top'), B, 0));
  if (it('mid')) bodyG.add(buildTop(it('mid'), B, 1));
  if (it('outer')) bodyG.add(buildOuter(it('outer'), B));
  const acc = it('acc'), capped = acc && acc.cat === 'gorra';
  if (acc && acc.cat !== 'gorra' && acc.cat !== 'gafas') bodyG.add(buildAcc(acc, sp, B));
  const bs = { delgado: .92, normal: 1, fuerte: 1.12 }[sp.body] || 1; bodyG.scale.set(bs, 1, bs);
  G.add(bodyG);
  // cabeza
  const head = new THREE.Group();
  head.add(mesh(rbox(.62, .58, .56, .17, 6), skinM, 0, 1.93, 0));
  [-1, 1].forEach(s => head.add(mesh(rbox(.07, .15, .1, .03, 3), skinM, s * .32, 1.9, 0)));
  if (sp.avatar) {
    const fm = new THREE.MeshStandardMaterial({ map: faceTex(sp), transparent: true, roughness: .6 });
    head.add(mesh(new THREE.PlaneGeometry(.5, .5), fm, 0, 1.9, .2815));
    head.add(buildHair(sp, capped));
  }
  if (capped) head.add(buildAcc(acc, sp, B));
  if (acc && acc.cat === 'gafas') head.add(buildAcc(acc, sp, B));
  G.add(head);
  return G;
}
function buildItem(it) {
  const B = body({}), g = new THREE.Group(), c = it.cat;
  if (it.g === 'shoes') { [-1, 1].forEach(s => { const sh = buildShoe(it, s); sh.position.set(s * .19, 0, s * -.04); g.add(sh); }); return g; }
  if (it.g === 'bottom') { g.add(buildBottom(it, B)); return g; }
  if (it.g === 'outer') { g.add(buildOuter(it, B)); return g; }
  if (it.g === 'full') { const m = cloth(it), fv = fitF(it); g.add(mesh(jitter(rbox(B.tw + .06, .7, B.td + .06, .1, 4), .015, 99), m, 0, 1.28, 0)); g.add(mesh(jitter(tube(B.hw / 2 + .02, .44 + .06 * fv, .55, 12, 2), .02, 100), m, 0, .68, 0)); [-1, 1].forEach(s => g.add(mesh(rbox(.08, .1, .05, .02, 1), m, s * .16, 1.62, .03))); return g; }
  if (it.g === 'acc') {
    if (c === 'gorra' || c === 'gafas') { const a = buildAcc(it, {}, B); return a; }
    if (c === 'reloj') { g.add(mesh(jitter(rbox(.1, .5, .03, .015, 2), .004, 1), cloth(it), 0, 0, 0)); g.add(mesh(rbox(.22, .24, .07, .05, 3), cloth(it), 0, 0, .03)); g.add(mesh(new THREE.CylinderGeometry(.08, .08, .02, 16), mat('#f4f4f2', { r: .3 }), 0, 0, .07, Math.PI / 2)); return g; }
    if (c === 'cinturon') { g.add(mesh(new THREE.TorusGeometry(.4, .04, 4, 18), cloth(it), 0, 0, 0, 1.2)); g.add(mesh(rbox(.16, .12, .04, .03, 2), mat('#d9b44a', { m: .7, r: .3 }), 0, -.15, .38)); return g; }
    if (c === 'bolso') { g.add(mesh(jitter(rbox(.6, .44, .22, .09, 3), .012, 2), cloth(it), 0, 0, 0)); g.add(mesh(new THREE.TorusGeometry(.2, .03, 5, 14, Math.PI), cloth(it), 0, .2, 0)); return g; }
    g.add(mesh(new THREE.TorusGeometry(.25, .025, 6, 26), mat('#d9b44a', { m: .8, r: .25 }), 0, 0, 0, 1.1)); return g;
  }
  g.add(buildTop(it, B, it.g === 'mid' ? 1 : 0)); return g;
}

/* ---------- render ---------- */
let SHADOW = null;
function shadowMesh() {
  if (SHADOW) return SHADOW;
  const t = canvasTex('shadow', (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  SHADOW = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  SHADOW.rotation.x = -Math.PI / 2; SHADOW.position.y = .002; return SHADOW;
}
function disposeTree(o) { o.traverse(n => { if (n.geometry) n.geometry.dispose(); }); }
function frameFigure(cam, w, h) {
  cam.fov = 22; cam.aspect = w / h; const fh = 2.72, dist = (fh / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (w / h < .48 ? 1 : 1.02);
  cam.position.set(0, 1.36, dist); cam.lookAt(0, 1.2, 0); cam.updateProjectionMatrix();
}
function frameBox(cam, obj, w, h) {
  const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  cam.fov = 24; cam.aspect = w / h; const r = Math.max(s.x, s.y, s.z * .7) * .5;
  const dist = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 1.0;
  cam.position.set(c.x, c.y + r * .35, c.z + dist); cam.lookAt(c); cam.updateProjectionMatrix();
}
export function snapshot(spec, w = 360, h = 756, angle = -.38) {
  if (!OK) return null;
  ITEM = !!spec.item;
  R.setSize(w, h, false);
  const fig = spec.item ? buildItem(spec.item) : buildFigure(spec);
  const holder = new THREE.Group(); holder.add(fig);
  if (spec.item) { holder.rotation.set(.12, angle, 0); if (spec.item.g === 'shoes') holder.rotation.set(.35, -.6, 0); if (spec.item.cat === 'gafas') holder.rotation.set(.15, -.25, 0); if (spec.item.cat === 'cinturon') holder.rotation.set(.5, 0, 0); }
  else { holder.rotation.y = angle; SCENE.add(shadowMesh()); }
  SCENE.add(holder);
  if (spec.item) frameBox(CAM, holder, w, h); else frameFigure(CAM, w, h);
  R.setClearColor(0x000000, 0); R.render(SCENE, CAM);
  const url = R.domElement.toDataURL('image/png'); ITEM = false;
  SCENE.remove(holder); if (SHADOW) SCENE.remove(SHADOW); disposeTree(holder);
  return url;
}
export function viewer(el, spec) {
  if (!OK) return null;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const sc = new THREE.Scene(); lights(sc); const cam = new THREE.PerspectiveCamera(22, 1, .1, 100);
  const sh = shadowMesh().clone(); sc.add(sh);
  let holder = new THREE.Group(); sc.add(holder);
  const set = s => { sc.remove(holder); disposeTree(holder); holder = new THREE.Group(); holder.add(buildFigure(s)); sc.add(holder); holder.rotation.y = ang; };
  let ang = -.38, vel = 0, auto = true, drag = null, raf = 0, idle = 0;
  el.appendChild(r.domElement); r.domElement.style.touchAction = 'none'; r.domElement.style.width = '100%'; r.domElement.style.height = '100%';
  const size = () => { const w = el.clientWidth || 300, h = el.clientHeight || 500; r.setSize(w, h, false); frameFigure(cam, w, h); };
  size(); set(spec);
  const cv = r.domElement;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, a: ang, t: performance.now() }; vel = 0; auto = false; try { cv.setPointerCapture(e.pointerId); } catch { } });
  cv.addEventListener('pointermove', e => { if (!drag) return; const na = drag.a + (e.clientX - drag.x) * .012; vel = (na - ang); ang = na; });
  const up = () => { drag = null; idle = performance.now(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const loop = () => { raf = requestAnimationFrame(loop); if (!drag) { if (auto) ang += .008; else { ang += vel; vel *= .94; if (performance.now() - idle > 3500 && Math.abs(vel) < .0005) auto = true; } } holder.rotation.y = ang; r.render(sc, cam); };
  loop();
  return {
    set, size,
    turn: a => { auto = false; idle = performance.now(); ang = a; vel = 0; },
    toggle: () => { auto = !auto; return auto; },
    photo: () => { r.render(sc, cam); return r.domElement.toDataURL('image/png'); },
    dispose: () => { cancelAnimationFrame(raf); disposeTree(holder); r.dispose(); r.domElement.remove(); }
  };
}
