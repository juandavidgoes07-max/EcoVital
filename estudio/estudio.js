// EcoVital Estudio v2 — motor 3D (three.js) + capa de edición (subtítulos con caja, etiquetas, contador, stickers).
// Cada escena del guion usa una "plantilla" con parámetros "p". Ver PLANTILLAS al final y FORMATO_V2.md.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

export const W = 1080, H = 1920;
const canvas = document.getElementById('gl');
export const R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H, false); R.setPixelRatio(1);
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.outputColorSpace = THREE.SRGBColorSpace;
const pmrem = new THREE.PMREMGenerator(R);
export const ENV = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
let FONT3D = null;

// ---------- utilidades ----------
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const eout = k => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
export const back = k => { k = clamp(k); const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
export const elastic = k => { k = clamp(k); if (k === 0 || k === 1) return k; return Math.pow(2, -10 * k) * Math.sin((k * 10 - .75) * (2 * Math.PI / 3)) + 1; };
export const win = (t, a, b) => clamp((t - a) / (b - a));
const col = c => new THREE.Color(c);

export const PALETAS = {
  bosque:   { bg: '#0d1712', piso: '#13221a', acento: '#9be15d', acento2: '#f7c948', luz: '#fff4e0', rim: '#9be15d', texto: '#ffffff' },
  lila:     { bg: '#140f1f', piso: '#1d1630', acento: '#b98cff', acento2: '#ffd36e', luz: '#fff1f8', rim: '#b98cff', texto: '#ffffff' },
  noche:    { bg: '#0b0f1c', piso: '#121a2e', acento: '#ff8a3d', acento2: '#7fd1ff', luz: '#ffe9d2', rim: '#ff8a3d', texto: '#ffffff' },
  menta:    { bg: '#0b1716', piso: '#10221f', acento: '#3ee6b3', acento2: '#ffffff', luz: '#f0fffb', rim: '#3ee6b3', texto: '#ffffff' },
  terracota:{ bg: '#1a0f0b', piso: '#26160f', acento: '#ff7a4a', acento2: '#ffd9a8', luz: '#fff0e6', rim: '#ff7a4a', texto: '#ffffff' },
  arena:    { bg: '#1b1710', piso: '#262014', acento: '#f2c14e', acento2: '#9be15d', luz: '#fff8e8', rim: '#f2c14e', texto: '#ffffff' },
};
export let PAL = PALETAS.bosque;
export function setPaleta(n) { PAL = PALETAS[n] || PALETAS.bosque; document.documentElement.style.setProperty('--acento', PAL.acento); document.documentElement.style.setProperty('--acento2', PAL.acento2); }

// texturas de canvas
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c, g, draw };
  return t;
}
export function redraw(tex, ...args) { const { c, g, draw } = tex.userData; g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...args); tex.needsUpdate = true; }
const glowTex = canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
export function glow(color, size, op = 0.7) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col(color), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(size, size, 1); return s; }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// materiales
export const M = {
  std: (c, r = .55, m = 0, e = null) => new THREE.MeshStandardMaterial({ color: col(c), roughness: r, metalness: m, envMap: ENV, envMapIntensity: .8, ...(e ? { emissive: col(e), emissiveIntensity: .6 } : {}) }),
  oro: () => new THREE.MeshStandardMaterial({ color: col('#e8b84a'), roughness: .22, metalness: 1, envMap: ENV, envMapIntensity: 1.4 }),
  vidrio: () => new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), roughness: .04, metalness: 0, transparent: true, opacity: .32, envMap: ENV, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide, depthWrite: false }),
  neon: c => new THREE.MeshBasicMaterial({ color: col(c) }),
  piel: c => new THREE.MeshStandardMaterial({ color: col(c), roughness: .62, metalness: 0, envMap: ENV, envMapIntensity: .5 }),
};
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
export const rbox = (w, h, d, r = .08) => new RoundedBoxGeometry(w, h, d, 4, r);

// ---------- estudio (fondo + piso + luces) ----------
export function estudio(opts = {}) {
  const sc = new THREE.Scene(); const bg = opts.bg || PAL.bg;
  sc.background = col(bg); sc.fog = new THREE.Fog(col(bg), opts.fogNear || 14, opts.fogFar || 34);
  sc.environment = null;
  const pisoTex = canvasTex(1024, 1024, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, opts.piso || PAL.piso); r.addColorStop(1, bg); g.fillStyle = r; g.fillRect(0, 0, w, h);
    if (opts.rejilla) { g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } } });
  const piso = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: pisoTex, roughness: .35, metalness: .2, envMap: ENV, envMapIntensity: .25 }));
  piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; sc.add(piso);
  sc.add(new THREE.HemisphereLight(col('#ffffff'), col(bg), .55));
  const key = new THREE.DirectionalLight(col(PAL.luz), 2.2); key.position.set(4, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -8; key.shadow.camera.right = 8; key.shadow.camera.top = 8; key.shadow.camera.bottom = -8; key.shadow.radius = 6; key.shadow.bias = -0.0005;
  sc.add(key);
  const rim = new THREE.PointLight(col(opts.rim || PAL.rim), 40, 20, 1.6); rim.position.set(-4, 4, -4); sc.add(rim);
  const fill = new THREE.PointLight(col('#ffffff'), 8, 20, 2); fill.position.set(3, 2, 7); sc.add(fill);
  // pared de fondo curva con halo
  const halo = glow(opts.halo || PAL.acento, 16, .18); halo.position.set(0, 4, -9); sc.add(halo);
  // polvo/bokeh flotando
  const motas = new THREE.Group(); for (let i = 0; i < 40; i++) { const s = glow(i % 3 ? '#ffffff' : PAL.acento, .12 + Math.random() * .18, .5); s.position.set((Math.random() - .5) * 14, Math.random() * 8, -6 + Math.random() * 9); s.userData.v = Math.random(); motas.add(s); } sc.add(motas);
  const cam = new THREE.PerspectiveCamera(opts.fov || 42, W / H, .1, 100); cam.position.set(0, 2.4, 11); cam.lookAt(0, 1.6, 0);
  return { sc, cam, key, rim, piso, halo, motas, tick(t) { motas.children.forEach((m, i) => { m.position.y = (m.userData.v * 8 + t * .25) % 8; m.material.opacity = .25 + .25 * Math.sin(t * 2 + i); }); } };
}
export function camara(cam, t, a, b, desde, hasta, mirarDesde, mirarHasta) { const k = ease(win(t, a, b)); const off = cam.userData.off ?? .9; cam.position.set(lerp(desde[0], hasta[0], k), lerp(desde[1], hasta[1], k), lerp(desde[2], hasta[2], k)); const m = mirarHasta || mirarDesde; cam.lookAt(lerp(mirarDesde[0], m[0], k), lerp(mirarDesde[1], m[1], k) + off, lerp(mirarDesde[2], m[2], k)); }

// ---------- personaje: el frasco EcoVital ----------
export const AROMAS = {
  lavanda:   { banda: '#b79be6', tinta: '#4a2f7a', l1: 'Lavanda', l2: 'y Manzanilla', hoja: '#8a5cc9' },
  citronela: { banda: '#e8f3df', tinta: '#2e6b3a', l1: 'Citronela', l2: 'y Árbol de Té', hoja: '#3f9a4b' },
};
export function frasco(o = {}) {
  const ar = AROMAS[o.aroma || 'lavanda']; const g = new THREE.Group(); const rig = new THREE.Group(); g.add(rig);
  const r = .95, h = 1.7;
  const crema = mesh(new THREE.CylinderGeometry(r * .9, r * .9, h * .9, 6), M.std('#f6f0e4', .8), 0, h / 2 + .05, 0); crema.rotation.y = Math.PI / 6; rig.add(crema);
  const vid = mesh(new THREE.CylinderGeometry(r, r, h, 6), M.vidrio(), 0, h / 2 + .05, 0); vid.rotation.y = Math.PI / 6; vid.castShadow = false; rig.add(vid);
  const base = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, .12, 6), M.vidrio(), 0, .1, 0); base.rotation.y = Math.PI / 6; rig.add(base);
  const tapa = mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, .5, 6), M.oro(), 0, h + .3, 0); tapa.rotation.y = Math.PI / 6; rig.add(tapa);
  const aro = mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, .06, 6), M.oro(), 0, h + .08, 0); aro.rotation.y = Math.PI / 6; rig.add(aro);
  // etiqueta (cara frontal plana)
  const ap = r * Math.cos(Math.PI / 6);
  const et = canvasTex(512, 384, (c, w, hh) => { c.fillStyle = ar.banda; rr(c, 0, 0, w, hh, 30); c.fill(); c.fillStyle = ar.tinta; c.textAlign = 'center';
    c.font = '700 92px P'; c.fillText('EcoVital', w / 2, 140); c.font = '600 46px P'; c.fillText(ar.l1, w / 2, 222); c.fillText(ar.l2, w / 2, 276); c.font = '500 30px P'; c.globalAlpha = .7; c.fillText('desodorante natural · 60 g', w / 2, 340); });
  const etq = new THREE.Mesh(new THREE.PlaneGeometry(r * .98, r * .74), new THREE.MeshStandardMaterial({ map: et, roughness: .7, envMap: ENV, envMapIntensity: .4 })); etq.position.set(0, .62, ap + .012); rig.add(etq);
  // cara (sobre el vidrio, arriba de la etiqueta)
  const cara = new THREE.Group(); cara.position.set(0, 1.42, ap + .02); rig.add(cara);
  const ojoM = M.std('#1b1b22', .3);
  const ojoL = mesh(new THREE.CapsuleGeometry(.07, .12, 4, 12), ojoM, -.24, 0, 0), ojoR = mesh(new THREE.CapsuleGeometry(.07, .12, 4, 12), ojoM, .24, 0, 0);
  [ojoL, ojoR].forEach(e => { e.scale.z = .4; const b = mesh(new THREE.SphereGeometry(.025, 8, 8), M.neon('#ffffff'), .025, .05, .03); e.add(b); cara.add(e); });
  const boca = mesh(new THREE.TorusGeometry(.12, .025, 8, 24, Math.PI), ojoM, 0, -.2, 0); boca.rotation.z = Math.PI; cara.add(boca);
  const bocaO = mesh(new THREE.SphereGeometry(.09, 16, 12), M.std('#3a1420', .5), 0, -.22, 0); bocaO.scale.set(1, 1, .3); bocaO.visible = false; cara.add(bocaO);
  const mej = [-.42, .42].map(x => { const m = mesh(new THREE.CircleGeometry(.08, 20), new THREE.MeshBasicMaterial({ color: col('#ff8fa3'), transparent: true, opacity: .55 }), x, -.12, .005); cara.add(m); return m; });
  // patas y brazos
  const pataM = M.std(ar.tinta, .5);
  const patas = [-.4, 0, .4].map(x => { const p = mesh(new THREE.CapsuleGeometry(.08, .18, 4, 10), pataM, x, -.08, .3); rig.add(p); return p; });
  const brazos = [-1, 1].map(s => { const piv = new THREE.Group(); piv.position.set(s * (r + .02), .9, 0); const b = mesh(new THREE.CapsuleGeometry(.07, .5, 4, 10), pataM, 0, -.3, 0); const mano = mesh(new THREE.SphereGeometry(.11, 12, 12), pataM, 0, -.6, 0); piv.add(b); piv.add(mano); piv.rotation.z = s * .35; rig.add(piv); return piv; });
  g.userData = { rig, ojoL, ojoR, boca, bocaO, brazos, patas, cara, tapa, mej };
  if (o.escala) g.scale.setScalar(o.escala);
  return g;
}
// animar frasco: expr = feliz | sorpresa | guiño | serio ; hablar = 0..1
export function animFrasco(f, t, o = {}) {
  const u = f.userData; const bl = (Math.sin(t * 1.3 + (o.fase || 0)) > .97) ? .1 : 1;
  u.ojoL.scale.y = u.ojoR.scale.y = bl; if (o.expr === 'guiño') u.ojoR.scale.y = .12;
  if (o.expr === 'sorpresa') { u.ojoL.scale.set(1.25, bl * 1.3, .4); u.ojoR.scale.set(1.25, bl * 1.3, .4); }
  const habla = o.hablar ? Math.abs(Math.sin(t * 15)) * o.hablar : 0;
  u.boca.visible = !(o.expr === 'sorpresa' || habla > .25); u.bocaO.visible = !u.boca.visible; u.bocaO.scale.y = o.expr === 'sorpresa' ? 1.2 : .4 + habla * 1.2;
  if (o.expr === 'serio') { u.boca.rotation.z = 0; u.boca.position.y = -.26; } else { u.boca.rotation.z = Math.PI; u.boca.position.y = -.2; }
  const bob = Math.sin(t * 3 + (o.fase || 0)) * .04 * (o.bob ?? 1);
  u.rig.position.y = bob + (o.salto ? Math.abs(Math.sin(t * 6)) * .35 * o.salto : 0);
  u.rig.scale.y = 1 - bob * .6; u.rig.rotation.z = Math.sin(t * 2.1) * .03 + (o.ladeo || 0);
  u.brazos[0].rotation.z = -.35 - (o.saluda ? .0 : 0); u.brazos[1].rotation.z = o.saluda ? 2.4 + Math.sin(t * 10) * .35 : .35 + Math.sin(t * 2) * .05;
  if (o.brazosArriba) { u.brazos[0].rotation.z = -2.5 - Math.sin(t * 8) * .2; u.brazos[1].rotation.z = 2.5 + Math.sin(t * 8) * .2; }
}

// ---------- personas ilustradas 3D ----------
const PIELES = ['#f2c4a5', '#d9a07a', '#b97a54', '#8d5a3b', '#5e3a26'];
export function persona(o = {}) {
  const piel = M.piel(o.piel || PIELES[o.tono ?? 1]); const pelo = M.std(o.pelo || '#2b1d16', .7); const ropa = M.std(o.ropa || '#3b82f6', .7);
  const g = new THREE.Group(); const cuerpo = new THREE.Group(); g.add(cuerpo);
  const torso = mesh(new THREE.CapsuleGeometry(.62, .9, 8, 20), ropa, 0, 1.05, 0); torso.scale.set(1, 1, .7); cuerpo.add(torso);
  const cuello = mesh(new THREE.CylinderGeometry(.16, .18, .3, 16), piel, 0, 1.95, 0); cuerpo.add(cuello);
  const cab = new THREE.Group(); cab.position.set(0, 2.55, 0); cuerpo.add(cab);
  const craneo = mesh(new THREE.SphereGeometry(.56, 32, 24), piel); craneo.scale.set(1, 1.08, .98); cab.add(craneo);
  [-1, 1].forEach(s => cab.add(mesh(new THREE.SphereGeometry(.12, 12, 12), piel, s * .55, -.02, 0)));
  const nariz = mesh(new THREE.SphereGeometry(.07, 12, 12), piel, 0, -.06, .55); cab.add(nariz);
  const ojoM = M.std('#16161c', .3);
  const ojos = [-1, 1].map(s => { const e = mesh(new THREE.SphereGeometry(.075, 16, 12), ojoM, s * .2, .08, .5); e.scale.z = .5; const b = mesh(new THREE.SphereGeometry(.022, 8, 8), M.neon('#fff'), .02, .03, .04); e.add(b); cab.add(e); return e; });
  const cejas = [-1, 1].map(s => { const c = mesh(rbox(.2, .045, .04, .02), pelo, s * .2, .26, .5); cab.add(c); return c; });
  const boca = mesh(new THREE.SphereGeometry(.1, 16, 12), M.std('#7a2b2b', .5), 0, -.25, .5); boca.scale.set(1, .35, .4); cab.add(boca);
  // pelo
  const p = o.peinado || 'corto';
  if (p !== 'calvo') { const cap = mesh(new THREE.SphereGeometry(.6, 32, 16, 0, Math.PI * 2, 0, Math.PI * .5), pelo, 0, .06, -.02); cap.scale.set(1, 1.12, 1.02); cap.rotation.x = -.25; cab.add(cap); }
  if (p === 'largo') { const l = mesh(rbox(1.15, 1.1, .5, .2), pelo, 0, -.35, -.25); cab.add(l); }
  if (p === 'moño') { cab.add(mesh(new THREE.SphereGeometry(.26, 16, 16), pelo, 0, .62, -.2)); }
  if (p === 'rizos') { for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; cab.add(mesh(new THREE.SphereGeometry(.17, 10, 10), pelo, Math.cos(a) * .52, .3 + Math.sin(a * 2) * .08, Math.sin(a) * .4 - .1)); } }
  if (o.barba) { const b = mesh(new THREE.SphereGeometry(.42, 20, 12, 0, Math.PI * 2, Math.PI * .55, Math.PI * .45), pelo, 0, .05, .06); cab.add(b); }
  if (o.venda) { // (2026-12-03) venda en los ojos (prueba a ciegas): banda de tela alrededor de la cabeza + nudo atrás con puntas
    const vm = M.std(o.venda === true ? '#c0392b' : o.venda, .75); const vb = mesh(new THREE.CylinderGeometry(.6, .6, .24, 40, 1, true), vm, 0, .1, 0); vb.scale.set(1, 1, 1.02); vm.side = THREE.DoubleSide; cab.add(vb);
    cab.add(mesh(new THREE.SphereGeometry(.1, 12, 10), vm, 0, .1, -.6)); [-1, 1].forEach(s => { const pu = mesh(rbox(.12, .34, .04, .02), vm, s * .09, -.08, -.62); pu.rotation.z = s * .35; cab.add(pu); }); }
  if (o.gafas) { // (2026-12-06) gafas: 2 aros + puente + patas (entrevistador, profesor…); o.gafas = true (negras) | color
    const gm = M.std(o.gafas === true ? '#1b1b22' : o.gafas, .3, .4); const lente = new THREE.MeshPhysicalMaterial({ color: col('#dff4ff'), roughness: .05, transparent: true, opacity: .18, clearcoat: 1, envMap: ENV, envMapIntensity: 1.4, depthWrite: false });
    [-1, 1].forEach(s => { const a = mesh(new THREE.TorusGeometry(.145, .022, 8, 28), gm, s * .21, .08, .565); a.scale.y = .82; cab.add(a); const l = mesh(new THREE.CircleGeometry(.14, 24), lente, s * .21, .08, .57); l.scale.y = .82; cab.add(l); const pa = mesh(new THREE.BoxGeometry(.025, .025, .5), gm, s * .53, .1, .32); pa.rotation.y = s * .12; cab.add(pa); });
    cab.add(mesh(new THREE.BoxGeometry(.13, .022, .022), gm, 0, .11, .585)); }
  // brazos
  const brazos = [-1, 1].map(s => { const piv = new THREE.Group(); piv.position.set(s * .7, 1.62, 0); const sup = mesh(new THREE.CapsuleGeometry(.15, .55, 6, 12), ropa, 0, -.35, 0); piv.add(sup);
    const codo = new THREE.Group(); codo.position.set(0, -.72, 0); piv.add(codo); const ant = mesh(new THREE.CapsuleGeometry(.13, .45, 6, 12), piel, 0, -.3, 0); codo.add(ant); const mano = mesh(new THREE.SphereGeometry(.15, 12, 12), piel, 0, -.62, 0); codo.add(mano);
    piv.rotation.z = s * .12; cuerpo.add(piv); return { piv, codo, mano }; });
  g.userData = { cab, ojos, cejas, boca, brazos, cuerpo, torso };
  if (o.escala) g.scale.setScalar(o.escala);
  return g;
}
// accion: idle | hablar | sorpresa | oler (se huele la axila) | señalar | celebrar | pensar | asco
export function animPersona(pe, t, o = {}) {
  const u = pe.userData; const a = o.accion || 'idle'; const bl = Math.sin(t * 1.1 + (o.fase || 0)) > .975 ? .1 : 1;
  u.ojos.forEach(e => e.scale.y = bl); u.cuerpo.position.y = Math.sin(t * 2.2 + (o.fase || 0)) * .02; u.cab.rotation.set(Math.sin(t * 1.3) * .04, Math.sin(t * .9) * .08, 0);
  u.cejas.forEach((c, i) => { c.position.y = .26; c.rotation.z = 0; });
  const hab = (o.hablar ?? (a === 'hablar' ? 1 : 0)); u.boca.scale.set(1, .35 + Math.abs(Math.sin(t * 14)) * .55 * hab, .4);
  const [L, Rr] = u.brazos; L.piv.rotation.set(0, 0, -.12); Rr.piv.rotation.set(0, 0, .12); L.codo.rotation.set(0, 0, 0); Rr.codo.rotation.set(0, 0, 0);
  const k = o.k ?? 1;
  if (a === 'hablar') { Rr.piv.rotation.z = .3 + Math.sin(t * 3) * .15; Rr.codo.rotation.x = -1.2 - Math.sin(t * 5) * .2; Rr.piv.rotation.x = -.3; }
  if (a === 'sorpresa') { u.ojos.forEach(e => e.scale.set(1.3, 1.3 * bl, .5)); u.boca.scale.set(.8, 1.1, .5); u.cejas.forEach(c => c.position.y = .34); L.piv.rotation.z = -.5 * k; Rr.piv.rotation.z = .5 * k; L.codo.rotation.z = 1.6 * k; Rr.codo.rotation.z = -1.6 * k; u.cab.rotation.x = -.08; }
  if (a === 'oler') { Rr.piv.rotation.z = 2.6 * k; Rr.codo.rotation.z = .9 * k; u.cab.rotation.z = -.38 * k; u.cab.rotation.y = .35 * k; u.cab.rotation.x = .15 * k; }
  if (a === 'asco') { oneAsco(u, k, t); }
  if (a === 'señalar') { Rr.piv.rotation.z = 1.4 * k; Rr.piv.rotation.y = -.4 * k; u.cab.rotation.y = .3; }
  if (a === 'celebrar') { L.piv.rotation.z = -2.6; Rr.piv.rotation.z = 2.6; L.codo.rotation.z = -.3 + Math.sin(t * 9) * .2; Rr.codo.rotation.z = .3 - Math.sin(t * 9) * .2; u.cuerpo.position.y = Math.abs(Math.sin(t * 7)) * .15; u.boca.scale.set(1.2, .9, .5); }
  if (a === 'pensar') { Rr.piv.rotation.z = .5; Rr.piv.rotation.x = -.8; Rr.codo.rotation.x = -2.3; u.cab.rotation.z = .12; u.ojos.forEach(e => e.position.y = .12); }
  if (a === 'mostrar') { L.piv.rotation.x = -1.25 * k; L.piv.rotation.z = .35 * k; L.codo.rotation.x = -1.0 * k; L.codo.rotation.z = -.6 * k; u.cab.rotation.y = -.25; u.cab.rotation.x = .1; }
  if (a === 'llorar') llorarPersona(u, t, k); // (2026-11-25)
  if (a === 'olfatear') { L.piv.rotation.x = -1.05 * k; L.piv.rotation.z = .45 * k; L.codo.rotation.x = -1.05 * k; L.codo.rotation.z = -.25 * k; u.cab.rotation.x = .12 * k + Math.max(0, Math.sin(t * 7)) * .05; u.cab.rotation.y = -.15 * k; u.boca.scale.set(.7, .3, .4); } // (2026-12-03) acerca el frasco a la nariz y olfatea
  if (a === 'sostener') { L.piv.rotation.x = -1.1; Rr.piv.rotation.x = -1.1; L.piv.rotation.z = .25; Rr.piv.rotation.z = -.25; L.codo.rotation.x = -.6; Rr.codo.rotation.x = -.6; }
}
function oneAsco(u, k, t) { u.ojos.forEach(e => e.scale.y = .35); u.cejas[0].rotation.z = -.35; u.cejas[1].rotation.z = .35; u.boca.scale.set(1.1, .25, .4); u.cab.rotation.x = -.15 * k; u.cab.rotation.z = Math.sin(t * 20) * .03; u.brazos[1].piv.rotation.z = 2.2 * k; u.brazos[1].codo.rotation.z = 2.0 * k; }

// ---------- villanos y objetos ----------
export function aerosol(o = {}) { // "desodorante con aluminio" genérico (sin marca)
  const g = new THREE.Group(); const lata = mesh(new THREE.CylinderGeometry(.55, .55, 2.1, 40), new THREE.MeshStandardMaterial({ color: col('#b9c0c7'), metalness: 1, roughness: .28, envMap: ENV, envMapIntensity: 1.2 }), 0, 1.15, 0); g.add(lata);
  g.add(mesh(new THREE.CylinderGeometry(.42, .55, .35, 40), M.std('#d24b4b', .4), 0, 2.38, 0)); g.add(mesh(new THREE.CylinderGeometry(.1, .1, .15, 16), M.std('#222', .4), 0, 2.62, 0));
  const et = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#d24b4b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 70px P'; c.textAlign = 'center'; c.fillText('Al', w / 2 - 70, 120); c.font = '600 40px P'; c.fillText('aluminio', w / 2 + 60, 112); c.font = '500 30px P'; c.fillText('ANTITRANSPIRANTE', w / 2, 200); });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.56, .56, .8, 40, 1, true, -Math.PI / 2.2, Math.PI / 1.1), new THREE.MeshStandardMaterial({ map: et, roughness: .5, envMap: ENV })); band.position.y = .85; band.rotation.y = Math.PI; g.add(band);
  const cara = new THREE.Group(); cara.position.set(0, 1.62, .53); g.add(cara);
  const ojoM = M.std('#111', .3); const ojos = [-1, 1].map(s => { const e = mesh(new THREE.SphereGeometry(.07, 12, 12), ojoM, s * .18, 0, 0); e.scale.z = .4; cara.add(e); return e; });
  const cejas = [-1, 1].map(s => { const c = mesh(rbox(.2, .05, .04, .02), ojoM, s * .18, .13, 0); c.rotation.z = s * -.4; cara.add(c); return c; });
  const boca = mesh(new THREE.TorusGeometry(.1, .022, 8, 20, Math.PI), ojoM, 0, -.17, 0); cara.add(boca);
  g.userData = { ojos, cejas, boca, cara }; if (o.escala) g.scale.setScalar(o.escala); return g;
}
export function nubeOlor(o = {}) { const g = new THREE.Group(); const m = M.std(o.color || '#8fae5c', .9); [[0, 0, 0, .55], [.5, .1, 0, .42], [-.5, .08, 0, .45], [.2, .4, 0, .4], [-.25, .38, 0, .38]].forEach(([x, y, z, r]) => g.add(mesh(new THREE.SphereGeometry(r, 20, 16), m, x, y, z)));
  const ojoM = M.std('#1d2414', .3); [-1, 1].forEach(s => { const e = mesh(new THREE.SphereGeometry(.07, 10, 10), ojoM, s * .2, .15, .52); e.scale.z = .5; g.add(e); }); const b = mesh(new THREE.TorusGeometry(.12, .025, 8, 16, Math.PI), ojoM, 0, -.08, .53); g.add(b); g.userData = { b }; return g; }
export function gota(c = '#6cc4ff', s = .35) { const g = new THREE.Group(); const m = mesh(new THREE.SphereGeometry(s, 24, 18), new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .05, transmission: 0, transparent: true, opacity: .85, envMap: ENV, envMapIntensity: 1.5, clearcoat: 1 })); const pun = mesh(new THREE.ConeGeometry(s * .72, s * 1.2, 24), m.material, 0, s * .85, 0); g.add(m); g.add(pun); return g; }
export function lavanda(n = 7) { const g = new THREE.Group(); const tallo = M.std('#5f8f4e', .7); const flor = M.std('#8a5cc9', .6); for (let i = 0; i < n; i++) { const r = new THREE.Group(); r.add(mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 6), tallo, 0, .8, 0)); for (let j = 0; j < 9; j++) r.add(mesh(new THREE.SphereGeometry(.07, 8, 8), flor, Math.sin(j * 2.3) * .05, 1.2 + j * .06, Math.cos(j * 2.3) * .05)); r.rotation.z = (i - n / 2) * .09; r.rotation.y = i; g.add(r); } return g; }
export function manzanilla(s = 1) { const g = new THREE.Group(); const pet = M.std('#ffffff', .6); for (let i = 0; i < 14; i++) { const p = mesh(new THREE.CapsuleGeometry(.06, .26, 4, 8), pet, 0, 0, 0); const a = i / 14 * Math.PI * 2; p.position.set(Math.cos(a) * .24, Math.sin(a) * .24, 0); p.rotation.z = a - Math.PI / 2; g.add(p); } g.add(mesh(new THREE.SphereGeometry(.15, 16, 12), M.std('#f5c22e', .6))); g.scale.setScalar(s); return g; }
export function hoja(c = '#3f9a4b', s = 1) { const sh = new THREE.Shape(); sh.moveTo(0, -.5); sh.quadraticCurveTo(.35, 0, 0, .5); sh.quadraticCurveTo(-.35, 0, 0, -.5); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), M.std(c, .55)); m.scale.setScalar(s); return m; }
export function caja(c = '#c98b4f', o = {}) { const g = new THREE.Group(); const cuerpo = mesh(rbox(1.8, 1.3, 1.8, .06), M.std(c, .8), 0, .65, 0); g.add(cuerpo); const tapa = new THREE.Group(); tapa.position.set(0, 1.3, -.9); const tm = mesh(rbox(1.9, .22, 1.9, .06), M.std(o.tapa || c, .8), 0, .1, .9); tapa.add(tm); g.add(tapa);
  if (o.cinta) { const cm = M.std(o.cinta, .4); g.add(mesh(new THREE.BoxGeometry(.25, 1.32, 1.82), cm, 0, .65, 0)); g.add(mesh(new THREE.BoxGeometry(1.82, 1.32, .25), cm, 0, .65, 0)); tm.add(mesh(new THREE.BoxGeometry(.27, .24, 1.92), cm)); const lazo = new THREE.Group(); lazo.position.set(0, .2, 0); [-1, 1].forEach(s => { const t = mesh(new THREE.TorusGeometry(.22, .07, 10, 20), cm, s * .22, .12, 0); t.rotation.y = Math.PI / 2; t.scale.set(1, 1, 1.3); lazo.add(t); }); tm.add(lazo); }
  g.userData = { tapa }; return g; }
export function celular(o = {}) { const g = new THREE.Group(); const cuerpo = mesh(rbox(1.9, 3.9, .18, .2), M.std('#15151a', .25, .6), 0, 0, 0); g.add(cuerpo);
  const tex = canvasTex(540, 1110, o.dibujar || ((c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); }));
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 3.62), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); pant.position.z = .095; g.add(pant); g.userData = { tex }; return g; }
export function pedestal(c = PAL.acento) { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(1.7, 1.85, .45, 6), M.std('#15181c', .3, .4), 0, .22, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.78, .03, 8, 6), M.neon(c)); ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.y = .46; g.add(ring);
  const g2 = glow(c, 5, .35); g2.position.y = .5; g.add(g2); const ring2 = ring.clone(); ring2.position.y = .02; ring2.scale.setScalar(1.05); g.add(ring2); return g; }
export function relojArena(o = {}) { const g = new THREE.Group(); const mad = M.std('#7a4b2a', .55); g.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, .2, 32), mad, 0, 0, 0)); g.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, .2, 32), mad, 0, 3.2, 0));
  [-1, 1].forEach(s => [-1, 1].forEach(z => g.add(mesh(new THREE.CylinderGeometry(.06, .06, 3.1, 10), mad, s * .9, 1.6, z * .5))));
  const pts = []; for (let i = 0; i <= 20; i++) { const y = i / 20; const rr2 = .12 + .68 * Math.pow(Math.abs(y - .5) * 2, .9); pts.push(new THREE.Vector2(rr2, y * 3)); }
  const vid = mesh(new THREE.LatheGeometry(pts, 40), M.vidrio(), 0, .1, 0); g.add(vid);
  const arenaM = M.std(o.color || '#ff9a3d', .8, 0, o.color || '#ff9a3d');
  const arriba = mesh(new THREE.ConeGeometry(.7, 1, 32), arenaM, 0, 2.2, 0); arriba.rotation.x = Math.PI; g.add(arriba);
  const abajo = mesh(new THREE.ConeGeometry(.75, .6, 32), arenaM, 0, .45, 0); g.add(abajo);
  const chorro = mesh(new THREE.CylinderGeometry(.025, .025, 1.3, 8), arenaM, 0, 1.25, 0); g.add(chorro); const gl = glow(o.color || '#ff9a3d', 3, .5); gl.position.y = 1.6; g.add(gl);
  g.userData = { arriba, abajo, chorro }; return g; }
export function animReloj(r, k) { const u = r.userData; u.arriba.scale.set(1 - k * .7, 1 - k * .75, 1 - k * .7); u.arriba.position.y = 2.2 + k * .3; u.abajo.scale.set(.5 + k * .6, .4 + k * .9, .5 + k * .6); u.abajo.position.y = .2 + .25 * (.4 + k * .9); }
export function moto(c = '#2e7d46') { const g = new THREE.Group(); const neg = M.std('#1a1a1a', .5);
  [-1, 1].forEach(s => { g.add(mesh(new THREE.TorusGeometry(.45, .14, 12, 28), neg, s * 1.1, .5, 0)); const eje = mesh(new THREE.CylinderGeometry(.12, .12, .32, 16), M.std('#aaa', .3, 1), s * 1.1, .5, 0); eje.rotation.x = Math.PI / 2; g.add(eje); });
  g.add(mesh(rbox(1.6, .5, .6, .2), M.std(c, .4), 0, 1.0, 0)); g.add(mesh(rbox(.9, .9, .9, .1), M.std('#f2c14e', .7), -.9, 1.6, 0));
  const man = mesh(new THREE.CylinderGeometry(.05, .05, .9, 8), neg, .95, 1.4, 0); man.rotation.z = -.4; g.add(man); g.add(mesh(rbox(.2, .08, .9, .03), neg, 1.15, 1.8, 0));
  return g; }
export function casa(o = {}) { const g = new THREE.Group(); g.add(mesh(rbox(4, 3, 2.5, .05), M.std(o.pared || '#e9dccb', .9), 0, 1.5, -1.3)); const techo = mesh(new THREE.ConeGeometry(3.1, 1.4, 4), M.std(o.techo || '#b5523b', .8), 0, 3.7, -1.3); techo.rotation.y = Math.PI / 4; techo.scale.z = .7; g.add(techo);
  const puerta = new THREE.Group(); puerta.position.set(-.6, 0, 0); const pm = mesh(rbox(1.2, 2.1, .1, .03), M.std(o.puerta || '#2e5d4b', .6), .6, 1.05, 0); puerta.add(pm); puerta.add(mesh(new THREE.SphereGeometry(.06, 10, 10), M.oro(), 1.05, 1.05, .08)); g.add(puerta);
  g.add(mesh(rbox(.9, .8, .1, .03), M.std('#bfe3f5', .1, .2), 1.4, 1.9, .02)); g.userData = { puerta }; return g; }
// texto 3D extruido (números grandes, palabras cortas)
export function texto3D(txt, o = {}) { const geo = new TextGeometry(String(txt), { font: FONT3D, size: o.size || 1.6, depth: o.depth || .35, curveSegments: 6, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 3 }); geo.center();
  const m = mesh(geo, o.mat || new THREE.MeshStandardMaterial({ color: col(o.color || PAL.acento), roughness: .25, metalness: .3, envMap: ENV, envMapIntensity: 1.2, emissive: col(o.color || PAL.acento), emissiveIntensity: .25 })); return m; }
// cartel plano con texto (canvas)
export function cartel(lines, o = {}) { const w = o.w || 1024, h = o.h || 512; const tex = canvasTex(w, h, (c) => { if (o.fondo !== null) { c.fillStyle = o.fondo || 'rgba(255,255,255,.95)'; rr(c, 6, 6, w - 12, h - 12, o.radio ?? 50); c.fill(); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; const n = lines.length; lines.forEach((L, i) => { c.fillStyle = L.color || o.color || '#111'; c.font = `${L.peso || 800} ${L.size || 110}px P`; c.fillText(L.t, w / 2, h / 2 + (i - (n - 1) / 2) * (L.size || 110) * 1.12); }); });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(o.ancho || 4, (o.ancho || 4) * h / w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide })); return p; }

// ---------- escenarios (fondos con decorado) ----------
export function escenario(sc, tipo) {
  const g = new THREE.Group(); sc.add(g);
  if (tipo === 'baño') { const azu = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d7ebe6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8d2cc'; c.lineWidth = 6; for (let i = 0; i <= w; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }); azu.wrapS = azu.wrapT = THREE.RepeatWrapping; azu.repeat.set(4, 4);
    const pared = mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: azu, roughness: .4, envMap: ENV, envMapIntensity: .3 }), 0, 5, -4); g.add(pared);
    const esp = mesh(rbox(3, 3.6, .08, .3), M.std('#e8f4f8', .02, .9), 2.6, 5, -3.9); g.add(esp); g.add(mesh(rbox(4, .3, 1.4, .05), M.std('#f4f1ec', .5), -2.5, 2.4, -3.3)); g.add(mesh(new THREE.TorusGeometry(.6, .05, 8, 24, Math.PI), M.oro(), -4.5, 5.2, -3.9)); }
  if (tipo === 'gimnasio') { const pared = mesh(new THREE.PlaneGeometry(16, 12), M.std('#2a2f3a', .9), 0, 5, -4); g.add(pared); for (let i = 0; i < 4; i++) { const m = new THREE.Group(); m.add(mesh(new THREE.CylinderGeometry(.06, .06, 1.6, 8), M.std('#888', .3, 1))); [-1, 1].forEach(s => m.add(mesh(new THREE.CylinderGeometry(.32, .32, .25, 20), M.std('#111', .5), 0, s * .7, 0))); m.rotation.z = Math.PI / 2; m.position.set(-3 + i * 2, 2.6, -3.4); g.add(m); }
    g.add(mesh(rbox(9, .2, .9, .05), M.std('#555', .5, .6), 0, 2.2, -3.4)); }
  if (tipo === 'oficina') { g.add(mesh(new THREE.PlaneGeometry(16, 12), M.std('#e9e2d6', .95), 0, 5, -4)); g.add(mesh(rbox(5, .15, 2, .05), M.std('#8a6648', .6), 0, 1.6, -1)); const mon = mesh(rbox(2.4, 1.5, .1, .05), M.std('#111', .3), 0, 2.6, -1.6); g.add(mon);
    const vent = mesh(new THREE.PlaneGeometry(3.5, 3), M.neon('#bfe6f7'), -3.8, 5, -3.95); g.add(vent); }
  if (tipo === 'habitacion') { g.add(mesh(new THREE.PlaneGeometry(16, 12), M.std('#2b2f4a', .95), 0, 5, -4)); const v = mesh(new THREE.PlaneGeometry(2.6, 3.2), M.neon('#16203f'), 3, 5.4, -3.95); g.add(v); const luna = mesh(new THREE.CircleGeometry(.5, 32), M.neon('#ffe9b0'), 3.4, 6, -3.9); g.add(luna); const gl = glow('#ffe9b0', 3, .4); gl.position.set(3.4, 6, -3.8); g.add(gl); }
  if (tipo === 'calle') { for (let i = 0; i < 6; i++) { const hgt = 4 + (i * 37 % 5); const ed = mesh(rbox(2.2, hgt, 2, .05), M.std(['#e7c8a0', '#c9d8c5', '#e8b9a6', '#cfd6e8'][i % 4], .9), -6 + i * 2.4, hgt / 2, -5); g.add(ed); for (let f = 0; f < hgt - 1; f++) ed.add(mesh(new THREE.PlaneGeometry(1.4, .5), M.neon('#ffe9b0'), 0, -hgt / 2 + 1 + f, 1.01)); } }
  if (tipo === 'cocina') { g.add(mesh(new THREE.PlaneGeometry(16, 12), M.std('#f3ece0', .9), 0, 5, -4)); g.add(mesh(rbox(10, 1.6, 1.6, .05), M.std('#3f6b5a', .6), 0, .8, -3)); g.add(mesh(rbox(10, .12, 1.7, .03), M.std('#f8f8f8', .3), 0, 1.66, -3)); for (let i = 0; i < 3; i++) g.add(mesh(rbox(1.8, 1.2, .6, .05), M.std('#3f6b5a', .6), -3 + i * 3, 5.5, -3.6)); }
  if (tipo === 'invernadero') { // (2026-11-22) invernadero de vidrio: paneles con marco blanco, luz verde, matas en materas, enredadera arriba y mesón de madera
    g.add(mesh(new THREE.PlaneGeometry(16, 12), M.neon('#cfe9d4'), 0, 5, -4.2)); const marco = M.std('#f4f4ef', .4, .2);
    for (let i = -4; i <= 4; i++) g.add(mesh(rbox(.1, 12, .1, .02), marco, i * 1.8, 5, -4.05)); for (let j = 0; j < 5; j++) g.add(mesh(rbox(16, .1, .1, .02), marco, 0, 1.2 + j * 2.2, -4.05));
    for (let j = 0; j < 4; j++) { const sol = glow('#fff6c8', 5, .22); sol.position.set(-4 + j * 2.7, 7.5, -3.9); g.add(sol); }
    g.add(mesh(rbox(10, .22, 1.6, .05), M.std('#8a5a36', .7), 0, 1.5, -3.1)); [-4.4, 4.4].forEach(x => g.add(mesh(rbox(.18, 1.5, 1.4, .04), M.std('#6e4628', .7), x, .75, -3.1)));
    const verdes = ['#3f8f46', '#5fae4f', '#2e7a3e', '#78c06a']; for (let i = 0; i < 6; i++) { const x = -4 + i * 1.6; const mat = mesh(new THREE.CylinderGeometry(.32, .24, .5, 16), M.std(i % 2 ? '#c8693f' : '#b85a33', .8), x, 1.86, -3.2); g.add(mat);
      for (let k = 0; k < 5; k++) g.add(mesh(new THREE.SphereGeometry(.28 + (k % 2) * .08, 12, 10), M.std(verdes[(i + k) % 4], .7), x + Math.sin(k * 2.3) * .3, 2.35 + (k % 3) * .22, -3.2 + Math.cos(k * 2.3) * .2)); }
    for (let i = 0; i < 14; i++) { const h = hoja(verdes[i % 4], .5); h.position.set(-6 + i * .95, 9.2 - Math.abs(Math.sin(i * 1.7)) * 1.4, -3.8); h.rotation.set(.2, 0, Math.PI + Math.sin(i) * .6); g.add(h); } }
  if (tipo === 'bus') escenarioBus(g); // (2026-11-23)
  if (tipo === 'cancha') escenarioCancha(g); // (2026-12-05) estadio de noche
  return g;
}

// ---------- capa de edición (HTML) ----------
const OV = document.getElementById('ov');
export function el(tag, cls, parent = OV, html = '') { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e; }
export function capa() { const d = el('div', 'capa'); return d; }
export function proyectar(obj, cam, off = [0, 0, 0]) { const v = new THREE.Vector3(); obj.getWorldPosition(v); v.x += off[0]; v.y += off[1]; v.z += off[2]; v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
// etiqueta con línea (tipo "Claude" del reel): ancla = objeto 3D
export function etiqueta(cp, texto, o = {}) { const e = el('div', 'tag ' + (o.cls || ''), cp, texto); const ln = el('div', 'tagln', cp); return { e, ln, set(x, y, ax, ay, k) { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.opacity = k; e.style.transform = `translate(-50%,-50%) scale(${.6 + .4 * back(k)})`; const dx = ax - x, dy = ay - y, L = Math.hypot(dx, dy); ln.style.left = x + 'px'; ln.style.top = y + 'px'; ln.style.width = L * k + 'px'; ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; ln.style.opacity = k; } }; }
export function sticker(cp, texto, o = {}) { const e = el('div', 'sticker ' + (o.cls || ''), cp, texto); e.style.left = (o.x ?? 540) + 'px'; e.style.top = (o.y ?? 1200) + 'px'; return { e, set(k, rot = o.rot ?? -6) { const s = k <= 0 ? 0 : (k < 1 ? 2.2 - 1.2 * back(k) : 1); e.style.opacity = clamp(k * 3); e.style.transform = `translate(-50%,-50%) rotate(${rot}deg) scale(${s})`; } }; }
export function chip(cp, html, x, y, cls = '') { const e = el('div', 'chip ' + cls, cp, html); e.style.left = x + 'px'; e.style.top = y + 'px'; return { e, set(k, dy = 0) { e.style.opacity = clamp(k); e.style.transform = `translate(-50%,-50%) translateY(${(1 - eout(k)) * 40 + dy}px) scale(${.85 + .15 * eout(k)})`; } }; }

// ---------- PLANTILLAS ----------
// Cada plantilla: (p, ctx) => { sc, cam, upd(t,d), cp }  · t = tiempo local de la escena, d = duración
export const PLANTILLAS = {};
const def = (n, f) => PLANTILLAS[n] = f;

// 1. GANCHO: título gigante desde el cuadro 0 + héroe (frasco | persona | aerosol | reloj | nube)
def('gancho', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa();
  const heroe = crearHeroe(p.heroe || 'frasco', p); sc.add(heroe.obj); heroe.obj.position.x = 0; heroe.obj.position.z = 0;
  const t1 = el('div', 'titulo', cp, p.titulo || ''); const t2 = p.sub ? el('div', 'subtitulo', cp, p.sub) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.0, 14], [0, 2.2, 11.5], [0, 1.3, 0]); heroe.anim(t, d);
    t1.style.transform = `translate(-50%,0) scale(${1 + .04 * Math.sin(t * 3)})`; t1.style.opacity = 1; if (t2) { const k = win(t, .4, .8); t2.style.opacity = k; t2.style.transform = `translate(-50%,${(1 - eout(k)) * 30}px)`; } } };
});
// 2. VERSUS: dos personajes cara a cara con etiquetas (A vs B)
def('versus', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa();
  const A = crearHeroe(p.a || 'frasco', { ...p, aroma: p.aromaA || p.aroma }), B = crearHeroe(p.b || 'aerosol', { ...p, aroma: p.aromaB || 'citronela' });
  A.obj.position.set(-1.32, p.yA ?? 0, 0); B.obj.position.set(1.32, p.yB ?? 0, 0); A.obj.scale.setScalar(.76); B.obj.scale.setScalar(.76); cam.userData.off = .45; A.obj.rotation.y = .35; B.obj.rotation.y = -.35; sc.add(A.obj); sc.add(B.obj);
  const gA = glow(p.colorA || PAL.acento, 4.5, .35); gA.position.set(-1.9, 1.3, -.8); sc.add(gA); const gB = glow(p.colorB || '#ff5a5a', 4.5, .35); gB.position.set(1.9, 1.3, -.8); sc.add(gB);
  const vs = texto3D('VS', { size: .9, color: '#ffffff' }); vs.position.set(0, 1.3, -1.5); sc.add(vs);
  const eA = etiqueta(cp, p.etA || 'EcoVital', { cls: 'a' }), eB = etiqueta(cp, p.etB || 'Con aluminio', { cls: 'b' });
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.2, 13], [0, 2.0, 11.2], [0, 1.6, 0]); A.anim(t, d); B.anim(t + 1, d);
    vs.rotation.y = Math.sin(t * 2) * .3; vs.scale.setScalar(back(win(t, .1, .5)));
    cam.updateMatrixWorld(); const [ax, ay] = proyectar(A.obj, cam, [0, p.etY ?? 2.15, 0]), [bx, by] = proyectar(B.obj, cam, [0, p.etY ?? 2.15, 0]);
    eA.set(Math.max(200, ax - 30), ay - 120, ax, ay, win(t, .3, .6)); eB.set(Math.min(880, bx + 30), by - 120, bx, by, win(t, .5, .8)); } };
});
// 3. PEDESTAL: héroe girando en pedestal con neón + chips de beneficios que aparecen
def('pedestal', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const ped = pedestal(p.color || PAL.acento); sc.add(ped); const H = crearHeroe(p.heroe || 'frasco', p); H.obj.position.y = .46; sc.add(H.obj);
  const chips = (p.chips || []).map((c, i) => chip(cp, c, i % 2 ? 750 : 330, 1460 + Math.floor(i / 2) * 100 + (i % 2) * 60));
  return { sc, cam, cp, upd(t, d) { E.tick(t); const a = t * .5; cam.position.set(Math.sin(a) * 11, 3.2, Math.cos(a) * 11); cam.lookAt(0, 2.4, 0); H.anim(t, d); H.obj.lookAt(cam.position.x, H.obj.position.y, cam.position.z);
    chips.forEach((c, i) => c.set(win(t, .3 + i * (d - .8) / Math.max(1, chips.length), .6 + i * (d - .8) / Math.max(1, chips.length)), Math.sin(t * 2 + i) * 6)); } };
});
// 4. PERSONA en un escenario haciendo una acción (+ gotas de sudor / nube de olor / frasco en mano)
def('persona', (p) => {
  const E = estudio({ fogNear: 18, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); const esc = escenario(sc, p.escenario || 'baño');
  const pe = persona(p.persona || {}); sc.add(pe); cam.userData.off = .35;
  const extras = [];
  if (p.sudor) for (let i = 0; i < 5; i++) { const g = gota('#7fd1ff', .1); sc.add(g); extras.push({ g, i, tipo: 'sudor' }); }
  if (p.olor) { const n = nubeOlor(); n.scale.setScalar(.6); sc.add(n); extras.push({ g: n, tipo: 'olor' }); }
  let fr = null; if (p.frasco) { fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.36); sc.add(fr); }
  let ob = null; if (p.objeto && OBJETOS[p.objeto]) { ob = OBJETOS[p.objeto](p); const q = p.objetoPos || [2.6, 1.4, -1.5]; ob.position.set(...q); ob.scale.setScalar(p.objetoEscala || 1); sc.add(ob); } // (2026-11-19) objeto de OBJETOS junto a la persona (árbol, etc.)
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1350, cls: p.stickerCls || '' }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const z0 = p.zoom === 'out' ? 8 : 11, z1 = p.zoom === 'out' ? 11 : 8.6;
    camara(cam, t, 0, d, [p.lado || 0, 2.6, z0], [(p.lado || 0) * .4, 2.5, z1], [0, 1.9, 0]);
    animPersona(pe, t, { accion: p.accion || 'hablar', k: eout(win(t, 0, .5)), hablar: p.hablar ?? .6 }); if (fr) { pe.updateMatrixWorld(true); const v = new THREE.Vector3(); pe.userData.brazos[0].mano.getWorldPosition(v); fr.position.set(v.x, v.y - .05, v.z + .15); fr.rotation.y = .5; animFrasco(fr, t, { expr: 'feliz', bob: 0 }); }
    extras.forEach(x => { if (x.tipo === 'sudor') { const ph = (t * .9 + x.i / 5) % 1; x.g.position.set(.9 + Math.sin(x.i) * .3, 2.9 - ph * 1.2, .4); x.g.scale.setScalar(1 - ph * .4); x.g.rotation.z = Math.PI; } if (x.tipo === 'olor') { x.g.position.set(1.3 + Math.sin(t * 2) * .1, 2.6 + Math.sin(t * 1.5) * .15, .3); x.g.rotation.z = Math.sin(t * 2) * .1; } });
    if (ob) { ob.userData.tick?.(t); ob.rotation.y = Math.sin(t * .4) * .15; } esc.userData.tick?.(t);
    if (st) st.set(win(t, p.stickerT ?? d * .45, (p.stickerT ?? d * .45) + .35)); } };
});
// 5. CONTADOR: número gigante 3D que cuenta (o "3 ERRORES", "5 COSAS") con anillo de pasos
def('contador', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa();
  const grupo = new THREE.Group(); sc.add(grupo); grupo.position.y = 2.3; let num = texto3D(p.desde ?? p.numero ?? 3, { size: p.size || 2.6, depth: .6 }); grupo.add(num);
  const anillo = new THREE.Mesh(new THREE.TorusGeometry(2.0, .04, 8, 80), M.neon(PAL.acento)); grupo.add(anillo); const gl = glow(PAL.acento, 7, .3); grupo.add(gl);
  const pal = p.palabra ? el('div', 'palabraGig', cp, p.palabra) : null; const et = p.etiqueta ? sticker(cp, p.etiqueta, { y: p.palabra ? 1650 : 1500, x: 540, rot: -6 }) : null;
  let ultimo = null; const cache = {};
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.4, 15], [0, 2.4, 12.5], [0, 2.1, 0]);
    if (p.hasta !== undefined) { const v = Math.round(lerp(p.desde || 0, p.hasta, eout(win(t, .1, d * .7)))); if (v !== ultimo) { grupo.remove(num); num = cache[v] || (cache[v] = texto3D(p.prefijo ? p.prefijo + v + (p.sufijo || '') : v + (p.sufijo || ''), { size: 2.2, depth: .5 })); grupo.add(num); ultimo = v; } }
    const k = back(win(t, 0, .45)); num.scale.setScalar(Math.max(.01, k)); num.rotation.y = Math.sin(t * 1.5) * .25; anillo.rotation.z = t * .6; anillo.scale.setScalar(.8 + .2 * eout(win(t, 0, .6)));
    if (pal) { const kk = win(t, .25, .6); pal.style.opacity = kk; pal.style.transform = `translate(-50%,0) scale(${.7 + .3 * back(kk)})`; } if (et) et.set(win(t, .5, .85)); } };
});
// 6. PASO: tarjeta de paso N (contador arriba lo maneja el guion) + héroe + título del paso + icono
def('paso', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const H = crearHeroe(p.heroe || 'frasco', p); sc.add(H.obj); H.obj.position.set(p.heroeX ?? 1.3, p.heroeY ?? (OBJETOS[p.heroe] ? 1.4 : 0), 0); H.obj.rotation.y = -.3; // (2026-11-26) objetos de OBJETOS ya no quedan enterrados en el piso
  const n = texto3D(p.n || 1, { size: 1.9, depth: .5 }); n.position.set(-1.5, 2.0, -.5); sc.add(n);
  const tt = el('div', 'pasoTit', cp, p.titulo || '');
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [-1.5, 2.4, 13.5], [.4, 2.2, 11.5], [0, 1.6, 0]); H.anim(t, d); n.rotation.y = .3 + Math.sin(t * 1.4) * .15; n.scale.setScalar(Math.max(.01, back(win(t, 0, .4))));
    const k = win(t, .25, .6); tt.style.opacity = k; tt.style.transform = `translate(-50%,0) translateX(${(1 - eout(k)) * -80}px)`; } };
});
// 7. SPLIT antes/después: dos personas, izquierda gris/triste, derecha color/feliz
def('split', (p) => {
  const E = estudio({ fogNear: 20, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa();
  const izq = persona({ ...(p.persona || {}), ropa: '#6b7280' }), der = persona({ ...(p.persona || {}), ropa: p.ropaDer || PAL.acento });
  izq.position.set(-2.3, 0, 0); der.position.set(2.3, 0, 0); sc.add(izq); sc.add(der); cam.userData.off = .4;
  const linea = new THREE.Mesh(new THREE.PlaneGeometry(.06, 12), M.neon('#ffffff')); linea.position.set(0, 3, .5); sc.add(linea);
  const n = nubeOlor(); n.scale.setScalar(.5); sc.add(n); let fr = null; if (p.frasco !== false) { fr = frasco({ aroma: p.aroma, escala: .55 }); fr.position.set(3.7, 0, .6); fr.rotation.y = -.5; sc.add(fr); }
  const lA = el('div', 'splitLbl izq', cp, p.antes || 'ANTES'), lB = el('div', 'splitLbl der', cp, p.despues || 'DESPUÉS');
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.7, 17.5], [0, 2.6, 15.5], [0, 2.0, 0]);
    animPersona(izq, t, { accion: p.accionIzq || 'asco', k: eout(win(t, 0, .5)), hablar: 0 }); animPersona(der, t, { accion: p.accionDer || 'celebrar', k: 1, fase: 2 });
    n.position.set(-1.2, 2.7 + Math.sin(t * 2) * .1, .4); if (fr) animFrasco(fr, t, { expr: 'feliz', salto: .4 }); const k = win(t, .1, .4); lA.style.opacity = k; lB.style.opacity = win(t, .3, .6); linea.scale.y = eout(win(t, 0, .4)); } };
});
// 8. CELULAR: teléfono 3D flotando con pantalla dibujada (chat, comentarios, pedido) — p.pantalla = 'chat' | 'comentarios' | 'pedido'
def('celular', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const cel = celular({ dibujar: PANTALLAS[p.pantalla || 'chat'](p) }); cel.position.set(0, 2.6, 0); sc.add(cel); const gl = glow(PAL.acento, 6, .25); gl.position.set(0, 2.6, -1); sc.add(gl);
  let pe = null; if (p.persona) { pe = persona(p.persona); pe.position.set(-2.6, 0, -1.2); pe.rotation.y = .5; sc.add(pe); }
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [.9, 2.8, 11], [.25, 2.7, 9.4], [.2, 2.5, 0]); cel.rotation.y = -.25 + Math.sin(t * .8) * .08; cel.rotation.x = -.05; cel.position.y = 2.6 + Math.sin(t * 1.6) * .06;
    redraw(cel.userData.tex, t / d, t); if (pe) animPersona(pe, t, { accion: p.accion || 'sorpresa', k: eout(win(t, 0, .5)) }); } };
});
// 9. RELOJ: reloj de arena (urgencia / tiempo) + calendario o texto
def('reloj', (p) => {
  const E = estudio({ halo: p.color || '#ff9a3d' }); const sc = E.sc, cam = E.cam; const cp = capa();
  const r = relojArena({ color: p.color || PAL.acento }); sc.add(r); const lb = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null; const st = p.sticker ? sticker(cp, p.sticker, { x: 760, y: 760, rot: 8 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.2, 12.5], [0, 2, 10.5], [0, 1.6, 0]); r.rotation.y = t * .25; animReloj(r, clamp((p.k0 ?? .2) + (t / d) * .5));
    if (lb) { const [x, y] = proyectar(r, cam, [-1, 1.6, 0]); lb.set(x - 130, y - 40, x, y, win(t, .3, .6)); } if (st) st.set(win(t, .5, .8)); } };
});
// 10. REGALO: caja de regalo se abre y sale el frasco con confeti
def('regalo', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const cj = caja(p.color || '#c0392b', { cinta: p.cinta || '#f2c14e' }); sc.add(cj); const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.75); sc.add(fr);
  const conf = []; for (let i = 0; i < 40; i++) { const m = mesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ color: col([PAL.acento, PAL.acento2, '#ff6b9a', '#ffffff'][i % 4]), side: THREE.DoubleSide }), 0, 0, 0); m.userData = { a: Math.random() * Math.PI * 2, v: 2 + Math.random() * 3, r: Math.random() }; sc.add(m); conf.push(m); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: 1380 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 3.4, 13], [0, 3, 10.8], [0, 1.5, 0]); const ab = win(t, d * .25, d * .25 + .5);
    cj.userData.tapa.rotation.x = -2.2 * back(ab); cj.position.y = Math.sin(t * 20) * .03 * (1 - ab); fr.position.y = .2 + 1.4 * back(win(t, d * .3, d * .3 + .6)); fr.rotation.y = t; animFrasco(fr, t, { expr: 'feliz', brazosArriba: ab > .8 });
    const tc = t - d * .3; conf.forEach(m => { const u = m.userData; if (tc < 0) { m.visible = false; return; } m.visible = true; m.position.set(Math.cos(u.a) * u.v * tc * .6, 2 + u.v * tc - 2.4 * tc * tc, Math.sin(u.a) * u.v * tc * .4); m.rotation.set(tc * 5 * u.r, tc * 7, tc * 3); });
    if (st) st.set(win(t, d * .55, d * .55 + .35)); } };
});
// 11. ENTREGA: domiciliario en moto llega a la casa; sticker "PAGAS AL RECIBIR"
def('entrega', (p) => {
  const E = estudio({ fogNear: 20, fogFar: 45 }); const sc = E.sc, cam = E.cam; const cp = capa();
  cam.userData.off = .5; const cs = casa({}); cs.position.set(-1.5, 0, -1.5); sc.add(cs); const mt = moto(PAL.acento); sc.add(mt); const rep = persona({ ropa: '#f2c14e', tono: 3, peinado: 'corto', pelo: '#e04b3b' }); rep.scale.setScalar(.7); sc.add(rep);
  const cl = persona(p.cliente || { ropa: '#7c3aed', peinado: 'largo', tono: 1 }); cl.scale.setScalar(.75); cl.position.set(-1.6, 0, -.6); sc.add(cl);
  const st = sticker(cp, p.sticker || 'PAGAS AL RECIBIR', { y: 1330, cls: 'grande' });
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [3, 3.6, 16], [1.2, 3.2, 13.5], [0, 1.8, 0]); const k = eout(win(t, 0, d * .45)); mt.position.set(lerp(7, 1.8, k), 0, .8); mt.rotation.y = 0; rep.position.set(mt.position.x, .5, .8);
    animPersona(rep, t, { accion: k > .95 ? 'señalar' : 'idle' }); cs.userData.puerta.rotation.y = -1.3 * eout(win(t, d * .35, d * .55)); animPersona(cl, t, { accion: t > d * .55 ? 'celebrar' : 'idle', fase: 1 }); st.set(win(t, d * .55, d * .55 + .35)); } };
});
// 12. COMENTARIO (cierre/CTA): barra de comentario que escribe la palabra clave + héroe pequeño
def('comentario', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const H = crearHeroe(p.heroe || 'frasco', p); sc.add(H.obj); H.obj.position.x = 0; H.obj.position.z = 0; cam.userData.off = -.2;
  const bar = el('div', 'combar', cp, `<div class="av"></div><div class="txt"></div><div class="send">➤</div>`); const tx = bar.querySelector('.txt'); const pal = p.palabra || 'LAVANDA';
  const pre = p.encima ? el('div', 'comentaEncima', cp, p.encima) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.6, 12.5], [0, 2.4, 10.5], [0, 1.0, 0]); H.anim(t, d);
    const kb = win(t, 0, .35); bar.style.opacity = kb; bar.style.transform = `translate(-50%,-50%) scale(${.8 + .2 * back(kb)})`; const n = Math.floor(clamp((t - .4) / (d * .5)) * pal.length); tx.innerHTML = pal.slice(0, n) + '<span class="cur">|</span>';
    if (pre) pre.style.opacity = win(t, .1, .4); } };
});
// 13. INGREDIENTES: botánicos orbitando alrededor del frasco (lavanda, manzanilla, hojas)
def('ingredientes', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa();
  const fr = frasco({ aroma: p.aroma }); sc.add(fr); const orb = new THREE.Group(); orb.position.y = 1.4; sc.add(orb);
  const lista = p.aroma === 'citronela' ? ['hoja', 'hoja2', 'hoja', 'hoja2', 'gota'] : ['lav', 'man', 'lav', 'man', 'gota'];
  lista.forEach((k, i) => { let o; if (k === 'lav') { o = lavanda(3); o.scale.setScalar(.6); } else if (k === 'man') o = manzanilla(1.1); else if (k === 'hoja') o = hoja('#3f9a4b', 1.1); else if (k === 'hoja2') o = hoja('#9bcf53', .9); else o = gota('#ffe08a', .2); const a = i / lista.length * Math.PI * 2; o.userData.a = a; orb.add(o); });
  const labs = (p.chips || []).map((c, i) => chip(cp, c, i % 2 ? 770 : 310, 1450 + Math.floor(i / 2) * 100));
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 3.0, 13], [0, 2.4, 11], [0, 1.3, 0]); animFrasco(fr, t, { expr: 'feliz' }); fr.rotation.y = Math.sin(t * .7) * .3;
    orb.children.forEach((o, i) => { const a = o.userData.a + t * .9; o.position.set(Math.cos(a) * 3.1, Math.sin(a * 2) * .6 + .6, Math.sin(a) * 2.3); o.rotation.set(t + i, t * 1.3, i); o.scale.setScalar(1.6); });
    labs.forEach((c, i) => c.set(win(t, .3 + i * .45, .65 + i * .45))); } };
});
// 14. SELLO: MITO / REALIDAD / VERDAD que cae sobre la escena con un objeto
def('sello', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa(); const H = crearHeroe(p.heroe || 'nube', p); sc.add(H.obj);
  const st = sticker(cp, p.texto || 'MITO', { y: 1150, cls: (p.tipo || 'mito') + ' sello', rot: -12 }); const fr = p.frase ? el('div', 'fraseSello', cp, p.frase) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 2.4, 13], [0, 2.2, 11], [0, 1.6, 0]); H.anim(t, d); const k = win(t, d * .35, d * .35 + .3); st.set(k); if (k > 0 && k < 1) cam.position.x += Math.sin(t * 80) * .06 * (1 - k); if (fr) fr.style.opacity = win(t, .1, .4); } };
});
// 15. DATO: objeto libre del dato curioso (frutas, plantas, cuerpo…) — p.objeto = nombre en OBJETOS o 'custom' con p.js
def('dato', (p) => {
  const E = estudio({ rejilla: !!p.rejilla }); const sc = E.sc, cam = E.cam; const cp = capa();
  const o = (OBJETOS[p.objeto] || OBJETOS.hoja)(p); sc.add(o); o.position.y = p.y ?? 1.6; const ped = p.pedestal ? pedestal() : null; if (ped) sc.add(ped);
  const big = p.grande ? el('div', 'palabraGig', cp, p.grande) : null; const lab = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null;
  const chips = (p.chips || []).map((c, i) => chip(cp, c, 540, 1200 + i * 120));
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [p.cx ?? 0, 2.4, 12.5], [-(p.cx ?? 0) * .5, 2.2, 10.2], [0, 1.6, 0]); o.userData.tick?.(t); o.rotation.y = t * (p.giro ?? .6); o.position.y = (p.y ?? 1.6) + Math.sin(t * 1.8) * .1; o.scale.setScalar((p.escala || 1) * back(win(t, 0, .45)));
    if (big) { const k = win(t, .2, .5); big.style.opacity = k; big.style.transform = `translate(-50%,0) scale(${.7 + .3 * back(k)})`; } if (lab) { const [x, y] = proyectar(o, cam, [.6, .8, 0]); lab.set(x + 160, y - 170, x, y, win(t, .4, .7)); } chips.forEach((c, i) => c.set(win(t, .5 + i * .4, .8 + i * .4))); } };
});
// 16. QUIZ (mejora 2026-11-17): pregunta tipo encuesta de historias + 2–3 opciones que entran una por una;
// a mitad de escena se "revela" la correcta (se pinta del acento con ✓, las demás se apagan con ✗) con golpe de cámara.
// p = {pregunta (html), opciones:[...], correcta: índice, heroe, revela: segundo opcional, etiqueta}
def('quiz', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa();
  const H = crearHeroe(p.heroe || 'frasco', p); sc.add(H.obj); H.obj.position.set(0, 0, 0); cam.userData.off = .2;
  const gl = glow(PAL.acento, 6, .28); gl.position.set(0, 2, -1.5); sc.add(gl);
  const preg = el('div', 'quizPreg', cp, `<span class="qi">?</span>${p.pregunta || '¿Tú qué crees?'}`);
  const ops = (p.opciones || ['A', 'B']).map((o, i) => { const e = el('div', 'quizOp', cp, `<span class="ql">${'ABC'[i]}</span><span class="qt">${o}</span><span class="qm"></span>`); e.style.top = (1230 + i * 132) + 'px'; return e; });
  return { sc, cam, cp, upd(t, d) { E.tick(t); const rv = p.revela ?? d * .55; const kr = win(t, rv, rv + .25);
    camara(cam, t, 0, d, [0, 2.5, 13.5], [0, 2.3, 11.2], [0, 1.4, 0]); if (kr > 0 && kr < 1) { cam.position.z -= Math.sin(kr * Math.PI) * .9; cam.position.x += Math.sin(t * 70) * .05; }
    H.anim(t, d); H.obj.rotation.y = Math.sin(t * 1.2) * .35;
    const kp = win(t, 0, .3); preg.style.opacity = kp; preg.style.transform = `translate(-50%,0) scale(${.8 + .2 * back(kp)}) rotate(-1.5deg)`;
    ops.forEach((e, i) => { const k = win(t, .25 + i * .22, .55 + i * .22); const ok = i === (p.correcta ?? 0);
      e.style.opacity = kr > 0 && !ok ? 1 - .55 * kr : k; e.style.transform = `translate(-50%,0) translateX(${(1 - eout(k)) * (i % 2 ? 120 : -120)}px) scale(${kr > 0 && ok ? 1 + .08 * Math.sin(kr * Math.PI) + .04 : 1})`;
      e.classList.toggle('ok', kr > 0 && ok); e.classList.toggle('no', kr > 0 && !ok); e.querySelector('.qm').textContent = kr > 0 ? (ok ? '✓' : '✗') : ''; }); } };
});

// 17. MAPA (mejora 2026-11-18): mapa 3D de Colombia (relieve con borde neón) + pines que caen ciudad por ciudad con
// rutas que salen de un centro y se dibujan solas + nombres con etiqueta. Cierre "envíos a toda Colombia".
// p = {ciudades:[nombres de CIUDADES], centro:'Bogotá', sticker, frasco:true, aroma, titulo (html arriba)}
export const COLOMBIA = [[-71.67,12.46],[-71.1,12.1],[-71.33,11.85],[-72.2,11.1],[-72.7,10.4],[-73.0,9.3],[-72.8,8.6],[-72.45,7.9],[-72.0,7.0],[-70.9,7.05],[-70.1,6.95],[-69.4,6.1],[-67.5,6.2],[-67.6,5.4],[-67.85,4.4],[-67.3,3.4],[-67.85,2.8],[-67.2,2.3],[-66.9,1.2],[-67.6,2.0],[-68.2,1.7],[-69.8,1.7],[-69.2,1.0],[-70.05,0.6],[-70.05,-0.15],[-69.4,-1.1],[-69.95,-4.2],[-70.7,-3.8],[-72.0,-2.4],[-72.9,-2.4],[-73.6,-1.2],[-74.8,-0.2],[-75.6,0.0],[-77.4,0.4],[-78.1,0.9],[-78.85,1.45],[-78.6,2.6],[-77.4,3.9],[-77.4,5.5],[-77.5,6.6],[-77.9,7.2],[-77.4,8.7],[-76.8,8.0],[-76.8,8.9],[-76.3,9.4],[-75.6,10.3],[-74.8,11.05],[-74.2,11.25],[-73.3,11.3],[-72.9,11.55],[-72.2,12.2]];
export const CIUDADES = { 'Bogotá': [-74.07, 4.71], 'Medellín': [-75.57, 6.24], 'Cali': [-76.53, 3.45], 'Barranquilla': [-74.8, 10.96], 'Cartagena': [-75.51, 10.39], 'Bucaramanga': [-73.12, 7.12], 'Pasto': [-77.28, 1.21], 'Leticia': [-69.94, -4.2], 'Pereira': [-75.69, 4.81], 'Cúcuta': [-72.5, 7.89], 'Villavicencio': [-73.63, 4.14], 'Santa Marta': [-74.2, 11.24], 'Neiva': [-75.28, 2.93] };
const geoXY = ([lo, la], s = .3) => [(lo + 73.5) * s, (la - 4) * s];
def('mapa', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const S = p.escalaMapa || .3; const mapa = new THREE.Group(); mapa.position.set(0, .05, 0); sc.add(mapa);
  const sh = new THREE.Shape(); COLOMBIA.forEach((c, i) => { const [x, y] = geoXY(c, S); i ? sh.lineTo(x, -y) : sh.moveTo(x, -y); }); sh.closePath();
  const tierra = mesh(new THREE.ExtrudeGeometry(sh, { depth: .28, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }), M.std(p.colorMapa || '#1f3a2c', .55, .15)); tierra.rotation.x = Math.PI / 2; tierra.position.y = .33; mapa.add(tierra);
  const pts = COLOMBIA.map(c => { const [x, y] = geoXY(c, S); return new THREE.Vector3(x, .4, -y); }); pts.push(pts[0].clone());
  const borde = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), 400, .035, 6, false), M.neon(PAL.acento)); mapa.add(borde); const glB = glow(PAL.acento, 9, .22); glB.position.y = .3; mapa.add(glB);
  const lista = p.ciudades || ['Barranquilla', 'Medellín', 'Bucaramanga', 'Cali', 'Pasto', 'Leticia']; const cen = CIUDADES[p.centro || 'Bogotá'];
  let [cx, cy] = geoXY(cen, S); cy = -cy; const hub = mesh(new THREE.CylinderGeometry(.22, .22, .1, 24), M.neon(PAL.acento2), cx, .45, cy); mapa.add(hub); const hubG = glow(PAL.acento2, 1.6, .7); hubG.position.set(cx, .6, cy); mapa.add(hubG);
  const pinM = M.std(PAL.acento, .3, .1, PAL.acento);
  const pines = lista.map((n, i) => { let [x, y] = geoXY(CIUDADES[n] || cen, S); y = -y; const pin = new THREE.Group(); pin.add(mesh(new THREE.ConeGeometry(.11, .45, 16), pinM, 0, .22, 0)).children[0].rotation.x = Math.PI; pin.add(mesh(new THREE.SphereGeometry(.16, 16, 12), pinM, 0, .5, 0)); pin.add(mesh(new THREE.SphereGeometry(.06, 10, 8), M.neon('#ffffff'), 0, .5, .13)); pin.position.set(x, .42, y); mapa.add(pin);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.12, .17, 32), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .44, y); mapa.add(ring);
    const mid = new THREE.Vector3((x + cx) / 2, 1.2 + Math.hypot(x - cx, y - cy) * .35, (y + cy) / 2); const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(cx, .45, cy), mid, new THREE.Vector3(x, .45, y));
    const ruta = new THREE.Mesh(new THREE.TubeGeometry(curva, 48, .025, 6, false), new THREE.MeshBasicMaterial({ color: col(PAL.acento2), transparent: true, opacity: .9 })); mapa.add(ruta); const total = ruta.geometry.index.count;
    const et = etiqueta(cp, n, { cls: i % 2 ? 'b' : 'a' }); return { pin, ring, ruta, total, et, n }; });
  let fr = null; if (p.frasco !== false) { fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.55); fr.position.set(2.05, 0, 1.3); fr.rotation.y = -.4; fr.rotation.x = -.5; sc.add(fr); }
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: 1340, x: 420, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const a = -.08 + t * .06; const R0 = lerp(10.5, 8.6, ease(win(t, 0, d)));
    cam.position.set(Math.sin(a) * R0 * .25, lerp(11.5, 10, ease(win(t, 0, d))), lerp(6.2, 5.2, ease(win(t, 0, d)))); cam.lookAt(0, 0, -.5);
    mapa.scale.setScalar(.6 + .4 * back(win(t, 0, .5))); borde.material.color.set(PAL.acento); glB.material.opacity = .18 + .08 * Math.sin(t * 4);
    cam.updateMatrixWorld(); mapa.updateMatrixWorld(true);
    const paso = (d * .62) / Math.max(1, pines.length);
    pines.forEach((q, i) => { const t0 = .35 + i * paso; const k = win(t, t0, t0 + .35); q.pin.visible = k > 0; q.pin.position.y = .42 + (1 - back(k)) * 2.2; q.pin.scale.setScalar(Math.max(.01, k)); q.pin.rotation.y = t * 2;
      const kr = (t - t0 - .3); q.ring.visible = kr > 0; if (kr > 0) { const ph = (kr * .9) % 1; q.ring.scale.setScalar(1 + ph * 3); q.ring.material.opacity = (1 - ph) * .9; }
      q.ruta.geometry.setDrawRange(0, Math.floor(q.total * eout(win(t, t0 - .25, t0 + .25)) / 3) * 3);
      q.pin.updateMatrixWorld(true); const [x, y] = proyectar(q.pin, cam, [0, .3, 0]); const izq = x < 540; q.et.set(clamp(x + (izq ? -150 : 150), 170, 910), y - 90, x, y, win(t, t0 + .2, t0 + .45)); });
    hub.scale.setScalar(1 + .15 * Math.sin(t * 6)); if (fr) animFrasco(fr, t, { expr: 'feliz', saluda: t > d * .5, salto: t > d * .75 ? .5 : 0 });
    if (tit) { const k = win(t, 0, .3); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } if (st) st.set(win(t, d * .72, d * .72 + .3)); } };
});
// 18. LUPA (mejora 2026-11-18): "voltea el empaque": lista de ingredientes en una etiqueta + lupa 3D que la recorre y
// subraya con marcador la palabra clave. p = {lineas:[...], clave: índice de la línea a marcar, titulo, heroe:'aerosol', sticker}
def('lupa', (p) => {
  const E = estudio({}); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const lineas = p.lineas || ['INGREDIENTES:', 'Aqua, Alcohol, Parfum,', 'Aluminum Chlorohydrate,', 'Glycerin, Cyclomethicone']; const clave = p.clave ?? 2;
  const tex = canvasTex(900, 1100, (c, w, h, k = 0) => { c.fillStyle = '#f7f3ea'; rr(c, 0, 0, w, h, 40); c.fill(); c.fillStyle = '#d24b4b'; rr(c, 0, 0, w, 150, 40); c.fill(); c.fillRect(0, 100, w, 50);
    c.fillStyle = '#fff'; c.font = '800 64px P'; c.textAlign = 'center'; c.fillText(p.titulo || 'ANTITRANSPIRANTE', w / 2, 100); c.textAlign = 'left';
    lineas.forEach((L, i) => { const y = 260 + i * 120; c.font = (i === 0 ? '800 ' : '500 ') + '50px P'; if (i === clave && k > 0) { const tw = c.measureText(L).width; c.fillStyle = PAL.acento2 === '#ffffff' ? '#ffe14d' : PAL.acento2; c.globalAlpha = .85; rr(c, 50, y - 52, (tw + 30) * k, 72, 12); c.fill(); c.globalAlpha = 1; }
      c.fillStyle = i === clave && k > .9 ? '#111' : '#3a3a3a'; c.fillText(L, 64, y); });
    c.fillStyle = '#9a9a9a'; c.font = '500 34px P'; c.fillText(p.pie ?? 'Uso externo · 150 ml', 64, h - 60); });
  const et = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 4.4), new THREE.MeshStandardMaterial({ map: tex, roughness: .6, envMap: ENV, envMapIntensity: .3 })); et.position.set(0, 2.6, 0); et.castShadow = true; sc.add(et);
  const marco = mesh(rbox(3.75, 4.55, .1, .12), M.std('#15181c', .4, .3), 0, 0, -.12); et.add(marco);
  const lupa = new THREE.Group(); const aroL = mesh(new THREE.TorusGeometry(.75, .09, 16, 48), M.oro()); lupa.add(aroL); const lente = new THREE.Mesh(new THREE.CircleGeometry(.72, 48), M.vidrio()); lupa.add(lente);
  const mango = mesh(new THREE.CylinderGeometry(.1, .12, 1.3, 16), M.std('#3b2a1e', .5), .95, -.95, 0); mango.rotation.z = Math.PI / 4; lupa.add(mango); const glL = glow('#ffffff', 2.2, .25); lupa.add(glL); lupa.position.z = .8; sc.add(lupa);
  let H = null; if (p.heroe) { H = crearHeroe(p.heroe, p); H.obj.scale.setScalar(.5); H.obj.position.set(-2.1, 0, 1.2); H.obj.rotation.y = .4; sc.add(H.obj); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: 1560, x: 560, cls: 'grande', rot: -4 }) : null;
  const yLinea = i => 2.6 + 2.2 - (260 + i * 120 - 18) / 1100 * 4.4;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [.5, 2.8, 11.8], [0, 2.75, 10.2], [0, 2.75, 0]); et.rotation.y = Math.sin(t * .7) * .06;
    const kb = ease(win(t, .1, d * .45)); const yy = lerp(yLinea(0), yLinea(clave), kb); lupa.position.set(lerp(-.6, 2.05, kb) + Math.sin(t * 2) * .1, yy - .35, .8); lupa.rotation.z = Math.sin(t * 1.5) * .08;
    const km = win(t, d * .45, d * .7); redraw(tex, km); const zoom = win(t, d * .45, d * .6); if (zoom > 0 && zoom < 1) cam.position.z -= Math.sin(zoom * Math.PI) * .7;
    if (H) H.anim(t, d); if (st) st.set(win(t, d * .7, d * .7 + .3)); } };
});

// 19. SIGUESOL (mejora 2026-11-18): el sol cruza el cielo en arco (oriente → occidente) con cielo que pasa de amanecer
// a tarde, y un girasol gira la cabeza siguiéndolo (p.adulto = true: se queda mirando al oriente). p = {adulto, sticker, etiqueta}
def('sigueSol', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 50 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = .6;
  const gi = OBJETOS.girasol({ joven: !p.adulto, alto: 2.8, inclina: .05 }); gi.position.set(0, 1.45, 0); gi.scale.setScalar(p.adulto ? 1.05 : 1.4); sc.add(gi);
  const sol = OBJETOS.sol(); sol.scale.setScalar(.7); sc.add(sol); const luzSol = new THREE.PointLight(col('#ffcc66'), 60, 30, 1.5); sol.add(luzSol);
  const cerro = mesh(new THREE.SphereGeometry(9, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.std('#3d6b35', .9), 0, -7.6, -6); cerro.scale.set(1.6, 1, 1); sc.add(cerro);
  const lO = chip(cp, '☀️ ORIENTE', 230, 1180, ''), lW = chip(cp, 'OCCIDENTE 🌇', 850, 1180, ''); const st = p.sticker ? sticker(cp, p.sticker, { y: 1480, cls: 'grande', rot: -4 }) : null;
  const c0 = col(p.adulto ? '#1d2a44' : '#2b2240'), c1 = col('#3a4f7a'), c2 = col('#5a2d3f'); const cielo = new THREE.Color();
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 3.2, 13.5], [0, 3.0, 11.8], [0, 2.4, 0]);
    const k = ease(win(t, .2, d - .2)); const a = Math.PI * (1 - k); sol.position.set(lerp(-3.3, 3.3, k), 3.0 + Math.sin(a) * 2.2, -2.2); sol.rotation.z = t;
    cielo.copy(c0).lerp(k < .5 ? c1 : c2, k < .5 ? k * 2 : (k - .5) * 2); sc.background = cielo; sc.fog.color = cielo;
    const cab = gi.userData.cab; const yaw = p.adulto ? -1.15 : lerp(-1.0, 1.0, k); cab.rotation.y = yaw; cab.rotation.x = -.15 - (p.adulto ? .25 : Math.sin(Math.PI * k) * .35); gi.rotation.z = Math.sin(t * 1.4) * .02;
    lO.set(win(t, .1, .4)); lW.set(win(t, .3, .6)); if (st) st.set(win(t, d * .5, d * .5 + .3)); } };
});

// 20. EMPAQUE (mejora 2026-11-19): caja de envío de cartón abierta; el frasco cae adentro (rebota), las 4 solapas se
// cierran una por una, la cinta se pega de lado a lado y la guía de envío cae con golpe ("PAGO CONTRA ENTREGA").
// Cierre de promo. p = {ciudad, guia: 'PAGO CONTRA ENTREGA', aroma, sticker, titulo (html abajo), colorCaja}
export function cajaEnvio(o = {}) {
  const w = 2.4, h = 1.5, d = 1.8, e = .06; const g = new THREE.Group(); const carton = M.std(o.color || '#c8955a', .85), dentro = M.std('#9c6b38', .9);
  const lado = canvasTex(512, 320, (c, W_, H_) => { c.fillStyle = o.color || '#c8955a'; c.fillRect(0, 0, W_, H_); c.globalAlpha = .18; for (let i = 0; i < 40; i++) { c.fillStyle = i % 2 ? '#7a4f22' : '#e2b27a'; c.fillRect(0, i * 8, W_, 3); } c.globalAlpha = .75; c.fillStyle = '#5a3a18'; c.font = '800 44px P'; c.fillText('↑↑', 30, 70); c.font = '700 30px P'; c.fillText('ESTE LADO ARRIBA', 100, 64); c.font = '800 54px P'; c.fillText('EcoVital', 30, H_ - 40); });
  const caraM = new THREE.MeshStandardMaterial({ map: lado, roughness: .85, envMap: ENV, envMapIntensity: .3 });
  g.add(mesh(rbox(w, e, d, .02), dentro, 0, e / 2, 0));
  const fr = mesh(rbox(w, h, e, .02), [carton, carton, carton, carton, caraM, dentro], 0, h / 2, d / 2); g.add(fr); g.add(mesh(rbox(w, h, e, .02), carton, 0, h / 2, -d / 2));
  [-1, 1].forEach(s => g.add(mesh(rbox(e, h, d, .02), carton, s * w / 2, h / 2, 0)));
  const piv = (x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); return q; };
  const solapa = (pv, geo, pos) => { const m = mesh(geo, carton, ...pos); pv.add(m); g.add(pv); return pv; };
  const izq = solapa(piv(-w / 2, h, 0), rbox(w / 2, .04, d, .015), [w / 4, 0, 0]);
  const der = solapa(piv(w / 2, h, 0), rbox(w / 2, .04, d, .015), [-w / 4, 0, 0]);
  const fre = solapa(piv(0, h + .045, d / 2), rbox(w, .04, d / 2, .015), [0, 0, -d / 4]);
  const atr = solapa(piv(0, h + .045, -d / 2), rbox(w, .04, d / 2, .015), [0, 0, d / 4]);
  const L = w + .16; const cg = new THREE.BoxGeometry(L, .03, .42); cg.translate(L / 2, 0, 0); const cinta = mesh(cg, new THREE.MeshPhysicalMaterial({ color: col('#d8b47a'), roughness: .25, transparent: true, opacity: .8, clearcoat: 1 }), -L / 2, h + .09, 0); cinta.scale.x = .001; g.add(cinta);
  const cinta2 = mesh(new THREE.BoxGeometry(.42, h * .55, .03), cinta.material, 0, h - h * .275 + .02, d / 2 + .045); cinta2.scale.y = .001; g.add(cinta2);
  g.userData = { izq, der, fre, atr, cinta, cinta2, w, h, d, abrir(k) { izq.rotation.z = 2.07 * k; der.rotation.z = -2.07 * k; fre.rotation.x = 2.07 * k; atr.rotation.x = -2.07 * k; } };
  g.userData.abrir(1); return g;
}
def('empaque', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cj = cajaEnvio({ color: p.colorCaja }); cj.rotation.y = -.35; sc.add(cj); const u = cj.userData;
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.75); sc.add(fr);
  const hojas = [0, 1, 2, 3, 4].map(i => { const hh = i % 2 ? hoja('#9bcf53', .5) : (p.aroma === 'citronela' ? hoja('#3f9a4b', .5) : manzanilla(.5)); sc.add(hh); return hh; });
  const guiaTex = canvasTex(600, 400, (c, w, h) => { c.fillStyle = '#ffffff'; rr(c, 0, 0, w, h, 18); c.fill(); c.fillStyle = PAL.acento; rr(c, 0, 0, w, 96, 18); c.fill(); c.fillRect(0, 60, w, 36);
    c.fillStyle = '#0b0f0c'; c.font = '800 46px P'; c.textAlign = 'center'; c.fillText('ENVÍO · ' + (p.ciudad || 'COLOMBIA').toUpperCase(), w / 2, 66);
    c.fillStyle = '#111'; c.font = '900 52px P'; (p.guia || 'PAGO CONTRA|ENTREGA').split('|').forEach((l, i) => c.fillText(l, w / 2, 170 + i * 60));
    c.textAlign = 'left'; for (let i = 0; i < 46; i++) { c.fillStyle = '#111'; c.fillRect(40 + i * 11, 290, i % 3 ? 4 : 8, 74); } c.font = '600 26px P'; c.fillStyle = '#555'; c.fillText('EcoVital · 60 g', 40, 388); });
  const guia = new THREE.Mesh(new THREE.PlaneGeometry(1.35, .9), new THREE.MeshStandardMaterial({ map: guiaTex, roughness: .6, transparent: true, envMap: ENV, envMapIntensity: .3 })); guia.position.set(.42, u.h * .47, u.d / 2 + .04); cj.add(guia);
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: 1380, x: 560, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [3.2, 5.6, 9.6], [1.6, 4.4, 7.6], [0, .9, 0]);
    // 1) el frasco cae dentro con rebote
    const kc = win(t, 0, d * .22); const yb = kc < 1 ? lerp(3.4, .1, kc * kc) : .1 + Math.abs(Math.sin(win(t, d * .22, d * .22 + .35) * Math.PI)) * .25 * (1 - win(t, d * .22, d * .22 + .35));
    const duck = ease(win(t, d * .33, d * .42)); fr.scale.set(.75 * (1 - .3 * duck), .75 * (1 - .4 * duck), .75 * (1 - .3 * duck));
    fr.position.set(0, yb, 0); fr.rotation.y = -.35 + Math.sin(t * 2) * .2; fr.visible = t < d * .62; animFrasco(fr, t, { expr: kc < 1 ? 'sorpresa' : 'feliz', saluda: kc >= 1, bob: 0 });
    hojas.forEach((hh, i) => { const k = win(t, d * .12 + i * .08, d * .32 + i * .08); hh.position.set(Math.sin(i * 2.1) * .7, lerp(5 + i * .3, .9 + i * .05, eout(k)), Math.cos(i * 2.1) * .45); hh.rotation.set(t * 2 + i, i, t + i); hh.visible = k > 0 && t < d * .62; });
    // 2) solapas se cierran (laterales primero), 3) cinta, 4) guía con golpe
    const k1 = ease(win(t, d * .36, d * .46)), k2 = ease(win(t, d * .44, d * .56));
    u.izq.rotation.z = 2.07 * (1 - k1); u.der.rotation.z = -2.07 * (1 - k1); u.fre.rotation.x = 2.07 * (1 - k2); u.atr.rotation.x = -2.07 * (1 - k2);
    const kt = eout(win(t, d * .56, d * .66)); u.cinta.scale.x = Math.max(.001, kt); u.cinta2.scale.y = Math.max(.001, eout(win(t, d * .62, d * .68)));
    const kg = win(t, d * .66, d * .72); guia.material.opacity = kg; guia.scale.setScalar(lerp(1.5, .8, eout(kg))); guia.rotation.z = lerp(-.4, -.06, eout(kg));
    if (kg > 0 && kg < 1) { cam.position.x += Math.sin(t * 80) * .05; cam.position.y += Math.sin(t * 65) * .04; }
    cj.position.y = t > d * .8 ? Math.abs(Math.sin((t - d * .8) * 9)) * .12 * (1 - win(t, d * .8, d)) : 0; cj.scale.y = 1 - (kc > .97 && kc < 1 ? .04 : 0);
    if (tit) { const k = win(t, 0, .3); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } if (st) st.set(win(t, d * .76, d * .76 + .3)); } };
});
// sonidos por plantilla (mejora 2026-11-19): SFX[plantilla] = (inicio, duración, p) => [{t, tipo}] — también desde "custom"
export const SFX = {
  empaque: (st, d, p) => [{ t: st + d * .22, tipo: 'pop' }, { t: st + d * .45, tipo: 'whoosh' }, { t: st + d * .6, tipo: 'teclas', d: d * .08 }, { t: st + d * .67, tipo: 'golpe' }, ...(p.sticker ? [{ t: st + d * .78, tipo: 'pop' }] : [])],
  celular: (st, d, p) => p.pantalla === 'rastreo' ? [0, 1, 2, 3].map(i => ({ t: st + d * (.12 + i * .2), tipo: 'pop' })) : [],
};

// héroes reutilizables
export function crearHeroe(tipo, p = {}) {
  if (tipo === 'frasco') { const f = frasco({ aroma: p.aroma }); return { obj: f, anim: (t, d) => animFrasco(f, t, { expr: p.expr || 'feliz', hablar: p.hablar ?? .5, saluda: p.saluda, salto: p.salto, brazosArriba: p.brazosArriba }) }; }
  if (tipo === 'frasco2') { const g = new THREE.Group(); const a = frasco({ aroma: 'lavanda' }), b = frasco({ aroma: 'citronela' }); a.position.x = -1.2; b.position.x = 1.2; a.rotation.y = .3; b.rotation.y = -.3; g.add(a); g.add(b); return { obj: g, anim: (t) => { animFrasco(a, t, { expr: 'feliz', hablar: .3 }); animFrasco(b, t, { expr: 'guiño', fase: 1.5 }); } }; }
  if (tipo === 'aerosol') { const a = aerosol(); return { obj: a, anim: (t) => { a.rotation.z = Math.sin(t * 2) * .04; a.position.y = Math.abs(Math.sin(t * 2.5)) * .08; a.userData.cejas.forEach((c, i) => c.rotation.z = (i ? .4 : -.4) + Math.sin(t * 6) * .05); } }; }
  if (tipo === 'nube') { const n = nubeOlor(); n.position.y = 1.6; return { obj: n, anim: (t) => { n.position.y = 1.6 + Math.sin(t * 2) * .12; n.rotation.z = Math.sin(t * 1.6) * .08; } }; }
  if (tipo === 'reloj') { const r = relojArena({ color: PAL.acento }); return { obj: r, anim: (t, d) => { r.rotation.y = t * .3; animReloj(r, clamp(.2 + t / d * .5)); } }; }
  if (tipo === 'persona') { const pe = persona(p.persona || {}); return { obj: pe, anim: (t) => animPersona(pe, t, { accion: p.accion || 'hablar' }) }; }
  if (OBJETOS[tipo]) { const o = OBJETOS[tipo](p); o.position.y = 1.4; if (p.escalaHeroe) o.scale.setScalar(p.escalaHeroe); return { obj: o, anim: (t) => { o.userData.tick?.(t); o.rotation.y = t * (p.giroHeroe ?? .6); } }; }
  const f = frasco({}); return { obj: f, anim: t => animFrasco(f, t, {}) };
}
// objetos para datos curiosos (añadir más cada día según el tema)
export const OBJETOS = {
  hoja: p => hoja(p.color || '#3f9a4b', 2),
  lavanda: () => lavanda(9),
  manzanilla: () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const f = manzanilla(.9); f.position.set((i - 2) * .7, Math.sin(i) * .4, (i % 2) * .4); g.add(f); } return g; },
  gota: () => gota('#6cc4ff', .8),
  limon: () => { const g = new THREE.Group(); const m = mesh(new THREE.SphereGeometry(.9, 32, 24), M.std('#f5d636', .45)); m.scale.set(1.25, 1, 1); g.add(m); [-1, 1].forEach(s => g.add(mesh(new THREE.SphereGeometry(.2, 12, 12), M.std('#f5d636', .45), s * 1.12, 0, 0))); return g; },
  manzana: () => { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(.9, 32, 24), M.std('#d93a3a', .35))); g.add(mesh(new THREE.CylinderGeometry(.04, .05, .4, 8), M.std('#5b3a1e', .7), 0, .95, 0)); const h = hoja('#4caf50', .5); h.position.set(.25, 1.05, 0); h.rotation.z = -.8; g.add(h); return g; },
  cerebro: () => { const g = new THREE.Group(); const m = M.std('#f4a6b8', .6); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .55; g.add(mesh(new THREE.SphereGeometry(.38, 14, 12), m, Math.cos(a) * r, Math.sin(i * 1.7) * .35, Math.sin(a) * r * .8)); } return g; },
  corazon: () => { const sh = new THREE.Shape(); sh.moveTo(0, -.9); sh.bezierCurveTo(-1.6, .2, -.6, 1.2, 0, .45); sh.bezierCurveTo(.6, 1.2, 1.6, .2, 0, -.9); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: .4, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 4 }), M.std('#e8455a', .35)); m.geometry.center(); return m; },
  sol: () => { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(.8, 32, 24), M.std('#ffcc4d', .5, 0, '#ffb000'))); for (let i = 0; i < 12; i++) { const r = mesh(new THREE.ConeGeometry(.12, .5, 8), M.std('#ffcc4d', .5, 0, '#ffb000')); const a = i / 12 * Math.PI * 2; r.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0); r.rotation.z = a - Math.PI / 2; g.add(r); } g.add(glow('#ffcc4d', 5, .4)); return g; },
  frasco: p => { const f = frasco({ aroma: p.aroma }); f.position.y = -1.2; const g = new THREE.Group(); g.add(f); return g; },
  // (2026-11-17) camiseta blanca con mancha amarilla en la axila (p.mancha=false la deja limpia; p.color cambia la tela)
  camiseta: p => { const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(-.75, -1.1); sh.lineTo(.75, -1.1); sh.lineTo(.75, .35); sh.lineTo(1.25, .05); sh.lineTo(1.55, .55); sh.lineTo(.85, 1.05); sh.quadraticCurveTo(.3, 1.15, .28, 1.0); sh.quadraticCurveTo(0, .72, -.28, 1.0); sh.quadraticCurveTo(-.3, 1.15, -.85, 1.05); sh.lineTo(-1.55, .55); sh.lineTo(-1.25, .05); sh.lineTo(-.75, .35); sh.closePath();
    const tela = mesh(new THREE.ExtrudeGeometry(sh, { depth: .18, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }), M.std(p.color || '#f7f7f4', .85)); tela.position.z = -.09; g.add(tela);
    const cuello = mesh(new THREE.TorusGeometry(.29, .045, 8, 24, Math.PI), M.std('#e4e4de', .8), 0, 1.0, .16); cuello.rotation.z = Math.PI; g.add(cuello);
    if (p.mancha !== false) { const mt = new THREE.MeshBasicMaterial({ color: col('#d4a72c'), transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }); [-1, 1].forEach(s => [.2, -.2].forEach(z => { [[.0, 0, .34], [.14, -.16, .26], [-.1, -.2, .2]].forEach(([dx, dy, r]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), mt); m.position.set(s * (.74 + dx), .18 + dy, z); g.add(m); }); })); }
    g.children.forEach(c => c.position.y += .5); return g; },
  // (2026-11-17) zanahoria con color (naranja por defecto; '#5b2a6e' morada, '#f2c14e' amarilla, '#f3eedf' blanca)
  zanahoria: p => { const g = new THREE.Group(); const c = p.color || '#f07f22'; const raiz = mesh(new THREE.ConeGeometry(.42, 2.4, 24), M.std(c, .55)); raiz.rotation.z = Math.PI; g.add(raiz);
    for (let i = 0; i < 6; i++) { const r = mesh(new THREE.TorusGeometry(.42 - i * .06, .015, 6, 24), M.std(c, .7), 0, .8 - i * .32, 0); r.rotation.x = Math.PI / 2; r.scale.setScalar(.98); g.add(r); }
    for (let i = 0; i < 5; i++) { const h = hoja('#4f9d3a', .55); h.scale.set(.4, 1.5, .4); h.position.set(Math.sin(i * 1.3) * .12, 1.55, Math.cos(i * 1.3) * .12); h.rotation.set(Math.sin(i * 2) * .5, i * 1.2, Math.cos(i * 2) * .45); g.add(h); } return g; },
  // (2026-11-18) girasol: tallo, hojas, cabeza con semillas en espiral (filotaxis) y 2 coronas de pétalos. p.joven = botón pequeño; p.inclina = inclinación de la cabeza
  girasol: p => { const g = new THREE.Group(); const verde = M.std('#4f8f3a', .6); const alto = p.alto || 2.6; g.add(mesh(new THREE.CylinderGeometry(.07, .1, alto, 10), verde, 0, alto / 2 - 1.2, 0));
    [[-1, .3], [1, .9], [-1, 1.4]].forEach(([s, y]) => { const h = hoja('#4f9d3a', .9); h.scale.set(.8, 1, .8); h.position.set(s * .38, y - 1.2, 0); h.rotation.z = s * -1.0; g.add(h); });
    const cab = new THREE.Group(); cab.position.set(0, alto - 1.15, .08); cab.rotation.x = -(p.inclina ?? .15); g.add(cab); const R0 = p.joven ? .32 : .6;
    const sem = canvasTex(512, 512, (c, w) => { c.fillStyle = '#4a2a12'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); for (let i = 0; i < 520; i++) { const r = Math.sqrt(i) * 10.5, a = i * 2.39996; c.fillStyle = i % 3 ? '#2e1a0b' : '#6b4320'; c.beginPath(); c.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 5.2, 0, 7); c.fill(); } });
    const disco = mesh(new THREE.CylinderGeometry(R0, R0, .18, 40), [M.std('#3a2410', .8), new THREE.MeshStandardMaterial({ map: sem, roughness: .9 }), M.std('#3a2410', .8)]); disco.rotation.x = Math.PI / 2; cab.add(disco);
    if (!p.joven) { [[22, 1, 0], [22, .86, Math.PI / 22]].forEach(([n, sc2, off], capa2) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + off; const pt = mesh(new THREE.CapsuleGeometry(.09, .42, 4, 8), M.std(capa2 ? '#f7b500' : '#ffd21f', .5)); pt.scale.set(1.3 * sc2, sc2, .35); pt.position.set(Math.cos(a) * (R0 + .2), Math.sin(a) * (R0 + .2), -.02 - capa2 * .04); pt.rotation.z = a - Math.PI / 2; cab.add(pt); } }); }
    else { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const s2 = mesh(new THREE.ConeGeometry(.12, .4, 8), verde); s2.position.set(Math.cos(a) * .3, Math.sin(a) * .3, -.05); s2.rotation.z = a - Math.PI / 2; cab.add(s2); } }
    g.userData.cab = cab; return g; },
  // (2026-11-18) bacteria simpática (grupo de 3 si p.grupo) y abeja con alas
  bacteria: p => { const g = new THREE.Group(); const una = (c, s) => { const b = new THREE.Group(); const cu = mesh(new THREE.CapsuleGeometry(.45, .7, 8, 20), M.std(c, .45, 0, c)); cu.material.emissiveIntensity = .15; cu.rotation.z = Math.PI / 2; b.add(cu);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const ci = mesh(new THREE.CylinderGeometry(.025, .025, .3, 6), M.std(c, .6), Math.cos(a) * .95, Math.sin(a) * .5, 0); ci.rotation.z = a - Math.PI / 2; b.add(ci); }
      const om = M.std('#14140f', .3); [-1, 1].forEach(s2 => { const e = mesh(new THREE.SphereGeometry(.09, 12, 10), om, s2 * .2, .1, .42); e.scale.z = .5; b.add(e); b.add(mesh(new THREE.SphereGeometry(.03, 8, 8), M.neon('#fff'), s2 * .2 + .03, .14, .47)); });
      const bo = mesh(new THREE.TorusGeometry(.13, .03, 8, 16, Math.PI), om, 0, -.12, .43); bo.rotation.z = Math.PI; b.add(bo); b.scale.setScalar(s); return b; };
    g.add(una(p.color || '#8bd450', 1)); if (p.grupo !== false) { const b2 = una('#e9c46a', .6); b2.position.set(-1.3, .8, -.4); g.add(b2); const b3 = una('#7fd1ff', .5); b3.position.set(1.3, -.6, -.3); g.add(b3); } return g; },
  abeja: p => { const g = new THREE.Group(); const tex = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ffc93c'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1712'; for (let i = 0; i < 3; i++) c.fillRect(70 + i * 55, 0, 26, h); });
    const cu = mesh(new THREE.CapsuleGeometry(.5, .8, 8, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: .5 })); cu.rotation.z = Math.PI / 2; g.add(cu);
    const om = M.std('#1b1712', .3); [-1, 1].forEach(s => { g.add(mesh(new THREE.SphereGeometry(.09, 10, 10), om, -.75, .15, s * .3)); const an = mesh(new THREE.CylinderGeometry(.02, .02, .5, 6), om, -.85, .6, s * .15); an.rotation.z = .5; g.add(an); });
    const alaM = new THREE.MeshPhysicalMaterial({ color: col('#e8f6ff'), transparent: true, opacity: .55, roughness: .1, side: THREE.DoubleSide, depthWrite: false }); g.userData.alas = [-1, 1].map(s => { const a = new THREE.Mesh(new THREE.CircleGeometry(.45, 24), alaM); a.scale.set(1.3, .7, 1); a.position.set(0, .55, s * .15); a.rotation.x = -Math.PI / 2 + s * .5; g.add(a); return a; });
    g.add(mesh(new THREE.ConeGeometry(.08, .25, 8), om, 1.0, 0, 0)).children.at(-1).rotation.z = -Math.PI / 2; g.rotation.y = -.5; return g; },
  // (2026-11-19) árbol frondoso (tronco con ramas + copa de esferas facetadas en 3 verdes) que "suda": vapor que sube de la copa (p.vapor=false lo apaga)
  arbol: p => { const g = new THREE.Group(); const cor = M.std('#6b4a2e', .8); const tr = mesh(new THREE.CylinderGeometry(.22, .36, 2.2, 12), cor, 0, -.3, 0); g.add(tr);
    [[-1, .35, .9], [1, .5, -.8]].forEach(([s2, y, rz]) => { const r = mesh(new THREE.CylinderGeometry(.07, .12, 1.1, 8), cor, s2 * .32, y, 0); r.rotation.z = rz; g.add(r); });
    const verdes = ['#2f7d3a', '#3f9a4b', '#5bb35a']; const copa = new THREE.Group(); copa.position.y = 1.35; g.add(copa);
    [[0, .5, 0, 1.05], [-.85, .1, .2, .8], [.85, .15, .1, .82], [-.4, .95, -.2, .75], [.45, 1.0, .1, .72], [0, -.2, .6, .7], [-.6, -.25, -.4, .65], [.6, -.2, -.45, .66], [0, 1.4, 0, .55]].forEach(([x, y, z, r], i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: col(verdes[i % 3]), roughness: .7, flatShading: true, envMap: ENV, envMapIntensity: .5 })); m.position.set(x, y, z); m.castShadow = true; copa.add(m); });
    const vap = []; if (p.vapor !== false) for (let i = 0; i < 16; i++) { const s2 = glow('#d9f2ff', .7 + (i % 4) * .15, .5); s2.userData = { x: Math.sin(i * 2.4) * 1.1, z: Math.cos(i * 2.4) * .7, f: i / 16 }; g.add(s2); vap.push(s2); }
    g.userData.tick = t => { copa.rotation.z = Math.sin(t * 1.3) * .03; vap.forEach(v => { const ph = (t * .35 + v.userData.f) % 1; v.position.set(v.userData.x + Math.sin(t + v.userData.f * 9) * .15, 2.0 + ph * 2.6, v.userData.z); v.material.opacity = Math.sin(ph * Math.PI) * .45; }); };
    return g; },
  // (2026-11-19) hoja vista de cerca con estomas (poros con 2 células "labio") que se abren y cierran + vapor que sale de ellos
  estomas: p => { const g = new THREE.Group(); const tex = canvasTex(768, 1024, (c, w, h, ab = 1) => { c.save(); c.beginPath(); c.moveTo(w / 2, 20); c.bezierCurveTo(w * 1.05, h * .3, w * .9, h * .8, w / 2, h - 20); c.bezierCurveTo(w * .1, h * .8, -w * .05, h * .3, w / 2, 20); c.closePath(); c.clip();
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5fbf5a'); gr.addColorStop(1, '#2f7d3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(220,255,200,.55)'; c.lineWidth = 10; c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w / 2, h - 20); c.stroke(); c.lineWidth = 5; for (let i = 1; i < 7; i++) { const y = i * h / 7.5; [-1, 1].forEach(s2 => { c.beginPath(); c.moveTo(w / 2, y + 40); c.quadraticCurveTo(w / 2 + s2 * 140, y, w / 2 + s2 * 300, y - 70); c.stroke(); }); }
      for (let i = 0; i < 14; i++) { const x = w / 2 + ((i % 2 ? 1 : -1) * (90 + (i * 53) % 170)), y = 170 + i * 52; c.fillStyle = '#9fe08a'; [-1, 1].forEach(s2 => { c.beginPath(); c.ellipse(x + s2 * (12 + 9 * ab), y, 14, 34, 0, 0, 7); c.fill(); }); c.fillStyle = '#123b18'; c.beginPath(); c.ellipse(x, y, 3 + 9 * ab, 26 * (.4 + .6 * ab), 0, 0, 7); c.fill(); }
      c.restore(); });
    const hj = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.47), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .55, envMap: ENV, envMapIntensity: .4 })); hj.castShadow = true; g.add(hj);
    const vap = []; for (let i = 0; i < 10; i++) { const s2 = glow('#e6f7ff', .5, .5); s2.userData = { x: ((i % 2 ? 1 : -1) * (90 + (i * 53) % 170)) / 768 * 2.6, y: 1.73 - (170 + i * 52) / 1024 * 3.47, f: i / 10 }; g.add(s2); vap.push(s2); }
    g.userData.tick = t => { const ab = .5 + .5 * Math.sin(t * 2.2); redraw(tex, ab); vap.forEach(v => { const ph = (t * .6 + v.userData.f) % 1; v.position.set(v.userData.x, v.userData.y + ph * .3, .1 + ph * 1.4); v.material.opacity = Math.sin(ph * Math.PI) * .55 * ab; }); };
    return g; },
  // (2026-11-19) caja de envío cerrada con cinta (para escenas de envío)
  cajaEnvio: p => { const g = new THREE.Group(); const c = cajaEnvio({ color: p.colorCaja }); c.userData.abrir(0); c.userData.cinta.scale.x = 1; c.userData.cinta2.scale.y = 1; c.position.y = -.75; g.add(c); return g; },
  zanahorias: p => { const g = new THREE.Group(); (p.colores || ['#5b2a6e', '#f2c14e', '#f07f22']).forEach((c, i, a) => { const z = OBJETOS.zanahoria({ color: c }); z.position.set((i - (a.length - 1) / 2) * 1.25, 0, i === 1 ? .4 : 0); z.rotation.z = (i - 1) * -.18; g.add(z); }); return g; },
};
// pantallas del celular
export const PANTALLAS = {
  chat: p => (c, w, h, k = 0) => { c.fillStyle = '#ece5dd'; c.fillRect(0, 0, w, h); c.fillStyle = '#075e54'; c.fillRect(0, 0, w, 120); c.fillStyle = '#fff'; c.font = '700 36px P'; c.fillText(p.contacto || 'EcoVital', 110, 75); c.beginPath(); c.arc(60, 62, 34, 0, 7); c.fillStyle = '#9be15d'; c.fill();
    (p.mensajes || [['c', 'Hola! ¿Hacen envíos?'], ['e', '¡Sí! A toda Colombia 🇨🇴'], ['e', 'Y pagas al recibir']]).forEach((m, i) => { const kk = clamp((k - i * .22) * 5); if (kk <= 0) return; const yo = m[0] === 'c'; c.globalAlpha = kk; c.font = '600 36px P'; const tw = c.measureText(m[1]).width + 56; const x = yo ? w - tw - 20 : 20, y = 170 + i * 128 + (1 - kk) * 30;
      c.fillStyle = yo ? '#dcf8c6' : '#fff'; rr(c, x, y, tw, 96, 24); c.fill(); c.fillStyle = '#111'; c.fillText(m[1], x + 28, y + 61); c.globalAlpha = 1; }); },
  comentarios: p => (c, w, h, k = 0) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '700 34px P'; c.textAlign = 'center'; c.fillText('Comentarios', w / 2, 80); c.textAlign = 'left';
    (p.coments || ['¡Me encantó la lavanda! 💜', 'Ya no vuelvo al de aluminio', '¿Hacen envíos a Cali?', 'Llegó rapidísimo 🙌']).forEach((m, i) => { const kk = clamp((k - i * .18) * 5); if (kk <= 0) return; c.globalAlpha = kk; const y = 150 + i * 150; c.beginPath(); c.arc(60, y + 30, 30, 0, 7); c.fillStyle = ['#b98cff', '#9be15d', '#ff8a3d', '#7fd1ff'][i % 4]; c.fill();
      c.fillStyle = '#aaa'; c.font = '600 24px P'; c.fillText(['@laura.m', '@andres_r', '@cami.co', '@julian23'][i % 4], 110, y + 18); c.fillStyle = '#fff'; c.font = '500 28px P'; c.fillText(m, 110, y + 58); c.fillStyle = '#ff4d6d'; c.fillText('♥', w - 60, y + 40); c.globalAlpha = 1; }); },
  // (2026-11-19) rastreo del pedido: pasos con línea que se llena y moto que avanza; al final "Pagas al recibir"
  rastreo: p => (c, w, h, k = 0) => { c.fillStyle = '#f6f7f4'; c.fillRect(0, 0, w, h); c.fillStyle = '#10261a'; c.fillRect(0, 0, w, 150); c.fillStyle = '#fff'; c.font = '800 40px P'; c.fillText(p.titulo || 'Tu pedido', 40, 80); c.font = '500 26px P'; c.globalAlpha = .7; c.fillText(p.sub || 'EcoVital · Pedido #2611', 40, 122); c.globalAlpha = 1;
    const pasos = p.pasos || ['Pedido confirmado', 'Empacado 📦', 'En camino 🛵', 'Entregado 🏠']; const y0 = 250, dy = 165, x0 = 80; const kk = clamp(k * 1.15);
    c.strokeStyle = '#d9ddd6'; c.lineWidth = 12; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y0 + dy * (pasos.length - 1)); c.stroke();
    c.strokeStyle = '#2fbf71'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y0 + dy * (pasos.length - 1) * eout(kk)); c.stroke();
    pasos.forEach((s2, i) => { const on = kk >= i / (pasos.length - 1) - .001; const y = y0 + i * dy; c.fillStyle = on ? '#2fbf71' : '#d9ddd6'; c.beginPath(); c.arc(x0, y, on ? 30 : 24, 0, 7); c.fill(); if (on) { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.moveTo(x0 - 12, y); c.lineTo(x0 - 3, y + 10); c.lineTo(x0 + 13, y - 9); c.stroke(); }
      c.fillStyle = on ? '#111' : '#9aa09a'; c.font = (on ? '800 ' : '600 ') + '44px P'; c.fillText(s2, x0 + 56, y + 15); });
    if (kk > .78) { const a = clamp((kk - .78) * 6); c.globalAlpha = a; c.fillStyle = '#2fbf71'; rr(c, 30, 900, w - 60, 140, 28); c.fill(); c.fillStyle = '#fff'; c.font = '900 46px P'; c.textAlign = 'center'; c.fillText(p.final || 'Pagas al recibir 💵', w / 2, 987); c.textAlign = 'left'; c.globalAlpha = 1; } },
  pedido: p => (c, w, h, k = 0) => { c.fillStyle = '#0f1a14'; c.fillRect(0, 0, w, h); c.fillStyle = '#9be15d'; c.beginPath(); c.arc(w / 2, 330, 110 * eout(clamp(k * 3)), 0, 7); c.fill(); c.strokeStyle = '#0f1a14'; c.lineWidth = 18; c.lineCap = 'round'; const kk = clamp(k * 3 - .5); if (kk > 0) { c.beginPath(); c.moveTo(w / 2 - 50, 330); c.lineTo(w / 2 - 10, 370); c.lineTo(w / 2 + 55, 290); c.stroke(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 46px P'; c.fillText(p.titulo || '¡Pedido listo!', w / 2, 540); c.font = '500 30px P'; c.fillStyle = '#cfe9d2'; (p.lineas || ['Envío a toda Colombia', 'Pagas al recibir']).forEach((l, i) => c.fillText(l, w / 2, 620 + i * 54)); c.textAlign = 'left'; },
};

// ===================== MEJORA 2026-11-20 =====================
// Plantillas `botones` (concurso ¿MITO o REALIDAD? con 2 botones 3D que se presionan), `maleta` (formato "¿qué hay en mi
// maleta?": maleta de gimnasio 3D que se abre y saca un objeto, o lo guarda y se cierra con cremallera) y `pago` (cierre de
// promo: billetes que caen junto a la caja + sello PAGAS AL RECIBIR). Objetos: aguacate, aguacateAbierto, aguacatero,
// banano, bolsaPapel (truco del etileno), toalla, botella.
const perfilAguacate = (n = 26) => { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new THREE.Vector2(Math.max(.001, Math.pow(Math.sin(Math.PI * k), .7) * (.9 - .42 * k)), k * 2.1)); } return pts; };
function texCascara(c1 = '#2f4a1f', c2 = '#466b2c') { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? c2 : 'rgba(0,0,0,.25)'; c.beginPath(); c.arc((i * 97) % w, (i * 57 + (i * i) % 31) % h, 3 + (i % 4), 0, 7); c.fill(); } }); }
export function aguacate(o = {}) { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ map: texCascara(o.c1, o.c2), roughness: .78, envMap: ENV, envMapIntensity: .5 });
  const cu = mesh(new THREE.LatheGeometry(perfilAguacate(), 40), m, 0, -1.05, 0); g.add(cu); g.add(mesh(new THREE.CylinderGeometry(.04, .06, .25, 8), M.std('#5b3a1e', .8), 0, 1.12, 0)); return g; }
export function aguacateAbierto(o = {}) { const g = new THREE.Group(); const pts = perfilAguacate();
  const casc = mesh(new THREE.LatheGeometry(pts, 32, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ map: texCascara(), roughness: .78, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 }), 0, -1.05, 0); g.add(casc);
  const forma = s => { const sh = new THREE.Shape(); pts.forEach((v, i) => i ? sh.lineTo(v.x * s, v.y * s + (1 - s) * 1.05 - 1.05) : sh.moveTo(v.x * s, v.y * s + (1 - s) * 1.05 - 1.05)); [...pts].reverse().forEach(v => sh.lineTo(-v.x * s, v.y * s + (1 - s) * 1.05 - 1.05)); return sh; };
  g.add(mesh(new THREE.ShapeGeometry(forma(.985)), M.std('#9cc44a', .6), 0, 0, .001)); g.add(mesh(new THREE.ShapeGeometry(forma(.8)), M.std('#e6e27a', .55), 0, -.06, .01));
  const sem = mesh(new THREE.SphereGeometry(.36, 24, 18), M.std('#8a5a2b', .35), 0, -.28, .02); sem.scale.z = .55; g.add(sem); return g; }
export function banano(o = {}) { const g = new THREE.Group(); const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1, .35, 0), new THREE.Vector3(0, -.45, 0), new THREE.Vector3(1, .35, 0));
  const tubo = mesh(new THREE.TubeGeometry(curva, 30, .2, 8, false), M.std(o.color || '#f6d23c', .5)); tubo.geometry.computeVertexNormals(); g.add(tubo);
  [[-1, .35], [1, .35]].forEach(([x, y], i) => { const p2 = mesh(new THREE.SphereGeometry(i ? .2 : .2, 10, 8), M.std(i ? '#f6d23c' : '#5b3a1e', .6), x, y, 0); g.add(p2); }); g.add(mesh(new THREE.CylinderGeometry(.07, .09, .3, 8), M.std('#7a8a2a', .6), 1.08, .55, 0)).children.at(-1).rotation.z = -.5; return g; }
export function bolsaPapel(o = {}) { const g = new THREE.Group(); const pap = M.std('#c9a06a', .9); const w = 1.7, h = 1.9, dp = 1.1;
  const cara = (ww, x, z, ry) => { const m = mesh(new THREE.PlaneGeometry(ww, h), pap, x, h / 2, z); m.rotation.y = ry; m.material.side = THREE.DoubleSide; g.add(m); };
  cara(w, 0, dp / 2, 0); cara(w, 0, -dp / 2, 0); cara(dp, w / 2, 0, Math.PI / 2); cara(dp, -w / 2, 0, Math.PI / 2); g.add(mesh(new THREE.BoxGeometry(w, .03, dp), pap, 0, .02, 0));
  g.add(mesh(new THREE.BoxGeometry(w + .04, .12, .04), M.std('#b38652', .9), 0, h - .06, dp / 2 + .01));
  const ag = aguacate(); ag.scale.setScalar(.5); ag.position.set(-.35, h - .05, 0); ag.rotation.z = .25; g.add(ag); const bn = banano(); bn.scale.setScalar(.48); bn.position.set(.35, h + .05, .05); bn.rotation.z = -.9; g.add(bn);
  const gas = []; for (let i = 0; i < 12; i++) { const s = glow('#d8ff8a', .55, .5); s.userData.f = i / 12; g.add(s); gas.push(s); }
  g.userData.tick = t => gas.forEach((s, i) => { const ph = (t * .45 + s.userData.f) % 1; s.position.set(Math.sin(i * 2.3 + t) * .55, h + .2 + ph * 1.6, Math.cos(i * 1.7) * .3); s.material.opacity = Math.sin(ph * Math.PI) * .6; }); g.position.y = -1; return g; }
export function toalla(o = {}) { const g = new THREE.Group(); const c = o.color || '#7fd1ff';
  const esp = canvasTex(256, 256, (cx, w) => { cx.fillStyle = c; cx.fillRect(0, 0, w, w); cx.strokeStyle = 'rgba(0,0,0,.22)'; cx.lineWidth = 5; cx.beginPath(); for (let a = 0; a < 26; a += .1) { const r = 4 + a * 4.6; cx.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } cx.stroke(); });
  const lado = canvasTex(256, 128, (cx, w, h) => { cx.fillStyle = c; cx.fillRect(0, 0, w, h); cx.fillStyle = 'rgba(255,255,255,.55)'; cx.fillRect(0, h * .72, w, 10); cx.fillRect(0, h * .82, w, 6); });
  const ro = mesh(new THREE.CylinderGeometry(.6, .6, 1.8, 36), [new THREE.MeshStandardMaterial({ map: lado, roughness: .95 }), new THREE.MeshStandardMaterial({ map: esp, roughness: .95 }), new THREE.MeshStandardMaterial({ map: esp, roughness: .95 })]); ro.rotation.z = Math.PI / 2; g.add(ro); return g; }
export function botella(o = {}) { const g = new THREE.Group(); const pts = [[.0, 0], [.45, 0], [.5, .1], [.5, 1.6], [.42, 1.85], [.25, 2.05], [.25, 2.2], [.001, 2.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const vid = mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshPhysicalMaterial({ color: col('#dff4ff'), roughness: .08, transparent: true, opacity: .4, clearcoat: 1, envMap: ENV, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false }), 0, -1.1, 0); g.add(vid);
  g.add(mesh(new THREE.CylinderGeometry(.46, .46, 1.2, 32), new THREE.MeshPhysicalMaterial({ color: col('#59b8ff'), transparent: true, opacity: .55, roughness: .1, envMap: ENV }), 0, -.45, 0));
  g.add(mesh(new THREE.CylinderGeometry(.29, .29, .38, 24), M.std(o.tapa || PAL.acento, .4), 0, 1.25, 0)); return g; }
export function maletaGym(o = {}) { const g = new THREE.Group(); const c = o.color || '#262b36', ac = o.acento || PAL.acento; const L = 3.4, A = 1.7, H0 = 1.0;
  const base = mesh(rbox(L, H0, A, .25), M.std(c, .7), 0, H0 / 2, 0); g.add(base); g.add(mesh(new THREE.BoxGeometry(L - .5, .02, A - .3), M.std('#0c0d10', 1), 0, H0 - .02, 0));
  [-1, 1].forEach(s => g.add(mesh(rbox(.18, .9, A + .04, .06), M.std(ac, .5), s * (L / 2 - .5), .5, 0)));
  const tapa = new THREE.Group(); tapa.position.set(0, H0, -A / 2); g.add(tapa);
  const arco = mesh(new THREE.CylinderGeometry(A / 2, A / 2, L - .08, 32, 1, false, -Math.PI / 2, Math.PI), M.std(c, .7), 0, 0, A / 2); arco.rotation.z = Math.PI / 2; arco.scale.set(1, 1, 1); arco.material.side = THREE.DoubleSide; tapa.add(arco);
  [-1, 1].forEach(s => { const tp = mesh(new THREE.CircleGeometry(A / 2, 32, 0, Math.PI), M.std(c, .7), s * (L / 2 - .04), 0, A / 2); tp.rotation.y = s * Math.PI / 2; tp.material.side = THREE.DoubleSide; tapa.add(tp); });
  [-1, 1].forEach(s => { const as = mesh(new THREE.TorusGeometry(.42, .07, 10, 24, Math.PI), M.std('#15171c', .5), s * .55, A / 2 - .05, A / 2); as.rotation.y = Math.PI / 2; tapa.add(as); });
  const cierre = mesh(new THREE.BoxGeometry(L - .3, .05, .06), M.std('#c9ccd3', .3, .8), 0, H0 + .01, A / 2 - .02); g.add(cierre);
  const tirador = mesh(rbox(.16, .3, .08, .03), M.oro(), 0, H0 - .12, A / 2 + .05); g.add(tirador);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(.22, 24), M.neon(ac)); logo.position.set(0, .5, A / 2 + .01); g.add(logo);
  g.userData = { tapa, tirador, L, H0, A, abrir(k) { tapa.rotation.x = -1.9 * k; } }; return g; }
Object.assign(OBJETOS, {
  aguacate: p => aguacate(p), aguacateAbierto: p => aguacateAbierto(p), banano: p => banano(p), bolsaPapel: p => bolsaPapel(p), toalla: p => toalla(p), botella: p => botella(p),
  aguacates: p => { const g = new THREE.Group(); const a = aguacate(); a.position.set(-.75, 0, 0); a.rotation.z = .15; const b = aguacateAbierto(); b.position.set(.8, 0, .2); b.rotation.z = -.1; g.add(a); g.add(b); return g; },
  aguacatero: p => { const g = OBJETOS.arbol({ vapor: false }); [[-.75, 1.55, .95], [.55, 1.45, 1.0], [.05, 1.1, 1.15], [.95, 2.1, .7], [-.35, 2.25, .9], [-1.15, 1.9, .5]].forEach(([x, y, z], i) => { const a = aguacate(); a.scale.setScalar(.3); a.position.set(x, y, z); a.rotation.z = Math.sin(i) * .2; a.userData.f = i; g.add(a); g.userData.ag = (g.userData.ag || []).concat(a); });
    const tk = g.userData.tick; g.userData.tick = t => { tk?.(t); (g.userData.ag || []).forEach(a => a.rotation.z = Math.sin(t * 2 + a.userData.f) * .12); }; return g; },
});
// 21. BOTONES: concurso ¿MITO o REALIDAD? — consola con 2 botones 3D; a mitad de escena se presiona el correcto (luz, golpe)
// p = {frase (html), a:'MITO', b:'REALIDAD', correcta: 0|1, heroe (opcional, detrás), resultado: texto del sello, revela: s}
def('botones', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cons = new THREE.Group(); sc.add(cons); cons.add(mesh(rbox(5.4, .7, 2.4, .2), M.std('#16191f', .35, .5), 0, .35, 0));
  const borde = new THREE.Mesh(new THREE.BoxGeometry(5.42, .04, 2.42), M.neon(PAL.acento)); borde.position.y = .72; cons.add(borde);
  const cols = [p.colorA || '#ff5a5a', p.colorB || PAL.acento]; const textos = [p.a || 'MITO', p.b || 'REALIDAD'];
  const bts = [-1, 1].map((s, i) => { const b = new THREE.Group(); b.position.set(s * 1.35, .7, .1); cons.add(b); b.add(mesh(new THREE.CylinderGeometry(.95, 1.0, .18, 40), M.std('#2a2e36', .4, .6), 0, .09, 0));
    const mat = new THREE.MeshStandardMaterial({ color: col(cols[i]), roughness: .3, metalness: .1, emissive: col(cols[i]), emissiveIntensity: .15, envMap: ENV }); const cap = mesh(new THREE.CylinderGeometry(.78, .82, .38, 40), mat, 0, .35, 0); b.add(cap);
    const lab = new THREE.Mesh(new THREE.CircleGeometry(.74, 40), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (c, w) => { c.fillStyle = i ? '#0b0f0c' : '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${textos[i].length > 8 ? 68 : textos[i].length > 5 ? 96 : 130}px P`; c.fillText(textos[i], w / 2, w / 2); }), transparent: true, toneMapped: false })); lab.rotation.x = -Math.PI / 2; lab.position.y = .2; cap.add(lab);
    const haz = new THREE.Mesh(new THREE.CylinderGeometry(.7, .95, 4.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: col(cols[i]), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); haz.position.y = 2.4; b.add(haz);
    const gl = glow(cols[i], 4, 0); gl.position.y = .8; b.add(gl); return { b, cap, mat, haz, gl }; });
  let H = null; if (p.heroe) { H = crearHeroe(p.heroe, p); H.obj.scale.multiplyScalar(.75); H.obj.position.set(0, 0, -2.4); sc.add(H.obj); }
  const fr = el('div', 'quizPreg', cp, `<span class="qi">?</span>${p.frase || ''}`); fr.style.whiteSpace = 'normal'; fr.style.width = '940px'; fr.style.top = (p.fraseY || 1330) + 'px'; fr.style.fontSize = '58px';
  const ok = p.correcta ?? 0; const st = sticker(cp, p.resultado || textos[ok], { y: p.resY || 760, cls: (ok ? 'realidad' : 'mito') + ' sello', rot: -9 });
  return { sc, cam, cp, upd(t, d) { E.tick(t); const rv = p.revela ?? d * .5; const kr = win(t, rv, rv + .22);
    camara(cam, t, 0, d, [0, 7.4, 12.6], [0, 6.6, 10.8], [0, .5, -.4]); if (kr > 0 && kr < 1) { cam.position.x += Math.sin(t * 75) * .06; cam.position.y += Math.sin(t * 60) * .05; }
    if (H) { H.anim(t, d); H.obj.rotation.y = Math.sin(t * 1.1) * .25; }
    bts.forEach((B, i) => { const el2 = back(win(t, .05 + i * .15, .4 + i * .15)); B.b.scale.setScalar(Math.max(.01, el2)); const esOk = i === ok;
      const pres = esOk ? Math.sin(Math.PI * kr) : 0; B.cap.position.y = .35 - .2 * pres; B.mat.emissiveIntensity = esOk ? .15 + .9 * kr : .15 * (1 - .8 * kr) + .05 * Math.sin(t * 6 + i);
      if (!esOk) B.mat.color.lerpColors(col(cols[i]), col('#4a4d55'), kr); B.haz.material.opacity = esOk ? .14 * kr * (.85 + .15 * Math.sin(t * 9)) : 0; B.gl.material.opacity = esOk ? .6 * kr : .15 * (1 - kr); });
    const kf = win(t, 0, .3); fr.style.opacity = kf; fr.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(kf)}) rotate(-1.2deg)`; st.set(win(t, rv + .08, rv + .4)); } };
});
// 22. MALETA (formato "¿qué hay en mi maleta?"): p = {modo:'sacar'|'guardar', item: clave de héroe/OBJETOS (frasco, toalla, botella…), aroma,
//     etiqueta (texto pegado al objeto), sticker, escalaItem, colorMaleta}
def('maleta', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const mg = maletaGym({ color: p.colorMaleta }); mg.rotation.y = -.25; sc.add(mg); const u = mg.userData; const guardar = p.modo === 'guardar';
  const I = crearHeroe(p.item || 'frasco', { ...p, giroHeroe: 0 }); const esc = p.escalaItem || (p.item === 'frasco' || !p.item ? .62 : .7); I.obj.scale.setScalar(esc); sc.add(I.obj);
  const chis = []; for (let i = 0; i < 14; i++) { const s = glow(i % 2 ? '#ffffff' : PAL.acento, .35, 0); s.userData.a = i / 14 * Math.PI * 2; sc.add(s); chis.push(s); }
  const lab = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1400, cls: 'grande', rot: -5 }) : null;
  const yIn = .25, yOut = 2.3;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [2.6, 4.9, 13.4], [1.3, 4.4, 11.4], [0, 1.75, 0]); I.anim(t, d);
    let ab, ky;
    if (!guardar) { ab = back(win(t, d * .08, d * .3)); ky = back(win(t, d * .25, d * .55)); } else { ky = 1 - ease(win(t, d * .12, d * .42)); ab = 1 - ease(win(t, d * .42, d * .58)); }
    u.abrir(Math.max(0, ab)); const y = lerp(yIn, yOut, ky); I.obj.position.set(0, (p.item && p.item !== 'frasco' ? y + .9 * esc : y), .05); I.obj.visible = ky > .02 || !guardar && t > d * .2;
    if (p.item && p.item !== 'frasco') I.obj.rotation.y = Math.sin(t * 1.4) * .5; else I.obj.rotation.y = -.25 + Math.sin(t * 1.2) * .2;
    const kz = guardar ? eout(win(t, d * .58, d * .74)) : 1 - eout(win(t, d * .02, d * .14)); u.tirador.position.x = lerp(-u.L / 2 + .3, u.L / 2 - .3, kz) * (guardar ? 1 : -1);
    mg.position.y = guardar && t > d * .58 ? Math.abs(Math.sin((t - d * .58) * 10)) * .1 * (1 - win(t, d * .58, d * .9)) : 0;
    const tb = guardar ? t - d * .74 : t - d * .32; chis.forEach((s, i) => { const k = clamp(tb / .7); s.material.opacity = tb > 0 ? (1 - k) * .9 : 0; const r = .6 + k * 2.2; s.position.set(Math.cos(s.userData.a) * r, (guardar ? 1.4 : 2.2) + Math.sin(s.userData.a) * r * .6, .6); });
    if (lab) { cam.updateMatrixWorld(); const [x, yy] = proyectar(I.obj, cam, [.5, .3, 0]); lab.set(Math.min(790, x + 250), yy - 40, x, yy, guardar ? win(t, .1, .4) * (1 - win(t, d * .3, d * .4)) : win(t, d * .45, d * .6)); }
    if (st) st.set(win(t, guardar ? d * .72 : d * .62, (guardar ? d * .72 : d * .62) + .3)); } };
});
// 23. PAGO (cierre de promo): caja de envío cerrada + billetes genéricos que caen revoloteando y se apilan + sello "PAGAS AL RECIBIR"
// p = {sticker, titulo (html abajo), aroma, colorCaja}
def('pago', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cj = cajaEnvio({ color: p.colorCaja }); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.position.set(.2, 0, -.4); cj.rotation.y = -.3; sc.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.55); fr.position.set(1.75, 0, 1.3); fr.rotation.y = -.5; sc.add(fr);
  const bill = (i) => canvasTex(512, 256, (c, w, h) => { const cc = ['#8fd19e', '#f4a3c4', '#9cc9f0'][i % 3]; c.fillStyle = cc; rr(c, 0, 0, w, h, 18); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 8; rr(c, 16, 16, w - 32, h - 32, 12); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.arc(w * .72, h / 2, 74, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '900 110px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', w * .72, h / 2 + 6); c.font = '800 46px P'; c.fillText('PAGO', w * .3, h / 2); });
  const billetes = []; for (let i = 0; i < 10; i++) { const m = mesh(new THREE.PlaneGeometry(1.5, .75), new THREE.MeshStandardMaterial({ map: bill(i), roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .3 })); m.userData = { f: i, rz: Math.sin(i * 3.1) * .6 }; sc.add(m); billetes.push(m); }
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = sticker(cp, p.sticker || 'PAGAS AL RECIBIR ✓', { y: p.stickerY || 1400, x: 540, cls: 'grande', rot: -6 });
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [-.4, 5.2, 12.6], [0, 4.4, 10.6], [0, 1.0, .3]);
    animFrasco(fr, t, { expr: t > d * .62 ? 'guiño' : 'feliz', brazosArriba: t > d * .62, salto: t > d * .62 ? .3 : 0 });
    billetes.forEach((b, i) => { const t0 = d * .08 + i * d * .045, k = win(t, t0, t0 + .75); const x0 = -1.35 + Math.sin(i * 1.7) * .12, z0 = 1.7 + Math.cos(i * 2.3) * .1;
      b.visible = k > 0; b.position.set(x0 + Math.sin(k * 9 + i) * .45 * (1 - k), lerp(6.5, .03 + i * .022, eout(k)), z0 + Math.cos(k * 7 + i) * .3 * (1 - k));
      b.rotation.set(lerp(-.2, -Math.PI / 2, eout(k)) + Math.sin(k * 11 + i) * .8 * (1 - k), 0, b.userData.rz + (1 - k) * Math.sin(k * 8) * 1.2); });
    const ks = win(t, d * .62, d * .62 + .3); st.set(ks); if (ks > 0 && ks < 1) { cam.position.x += Math.sin(t * 80) * .05; }
    if (tit) { const k = win(t, .1, .4); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } } };
});
Object.assign(SFX, {
  botones: (st, d, p) => [{ t: st + .1, tipo: 'pop' }, { t: st + .25, tipo: 'pop' }, { t: st + (p.revela ?? d * .5), tipo: 'golpe' }],
  maleta: (st, d, p) => p.modo === 'guardar' ? [{ t: st + d * .2, tipo: 'whoosh' }, { t: st + d * .58, tipo: 'teclas', d: d * .15 }, ...(p.sticker ? [{ t: st + d * .72, tipo: 'golpe' }] : [])] : [{ t: st + d * .1, tipo: 'teclas', d: d * .12 }, { t: st + d * .32, tipo: 'pop' }, ...(p.sticker ? [{ t: st + d * .62, tipo: 'golpe' }] : [])],
  pago: (st, d, p) => [...[0, 2, 4, 6, 8].map(i => ({ t: st + d * .08 + i * d * .045 + .6, tipo: 'pop' })), { t: st + d * .62, tipo: 'golpe' }],
});

// ===================== MEJORA 2026-11-21 =====================
// Plantillas `calendario` (calendario de escritorio 3D: la hoja de ayer se arranca y vuela, aparece el día nuevo y un marcador
// lo encierra en un círculo; modo entrega: cae la caja de envío al lado = "el día que te llega") y `respuesta` (formato
// "respondo tus comentarios": burbuja de comentario estilo TikTok que entra con rebote sobre la escena + modo `fijado`:
// comentario fijado por @ecovital_7 con corazón que late). Objetos de café: taza (con vapor), cafeto (rama con cerezas
// que se mece), cerezaCafe, cerezaAbierta (se abre y muestra las 2 semillas), granoCafe {tostado}, caracolCafe (grano redondo).
function paginaCal(p, txt, sub, colHead) { return canvasTex(640, 760, (c, w, h, k = 0) => {
  c.fillStyle = '#fbf8f1'; rr(c, 0, 0, w, h, 26); c.fill(); c.fillStyle = colHead; rr(c, 0, 0, w, 170, 26); c.fill(); c.fillRect(0, 120, w, 50);
  c.fillStyle = '#ffffff'; c.font = '800 66px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.mes || 'MI SEMANA', w / 2, 92);
  const [a, b] = String(txt).split('|'); c.fillStyle = '#1b1712';
  if (b !== undefined) { c.font = '700 70px P'; c.globalAlpha = .55; c.fillText(a, w / 2, 260); c.globalAlpha = 1; c.font = `900 ${b.length > 3 ? 118 : 290}px P`; c.fillText(b, w / 2, b.length > 3 ? 450 : 470); }
  else { c.font = `900 ${a.length > 5 ? 120 : 170}px P`; c.fillText(a, w / 2, 420); }
  if (sub) { c.font = '700 50px P'; c.fillStyle = '#4b4136'; c.fillText(sub, w / 2, 676); }
  if (k > 0) { c.strokeStyle = p.colorMarca || '#e63946'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.ellipse(w / 2, 462, 236, 168, -.08, -Math.PI * .6, -Math.PI * .6 + Math.PI * 2.15 * k); c.stroke(); }
}); }
def('calendario', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cal = new THREE.Group(); const cx = p.entrega ? -1.05 : (p.heroe ? -1.0 : 0); cal.position.set(cx, 0, 0); cal.rotation.y = p.entrega || p.heroe ? .18 : 0; sc.add(cal);
  const head = p.color || PAL.acento; const W0 = 2.6, H0 = 3.1, top = 3.75;
  cal.add(mesh(rbox(3.3, .32, 1.7, .1), M.std('#1d2027', .35, .4), 0, .16, -.2));
  const cuerpo = new THREE.Group(); cuerpo.position.set(0, .32, 0); cuerpo.rotation.x = -.13; cal.add(cuerpo);
  cuerpo.add(mesh(rbox(W0 + .2, H0 + .25, .34, .06), M.std('#f1ebe0', .9), 0, (top - .32) - H0 / 2 - .05, -.2));
  for (let i = 0; i < 6; i++) cuerpo.add(mesh(rbox(W0 + .08, .03, .3, .01), M.std(i % 2 ? '#e6dfd2' : '#f6f1e8', .9), 0, (top - .32) - H0 - .02 + i * .05, -.18));
  const mkPlano = (tex) => new THREE.Mesh(new THREE.PlaneGeometry(W0, H0 * 760 / 760).translate(0, -H0 / 2, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: .8, envMap: ENV, envMapIntensity: .25, side: THREE.FrontSide }));
  const texN = paginaCal(p, p.dia || 'DÍA|1', p.sub, head); const nueva = mkPlano(texN); nueva.position.set(0, top - .32 + .02, .0); cuerpo.add(nueva);
  let piv = null; if (p.desde) { piv = new THREE.Group(); piv.position.set(0, top - .32 + .02, .02); cuerpo.add(piv); const vieja = mkPlano(paginaCal(p, p.desde, p.subDesde, head)); piv.add(vieja);
    const dorso = new THREE.Mesh(new THREE.PlaneGeometry(W0, H0).translate(0, -H0 / 2, 0), M.std('#efe9dd', .9)); dorso.rotation.y = Math.PI; dorso.position.z = -.002; piv.add(dorso); }
  for (let i = 0; i < 5; i++) { const an = mesh(new THREE.TorusGeometry(.13, .035, 8, 20), M.oro(), -1.0 + i * .5, top - .32 + .05, .02); an.rotation.y = Math.PI / 2; cuerpo.add(an); }
  const gl = glow(head, 6, .25); gl.position.set(cx, 2.2, -1.2); sc.add(gl);
  let cj = null; if (p.entrega) { cj = cajaEnvio({ color: p.colorCaja }); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.72); cj.rotation.y = -.35; sc.add(cj); }
  let H = null; if (p.heroe) { H = crearHeroe(p.heroe, p); H.obj.scale.multiplyScalar(p.escalaHeroe || .62); H.obj.position.set(p.heroeX ?? 1.5, p.heroeY ?? 0, .9); H.obj.rotation.y = -.4; sc.add(H.obj); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1690, cls: p.stickerCls || 'grande', rot: -5 }) : null;
  const lab = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const lejos = p.entrega || p.heroe; camara(cam, t, 0, d, lejos ? [.5, 3.6, 14] : [1.4, 3.4, 11.2], lejos ? [.1, 3.4, 12.4] : [.5, 3.2, 9.6], [lejos ? .15 : cx * .35, 2.45, 0]);
    const f0 = p.desde ? (typeof p.flip === 'number' ? p.flip : d * .22) : 0;
    if (piv) { const k = win(t, f0, f0 + .55); piv.rotation.x = -Math.PI * 1.05 * ease(k); piv.position.y = top - .32 + .02 + (k > .6 ? (k - .6) * 3 : 0); piv.position.z = .02 + Math.sin(k * Math.PI) * .9; piv.rotation.z = k * .5; piv.visible = k < .98; }
    const km = win(t, f0 + (p.desde ? .55 : .25), f0 + (p.desde ? 1.25 : .95)); if (p.marcar !== false && km > 0) redraw(texN, eout(km));
    cuerpo.position.y = .32 + (p.desde && t > f0 + .5 ? Math.abs(Math.sin((t - f0 - .5) * 9)) * .05 * (1 - win(t, f0 + .5, f0 + 1.2)) : 0);
    if (cj) { const kc = win(t, d * .42, d * .42 + .45); cj.visible = kc > 0; cj.position.set(1.55, lerp(5.5, 0, eout(kc)) + (kc >= 1 ? Math.abs(Math.sin((t - d * .42 - .45) * 10)) * .12 * (1 - win(t, d * .42 + .45, d * .42 + 1.1)) : 0), .7); }
    if (H) { H.anim(t, d); }
    if (lab) { cam.updateMatrixWorld(); const tgt = cj || H?.obj || nueva; const [x, y] = proyectar(tgt, cam, [0, cj ? 1.1 : 1.6, 0]); lab.set(Math.min(800, x + 120), y - 150, x, y, win(t, d * .55, d * .55 + .3)); }
    if (st) st.set(win(t, p.stickerT ?? d * .6, (p.stickerT ?? d * .6) + .3)); } };
});
// RESPUESTA (formato "respondo tus comentarios"): burbuja tipo TikTok "Respuesta a …" con la pregunta + persona en escenario o héroe 3D.
// p = {pregunta, de ('Pregunta frecuente'), escenario+persona+accion | heroe, aroma, sticker, stickerY, fijado:true (comentario fijado por la marca: p.texto), cardY}
def('respuesta', (p) => {
  const E = estudio({ rejilla: !p.escenario, fogNear: p.escenario ? 18 : 14, fogFar: p.escenario ? 40 : 34 }); const sc = E.sc, cam = E.cam; const cp = capa();
  let pe = null, H = null, fr = null;
  if (p.escenario) { escenario(sc, p.escenario); pe = persona(p.persona || {}); sc.add(pe); cam.userData.off = .35; if (p.frasco) { fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.36); sc.add(fr); } }
  else { H = crearHeroe(p.heroe || 'frasco', p); sc.add(H.obj); if (p.escalaHeroe && !OBJETOS[p.heroe]) H.obj.scale.setScalar(p.escalaHeroe); cam.userData.off = .1; }
  const card = el('div', '', cp); const fij = !!p.fijado;
  Object.assign(card.style, { position: 'absolute', left: '540px', top: (p.cardY || (fij ? 1240 : (p.escenario ? 1210 : 1330))) + 'px', width: '900px', boxSizing: 'border-box', background: fij ? '#14161c' : '#ffffff', color: fij ? '#fff' : '#14110a', borderRadius: '38px', padding: '30px 40px 34px 150px', boxShadow: '0 24px 70px rgba(0,0,0,.5)', border: fij ? '4px solid var(--acento)' : '0', transformOrigin: '20% 100%' });
  card.innerHTML = `<div style="position:absolute;left:34px;top:34px;width:88px;height:88px;border-radius:50%;background:var(--acento);display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900;color:#0b0f0c">${fij ? '🌿' : '?'}</div>`
    + `<div style="font-size:34px;font-weight:600;opacity:.6;margin-bottom:8px">${fij ? '📌 Fijado por <b style="opacity:1">@ecovital_7</b>' : 'Respuesta a <b>' + (p.de || 'Pregunta frecuente') + '</b>'}</div>`
    + `<div style="font-size:${fij ? 52 : 60}px;font-weight:800;line-height:1.1">${fij ? (p.texto || '') : (p.pregunta || '')}</div>`
    + `<div class="cola" style="position:absolute;left:70px;bottom:-26px;width:0;height:0;border-left:26px solid transparent;border-right:26px solid transparent;border-top:30px solid ${fij ? 'var(--acento)' : '#ffffff'}"></div>`
    + (fij ? '<div class="cor" style="position:absolute;right:30px;bottom:24px;font-size:64px;opacity:0">❤️</div>' : '');
  const cor = card.querySelector('.cor');
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || (fij ? 1620 : 1560), cls: p.stickerCls || '', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t);
    if (pe) { camara(cam, t, 0, d, [p.lado || 0, 2.7, 10.5], [(p.lado || 0) * .4, 2.6, 8.4], [0, 2.2, 0]); animPersona(pe, t, { accion: p.accion || 'hablar', k: eout(win(t, 0, .5)), hablar: p.hablar ?? .7 });
      if (fr) { pe.updateMatrixWorld(true); const v = new THREE.Vector3(); pe.userData.brazos[0].mano.getWorldPosition(v); fr.position.set(v.x, v.y - .05, v.z + .15); fr.rotation.y = .5; animFrasco(fr, t, { expr: 'feliz', bob: 0 }); } }
    else { camara(cam, t, 0, d, [0, 2.6, 13], [0, 2.4, 10.8], [0, 1.7, 0]); H.anim(t, d); H.obj.rotation.y = Math.sin(t * 1.1) * .3; }
    const k = win(t, .05, .45); card.style.opacity = clamp(k * 2.5); card.style.transform = `translate(-50%,0) rotate(${-2 + 2 * eout(k)}deg) scale(${Math.max(.01, back(k))})`;
    if (cor) { const kc = win(t, d * .5, d * .5 + .3); cor.style.opacity = kc; cor.style.transform = `scale(${kc > 0 ? 1.6 - .6 * back(kc) + .08 * Math.sin(t * 9) : 0})`; }
    if (st) st.set(win(t, p.stickerT ?? d * .58, (p.stickerT ?? d * .58) + .3)); } };
});
// --- objetos del café ---
const cafeM = { cereza: c => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .28, clearcoat: .8, clearcoatRoughness: .2, envMap: ENV, envMapIntensity: 1 }) };
function grano(o = {}) { const g = new THREE.Group(); const c = o.tostado ? '#4a2a17' : '#a9b57e'; const m = M.std(c, o.tostado ? .45 : .7);
  const b = mesh(new THREE.SphereGeometry(.5, 28, 20), m); if (o.redondo) b.scale.set(.92, .92, .85); else b.scale.set(.78, 1.08, .5); g.add(b);
  const surco = new THREE.CatmullRomCurve3([[-.02, -.42, 0], [.06, -.2, 0], [-.06, 0, 0], [.06, .2, 0], [-.02, .42, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const sm = mesh(new THREE.TubeGeometry(surco, 30, .045, 6), M.std(o.tostado ? '#2a170c' : '#6f7a4c', .8)); sm.position.z = o.redondo ? .42 : .245; sm.scale.set(1, o.redondo ? .85 : 1.05, 1); g.add(sm); return g; }
function cereza(c = '#c8102e', s = 1) { const g = new THREE.Group(); const m = mesh(new THREE.SphereGeometry(.42 * s, 24, 18), cafeM.cereza(c)); m.scale.set(1, 1.12, 1); g.add(m); g.add(mesh(new THREE.CylinderGeometry(.08 * s, .05 * s, .05 * s, 12), M.std('#3a2a1a', .8), 0, .46 * s, 0)); return g; }
Object.assign(OBJETOS, {
  taza: p => { const g = new THREE.Group(); const blanca = M.std(p.colorTaza || '#f7f4ee', .25); const pts = [[0, 0], [.62, 0], [.68, .06], [.82, 1.1], [.86, 1.2], [.8, 1.2], [.76, 1.12], [.6, .14], [0, .14]].map(([x, y]) => new THREE.Vector2(x, y));
    const cu = mesh(new THREE.LatheGeometry(pts, 48), blanca); cu.material.side = THREE.DoubleSide; g.add(cu); const asa = mesh(new THREE.TorusGeometry(.3, .07, 10, 24, Math.PI * 1.2), blanca, .9, .62, 0); asa.rotation.z = -Math.PI * .6; g.add(asa);
    const cafe = mesh(new THREE.CircleGeometry(.77, 40), M.std('#3b2112', .2)); cafe.rotation.x = -Math.PI / 2; cafe.position.y = 1.05; g.add(cafe); const crema = mesh(new THREE.RingGeometry(.5, .76, 40), M.std('#a0683a', .4)); crema.rotation.x = -Math.PI / 2; crema.position.y = 1.055; g.add(crema);
    const plato = mesh(new THREE.CylinderGeometry(1.25, 1.1, .08, 48), blanca, 0, -.04, 0); g.add(plato);
    const vap = []; for (let i = 0; i < 9; i++) { const s = glow('#ffffff', .55 + (i % 3) * .15, .4); s.userData.f = i / 9; g.add(s); vap.push(s); }
    g.userData.tick = t => vap.forEach((v, i) => { const ph = (t * .45 + v.userData.f) % 1; v.position.set(Math.sin(t * 1.5 + i) * .25 * ph, 1.25 + ph * 2.0, Math.cos(i) * .2); v.material.opacity = Math.sin(ph * Math.PI) * .38; });
    g.position.y = -.6; const w = new THREE.Group(); const inc = new THREE.Group(); inc.rotation.x = p.inclinaTaza ?? .32; inc.add(g); w.add(inc); w.userData.tick = g.userData.tick; return w; },
  cafeto: p => { const g = new THREE.Group(); const cor = M.std('#6b4a2e', .8); const rama = mesh(new THREE.CylinderGeometry(.05, .09, 4.2, 10), cor); rama.rotation.z = Math.PI / 2 - .15; g.add(rama);
    const hojaC = (x, s2) => { const h = hoja('#1f6b33', 1.25); h.position.set(x, s2 * .5, 0); h.rotation.set(s2 * .5, 0, s2 * 1.3 - .15); h.traverse(m => { if (m.material) { m.material = new THREE.MeshPhysicalMaterial({ color: col('#24733a'), roughness: .35, clearcoat: .6, side: THREE.DoubleSide, envMap: ENV }); } }); return h; };
    [-1.6, -.5, .6, 1.6].forEach((x, i) => { g.add(hojaC(x + .15, 1)); g.add(hojaC(x - .05, -1)); });
    const colores = p.colores || ['#c8102e', '#b30f2a', '#d9342b', '#e0a526', '#7da23a', '#c8102e', '#9c0d22', '#d9342b'];
    const racimos = []; [-1.1, 0, 1.1].forEach((x, j) => { const r = new THREE.Group(); r.position.set(x, -.18 + x * .15 * -.15, .1); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const ce = cereza(colores[(i + j * 3) % colores.length], .72); ce.position.set(Math.cos(a) * .32, -.15 + Math.sin(a * 2) * .06, Math.sin(a) * .3); ce.rotation.z = Math.cos(a) * .4; r.add(ce); } g.add(r); racimos.push(r); });
    g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.2) * .04; racimos.forEach((r, i) => r.rotation.x = Math.sin(t * 2 + i) * .06); }; return g; },
  cerezaCafe: p => { const g = cereza(p.color || '#c8102e', 2.2); return g; },
  cerezaAbierta: p => { const g = new THREE.Group(); const R0 = .95; const piel = cafeM.cereza('#c8102e'); const pulpa = M.std('#f3e3b0', .5);
    const mitad = s => { const h = new THREE.Group(); const cas = mesh(new THREE.SphereGeometry(R0, 32, 24, 0, Math.PI), piel); cas.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; cas.material.side = THREE.DoubleSide; h.add(cas);
      const cara = mesh(new THREE.CircleGeometry(R0 * .97, 40), pulpa); cara.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; h.add(cara); return h; };
    const A = mitad(1), B = mitad(-1); g.add(A); g.add(B);
    const sem = [1, -1].map(s => { const gr = grano({}); gr.scale.setScalar(1.05); g.add(gr); return gr; });
    g.add(mesh(new THREE.CylinderGeometry(.12, .08, .25, 12), M.std('#3a2a1a', .8), 0, R0 + .05, 0));
    g.userData.tick = t => { const k = eout(clamp((t - .35) / 1.1)); A.position.x = k * 1.25; B.position.x = -k * 1.25; A.rotation.z = -k * .25; B.rotation.z = k * .25; sem[0].position.set(.17 + k * .55, 0, 0); sem[1].position.set(-.17 - k * .55, 0, 0); sem.forEach((s2, i) => s2.rotation.y = (i ? Math.PI / 2 : -Math.PI / 2) * (1 - k * .75)); };
    g.rotation.y = 0; return g; },
  granoCafe: p => { const g = new THREE.Group(); const gr = grano({ tostado: p.tostado }); gr.scale.setScalar(2.2); gr.rotation.z = p.ladeo ?? .45; g.add(gr); return g; },
  granoTostado: p => OBJETOS.granoCafe({ ...p, tostado: true }),
  granos: p => { const g = new THREE.Group(); [[-1.3, 0, false], [1.3, 0, true]].forEach(([x, y, tos]) => { const gr = grano({ tostado: tos }); gr.scale.setScalar(1.8); gr.position.set(x, y, 0); g.add(gr); }); return g; },
  caracolCafe: p => { const g = new THREE.Group(); const gr = grano({ redondo: true, tostado: p.tostado }); gr.scale.setScalar(2.2); g.add(gr); return g; },
});
Object.assign(SFX, {
  calendario: (st, d, p) => [...(p.desde ? [{ t: st + (typeof p.flip === 'number' ? p.flip : d * .22), tipo: 'whoosh' }] : []), { t: st + (p.desde ? (typeof p.flip === 'number' ? p.flip : d * .22) + .6 : .3), tipo: 'teclas', d: .45 }, ...(p.entrega ? [{ t: st + d * .42 + .45, tipo: 'golpe' }] : []), ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .6), tipo: 'pop' }] : [])],
  respuesta: (st, d, p) => [{ t: st + .12, tipo: 'pop' }, ...(p.fijado ? [{ t: st + d * .5, tipo: 'pop' }] : []), ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .58), tipo: 'golpe' }] : [])],
});


// ======================= MEJORA 2026-11-22 =======================
// Objetos de vainilla: orquídea (flor que abre un día), vainas verdes, vainas curadas negras y atado de vainas.
function vaina(c = '#5c8f2e', largo = 2.2, curva = .25, r = .085, rough = .6) { const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(new THREE.Vector3(Math.sin(k * Math.PI) * curva, -k * largo, 0)); }
  const g = new THREE.Group(); const m = M.std(c, rough); const tubo = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 10, false), m); g.add(tubo);
  g.add(mesh(new THREE.SphereGeometry(r, 10, 8), m, pts[0].x, pts[0].y, 0)); const fin = mesh(new THREE.ConeGeometry(r, r * 2.2, 10), m, pts[12].x, pts[12].y - r, 0); fin.rotation.z = Math.PI; g.add(fin); return g; }
function florVainilla(s = 1) { const g = new THREE.Group(); const crema = '#efe8a6', amar = '#f2d65a';
  [0, 1, 2, 3, 4].forEach(i => { const a = i / 5 * Math.PI * 2 + Math.PI / 2; const piv = new THREE.Group(); piv.rotation.z = a - Math.PI / 2; const h = hoja(i < 3 ? '#e4e39a' : crema, .78); h.scale.set(.5, 1, .5); h.position.y = .48; piv.add(h); g.add(piv); });
  const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector2(.07 + Math.pow(k, 1.6) * .3 + (k > .85 ? Math.sin(k * 40) * .015 : 0), k * .62)); }
  const lab = mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ color: col(amar), roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 })); lab.rotation.x = Math.PI / 2; lab.position.z = .02; g.add(lab);
  g.add(mesh(new THREE.CylinderGeometry(.035, .045, .5, 8), M.std('#f8f4d8', .5), 0, .05, .25)).children; g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  g.scale.setScalar(s); return g; }
function orquidea(p = {}) { const g = new THREE.Group(); const tallo = M.std('#4f8a3a', .6);
  const pts = [[-1.6, -1.6, 0], [-.8, -.6, .1], [0, -.2, 0], [.8, .3, -.1], [1.5, 1.2, 0]].map(a => new THREE.Vector3(...a)); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .07, 8, false), tallo));
  [[-1.1, -1.0, .8], [.4, .05, -.9], [1.2, .85, .7]].forEach(([x, y, r]) => { const h = hoja('#3f8f46', 1.1); h.scale.set(.9, 1, 2.2); h.position.set(x, y, .12); h.rotation.set(.3, 0, r); g.add(h); });
  const flores = []; [[.1, .15, .5, 1], [-.75, -.42, .25, .78]].slice(0, p.flores || 2).forEach(([x, y, z, s]) => { const f = florVainilla(s); f.position.set(x, y + .35, z); f.rotation.set(-.15, .25, 0); g.add(f); flores.push(f); });
  const vns = []; if (p.vainas) for (let i = 0; i < 4; i++) { const v = vaina('#5c8f2e', 1.5, .1, .06); v.position.set(.9 + i * .14, .6, .2 + i * .05); v.rotation.z = -.1 + i * .06; g.add(v); vns.push(v); }
  g.userData.tick = t => { g.rotation.z = Math.sin(t * .9) * .04; flores.forEach((f, i) => { const k = p.abre === undefined ? 1 : clamp((t - (p.abre || 0)) / 1.0); f.scale.setScalar((i ? .78 : 1) * (.25 + .75 * eout(k))); f.rotation.z = Math.sin(t * 1.4 + i) * .06; }); vns.forEach((v, i) => v.rotation.z = -.1 + i * .06 + Math.sin(t * 1.2 + i) * .05); };
  return g; }
Object.assign(OBJETOS, {
  orquidea: p => orquidea(p),
  florVainilla: () => { const f = florVainilla(2.1); const g = new THREE.Group(); g.add(f); g.userData.tick = t => { f.rotation.z = Math.sin(t * 1.2) * .08; f.rotation.y = .45 + Math.sin(t * .7) * .2; f.rotation.x = -.2; }; return g; },
  vainaVerde: () => { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const v = vaina('#5c8f2e', 2.4 - (i % 2) * .3, .18, .1); v.position.set((i - 2) * .32, 1.3, Math.sin(i) * .15); v.rotation.z = (i - 2) * .08; g.add(v); } g.add(mesh(new THREE.TorusGeometry(.5, .07, 8, 20, Math.PI), M.std('#4f8a3a', .6), 0, 1.3, 0)); g.position.y = -.2; return g; },
  vainaNegra: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const v = vaina('#2a1a10', 2.4, .3, .085, .32); v.scale.z = .65; v.position.set((i - 1) * .3, 1.2, 0); v.rotation.z = (i - 1) * .12; g.add(v); } return g; },
  vainas: () => { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const v = vaina('#2a1a10', 2.6, .05, .075, .32); v.scale.z = .7; v.position.set((i - 3) * .16, 1.3, Math.sin(i * 2) * .1); g.add(v); }
    const lazo = mesh(new THREE.TorusGeometry(.62, .05, 8, 28), M.std('#c9a36a', .8), 0, .1, 0); lazo.scale.set(1, .22, 1); lazo.rotation.x = .1; g.add(lazo); g.rotation.z = -.5; return g; },
});
// NOTA (2026-11-22): nota adhesiva (post-it) que vuela y se pega en el frasco, con texto escrito a mano que se va escribiendo.
// p = {notas:[{texto, color, aroma}] (1 o 2 frascos), sticker, stickerY, titulo (html abajo), celebra:true}
function notaTex(texto, color) { return canvasTex(512, 512, (c, w, h, k = 0) => { c.fillStyle = color || '#ffe066'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.08)'); gr.addColorStop(.18, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(0, 0, w * k, h); c.clip(); c.fillStyle = '#1f2a6b'; c.textAlign = 'center'; c.textBaseline = 'middle'; const ls = String(texto).split('|'); ls.forEach((l, i) => { let fs = ls.length > 1 ? 110 : 140; c.font = `900 ${fs}px P`; const mw = c.measureText(l).width; if (mw > 420) { fs = Math.floor(fs * 420 / mw); c.font = `900 ${fs}px P`; } c.save(); c.translate(w / 2, h / 2 + (i - (ls.length - 1) / 2) * 125); c.rotate(-.05); c.transform(1, 0, -.18, 1, 0, 0); c.fillText(l, 0, 0); c.restore(); });
  if (k > .95) { c.strokeStyle = '#c62828'; c.lineWidth = 12; c.beginPath(); c.moveTo(70, h - 90); c.quadraticCurveTo(w / 2, h - 60, w - 70, h - 100); c.stroke(); } c.restore(); }); }
def('nota', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const ns = p.notas || [{ texto: p.texto || 'NO|TOCAR', aroma: p.aroma }]; const doble = ns.length > 1;
  const items = ns.map((n, i) => { const f = frasco({ aroma: n.aroma || (i ? 'citronela' : 'lavanda') }); const s = doble ? .82 : 1.05; f.scale.setScalar(s); f.position.set(doble ? (i ? 1.25 : -1.25) : 0, 0, 0); f.rotation.y = doble ? (i ? -.22 : .22) : 0; sc.add(f);
    const tex = notaTex(n.texto, n.color); const nt = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshStandardMaterial({ map: tex, roughness: .9, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .3 })); nt.castShadow = true; f.userData.rig.add(nt);
    return { f, nt, tex, t0: (doble ? .25 + i * .9 : .35), rot: (i ? .1 : -.09) }; });
  const gl = glow(PAL.acento, 7, .22); gl.position.set(0, 2, -1.5); sc.add(gl);
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1330, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, doble ? [0, 2.6, 12.6] : [.6, 2.5, 11], doble ? [0, 2.3, 10.6] : [0, 2.2, 8.6], [0, 1.15, 0]);
    let shake = 0; items.forEach((it, i) => { const k = win(t, it.t0, it.t0 + .45); const ap = .95 * Math.cos(Math.PI / 6);
      const tx = 0, ty = .74, tz = ap + .05; it.nt.position.set(lerp(1.8 * (i ? 1 : -1), tx, eout(k)), lerp(3.6, ty, eout(k)), lerp(3.2, tz, eout(k))); it.nt.rotation.set(lerp(-1.2, 0, eout(k)), lerp(2.4, 0, eout(k)), lerp(1.6, it.rot, eout(k)));
      const sq = win(t, it.t0 + .45, it.t0 + .7); it.nt.scale.set(1 + Math.sin(sq * Math.PI) * .12, 1 - Math.sin(sq * Math.PI) * .1, 1); it.nt.visible = k > 0;
      if (k > .98 && sq < 1) shake = Math.max(shake, 1 - sq); const kw = win(t, it.t0 + .55, it.t0 + 1.25); if (kw > 0 && (kw < 1 || !it.done)) { redraw(it.tex, kw); if (kw >= 1) it.done = true; }
      animFrasco(it.f, t, { expr: k > 0 && k < 1 ? 'sorpresa' : (i ? 'guiño' : 'feliz'), hablar: .25, fase: i, brazosArriba: p.celebra && t > d * .7, salto: p.celebra && t > d * .7 ? .4 : 0 }); });
    if (shake > 0) { cam.position.x += Math.sin(t * 80) * .05 * shake; cam.position.y += Math.sin(t * 67) * .04 * shake; }
    if (tit) { const k = win(t, .1, .4); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } if (st) st.set(win(t, p.stickerT ?? d * .66, (p.stickerT ?? d * .66) + .3)); } };
});
// ABRIR (2026-11-22, formato unboxing): caja de envío cerrada que tiembla, la cinta se corta, las solapas se abren con luz y el frasco sube con chispas.
// p = {aroma, cerrada:true (solo tiembla y se asoma la luz: gancho), etiqueta, sticker, stickerY, colorCaja}
def('abrir', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cj = cajaEnvio({ color: p.colorCaja }); cj.rotation.y = -.35; sc.add(cj); const u = cj.userData; u.abrir(0); u.cinta.scale.x = 1; u.cinta2.scale.y = 1;
  const luz = glow('#fff2b0', 4, 0); luz.position.set(0, u.h + .3, 0); cj.add(luz); const rayos = new THREE.Group(); for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.ConeGeometry(.35, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color: col('#fff3c0'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); r.position.y = 2; r.rotation.set(Math.sin(i * 2.1) * .35, 0, Math.cos(i * 1.7) * .35); r.geometry.rotateX(Math.PI); rayos.add(r); } rayos.position.y = u.h; cj.add(rayos);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.72); sc.add(fr); fr.visible = false;
  const chispas = []; for (let i = 0; i < 18; i++) { const s = glow(i % 3 ? '#ffe28a' : PAL.acento, .3, .9); sc.add(s); chispas.push(s); }
  const lab = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1360, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, p.cerrada ? [2.8, 5.2, 10] : [3.2, 5.8, 12.4], p.cerrada ? [1.3, 3.8, 7.6] : [1.7, 4.4, 10], [0, p.cerrada ? .9 : 1.7, 0]);
    const a0 = p.cerrada ? 0 : .1, kCut = win(t, d * .2, d * .32), kOp = p.cerrada ? .12 * (.5 + .5 * Math.sin(t * 7)) * win(t, .4, 1) : ease(win(t, d * .3, d * .48));
    const tiembla = p.cerrada ? 1 : 1 - win(t, d * .18, d * .24); cj.rotation.z = Math.sin(t * 28) * .03 * tiembla; cj.position.y = Math.abs(Math.sin(t * 9)) * .08 * tiembla;
    if (!p.cerrada) { u.cinta.scale.x = Math.max(.001, 1 - eout(kCut)); u.cinta.position.x = -u.w / 2 - .08 + (u.w + .16) * eout(kCut); u.cinta2.scale.y = Math.max(.001, 1 - kCut); } u.abrir(kOp);
    luz.material.opacity = p.cerrada ? .5 * win(t, .4, 1) : .9 * win(t, d * .32, d * .45); luz.scale.setScalar(3 + 2 * Math.sin(t * 4) * .2); rayos.children.forEach((r, i) => { r.material.opacity = (p.cerrada ? .1 : .22) * (p.cerrada ? win(t, .4, 1) : win(t, d * .35, d * .5)) * (1 - (p.cerrada ? 0 : win(t, d * .85, d))); }); rayos.rotation.y = t * .5;
    if (!p.cerrada) { const kf = win(t, d * .42, d * .62); fr.visible = kf > 0; fr.position.set(lerp(-.05, -.05, kf), lerp(-.6, 1.65, back(kf)), .05); fr.rotation.y = -.35 + (1 - kf) * 3 + Math.sin(t * 1.5) * .15; animFrasco(fr, t, { expr: kf < 1 ? 'sorpresa' : 'feliz', saluda: kf >= 1, bob: kf >= 1 ? 1 : 0, hablar: .2 });
      chispas.forEach((s, i) => { const k = win(t, d * .45 + (i % 6) * .04, d * .45 + 1.2 + (i % 6) * .04); s.visible = k > 0 && k < 1; const a = i / 18 * Math.PI * 2; s.position.set(Math.cos(a) * 2.2 * eout(k), u.h + .2 + Math.sin(a) * .9 * eout(k) + 2.2 * eout(k) - k * k * 1.6, Math.sin(a) * 1.4 * eout(k)); s.material.opacity = .9 * (1 - k); }); }
    else chispas.forEach(s => s.visible = false);
    if (lab) { cam.updateMatrixWorld(); const [x, y] = proyectar(fr.visible ? fr : cj, cam, [0, fr.visible ? 1.4 : 1.8, 0]); lab.set(Math.min(800, x + 210), y + 60, x + 60, y + 60, win(t, d * .62, d * .62 + .3)); }
    if (st) st.set(win(t, p.stickerT ?? (p.cerrada ? .05 : d * .7), (p.stickerT ?? (p.cerrada ? .05 : d * .7)) + .3)); } };
});
// RULETA (2026-11-22): ruleta 3D LAVANDA/CITRONELA con bombillos que titilan; gira, frena con suspenso en el aroma ganador y sale el frasco de ese aroma con confeti.
// p = {gana:'lavanda'|'citronela', vueltas, titulo, sticker, stickerY}
def('ruleta', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; const n = 6, R0 = 2.1, cy = 3.3;
  const colores = ['#b98cff', '#5fbf6a']; const nombres = ['LAVANDA', 'CITRONELA'];
  const tex = canvasTex(1024, 1024, (c, w, h) => { const cx = w / 2; for (let i = 0; i < n; i++) { const a0 = (i - .5) / n * Math.PI * 2, a1 = (i + .5) / n * Math.PI * 2; c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, cx, a0, a1); c.closePath(); c.fillStyle = colores[i % 2]; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 10; c.stroke();
    c.save(); c.translate(cx, cx); c.rotate(i / n * Math.PI * 2); c.fillStyle = '#fff'; c.font = '900 64px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.fillText(nombres[i % 2], cx * .58, 0); c.font = '400 54px P'; c.fillText(i % 2 ? '🍃' : '💜', cx * .9, 0); c.restore(); }
    c.beginPath(); c.arc(cx, cx, 90, 0, Math.PI * 2); c.fillStyle = '#e8b84a'; c.fill(); });
  const rueda = new THREE.Group(); rueda.position.set(0, cy, 0); sc.add(rueda);
  const disco = new THREE.Mesh(new THREE.CircleGeometry(R0, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: .5, envMap: ENV, envMapIntensity: .4 })); disco.position.z = .13; rueda.add(disco);
  const cuerpo = mesh(new THREE.CylinderGeometry(R0 + .02, R0 + .02, .25, 64), M.std('#1d2027', .4, .4)); cuerpo.rotation.x = Math.PI / 2; rueda.add(cuerpo);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(R0 + .08, .12, 12, 64), M.oro()); aro.position.z = .1; sc.add(aro); aro.position.y = cy;
  const focos = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const b = mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({ color: col('#fff3c0') }), Math.cos(a) * (R0 + .08), cy + Math.sin(a) * (R0 + .08), .26); sc.add(b); focos.push(b); }
  const centro = mesh(new THREE.SphereGeometry(.3, 20, 16), M.oro(), 0, cy, .25); sc.add(centro);
  const flecha = mesh(new THREE.ConeGeometry(.32, .7, 3), M.std('#ff4d4d', .35), 0, cy + R0 + .38, .3); flecha.rotation.z = Math.PI; sc.add(flecha);
  sc.add(mesh(rbox(.5, cy - R0 + .2, .4, .08), M.std('#2b2f38', .4, .4), 0, (cy - R0) / 2, -.2)); sc.add(mesh(rbox(2.4, .2, 1.2, .08), M.std('#2b2f38', .4, .4), 0, .1, -.2));
  const gi = p.gana === 'citronela' ? 3 : 2; const vueltas = p.vueltas || 4; const final = Math.PI / 2 + gi / n * Math.PI * 2 - Math.PI * 2 * vueltas;
  const fr = frasco({ aroma: p.gana || 'lavanda' }); fr.scale.setScalar(.6); sc.add(fr);
  const conf = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ color: col(['#b98cff', '#5fbf6a', '#ffd36e', '#ffffff', '#ff7a9a'][i % 5]), side: THREE.DoubleSide })); sc.add(m); conf.push(m); }
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1250, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [.8, 3.5, 15.2], [0, 3.2, 13.4], [0, 2.5, 0]);
    const tf = d * .58; const k = win(t, .1, tf); const eo = 1 - Math.pow(1 - k, 4); rueda.rotation.z = final * eo + (k >= 1 ? Math.sin((t - tf) * 18) * .03 * Math.exp(-(t - tf) * 5) : 0);
    const vel = k < 1 ? 4 * Math.pow(1 - k, 3) : 0; flecha.rotation.z = Math.PI + Math.sin(t * 40) * .18 * Math.min(1, vel);
    focos.forEach((b, i) => b.material.color.set((Math.floor(t * (k < 1 ? 10 : 4)) + i) % 2 ? '#fff3c0' : (k >= 1 ? colores[gi % 2] : '#8a7a40')));
    const kf = win(t, tf + .1, tf + .55); fr.visible = kf > 0; fr.position.set(1.6, lerp(-1.5, 0, back(kf)), 1.9); fr.rotation.y = -.45; animFrasco(fr, t, { expr: 'feliz', brazosArriba: kf >= 1, salto: kf >= 1 ? .35 : 0, hablar: .2 });
    conf.forEach((m, i) => { const kc = win(t, tf + (i % 8) * .03, tf + 1.8 + (i % 5) * .2); m.visible = kc > 0 && kc < 1; m.position.set(Math.sin(i * 7.3) * 4 * eout(kc) * .7, cy + 1.6 + Math.cos(i * 3.1) * .6 + 2.2 * eout(kc) - kc * kc * 6, 1 + Math.sin(i * 1.9) * 1.2); m.rotation.set(t * 6 + i, t * 4 + i, i); });
    if (kf > 0 && kf < .5) { cam.position.x += Math.sin(t * 80) * .04; }
    if (tit) { const kt = win(t, 0, .3); tit.style.opacity = kt; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(kt)})`; } if (st) st.set(win(t, p.stickerT ?? d * .7, (p.stickerT ?? d * .7) + .3)); } };
});
Object.assign(SFX, {
  nota: (st, d, p) => (p.notas || [0]).flatMap((_, i) => { const t0 = (p.notas || [0]).length > 1 ? .25 + i * .9 : .35; return [{ t: st + t0, tipo: 'whoosh' }, { t: st + t0 + .45, tipo: 'golpe' }, { t: st + t0 + .55, tipo: 'teclas', d: .6 }]; }).concat(p.sticker ? [{ t: st + (p.stickerT ?? d * .66), tipo: 'pop' }] : []),
  abrir: (st, d, p) => p.cerrada ? [{ t: st + .2, tipo: 'golpe' }, ...(p.sticker ? [{ t: st + .1, tipo: 'pop' }] : [])] : [{ t: st + d * .05, tipo: 'golpe' }, { t: st + d * .2, tipo: 'teclas', d: d * .12 }, { t: st + d * .32, tipo: 'whoosh' }, { t: st + d * .5, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .7), tipo: 'golpe' }] : [])],
  ruleta: (st, d, p) => [{ t: st + .1, tipo: 'teclas', d: d * .5 }, { t: st + d * .58, tipo: 'golpe' }, { t: st + d * .58 + .2, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .7), tipo: 'pop' }] : [])],
});

// ===== (2026-11-23) MEJORA DEL DÍA: mata de plátano, pimentones que maduran, naranja, escenario BUS y plantilla TIMBRE =====
// hoja grande de plátano: plano largo que se arquea hacia abajo, con nervio central y rasgaduras
function hojaPlatano(largo = 2.8, ancho = .9, c = '#3f9a4b') {
  const geo = new THREE.PlaneGeometry(largo, ancho, 16, 4); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + largo / 2, y = pos.getY(i); const u = x / largo; const borde = Math.sin(Math.PI * Math.min(1, u * 1.05 + .02)); pos.setY(i, y * (.35 + .65 * borde)); pos.setZ(i, -1.1 * u * u * largo * .45 + Math.abs(y) * .25); pos.setX(i, x); }
  geo.computeVertexNormals();
  const tex = canvasTex(256, 128, (c2, w, h) => { const gr = c2.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c); gr.addColorStop(.5, '#6cbf5a'); gr.addColorStop(1, c); c2.fillStyle = gr; c2.fillRect(0, 0, w, h); c2.strokeStyle = 'rgba(20,70,25,.35)'; c2.lineWidth = 2; for (let i = 0; i < w; i += 9) { c2.beginPath(); c2.moveTo(i, h / 2); c2.lineTo(i + 14, 0); c2.moveTo(i, h / 2); c2.lineTo(i + 14, h); c2.stroke(); } c2.clearRect(70, 0, 3, 34); c2.clearRect(150, h - 40, 3, 40); c2.clearRect(200, 0, 3, 28); c2.fillStyle = '#d7e8a0'; c2.fillRect(0, h / 2 - 3, w, 6); });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .6, side: THREE.DoubleSide, alphaTest: .5, transparent: false, envMap: ENV, envMapIntensity: .4 })); m.castShadow = true; return m; }
// un banano (dedo) curvo que apunta hacia ARRIBA
function dedoBanano(c = '#7fb83a', s = 1) { const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.42 * s, .05 * s, 0), new THREE.Vector3(.5 * s, .55 * s, 0));
  const g = new THREE.Group(); const tubo = mesh(new THREE.TubeGeometry(curva, 14, .085 * s, 7, false), M.std(c, .45)); g.add(tubo); g.add(mesh(new THREE.SphereGeometry(.07 * s, 8, 6), M.std('#3d2a16', .7), .5 * s, .56 * s, 0)); return g; }
// racimo: raquis que cuelga con manos de bananos apuntando hacia arriba y la "bellota" (flor morada) en la punta
export function racimo(o = {}) { const g = new THREE.Group(); const c = o.color || '#7fb83a'; const raq = mesh(new THREE.CylinderGeometry(.07, .08, 2.2, 10), M.std('#6f8a2e', .6), 0, -1.1, 0); g.add(raq);
  const manos = o.manos || 4; for (let m = 0; m < manos; m++) { const y = -.25 - m * .36; const n = 7 - Math.floor(m / 2); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + m * .4; const d = dedoBanano(c, .9 - m * .06); d.position.set(Math.cos(a) * .12, y, Math.sin(a) * .12); d.rotation.y = -a; g.add(d); } }
  const bell = new THREE.Group(); bell.position.y = -2.35; g.add(bell); [0, 1, 2].forEach(i => { const b = mesh(new THREE.ConeGeometry(.24 - i * .05, .7 - i * .12, 14), M.std(['#7a2140', '#8f2a4f', '#a8385e'][i], .45), 0, -.32 - i * .18, 0); b.rotation.x = Math.PI; bell.add(b); });
  g.userData = { bell }; return g; }
// mata de plátano completa: pseudotallo de hojas enrolladas + hojas gigantes que se mecen + racimo + (opcional) colino
export function platanera(o = {}) { const g = new THREE.Group(); const alto = o.alto || 3.2;
  const tt = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#7da84a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = ['#6b9440', '#93bb5c', '#5c8436', '#a7c46a'][i % 4]; c.fillRect(i * 10 + Math.sin(i) * 4, 0, 4 + (i % 3) * 3, h); } c.globalAlpha = .35; c.fillStyle = '#6a4a2a'; for (let i = 0; i < 18; i++) c.fillRect(Math.random() * w, Math.random() * h, 14, 30); });
  const tallo = mesh(new THREE.CylinderGeometry(.26, .36, alto, 24), new THREE.MeshStandardMaterial({ map: tt, roughness: .75, envMap: ENV, envMapIntensity: .3 }), 0, alto / 2, 0); g.add(tallo);
  const hojas = []; const nh = o.hojas || 8; for (let i = 0; i < nh; i++) { const piv = new THREE.Group(); piv.position.y = alto - .05; piv.rotation.y = i / nh * Math.PI * 2 + .3; const h = hojaPlatano(2.6 + (i % 3) * .3, .85, ['#3f9a4b', '#4aa552', '#368a42'][i % 3]); h.position.x = 1.35; piv.add(h); piv.rotation.z = .55 + (i % 2) * .25; const pec = mesh(new THREE.CylinderGeometry(.04, .06, .6, 6), M.std('#6f9a3c', .6), .2, 0, 0); pec.rotation.z = Math.PI / 2; piv.add(pec); g.add(piv); hojas.push(piv); }
  const top = new THREE.Group(); top.position.y = alto + .15; const hoj = mesh(new THREE.ConeGeometry(.12, .9, 10), M.std('#9fd06a', .55), 0, .4, 0); top.add(hoj); g.add(top);
  let rac = null; if (o.racimo !== false) { const piv = new THREE.Group(); piv.position.set(0, alto - .1, 0); const arco = mesh(new THREE.TorusGeometry(.45, .06, 8, 16, Math.PI * .9), M.std('#6f8a2e', .6), .45, 0, 0); arco.rotation.z = 0; piv.add(arco); rac = racimo({ color: o.colorRacimo }); rac.position.set(.92, -.05, 0); rac.scale.setScalar(.8); piv.add(rac); piv.rotation.y = o.giroRacimo ?? -.6; g.add(piv); }
  if (o.colino) { const co = platanera({ alto: 1.0, hojas: 4, racimo: false }); co.scale.setScalar(.55); co.position.set(-.8, 0, .5); g.add(co); g.userData.colino = co; }
  g.userData.tick = t => { hojas.forEach((h, i) => { h.rotation.z = .55 + (i % 2) * .25 + Math.sin(t * 1.6 + i) * .06; h.rotation.x = Math.sin(t * 1.2 + i * 1.7) * .05; }); g.userData.colino?.userData.tick?.(t + 1); };
  return g; }
// corte del "tronco": anillos de hojas enrolladas (como cebolla) + la capa de afuera que se despega
export function corteTallo(o = {}) { const g = new THREE.Group(); const R = 1.1, h = 1.4;
  const cara = canvasTex(512, 512, (c, w) => { const cx = w / 2; for (let i = 0; i < 9; i++) { const r = cx * (1 - i / 9.5); c.beginPath(); c.arc(cx, cx, r, 0, Math.PI * 2); c.fillStyle = i % 2 ? '#e9f2c9' : '#b9d784'; c.fill(); c.strokeStyle = '#7ea24a'; c.lineWidth = 4; c.stroke(); } c.fillStyle = '#f6f9e4'; c.beginPath(); c.arc(cx, cx, 22, 0, Math.PI * 2); c.fill(); });
  const lado = canvasTex(256, 256, (c, w, hh) => { c.fillStyle = '#7da84a'; c.fillRect(0, 0, w, hh); for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#6b9440' : '#93bb5c'; c.fillRect(i * 13, 0, 6, hh); } });
  g.add(mesh(new THREE.CylinderGeometry(R, R, h, 48, 1, true), new THREE.MeshStandardMaterial({ map: lado, roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .3 })));
  const tapa = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ map: cara, roughness: .5, envMap: ENV, envMapIntensity: .3 })); tapa.rotation.x = -Math.PI / 2; tapa.position.y = h / 2 + .001; g.add(tapa);
  const capaP = new THREE.Group(); capaP.position.set(R, 0, 0); const vaina = mesh(new THREE.CylinderGeometry(R + .06, R + .06, h * 1.6, 32, 1, true, -Math.PI * .5, Math.PI * .55), new THREE.MeshStandardMaterial({ map: lado, roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .3 }), -R, .25, 0); capaP.add(vaina); g.add(capaP);
  g.rotation.x = .5; g.userData.tick = t => { capaP.rotation.y = -1.0 * ease(clamp((t - .6) / 1.2)); }; return g; }
// pimentón: cuerpo con 4 lóbulos, brillante, con pedúnculo y cáliz verde
export function pimenton(o = {}) { const g = new THREE.Group(); const geo = new THREE.SphereGeometry(.8, 40, 30); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const th = Math.atan2(z, x); const lob = 1 + .13 * Math.cos(4 * th) * (y < .5 ? 1 : .5); const alto = y > 0 ? 1.05 : 1.2; let yy = y * alto; if (y > .55) yy -= (y - .55) * .5; if (y < -.6) yy += Math.cos(4 * th) * .08 * (-.6 - y) * 3; const est = y < 0 ? 1 - (-y) * .12 : 1; pos.setXYZ(i, x * lob * est, yy, z * lob * est); }
  geo.computeVertexNormals(); const mat = new THREE.MeshPhysicalMaterial({ color: col(o.color || '#3f9a2e'), roughness: .22, clearcoat: 1, clearcoatRoughness: .15, envMap: ENV, envMapIntensity: 1.1 });
  const cuerpo = mesh(geo, mat); g.add(cuerpo); const caliz = mesh(new THREE.CylinderGeometry(.24, .3, .1, 5), M.std('#3c7a26', .6), 0, .64, 0); g.add(caliz); const ped = mesh(new THREE.CylinderGeometry(.06, .08, .45, 8), M.std('#3c7a26', .6), .06, .86, 0); ped.rotation.z = -.35; g.add(ped);
  g.userData.mat = mat; return g; }
const COLORES_PIMENTON = ['#3f9a2e', '#d9c22b', '#f08a1c', '#d8261c'];
export function pimentonMadura(o = {}) { const p = pimenton({ color: COLORES_PIMENTON[0] }); const c = new THREE.Color(); const cs = COLORES_PIMENTON.map(x => col(x)); const per = o.ciclo || 2.4; const g0 = glow('#ffe28a', 3.2, 0); p.add(g0);
  p.userData.tick = t => { const k = clamp((t - .5) / per) * 3; const i = Math.min(2, Math.floor(k)), f = k - i; c.copy(cs[i]).lerp(cs[i + 1], ease(clamp(f))); p.userData.mat.color.copy(c); g0.material.opacity = .25 * Math.max(0, Math.sin(f * Math.PI)); }; return p; }
export function pimentones(o = {}) { const g = new THREE.Group(); const lista = o.colores || [COLORES_PIMENTON[0], COLORES_PIMENTON[1], COLORES_PIMENTON[3]]; lista.forEach((c, i) => { const p = pimenton({ color: c }); p.scale.setScalar(.72); p.position.set((i - (lista.length - 1) / 2) * 1.35, Math.abs(i - 1) * -.05, i === 1 ? .3 : 0); p.rotation.y = i * 1.3; g.add(p); });
  g.userData.tick = t => g.children.forEach((p, i) => { p.position.y = Math.sin(t * 2.2 + i * 1.4) * .08; }); return g; }
// naranja con poros (textura de cáscara) y hojita
export function naranja(o = {}) { const g = new THREE.Group(); const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = o.color || '#f39a1e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? 'rgba(255,200,120,.35)' : 'rgba(170,80,0,.25)'; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1.6, 0, 7); c.fill(); } });
  g.add(mesh(new THREE.SphereGeometry(.85, 36, 26), new THREE.MeshStandardMaterial({ map: tex, roughness: .55, envMap: ENV, envMapIntensity: .6 }))); g.add(mesh(new THREE.CylinderGeometry(.05, .06, .12, 8), M.std('#5b7a2a', .6), 0, .86, 0)); const h = hoja('#4caf50', .45); h.position.set(.2, .95, 0); h.rotation.z = -.9; g.add(h); return g; }
Object.assign(OBJETOS, {
  platanera: p => platanera(p), racimo: p => { const r = racimo(p); r.position.y = 1.3; const g = new THREE.Group(); g.add(r); g.userData.tick = t => { r.rotation.z = Math.sin(t * 1.4) * .06; }; return g; },
  colino: p => platanera({ ...p, colino: true }), mataColino: p => { const g = new THREE.Group(); const m = platanera({ ...p, colino: true }); m.scale.setScalar(p.escalaMata || .52); m.position.y = -1.4; g.add(m); g.userData.tick = t => m.userData.tick(t); return g; }, corteTallo: p => corteTallo(p),
  pimenton: p => pimenton(p), pimentonRojo: () => pimenton({ color: '#d8261c' }), pimentonVerde: () => pimenton({ color: '#3f9a2e' }), pimentonMadura: p => pimentonMadura(p), pimentones: p => pimentones(p), naranja: p => naranja(p),
});
// ESCENARIO BUS (2026-11-23): interior de bus urbano con ventanas por donde pasa la ciudad, tubo amarillo, manijas y sillas; el bus se mece.
function escenarioBus(g) {
  const ciudad = canvasTex(2048, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fd3f2'); gr.addColorStop(1, '#e8f4fb'); c.fillStyle = gr; c.fillRect(0, 0, w, h); let x = 0, i = 0; while (x < w) { const bw = 120 + (i * 53 % 110), bh = 180 + (i * 97 % 260); c.fillStyle = ['#e7c8a0', '#c9d8c5', '#e8b9a6', '#cfd6e8', '#f2e2b8', '#b9c9d9'][i % 6]; c.fillRect(x, h - bh, bw - 10, bh); c.fillStyle = 'rgba(255,255,255,.55)'; for (let yy = h - bh + 24; yy < h - 30; yy += 52) for (let xx = x + 14; xx < x + bw - 34; xx += 36) c.fillRect(xx, yy, 20, 28); if (i % 4 === 1) { c.fillStyle = '#3f8f46'; c.beginPath(); c.arc(x + bw - 5, h - 70, 60, 0, 7); c.fill(); c.fillStyle = '#6b4a2a'; c.fillRect(x + bw - 12, h - 30, 14, 30); } x += bw; i++; } });
  ciudad.wrapS = THREE.RepeatWrapping; ciudad.repeat.set(.55, 1);
  g.add(mesh(new THREE.PlaneGeometry(16, 12), M.std('#dfe5ea', .8), 0, 5, -4.1));
  const ven = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: ciudad, toneMapped: false })); ven.position.set(0, 4.7, -4.05); g.add(ven);
  const marco = M.std('#2b2f36', .4, .5); for (let i = -3; i <= 3; i++) g.add(mesh(rbox(.18, 2.8, .12, .03), marco, i * 2.3, 4.7, -3.98)); g.add(mesh(rbox(14.5, .2, .14, .03), marco, 0, 6.05, -3.98)); g.add(mesh(rbox(14.5, .2, .14, .03), marco, 0, 3.35, -3.98));
  g.add(mesh(rbox(16, 3.2, .1, .02), M.std('#3a7d6b', .6), 0, 1.6, -4.0)); g.add(mesh(rbox(16, .12, .14, .02), M.oro(), 0, 3.2, -3.96));
  [-4.6, 4.6].forEach(x => { g.add(mesh(rbox(2.6, .35, 1.4, .1), M.std('#2f5fa8', .55), x, 1.6, -3.1)); g.add(mesh(rbox(2.6, 1.6, .3, .1), M.std('#2f5fa8', .55), x, 2.5, -3.75)); });
  const amar = M.std('#f2c230', .35, .3); const poste = mesh(new THREE.CylinderGeometry(.07, .07, 8, 12), amar, -2.4, 4, -1.2); g.add(poste); const barra = mesh(new THREE.CylinderGeometry(.06, .06, 14, 12), amar, 0, 7.4, -1.6); barra.rotation.z = Math.PI / 2; g.add(barra);
  const manijas = []; for (let i = -5; i <= 5; i++) { if (i === 0) continue; const m = new THREE.Group(); m.position.set(i * 1.25, 7.4, -1.6); m.add(mesh(new THREE.CylinderGeometry(.03, .03, .55, 6), M.std('#333', .5), 0, -.28, 0)); const aro = mesh(new THREE.TorusGeometry(.16, .035, 8, 18), M.std('#f2f2f2', .4), 0, -.68, 0); m.add(aro); g.add(m); manijas.push(m); }
  const timbre = mesh(rbox(.5, .32, .1, .04), M.std('#d33', .4), -2.4, 3.6, -1.1); g.add(timbre);
  g.userData.tick = t => { ciudad.offset.x = (t * .22) % 1; manijas.forEach((m, i) => m.rotation.z = Math.sin(t * 2.2 + i * .3) * .14); g.rotation.z = Math.sin(t * 1.7) * .006; g.position.y = Math.abs(Math.sin(t * 6)) * .015; };
}
// TIMBRE (2026-11-23, cierre de promo "¡llegó a tu puerta!"): la caja cae en el tapete, el timbre suena (ondas + DING DONG),
// la puerta se abre con luz cálida, la persona sale celebrando y el frasco se asoma de la caja y saluda.
// p = {aroma, cliente:{persona}, sticker, stickerY, stickerT, titulo, colorPuerta, colorPared, ding:'¡DING DONG! 🔔'}
def('timbre', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 46 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const fachada = new THREE.Group(); fachada.position.z = -1.6; sc.add(fachada);
  fachada.add(mesh(new THREE.PlaneGeometry(16, 12), M.std(p.colorPared || '#efe3cf', .9), 0, 5, -.06));
  const lad = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#c4683f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9d6c4'; c.lineWidth = 4; for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 32); c.stroke(); } } }); lad.wrapS = lad.wrapT = THREE.RepeatWrapping; lad.repeat.set(4, 1);
  fachada.add(mesh(new THREE.PlaneGeometry(16, 1.2), new THREE.MeshStandardMaterial({ map: lad, roughness: .9 }), 0, .6, -.04));
  const W2 = 1.9, H2 = 3.4; const marcoM = M.std('#f7f3ea', .5); fachada.add(mesh(rbox(W2 + .5, .3, .3, .05), marcoM, 0, H2 + .15, 0)); [-1, 1].forEach(s => fachada.add(mesh(rbox(.25, H2, .3, .05), marcoM, s * (W2 / 2 + .12), H2 / 2, 0)));
  const interior = mesh(new THREE.PlaneGeometry(W2, H2), M.neon('#ffd9a0'), 0, H2 / 2, -.05); fachada.add(interior);
  const luzP = glow('#ffcf7a', 7, 0); luzP.position.set(0, H2 / 2, .4); fachada.add(luzP);
  const bisagra = new THREE.Group(); bisagra.position.set(-W2 / 2, 0, .02); fachada.add(bisagra);
  const puertaM = M.std(p.colorPuerta || '#2e5d7b', .5); const hojaP = mesh(rbox(W2, H2, .14, .04), puertaM, W2 / 2, H2 / 2, 0); bisagra.add(hojaP);
  [[.55, 2.5], [.55, 1.0], [1.35, 2.5], [1.35, 1.0]].forEach(([x, y]) => bisagra.add(mesh(rbox(.6, 1.1, .05, .03), M.std('#24506b', .5), x, y, .09)));
  bisagra.add(mesh(new THREE.SphereGeometry(.09, 12, 10), M.oro(), W2 - .22, H2 * .47, .14));
  const numero = cartel([{ t: '23', size: 150, color: '#2b2b2b' }], { w: 256, h: 192, ancho: .6, fondo: '#f2c14e', radio: 30 }); numero.position.set(W2 / 2 + .75, H2 - .3, .02); fachada.add(numero);
  const boton = new THREE.Group(); boton.position.set(W2 / 2 + .62, H2 * .5, .05); fachada.add(boton); boton.add(mesh(rbox(.34, .5, .08, .04), M.std('#d9d4c8', .4, .3))); const bt = mesh(new THREE.CylinderGeometry(.09, .09, .08, 16), M.std('#ffcc33', .3, 0, '#ffaa00'), 0, 0, .06); bt.rotation.x = Math.PI / 2; boton.add(bt);
  const ondas = [0, 1, 2].map(i => { const o2 = new THREE.Mesh(new THREE.TorusGeometry(.3, .03, 8, 32), M.neon('#ffd34d')); o2.material = o2.material.clone(); o2.material.transparent = true; boton.add(o2); return o2; });
  const tapete = cartel([{ t: 'BIENVENIDOS', size: 64, color: '#5a3a18', peso: 900 }], { w: 512, h: 256, ancho: 2.4, fondo: '#b98a4e', radio: 24 }); tapete.rotation.x = -Math.PI / 2; tapete.position.set(.2, .02, .9); sc.add(tapete);
  const lamp = mesh(new THREE.SphereGeometry(.16, 12, 10), M.neon('#ffe9b0'), -W2 / 2 - .7, H2 + .2, .25); fachada.add(lamp); const gl = glow('#ffe9b0', 2.2, .6); gl.position.copy(lamp.position); fachada.add(gl);
  const mat1 = mesh(new THREE.CylinderGeometry(.38, .28, .6, 16), M.std('#b85a33', .8), -W2 / 2 - 1.2, .3, .2); fachada.add(mat1); for (let k = 0; k < 6; k++) { const h2 = hoja(['#3f8f46', '#5fae4f'][k % 2], .6); h2.position.set(-W2 / 2 - 1.2 + Math.sin(k * 2.1) * .2, .9 + (k % 3) * .2, .2 + Math.cos(k * 2.1) * .1); h2.rotation.z = Math.sin(k * 1.3) * .8; fachada.add(h2); }
  const cj = cajaEnvio({}); cj.scale.setScalar(.62); cj.rotation.y = -.3; sc.add(cj); const u = cj.userData; u.abrir(0);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.42); sc.add(fr); fr.visible = false;
  const cl = persona(p.cliente || { ropa: '#e07a5f', peinado: 'largo', tono: 2, pelo: '#2b1a10' }); cl.scale.setScalar(.78); cl.position.set(-.45, 0, -1.75); sc.add(cl);
  const din = sticker(cp, p.ding || '¡DING DONG! 🔔', { y: p.dingY || 700, x: 720, rot: 8 }); const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1330, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [2.6, 3.4, 12.5], [1.0, 2.8, 9.6], [.4, 1.9, -.6]);
    const tc = d * .08, kC = win(t, tc, tc + .45); cj.position.set(1.2, lerp(5, 0, kC * kC) + (kC >= 1 ? Math.abs(Math.sin((t - tc - .45) * 9)) * .25 * Math.exp(-(t - tc - .45) * 5) : 0), .75); if (kC > .95 && kC < 1) cam.position.y += .05;
    const tr = d * .26; const press = win(t, tr, tr + .12) - win(t, tr + .2, tr + .32); bt.position.z = .06 - .04 * press; ondas.forEach((o2, i) => { const k = win(t, tr + i * .18, tr + .9 + i * .18); o2.visible = k > 0 && k < 1; o2.scale.setScalar(1 + 5 * k); o2.material.opacity = 1 - k; }); din.set(win(t, tr + .05, tr + .35) * (1 - win(t, d * .62, d * .7)), 8 + Math.sin(t * 20) * 3 * (1 - win(t, tr + .35, tr + .9)));
    const kP = ease(win(t, d * .42, d * .6)); bisagra.rotation.y = -1.75 * kP; luzP.material.opacity = .8 * kP; interior.material.color.set(kP > 0 ? '#ffd9a0' : '#3a2a20');
    cl.position.z = lerp(-1.95, -.75, ease(win(t, d * .5, d * .7))); animPersona(cl, t, { accion: t > d * .62 ? 'celebrar' : 'idle', fase: 1 });
    const kF = win(t, d * .66, d * .8); u.abrir(ease(win(t, d * .6, d * .72))); fr.visible = kF > 0; cj.updateMatrixWorld(true); fr.position.set(cj.position.x, cj.position.y + lerp(.1, .95, back(kF)), cj.position.z); fr.rotation.y = -.2; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: .2 });
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.timbre = (st, d, p) => [{ t: st + d * .08 + .45, tipo: 'golpe' }, { t: st + d * .26, tipo: 'pop' }, { t: st + d * .26 + .32, tipo: 'pop' }, { t: st + d * .42, tipo: 'whoosh' }, { t: st + d * .68, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])];

// ---------- motor de línea de tiempo ----------
// ===================== 2026-11-28: RUEDA DE RECONOCIMIENTO + EXPEDIENTE (formato detective) · sábila, cactus, hojas de otoño =====================
// pared de rueda de reconocimiento: líneas de estatura con números
const texRueda = () => canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#23262f'; c.fillRect(0, 0, w, h); for (let i = 0; i <= 16; i++) { const y = h - i * 60 - 40; const grande = i % 2 === 0; c.fillStyle = grande ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.22)'; c.fillRect(0, y, w, grande ? 5 : 3);
  if (grande) { c.font = '700 34px P'; c.fillStyle = 'rgba(255,255,255,.6)'; c.textAlign = 'left'; c.fillText((i / 2 * .25 + .5).toFixed(2), 14, y - 10); c.textAlign = 'right'; c.fillText((i / 2 * .25 + .5).toFixed(2), w - 14, y - 10); } } });
// RUEDA (2026-11-28): rueda de reconocimiento de "sospechosos" (formato detective / caso misterioso). Pared con líneas de estatura, 2–4 sospechosos (héroes u OBJETOS)
// con su placa numerada y etiqueta; los reflectores se encienden uno por uno (clic) y, si hay culpable, a mitad de escena su luz se vuelve roja, sirena, los demás se apagan
// y la cámara se acerca + sticker CULPABLE. p = {sospechosos:[{heroe, et, escala, y}], culpable: índice (-1 = sin revelar), revela: s, sticker, stickerY, titulo}
def('rueda', (p) => {
  const E = estudio({ fogNear: 16, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.material.opacity = .08;
  const pared = mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshStandardMaterial({ map: texRueda(), roughness: .9, envMap: ENV, envMapIntensity: .2 }), 0, 4.2, -2.6); sc.add(pared);
  const ss = p.sospechosos || [{ heroe: 'gota', et: 'Sospechoso 1' }, { heroe: 'bacteria', et: 'Sospechoso 2' }, { heroe: 'nube', et: 'Sospechoso 3' }]; const n = ss.length, sep = n > 3 ? 1.75 : 2.15; const cul = p.culpable ?? -1;
  const S = ss.map((s, i) => { const x = (i - (n - 1) / 2) * sep; const gp = new THREE.Group(); gp.position.set(x, 0, 0); sc.add(gp);
    const H = crearHeroe(s.heroe || 'gota', { ...p, ...s, grupo: false, giroHeroe: 0 }); H.obj.scale.multiplyScalar(s.escala ?? .7); if (s.y != null) H.obj.position.y = s.y; gp.add(H.obj);
    const placa = cartel([{ t: String(i + 1), size: 150, color: '#111' }], { w: 256, h: 192, ancho: .62, fondo: '#f4f1e8', radio: 18 }); placa.position.set(0, .55, 1.05); placa.rotation.x = -.12; gp.add(placa);
    const foco = new THREE.SpotLight(col('#fff3d6'), 0, 12, .32, .45, 1.2); foco.position.set(x, 7.5, 2.2); foco.target.position.set(x, .8, 0); sc.add(foco); sc.add(foco.target);
    const cono = new THREE.Mesh(new THREE.ConeGeometry(1.15, 6.4, 32, 1, true), new THREE.MeshBasicMaterial({ color: col('#fff3d6'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cono.position.set(x, 4.1, .4); sc.add(cono);
    const circ = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: col('#fff3d6'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); circ.rotation.x = -Math.PI / 2; circ.position.set(x, .02, .4); sc.add(circ);
    const et = etiqueta(cp, s.et || '', { cls: i === cul ? 'mini' : 'mini' }); return { s, x, gp, H, foco, cono, circ, et, i }; });
  const sirena = glow('#ff2a2a', 9, 0); sirena.position.set(0, 6, -2); sc.add(sirena);
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1560, cls: 'grande alerta', rot: -8 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) tit.style.width = '960px';
  return { sc, cam, cp, upd(t, d) { E.tick(t); const rv = cul >= 0 ? (p.revela ?? d * .45) : 1e9; const kr = win(t, rv, rv + .35); const xc = cul >= 0 ? S[cul].x : 0;
    const zIni = n > 3 ? 15.2 : 14.0; camara(cam, t, 0, Math.min(d, rv), [-.5, 3.0, zIni + .9], [.25, 2.8, zIni], [0, 1.75, 0]);
    if (kr > 0) { const k = ease(kr); cam.position.set(lerp(cam.position.x, xc * .85, k), lerp(cam.position.y, 2.7, k), lerp(cam.position.z, 8.6, k)); cam.lookAt(lerp(0, xc * .95, k), lerp(1.75, 1.7, k), 0); if (kr < 1) cam.position.x += Math.sin(t * 80) * .05 * (1 - kr); }
    cam.updateMatrixWorld();
    S.forEach(o => { const t0 = .1 + o.i * .28; const kon = win(t, t0, t0 + .08); const es = o.i === cul; const roja = es && kr > 0; const apaga = cul >= 0 && !es ? kr : 0;
      const c = roja ? '#ff3b3b' : '#fff3d6'; o.foco.color.set(c); o.cono.material.color.set(c); o.circ.material.color.set(c);
      const fl = roja ? .75 + .25 * Math.sin(t * 18) : 1; o.foco.intensity = 260 * kon * (1 - apaga * .85) * fl; o.cono.material.opacity = .085 * kon * (1 - apaga * .8) * fl; o.circ.material.opacity = .32 * kon * (1 - apaga * .8) * fl;
      o.H.anim(t + o.i, d); o.H.obj.rotation.y = Math.sin(t * 1.1 + o.i) * .25; const sal = es ? Math.sin(clamp((t - rv) / .5) * Math.PI) * .45 : 0; o.gp.position.y = Math.max(0, sal); o.gp.scale.setScalar(1 + (es ? .12 * eout(kr) : 0));
      const [ax, ay] = proyectar(o.gp, cam, [0, 2.55, 0]); o.et.e.classList.toggle('b', roja); o.et.set(ax, ay - 70, ax, ay - 20, win(t, t0 + .1, t0 + .4) * (1 - apaga * .6)); });
    sirena.material.opacity = kr > 0 ? .35 * (.5 + .5 * Math.sin(t * 14)) : 0; sirena.position.x = xc;
    if (st) st.set(cul >= 0 ? win(t, rv + .15, rv + .45) : win(t, p.stickerT ?? d * .7, (p.stickerT ?? d * .7) + .3)); if (tit) { const k = win(t, 0, .3); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } } };
});
SFX.rueda = (st, d, p) => [...(p.sospechosos || [1, 2, 3]).map((s, i) => ({ t: st + .1 + i * .28, tipo: 'clic' })), ...((p.culpable ?? -1) >= 0 ? [{ t: st + (p.revela ?? d * .45), tipo: 'golpe' }, { t: st + (p.revela ?? d * .45) + .05, tipo: 'sirena', d: 1.1 }] : [])].concat(p.sticker && (p.culpable ?? -1) < 0 ? [{ t: st + (p.stickerT ?? d * .7), tipo: 'golpe' }] : []);

// EXPEDIENTE (2026-11-28, cierre de promo "caso cerrado"): escritorio de detective de noche con lámpara, taza con vapor y carpeta manila "CASO: …";
// la carpeta se abre, las líneas del informe se escriben a máquina en vivo (teclas), baja un sello de goma, golpea (golpe de cámara) y deja "CASO CERRADO" en rojo;
// el frasco al lado celebra + sticker. p = {titulo ('CASO: EL MAL OLOR'), lineas:[4 textos], sello ('CASO CERRADO'), aroma, sticker, stickerY, stickerT}
function texInforme(p) { const lineas = p.lineas || ['Culpable: las bacterias', 'Pista: sin aluminio', 'Envío: toda Colombia', 'Pago: al recibir']; const total = lineas.reduce((a, b) => a + b.length, 0);
  const tex = canvasTex(1024, 740, (c, w, h, k = 0, ks = 0) => { c.fillStyle = '#f7f3e6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,120,200,.18)'; c.lineWidth = 3; for (let y = 150; y < h; y += 120) { c.beginPath(); c.moveTo(40, y + 30); c.lineTo(w - 40, y + 30); c.stroke(); }
    c.fillStyle = '#1b1b1b'; c.font = '900 58px P'; c.textAlign = 'left'; c.fillText('INFORME', 60, 92); c.fillStyle = '#b3261e'; c.fillRect(60, 108, 250, 6);
    let quedan = Math.floor(k * total); c.font = '800 60px P'; lineas.forEach((L, i) => { const n = Math.max(0, Math.min(L.length, quedan)); quedan -= L.length; const [a, b] = L.split(':'); const s = L.slice(0, n); c.fillStyle = '#222'; c.fillText(s, 70, 168 + i * 120);
      if (n > 0 && n < L.length) { const wx = c.measureText(s).width; c.fillStyle = '#b3261e'; c.fillRect(74 + wx, 128 + i * 120, 6, 52); } });
    if (ks > 0) { c.save(); c.translate(w * .54, h * .83); c.rotate(-.1); c.globalAlpha = Math.min(1, ks * 1.4) * .9; c.strokeStyle = '#d62828'; c.fillStyle = '#d62828'; c.lineWidth = 14; rr(c, -330, -90, 660, 180, 26); c.stroke(); c.lineWidth = 5; rr(c, -308, -68, 616, 136, 18); c.stroke();
      c.font = '900 92px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.sello || 'CASO CERRADO', 0, 6); c.restore(); } });
  return tex; }
function carpetaManila(p) { const g = new THREE.Group(); const man = '#d9b679'; const W = 3.3, D = 2.35;
  g.add(mesh(rbox(W, .05, D, .02), M.std(man, .85), 0, 0, 0)); const pest = mesh(rbox(1.1, .05, .4, .02), M.std(man, .85), -W / 2 + .75, 0, -D / 2 - .15); g.add(pest);
  const inf = texInforme(p); const hoja2 = new THREE.Mesh(new THREE.PlaneGeometry(W * .9, W * .9 * 740 / 1024), new THREE.MeshStandardMaterial({ map: inf, roughness: .9 })); hoja2.rotation.x = -Math.PI / 2; hoja2.position.set(.05, .035, 0); hoja2.receiveShadow = true; g.add(hoja2);
  const piv = new THREE.Group(); piv.position.set(-W / 2, .06, 0); g.add(piv); const tapaTex = canvasTex(1024, 730, (c, w, h) => { c.fillStyle = man; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,80,30,.12)'; for (let i = 0; i < 900; i++) c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    c.fillStyle = '#f4efe2'; rr(c, 180, 230, 660, 230, 18); c.fill(); c.fillStyle = '#1b1b1b'; c.textAlign = 'center'; c.font = '900 70px P'; const tt = (p.titulo || 'CASO: EL MAL OLOR').split(':'); c.fillText((tt[0] || '') + (tt[1] ? ':' : ''), w / 2, 320); c.font = '900 80px P'; c.fillStyle = '#b3261e'; c.fillText((tt[1] || '').trim(), w / 2, 410);
    c.font = '700 40px P'; c.fillStyle = 'rgba(40,30,20,.7)'; c.fillText('CONFIDENCIAL', w / 2, 560); c.strokeStyle = 'rgba(40,30,20,.5)'; c.lineWidth = 4; rr(c, 330, 515, 364, 66, 10); c.stroke(); });
  const frente = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tapaTex, roughness: .85 })); frente.rotation.x = -Math.PI / 2; frente.position.set(W / 2, .012, 0); piv.add(frente);
  const dorso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.std('#cfa967', .85)); dorso.rotation.x = Math.PI / 2; dorso.position.set(W / 2, -.004, 0); piv.add(dorso);
  g.userData = { piv, inf }; return g; }
function selloGoma() { const g = new THREE.Group(); g.add(mesh(rbox(.95, .16, .5, .03), M.std('#3a2a1e', .6), 0, .08, 0)); g.add(mesh(rbox(.9, .05, .45, .02), M.std('#d62828', .5), 0, -.02, 0)); g.add(mesh(new THREE.CylinderGeometry(.1, .14, .55, 16), M.std('#6b4a32', .55), 0, .45, 0)); g.add(mesh(new THREE.SphereGeometry(.24, 20, 16), M.std('#d62828', .35), 0, .82, 0)); return g; }
def('expediente', (p) => {
  const E = estudio({ fogNear: 16, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.material.opacity = .1; E.key.intensity = .7;
  sc.add(mesh(rbox(8.4, .35, 5.2, .06), M.std('#4a2f1d', .5), 0, .85, 0)); [[-3.8, -2.2], [3.8, -2.2], [-3.8, 2.2], [3.8, 2.2]].forEach(([x, z]) => sc.add(mesh(new THREE.CylinderGeometry(.12, .12, .7, 10), M.std('#3a2416', .6), x, .35, z)));
  const car = carpetaManila(p); car.position.set(-.55, 1.06, .35); car.rotation.y = .08; sc.add(car); const U = car.userData;
  const lamp = new THREE.Group(); lamp.position.set(-3.2, 1.03, -1.6); sc.add(lamp); const met = M.std('#1f4d3a', .3, .6); lamp.add(mesh(new THREE.CylinderGeometry(.5, .6, .14, 24), met, 0, .07, 0)); lamp.add(barraEntre(new THREE.Vector3(0, .1, 0), new THREE.Vector3(.5, 2.6, .2), .06, met));
  const pant = mesh(new THREE.ConeGeometry(.7, .8, 28, 1, true), met, .9, 2.75, .45); pant.material.side = THREE.DoubleSide; pant.rotation.z = .85; lamp.add(pant); const bombi = mesh(new THREE.SphereGeometry(.18, 14, 12), M.neon('#fff1c4'), 1.1, 2.55, .5); lamp.add(bombi); const gl = glow('#ffd98a', 3.2, .6); gl.position.set(1.2, 2.45, .55); lamp.add(gl);
  const foco = new THREE.SpotLight(col('#ffe2a8'), 150, 14, .55, .6, 1.3); foco.position.set(-2.0, 3.6, -.9); foco.target.position.set(-.5, 1, .6); foco.castShadow = true; sc.add(foco); sc.add(foco.target);
  const taza = OBJETOS.taza ? OBJETOS.taza({}) : null; if (taza) { taza.scale.setScalar(.36); taza.position.set(-1.55, 1.3, -1.6); sc.add(taza); }
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.62); fr.position.set(1.35, 1.03, -1.75); fr.rotation.y = -.25; sc.add(fr);
  const sg = selloGoma(); sc.add(sg); const chis = []; for (let i = 0; i < 16; i++) { const s = glow(['#ff4d4d', '#ffffff', PAL.acento][i % 3], .24, 0); s.userData = { a: i / 16 * Math.PI * 2, v: .8 + (i % 4) * .3 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tA = .15, tE = .85, tW = d * .52, tS = d * .6; const ka = ease(win(t, tA, tE)); U.piv.rotation.z = Math.PI * .985 * ka;
    const kw = win(t, tE, tW); const golpe = t >= tS + .32; const ks = golpe ? win(t, tS + .32, tS + .5) : 0; redraw(U.inf, kw, ks);
    const ky = win(t, tS, tS + .32), ku = win(t, tS + .45, tS + .85); const yS = lerp(4.6, 1.12, ky * ky) + lerp(0, 3.2, eout(ku)); sg.position.set(lerp(1.4, -.15, ky) + ku * 1.2, yS, lerp(-.4, 1.1, ky)); sg.rotation.set(0, -.2, lerp(.5, 0, ky) - ku * .4); sg.visible = t > tS - .05 && ku < 1;
    const k1 = ease(win(t, 0, tW)); cam.position.set(lerp(.4, -.3, k1), lerp(10.2, 9.0, k1), lerp(7.6, 6.2, k1)); cam.lookAt(lerp(0, -.45, k1), 1.0, lerp(-.3, .2, k1));
    const kf = ease(win(t, tS + .6, d)); if (kf > 0) { cam.position.x += kf * .5; cam.position.y -= kf * 1.8; cam.position.z += kf * 1.0; cam.lookAt(lerp(-.45, .3, kf), lerp(1.0, 1.4, kf), lerp(.2, -.5, kf)); }
    if (golpe && t < tS + .62) { cam.position.y += Math.sin(t * 90) * .08 * (1 - (t - tS - .32) / .3); }
    taza?.userData.tick?.(t); const fin = t > tS + .5; fr.position.y = 1.03 + (fin ? Math.abs(Math.sin((t - tS) * 6)) * .25 * clamp(1 - (t - tS - .5) / 1.6) : 0); animFrasco(fr, t, { expr: !fin && ky > 0 ? 'sorpresa' : 'feliz', saluda: fin, hablar: fin ? .3 : 0 });
    const tc = t - tS - .35; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.6; s.position.set(-.15 + Math.cos(u.a) * r, 1.3 + tc * 1.2 + Math.sin(u.a * 2) * .2, 1.1 + Math.sin(u.a) * r * .6); s.material.opacity = .9 * clamp(1 - tc / 1.1); });
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); } };
});
SFX.expediente = (st, d, p) => [{ t: st + .2, tipo: 'whoosh' }, { t: st + .85, tipo: 'teclas', d: d * .52 - .9 }, { t: st + d * .6 + .3, tipo: 'sello' }, { t: st + d * .6 + .55, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])];

// ---------- objetos del día: sábila (Aloe vera), cactus, corte de la hoja con gel, hojas de otoño, árbol de otoño, banano que madura ----------
function hojaSabila(L = 2.1, Wd = .44, T = .17, color = '#6a9f5e') {
  const sh = new THREE.Shape(); sh.moveTo(-Wd / 2, 0); sh.quadraticCurveTo(-Wd * .5, L * .5, 0, L); sh.quadraticCurveTo(Wd * .5, L * .5, Wd / 2, 0); sh.lineTo(-Wd / 2, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: true, bevelThickness: T * .5, bevelSize: .05, bevelSegments: 3, curveSegments: 18 }); geo.translate(0, 0, -T / 2);
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = clamp(y / L); pos.setZ(i, pos.getZ(i) * (1 - k * .75) + k * k * .55); pos.setX(i, pos.getX(i) * (1 - k * .15)); } geo.computeVertexNormals();
  const g = new THREE.Group(); g.add(mesh(geo, new THREE.MeshPhysicalMaterial({ color: col(color), roughness: .42, clearcoat: .55, clearcoatRoughness: .35, envMap: ENV, envMapIntensity: .7 })));
  const dm = M.std('#eef3d2', .5); const pm = new THREE.MeshStandardMaterial({ color: col('#dfe9c4'), roughness: .6, transparent: true, opacity: .7 });
  for (let j = 1; j < 9; j++) { const k = j / 10, y = k * L, x = Wd / 2 * (1 - Math.pow(k, 1.3)) * (1 - k * .15) + .04, z = k * k * .55; [-1, 1].forEach(s => { const d2 = mesh(new THREE.ConeGeometry(.028, .1, 6), dm, s * x, y, z); d2.rotation.z = -s * Math.PI / 2 + s * .3; g.add(d2); }); }
  for (let j = 0; j < 9; j++) { const k = .12 + j * .08, y = k * L, x = Math.sin(j * 2.7) * Wd * .25 * (1 - k), z = k * k * .55 + T * .52 * (1 - k * .75) + .005; const s2 = mesh(new THREE.CircleGeometry(.03 + (j % 3) * .008, 10), pm, x, y, z); g.add(s2); }
  return g; }
export function sabila(o = {}) { const g = new THREE.Group(); const terr = M.std('#c0643a', .8); const mat = mesh(new THREE.CylinderGeometry(.85, .62, .85, 28), terr, 0, .42, 0); g.add(mat); g.add(mesh(new THREE.TorusGeometry(.85, .07, 10, 28), terr, 0, .85, 0)).children.at(-1).rotation.x = Math.PI / 2;
  g.add(mesh(new THREE.CircleGeometry(.8, 28), M.std('#3b2a1e', .95), 0, .8, 0)).children.at(-1).rotation.x = -Math.PI / 2;
  const hojas = []; const N = o.hojas || 13; for (let i = 0; i < N; i++) { const k = i / N; const piv = new THREE.Group(); piv.rotation.order = 'YXZ'; const L = 2.3 - k * 1.0; const h = hojaSabila(L, .46 - k * .12, .18 - k * .05, i % 2 ? '#6a9f5e' : '#5f965a'); piv.add(h);
    piv.position.set(0, .82, 0); piv.rotation.set(.62 - k * .5, i * 2.4, 0); g.add(piv); hojas.push(piv); }
  g.userData.tick = t => hojas.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.3 + i) * .03; }); if (o.escalaSabila) g.scale.setScalar(o.escalaSabila); g.position.y = -1.2 + (o.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
export function cactus(o = {}) { const g = new THREE.Group(); const verde = new THREE.MeshPhysicalMaterial({ color: col('#4f9a52'), roughness: .5, clearcoat: .3, envMap: ENV, envMapIntensity: .6 });
  const prof = (L, R) => { const pts = []; for (let i = 0; i <= 24; i++) { const k = i / 24; const y = k * L; const r = R * (k > .82 ? Math.sqrt(Math.max(0, 1 - Math.pow((k - .82) / .18, 2))) : 1); pts.push(new THREE.Vector2(Math.max(.001, r), y)); } return pts; };
  const cuerpo = mesh(costillas(new THREE.LatheGeometry(prof(2.7, .55), 48), 10, .07), verde, 0, .75, 0); g.add(cuerpo);
  const brazo = (s, y0, L) => { const b = new THREE.Group(); b.position.set(s * .5, y0, 0); const cod = mesh(new THREE.CapsuleGeometry(.24, .55, 6, 16), verde, s * .42, 0, 0); cod.rotation.z = Math.PI / 2; b.add(cod); b.add(mesh(costillas(new THREE.LatheGeometry(prof(L, .27), 32), 8, .04), verde, s * .78, -.05, 0)); g.add(b); };
  brazo(1, 2.0, 1.1); brazo(-1, 1.55, .9);
  const esp = new THREE.InstancedMesh(new THREE.ConeGeometry(.018, .14, 5), M.std('#f3eedc', .5), 220); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(); let n = 0;
  for (let j = 0; j < 10 && n < 220; j++) { const a = j / 10 * Math.PI * 2; for (let y = .9; y < 3.2 && n < 220; y += .2) { const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); v.set(dir.x * .62, y, dir.z * .62); q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m4.compose(v, q, new THREE.Vector3(1, 1, 1)); esp.setMatrixAt(n++, m4); } }
  esp.count = n; g.add(esp); const flor = new THREE.Group(); flor.position.set(0, 3.47, 0); for (let i = 0; i < 8; i++) { const pt = mesh(new THREE.SphereGeometry(.12, 10, 8), M.std('#ff6fa5', .5), Math.cos(i / 8 * 6.28) * .13, 0, Math.sin(i / 8 * 6.28) * .13); pt.scale.set(1, .45, 1.6); pt.rotation.y = -i / 8 * 6.28; flor.add(pt); } flor.add(mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#ffd84a', .5))); g.add(flor);
  const terr = M.std('#c0643a', .8); g.add(mesh(new THREE.CylinderGeometry(.85, .62, .85, 28), terr, 0, .42, 0)); g.add(mesh(new THREE.CircleGeometry(.8, 28), M.std('#d8c08f', .95), 0, .83, 0)).children.at(-1).rotation.x = -Math.PI / 2;
  g.position.y = -1.6 + (o.alzar || 0); const w = new THREE.Group(); w.add(g); return w; }
export function sabilaCorte(o = {}) { const g = new THREE.Group(); const L = 2.6; const forma = (s) => { const sh = new THREE.Shape(); sh.moveTo(-1.0 * s, .05 * s); sh.quadraticCurveTo(-.2 * s, -.95 * s, 0, -.72 * s); sh.quadraticCurveTo(.2 * s, -.95 * s, 1.0 * s, .05 * s); sh.quadraticCurveTo(0, .42 * s, -1.0 * s, .05 * s); return sh; };
  const ext = forma(1); const hueco = forma(.8); const hp = new THREE.Path(hueco.getPoints(40).map(p2 => new THREE.Vector2(p2.x, p2.y - .07))); ext.holes.push(hp);
  const inner = new THREE.Group(); inner.position.z = -L / 2; g.add(inner);
  inner.add(mesh(new THREE.ExtrudeGeometry(ext, { depth: L, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 24 }), new THREE.MeshPhysicalMaterial({ color: col('#4a8546'), roughness: .5, clearcoat: .25, envMap: ENV, envMapIntensity: .5 })));
  const gelM = new THREE.MeshPhysicalMaterial({ color: col('#e4f6d4'), roughness: .04, transparent: true, opacity: .78, clearcoat: 1, clearcoatRoughness: .03, envMap: ENV, envMapIntensity: 1.6, emissive: col('#cfeebc'), emissiveIntensity: .18 });
  const gsh = new THREE.Shape(hueco.getPoints(40).map(p2 => new THREE.Vector2(p2.x * .99, p2.y * .99 - .07))); inner.add(mesh(new THREE.ExtrudeGeometry(gsh, { depth: L + .06, bevelEnabled: true, bevelThickness: .08, bevelSize: .03, bevelSegments: 4, curveSegments: 24 }), gelM));
  inner.children.forEach(m => { const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const f = lerp(.42, 1, clamp(pos.getZ(i) / L)); pos.setX(i, pos.getX(i) * f); pos.setY(i, pos.getY(i) * f); } m.geometry.computeVertexNormals(); });
  const gotas = [0, 1, 2].map(i => { const gt = gota('#e4f6d4', .1); gt.children.forEach(m => m.material = gelM); gt.rotation.z = Math.PI; g.add(gt); return gt; });
  g.userData.tick = t => gotas.forEach((gt, i) => { const ph = ((t * .55 + i * .33) % 1); gt.position.set(-.35 + i * .35, -.62 - ph * 1.3, L / 2 + .12); gt.scale.setScalar(ph < .15 ? ph / .15 : 1); gt.visible = true; });
  g.rotation.y = -.95; g.rotation.x = .3; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
// hojas de otoño (forma de hoja de arce con nervaduras); cambia de color en vivo
const COL_OTONO = { verde: '#3c8f3a', amarillo: '#f2c62e', naranja: '#f08a1c', rojo: '#c8321e' };
const PUNTOS_ARCE = [[0, -.55], [.12, -.45], [.55, -.5], [.45, -.3], [.95, 0], [.7, .1], [.85, .45], [.55, .35], [.5, .7], [.3, .5], [0, 1.0], [-.3, .5], [-.5, .7], [-.55, .35], [-.85, .45], [-.7, .1], [-.95, 0], [-.45, -.3], [-.55, -.5], [-.12, -.45]];
const formaArce = () => { const sh = new THREE.Shape(); PUNTOS_ARCE.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath(); return sh; };
function mezclaOtono(paradas, k) { const n = paradas.length - 1; if (n <= 0) return col(COL_OTONO[paradas[0]] || paradas[0]); const f = clamp(k) * n, i = Math.min(n - 1, Math.floor(f)); return col(COL_OTONO[paradas[i]] || paradas[i]).lerp(col(COL_OTONO[paradas[i + 1]] || paradas[i + 1]), f - i); }
export function hojaOtono(o = {}) { const g = new THREE.Group(); const paradas = o.paradas || (o.hasta === 'rojo' ? ['verde', 'amarillo', 'naranja', 'rojo'] : o.hasta === 'naranja' ? ['verde', 'amarillo', 'naranja'] : ['verde', 'amarillo']);
  const fija = o.colorFijo ? col(COL_OTONO[o.colorFijo] || o.colorFijo) : null; const mat = new THREE.MeshPhysicalMaterial({ color: fija || mezclaOtono(paradas, 0), roughness: .5, clearcoat: .25, envMap: ENV, envMapIntensity: .6, side: THREE.DoubleSide });
  const hj = mesh(new THREE.ExtrudeGeometry(formaArce(), { depth: .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelSegments: 2 }), mat); hj.position.z = -.015; g.add(hj);
  const vm = new THREE.MeshStandardMaterial({ color: (fija || mezclaOtono(paradas, 0)).clone().multiplyScalar(.7), roughness: .6 }); const c0 = new THREE.Vector3(0, -.45, .04);
  [[0, .92], [.88, .02], [-.88, .02], [.8, .42], [-.8, .42], [.48, -.45], [-.48, -.45]].forEach(([x, y]) => g.add(barraEntre(c0, new THREE.Vector3(x * .92, y * .92, .04), .012, vm)));
  g.add(barraEntre(new THREE.Vector3(0, -.5, 0), new THREE.Vector3(.05, -1.15, 0), .03, vm)); const hal = glow(COL_OTONO.amarillo, 3.2, 0); hal.position.z = -.3; g.add(hal);
  if (!fija && o.cambia !== false) { const t0 = o.ciclo ?? .6, dur = o.durCambio ?? 2.0; g.userData.tick = t => { const k = ease(win(t, t0, t0 + dur)); const c = mezclaOtono(paradas, k); mat.color.copy(c); vm.color.copy(c).multiplyScalar(.7); hal.material.color.copy(c); hal.material.opacity = .45 * Math.sin(Math.min(1, k * 1.2) * Math.PI * .5) * (k > 0 ? 1 : 0); }; }
  g.scale.setScalar(o.escalaHoja ?? 1.5); g.position.y = o.alzar || 0; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
export function arbolOtono(o = {}) { const g = new THREE.Group(); const cor = M.std('#5a3d28', .8); g.add(mesh(new THREE.CylinderGeometry(.2, .34, 2.4, 12), cor, 0, 1.2, 0));
  [[.9, 3.1, .3], [-.95, 2.9, -.2], [.2, 3.6, -.4], [-.3, 3.3, .6]].forEach(([x, y, z]) => g.add(barraEntre(new THREE.Vector3(0, 2.0, 0), new THREE.Vector3(x, y, z), .09, cor)));
  const N = 340; const geo = new THREE.ShapeGeometry(formaArce()); const ins = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: .6, side: THREE.DoubleSide }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); const datos = []; let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const metas = ['amarillo', 'naranja', 'rojo', 'amarillo', 'naranja']; for (let i = 0; i < N; i++) { const u = rnd() * Math.PI * 2, v = Math.acos(2 * rnd() - 1), r = Math.cbrt(rnd()); const p2 = new THREE.Vector3(Math.sin(v) * Math.cos(u) * 1.9 * r, 3.3 + Math.cos(v) * 1.25 * r, Math.sin(v) * Math.sin(u) * 1.5 * r);
    e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); const s = .2 + rnd() * .1; m4.compose(p2, q, new THREE.Vector3(s, s, s)); ins.setMatrixAt(i, m4); datos.push({ meta: metas[i % 5], d: rnd(), base: rnd() }); ins.setColorAt(i, col(COL_OTONO.verde).offsetHSL(0, 0, (rnd() - .5) * .1)); }
  g.add(ins); const caen = []; for (let i = 0; i < 14; i++) { const h = hojaOtono({ colorFijo: metas[i % 5], escalaHoja: .22 }); h.userData.f = { x: (rnd() - .5) * 3.2, z: (rnd() - .5) * 2, o: rnd() * 3, w: 1 + rnd() }; g.add(h); caen.push(h); }
  for (let i = 0; i < 22; i++) { const h = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col(COL_OTONO[metas[i % 5]]), roughness: .7, side: THREE.DoubleSide })); h.rotation.set(-Math.PI / 2, 0, rnd() * 6); h.scale.setScalar(.22); h.position.set((rnd() - .5) * 3.4, .02, (rnd() - .5) * 2.4); h.userData.suelo = true; g.add(h); }
  const t0 = o.ciclo ?? .4, dur = o.durCambio ?? 2.2; const c = new THREE.Color();
  g.userData.tick = t => { datos.forEach((dd, i) => { const k = ease(win(t, t0 + dd.d * dur * .6, t0 + dd.d * dur * .6 + dur * .4)); c.copy(col(COL_OTONO.verde)).lerp(col(COL_OTONO[dd.meta]), k); ins.setColorAt(i, c); }); ins.instanceColor.needsUpdate = true; g.rotation.z = Math.sin(t * .9) * .012;
    caen.forEach(h => { const f = h.userData.f; const tt = t - t0 - 1 - f.o * .5; if (tt < 0) { h.visible = false; return; } const ph = (tt / 3.2) % 1; h.visible = true; h.position.set(f.x + Math.sin(ph * 9 * f.w) * .35, lerp(3.6, .05, ph), f.z + Math.cos(ph * 7) * .2); h.rotation.set(ph * 8, ph * 5 * f.w, Math.sin(ph * 12) * .8); }); };
  g.position.y = -2.2; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
export function bananoMadura(o = {}) { const g = banano({ color: COL_OTONO.verde }); const ms = [g.children[0].material, g.children[2].material]; const v = col('#5f9e35'), a = col('#f6d23c'); ms.forEach(m => m.color.copy(v)); const t0 = o.ciclo ?? .8, dur = o.durCambio ?? 1.8;
  g.userData.tick = t => { const k = ease(win(t, t0, t0 + dur)); ms.forEach(m => m.color.copy(v).lerp(a, k)); }; return g; }
Object.assign(OBJETOS, { sabila: p => sabila(p), cactus: p => cactus(p), sabilaCorte: p => sabilaCorte(p), hojaOtono: p => hojaOtono(p), hojaVerde: p => hojaOtono({ ...p, colorFijo: 'verde' }), hojaAmarilla: p => hojaOtono({ ...p, colorFijo: 'amarillo' }), hojaRoja: p => hojaOtono({ ...p, colorFijo: 'rojo' }), arbolOtono: p => arbolOtono(p), bananoMadura: p => bananoMadura(p), selloGoma: () => selloGoma(), carpeta: p => carpetaManila(p) });
const API_EXTRA = {}; Object.assign(API_EXTRA, { sabila, cactus, sabilaCorte, hojaOtono, arbolOtono, bananoMadura, selloGoma, carpetaManila, texInforme, formaArce, COL_OTONO }); // (2026-11-28)

let SPEC = null; const ESC = []; let CAP = null, PASOS = null, MARCA = null;
export async function init(spec) {
  SPEC = spec; setPaleta(spec.paleta || 'bosque'); document.body.classList.toggle('editorial', spec.estilo === 'editorial'); await Promise.all(['900 60px P','800 60px P','700 60px P','600 60px P','500 60px P','400 60px P','900 60px PF','800 60px PF','italic 700 60px PF','italic 700 60px CG','italic 600 60px CG','700 60px CG'].map(f => document.fonts.load(f).catch(() => null))); await document.fonts.ready;
  FONT3D = await new FontLoader().loadAsync('fuentes/helvetiker_bold.typeface.json');
  if (spec.custom) { try { (new Function('API', spec.custom))(API); } catch (e) { console.error('custom', e); } }
  for (const s of spec.scenes) { if (s.paleta) setPaleta(s.paleta); const f = PLANTILLAS[s.plantilla || 'gancho'] || PLANTILLAS.gancho; const o = f(s.p || {}, spec); o.cp.style.display = 'none'; ESC.push({ ...s, ...o }); setPaleta(spec.paleta || 'bosque'); }
  CAP = el('div', 'caps'); if (spec.pasos) { PASOS = el('div', 'pasos'); for (let i = 1; i <= spec.pasos; i++) el('div', 'pd', PASOS, String(i)); }
  if (spec.marca) MARCA = el('div', 'marca', OV, '@ecovital_7');
  await Promise.all([...document.querySelectorAll('img')].map(i => i.decode().catch(() => null))); // (2026-12-07) fotos del estilo editorial
  window.SFX = sfxEventos(spec); return true;
}
export const API = { THREE, PLANTILLAS, OBJETOS, PANTALLAS, SFX, def, cajaEnvio, estudio, camara, capa, el, etiqueta, sticker, chip, proyectar, frasco, animFrasco, persona, animPersona, aerosol, nubeOlor, gota, lavanda, manzanilla, hoja, caja, celular, pedestal, relojArena, animReloj, moto, casa, texto3D, cartel, escenario, crearHeroe, glow, mesh, rbox, M, canvasTex, redraw, rr, clamp, lerp, ease, eout, back, elastic, win, get PAL() { return PAL; } };
Object.assign(API, { aguacate, aguacateAbierto, banano, bolsaPapel, toalla, botella, maletaGym }); // (2026-11-20)
Object.assign(API, { grano, cereza, paginaCal }); // (2026-11-21)
Object.assign(API, { vaina, florVainilla, orquidea, notaTex }); // (2026-11-22)
Object.assign(API, API_EXTRA); // (2026-11-28)
Object.assign(API, { platanera, racimo, corteTallo, pimenton, pimentonMadura, pimentones, naranja, hojaPlatano, dedoBanano }); // (2026-11-23)
window.API = API;

function sfxEventos(spec) { const ev = []; spec.scenes.forEach((s, i) => { const st = spec.timeline.scenes[i].start; if (i) ev.push({ t: st - .12, tipo: 'whoosh' }); if (['pedestal', 'ingredientes', 'dato', 'versus'].includes(s.plantilla)) ev.push({ t: st + .4, tipo: 'pop' }); if (['sello', 'entrega', 'regalo', 'persona'].includes(s.plantilla) && (s.p?.sticker || s.plantilla === 'sello' || s.plantilla === 'entrega')) ev.push({ t: st + (s.plantilla === 'sello' ? spec.timeline.scenes[i].d * .35 : spec.timeline.scenes[i].d * .55) + .2, tipo: 'golpe' }); if (s.plantilla === 'comentario') ev.push({ t: st + .4, tipo: 'teclas', d: spec.timeline.scenes[i].d * .5 }); if (s.plantilla === 'contador' || s.plantilla === 'paso') ev.push({ t: st + .05, tipo: 'golpe' }); if (s.plantilla === 'mapa') { const d = spec.timeline.scenes[i].d; const n = (s.p?.ciudades || [0,0,0,0,0,0]).length; for (let j = 0; j < n; j++) ev.push({ t: st + .45 + j * (d * .62) / n, tipo: 'pop' }); if (s.p?.sticker) ev.push({ t: st + d * .72 + .15, tipo: 'golpe' }); } if (s.plantilla === 'lupa') { const d = spec.timeline.scenes[i].d; ev.push({ t: st + d * .45, tipo: 'golpe' }); if (s.p?.sticker) ev.push({ t: st + d * .7 + .15, tipo: 'pop' }); } if (SFX[s.plantilla]) ev.push(...SFX[s.plantilla](st, spec.timeline.scenes[i].d, s.p || {})); if (s.plantilla === 'quiz') { const d = spec.timeline.scenes[i].d; (s.p?.opciones || [0, 0]).forEach((_, j) => ev.push({ t: st + .3 + j * .22, tipo: 'pop' })); ev.push({ t: st + (s.p?.revela ?? d * .55), tipo: 'golpe' }); } }); return ev; }

function drawCaps(t) {
  const tl = SPEC.timeline; const W_ = tl.words; let ci = -1; for (let i = 0; i < tl.chunks.length; i++) { const [a, b] = tl.chunks[i]; const fin = i + 1 < tl.chunks.length ? W_[tl.chunks[i + 1][0]].s : W_[b].e + .6; if (t >= W_[a].s - .08 && t < fin) { ci = i; break; } }
  if (ci < 0) { CAP.innerHTML = ''; return; } const [a, b] = tl.chunks[ci]; const res = (SPEC.resaltar || []).map(x => x.toLowerCase());
  let html = ''; for (let i = a; i <= b; i++) { const w = W_[i]; const limpio = w.w.toLowerCase().replace(/[^\wáéíóúñü]/gi, ''); const act = t >= w.s && t < (i < b ? W_[i + 1].s : w.e + .3); const pas = t >= w.s;
    const cls = ['w', act ? 'act' : '', pas ? 'pas' : '', res.includes(limpio) ? 'res' : ''].join(' '); html += `<span class="${cls}">${w.w}</span> `; }
  if (CAP.dataset.k !== ci + ':' + html.length + ':' + html.split('act').length) { CAP.innerHTML = html; CAP.dataset.k = ci + ':' + html.length + ':' + html.split('act').length; }
  const k = win(t, W_[a].s - .08, W_[a].s + .12); CAP.style.transform = `translate(-50%,0) scale(${.92 + .08 * eout(k)})`; CAP.style.opacity = clamp(k * 1.5);
}
export function renderAt(t) {
  const tl = SPEC.timeline; let i = 0; for (let j = 0; j < tl.scenes.length; j++) if (t >= tl.scenes[j].start) i = j;
  const s = ESC[i], lt = t - tl.scenes[i].start, d = tl.scenes[i].d;
  ESC.forEach((e, j) => e.cp.style.display = j === i ? 'block' : 'none');
  document.body.classList.toggle('editorial', SPEC.estilo === 'editorial' || s.plantilla === 'revista'); // (2026-12-07) escenas 'revista' dentro de videos 3D
  if (s.paleta) setPaleta(s.paleta); else setPaleta(SPEC.paleta || 'bosque');
  s.upd(lt, d);
  // transición tipo "whip": desenfoque + destello al entrar/salir
  const tin = clamp(1 - lt / .18), tout = clamp((lt - (d - .12)) / .12); const bl = Math.max(tin, tout) * 14;
  canvas.style.filter = bl > .3 ? `blur(${bl}px) brightness(${1 + Math.max(tin, tout) * .5})` : 'none'; if (i === 0) canvas.style.filter = 'none';
  s.cam.updateMatrixWorld(); R.render(s.sc, s.cam);
  drawCaps(t);
  if (PASOS) { const actual = s.paso || 0; PASOS.style.opacity = actual ? 1 : 0; [...PASOS.children].forEach((c, j) => { c.className = 'pd' + (j + 1 < actual ? ' hecho' : '') + (j + 1 === actual ? ' act' : ''); }); }
  document.getElementById('grano').style.backgroundPosition = `${(t * 997) % 300}px ${(t * 613) % 300}px`;
}
window.renderAt = renderAt;

// ===================== MEJORA 2026-11-24 =====================
// Objetos de CACAO (cacaotero con flores y mazorcas pegadas al tronco = caulifloría, mazorca con 10 costillas,
// mazorca que se abre en dos y muestra las semillas con pulpa blanca, flor diminuta con mosquito polinizador,
// semillas secas, barra de chocolate) y de MAÍZ (mazorca con hileras PARES de granos, hojas que se abren, pelos que
// se mecen; variante con polen que cae sobre los pelos; variante con huecos de granos sin polinizar).
// Plantilla nueva `paracaidas` (cierre de promo): la caja de envío baja en paracaídas sobre un barrio al atardecer,
// aterriza en la X con rebote, el paracaídas se desinfla y cae a un lado, la caja se abre y sale el frasco saludando.
const texCorteza = (c1 = '#6b4a32', c2 = '#4e3423') => canvasTex(256, 512, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { c.strokeStyle = i % 2 ? c2 : 'rgba(255,255,255,.08)'; c.lineWidth = 2 + (i % 3); c.beginPath(); const x = (i * 37) % w; c.moveTo(x, 0); for (let y = 0; y <= h; y += 32) c.lineTo(x + Math.sin(y * .05 + i) * 6, y); c.stroke(); }
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(150,170,110,.28)'; c.beginPath(); c.arc((i * 71) % w, (i * 131) % h, 5 + (i % 5) * 3, 0, 7); c.fill(); } });
// perfil de la mazorca de cacao (ahusada en las dos puntas)
const perfilCacao = (n = 28, L = 2.2, R = .62) => { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push(new THREE.Vector2(Math.max(.002, Math.pow(Math.sin(Math.PI * k), .75) * R * (1 - .12 * k)), (k - .5) * L)); } return pts; };
function costillas(geo, n = 10, amp = .08) { const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i); const th = Math.atan2(z, x); const f = 1 + amp * Math.cos(n * th) + .015 * Math.sin(y * 23 + th * 7); pos.setX(i, x * f); pos.setZ(i, z * f); } geo.computeVertexNormals(); return geo; }
const matCacao = c => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .5, clearcoat: .35, clearcoatRoughness: .4, envMap: ENV, envMapIntensity: .9 });
export function mazorcaCacao(o = {}) { const g = new THREE.Group(); const geo = costillas(new THREE.LatheGeometry(perfilCacao(), 48)); const m = mesh(geo, matCacao(o.color || '#e0a21b')); g.add(m);
  g.add(mesh(new THREE.CylinderGeometry(.06, .08, .35, 8), M.std('#5b4a2a', .8), 0, 1.25, 0)); g.userData.mat = m.material; return g; }
// mazorca abierta: dos mitades que se separan y muestran la columna de semillas con pulpa blanca
export function cacaoAbierto(o = {}) { const g = new THREE.Group(); const prof = perfilCacao(); const mitades = [0, 1].map(s => { const h = new THREE.Group();
    h.add(mesh(costillas(new THREE.LatheGeometry(prof, 24, s * Math.PI, Math.PI)), matCacao(o.color || '#e08a1b')));
    const inn = new THREE.Mesh(new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(v.x * .9, v.y * .97)), 24, s * Math.PI, Math.PI), new THREE.MeshStandardMaterial({ color: col('#f3e6c4'), roughness: .7, side: THREE.BackSide, envMap: ENV, envMapIntensity: .4 })); h.add(inn); g.add(h); return h; });
  const col2 = new THREE.Group(); g.add(col2); const pulpa = new THREE.MeshPhysicalMaterial({ color: col('#f7f2e8'), roughness: .3, clearcoat: 1, clearcoatRoughness: .15, envMap: ENV, envMapIntensity: 1 });
  for (let i = 0; i < 30; i++) { const fila = Math.floor(i / 5), a = (i % 5) / 5 * Math.PI * 2 + fila * .6; const y = -.78 + fila * .31; const r = .2 * Math.pow(Math.sin(Math.PI * (y + 1.1) / 2.2), .6); const s = mesh(new THREE.SphereGeometry(.15, 14, 10), pulpa, Math.cos(a) * r, y, Math.sin(a) * r); s.scale.set(.85, 1.25, .75); s.rotation.y = -a; col2.add(s); }
  g.userData.tick = t => { const k = ease(clamp((t - (o.abre ?? .35)) / .9)); mitades[0].position.x = .75 * k; mitades[0].rotation.y = .8 * k; mitades[1].position.x = -.75 * k; mitades[1].rotation.y = -.8 * k; col2.rotation.y = t * .5; }; return g; }
// semillas secas (fermentadas) y barra de chocolate
export function semillasCacao() { const g = new THREE.Group(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .25 + .55 * Math.sqrt(i / 16); const b = mesh(new THREE.SphereGeometry(.24, 14, 10), M.std(['#5a3320', '#6e3f26', '#7a4a2c', '#4b2a1a'][i % 4], .55), Math.cos(a) * r, .2 + (1 - r) * .55 + (i % 3) * .05, Math.sin(a) * r); b.scale.set(1, .55, .72); b.rotation.set(Math.sin(i) * .6, a, Math.cos(i * 1.3) * .5); g.add(b); } return g; }
export function chocolate() { const g = new THREE.Group(); const cm = new THREE.MeshPhysicalMaterial({ color: col('#4a2617'), roughness: .35, clearcoat: .6, envMap: ENV, envMapIntensity: .8 });
  g.add(mesh(rbox(2.2, .18, 1.5, .05), cm, 0, 0, 0)); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.add(mesh(rbox(.48, .14, .42, .06), cm, -.81 + i * .54, .14, -.48 + j * .48));
  const pap = new THREE.Mesh(new THREE.BoxGeometry(1.0, .34, 1.56), new THREE.MeshStandardMaterial({ color: col('#e8b84a'), metalness: 1, roughness: .35, envMap: ENV, envMapIntensity: 1.3 })); pap.position.x = .65; g.add(pap); g.rotation.x = .55; return g; }
// flor diminuta de cacao + mosquito polinizador (1 a 3 mm) volando alrededor
function florCacaoMini(s = 1) { const g = new THREE.Group(); const pet = M.std('#f7e3e8', .5); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = mesh(new THREE.CapsuleGeometry(.05 * s, .16 * s, 4, 8), pet, Math.cos(a) * .13 * s, Math.sin(a) * .13 * s, 0); p.rotation.z = a - Math.PI / 2; g.add(p); }
  g.add(mesh(new THREE.SphereGeometry(.07 * s, 10, 8), M.std('#d7708a', .5))); g.add(mesh(new THREE.CylinderGeometry(.015 * s, .015 * s, .22 * s, 5), M.std('#c9b48a', .7), 0, 0, -.1 * s)); return g; }
function mosquito() { const g = new THREE.Group(); const cuerpo = mesh(new THREE.CapsuleGeometry(.05, .16, 4, 8), M.std('#2a2420', .5)); cuerpo.rotation.z = Math.PI / 2; g.add(cuerpo); g.add(mesh(new THREE.SphereGeometry(.05, 8, 8), M.std('#2a2420', .5), .13, 0, 0));
  const alaM = new THREE.MeshStandardMaterial({ color: col('#dfefff'), transparent: true, opacity: .55, side: THREE.DoubleSide, roughness: .2 }); const alas = [-1, 1].map(s => { const a = new THREE.Mesh(new THREE.CircleGeometry(.12, 12), alaM); a.scale.set(1.4, .6, 1); a.position.set(-.02, .06, s * .08); a.rotation.x = Math.PI / 2; g.add(a); return a; }); g.userData.alas = alas; return g; }
export function florCacao(o = {}) { const g = new THREE.Group(); const tronco = mesh(new THREE.CylinderGeometry(.62, .7, 3.2, 28), new THREE.MeshStandardMaterial({ map: texCorteza(), roughness: .85, envMap: ENV, envMapIntensity: .3 }), 0, 0, 0); g.add(tronco);
  const flores = []; [[.2, .5], [-.4, -.2], [.55, -.7], [-.1, .9]].forEach(([a, y], i) => { const cl = new THREE.Group(); cl.position.set(Math.sin(a) * .68, y, Math.cos(a) * .68); cl.rotation.y = a; for (let k = 0; k < 3; k++) { const f = florCacaoMini(1.05); f.position.set(Math.sin(k * 1.7) * .2, Math.cos(k * 2.3) * .18, .12 + (k % 2) * .06); f.rotation.set(Math.sin(k) * .4, Math.cos(k) * .4, k); cl.add(f); flores.push(f); } g.add(cl); });
  const mq = mosquito(); mq.scale.setScalar(1.6); g.add(mq); const gl = glow('#ffe7a8', 1.2, .35); g.add(gl);
  g.userData.tick = t => { const a = t * 1.8; mq.position.set(Math.sin(a) * 1.15, .3 + Math.sin(t * 3.1) * .45, Math.cos(a) * 1.15 + .2); mq.rotation.y = -a + Math.PI; mq.userData.alas.forEach((w, i) => w.rotation.x = Math.PI / 2 + Math.sin(t * 60 + i) * .6); gl.position.copy(mq.position); flores.forEach((f, i) => f.scale.setScalar(1 + .06 * Math.sin(t * 3 + i))); }; return g; }
// árbol de cacao: tronco con corteza, ramas, hojas grandes (las nuevas rojizas) y mazorcas + flores pegadas al TRONCO
export function cacaotero(o = {}) { const g = new THREE.Group(); const alto = o.alto || 3.6; const cort = new THREE.MeshStandardMaterial({ map: texCorteza(), roughness: .85, envMap: ENV, envMapIntensity: .3 });
  g.add(mesh(new THREE.CylinderGeometry(.24, .34, alto, 20), cort, 0, alto / 2, 0)); const ramas = [];
  [[.7, 0], [-.8, 2.1], [.5, 4.0]].forEach(([inc, giro], i) => { const piv = new THREE.Group(); piv.position.y = alto - .2 - i * .25; piv.rotation.set(0, giro, inc); const r = mesh(new THREE.CylinderGeometry(.08, .14, 1.8, 10), cort, 0, .9, 0); piv.add(r);
    for (let k = 0; k < 7; k++) { const h = hoja(k % 4 === 3 ? '#b4573c' : ['#2f6b35', '#3d7d3a', '#4c8a3a'][k % 3], 1.15); h.scale.set(1.25, 1.7, 1); h.position.set(Math.sin(k * 2.2) * .45, 1.0 + k * .16, Math.cos(k * 2.2) * .35); h.rotation.set(Math.cos(k) * .9, k * 1.3, Math.sin(k * 1.7) * 1.2 + .4); piv.add(h); } g.add(piv); ramas.push(piv); });
  const colores = o.colores || ['#e0a21b', '#d9731f', '#9e2f3c', '#7fae3a']; const pods = colores.map((c, i) => { const a = i * 1.9 + .3, y = .7 + i * .62; const piv = new THREE.Group(); piv.position.set(Math.sin(a) * .3, y, Math.cos(a) * .3); piv.rotation.y = a; const m = mazorcaCacao({ color: c }); m.scale.setScalar(.56); m.position.set(0, -.62, .34); m.rotation.x = .25; piv.add(m); g.add(piv); return piv; });
  for (let i = 0; i < 6; i++) { const a = i * 2.7 + 1.1, y = .9 + i * .45; const f = florCacaoMini(.9); f.position.set(Math.sin(a) * .31, y, Math.cos(a) * .31); f.rotation.y = a; g.add(f); }
  g.userData.tick = t => { ramas.forEach((r, i) => r.rotation.x = Math.sin(t * 1.3 + i) * .05); pods.forEach((p, i) => p.rotation.z = Math.sin(t * 1.7 + i * 1.3) * .06); }; return g; }
// MAÍZ: mazorca con hileras pares de granos (instanciadas), tusa, hojas que se abren y pelos que se mecen
export function mazorcaMaiz(o = {}) { const g = new THREE.Group(); const filas = o.filas || 16, porFila = o.porFila || 24, L = 2.3;
  const R = y => .44 * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (y + .1) / 1.25), 3)), .5) * (1 - .1 * Math.max(0, -y - .8));
  g.add(mesh(new THREE.CylinderGeometry(.25, .3, L * .98, 20), M.std('#e8d9a6', .8), 0, 0, 0));
  const geoG = rbox(.17, .12, .14, .04); const matG = new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), roughness: .35, clearcoat: .5, envMap: ENV, envMapIntensity: .9 });
  const n = filas * porFila; const inst = new THREE.InstancedMesh(geoG, matG, n); inst.castShadow = true; const dm = new THREE.Object3D(); const c = new THREE.Color(); let idx = 0; const huecos = [];
  for (let f = 0; f < filas; f++) for (let k = 0; k < porFila; k++) { const y = -L / 2 + .08 + k / (porFila - 1) * (L - .16); const r = Math.max(.12, R(y)) + .03; const a = f / filas * Math.PI * 2 + (k % 2) * .02;
    const hueco = o.huecos && ((k > porFila * .66 && (f * 7 + k * 3) % 5 < 3) || (f * 13 + k * 11) % 9 === 0); dm.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dm.rotation.set(0, -a, 0); dm.scale.setScalar(hueco ? .001 : Math.min(1, r / .3) * (1 + .05 * Math.sin(f * k)));
    dm.updateMatrix(); inst.setMatrixAt(idx, dm.matrix); c.set(o.color || '#f2c230').offsetHSL(.01 * Math.sin(f * 3 + k), 0, .05 * Math.sin(f * 1.7 + k * 2.3)); inst.setColorAt(idx, c); if (hueco) huecos.push(dm.position.clone()); idx++; }
  g.add(inst);
  const hojasT = []; for (let i = 0; i < 5; i++) { const piv = new THREE.Group(); piv.position.y = -L / 2 - .05; piv.rotation.y = i / 5 * Math.PI * 2; const geo = new THREE.PlaneGeometry(.75, 2.4, 1, 8); const pos = geo.attributes.position; for (let j = 0; j < pos.count; j++) { const y = pos.getY(j) + 1.2, x = pos.getX(j); pos.setX(j, x * (1 - y / 2.6)); pos.setZ(j, .35 + y * y * .12); pos.setY(j, y); } geo.computeVertexNormals();
    const h = mesh(geo, new THREE.MeshStandardMaterial({ color: col(['#8fbf5a', '#a3cc6a', '#7fae4a'][i % 3]), roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .4 })); piv.add(h); g.add(piv); hojasT.push(piv); }
  const pelos = new THREE.Group(); pelos.position.y = L / 2 - .05; g.add(pelos); const pm = [M.std('#efd79a', .6), M.std('#d9a35a', .6), M.std('#a85a35', .7)];
  for (let i = 0; i < (o.nPelos || 46); i++) { const a = i * 2.4, sp = .6 + (i % 5) * .25; const pts = [new THREE.Vector3(Math.cos(a) * .05, 0, Math.sin(a) * .05), new THREE.Vector3(Math.cos(a) * .25 * sp, .55, Math.sin(a) * .25 * sp), new THREE.Vector3(Math.cos(a) * .7 * sp, .55 + (i % 3) * .1, Math.sin(a) * .7 * sp), new THREE.Vector3(Math.cos(a) * 1.0 * sp, .1 - (i % 4) * .12, Math.sin(a) * 1.0 * sp)];
    const tubo = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .012, 4, false), pm[i % 7 === 0 ? 2 : i % 2]); pelos.add(tubo); }
  let polen = null; if (o.polen) { polen = []; for (let i = 0; i < 26; i++) { const s = glow('#ffe14d', .16, .9); s.userData = { x: Math.sin(i * 2.1) * 1.1, z: Math.cos(i * 1.3) * .8, v: .6 + (i % 5) * .15, f: i / 26 }; g.add(s); polen.push(s); } }
  g.userData.tick = t => { const k = o.abrir === false ? 0 : ease(clamp((t - .2) / 1.0)); hojasT.forEach((h, i) => h.rotation.x = (.15 + .55 * k) * (i % 2 ? 1 : .8)); hojasT.forEach((h, i) => h.rotation.z = Math.sin(t * 1.2 + i) * .03);
    pelos.rotation.z = Math.sin(t * 1.5) * .07; pelos.rotation.x = Math.cos(t * 1.1) * .05; if (polen) polen.forEach(s => { const ph = (t * s.userData.v * .4 + s.userData.f) % 1; s.position.set(s.userData.x * (1 - ph * .6) + Math.sin(t * 2 + s.userData.f * 9) * .1, L / 2 + 2.4 - ph * 2.3, s.userData.z * (1 - ph * .6)); s.material.opacity = .9 * Math.sin(ph * Math.PI); }); };
  g.userData.huecos = huecos; return g; }
Object.assign(OBJETOS, {
  cacaotero: p => cacaotero(p), mazorcaCacao: p => { const m = mazorcaCacao(p); m.rotation.z = .25; const g = new THREE.Group(); g.add(m); g.userData.tick = t => { m.rotation.z = .25 + Math.sin(t * 1.4) * .08; }; return g; },
  mazorcasCacao: () => { const g = new THREE.Group(); ['#e0a21b', '#9e2f3c', '#7fae3a'].forEach((c, i) => { const m = mazorcaCacao({ color: c }); m.scale.setScalar(.72); m.position.set((i - 1) * 1.3, i === 1 ? .15 : 0, i === 1 ? .3 : 0); m.rotation.z = (i - 1) * -.35; g.add(m); }); g.userData.tick = t => g.children.forEach((m, i) => m.position.y = (i === 1 ? .15 : 0) + Math.sin(t * 2 + i) * .07); return g; },
  cacaoAbierto: p => cacaoAbierto(p), florCacao: p => florCacao(p), semillasCacao: () => semillasCacao(), chocolate: () => chocolate(),
  mazorcaMaiz: p => { const m = mazorcaMaiz(p); m.scale.setScalar(p.escalaMaiz || .95); m.rotation.z = p.ladeoMaiz ?? .18; return m; }, maizPelos: p => { const m = mazorcaMaiz({ ...p, polen: true }); m.scale.setScalar(.9); m.position.y = -.4; const g = new THREE.Group(); g.add(m); g.userData.tick = t => m.userData.tick(t); return g; },
  maizHuecos: p => { const m = mazorcaMaiz({ ...p, huecos: true, abrir: true }); m.scale.setScalar(p.escalaMaiz || .95); m.rotation.z = p.ladeoMaiz ?? .18; return m; },
});
// PARACAÍDAS (cierre de promo): caja que baja en paracaídas sobre un barrio al atardecer y aterriza en la X
// p = {aroma, ciudad:'TU CIUDAD', sticker, stickerY, stickerT, titulo, colorTela}
def('paracaidas', (p) => {
  const E = estudio({ fogNear: 26, fogFar: 60, bg: '#2a2148' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(60, 34), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2148'); gr.addColorStop(.45, '#7a4f8f'); gr.addColorStop(.75, '#ff9f7a'); gr.addColorStop(1, '#ffd29a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 9, -18); sc.add(cielo); const sol = glow('#ffd27a', 9, .7); sol.position.set(4, 3.5, -17); sc.add(sol);
  const nubes = []; for (let i = 0; i < 6; i++) { const n = new THREE.Group(); const nm = new THREE.MeshStandardMaterial({ color: col('#fff3ea'), roughness: 1, emissive: col('#ffb8a0'), emissiveIntensity: .25 }); [[0, 0, .7], [.7, .1, .55], [-.7, .05, .6], [.3, .45, .5]].forEach(([x, y, r]) => n.add(mesh(new THREE.SphereGeometry(r, 14, 10), nm, x, y, 0))); n.position.set(-9 + i * 3.6, 6 + (i % 3) * 1.6, -8 - (i % 2) * 3); n.scale.setScalar(.9 + (i % 3) * .3); sc.add(n); nubes.push(n); }
  const pasto = mesh(new THREE.CircleGeometry(22, 48), M.std('#5f9a4a', .95), 0, .005, 0); pasto.rotation.x = -Math.PI / 2; sc.add(pasto);
  const casas = [[-5, -5, '#e9c8a0', '#b5523b'], [-1.6, -6.5, '#cfe0f0', '#3d5a80'], [2.4, -6, '#f2d3e0', '#8f3d5e'], [5.6, -4.6, '#e3efd2', '#b5523b'], [-6.4, -1.4, '#f5e6b8', '#7a4a2c']].map(([x, z, pa, te]) => { const c = casa({ pared: pa, techo: te }); c.position.set(x, 0, z); c.scale.setScalar(.62); c.rotation.y = -x * .05; sc.add(c); return c; });
  for (let i = 0; i < 7; i++) { const a = new THREE.Group(); a.add(mesh(new THREE.CylinderGeometry(.08, .12, 1, 8), M.std('#6b4a32', .8), 0, .5, 0)); a.add(mesh(new THREE.SphereGeometry(.6, 12, 10), M.std(['#3f8f46', '#2e7a3e', '#5fae4f'][i % 3], .8), 0, 1.3, 0)); a.position.set(-7 + i * 2.3, 0, -3 - (i % 2) * 1.5); if (Math.abs(a.position.x) < 1.6) a.position.x += 3; sc.add(a); }
  const diana = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, w) => { [1, .72, .44, .18].forEach((r, i) => { c.fillStyle = i % 2 ? '#ffffff' : '#e63946'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 * r, 0, 7); c.fill(); }); }), transparent: true })); diana.rotation.x = -Math.PI / 2; diana.position.set(.6, .02, 1.2); sc.add(diana);
  const letrero = new THREE.Group(); letrero.position.set(-.75, 0, 2.5); sc.add(letrero); letrero.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.3, 8), M.std('#5a3a20', .8), 0, .65, -.04)); const tabla = cartel([{ t: '📍 ' + (p.ciudad || 'TU CIUDAD'), size: 58, color: '#1b1b1b', peso: 900 }], { w: 512, h: 160, ancho: 1.4, fondo: '#f2c14e', radio: 24 }); tabla.position.set(0, 1.5, .03); letrero.add(tabla); letrero.rotation.y = .35;
  const bajada = new THREE.Group(); sc.add(bajada); const cj = cajaEnvio({}); cj.scale.setScalar(.55); cj.userData.abrir(0); if (cj.userData.cinta) cj.userData.cinta.scale.x = 1; if (cj.userData.cinta2) cj.userData.cinta2.scale.y = 1; cj.rotation.y = -.35; bajada.add(cj);
  const tela = canvasTex(512, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : (p.colorTela || PAL.acento); c.fillRect(i * w / 8, 0, w / 8 + 1, h); } });
  const domo = new THREE.Group(); domo.position.y = 3.2; bajada.add(domo); const cup = mesh(new THREE.SphereGeometry(1.7, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.4), new THREE.MeshStandardMaterial({ map: tela, roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .4 })); cup.scale.y = .7; domo.add(cup);
  const cuerdasG = new THREE.BufferGeometry(); const cuerdasP = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; cuerdasP.push(Math.cos(a) * 1.62, 3.2 + .32, Math.sin(a) * 1.62, Math.cos(a) * .4, .85, Math.sin(a) * .35); } cuerdasG.setAttribute('position', new THREE.Float32BufferAttribute(cuerdasP, 3)); const cuerdas = new THREE.LineSegments(cuerdasG, new THREE.LineBasicMaterial({ color: col('#f4efe6') })); bajada.add(cuerdas);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.4); sc.add(fr); fr.visible = false; const polvo = []; for (let i = 0; i < 10; i++) { const s = glow('#f5e1c0', .6, 0); sc.add(s); polvo.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1360, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); nubes.forEach((n, i) => n.position.x += .004 * (1 + i % 2)); const tl = d * .5, kB = win(t, d * .04, tl);
    camara(cam, t, 0, d * .55, [0, 7.4, 14], [.6, 3.0, 11.5], [.3, 6.2, 0], [.4, 1.2, .6]); if (t > d * .55) cam.position.z -= (t - d * .55) * .25;
    const y = lerp(10.5, 0, 1 - Math.pow(1 - kB, 1.6)); const swing = Math.sin(t * 2.6) * .22 * (1 - kB); bajada.position.set(diana.position.x + Math.sin(t * 1.3) * .8 * (1 - kB), y, diana.position.z); bajada.rotation.z = swing;
    const kL = win(t, tl, tl + .5); if (kL > 0) { bajada.rotation.z = 0; cj.position.y = Math.abs(Math.sin(kL * Math.PI * 2)) * .3 * (1 - kL); if (kL < .25) cam.position.y += Math.sin(t * 90) * .05; }
    const kD = ease(win(t, tl + .05, tl + .9)); domo.scale.set(1 + .25 * kD, 1 - .95 * kD, 1 + .15 * kD); domo.position.set(2.3 * kD, 3.2 - 3.1 * kD, -.5 * kD); domo.rotation.z = -.5 * Math.sin(kD * Math.PI); cuerdas.visible = kD < .15;
    polvo.forEach((s, i) => { const k = win(t, tl, tl + .9); const a = i / 10 * Math.PI * 2; s.position.set(bajada.position.x + Math.cos(a) * (.4 + 1.4 * k), .2 + .3 * k, bajada.position.z + Math.sin(a) * (.4 + 1.2 * k)); s.material.opacity = k > 0 && k < 1 ? .6 * (1 - k) : 0; });
    const kA = ease(win(t, d * .62, d * .74)); cj.userData.abrir(kA); if (cj.userData.cinta && kA > 0) cj.userData.cinta.scale.x = 1 - kA; const kF = win(t, d * .68, d * .82); fr.visible = kF > 0; cj.updateMatrixWorld(true); const v = new THREE.Vector3(); cj.getWorldPosition(v); fr.position.set(v.x, v.y + lerp(.1, .85, back(kF)), v.z); fr.rotation.y = -.25; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: .2 });
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) { const k = win(t, .1, .4); tit.style.opacity = k; } } };
});
SFX.paracaidas = (st, d, p) => [{ t: st + .15, tipo: 'whoosh' }, { t: st + d * .5, tipo: 'golpe' }, { t: st + d * .55, tipo: 'whoosh' }, { t: st + d * .7, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .76), tipo: 'golpe' }] : [])];
Object.assign(API, { mazorcaCacao, cacaoAbierto, cacaotero, florCacao, semillasCacao, chocolate, mazorcaMaiz, texCorteza }); // (2026-11-24)

// ===================== 2026-11-25: CEBOLLA, PAPA, persona 'llorar' y plantilla NAVIDAD =====================
// --- cebolla: bulbo con cáscara de vetas, raicitas y cuello; corte que muestra los anillos (= hojas) y suelta gas ---
const PERFIL_CEB = [[.02, -.95], [.42, -.86], [.78, -.62], [.97, -.27], [1.0, .05], [.9, .4], [.66, .7], [.36, .95], [.15, 1.12], [.08, 1.3], [.02, 1.36]].map(([x, y]) => new THREE.Vector2(x, y));
function texCebolla(c1, c2) { return canvasTex(512, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, c1); gr.addColorStop(.5, c2); gr.addColorStop(1, c1); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { c.strokeStyle = i % 3 ? 'rgba(70,25,10,.28)' : 'rgba(255,240,210,.35)'; c.lineWidth = 1.5 + (i % 4); const x = i / 46 * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 10, h * .3, x - 10, h * .7, x + 4, h); c.stroke(); } }); }
const CEB = { cabezona: ['#b8743c', '#e3a868', '#ead9b8', '#d9c08f'], morada: ['#6e2246', '#a8456b', '#ecd3e2', '#c27fa6'] };
function raicesCeb(g) { const m = M.std('#e9dcc0', .8); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .1 + (i % 3) * .05; const pts = [new THREE.Vector3(Math.cos(a) * r, -.9, Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * (r + .15), -1.15, Math.sin(a) * (r + .15)), new THREE.Vector3(Math.cos(a) * (r + .1), -1.38 - (i % 4) * .05, Math.sin(a) * (r + .25))]; g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, .015, 4), m)); } }
export function cebolla(o = {}) { const cs = (CEB[o.tipo] || CEB.cabezona); const g = new THREE.Group();
  const piel = new THREE.MeshPhysicalMaterial({ map: texCebolla(cs[0], cs[1]), roughness: .55, clearcoat: .4, clearcoatRoughness: .5, envMap: ENV, envMapIntensity: .8 });
  g.add(mesh(new THREE.LatheGeometry(PERFIL_CEB, 48), piel)); raicesCeb(g);
  const cu = mesh(new THREE.ConeGeometry(.09, .45, 8), M.std(cs[0], .8), .04, 1.52, 0); cu.rotation.z = -.25; g.add(cu); return g; }
function anillosTex(cs) { return canvasTex(512, 640, (c, w, h) => { c.clearRect(0, 0, w, h); const X = x => w / 2 + x * w * .48, Y = y => h * .86 - (y + .95) * h * .37 / 1.0;
  for (let k = 0; k < 9; k++) { const s = 1 - k * .105; c.beginPath(); PERFIL_CEB.forEach((v, i) => { const x = v.x * s, y = -.72 + (v.y + .72) * s; i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); }); for (let i = PERFIL_CEB.length - 1; i >= 0; i--) { const v = PERFIL_CEB[i]; c.lineTo(X(-v.x * s), Y(-.72 + (v.y + .72) * s)); } c.closePath();
    c.fillStyle = k === 0 ? cs[0] : (k % 2 ? cs[2] : cs[3]); c.fill(); c.strokeStyle = 'rgba(160,120,90,.45)'; c.lineWidth = 3; c.stroke(); }
  c.fillStyle = '#d8c89a'; c.beginPath(); c.ellipse(w / 2, Y(-.8), 60, 18, 0, 0, 7); c.fill(); }); }
export function cebollaCorte(o = {}) { const cs = (CEB[o.tipo] || CEB.cabezona); const g = new THREE.Group();
  const piel = new THREE.MeshPhysicalMaterial({ map: texCebolla(cs[0], cs[1]), roughness: .55, clearcoat: .4, envMap: ENV, envMapIntensity: .8, side: THREE.DoubleSide });
  g.add(mesh(new THREE.LatheGeometry(PERFIL_CEB, 32, Math.PI / 2, Math.PI), piel)); raicesCeb(g);
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(1 / .48, 1 / .37), new THREE.MeshStandardMaterial({ map: anillosTex(cs), transparent: true, roughness: .75, envMap: ENV, envMapIntensity: .25, side: THREE.DoubleSide })); cara.position.set(0, .023, .005); g.add(cara);
  const gas = []; if (o.gas !== false) for (let i = 0; i < 22; i++) { const s = glow(i % 3 ? '#e9f7a6' : '#fff3b0', .35 + (i % 4) * .12, 0); s.userData = { f: i / 22, x: Math.sin(i * 2.7) * .6, v: .5 + (i % 5) * .12 }; g.add(s); gas.push(s); }
  const brillo = glow('#ffffff', 1.2, .0); brillo.position.set(.3, .2, .2); g.add(brillo);
  g.userData.tick = t => { gas.forEach(s => { const ph = (t * s.userData.v * .45 + s.userData.f) % 1; s.position.set(s.userData.x * (1 - ph * .5) + Math.sin(t * 2.3 + s.userData.f * 20) * .25 * ph, .2 + ph * 3.0, .25 + ph * .6); s.material.opacity = .75 * Math.sin(ph * Math.PI) * clamp(t * 2); }); brillo.material.opacity = .25 + .15 * Math.sin(t * 6); }; return g; }
// capas = hojas: la cebolla se "desarma" en 4 conchas que se separan
export function cebollaCapas(o = {}) { const cs = (CEB[o.tipo] || CEB.cabezona); const g = new THREE.Group(); const capas = [];
  for (let k = 0; k < 4; k++) { const s = 1 - k * .2; const prof = PERFIL_CEB.map(v => new THREE.Vector2(v.x * s, -.72 + (v.y + .72) * s));
    const mat = k === 0 ? new THREE.MeshPhysicalMaterial({ map: texCebolla(cs[0], cs[1]), roughness: .55, clearcoat: .4, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .8 }) : new THREE.MeshPhysicalMaterial({ color: col(k % 2 ? cs[2] : cs[3]), roughness: .3, clearcoat: .8, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .9, transparent: true, opacity: .97 });
    const m = mesh(new THREE.LatheGeometry(prof, 32, Math.PI / 2 + .25, Math.PI - .5), mat); const piv = new THREE.Group(); piv.add(m); g.add(piv); capas.push(piv); }
  g.userData.tick = t => { const k = ease(clamp((t - (o.abre ?? .4)) / 1.2)); capas.forEach((c, i) => { c.position.set((i - 1.5) * 1.05 * k, Math.sin(t * 2 + i) * .05 * k, -i * .05); c.rotation.y = (i - 1.5) * .25 * k; }); }; return g; }
// cebolla fría (de la nevera): tono azulado, escarcha y copitos que giran
function cebollaFria(o = {}) { const g = new THREE.Group(); const c = cebolla(o); g.add(c); c.traverse(m => { if (m.material && m.material.color) { m.material = m.material.clone(); m.material.color.lerp(col('#bfe3ff'), .35); } });
  const esc = []; for (let i = 0; i < 14; i++) { const s = glow(i % 2 ? '#dff3ff' : '#ffffff', .22 + (i % 3) * .1, .85); s.userData.a = i / 14 * Math.PI * 2; g.add(s); esc.push(s); } const halo = glow('#7fd1ff', 3.6, .35); g.add(halo);
  g.userData.tick = t => esc.forEach((s, i) => { const a = s.userData.a + t * .8; s.position.set(Math.cos(a) * 1.35, Math.sin(a * 2 + i) * .6 + .1, Math.sin(a) * 1.0); }); return g; }
// cuchillo de cocina con brillo que recorre el filo
export function cuchillo() { const g = new THREE.Group(); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(2.3, 0); sh.quadraticCurveTo(2.15, .45, 1.6, .55); sh.lineTo(0, .55); sh.closePath();
  const hoja_ = mesh(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .015, bevelThickness: .02, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: col('#dfe6ee'), metalness: 1, roughness: .18, envMap: ENV, envMapIntensity: 1.6 })); hoja_.position.set(-.6, -.27, -.015); g.add(hoja_);
  const mango = mesh(rbox(1.25, .42, .2, .1), M.std('#5a3520', .5), -1.25, 0, 0); g.add(mango); [-1.55, -1.0].forEach(x => g.add(mesh(new THREE.CylinderGeometry(.04, .04, .22, 10), M.oro(), x, 0, 0).rotateX(Math.PI / 2)));
  const brillo = glow('#ffffff', .42, .9); g.add(brillo); g.userData.tick = t => { const k = (t * .7) % 1; brillo.position.set(-.55 + 2.7 * k, -.25 + .05 * Math.sin(k * 3), .06); brillo.material.opacity = .9 * Math.sin(k * Math.PI); }; g.rotation.z = .15; return g; }
// ojo gigante: el gas entra, el ojo se entrecierra y aparece una lágrima que rueda
export function ojoLagrima(o = {}) { const g = new THREE.Group(); const escl = mesh(new THREE.SphereGeometry(1, 40, 30), new THREE.MeshPhysicalMaterial({ color: col('#fbf7f4'), roughness: .15, clearcoat: 1, envMap: ENV, envMapIntensity: 1 })); g.add(escl);
  const iris = mesh(new THREE.CircleGeometry(.48, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2); r.addColorStop(0, '#2b170c'); r.addColorStop(.35, '#6b3b1c'); r.addColorStop(.8, '#8a5a2c'); r.addColorStop(1, '#3a210f'); c.fillStyle = r; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,220,160,.25)'; for (let i = 0; i < 60; i++) { const a = i / 60 * 7; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 40, w / 2 + Math.sin(a) * 40); c.lineTo(w / 2 + Math.cos(a) * 120, w / 2 + Math.sin(a) * 120); c.stroke(); } c.fillStyle = '#0b0b0e'; c.beginPath(); c.arc(w / 2, w / 2, 38, 0, 7); c.fill(); }), roughness: .3 }));
  iris.position.z = 1.0; iris.scale.setScalar(1); g.add(iris); const bri = mesh(new THREE.CircleGeometry(.09, 16), M.neon('#ffffff'), .16, .18, 1.02); g.add(bri);
  const pielM = M.piel(o.piel || '#c68a64'); const parpS = new THREE.Group(), parpI = new THREE.Group(); g.add(parpS); g.add(parpI);
  parpS.add(mesh(new THREE.SphereGeometry(1.06, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), pielM)); parpI.add(mesh(new THREE.SphereGeometry(1.05, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), pielM));
  const pest = M.std('#1b1410', .6); for (let i = 0; i < 9; i++) { const a = -.9 + i * .225; const p_ = mesh(new THREE.CylinderGeometry(.012, .02, .32, 5), pest, Math.sin(a) * 1.02, .0, Math.cos(a) * 1.02); p_.rotation.x = 1.1; p_.rotation.z = -a * .6; parpS.add(p_); }
  const lag = gota('#9fdcff', .14); g.add(lag); const lag2 = gota('#9fdcff', .1); g.add(lag2); const gas = []; for (let i = 0; i < 10; i++) { const s = glow('#e9f7a6', .45, 0); s.userData.f = i / 10; g.add(s); gas.push(s); }
  const rojo = new THREE.Color('#ffd0cc');
  g.userData.tick = t => { const k = clamp((t - .4) / 1.2); const ab = .55 - .4 * ease(k) + .05 * Math.sin(t * 9) * k; parpS.rotation.x = -ab - .05; parpI.rotation.x = ab * .7; escl.material.color.set('#fbf7f4').lerp(rojo, k * .8);
    gas.forEach(s => { const ph = (t * .5 + s.userData.f) % 1; s.position.set(-1.8 + ph * 1.6, -1.6 + ph * 1.4, 1.2); s.material.opacity = .6 * Math.sin(ph * Math.PI) * (1 - k * .5); });
    [lag, lag2].forEach((l, i) => { const ph = clamp(((t - .9 - i * .7) % 1.6) / 1.6); const vis = t > .9 + i * .7; l.visible = vis; const x = i ? -.55 : .45; l.position.set(x, -.75 - ph * 1.3, .95 - ph * .3); l.scale.setScalar(.5 + .7 * clamp(ph * 3)); }); }; return g; }
// --- persona que llora (cortando cebolla): ojos apretados, cejas tristes, se frota los ojos y le caen lágrimas ---
function llorarPersona(u, t, k) { u.ojos.forEach(e => e.scale.set(1.2, .18, .5)); u.cejas[0].rotation.z = -.35; u.cejas[1].rotation.z = .35; u.cejas.forEach(c => c.position.y = .3); u.boca.scale.set(1.0, .55 + Math.abs(Math.sin(t * 7)) * .3, .5);
  const [L, Rr] = u.brazos; const fr = Math.sin(t * 8) * .1; L.piv.rotation.set(-1.05 * k, 0, -.38 * k); L.codo.rotation.set(-2.45 * k + fr, 0, 0); Rr.piv.rotation.set(-1.05 * k, 0, .38 * k); Rr.codo.rotation.set(-2.45 * k - fr, 0, 0); u.cab.rotation.x = .18; u.cuerpo.position.y += Math.sin(t * 10) * .015;
  if (!u.lagr) { u.lagr = [-1, 1, -1, 1].map((s, i) => { const l = gota('#9fdcff', .07); l.userData = { s, f: i * .37 }; u.cab.add(l); return l; }); }
  u.lagr.forEach(l => { const ph = (t * .9 + l.userData.f) % 1; l.visible = true; l.position.set(l.userData.s * (.24 + ph * .05), .0 - ph * .75, .52 - ph * .1); l.scale.setScalar(.6 + ph * .6); }); }
// --- papa: tubérculo = TALLO que se hincha bajo tierra; ojos = yemas ---
function texPapa(c1, c2) { return canvasTex(512, 256, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { c.fillStyle = i % 3 ? c2 : 'rgba(60,30,10,.25)'; c.globalAlpha = .35 + (i % 5) * .1; c.beginPath(); c.arc((i * 137) % w, (i * 71 + (i * i) % 37) % h, 1 + (i % 3), 0, 7); c.fill(); } c.globalAlpha = 1; }); }
const PAPAS = { pastusa: ['#c99a62', '#a8794a'], morada: ['#4a2147', '#6e3466'], roja: ['#a23b35', '#c25a4a'], criolla: ['#e2b23c', '#c9962a'] };
export function papa(o = {}) { const cs = (PAPAS[o.tipo] || PAPAS.pastusa); const g = new THREE.Group(); const geo = new THREE.SphereGeometry(1, 48, 32); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const n = 1 + .06 * Math.sin(x * 4.1 + y * 2.3) + .05 * Math.sin(z * 5.3 - x * 1.7) + .03 * Math.sin(y * 7 + z * 3); pos.setXYZ(i, x * n, y * n, z * n); } geo.computeVertexNormals();
  const m = mesh(geo, new THREE.MeshPhysicalMaterial({ map: texPapa(cs[0], cs[1]), roughness: .75, clearcoat: .15, envMap: ENV, envMapIntensity: .6 })); const esc = o.tipo === 'criolla' ? [.8, .74, .76] : [1.3, .82, .9]; m.scale.set(...esc); g.add(m);
  const ojosP = []; [[.9, .3, .4], [-.7, .2, .6], [.2, .55, .7], [-.3, -.3, .85], [.6, -.35, .6], [-1.0, -.1, .3], [.1, .1, .95]].forEach(([x, y, z]) => { const v = new THREE.Vector3(x, y, z).normalize(); const p_ = new THREE.Vector3(v.x * esc[0], v.y * esc[1], v.z * esc[2]); const e = mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#5a3a1e', .8), p_.x * .99, p_.y * .99, p_.z * .99); e.scale.set(1.6, .7, .5); e.lookAt(p_.clone().multiplyScalar(2)); g.add(e); ojosP.push(p_); });
  g.userData.ojos = ojosP; return g; }
export function papaBrote(o = {}) { const g = papa(o); const brotes = []; g.userData.ojos.slice(0, 5).forEach((p_, i) => { const dir = p_.clone().normalize(); const largo = .45 + (i % 3) * .2; const pts = [p_.clone(), p_.clone().add(dir.clone().multiplyScalar(largo * .5)).add(new THREE.Vector3(0, .12, 0)), p_.clone().add(dir.clone().multiplyScalar(largo)).add(new THREE.Vector3(.05, .3, 0))];
    const b = new THREE.Group(); const tubo = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .045, 6), M.std(i % 2 ? '#e9d7f0' : '#d9c1e6', .6)); b.add(tubo); const punta = mesh(new THREE.SphereGeometry(.08, 10, 8), M.std('#9bbf5a', .6)); punta.position.copy(pts[2]); b.add(punta); const h = hoja('#7fb34a', .28); h.position.copy(pts[2]).add(new THREE.Vector3(.08, .06, 0)); h.rotation.z = -.7; b.add(h);
    b.userData.p = p_.clone(); g.add(b); brotes.push(b); });
  g.userData.tick = t => brotes.forEach((b, i) => { const k = back(clamp((t - .3 - i * .18) / .9)); b.scale.setScalar(Math.max(.001, k)); b.position.copy(b.userData.p.clone().multiplyScalar(1 - k)); }); return g; }
function papasColores() { const g = new THREE.Group(); [['morada', -1.25, 0], ['roja', 1.25, 0], ['criolla', 0, .55]].forEach(([tipo, x, z], i) => { const p_ = papa({ tipo }); p_.scale.setScalar(tipo === 'criolla' ? .85 : .75); p_.position.set(x, i === 2 ? -.15 : .1, z); p_.rotation.set(.2, i * 1.3, (i - 1) * .25); g.add(p_); });
  g.userData.tick = t => g.children.forEach((c, i) => { c.position.y = (i === 2 ? -.15 : .1) + Math.sin(t * 2 + i * 1.7) * .08; }); return g; }
// mata de papa en CORTE: arriba hojas y flores; abajo tierra en corte con raíces finas y ESTOLONES con papas en la punta
export function mataPapa(o = {}) { const g = new THREE.Group();
  const tierraTex = canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6b4528'); gr.addColorStop(1, '#3e2716'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.fillStyle = ['#8a6040', '#2e1d10', '#a07a55', '#4d3220'][i % 4]; c.globalAlpha = .5; c.beginPath(); c.ellipse((i * 97) % w, (i * 53 + i % 17) % h, 2 + i % 5, 1.5 + i % 3, i, 0, 7); c.fill(); } c.globalAlpha = 1; });
  const tierra = mesh(rbox(5.4, 2.3, 1.4, .08), new THREE.MeshStandardMaterial({ map: tierraTex, roughness: .95, envMap: ENV, envMapIntensity: .3 }), 0, -1.15, -.55); g.add(tierra);
  const pasto = mesh(rbox(5.5, .12, 1.5, .05), M.std('#5f9a3a', .9), 0, .02, -.55); g.add(pasto);
  const tallo = M.std('#4f8a35', .6); const ramas = []; [[-.25, .1, 2.0], [.2, -.15, 1.8], [0, .25, 2.3]].forEach(([inc, giro, alto], i) => { const piv = new THREE.Group(); piv.rotation.set(0, giro, inc); g.add(piv); piv.add(mesh(new THREE.CylinderGeometry(.05, .08, alto, 8), tallo, 0, alto / 2, 0));
    for (let k = 0; k < 4; k++) { const fol = new THREE.Group(); fol.position.y = .6 + k * .4; fol.rotation.y = k * 2.1 + i; for (let j = 0; j < 5; j++) { const h = hoja(['#3f8a3a', '#4e9a40', '#5aa846'][j % 3], j === 4 ? .5 : .38); h.position.set(.18 + j * .14, j * .03, 0); h.rotation.set(-.3, 0, -1.3 + j * .12); fol.add(h); } piv.add(fol); }
    const fl = new THREE.Group(); fl.position.y = alto + .1; for (let j = 0; j < 3; j++) { const f = new THREE.Group(); for (let q = 0; q < 5; q++) { const a = q / 5 * Math.PI * 2; const pe = mesh(new THREE.CircleGeometry(.12, 3), M.std(i === 1 ? '#f4f0ff' : '#c9a6f0', .5), Math.cos(a) * .1, Math.sin(a) * .1, 0); pe.rotation.z = a; f.add(pe); } f.add(mesh(new THREE.ConeGeometry(.05, .12, 6), M.std('#f2c230', .5), 0, 0, .04).rotateX(Math.PI / 2)); f.position.set((j - 1) * .22, Math.sin(j) * .1, .1); f.rotation.x = -.3; fl.add(f); } piv.add(fl); ramas.push(piv); });
  const raizM = M.std('#c9b089', .8); for (let i = 0; i < 9; i++) { const a = (i - 4) * .3; const pts = [new THREE.Vector3(0, -.05, .1), new THREE.Vector3(Math.sin(a) * .4, -.6, .15), new THREE.Vector3(Math.sin(a) * .7, -1.3 - (i % 3) * .2, .12)]; g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .018, 4), raizM)); }
  const estM = M.std('#efe6d2', .6); const papasT = []; [[-1, -1.3, -.6], [1, -1.0, -.4], [-1, -.75, -1.6], [1, -1.55, -1.5], [.3, -1.75, .2]].forEach(([s, y, ext], i) => { const xf = s * (1.0 + Math.abs(ext) * .6); const pts = [new THREE.Vector3(0, -.2, .15), new THREE.Vector3(xf * .45, y * .6, .2), new THREE.Vector3(xf, y, .2)]; g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .035, 6), estM));
    const p_ = papa({ tipo: o.tipoPapa || (i === 4 ? 'criolla' : 'pastusa') }); p_.position.set(xf, y, .25); p_.rotation.set(i, i * 1.7, i * .5); g.add(p_); papasT.push(p_); });
  g.userData.tick = t => { ramas.forEach((r, i) => r.rotation.x = Math.sin(t * 1.4 + i) * .05); papasT.forEach((p_, i) => p_.scale.setScalar(.28 * (o.crece === false ? 1 : clamp(.35 + back(clamp((t - .3 - i * .15) / 1.0)) * .65)))); }; return g; }
Object.assign(OBJETOS, {
  cebolla: p => { const c = cebolla(p); c.rotation.z = .12; return c; }, cebollaMorada: p => { const c = cebolla({ ...p, tipo: 'morada' }); c.rotation.z = .12; return c; },
  cebollaCorte: p => { const c = cebollaCorte(p); return c; }, cebollaCapas: p => cebollaCapas(p), cebollaFria: p => cebollaFria(p), cuchillo: () => cuchillo(), ojoLagrima: p => ojoLagrima(p),
  tablaCebolla: p => { const g = new THREE.Group(); const tabla = mesh(rbox(3.6, .2, 2.2, .08), M.std('#b98a55', .6), 0, -1.05, 0); g.add(tabla); const c = cebollaCorte(p); c.scale.setScalar(.8); c.position.set(-.5, -.2, 0); g.add(c); const cu = cuchillo(); cu.scale.setScalar(.75); cu.position.set(1.0, -.75, .5); cu.rotation.set(-1.4, .3, 0); g.add(cu); g.userData.tick = t => { c.userData.tick(t); cu.userData.tick(t); }; return g; },
  papa: p => papa(p), papaMorada: p => papa({ ...p, tipo: 'morada' }), papaCriolla: p => papa({ ...p, tipo: 'criolla' }), papaBrote: p => papaBrote(p), papasColores: () => papasColores(), mataPapa: p => mataPapa(p),
});
// --- NAVIDAD (cierre de promo, 2026-11-25): sala de noche con árbol de Navidad 3D, luces que titilan en secuencia,
// estrella que se enciende, el regalo cae bajo el árbol, se abre y sale el frasco saludando entre chispas.
// p = {aroma, color (papel del regalo), cinta, sticker, stickerY, stickerT, titulo, colorPared}
export function arbolNavidad(o = {}) { const g = new THREE.Group(); const verdes = ['#1d5e35', '#237043', '#2b8050', '#1f6a3c'];
  g.add(mesh(new THREE.CylinderGeometry(.6, .5, .7, 20), M.std('#b3262e', .45), 0, .35, 0)); g.add(mesh(new THREE.CylinderGeometry(.16, .2, .6, 10), M.std('#5a3a22', .8), 0, .85, 0));
  const pisos = [[1.45, 1.5, 1.05], [1.15, 1.35, 1.85], [.85, 1.15, 2.6], [.52, .95, 3.25]]; pisos.forEach(([r, h, y], i) => { const geo = new THREE.ConeGeometry(r, h, 28, 3); const pos = geo.attributes.position; for (let j = 0; j < pos.count; j++) { const yy = pos.getY(j); if (yy < -h / 2 + .01) { const a = Math.atan2(pos.getZ(j), pos.getX(j)); const f = 1 + .08 * Math.sin(a * 9); pos.setX(j, pos.getX(j) * f); pos.setZ(j, pos.getZ(j) * f); } } geo.computeVertexNormals(); const c = mesh(geo, M.std(verdes[i], .75), 0, y + h / 2 - .1, 0); c.rotation.y = i * .7; g.add(c); });
  const luces = []; const cols = ['#ffd36e', '#ff5a5a', '#7fd1ff', '#9be15d', '#ff9ad5']; for (let i = 0; i < 46; i++) { const k = i / 46; const y = 1.05 + k * 2.95; const r = 1.42 * (1 - k * .82) + .04; const a = k * Math.PI * 2 * 4.2; const c = cols[i % 5];
    const b = mesh(new THREE.SphereGeometry(.065, 10, 8), new THREE.MeshBasicMaterial({ color: col(c) }), Math.cos(a) * r, y, Math.sin(a) * r); const gl = glow(c, .5, .7); b.add(gl); g.add(b); luces.push({ b, gl, c, i }); }
  const bolas = []; const bc = ['#d4202f', '#e8b84a', '#f2f2f2', '#c0392b', '#e8b84a']; for (let i = 0; i < 16; i++) { const k = (i * .37) % 1; const y = 1.1 + k * 2.4; const r = 1.4 * (1 - k * .8) + .05; const a = i * 2.39; const m = new THREE.MeshPhysicalMaterial({ color: col(bc[i % 5]), metalness: .6, roughness: .12, clearcoat: 1, envMap: ENV, envMapIntensity: 1.5 }); const s = mesh(new THREE.SphereGeometry(.13, 16, 12), m, Math.cos(a) * r, y - .1, Math.sin(a) * r); g.add(s); bolas.push(s); }
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? .17 : .42; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
  const estrella = mesh(new THREE.ExtrudeGeometry(sh, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: col('#f7c948'), metalness: .8, roughness: .25, emissive: col('#ffb000'), emissiveIntensity: .2, envMap: ENV, envMapIntensity: 1.4 })); estrella.position.set(0, 4.42, -.05); g.add(estrella); const halo = glow('#ffe08a', 2.6, 0); halo.position.set(0, 4.45, .1); g.add(halo);
  g.userData = { luces, estrella, halo, tick(t, kE = 1) { luces.forEach(l => { const on = .35 + .65 * Math.max(0, Math.sin(t * 5 - l.i * .55)); l.gl.material.opacity = .85 * on; l.b.material.color.set(l.c).multiplyScalar(.5 + .5 * on); }); estrella.rotation.y = Math.sin(t * 1.5) * .35; estrella.material.emissiveIntensity = .2 + 1.4 * kE; halo.material.opacity = .75 * kE * (.85 + .15 * Math.sin(t * 7)); halo.scale.setScalar(2.6 * (1 + .6 * (1 - kE))); } };
  return g; }
def('navidad', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 46, bg: '#130c16', halo: '#ffb36b' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const pared = mesh(new THREE.PlaneGeometry(26, 14), M.std(p.colorPared || '#3a2230', .95), 0, 7, -4.2); sc.add(pared);
  const ven = new THREE.Group(); ven.position.set(2.6, 3.6, -4.15); sc.add(ven); ven.add(mesh(new THREE.PlaneGeometry(2.6, 2.8), new THREE.MeshBasicMaterial({ map: canvasTex(256, 280, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1230'); gr.addColorStop(1, '#2b2a5a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = i % 4 ? 'rgba(255,255,255,.8)' : '#ffd36e'; c.fillRect((i * 67) % w, (i * 29) % (h * .6), 2, 2); } c.fillStyle = '#141433'; for (let i = 0; i < 7; i++) c.fillRect(i * 38, h - 60 - (i % 3) * 30, 34, 90); c.fillStyle = '#ffd36e'; for (let i = 0; i < 18; i++) c.fillRect(6 + (i * 41) % 240, h - 50 + (i % 3) * 12 - (i % 4) * 14, 6, 6); }), fog: false })));
  [[0, 1.45, 2.8, .1], [0, -1.45, 2.8, .1], [-1.35, 0, .1, 3], [1.35, 0, .1, 3], [0, 0, .08, 2.8]].forEach(([x, y, w_, h_]) => ven.add(mesh(new THREE.BoxGeometry(w_, h_, .08), M.std('#f4efe6', .6), x, y, .04)));
  const guir = []; for (let i = 0; i < 26; i++) { const k = i / 25; const x = -6 + k * 12; const y = 6.3 - Math.sin(k * Math.PI) * .9; const c = ['#ffd36e', '#ff5a5a', '#7fd1ff', '#9be15d'][i % 4]; const s = glow(c, .55, .8); s.position.set(x, y, -4.0); sc.add(s); guir.push(s); }
  const tapete = mesh(new THREE.CircleGeometry(3.2, 40), M.std('#7a1f2b', .95), -.4, .01, .4); tapete.rotation.x = -Math.PI / 2; sc.add(tapete);
  const ar = arbolNavidad(); ar.position.set(-.75, 0, -1.1); sc.add(ar);
  [['#2a9d8f', '#f2c14e', -2.0, .3, .45], ['#f2f2f2', '#d4202f', -.2, -.2, .38], ['#7c3aed', '#ffd36e', -1.6, 1.1, .32]].forEach(([c, ci, x, z, s]) => { const cj = caja(c, { cinta: ci }); cj.scale.setScalar(s); cj.position.set(x, 0, z); cj.rotation.y = x * .4; sc.add(cj); });
  const rg = caja(p.color || '#d4202f', { cinta: p.cinta || '#f2c14e' }); rg.scale.setScalar(.62); sc.add(rg);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.5); sc.add(fr); fr.visible = false;
  const chis = []; for (let i = 0; i < 24; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .28, 0); s.userData = { a: i / 24 * Math.PI * 2, v: .8 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1380, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const gx = 1.05, gz = .9;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tC = d * .3;
    camara(cam, t, 0, d * .42, [-.5, 5.6, 10], [.3, 3.0, 11.6], [-.7, 4.2, -1], [.2, 1.5, 0]); cam.position.x += Math.sin(t * .8) * .15;
    const kE = eout(win(t, .25, .75)); ar.userData.tick(t, kE); guir.forEach((s, i) => s.material.opacity = .4 + .45 * Math.max(0, Math.sin(t * 4 + i * .8)));
    const kC = win(t, d * .08, tC); const y = lerp(7, 0, kC * kC); const kR = win(t, tC, tC + .45); rg.position.set(gx, kC < 1 ? y : Math.abs(Math.sin(kR * Math.PI * 2)) * .35 * (1 - kR), gz); rg.rotation.set(Math.sin(t * 6) * .15 * (1 - kC), -.35 + (1 - kC) * 2.2, Math.cos(t * 5) * .1 * (1 - kC));
    if (kR > 0 && kR < .3) cam.position.y += Math.sin(t * 90) * .05;
    const kA = win(t, d * .5, d * .5 + .45); rg.userData.tapa.rotation.x = -2.1 * back(kA); if (kA <= 0) rg.position.x += Math.sin(t * 30) * .015 * win(t, tC + .5, d * .5);
    const kF = win(t, d * .53, d * .53 + .55); fr.visible = kF > 0; fr.position.set(gx, .25 + 1.15 * back(kF), gz + .05); fr.rotation.y = -.3 + Math.sin(t * 2) * .2; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: .2 });
    const tc = t - d * .53; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.3; s.position.set(gx + Math.cos(u.a) * r, 1.2 + Math.sin(u.a * 3) * .5 + tc * .9, gz + Math.sin(u.a) * r * .5); s.material.opacity = .9 * clamp(1 - tc / 1.4); });
    if (st) st.set(win(t, p.stickerT ?? d * .7, (p.stickerT ?? d * .7) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.navidad = (st, d, p) => [{ t: st + .3, tipo: 'pop' }, { t: st + .5, tipo: 'pop' }, { t: st + .7, tipo: 'pop' }, { t: st + d * .3, tipo: 'golpe' }, { t: st + d * .5, tipo: 'whoosh' }, { t: st + d * .55, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .7), tipo: 'golpe' }] : [])];
Object.assign(OBJETOS, { arbolNavidad: () => { const a = arbolNavidad(); a.scale.setScalar(.55); a.position.y = -1; const g = new THREE.Group(); g.add(a); g.userData.tick = t => a.userData.tick(t, 1); return g; } });
Object.assign(API, { cebolla, cebollaCorte, cebollaCapas, cuchillo, ojoLagrima, papa, papaBrote, mataPapa, arbolNavidad }); // (2026-11-25)
// ===== (2026-11-26) MEJORA DEL DÍA: especias (canela = corteza, clavo = botón de flor, pimienta = fruto), cítricos
// (mandarina, pomelo, toronja, cruce que forma la naranja) y plantilla MAQUINA (máquina expendedora 3D: cierre de promo) =====
function texCorteza2(base = '#8a4b22', veta = '#5e2f12') { return canvasTex(512, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { c.strokeStyle = i % 3 ? veta : 'rgba(255,210,160,.25)'; c.globalAlpha = .35 + (i % 4) * .1; c.lineWidth = 1 + (i % 3); c.beginPath(); const y = (i * 37) % h; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * .03 + i) * 3); c.stroke(); } c.globalAlpha = 1; }); }
// rajita de canela: corteza enrollada en espiral (sección en espiral extruida a lo largo)
export function canela(o = {}) { const g = new THREE.Group(); const sh = new THREE.Shape(); const N = 60, vueltas = 1.7, r0 = .07, r1 = .26, gr = .035;
  const pts = []; for (let i = 0; i <= N; i++) { const k = i / N; const a = k * vueltas * Math.PI * 2; const r = lerp(r0, r1, k); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); for (let i = N; i >= 0; i--) { const k = i / N; const a = k * vueltas * Math.PI * 2; const r = lerp(r0, r1, k) - gr; sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
  const largo = o.largo || 2.2; const geo = new THREE.ExtrudeGeometry(sh, { depth: largo, bevelEnabled: false, curveSegments: 4, steps: 1 }); geo.translate(0, 0, -largo / 2);
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: texCorteza2(o.color || '#a0552a', '#6a3416'), roughness: .85, envMap: ENV, envMapIntensity: .4, side: THREE.DoubleSide })); m.rotation.x = Math.PI / 2; g.add(m); return g; }
function canelas() { const g = new THREE.Group(); [[-.35, 0, .12], [.35, .05, -.1], [0, .3, .25]].forEach(([x, y, r], i) => { const c = canela({ largo: 2.2 - i * .2 }); c.position.set(x, y, 0); c.rotation.set(0, i * 1.3, r); g.add(c); }); const cinta = mesh(new THREE.TorusGeometry(.62, .04, 8, 30), M.std('#c0392b', .6), 0, .1, 0); cinta.rotation.x = Math.PI / 2; cinta.scale.set(1, .7, 1); g.add(cinta); return g; }
// árbol de canela: tronco con corteza, copa de hojas brillantes (algunas nuevas rojizas) y una TIRA de corteza que se pela y se enrolla sola
export function arbolCanela(o = {}) { const g = new THREE.Group(); const tronco = mesh(new THREE.CylinderGeometry(.32, .42, 3.2, 20), new THREE.MeshStandardMaterial({ map: texCorteza2('#6e4a32', '#3e2717'), roughness: .9, envMap: ENV, envMapIntensity: .3 }), 0, -1.0, 0); g.add(tronco);
  const copa = new THREE.Group(); copa.position.y = 1.0; g.add(copa); const verdes = ['#2f7a3a', '#3f8f46', '#256b33']; for (let i = 0; i < 46; i++) { const a = i * 2.39, r = .4 + (i % 7) * .16, y = (i % 9) * .17 - .2; const h = hoja(i % 9 === 0 ? '#c0533a' : verdes[i % 3], .62); h.position.set(Math.cos(a) * r, y + .35, Math.sin(a) * r); h.rotation.set(Math.sin(i) * .6, a, Math.cos(a) * .9 + .4); copa.add(h); }
  for (let i = 0; i < 4; i++) { const ra = mesh(new THREE.CylinderGeometry(.06, .1, 1.3, 8), M.std('#5a3a22', .8), Math.cos(i * 1.6) * .35, .3, Math.sin(i * 1.6) * .35); ra.rotation.set(Math.sin(i * 1.6) * .7, 0, -Math.cos(i * 1.6) * .7); g.add(ra); }
  // tira que se pela: cadena de segmentos (afuera corteza, adentro color canela)
  const lado = new THREE.Group(); lado.rotation.y = 1.0; g.add(lado); const tira = new THREE.Group(); tira.position.set(0, .45, .4); lado.add(tira); const segs = []; let padre = tira; const exterior = M.std('#6e4a32', .9), interior = M.std('#c46a2f', .7);
  for (let i = 0; i < 22; i++) { const s = new THREE.Group(); s.position.y = i ? -.1 : 0; padre.add(s); const a = mesh(new THREE.BoxGeometry(.42, .115, .03), interior, 0, -.05, .016); const b = mesh(new THREE.BoxGeometry(.42, .115, .02), exterior, 0, -.05, -.01); s.add(a); s.add(b); segs.push(s); padre = s; }
  const hueco = mesh(new THREE.PlaneGeometry(.42, 2.25), M.std('#c47a3e', .7), 0, -.68, .37); lado.add(hueco);
  g.userData.tick = t => { copa.rotation.z = Math.sin(t * 1.2) * .03; const k = o.pela === false ? 0 : ease(clamp((t - .4) / 1.6)); segs.forEach((s, i) => s.rotation.x = -k * (.04 + i * .028)); tira.rotation.x = -k * .2; hueco.material.opacity = 1; };
  return g; }
// pimienta: grano arrugado (fruto seco)
function granoPimienta(c = '#2b1d14', s = .16) { const geo = new THREE.SphereGeometry(s, 14, 10); const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const n = 1 + .09 * Math.sin(x * 60 + y * 40) * Math.cos(z * 50); pos.setXYZ(i, x * n, y * n, z * n); } geo.computeVertexNormals(); return mesh(geo, M.std(c, .75)); }
export function granosPimienta(o = {}) { const g = new THREE.Group(); for (let i = 0; i < (o.n || 34); i++) { const a = i * 2.39, r = Math.sqrt(i) * .17; const gp = granoPimienta(o.color || (i % 5 ? '#2b1d14' : '#3a2a1c'), .15 + (i % 3) * .02); gp.position.set(Math.cos(a) * r, -Math.sqrt(i) * .07 + .35, Math.sin(a) * r * .8); g.add(gp); } g.position.y = -.3; const w = new THREE.Group(); w.add(g); return w; }
// racimo de pimienta en la enredadera: espiga con granitos de verde a rojo + hojas en forma de corazón; p.cambia = madura en vivo
export function racimoPimienta(o = {}) { const g = new THREE.Group(); const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(.12, .4, .05), new THREE.Vector3(-.05, -.4, .08), new THREE.Vector3(.08, -1.1, 0)]);
  g.add(mesh(new THREE.TubeGeometry(curva, 20, .035, 6), M.std('#5d7a2a', .7))); const granos = []; for (let i = 0; i < 44; i++) { const k = i / 44; const p_ = curva.getPoint(.08 + k * .9); const a = i * 2.2; const gp = mesh(new THREE.SphereGeometry(.11, 12, 10), new THREE.MeshPhysicalMaterial({ color: col('#4f9a2e'), roughness: .3, clearcoat: .8, envMap: ENV, envMapIntensity: 1 })); gp.position.set(p_.x + Math.cos(a) * .12, p_.y, p_.z + Math.sin(a) * .12); gp.userData.k = k; g.add(gp); granos.push(gp); }
  const hsh = new THREE.Shape(); hsh.moveTo(0, -.5); hsh.bezierCurveTo(.55, -.1, .45, .45, 0, .32); hsh.bezierCurveTo(-.45, .45, -.55, -.1, 0, -.5); [[-.55, 1.0, .6], [.6, .7, -.7], [-.45, .1, .9]].forEach(([x, y, r]) => { const h = mesh(new THREE.ExtrudeGeometry(hsh, { depth: .02, bevelEnabled: true, bevelSize: .015, bevelThickness: .01, bevelSegments: 1 }), M.std('#2f7a3a', .5), x, y, -.1); h.rotation.z = r; h.scale.setScalar(1.1); g.add(h); });
  const cV = col('#4f9a2e'), cR = col('#d8261c'), cN = col('#2b1d14');
  g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.3) * .05; if (o.cambia) { const k = clamp((t - .5) / 2.2); granos.forEach(gp => { const kk = clamp(k * 1.6 - gp.userData.k * .6); if (o.cambia === 'negro') { gp.material.color.copy(cV).lerp(cN, kk); gp.scale.setScalar(1 - .25 * kk); } else gp.material.color.copy(cV).lerp(cR, clamp(kk * 2)).lerp(cN, clamp(kk * 2 - 1)); }); } else if (o.rojo) granos.forEach(gp => gp.material.color.copy(cV).lerp(cR, gp.userData.k)); };
  if (o.rojo) granos.forEach(gp => gp.material.color.copy(cV).lerp(cR, gp.userData.k)); return g; }
// clavo de olor: palito + 4 sépalos + botón (flor que nunca se abrió)
export function clavo(o = {}) { const g = new THREE.Group(); const c = o.color || '#5a2e1a'; const m = M.std(c, .7); g.add(mesh(new THREE.CylinderGeometry(.09, .045, 1.3, 10), m, 0, -.55, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; const s = mesh(new THREE.ConeGeometry(.08, .32, 8), m, Math.cos(a) * .13, .2, Math.sin(a) * .13); s.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); g.add(s); }
  g.add(mesh(new THREE.SphereGeometry(.17, 16, 12), M.std(o.boton || '#7a4026', .6), 0, .27, 0)); return g; }
function clavos() { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const c = clavo(); c.scale.setScalar(.6); c.position.set((i - 3) * .32, Math.abs(i - 3) * -.06, (i % 2) * .25); c.rotation.set(1.3 + (i % 3) * .2, i * .9, (i - 3) * .25); g.add(c); } return g; }
// ramillete de clavo en el árbol: botones rosados que todavía no abren + 2 hojas; p.abre = una flor que sí abre (estambres)
export function ramilleteClavo(o = {}) { const g = new THREE.Group(); const tallo = M.std('#7a8a3a', .6); g.add(mesh(new THREE.CylinderGeometry(.04, .06, 1.6, 8), tallo, 0, -.9, 0)); const botones = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const piv = new THREE.Group(); piv.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); g.add(piv); piv.add(mesh(new THREE.CylinderGeometry(.025, .02, .5, 6), tallo, 0, .25, 0)); const b = clavo({ color: i % 3 ? '#c9564a' : '#b8473c', boton: '#e98f8a' }); b.scale.setScalar(.42); b.position.y = .62; piv.add(b); botones.push(b); }
  [[-.5, -.5, .8], [.55, -.7, -.9]].forEach(([x, y, r]) => { const h = hoja('#2f7a3a', .9); h.position.set(x, y, 0); h.rotation.z = r; g.add(h); });
  g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.2) * .05; botones.forEach((b, i) => b.rotation.y = Math.sin(t * 2 + i) * .2); }; return g; }
function especias() { const g = new THREE.Group(); const ca = canelas(); ca.scale.setScalar(.6); ca.position.set(-1.25, .1, 0); ca.rotation.z = .4; g.add(ca); const pi = granosPimienta({ n: 26 }); pi.scale.setScalar(.85); pi.position.set(1.2, -.15, 0); g.add(pi); const cl = clavos(); cl.scale.setScalar(.85); cl.position.set(0, .15, .6); g.add(cl);
  g.userData.tick = t => g.children.forEach((c, i) => c.position.y = [.1, -.15, .15][i] + Math.sin(t * 2 + i * 2) * .08); return g; }
// cítricos: esfera con poros; mandarina achatada, pomelo grande con forma de pera, toronja con rubor rosado
export function citrico(o = {}) { const g = new THREE.Group(); const c1 = o.color || '#f39a1e'; const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); if (o.rubor) { const r = c.createRadialGradient(w * .3, h * .5, 0, w * .3, h * .5, w * .45); r.addColorStop(0, o.rubor); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); } for (let i = 0; i < 1100; i++) { c.fillStyle = i % 2 ? 'rgba(255,240,180,.35)' : 'rgba(120,70,0,.22)'; c.beginPath(); c.arc((i * 97.3) % w, (i * 53.7 + (i * i) % 23) % h, 1.5, 0, 7); c.fill(); } });
  const geo = new THREE.SphereGeometry(o.r || .85, 40, 28); if (o.pera) { const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / (o.r || .85); const f = 1 - o.pera * clamp(y) * .35; pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f); pos.setY(i, pos.getY(i) * (1 + o.pera * .12 * clamp(y))); } geo.computeVertexNormals(); }
  const m = mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: .5, clearcoat: .35, envMap: ENV, envMapIntensity: .7 })); m.scale.y = o.achata || 1; g.add(m); const top = (o.r || .85) * (o.achata || 1) * (o.pera ? 1 + o.pera * .12 : 1);
  g.add(mesh(new THREE.CylinderGeometry(.05, .06, .12, 8), M.std('#5b7a2a', .6), 0, top, 0)); const h = hoja('#3f8f46', .5); h.position.set(.2, top + .1, 0); h.rotation.z = -.9; g.add(h); return g; }
const CITRICOS = { mandarina: { color: '#f5781a', r: .62, achata: .82 }, pomelo: { color: '#cfdc5a', r: 1.12, pera: .5, rubor: 'rgba(240,250,150,.6)' }, toronja: { color: '#f2a53e', r: .95, rubor: 'rgba(235,90,80,.75)' }, naranja: { color: '#f39a1e', r: .85 }, limonCitrico: { color: '#f4e04a', r: .55 } };
// mandarina + pomelo = naranja: las dos frutas se acercan, se funden con un destello y aparece la naranja
export function cruceCitrico(o = {}) { const g = new THREE.Group(); const a = citrico(CITRICOS[o.a || 'mandarina']), b = citrico(CITRICOS[o.b || 'pomelo']), r = citrico(CITRICOS[o.r || 'naranja']); g.add(a); g.add(b); g.add(r); a.scale.setScalar(.95); b.scale.setScalar(.75);
  const mas = texto3D('+', { size: .7, color: '#ffffff' }); g.add(mas); const fl = glow('#ffe08a', 4, 0); g.add(fl);
  g.userData.tick = t => { const k = ease(clamp((t - .9) / .8)); const kr = back(clamp((t - 1.6) / .5)); a.position.set(lerp(-1.35, 0, k), .1 * Math.sin(t * 2), 0); b.position.set(lerp(1.35, 0, k), .1 * Math.cos(t * 2), 0); a.visible = b.visible = k < .98; mas.visible = k < .3; mas.scale.setScalar(Math.max(.01, 1 - k * 3)); mas.rotation.y = t;
    r.visible = kr > 0; r.scale.setScalar(Math.max(.001, kr) * 1.15); r.rotation.y = t * .8; fl.material.opacity = .9 * Math.sin(clamp((t - 1.45) / .6) * Math.PI); fl.scale.setScalar(4 + 3 * clamp((t - 1.45) / .6)); };
  return g; }
function citricos(o = {}) { const g = new THREE.Group(); const y0 = o.alto || 0; [['mandarina', -1.7, .15], ['naranja', -.55, -.2], ['toronja', .62, .1], ['pomelo', 1.85, -.25]].forEach(([k, x, z], i) => { const c = citrico(CITRICOS[k]); c.scale.setScalar(.72); c.position.set(x, 0, z); c.rotation.y = i * 1.1; g.add(c); });
  g.userData.tick = t => g.children.forEach((c, i) => c.position.y = y0 + Math.sin(t * 2 + i * 1.4) * .08); return g; }
Object.assign(OBJETOS, {
  canela: p => { const c = canela(p); c.rotation.z = .5; return c; }, canelas: () => canelas(), arbolCanela: p => arbolCanela(p), pimienta: () => { const g = new THREE.Group(); const gp = granoPimienta('#2b1d14', .5); g.add(gp); return g; }, granosPimienta: p => granosPimienta(p), racimoPimienta: p => racimoPimienta(p),
  clavo: () => { const c = clavo(); c.rotation.z = .35; return c; }, clavos: () => clavos(), ramilleteClavo: p => ramilleteClavo(p), especias: () => especias(),
  mandarina: () => citrico(CITRICOS.mandarina), pomelo: () => citrico(CITRICOS.pomelo), toronja: () => citrico(CITRICOS.toronja), naranja2: () => citrico(CITRICOS.naranja), cruceCitrico: p => cruceCitrico(p), citricos: p => citricos(p),
});
// --- MAQUINA (cierre de promo, 2026-11-26): máquina expendedora 3D con vidrio, 3 bandejas de frascos sobre espirales, panel con 2 botones
// LAVANDA / CITRONELA y pantallita. Se oprime el botón del aroma ganador, la espiral gira, el frasco avanza y cae a la bandeja con
// golpe de cámara, la compuerta se abre y el frasco sale saltando y saluda entre chispas + sticker.
// p = {gana:'lavanda'|'citronela', sticker, stickerY, stickerT, titulo, colorMaquina}
def('maquina', (p) => {
  const E = estudio({ rejilla: true, fogNear: 20, fogFar: 44 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const gana = p.gana || 'lavanda'; const m = new THREE.Group(); sc.add(m); const cM = p.colorMaquina || '#1f1a2e';
  const cuerpoM = M.std(cM, .35, .4); [[0, 2.7, -.92, 3.4, 5.4, .06], [-1.67, 2.7, -.1, .08, 5.4, 1.7], [1.18, 2.7, -.1, 1.05, 5.4, 1.7], [0, 5.14, -.1, 3.4, .52, 1.7], [0, .55, -.1, 3.4, 1.1, 1.7]].forEach(([x, y, z, w_, h_, d_]) => m.add(mesh(rbox(w_, h_, d_, .05), cuerpoM, x, y, z))); // (cuerpo hueco: se ve el interior)
  const ac = M.neon(PAL.acento); [[-1.72, 2.7, .1, 5.2], [1.72, 2.7, .1, 5.2]].forEach(([x, y, w_, h_]) => m.add(mesh(new THREE.BoxGeometry(w_, h_, .06), ac, x, y, .76)));
  const cab = canvasTex(640, 140, (c, w, h) => { c.fillStyle = '#0d0b14'; rr(c, 0, 0, w, h, 30); c.fill(); c.fillStyle = PAL.acento; c.font = '800 78px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = PAL.acento; c.shadowBlur = 25; c.fillText('EcoVital 🌿', w / 2, h / 2 + 4); });
  const cabP = new THREE.Mesh(new THREE.PlaneGeometry(2.9, .63), new THREE.MeshBasicMaterial({ map: cab, toneMapped: false })); cabP.position.set(0, 5.0, .77); m.add(cabP);
  const interior = mesh(new THREE.BoxGeometry(2.25, 3.9, .05), M.std('#3a3058', .6), -.45, 2.98, -.85); m.add(interior); const luzI = new THREE.PointLight(col('#ffffff'), 18, 7, 1.4); luzI.position.set(-.45, 4.4, .4); m.add(luzI);
  const vid = mesh(new THREE.PlaneGeometry(2.3, 3.6), M.vidrio(), -.45, 2.98, .78); vid.castShadow = false; m.add(vid);
  const marcoM = M.std('#0f0d18', .4, .5); [[-.45, 4.8, 2.4, .08], [-.45, 1.16, 2.4, .08], [-1.62, 2.98, .08, 3.7], [.72, 2.98, .08, 3.7]].forEach(([x, y, w_, h_]) => m.add(mesh(new THREE.BoxGeometry(w_, h_, .1), marcoM, x, y, .78)));
  const filas = [4.0, 2.95, 1.9]; const items = []; const xs = [-1.05, .15];
  filas.forEach((y, fi) => { m.add(mesh(new THREE.BoxGeometry(2.2, .05, 1.1), M.std('#d9d6e6', .3, .6), -.45, y - .02, -.05)); m.add(mesh(new THREE.BoxGeometry(2.2, .12, .03), ac, -.45, y - .06, .5));
    xs.forEach((x, xi) => { const aroma = (fi + xi) % 2 ? 'citronela' : 'lavanda'; const pts = []; for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2 * 3.5; pts.push(new THREE.Vector3(Math.cos(a) * .24, Math.sin(a) * .24, lerp(-.5, .45, i / 80))); }
      const esp = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .018, 6), M.std('#c9c9d2', .25, 1), x, y + .26, -.05); m.add(esp); const f = frasco({ aroma }); f.scale.setScalar(.3); f.position.set(x, y + .02, -.05); m.add(f); items.push({ f, esp, aroma, fi, x, y }); }); });
  const sel = items.find(it => it.fi === 1 && it.aroma === gana) || items[0];
  const pan = new THREE.Group(); pan.position.set(1.2, 3.0, .78); m.add(pan); pan.add(mesh(rbox(.8, 3.4, .06, .05), M.std('#0f0d18', .4, .5), 0, 0, -.02));
  let estadoPant = -1; const ptex = canvasTex(256, 160, (c, w, h, s = 0) => { c.fillStyle = '#0b1a12'; c.fillRect(0, 0, w, h); c.fillStyle = s ? '#9be15d' : '#7fd1ff'; c.font = '800 46px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s ? '¡LISTO!' : 'ELIGE', w / 2, h / 2 - 12); c.font = '600 28px P'; c.fillText(s ? '✓ ' + (gana === 'lavanda' ? 'LAVANDA' : 'CITRONELA') : 'tu aroma 👇', w / 2, h / 2 + 34); });
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(.64, .4), new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false })); pant.position.set(0, 1.25, .03); pan.add(pant);
  const botones = {}; [['lavanda', '#b98cff', '#2a1846', .55], ['citronela', '#3fbf6a', '#0e2a17', -.05]].forEach(([k, c1, c2, y]) => { const b = new THREE.Group(); b.position.set(0, y, .04); pan.add(b); const tb = canvasTex(256, 110, (c, w, h) => { c.fillStyle = c1; rr(c, 0, 0, w, h, 26); c.fill(); c.fillStyle = c2; c.font = '800 40px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k === 'lavanda' ? 'LAVANDA' : 'CITRONELA', w / 2, h / 2 + 2); });
    const cara = mesh(rbox(.66, .3, .12, .05), new THREE.MeshStandardMaterial({ color: col('#ffffff'), map: tb, roughness: .35, envMap: ENV, envMapIntensity: .6, emissive: col(c1), emissiveIntensity: 0 })); b.add(cara); const gl = glow(c1, 1.2, 0); gl.position.z = .1; b.add(gl); botones[k] = { b, cara, gl }; });
  for (let i = 0; i < 6; i++) pan.add(mesh(rbox(.18, .14, .06, .03), M.std('#c9c9d2', .3, .8), (i % 3 - 1) * .22, -.6 - Math.floor(i / 3) * .2, .03));
  pan.add(mesh(rbox(.5, .08, .06, .03), M.std('#111', .3), 0, -1.25, .03));
  const bandeja = mesh(new THREE.BoxGeometry(2.1, .7, .3), M.std('#07060b', .6), -.45, .75, .66); m.add(bandeja); const comp = new THREE.Group(); comp.position.set(-.45, 1.1, .82); m.add(comp); const compM = mesh(rbox(2.1, .7, .05, .04), new THREE.MeshPhysicalMaterial({ color: col('#3a3350'), roughness: .2, transparent: true, opacity: .8, envMap: ENV, envMapIntensity: 1.2 }), 0, -.35, 0); comp.add(compM);
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1420, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const f0 = sel.f.position.clone(); const salida = new THREE.Vector3(-.2, 0, 1.75);
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tB = d * .2, tG = tB + .25, tF = d * .44, tA = d * .56, tS = d * .6;
    const kc = ease(win(t, 0, d * .4)); const kc2 = ease(win(t, d * .45, d * .75)); cam.position.set(lerp(1.4, .5, kc) + lerp(0, -.3, kc2), lerp(3.4, 3.0, kc) - kc2 * .8, lerp(12.8, 10.6, kc) + kc2 * 1.2); cam.lookAt(lerp(.3, -.1, kc), lerp(2.9, 2.6, kc) - kc2 * .9, 0);
    Object.entries(botones).forEach(([k, B]) => { const on = k === gana && t > tB; const kp = k === gana ? Math.sin(clamp((t - tB) / .3) * Math.PI) : 0; B.b.position.z = .04 - kp * .07; B.cara.material.emissiveIntensity = on ? .55 + .25 * Math.sin(t * 8) : .05; B.gl.material.opacity = on ? .7 : (Math.sin(t * 3 + (k === 'lavanda' ? 0 : 1.5)) > .6 && t < tB ? .4 : 0); });
    const est = t > tB ? 1 : 0; if (est !== estadoPant) { redraw(ptex, est); estadoPant = est; }
    const kg = clamp((t - tG) / (tF - tG)); sel.esp.rotation.z = -kg * Math.PI * 2; const fz = f0.z + ease(kg) * .62;
    if (t < tF) { sel.f.position.set(f0.x, f0.y, fz); sel.f.rotation.x = 0; sel.f.scale.setScalar(.3); }
    else if (t < tS) { const kf = clamp((t - tF) / .35); const yy = lerp(f0.y, .5, kf * kf); const kb = clamp((t - tF - .35) / .3); sel.f.position.set(lerp(f0.x, -.45, kf), kf < 1 ? yy : .5 + Math.abs(Math.sin(kb * Math.PI * 2)) * .12 * (1 - kb), f0.z + .62); sel.f.rotation.x = kf * .5 - kb * .5; sel.f.scale.setScalar(.3); }
    else { const ks = clamp((t - tS) / .6); const a = new THREE.Vector3(-.45, .5, f0.z + .62); const pos = a.clone().lerp(salida, ease(ks)); pos.y += Math.sin(ks * Math.PI) * 1.3 + (1 - ks) * 0; if (ks >= 1) pos.y = 0; sel.f.position.copy(pos); sel.f.rotation.set(0, Math.sin(t * 2) * .2 - .2, 0); sel.f.scale.setScalar(lerp(.3, .62, ease(ks))); }
    const kfall = clamp((t - tF - .35) / .25); if (kfall > 0 && kfall < 1) cam.position.y += Math.sin(t * 90) * .05;
    comp.rotation.x = -1.2 * back(clamp((t - tA) / .35)) * (1 - clamp((t - tS - .7) / .4));
    items.forEach((it, i) => { if (it !== sel) animFrasco(it.f, t, { expr: 'feliz', bob: .5, fase: i, hablar: 0 }); }); animFrasco(sel.f, t, { expr: t > tF && t < tS ? 'sorpresa' : 'feliz', saluda: t > tS + .6, hablar: t > tS ? .3 : 0 });
    const tc = t - tS - .4; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(salida.x + Math.cos(u.a) * r, .8 + Math.sin(u.a * 3) * .4 + tc * .8, salida.z + Math.sin(u.a) * r * .4); s.material.opacity = .9 * clamp(1 - tc / 1.3); });
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.maquina = (st, d, p) => [{ t: st + d * .2, tipo: 'pop' }, { t: st + d * .2 + .3, tipo: 'teclas', d: d * .2 }, { t: st + d * .44 + .35, tipo: 'golpe' }, { t: st + d * .56, tipo: 'whoosh' }, { t: st + d * .6 + .3, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])];
Object.assign(API, { canela, arbolCanela, granosPimienta, racimoPimienta, clavo, ramilleteClavo, citrico, cruceCitrico, CITRICOS }); // (2026-11-26)

// ================== (2026-11-27) familia de la col, manzana que flota, carrito de compras ==================
// domo de bultitos instanciados (cabezuelas de brócoli / coliflor): Fibonacci sobre un casquete
function bultos(n, radio, rB, color, o = {}) {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(rB, 1), new THREE.MeshStandardMaterial({ roughness: o.r ?? .8, envMap: ENV, envMapIntensity: .45 }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), base = new THREE.Color(color); const cas = o.casquete ?? .6;
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * cas; const rr_ = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * 2.39996; v.set(Math.cos(a) * rr_ * radio, y * radio * (o.alto ?? .8), Math.sin(a) * rr_ * radio);
    s.setScalar(.75 + .5 * ((i * 37) % 11) / 11); m4.compose(v, q, s); im.setMatrixAt(i, m4); c.copy(base).offsetHSL(((i * 13) % 7 - 3) * .006, 0, ((i * 29) % 9 - 4) * .02); im.setColorAt(i, c); }
  im.castShadow = true; im.receiveShadow = true; return im; }
// hoja de col (ancha, curva y con borde rizado): rizo 0 = lisa (repollo), 1.5 = crespa (kale)
function hojaCol(color, w = 1, h = 1.6, rizo = .3, curva = .35) {
  const geo = new THREE.PlaneGeometry(1, 1, 18, 26); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) + .5, v = pos.getY(i) + .5; const ancho = Math.sin(Math.PI * Math.pow(v, .75)) * w * .5 + .04; const x = (u - .5) * 2 * ancho; const borde = Math.abs(u - .5) * 2;
    const z = -v * v * h * curva + rizo * Math.sin(u * 34 + v * 22) * .07 * borde * borde + Math.abs(x) * .25; pos.setXYZ(i, x, v * h, z); }
  geo.computeVertexNormals(); const tex = canvasTex(128, 256, (c, W_, H_) => { c.fillStyle = color; c.fillRect(0, 0, W_, H_); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(W_ / 2, H_); c.lineTo(W_ / 2, 0); c.stroke(); c.lineWidth = 2;
    for (let k = 1; k < 9; k++) { const y = H_ - k * H_ / 9; c.beginPath(); c.moveTo(W_ / 2, y + 12); c.quadraticCurveTo(W_ * .3, y, 4, y - 20); c.moveTo(W_ / 2, y + 12); c.quadraticCurveTo(W_ * .7, y, W_ - 4, y - 20); c.stroke(); } });
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 })); return m; }
function florAmarilla(s = 1, color = '#f5d02b') { const g = new THREE.Group(); const pm = M.std(color, .5, 0, color); for (let i = 0; i < 4; i++) { const p = mesh(new THREE.SphereGeometry(.07, 10, 8), pm); p.scale.set(1, .3, .6); const a = i / 4 * Math.PI * 2 + .78; p.position.set(Math.cos(a) * .07, 0, Math.sin(a) * .07); p.rotation.y = -a; g.add(p); } g.add(mesh(new THREE.SphereGeometry(.03, 8, 6), M.std('#e09b10', .5), 0, .02, 0)); g.scale.setScalar(s); return g; }
// brócoli: tallo + 6 ramilletes (domos de bultitos). florece: s → se abren florecitas amarillas encima
function brocoli(o = {}) { const g = new THREE.Group(); const tallo = M.std('#9cc76a', .6); g.add(mesh(new THREE.CylinderGeometry(.3, .38, 1.2, 16), tallo, 0, -.55, 0));
  const ram = [[0, .55, 0, .78], [-.62, .28, .2, .52], [.6, .3, .15, .55], [.1, .26, -.6, .52], [-.3, .22, .6, .48], [.45, .2, .52, .46]]; const flores = [];
  ram.forEach(([x, y, z, r], i) => { const rm = mesh(new THREE.CylinderGeometry(.07 + r * .08, .13, .9, 10), tallo, x * .45, y * .45 - .2, z * .45); rm.rotation.z = -x * .7; rm.rotation.x = z * .7; g.add(rm);
    const dom = bultos(Math.round(r * r * 300), r, .085, i ? '#2c6a2e' : '#2f7232'); dom.position.set(x, y, z); g.add(dom); const rel = mesh(new THREE.SphereGeometry(r * .93, 18, 12), M.std('#285f28', .85), x, y, z); rel.scale.y = .78; g.add(rel);
    if (o.florece !== undefined) for (let k = 0; k < Math.round(r * 14); k++) { const a = k * 2.4 + i, yy = 1 - (k + .5) / (r * 14) * .5, rr_ = Math.sqrt(1 - yy * yy); const f = florAmarilla(1.25); f.position.set(x + Math.cos(a) * rr_ * r * 1.05, y + yy * r * .84 + .04, z + Math.sin(a) * rr_ * r * 1.05); f.userData.t0 = o.florece + k * .05 + i * .07; g.add(f); flores.push(f); } });
  g.userData.tick = t => flores.forEach(f => f.scale.setScalar(Math.max(.001, 1.25 * back(win(t, f.userData.t0, f.userData.t0 + .4))))); return g; }
function coliflor() { const g = new THREE.Group(); const dom = bultos(330, 1.0, .1, '#f1e8cc', { r: .9 }); g.add(dom); const rel = mesh(new THREE.SphereGeometry(.95, 20, 14), M.std('#e8dcb8', .9)); rel.scale.y = .78; g.add(rel);
  for (let i = 0; i < 7; i++) { const h = hojaCol(i % 2 ? '#4f8f45' : '#5f9e4f', 1.0, 1.5, .25, .45); const a = i / 7 * Math.PI * 2; h.position.set(Math.sin(a) * .55, -.65, Math.cos(a) * .55); h.rotation.set(0, a, 0); h.rotateX(.55); g.add(h); }
  g.add(mesh(new THREE.CylinderGeometry(.3, .35, .5, 12), M.std('#c9d9a2', .7), 0, -.75, 0)); return g; }
function repollo() { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(.9, 32, 24), M.std('#c6de96', .5)));
  for (let i = 0; i < 6; i++) { const sh = mesh(new THREE.SphereGeometry(.93 + i * .03, 32, 16, 0, Math.PI * (1.1 + (i % 2) * .3), 0, Math.PI * .62), new THREE.MeshStandardMaterial({ color: col(['#bcd98a', '#a9cf7a', '#9cc56e', '#8fbb64', '#86b25d', '#7aa856'][i]), roughness: .5, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 })); sh.rotation.set(Math.sin(i * 1.7) * .9 + .4, i * 1.9, Math.cos(i * 2.3) * .7); g.add(sh); }
  for (let i = 0; i < 5; i++) { const h = hojaCol('#6f9f5c', 1.5, 1.6, .2, .7); const a = i / 5 * Math.PI * 2 + .3; h.position.set(Math.sin(a) * .45, -.75, Math.cos(a) * .45); h.rotation.y = a; h.rotateX(.9); g.add(h); } return g; }
function colRizada() { const g = new THREE.Group(); const tallo = M.std('#6f9a5a', .6);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const h = hojaCol(i % 2 ? '#2f5d3a' : '#3a6b44', .95, 2.3, 1.8, .2); h.position.set(Math.sin(a) * .12, -1.0, Math.cos(a) * .12); h.rotation.y = a; h.rotateX(.28 + (i % 3) * .08); g.add(h); }
  g.add(mesh(new THREE.CylinderGeometry(.1, .14, .6, 10), tallo, 0, -1.2, 0)); return g; }
function colesBruselas() { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.2, .26, 3.0, 14), M.std('#9cbf74', .6), 0, 0, 0));
  for (let i = 0; i < 22; i++) { const a = i * 2.4, y = -1.3 + i * .12; const b = new THREE.Group(); b.position.set(Math.cos(a) * .36, y, Math.sin(a) * .36); const r = .2 - i * .003; b.add(mesh(new THREE.SphereGeometry(r, 16, 12), M.std('#7db54a', .5)));
    const sh = mesh(new THREE.SphereGeometry(r * 1.06, 16, 10, 0, Math.PI * 1.2, 0, Math.PI * .6), new THREE.MeshStandardMaterial({ color: col('#5f9a3a'), roughness: .5, side: THREE.DoubleSide, envMap: ENV })); sh.rotation.set(1.2, a, 0); b.add(sh); g.add(b); }
  for (let i = 0; i < 5; i++) { const h = hojaCol('#4f8a45', .9, 1.0, .3, .5); const a = i / 5 * Math.PI * 2; h.position.set(Math.sin(a) * .1, 1.4, Math.cos(a) * .1); h.rotation.y = a; h.rotateX(.6); g.add(h); } g.scale.setScalar(.75); return g; }
// col silvestre (Brassica oleracea): roseta de hojas gruesas verde azuladas + vara con florecitas amarillas de 4 pétalos
function colSilvestre() { const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const h = hojaCol(i % 2 ? '#5f8f6e' : '#6d9c7a', 1.05, 1.35, .5, .3); const a = i / 9 * Math.PI * 2; h.position.set(Math.sin(a) * .15, -1.1, Math.cos(a) * .15); h.rotation.y = a; h.rotateX(.95 + (i % 2) * .25); g.add(h); }
  const vara = M.std('#6f9a5a', .6); const V = (x, y, z) => new THREE.Vector3(x, y, z); [[V(0, -1, 0), V(.05, .55, 0)], [V(0, -1, 0), V(-.6, .2, .2)], [V(0, -1, 0), V(.62, .1, -.1)]].forEach(([a, b], j) => { g.add(barraEntre(a, b, .035, vara));
    for (let k = 0; k < 11; k++) { const f = florAmarilla(1.7); const yy = k / 11; const ang = k * 2.4; const r = .08 + (1 - yy) * .18; const ped = V(b.x + Math.cos(ang) * r, b.y - .35 + yy * .5, b.z + Math.sin(ang) * r); f.position.copy(ped); f.rotation.set(Math.cos(ang) * .5, 0, -Math.sin(ang) * .5); g.add(f); g.add(barraEntre(V(b.x, ped.y - .05, b.z), ped, .01, vara)); } });
  g.position.y = .2; const w = new THREE.Group(); w.add(g); return w; }
// ---- manzana (perfil con hoyuelos arriba y abajo) ----
function perfilManzana() { const pts = []; for (let i = 0; i <= 40; i++) { const th = i / 40 * Math.PI; const r = .95 * Math.sin(th) * (1 - .1 * Math.cos(th)); const y = -.88 * Math.cos(th) + .2 * Math.exp(-Math.pow(th / .32, 2)) - .2 * Math.exp(-Math.pow((Math.PI - th) / .32, 2)); pts.push(new THREE.Vector2(Math.max(.001, r), y)); } return pts; }
const texManzana = (rojo = '#c8242c', claro = '#f2b33d') => canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, claro); gr.addColorStop(.35, rojo); gr.addColorStop(1, rojo); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${i % 2 ? '255,210,90' : '120,10,20'},.18)`; c.lineWidth = 3 + (i % 4); const x = (i * 53) % w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 10, h * .3, x - 12, h * .7, x + 4, h); c.stroke(); }
  c.fillStyle = 'rgba(255,230,170,.55)'; for (let i = 0; i < 160; i++) { c.beginPath(); c.arc((i * 97) % w, (i * 61) % h, 1.6, 0, 7); c.fill(); } });
function manzana2(o = {}) { const g = new THREE.Group(); const mat = new THREE.MeshPhysicalMaterial({ map: texManzana(o.rojo, o.claro), roughness: .32, clearcoat: .8, clearcoatRoughness: .25, envMap: ENV, envMapIntensity: .9 });
  g.add(mesh(new THREE.LatheGeometry(perfilManzana(), 48), mat)); const pts = [new THREE.Vector3(0, .62, 0), new THREE.Vector3(.03, .9, 0), new THREE.Vector3(.12, 1.08, 0)];
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .035, 6), M.std('#5b3a1e', .8))); const h = hoja('#4caf50', .55); h.position.set(.34, 1.02, 0); h.rotation.z = -1.1; g.add(h); return g; }
// media manzana: cara de corte con pulpa, corazón en estrella, semillas y BOLSITAS DE AIRE que titilan
function manzanaCorte() { const g = new THREE.Group(); const pts = perfilManzana();
  g.add(mesh(new THREE.LatheGeometry(pts, 48, Math.PI / 2, Math.PI), new THREE.MeshPhysicalMaterial({ map: texManzana(), roughness: .32, clearcoat: .8, envMap: ENV, envMapIntensity: .9, side: THREE.DoubleSide })));
  const S = 256, cx = 256; const tex = canvasTex(512, 512, (c) => { c.beginPath(); pts.forEach((p, i) => { const x = cx + p.x * S, y = 256 - p.y * S; i ? c.lineTo(x, y) : c.moveTo(x, y); }); for (let i = pts.length - 1; i >= 0; i--) c.lineTo(cx - pts[i].x * S, 256 - pts[i].y * S); c.closePath();
    c.fillStyle = '#c8242c'; c.fill(); c.save(); c.clip(); const gr = c.createRadialGradient(256, 256, 20, 256, 256, 250); gr.addColorStop(0, '#fff3cf'); gr.addColorStop(1, '#f6e2a8'); c.fillStyle = gr; c.beginPath(); c.arc(256, 256, 232, 0, 7); c.fill();
    c.strokeStyle = 'rgba(200,170,90,.55)'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 40 : 95; c.lineTo(256 + Math.cos(a) * r, 262 + Math.sin(a) * r); } c.closePath(); c.stroke(); c.fillStyle = 'rgba(236,214,150,.6)'; c.fill();
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; c.save(); c.translate(256 + Math.cos(a) * 58, 262 + Math.sin(a) * 58); c.rotate(a + Math.PI / 2); c.fillStyle = '#4a2a14'; c.beginPath(); c.ellipse(0, 0, 11, 22, 0, 0, 7); c.fill(); c.restore(); }
    c.strokeStyle = 'rgba(140,110,50,.4)'; c.lineWidth = 3; c.beginPath(); c.moveTo(256, 30); c.lineTo(256, 160); c.stroke(); c.restore(); });
  const cara = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .6, envMap: ENV, envMapIntensity: .3, side: THREE.DoubleSide })); cara.position.z = .002; g.add(cara);
  const aire = []; for (let i = 0; i < 34; i++) { const a = i * 2.4, r = .25 + ((i * 37) % 10) / 10 * .55; const b = new THREE.Mesh(new THREE.CircleGeometry(.035 + (i % 3) * .015, 14), new THREE.MeshBasicMaterial({ color: col('#bfe9ff'), transparent: true, opacity: .9, toneMapped: false })); b.position.set(Math.cos(a) * r, Math.sin(a) * r * .9, .01); g.add(b); const gl = glow('#bfe9ff', .18, .6); gl.position.copy(b.position); gl.position.z = .02; g.add(gl); aire.push([b, gl, i]); }
  const tallo = mesh(new THREE.CylinderGeometry(.035, .04, .4, 8), M.std('#5b3a1e', .8), 0, .8, -.1); g.add(tallo);
  g.userData.tick = t => aire.forEach(([b, gl, i]) => { const k = .6 + .4 * Math.sin(t * 4 + i); b.scale.setScalar(k + .3); gl.material.opacity = .25 + .5 * k; }); return g; }
function rosa(o = {}) { const g = new THREE.Group(); const c1 = o.color || '#e2335a'; const fl = new THREE.Group(); fl.position.y = .55; g.add(fl);
  for (let i = 0; i < 18; i++) { const r = .1 + i * .022; const pm = new THREE.MeshStandardMaterial({ color: col(c1).offsetHSL(0, 0, .06 - i * .006), roughness: .45, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 });
    const piv = new THREE.Group(); piv.rotation.y = i * 2.4; fl.add(piv); const pe = mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * (i < 5 ? 1.3 : .75), Math.PI * (.38 + i * .006), Math.PI * .6), pm); pe.scale.y = 1.35 - i * .02; pe.rotation.x = -i * .02; pe.position.y = .1 + i * .004; piv.add(pe); }
  fl.add(mesh(new THREE.SphereGeometry(.16, 14, 10), M.std('#2f6b2a', .6), 0, -.32, 0)); for (let i = 0; i < 5; i++) { const se = mesh(new THREE.ConeGeometry(.05, .35, 6), M.std('#2f6b2a', .6)); const a = i / 5 * Math.PI * 2; se.position.set(Math.cos(a) * .15, -.3, Math.sin(a) * .15); se.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9); fl.add(se); }
  g.add(mesh(new THREE.CylinderGeometry(.035, .04, 1.6, 8), M.std('#3b7a35', .6), 0, -.45, 0));
  [-1, 1].forEach(s => { const h = hoja('#3b8a3a', .5); h.position.set(s * .25, -.5 + s * .15, 0); h.rotation.z = s * -1.1; g.add(h); }); return g; }
function florManzano() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = mesh(new THREE.SphereGeometry(.32, 18, 10), new THREE.MeshStandardMaterial({ color: col('#fbe3ea'), emissive: col('#f7b6c8'), emissiveIntensity: .15, roughness: .5, envMap: ENV })); p.scale.set(1, .18, .78); p.position.set(Math.cos(a) * .3, 0, Math.sin(a) * .3); p.rotation.y = -a; p.rotation.z = .2; g.add(p); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(.03, 8, 6), M.std('#f4c430', .5, 0, '#e0a800'), Math.cos(a) * .1, .12, Math.sin(a) * .1)); } g.add(mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#d9e07a', .5), 0, .06, 0)); g.rotation.x = 1.15; const w = new THREE.Group(); w.add(g); return w; }
function peraFruta() { const pts = []; for (let i = 0; i <= 40; i++) { const k = i / 40; const y = -.9 + k * 2.0; const r = k < .55 ? .82 * Math.sin(Math.PI * k / 1.1) + .02 : lerp(.82 * Math.sin(Math.PI * .55 / 1.1), .12, Math.pow((k - .55) / .45, 1.4)) * (1 - .25 * Math.sin((k - .55) / .45 * Math.PI)); pts.push(new THREE.Vector2(Math.max(.001, k > .99 ? .001 : r), y)); }
  const g = new THREE.Group(); g.add(mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshPhysicalMaterial({ map: texManzana('#b8c94a', '#e7d34a'), roughness: .45, clearcoat: .4, envMap: ENV }))); g.add(mesh(new THREE.CylinderGeometry(.03, .04, .35, 8), M.std('#5b3a1e', .8), .03, 1.2, 0)); return g; }
function fresa() { const pts = []; for (let i = 0; i <= 30; i++) { const k = i / 30; pts.push(new THREE.Vector2(Math.max(.001, Math.sin(Math.PI * Math.pow(k, .8)) * .75 * (k > .9 ? 1 - (k - .9) * 3 : 1)), -.9 + k * 1.6)); }
  const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d9202e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 110; i++) { c.fillStyle = '#f4d35e'; c.beginPath(); c.ellipse((i * 47) % w, (i * 29) % h, 2.5, 4, 0, 0, 7); c.fill(); } });
  const g = new THREE.Group(); g.add(mesh(new THREE.LatheGeometry(pts, 36), new THREE.MeshPhysicalMaterial({ map: tex, roughness: .35, clearcoat: .7, envMap: ENV })));
  for (let i = 0; i < 7; i++) { const h = hoja('#3e9b3a', .32); const a = i / 7 * Math.PI * 2; h.position.set(Math.cos(a) * .22, .68, Math.sin(a) * .22); h.rotation.set(Math.PI / 2 - .3, 0, -a + Math.PI / 2); g.add(h); } return g; }
function cerezasPar() { const g = new THREE.Group(); const cm = new THREE.MeshPhysicalMaterial({ color: col('#a3101f'), roughness: .18, clearcoat: 1, envMap: ENV, envMapIntensity: 1.1 }); const tm = M.std('#5d7a2e', .7);
  [-1, 1].forEach(s => { g.add(mesh(new THREE.SphereGeometry(.45, 28, 20), cm, s * .42, -.4, 0)); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * .42, 0, 0), new THREE.Vector3(s * .25, .6, 0), new THREE.Vector3(0, 1.1, 0)]), 12, .03, 6), tm)); });
  const h = hoja('#4caf50', .5); h.position.set(.2, 1.1, 0); h.rotation.z = -1; g.add(h); return g; }
// ---- compras ----
function tenis(c = '#3d7bf2') { const g = new THREE.Group(); g.add(mesh(rbox(1.7, .24, .66, .1), M.std('#f4f4f2', .5), 0, .12, 0)); const sup = mesh(rbox(1.25, .55, .6, .22), M.std(c, .6), -.15, .48, 0); g.add(sup); const punta = mesh(new THREE.SphereGeometry(.32, 16, 12), M.std(c, .6), .5, .36, 0); punta.scale.set(1.2, .7, .95); g.add(punta);
  g.add(mesh(rbox(.5, .22, .62, .08), M.std('#ffffff', .5), -.62, .78, 0)); for (let i = 0; i < 4; i++) g.add(mesh(rbox(.06, .04, .5, .02), M.std('#fff', .5), -.05 + i * .14, .76 - i * .05, 0)); g.add(mesh(rbox(.9, .06, .62, .02), M.std('#ffcc33', .5), -.1, .3, 0)); return g; }
function audifonos(c = '#ff5a7a') { const g = new THREE.Group(); const ban = mesh(new THREE.TorusGeometry(.65, .08, 10, 40, Math.PI), M.std('#1d1d24', .4), 0, .2, 0); g.add(ban);
  [-1, 1].forEach(s => { const cup = mesh(new THREE.CylinderGeometry(.3, .3, .24, 24), M.std(c, .35, .2), s * .65, .1, 0); cup.rotation.z = Math.PI / 2; g.add(cup); const al = mesh(new THREE.CylinderGeometry(.24, .24, .06, 24), M.std('#1d1d24', .8), s * .52, .1, 0); al.rotation.z = Math.PI / 2; g.add(al); }); return g; }
function barraEntre(a, b, r, mat) { const v = new THREE.Vector3().subVectors(b, a); const m = mesh(new THREE.CylinderGeometry(r, r, v.length(), 8), mat); m.position.copy(a).addScaledVector(v, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); return m; }
function carritoCompras(o = {}) { const g = new THREE.Group(); const met = new THREE.MeshStandardMaterial({ color: col('#d4d8e0'), metalness: .9, roughness: .25, envMap: ENV, envMapIntensity: 1.2 }); const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bw = 1.05, bd = .7, tw = 1.4, td = .85, y0 = 1.1, y1 = 2.55; const abajo = [V(-bw, y0, -bd), V(bw, y0, -bd), V(bw, y0, bd), V(-bw, y0, bd)], arriba = [V(-tw, y1, -td), V(tw, y1, -td), V(tw, y1, td), V(-tw, y1, td)];
  for (let i = 0; i < 4; i++) { g.add(barraEntre(abajo[i], abajo[(i + 1) % 4], .035, met)); g.add(barraEntre(arriba[i], arriba[(i + 1) % 4], .05, met)); g.add(barraEntre(abajo[i], arriba[i], .035, met)); }
  for (let k = 1; k < 7; k++) { const f = k / 7; [[0, 1], [2, 3]].forEach(([i, j]) => g.add(barraEntre(abajo[i].clone().lerp(abajo[j], f), arriba[i].clone().lerp(arriba[j], f), .02, met))); }
  for (let k = 1; k < 5; k++) { const f = k / 5; [[1, 2], [3, 0]].forEach(([i, j]) => g.add(barraEntre(abajo[i].clone().lerp(abajo[j], f), arriba[i].clone().lerp(arriba[j], f), .02, met))); }
  for (let k = 1; k < 3; k++) { const f = k / 3; const an = abajo.map((p, i) => p.clone().lerp(arriba[i], f)); for (let i = 0; i < 4; i++) g.add(barraEntre(an[i], an[(i + 1) % 4], .02, met)); }
  const fondo = mesh(new THREE.BoxGeometry(bw * 2, .04, bd * 2), new THREE.MeshStandardMaterial({ color: col(PAL.acento), transparent: true, opacity: .35, roughness: .4 }), 0, y0, 0); g.add(fondo);
  const ruedas = []; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => { const p0 = V(sx * bw * .9, y0, sz * bd * .9), p1 = V(sx * .95, .3, sz * .6); g.add(barraEntre(p0, p1, .04, met)); const r = mesh(new THREE.CylinderGeometry(.2, .2, .14, 18), M.std('#1b1b20', .6), p1.x, .2, p1.z); r.rotation.x = Math.PI / 2; g.add(r); ruedas.push(r); });
  g.add(barraEntre(V(-.95, .3, -.6), V(.95, .3, -.6), .03, met)); g.add(barraEntre(V(-.95, .3, .6), V(.95, .3, .6), .03, met));
  [-1, 1].forEach(s => g.add(barraEntre(V(-tw, y1, s * td * .7), V(-tw - .55, y1 + .45, s * td * .7), .045, met))); const manija = mesh(new THREE.CylinderGeometry(.09, .09, td * 1.6, 14), M.std(o.color || PAL.acento, .4), -tw - .55, y1 + .45, 0); manija.rotation.x = Math.PI / 2; g.add(manija);
  g.userData = { ruedas, interior: V(0, y0 + .05, 0) }; return g; }
function letreroNeon(txt, color) { const t = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = 'rgba(10,8,12,.92)'; rr(c, 0, 0, w, h, 40); c.fill(); c.strokeStyle = color; c.lineWidth = 8; c.shadowColor = color; c.shadowBlur = 30; rr(c, 14, 14, w - 28, h - 28, 34); c.stroke(); c.fillStyle = '#fff'; c.font = '900 130px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowBlur = 40; c.fillText(txt, w / 2, h / 2 + 6); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true })); const gl = glow(color, 6, .35); gl.position.z = -.1; m.add(gl); return m; }
Object.assign(OBJETOS, {
  brocoli: p => brocoli({ florece: p.florece }), coliflor: () => coliflor(), repollo: () => repollo(), colRizada: () => colRizada(), colesBruselas: () => colesBruselas(), colSilvestre: () => colSilvestre(),
  familiaCol: () => { const g = new THREE.Group(); [[repollo(), -1.9, .75], [brocoli(), 0, .8], [coliflor(), 1.9, .72]].forEach(([o, x, s]) => { o.position.x = x; o.scale.setScalar(s); g.add(o); }); return g; },
  manzana2: () => manzana2(), manzanaVerde: () => manzana2({ rojo: '#7cb83a', claro: '#d8e46a' }), manzanaCorte: () => manzanaCorte(), rosa: () => rosa(), florManzano: () => florManzano(), pera: () => peraFruta(), fresa: () => fresa(), cerezas: () => cerezasPar(),
  rosaManzana: () => { const g = new THREE.Group(); const r = rosa(); r.position.set(-1.1, .2, 0); r.scale.setScalar(1.2); const m = manzana2(); m.position.set(1.1, 0, 0); g.add(r); g.add(m); return g; },
  rosaceas: () => { const g = new THREE.Group(); [[peraFruta(), -1.3, .1, .55], [cerezasPar(), 0, .2, .7], [fresa(), 1.3, 0, .7], [manzana2(), 0, -.2, .6]].forEach(([o, x, y, s], i) => { o.position.set(x, y, i === 3 ? .9 : 0); o.scale.setScalar(s); g.add(o); }); return g; },
  tenis: () => tenis(), audifonos: () => audifonos(), carritoCompras: () => carritoCompras(),
});
Object.assign(API, { bultos, hojaCol, florAmarilla, brocoli, coliflor, repollo, colRizada, colesBruselas, colSilvestre, manzana2, manzanaCorte, rosa, florManzano, peraFruta, fresa, cerezasPar, tenis, audifonos, carritoCompras, letreroNeon, barraEntre });

// FAMILIA (2026-11-27): objeto "abuelo" arriba en un halo + hijos que brotan uno por uno en 1–2 filas, cada uno unido por una línea neón que se dibuja y con su etiqueta
// p = {centro (OBJETOS), escalaCentro, hijos:[{objeto, et, escala}], sepX, fila1Y, fila2Y, sticker, stickerY, stickerT, titulo}
def('familia', (p) => {
  const E = estudio({ rejilla: true }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const cG = new THREE.Group(); cG.position.set(0, p.centroY ?? 4.6, -1.2); sc.add(cG); const C = (OBJETOS[p.centro] || OBJETOS.hoja)(p); C.scale.setScalar(p.escalaCentro ?? .7); cG.add(C);
  const halo = glow(PAL.acento, 4.2, .4); halo.position.copy(cG.position); sc.add(halo); const anillo = new THREE.Mesh(new THREE.TorusGeometry(1.25, .03, 8, 64), M.neon(PAL.acento)); anillo.position.copy(cG.position); anillo.position.z -= .3; sc.add(anillo);
  const hs = p.hijos || []; const n = hs.length, n1 = n > 3 ? Math.ceil(n / 2) : n;
  const hijos = hs.map((h, i) => { const fila = i < n1 ? 0 : 1, enF = fila ? n - n1 : n1, idx = fila ? i - n1 : i; const x = (idx - (enF - 1) / 2) * (p.sepX ?? 1.85), y = fila ? (p.fila2Y ?? .55) : (p.fila1Y ?? 2.35), z = fila ? .5 : 0;
    const gp = new THREE.Group(); gp.position.set(x, y, z); sc.add(gp); const o = (OBJETOS[h.objeto] || OBJETOS.hoja)(p); o.scale.setScalar(h.escala ?? .45); gp.add(o);
    const a = cG.position.clone().add(new THREE.Vector3(0, -.8, 0)), b = gp.position.clone().add(new THREE.Vector3(0, .55, 0)); const curva = new THREE.CatmullRomCurve3([a, new THREE.Vector3(lerp(a.x, b.x, .5), lerp(a.y, b.y, .35) + .2, lerp(a.z, b.z, .5)), b]);
    const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 40, .025, 6), M.neon(PAL.acento)); sc.add(tubo); const total = tubo.geometry.index.count; tubo.geometry.setDrawRange(0, 0);
    const et = etiqueta(cp, h.et || '', { cls: 'mini' }); return { gp, o, tubo, total, et, i }; });
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1660, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); camara(cam, t, 0, d, [0, 3.2, 14.2], [0, 2.9, 12.4], [0, 2.55, 0]); C.userData.tick?.(t); C.rotation.y = Math.sin(t * .8) * .5; const kc = back(win(t, 0, .4)); cG.scale.setScalar(Math.max(.01, kc)); anillo.rotation.z = t * .5; anillo.scale.setScalar(.9 + .1 * Math.sin(t * 3)); halo.material.opacity = .3 + .1 * Math.sin(t * 4);
    cam.updateMatrixWorld();
    hijos.forEach(h => { const t0 = d * .1 + h.i * (d * .62 / Math.max(1, n)); const kl = win(t, t0, t0 + .3); h.tubo.geometry.setDrawRange(0, Math.floor(h.total * kl / 3) * 3); const kh = win(t, t0 + .22, t0 + .6); h.gp.scale.setScalar(Math.max(.001, back(kh))); h.o.userData.tick?.(t); h.gp.rotation.y = Math.sin(t * 1.2 + h.i) * .4;
      const [ax, ay] = proyectar(h.gp, cam, [0, -.55, 0]); h.et.set(ax, ay + 62, ax, ay + 40, win(t, t0 + .45, t0 + .75)); if (kh > .05 && kh < .4) cam.position.y += Math.sin(t * 70) * .015; });
    if (st) st.set(win(t, p.stickerT ?? d * .8, (p.stickerT ?? d * .8) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.familia = (st, d, p) => [...(p.hijos || []).map((h, i) => ({ t: st + d * .1 + i * (d * .62 / Math.max(1, p.hijos.length)) + .25, tipo: 'pop' })), ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .8), tipo: 'golpe' }] : [])];

// EXPERIMENTO (2026-11-27, formato "haz esta prueba en tu casa"): tazón de vidrio con agua sobre una mesa; los objetos caen uno por uno con salpicadura y ondas;
// los que flotan quedan meciéndose en la superficie, los que se hunden bajan al fondo soltando burbujas. p = {items:[{objeto, flota, x, t (fracción de d), et}], escenario, titulo, sticker, stickerY, stickerT}
def('experimento', (p) => {
  const E = estudio({ fogNear: 18, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; const esc = p.escenario ? escenario(sc, p.escenario) : null;
  sc.add(mesh(rbox(8, .3, 4.4, .06), M.std(p.colorMesa || '#7a4e2e', .55), 0, .85, .2)); const R0 = 2.0, R1 = 1.6, Hh = 2.1, y0 = 1.0, yS = y0 + Hh * .72;
  const vid = new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), roughness: .03, transparent: true, opacity: .14, envMap: ENV, envMapIntensity: 1.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const taz = mesh(new THREE.CylinderGeometry(R0, R1, Hh, 56, 1, true), vid, 0, y0 + Hh / 2, 0); taz.castShadow = false; sc.add(taz); sc.add(mesh(new THREE.CircleGeometry(R1, 48), vid, 0, y0 + .02, 0)).children; const borde = mesh(new THREE.TorusGeometry(R0, .045, 10, 64), vid, 0, y0 + Hh, 0); borde.rotation.x = Math.PI / 2; sc.add(borde);
  const hW = yS - y0, rS = lerp(R1, R0, hW / Hh) * .985; const agua = mesh(new THREE.CylinderGeometry(rS, R1 * .985, hW, 56), new THREE.MeshPhysicalMaterial({ color: col(p.colorAgua || '#4aa8ff'), roughness: .1, transparent: true, opacity: .2, envMap: ENV, envMapIntensity: .6, depthWrite: false }), 0, y0 + hW / 2, 0); agua.castShadow = false; agua.renderOrder = 2; sc.add(agua);
  const sup = new THREE.Mesh(new THREE.CircleGeometry(rS, 64), new THREE.MeshPhysicalMaterial({ color: col('#3d9bff'), roughness: .08, transparent: true, opacity: .32, envMap: ENV, envMapIntensity: .8, depthWrite: false })); sup.rotation.x = -Math.PI / 2; sup.position.y = yS; sc.add(sup);
  const luzA = new THREE.PointLight(col('#cfeaff'), 22, 7, 1.4); luzA.position.set(0, y0 + 1.0, 2.4); sc.add(luzA);
  const its = (p.items || []).map((it, i) => { const o = (OBJETOS[it.objeto] || OBJETOS.manzana)(p); const gp = new THREE.Group(); gp.add(o); o.scale.setScalar(it.escala ?? .55); sc.add(gp);
    const ondas = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ color: col('#e6f6ff'), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(it.x ?? 0, yS + .01, it.z ?? 0); sc.add(r); return r; });
    const gotas = Array.from({ length: 14 }, (_, k) => { const g = gota('#bfe6ff', .07); g.userData = { a: k / 14 * Math.PI * 2, v: 1.2 + (k % 4) * .4, up: 2.2 + (k % 3) * .7 }; g.visible = false; sc.add(g); return g; });
    const burb = it.flota ? [] : Array.from({ length: 10 }, (_, k) => { const b = glow('#dff4ff', .16 + (k % 3) * .05, 0); b.userData = { o: k * .23, dx: Math.sin(k * 2.1) * .35, dz: Math.cos(k * 1.7) * .25 }; sc.add(b); return b; });
    const et = it.et ? etiqueta(cp, it.et, { cls: it.flota ? '' : 'b' }) : null; return { it, gp, o, ondas, gotas, burb, et }; });
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); esc?.userData.tick?.(t); camara(cam, t, 0, d, [0, 5.8, 13.2], [.3, 5.0, 11.4], [0, 1.8, 0]); cam.updateMatrixWorld();
    sup.scale.setScalar(1 + .004 * Math.sin(t * 3));
    its.forEach(({ it, gp, o, ondas, gotas, burb, et }, i) => { const t0 = d * (it.t ?? (.08 + i * .3)), tc = t0 + .45; const x = it.x ?? 0, z = it.z ?? 0; const yF = it.flota ? yS + (it.sobre ?? .12) : y0 + (it.fondo ?? .42);
      if (t < t0) { gp.visible = false; } else if (t < tc) { gp.visible = true; const k = (t - t0) / .45; gp.position.set(x, lerp(7.5, yS + .2, k * k), z); gp.rotation.set(k * 2, k * 3, 0); }
      else { const s = t - tc; if (it.flota) { gp.position.set(x + Math.sin(s * 1.3) * .05, yF - .55 * Math.exp(-s * 3.2) * Math.cos(s * 9) + Math.sin(s * 2.2) * .03, z); gp.rotation.set(Math.sin(s * 2) * .15, 2 + s * .2, Math.cos(s * 1.7) * .12); }
        else { const k = 1 - Math.exp(-s * 1.6); gp.position.set(x + Math.sin(s * 3) * .06 * (1 - k), lerp(yS - .1, yF, k), z); gp.rotation.set(.3 + k * .5, 3 + s * .3 * (1 - k), .2); } }
      o.userData.tick?.(t); const so = t - tc;
      ondas.forEach((r, k) => { const kk = clamp((so - k * .22) / 1.3); r.visible = so > 0; r.scale.setScalar(.2 + kk * 1.4); r.material.opacity = so > 0 ? .7 * (1 - kk) : 0; });
      gotas.forEach(g => { const u = g.userData; const kk = so / .8; g.visible = so > 0 && kk < 1; if (!g.visible) return; g.position.set(x + Math.cos(u.a) * u.v * so, yS + u.up * so - 4.5 * so * so, z + Math.sin(u.a) * u.v * so * .7); });
      burb.forEach(b => { const u = b.userData; const ph = ((so - u.o) % 1.4 + 1.4) % 1.4 / 1.4; const on = so > u.o && so < 3.5; b.material.opacity = on ? .8 * (1 - ph) : 0; b.position.set(gp.position.x + u.dx * (1 - ph), lerp(gp.position.y, yS, ph), gp.position.z + u.dz); });
      if (et) { const [ax, ay] = proyectar(gp, cam, [0, .5, 0]); const izq = x < 0; et.set(clamp(ax + (izq ? -60 : 60), 220, 860), ay - 170, ax, ay, win(t, tc + .5, tc + .85)); } });
    if (st) st.set(win(t, p.stickerT ?? d * .8, (p.stickerT ?? d * .8) + .3)); if (tit) { const k = win(t, 0, .3); tit.style.opacity = k; tit.style.transform = `translate(-50%,0) scale(${.85 + .15 * back(k)})`; } } };
});
SFX.experimento = (st, d, p) => (p.items || []).flatMap((it, i) => { const t0 = st + d * (it.t ?? (.08 + i * .3)); return [{ t: t0 + .1, tipo: 'whoosh' }, { t: t0 + .45, tipo: 'splash' }, ...(it.flota ? [] : [{ t: t0 + .7, tipo: 'burbujas', d: 1.6 }])]; }).concat(p.sticker ? [{ t: st + (p.stickerT ?? d * .8), tipo: 'golpe' }] : []);

// CARRITO (2026-11-27): carrito de compras 3D (rejilla metálica, ruedas, manija del color de acento) con letrero neón opcional ("BLACK FRIDAY")
// modo 'llenar': los items caen al carrito uno por uno (frasco:true = el frasco cae de último y salta a saludar; sacar:true = los items arrancan adentro y salen volando antes de que caiga el frasco)
// modo 'pagar' (cierre de promo): el carrito llega rodando con el frasco hasta la caja registradora, el lector lo escanea (bip) y sale el tiquete "TU PEDIDO" con las líneas de p.ticket
// p = {modo, items:[OBJETOS], frasco, sacar, aroma, letrero, ticket:[líneas], sticker, stickerY, stickerT, titulo}
def('carrito', (p) => {
  const E = estudio({ rejilla: true, fogNear: 20, fogFar: 44 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; const modo = p.modo || 'llenar';
  const car = carritoCompras({}); sc.add(car); const U = car.userData; const letr = p.letrero ? letreroNeon(p.letrero, PAL.acento) : null; if (letr) { letr.position.set(.3, 4.1, -3.6); sc.add(letr); }
  const slots = [[-.6, .25, -.25, .3], [.55, .3, .2, -.4], [-.1, .2, .3, 1.2], [.5, .35, -.3, .8], [-.6, .45, .3, -.2]];
  const items = (p.items || []).map((k, i) => { const o = (OBJETOS[k] || OBJETOS.manzana)(p); const g = new THREE.Group(); g.add(o); o.scale.setScalar(p.escalaItems ?? .55); car.add(g); const [x, y, z, r] = slots[i % slots.length]; return { g, x, y: U.interior.y + y + Math.floor(i / slots.length) * .4, z, r, i, dir: i % 2 ? 1 : -1 }; });
  const fr = (p.frasco || modo === 'pagar') ? frasco({ aroma: p.aroma }) : null; if (fr) { fr.scale.setScalar(.5); car.add(fr); }
  const chis = []; for (let i = 0; i < 18; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 18 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  let caja = null, laser = null, tick = null, tickH = 0; if (modo === 'pagar') { caja = new THREE.Group(); caja.position.set(1.95, 0, -.5); caja.rotation.y = -.3; sc.add(caja); car.scale.setScalar(.82); caja.add(mesh(rbox(1.6, 1.9, 1.3, .08), M.std('#2a2633', .4, .3), 0, .95, 0)); caja.add(mesh(rbox(1.7, .1, 1.4, .03), M.std('#1a1820', .3, .5), 0, 1.95, 0));
    const pant = cartel([{ t: 'CAJA', size: 90, color: PAL.acento }], { w: 512, h: 256, ancho: 1.1, fondo: '#0d0b14', radio: 30 }); pant.position.set(0, 2.85, .25); pant.rotation.x = -.15; caja.add(pant); caja.add(mesh(new THREE.CylinderGeometry(.06, .08, .8, 10), M.std('#555', .4, .6), 0, 2.4, 0));
    caja.add(mesh(rbox(.5, .3, .4, .05), M.std('#15131b', .4), -.55, 2.15, .3)); laser = mesh(new THREE.BoxGeometry(.03, 1.6, 1.6), new THREE.MeshBasicMaterial({ color: col('#ff2a2a'), transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0); sc.add(laser);
    const lineas = p.ticket || ['TU PEDIDO', '1 × EcoVital', 'Envío a tu ciudad', 'PAGAS AL RECIBIR ✓']; const tt = canvasTex(400, 640, (c, w, h) => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d6cc'; for (let x = 0; x < w; x += 20) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 10, h - 14); c.lineTo(x + 20, h); c.fill(); }
      c.textAlign = 'center'; c.fillStyle = '#1a1a1a'; c.font = '900 52px P'; c.fillText(lineas[0], w / 2, 80); c.setLineDash([10, 8]); c.strokeStyle = '#999'; c.lineWidth = 3; c.beginPath(); c.moveTo(24, 115); c.lineTo(w - 24, 115); c.stroke(); c.setLineDash([]);
      lineas.slice(1).forEach((L, i) => { const ult = i === lineas.length - 2; c.font = (ult ? '900 34px P' : '600 30px P'); if (ult) { c.fillStyle = PAL.acento; rr(c, 20, 150 + i * 105, w - 40, 74, 18); c.fill(); c.fillStyle = '#0b0f0c'; } else c.fillStyle = '#333'; c.fillText(L, w / 2, 198 + i * 105); });
      c.fillStyle = '#222'; for (let i = 0; i < 30; i++) c.fillRect(60 + i * 9.5, h - 90, i % 3 ? 4 : 7, 50); });
    tick = new THREE.Group(); tick.position.set(-.1, 2.3, .7); caja.add(tick); const tp = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.0), new THREE.MeshStandardMaterial({ map: tt, roughness: .8, side: THREE.DoubleSide })); tp.position.y = -1.0; tick.add(tp); tick.rotation.x = -.2; tickH = 1.6; }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1560, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); if (letr) { const fl = (Math.sin(t * 23) > .93 && t % 2 < .3) ? .4 : 1; letr.material.opacity = fl; letr.position.y = 4.1 + Math.sin(t * 1.5) * .05; }
    if (modo === 'llenar') { camara(cam, t, 0, d, [0, 5.6, 12.6], [.3, 4.8, 10.8], [.3, 2.4, 0]); car.position.x = .45; car.rotation.y = -.3 + Math.sin(t * .6) * .08;
      const tF = d * (p.tFrasco ?? .5);
      items.forEach(it => { let x = it.x, y = it.y, z = it.z, rx = 0, ry = it.r;
        if (p.sacar) { const k = win(t, .15 + it.i * .18, .75 + it.i * .18); x += it.dir * k * 4.5; y += Math.sin(k * Math.PI) * 2.5 + k * 1.5; rx = k * 6; it.g.visible = k < 1; }
        else { const t0 = d * .05 + it.i * (tF - d * .05) / Math.max(1, items.length) * .85; const k = win(t, t0, t0 + .4); it.g.visible = k > 0; const kb = clamp((t - t0 - .4) / .35); y = lerp(y + 5, y, k * k) + Math.sin(kb * Math.PI) * .15 * (kb < 1 ? 1 : 0); rx = (1 - k) * 3; if (k > .97 && kb < .2) cam.position.y += .03; }
        it.g.position.set(x, y, z); it.g.rotation.set(rx, ry, 0); });
      if (fr) { const k = win(t, tF, tF + .45); fr.visible = k > 0; const kb = clamp((t - tF - .45) / .5); fr.position.set(0, lerp(U.interior.y + 5, U.interior.y + .05, k * k) + (kb > 0 ? Math.sin(kb * Math.PI) * .5 : 0), 0); fr.rotation.set(0, .35, (1 - k) * .6); animFrasco(fr, t, { expr: k < 1 ? 'sorpresa' : 'feliz', saluda: kb >= 1, salto: 0, hablar: kb >= 1 ? .3 : 0 }); if (k >= 1 && kb < .15) cam.position.y += Math.sin(t * 90) * .05;
        const tc = t - tF - .5; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.3; s.position.set(Math.cos(u.a) * r, U.interior.y + 1.4 + Math.sin(u.a * 3) * .3 + tc * .7, Math.sin(u.a) * r * .5); s.material.opacity = .9 * clamp(1 - tc / 1.2); }); } }
    else { const kr = ease(win(t, 0, d * .3)); const cx = lerp(-6.5, -.85, kr); car.position.set(cx, 0, .2); car.rotation.y = 0; U.ruedas.forEach(r => r.rotation.y = -cx * 3); car.position.y = kr < 1 ? Math.abs(Math.sin(t * 14)) * .02 : 0;
      fr.position.set(.1, U.interior.y + .05, 0); fr.rotation.y = .25; const tE = d * .34, tT = d * .4, tFin = d * .66; const ke = win(t, tE, tE + .5);
      laser.position.set(-.85 + lerp(-.7, .7, ke), U.interior.y * .82 + .8, .2); laser.material.opacity = ke > 0 && ke < 1 ? .55 : 0;
      const kt = eout(win(t, tT, tFin)); tick.scale.y = Math.max(.001, kt); tick.position.y = 2.3; const sale = win(t, tFin, tFin + .4); tick.rotation.x = -.2 + sale * .2;
      const k2 = ease(win(t, tT - .2, tFin + .3)); cam.position.set(lerp(-1.6, .3, kr) + k2 * .25, lerp(3.8, 3.4, kr) - k2 * .25, lerp(12.0, 11.8, kr) - k2 * 1.0); cam.lookAt(lerp(-2.2, .45, kr) + k2 * .3, lerp(2.0, 2.1, kr) - k2 * .1, 0);
      const fin = t > tFin; animFrasco(fr, t, { expr: ke > 0 && ke < 1 ? 'sorpresa' : 'feliz', saluda: fin, brazosArriba: false, salto: fin ? .25 : 0, hablar: fin ? .3 : 0 });
      const tc = t - tFin - .2; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(car.position.x + Math.cos(u.a) * r, U.interior.y * .82 + 1.2 + Math.sin(u.a * 3) * .3 + tc * .7, Math.sin(u.a) * r * .5); s.material.opacity = .9 * clamp(1 - tc / 1.2); }); }
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.carrito = (st, d, p) => (p.modo === 'pagar' ? [{ t: st + .1, tipo: 'teclas', d: d * .28 }, { t: st + d * .34, tipo: 'beep' }, { t: st + d * .4, tipo: 'teclas', d: d * .26 }, { t: st + d * .66 + .2, tipo: 'pop' }]
  : [...(p.sacar ? (p.items || []).map((k, i) => ({ t: st + .2 + i * .18, tipo: 'whoosh' })) : (p.items || []).map((k, i) => ({ t: st + d * .05 + i * (d * (p.tFrasco ?? .5) - d * .05) / Math.max(1, p.items.length) * .85 + .4, tipo: 'pop' }))), ...(p.frasco ? [{ t: st + d * (p.tFrasco ?? .5) + .45, tipo: 'golpe' }, { t: st + d * (p.tFrasco ?? .5) + .95, tipo: 'pop' }] : [])]).concat(p.sticker ? [{ t: st + (p.stickerT ?? d * .76), tipo: 'golpe' }] : []);
// ===== (2026-11-29) MEJORA DEL DÍA: dormidera (Mimosa pudica) que se cierra en vivo cuando la tocas o cae la matera,
// pulvino (el "cojín" de agua que mueve la hoja), piña realista de frutitos hexagonales (fruta múltiple), flor de la piña
// (flores moradas que brotan de abajo hacia arriba), rodaja de piña con los frutitos que se encienden, gelatina (cuaja / no cuaja)
// y plantilla ADVIENTO (cierre de promo de diciembre: calendario de adviento 3D, la puerta 1 se abre con luz y sale el frasco).
const _inv29 = new THREE.Matrix4(), _m29 = new THREE.Matrix4();
function cierreEventos(t, evs, resp, del, R) { let c = 0; evs.forEach((te, e) => { if (!(resp[e] ?? 1)) return; const k = eout(win(t, te + del, te + del + .3)); const ko = R < 90 ? ease(win(t, te + R + del * .5, te + R + 1.4 + del * .5)) : 0; c = Math.max(c, k * (1 - ko)); }); return c; }
export function dormidera(o = {}) { const g = new THREE.Group(); const raiz = new THREE.Group(); g.add(raiz);
  const terr = M.std(o.colorMatera || '#c0643a', .8); raiz.add(mesh(new THREE.CylinderGeometry(.72, .52, .78, 28), terr, 0, .39, 0)); const bor = mesh(new THREE.TorusGeometry(.72, .06, 10, 28), terr, 0, .78, 0); bor.rotation.x = Math.PI / 2; raiz.add(bor);
  const tierra = mesh(new THREE.CircleGeometry(.68, 28), M.std('#3b2a1e', .95), 0, .76, 0); tierra.rotation.x = -Math.PI / 2; raiz.add(tierra);
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .74, 0), new THREE.Vector3(.06, 1.5, .04), new THREE.Vector3(-.05, 2.2, 0), new THREE.Vector3(.02, 2.7, -.02)]);
  const tallM = M.std('#7d5a3c', .65); raiz.add(mesh(new THREE.TubeGeometry(curva, 24, .045, 8), tallM));
  const espM = M.std('#e8d9c0', .5); for (let i = 0; i < 14; i++) { const p0 = curva.getPoint(.08 + i * .065); const e = mesh(new THREE.ConeGeometry(.012, .07, 4), espM, p0.x + Math.cos(i * 2.3) * .045, p0.y, p0.z + Math.sin(i * 2.3) * .045); e.rotation.set(Math.sin(i * 2.3) * 1.4, 0, -Math.cos(i * 2.3) * 1.4); raiz.add(e); }
  const N = o.hojas || 12; const yaws = [-1.2, 3.6, -.25, 2.5, -2.0, .55, 4.3, -.75, 2.9, -1.6, 3.2]; const hojas = []; const anclas = [];
  const petM = M.std('#7a9a45', .6), raqM = M.std('#86a84e', .6);
  for (let i = 0; i < N; i++) { const kk = .14 + i * (.8 / N); const p0 = curva.getPoint(kk); const nodo = new THREE.Group(); nodo.position.copy(p0); nodo.rotation.y = yaws[i % yaws.length]; raiz.add(nodo);
    const pet = new THREE.Group(); nodo.add(pet); const Lp = .5 - (i % 3) * .06; const pm = mesh(new THREE.CylinderGeometry(.014, .02, Lp, 6), petM, Lp / 2, 0, 0); pm.rotation.z = Math.PI / 2; pet.add(pm);
    const pulv = mesh(new THREE.SphereGeometry(.035, 8, 6), M.std('#9cbf5a', .55)); pet.add(pulv);
    const pinnas = []; const nP = 4; for (let j = 0; j < nP; j++) { const a = (j - (nP - 1) / 2) * .36; const pn = new THREE.Group(); pn.position.x = Lp; pn.rotation.y = a; pet.add(pn); const Lr = .62 + (j === 1 || j === 2 ? .12 : 0);
      const rq = mesh(new THREE.CylinderGeometry(.007, .011, Lr, 5), raqM, Lr / 2, 0, 0); rq.rotation.z = Math.PI / 2; pn.add(rq); const nL = 12;
      for (let q = 0; q < nL; q++) { const x = .07 + q * (Lr - .09) / nL; const esc = 1 - Math.pow(q / nL, 3) * .45; [1, -1].forEach(s => { const an = new THREE.Object3D(); an.position.x = x; an.rotation.order = 'YXZ'; an.userData = { s, esc, i, j, q }; pn.add(an); anclas.push(an); }); }
      pinnas.push({ pn, a }); }
    hojas.push({ pet, pinnas, i }); }
  const geoF = new THREE.CircleGeometry(1, 10); geoF.rotateX(-Math.PI / 2); geoF.scale(.03, 1, .078); geoF.translate(0, 0, .075);
  const inst = new THREE.InstancedMesh(geoF, new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 }), anclas.length); inst.castShadow = true; g.add(inst);
  anclas.forEach((an, n) => inst.setColorAt(n, col(['#5d9b45', '#67a64b', '#57923f'][(an.userData.q + an.userData.j) % 3])));
  const flores = []; if (o.flores !== false) { const fm = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 6, 4), new THREE.MeshStandardMaterial({ color: col('#ff8fd8'), roughness: .5, emissive: col('#c2479b'), emissiveIntensity: .35 }), 3 * 46); let n = 0; const m4 = new THREE.Matrix4();
    [[.42, 2.45, .25], [-.38, 2.15, .3], [.18, 2.85, .12]].forEach(([x, y, z]) => { raiz.add(barraEntre(curva.getPoint(clamp((y - .74) / 2.0)), new THREE.Vector3(x, y, z), .01, petM)); for (let k = 0; k < 46; k++) { const u = k * 2.39996, v = Math.acos(1 - 2 * (k + .5) / 46); const r = .17 + (k % 3) * .015; m4.makeTranslation(x + Math.sin(v) * Math.cos(u) * r, y + Math.cos(v) * r, z + Math.sin(v) * Math.sin(u) * r); fm.setMatrixAt(n++, m4); } const c = glow('#ff8fd8', .7, .35); c.position.set(x, y, z); raiz.add(c); flores.push(c); });
    raiz.add(fm); }
  const evs = o.caidas || o.toques || (o.cierra != null ? [o.cierra] : []); const resp = o.responde || []; const R = o.reabre ?? 99; const fijo = o.cerrada ? 1 : 0;
  let dedo = null, onda = null, punta = new THREE.Vector3(); if (o.dedo && evs.length) { dedo = new THREE.Group(); const piel = M.piel(o.piel || '#c68a64'); const f1 = mesh(new THREE.CapsuleGeometry(.085, 1.3, 6, 12), piel); f1.rotation.x = Math.PI / 2; f1.position.z = .72; dedo.add(f1); const una = mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#f6d9cc', .25), 0, .06, .12); una.scale.set(.95, .3, 1.15); dedo.add(una); [.38, .62].forEach(z => { const r_ = mesh(new THREE.TorusGeometry(.086, .006, 4, 16, Math.PI), M.std('#b07a58', .7), 0, 0, z); r_.rotation.y = Math.PI / 2; dedo.add(r_); }); g.add(dedo);
    onda = glow('#ffffff', .6, 0); g.add(onda); }
  const tick = t => { raiz.position.y = 0; if (o.caidas) evs.forEach(te => { if (t > te - .7 && t < te - .45) raiz.position.y = .7 * eout(win(t, te - .7, te - .45)); else if (t >= te - .45 && t < te) { const k = win(t, te - .45, te); raiz.position.y = .7 * (1 - k * k); } else if (t >= te && t < te + .35) raiz.position.y = Math.sin(win(t, te, te + .35) * Math.PI) * .08; });
    hojas.forEach(h => { const del = h.i * (o.cerrada ? 0 : .07); const c = fijo || cierreEventos(t, evs, resp, del, R); const c2 = fijo || cierreEventos(t, evs, resp, del + .1, R); const c3 = fijo || cierreEventos(t, evs, resp, del + .22, R);
      h.pet.rotation.z = lerp(.42, -.8, c3) + Math.sin(t * 1.6 + h.i) * .025 * (1 - c3); h.pinnas.forEach(pp => { pp.pn.rotation.y = pp.a * (1 - .88 * c2); pp.pn.rotation.z = -.12 * c2; }); h.c = c; });
    anclas.forEach(an => { const { s, i } = an.userData; const c = hojas[i].c; const phi = .12 + c * .55; an.rotation.y = s > 0 ? phi : Math.PI - phi; an.rotation.x = -c * 1.42 - .06; an.scale.setScalar(an.userData.esc); });
    g.updateMatrixWorld(true); _inv29.copy(g.matrixWorld).invert(); anclas.forEach((an, n) => { _m29.multiplyMatrices(_inv29, an.matrixWorld); inst.setMatrixAt(n, _m29); }); inst.instanceMatrix.needsUpdate = true;
    flores.forEach((f, k) => f.material.opacity = .3 + .08 * Math.sin(t * 3 + k));
    if (dedo) { const te = evs[0]; const h0 = hojas[0]; if (t < .05 || !dedo.userData.ok) { h0.pet.updateMatrixWorld(true); const v = new THREE.Vector3(.5 + .3, .02, 0); h0.pinnas[1].pn.localToWorld(v); punta.copy(g.worldToLocal(v)); dedo.userData.ok = true; }
      const kIn = ease(win(t, te - .7, te)), kOut = ease(win(t, te + .15, te + .8)); const k = kIn * (1 - kOut); const lejos = new THREE.Vector3(1.4, 1.1, 1.6); dedo.position.copy(punta).addScaledVector(lejos, 1 - k).add(new THREE.Vector3(0, .07, 0)); dedo.lookAt(g.localToWorld(punta.clone().addScaledVector(lejos, -1)).clone()); dedo.visible = k > .01;
      const ko = win(t, te, te + .6); onda.position.copy(punta); onda.material.opacity = ko > 0 && ko < 1 ? .8 * (1 - ko) : 0; onda.scale.setScalar(.3 + ko * 1.6); } };
  g.userData.tick = tick; tick(0); if (o.escalaDormidera) g.scale.setScalar(o.escalaDormidera); g.position.y = -1.45 + (o.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = tick; return w; }
// pulvino de cerca: el cojín lleno de agua en la base de la hoja; al tocar, el agua sale y la hoja se cae
export function pulvino(o = {}) { const g = new THREE.Group(); const tallo = mesh(new THREE.CylinderGeometry(.1, .11, 3.8, 12), M.std('#7d5a3c', .65), 1.3, -.4, 0); g.add(tallo);
  const cojM = new THREE.MeshPhysicalMaterial({ color: col('#8fd14a'), roughness: .2, transparent: true, opacity: .8, clearcoat: 1, envMap: ENV, envMapIntensity: 1.2, emissive: col('#4f8a1e'), emissiveIntensity: .25, depthWrite: false }); const coj = mesh(new THREE.SphereGeometry(.5, 28, 20), cojM, .95, .35, .05); coj.scale.set(1.1, .85, .85); g.add(coj);
  const brazo = new THREE.Group(); brazo.position.set(.85, .35, 0); g.add(brazo); const pe = mesh(new THREE.CylinderGeometry(.05, .07, 1.7, 10), M.std('#7a9a45', .6), -.85, 0, 0); pe.rotation.z = Math.PI / 2; brazo.add(pe);
  const hm = M.std('#5d9b45', .55); for (let q = 0; q < 7; q++) [1, -1].forEach(s => { const f = mesh(new THREE.SphereGeometry(.5, 14, 8), hm, -1.75 - q * .26, s * .32, .02); f.scale.set(.22, .6, .05); f.rotation.z = -s * .35; brazo.add(f); });
  const rq = mesh(new THREE.CylinderGeometry(.03, .04, 1.9, 8), M.std('#86a84e', .6), -2.55, 0, 0); rq.rotation.z = Math.PI / 2; brazo.add(rq);
  const gotas = []; for (let i = 0; i < 12; i++) { const d0 = new THREE.Vector3(Math.cos(i * 2.4) * .26, Math.sin(i * 1.7) * .18, Math.sin(i * 2.4) * .2); const gt = mesh(new THREE.SphereGeometry(.065, 10, 8), new THREE.MeshPhysicalMaterial({ color: col('#5cc8ff'), roughness: .05, clearcoat: 1, transparent: true, opacity: .95, emissive: col('#2a8fd0'), emissiveIntensity: .5 })); gt.userData.d0 = d0; g.add(gt); gotas.push(gt); }
  const tc = o.cierra ?? 1.0; const tick = t => { const k = eout(win(t, tc, tc + .6)); coj.scale.set(1.1 - .25 * k, .85 - .4 * k, .85 - .25 * k); brazo.rotation.z = lerp(-.22, .8, eout(win(t, tc + .15, tc + .75))) + Math.sin(t * 2) * .02 * (1 - k);
    gotas.forEach((gt, i) => { const d0 = gt.userData.d0; const ki = clamp((t - tc - i * .03) / .7); const sale = eout(ki); gt.position.set(.95 + d0.x + sale * (.3 + (i % 3) * .1), .35 + d0.y + Math.sin(t * 3 + i) * .02 - sale * (1.2 + (i % 4) * .3), .05 + d0.z + sale * .3); gt.material.opacity = .95 * (1 - clamp((ki - .6) / .4)); }); };
  g.userData.tick = tick; tick(0); g.position.set(-.35, .55, 0); g.rotation.y = .2; const w = new THREE.Group(); w.add(g); w.userData.tick = tick; return w; }
// --- PIÑA: fruta múltiple. Cada "ojito" (frutito hexagonal) viene de una flor; corona de hojas en roseta
const PERFIL_PINA = y => .8 * Math.sqrt(Math.max(0, 1 - Math.pow(y / 1.16, 2))) * (1 - .07 * y) + .02;
export function pina2(o = {}) { const g = new THREE.Group(); const verde = !!o.verde;
  const pts = []; for (let i = 0; i <= 30; i++) { const y = -1.15 + i * 2.3 / 30; pts.push(new THREE.Vector2(PERFIL_PINA(y), y)); } g.add(mesh(new THREE.LatheGeometry(pts, 40), M.std(verde ? '#4a6a2c' : '#7a4f16', .7)));
  const NF = o.frutos || 118; const hexG = new THREE.CylinderGeometry(.13, .15, .09, 6); hexG.rotateX(Math.PI / 2); const hexI = new THREE.InstancedMesh(hexG, new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), roughness: .5, clearcoat: .35, envMap: ENV, envMapIntensity: .7 }), NF);
  const puG = new THREE.ConeGeometry(.028, .1, 5); puG.rotateX(Math.PI / 2); puG.translate(0, 0, .09); const puI = new THREE.InstancedMesh(puG, M.std(verde ? '#7a2e3a' : '#4d3010', .6), NF);
  const florG = new THREE.ConeGeometry(.06, .2, 6, 1, true); florG.rotateX(-Math.PI / 2); florG.translate(0, 0, .16); const flI = o.flores ? new THREE.InstancedMesh(florG, new THREE.MeshStandardMaterial({ color: col('#9a6be0'), roughness: .45, emissive: col('#6b3fc0'), emissiveIntensity: .45, side: THREE.DoubleSide }), NF) : null;
  const datos = []; const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < NF; i++) { const k = (i + .5) / NF; const y = -1.0 + k * 2.0; const a = i * 2.39996; const r = PERFIL_PINA(y); const dr = (PERFIL_PINA(y + .01) - PERFIL_PINA(y - .01)) / .02; nrm.set(Math.cos(a), -dr, Math.sin(a)).normalize(); v.set(Math.cos(a) * r, y, Math.sin(a) * r); q.setFromUnitVectors(Z, nrm);
    const s = .85 + .3 * Math.sin(Math.PI * k); m4.compose(v, q, new THREE.Vector3(s, s, s)); hexI.setMatrixAt(i, m4); puI.setMatrixAt(i, m4); datos.push({ m: m4.clone(), k, s, v: v.clone() });
    const base = verde ? col('#5f8a3a').lerp(col('#b0435a'), .35 + .3 * Math.sin(i)) : col('#e9b43c').lerp(col('#c98a22'), .3 + .3 * Math.sin(i * 1.7)).lerp(col('#8fae3a'), clamp((k - .78) / .3) * .6); hexI.setColorAt(i, base); }
  g.add(hexI); g.add(puI); if (flI) { g.add(flI); } hexI.castShadow = true;
  const coronaM = new THREE.MeshStandardMaterial({ color: col('#3f7d4a'), roughness: .5, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .6 }); const corona = new THREE.Group(); corona.position.y = 1.08; g.add(corona);
  for (let i = 0; i < 30; i++) { const capa_ = i < 8 ? 0 : i < 18 ? 1 : 2; const L = [1.35, 1.1, .8][capa_] * (o.corona ?? 1) * (.9 + (i % 3) * .07); const geo = new THREE.PlaneGeometry(.17, L, 1, 8); const pos = geo.attributes.position; for (let j = 0; j < pos.count; j++) { const yy = pos.getY(j) + L / 2; const kk = yy / L; pos.setX(j, pos.getX(j) * (1 - kk * .92)); pos.setY(j, yy); pos.setZ(j, kk * kk * L * .32 * (capa_ + 1) * .5); } geo.computeVertexNormals();
    const h = mesh(geo, coronaM); const piv = new THREE.Group(); piv.rotation.order = 'YXZ'; piv.rotation.y = i * 2.39996; piv.rotation.x = [.12, .42, .85][capa_]; piv.add(h); corona.add(piv); }
  const t0 = o.florece ?? .4, dur = o.durFlores ?? 2.2;
  const tick = t => { corona.rotation.y = Math.sin(t * .8) * .05; if (flI) { datos.forEach((dd, i) => { const kf = back(win(t, t0 + dd.k * dur, t0 + dd.k * dur + .35)); const s = Math.max(.001, kf) * dd.s; m4.copy(dd.m); const sc = new THREE.Vector3(); const pp = new THREE.Vector3(); const qq = new THREE.Quaternion(); m4.decompose(pp, qq, sc); m4.compose(pp, qq, sc.setScalar(s)); flI.setMatrixAt(i, m4); }); flI.instanceMatrix.needsUpdate = true; } };
  g.userData.tick = tick; if (flI) tick(0); const esc = o.escalaPina ?? (verde ? .8 : 1); g.scale.setScalar(esc); g.position.y = -.35 + (o.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = tick; return w; }
// rodaja de piña de frente: cáscara con ojitos, pulpa con fibras radiales y corazón; los pedacitos se encienden uno por uno
export function pinaCorte(o = {}) { const g = new THREE.Group(); const tex = canvasTex(1024, 1024, (c, w) => { const R0 = w / 2; c.translate(R0, R0); c.fillStyle = '#8a5a17'; c.beginPath(); c.arc(0, 0, R0, 0, 7); c.fill(); c.fillStyle = '#c9952e'; c.beginPath(); c.arc(0, 0, R0 * .93, 0, 7); c.fill();
    const gr = c.createRadialGradient(0, 0, R0 * .1, 0, 0, R0 * .9); gr.addColorStop(0, '#fff3c2'); gr.addColorStop(.28, '#ffe07a'); gr.addColorStop(1, '#f2b83a'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, R0 * .88, 0, 7); c.fill();
    c.strokeStyle = 'rgba(214,150,30,.45)'; c.lineWidth = 3; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * R0 * .25, Math.sin(a) * R0 * .25); c.lineTo(Math.cos(a) * R0 * .86, Math.sin(a) * R0 * .86); c.stroke(); }
    c.strokeStyle = 'rgba(200,130,20,.55)'; c.lineWidth = 6; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * R0 * .26, Math.sin(a) * R0 * .26); c.quadraticCurveTo(Math.cos(a + .12) * R0 * .6, Math.sin(a + .12) * R0 * .6, Math.cos(a + .1) * R0 * .87, Math.sin(a + .1) * R0 * .87); c.stroke(); }
    c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(0, 0, R0 * .22, 0, 7); c.fill(); c.fillStyle = '#6a3f0e'; for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; c.beginPath(); c.ellipse(Math.cos(a) * R0 * .87, Math.sin(a) * R0 * .87, 16, 9, a, 0, 7); c.fill(); } });
  const lado = new THREE.MeshStandardMaterial({ color: col('#b07a24'), roughness: .8 }); const cara = new THREE.MeshPhysicalMaterial({ map: tex, roughness: .35, clearcoat: .6, clearcoatRoughness: .3, envMap: ENV, envMapIntensity: .6 });
  const rod = mesh(new THREE.CylinderGeometry(1.15, 1.15, .3, 56), [lado, cara, cara]); rod.rotation.x = Math.PI / 2; g.add(rod);
  const luces = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + .2; const s = glow('#fff1a8', .34, 0); s.position.set(Math.cos(a) * .62, Math.sin(a) * .62, .2); g.add(s); luces.push(s); } const cor = glow('#ffffff', .6, 0); cor.position.z = .2; g.add(cor);
  const t0 = o.marca ?? .6; const tick = t => { luces.forEach((s, i) => { const k = win(t, t0 + i * .12, t0 + i * .12 + .2); s.material.opacity = k > 0 ? .5 * (.6 + .4 * Math.sin(t * 6 + i)) : 0; s.scale.setScalar(.34 * back(k)); }); cor.material.opacity = .35 * win(t, t0 + 14 * .12, t0 + 14 * .12 + .3); };
  g.userData.tick = tick; tick(0); g.rotation.y = -.3; const w = new THREE.Group(); w.add(g); w.userData.tick = tick; return w; }
// gelatina en copa de vidrio: con piña cocinada CUAJA (tiembla firme); con piña fresca NO cuaja (líquida, con ondas)
export function gelatina(o = {}) { const g = new THREE.Group(); const cuaja = o.cuaja !== false; const vid = new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), roughness: .03, transparent: true, opacity: .22, clearcoat: 1, envMap: ENV, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  g.add(mesh(new THREE.CylinderGeometry(.95, .72, 1.35, 36, 1, true), vid, 0, .68, 0)); g.add(mesh(new THREE.CylinderGeometry(.74, .74, .06, 36), vid, 0, .02, 0)); const aro = mesh(new THREE.TorusGeometry(.95, .025, 8, 40), vid, 0, 1.35, 0); aro.rotation.x = Math.PI / 2; g.add(aro);
  const gm = new THREE.MeshPhysicalMaterial({ color: col(o.color || '#e3243b'), roughness: .12, transparent: true, opacity: cuaja ? .88 : .62, clearcoat: 1, clearcoatRoughness: .05, envMap: ENV, envMapIntensity: 1.3, emissive: col('#7a0d1c'), emissiveIntensity: .25 });
  const alto = cuaja ? 1.0 : .8; const gel = mesh(new THREE.CylinderGeometry(.72 + alto * .17, .7, alto, 36, 1), gm, 0, .05 + alto / 2, 0); g.add(gel);
  const sup = new THREE.Mesh(new THREE.RingGeometry(.01, .72 + alto * .17 - .02, 36, 10), gm); sup.rotation.x = -Math.PI / 2; sup.position.y = .05 + alto + .005; if (!cuaja) g.add(sup);
  const trozos = []; for (let i = 0; i < 6; i++) { const tz = mesh(rbox(.2, .2, .2, .04), M.std('#f6cf4a', .4), Math.cos(i * 2.1) * .4, cuaja ? .3 + (i % 3) * .25 : .05 + alto + .02, Math.sin(i * 2.1) * .35); tz.rotation.set(i, i * 1.3, i * .7); g.add(tz); trozos.push(tz); }
  const base = sup.geometry.attributes.position.array.slice();
  const tick = t => { if (cuaja) { const ph = t % 1.8; const w_ = Math.sin(ph * 16) * Math.exp(-ph * 3) * .06; gel.scale.set(1 + w_, 1 - w_ * 1.4, 1 + w_); trozos.forEach(tz => tz.position.x += 0); }
    else { const pos = sup.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; const r = Math.hypot(x, y); pos.setZ(i, Math.sin(r * 9 - t * 5) * .025 * clamp((.84 - r) / .1)); } pos.needsUpdate = true; sup.geometry.computeVertexNormals(); trozos.forEach((tz, i) => { tz.position.y = .05 + alto + .03 + Math.sin(t * 3 + i) * .03; tz.rotation.z = Math.sin(t * 2 + i) * .2; }); } };
  g.userData.tick = tick; tick(0); g.position.y = -.75 + (o.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = tick; return w; }
Object.assign(OBJETOS, { dormidera: p => dormidera(p), dormideraCerrada: p => dormidera({ ...p, cerrada: true }), pulvino: p => pulvino(p), pina2: p => pina2(p), florPina: p => pina2({ ...p, verde: true, flores: true }), pinaCorte: p => pinaCorte(p),
  gelatina: p => gelatina(p), gelatinaLista: p => gelatina({ ...p, cuaja: true }), gelatinaLiquida: p => gelatina({ ...p, cuaja: false }) });
// --- ADVIENTO (cierre de promo de diciembre): calendario de adviento 3D con puertitas numeradas, guirnalda y luces;
// la puerta 1 tiembla, se abre sobre su bisagra con luz cálida y sale el frasco saludando entre chispas.
// p = {aroma, mes ('DICIEMBRE'), sticker, stickerY, stickerT, titulo, colorTablero, colorPared, abre (fracción de la escena)}
const _numTex = {}; function texPuerta(n, fondo, colorN) { const k = n + fondo; if (_numTex[k]) return _numTex[k]; return _numTex[k] = canvasTex(256, 256, (c, w, h) => { c.fillStyle = fondo; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 8; c.setLineDash([14, 10]); c.strokeRect(14, 14, w - 28, h - 28); c.setLineDash([]); c.fillStyle = colorN; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${String(n).length > 2 ? 90 : 140}px P`; c.fillText(n, w / 2, h / 2 + 8); }); }
def('adviento', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 46, bg: '#140c12', halo: '#ffb36b' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  sc.add(mesh(new THREE.PlaneGeometry(26, 14), M.std(p.colorPared || '#2d1d2a', .95), 0, 7, -3.2));
  const guir = []; for (let i = 0; i < 30; i++) { const k = i / 29; const s = glow(['#ffd36e', '#ff5a5a', '#7fd1ff', '#9be15d'][i % 4], .5, .8); s.position.set(-6.5 + k * 13, 7.4 - Math.sin(k * Math.PI) * 1.1, -3.0); sc.add(s); guir.push(s); }
  const tab = new THREE.Group(); tab.position.set(0, 0, -1.2); sc.add(tab); const W_ = 4.6, H_ = 6.2, y0 = .35;
  tab.add(mesh(rbox(W_ + .3, H_ + .3, .5, .12), M.std('#6e4425', .7), 0, y0 + H_ / 2, -.05)); tab.add(mesh(rbox(W_, H_, .55, .08), M.std(p.colorTablero || '#1f5e3a', .75), 0, y0 + H_ / 2, 0));
  const techo = new THREE.Shape(); techo.moveTo(-W_ / 2 - .4, 0); techo.lineTo(0, 1.3); techo.lineTo(W_ / 2 + .4, 0); techo.closePath(); const te_ = mesh(new THREE.ExtrudeGeometry(techo, { depth: .55, bevelEnabled: true, bevelSize: .05, bevelThickness: .05 }), M.std('#b3262e', .55), 0, y0 + H_ + .1, -.3); tab.add(te_);
  for (let i = 0; i < 9; i++) { const k = i / 8; const x = lerp(-W_ / 2 - .2, W_ / 2 + .2, k); const yy = y0 + H_ + .15 + (1 - Math.abs(k - .5) * 2) * 1.2; const s = mesh(new THREE.SphereGeometry(.09, 10, 8), M.std('#f4f4f4', .4), x, yy, .3); tab.add(s); }
  const letrero = cartel([{ t: p.mes || 'DICIEMBRE', size: 130, color: '#f7c948', peso: 900 }], { w: 1024, h: 220, ancho: 3.0, fondo: '#163a26', radio: 90 }); letrero.position.set(0, y0 + H_ + .5, .32); tab.add(letrero);
  const cols = 4, filas = 6, cw = 1.0, chh = .84, gx0 = -1.5, gy0 = y0 + H_ - 1.35; const nums = [7, 18, 3, 12, 22, 9, 15, 5, 20, 11, 2, 24, 8, 16, 13, 19, 4, 10, 23, 6, 14, 21, 17, 0]; let ni = 0; const fondos = ['#c0392b', '#f2ead8', '#2e7d4f', '#e8b84a'];
  let p1 = null; const big = { c: 1, r: 3 };
  for (let r = 0; r < filas; r++) for (let c = 0; c < cols; c++) { const enBig = (c === big.c || c === big.c + 1) && (r === big.r || r === big.r + 1); if (enBig) continue; const n = nums[ni++ % nums.length]; const f = fondos[(r + c) % 4]; const tx = n ? texPuerta(n, f, f === '#f2ead8' || f === '#e8b84a' ? '#7a1f2b' : '#ffffff') : texPuerta('★', '#7a1f2b', '#f7c948');
    const pu = mesh(rbox(cw * .86, chh * .86, .08, .03), [M.std(f, .6), M.std(f, .6), M.std(f, .6), M.std(f, .6), new THREE.MeshStandardMaterial({ map: tx, roughness: .55 }), M.std(f, .6)], gx0 + c * cw, gy0 - r * chh, .32); tab.add(pu); }
  const bx = gx0 + (big.c + .5) * cw, by = gy0 - (big.r + .5) * chh, bw = cw * 1.86, bh = chh * 1.86;
  const hueco = mesh(rbox(bw * .96, bh * .96, .5, .04), M.std('#3a1a0e', .9, 0, '#ff9a3c'), bx, by, .05); hueco.material.emissiveIntensity = 0; tab.add(hueco);
  const luz = new THREE.PointLight(col('#ffbf6b'), 0, 6, 1.5); luz.position.set(bx, by, .9); tab.add(luz); const halo = glow('#ffc477', 3.6, 0); halo.position.set(bx, by, .45); tab.add(halo);
  const rayos = []; for (let i = 0; i < 7; i++) { const ra = new THREE.Mesh(new THREE.PlaneGeometry(.18, 3.2), new THREE.MeshBasicMaterial({ color: col('#ffe2a8'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ra.position.set(bx, by, .5); ra.rotation.z = (i - 3) * .42; ra.geometry.translate(0, 1.6, 0); tab.add(ra); rayos.push(ra); }
  const bis = new THREE.Group(); bis.position.set(bx - bw * .47, by, .36); tab.add(bis); const t1 = texPuerta('1', '#c0392b', '#ffffff');
  p1 = mesh(rbox(bw * .94, bh * .94, .1, .04), [M.std('#c0392b', .5), M.std('#c0392b', .5), M.std('#c0392b', .5), M.std('#c0392b', .5), new THREE.MeshStandardMaterial({ map: t1, roughness: .5 }), M.std('#a8301f', .5)], bw * .47, 0, 0); bis.add(p1);
  const cintaV = mesh(new THREE.BoxGeometry(.12, bh * .94, .02), M.oro(), bw * .47 + .55, 0, .06); bis.add(cintaV); const mo = mesh(new THREE.TorusGeometry(.13, .045, 8, 16), M.oro(), bw * .47 + .55, bh * .3, .08); bis.add(mo);
  const pom = mesh(new THREE.SphereGeometry(.07, 10, 8), M.oro(), bw * .85, 0, .1); bis.add(pom);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.34); fr.visible = false; sc.add(fr);
  const chis = []; for (let i = 0; i < 26; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .28, 0); s.userData = { a: i / 26 * Math.PI * 2, v: .8 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1560, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const wB = new THREE.Vector3(bx, by, -1.2 + .2);
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tA = d * (p.abre ?? .3); const kZ = ease(win(t, 0, tA + .3));
    cam.position.set(lerp(-.9, .2, kZ) + Math.sin(t * .7) * .12, lerp(4.6, by + 1.3, kZ), lerp(14.0, 10.4, kZ)); cam.lookAt(lerp(0, bx * .6, kZ), lerp(4.3, by + 1.55, kZ), -1.2);
    guir.forEach((s, i) => s.material.opacity = .35 + .5 * Math.max(0, Math.sin(t * 4 + i * .7)));
    const kT = win(t, tA - .6, tA); bis.rotation.z = kT > 0 && kT < 1 ? Math.sin(t * 40) * .015 : 0; const kA = win(t, tA, tA + .55); bis.rotation.y = -1.95 * back(kA);
    const kL = eout(win(t, tA, tA + .5)); luz.intensity = 14 * kL; halo.material.opacity = .75 * kL * (.85 + .15 * Math.sin(t * 6)); hueco.material.emissiveIntensity = .9 * kL; rayos.forEach((ra, i) => { ra.material.opacity = .22 * kL * (.6 + .4 * Math.sin(t * 3 + i * 1.3)); ra.rotation.z = (i - 3) * .42 + Math.sin(t * .8) * .05; });
    if (kA > .2 && kA < .45) cam.position.y += Math.sin(t * 80) * .03;
    const kF = win(t, tA + .35, tA + 1.0); fr.visible = kF > 0; fr.position.set(wB.x + .1 * kF, wB.y - .55 + .35 * back(kF), wB.z + .2 + 1.6 * eout(kF)); fr.scale.setScalar(lerp(.3, .52, eout(kF))); fr.rotation.y = -.25 + Math.sin(t * 2) * .2; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: .2 });
    const tc = t - tA - .4; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(wB.x + Math.cos(u.a) * r, wB.y + Math.sin(u.a) * r * .8 + tc * .4, wB.z + 1.2); s.material.opacity = .9 * clamp(1 - tc / 1.5); });
    if (st) st.set(win(t, p.stickerT ?? d * .66, (p.stickerT ?? d * .66) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.adviento = (st, d, p) => { const tA = d * (p.abre ?? .3); return [{ t: st + .15, tipo: 'cascabel', d: .9 }, { t: st + tA - .5, tipo: 'teclas', d: .45 }, { t: st + tA, tipo: 'whoosh' }, { t: st + tA + .05, tipo: 'cascabel', d: .7 }, { t: st + tA + .5, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .66), tipo: 'golpe' }] : [])]; };
const _sfxDorm = (st, d, p) => { const o = p.objeto || p.heroe; if (o !== 'dormidera' || (p.cierra == null && !p.caidas && !p.toques)) return []; const evs = p.caidas || p.toques || [p.cierra]; return evs.flatMap((x, e) => [...(p.caidas ? [{ t: st + x, tipo: 'golpe' }] : []), ...((p.responde?.[e] ?? 1) ? [{ t: st + x + .05, tipo: 'hojas' }] : [])]); };
['dato', 'gancho', 'comentario', 'sello', 'quiz'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxDorm(st, d, p)]; });
SFX.pulvinoSonido = null;
Object.assign(API, { dormidera, pulvino, pina2, pinaCorte, gelatina, texPuerta }); // (2026-11-29)
Object.assign(OBJETOS, { regalo: p => { const c = caja(p.colorRegalo || '#c0392b', { cinta: p.cinta || '#f2c14e' }); c.scale.setScalar(.85); c.position.y = -.65; const w = new THREE.Group(); w.add(c); return w; } }); // (2026-11-29) regalo como héroe de OBJETOS

// ================= 2026-11-30: plantillas `dron` y `ascensor` (cierres de promo) + objetos del marañón =================
function texVentanas(seed = 1, base = '#2b3550', luz = '#ffd98a') { return canvasTex(256, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); let s = seed * 9301; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let y = 14; y < h - 14; y += 26) for (let x = 14; x < w - 20; x += 30) { const on = rnd() > .5; c.fillStyle = on ? (rnd() > .8 ? '#9fd8ff' : luz) : 'rgba(10,14,26,.85)'; c.globalAlpha = on ? .6 + rnd() * .4 : 1; c.fillRect(x, y, 16, 14); } c.globalAlpha = 1; }); }
export function dronVolador(o = {}) { const g = new THREE.Group(); const cuerpoM = M.std(o.color || '#20242c', .35, .4), acc = new THREE.MeshBasicMaterial({ color: col(o.acento || PAL.acento) });
  g.add(mesh(rbox(1.0, .32, 1.0, .12), cuerpoM, 0, 0, 0)); g.add(mesh(new THREE.SphereGeometry(.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.std('#e9edf2', .25, .2), 0, .14, 0));
  const franja = mesh(new THREE.BoxGeometry(1.02, .05, 1.02), acc, 0, -.02, 0); g.add(franja);
  const camD = mesh(new THREE.SphereGeometry(.13, 16, 12), M.std('#0b0d12', .15, .6), 0, -.22, .38); g.add(camD);
  const helices = [], leds = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => { const brazo = mesh(new THREE.CylinderGeometry(.05, .06, 1.05, 8), cuerpoM, sx * .55, .04, sz * .55); brazo.rotation.z = Math.PI / 2; brazo.rotation.y = sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4; g.add(brazo);
    const motor = mesh(new THREE.CylinderGeometry(.11, .11, .18, 14), M.std('#3a3f4a', .3, .6), sx * .92, .12, sz * .92); g.add(motor);
    const h = new THREE.Group(); h.position.set(sx * .92, .24, sz * .92); g.add(h); [0, Math.PI].forEach(a => { const p = mesh(rbox(.62, .02, .1, .01), M.std('#d9dde3', .3), Math.cos(a) * .3, 0, Math.sin(a) * .3); p.rotation.y = -a; h.add(p); });
    const disco = new THREE.Mesh(new THREE.CircleGeometry(.62, 28), new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide })); disco.rotation.x = -Math.PI / 2; disco.position.copy(h.position); g.add(disco); helices.push(h);
    const led = glow(i < 2 ? '#ff4d4d' : '#4dff88', .5, .9); led.position.set(sx * .92, .02, sz * .92); g.add(led); leds.push(led);
    const pata = mesh(new THREE.CylinderGeometry(.025, .025, .42, 6), cuerpoM, sx * .32, -.36, sz * .32); g.add(pata); });
  g.userData = { helices, leds, tick(t) { helices.forEach((h, i) => h.rotation.y = t * 38 * (i % 2 ? 1 : -1)); leds.forEach((l, i) => l.material.opacity = (Math.sin(t * 9 + i) > 0 ? .95 : .25)); } }; return g; }
def('dron', (p) => {
  const noche = p.cielo !== 'tarde'; const E = estudio({ fogNear: 24, fogFar: 64, bg: noche ? '#0c1226' : '#2a2148' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(80, 44), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); if (noche) { gr.addColorStop(0, '#070b1c'); gr.addColorStop(.55, '#1b2350'); gr.addColorStop(.85, '#4a3a78'); gr.addColorStop(1, '#ff9a6a'); } else { gr.addColorStop(0, '#2a2148'); gr.addColorStop(.5, '#7a4f8f'); gr.addColorStop(1, '#ffd29a'); } c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 10, -26); sc.add(cielo); const luna = glow('#fff6dc', 3.2, noche ? .9 : 0); luna.position.set(-5.5, 13, -25); sc.add(luna); const lunaM = mesh(new THREE.CircleGeometry(.55, 24), new THREE.MeshBasicMaterial({ color: col('#fff6dc'), fog: false }), -5.5, 13, -24.9); lunaM.visible = noche; sc.add(lunaM);
  const estrellas = []; if (noche) for (let i = 0; i < 40; i++) { const s = glow('#ffffff', .12 + (i % 3) * .05, .7); s.position.set(-22 + (i * 37 % 44), 8 + (i * 13 % 14), -24); sc.add(s); estrellas.push(s); }
  // ciudad: edificios con ventanas encendidas en 3 planos
  const edif = []; for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) { const ww = 1.7 + (i * 7 % 5) * .4, hh = 4 + ((i * 13 + f * 5) % 9) * 1.0 + f * 2.2; const z = -11 - f * 6, x = -15 + i * 3.8 + f * 1.4;
    const tx = texVentanas(i + f * 11 + 1, ['#27304a', '#2f2a46', '#233a44'][f], noche ? '#ffd98a' : '#ffe9c0'); tx.repeat.set(1, hh / 6); tx.wrapT = THREE.RepeatWrapping;
    const b = mesh(new THREE.BoxGeometry(ww, hh, 1.6), [M.std('#1c2236', .8), M.std('#1c2236', .8), M.std('#151a2a', .8), M.std('#151a2a', .8), new THREE.MeshStandardMaterial({ map: tx, roughness: .6, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: noche ? .55 : .2 }), M.std('#1c2236', .8)], x, hh / 2 - 1, z); b.castShadow = false; sc.add(b); edif.push(b);
    if ((i + f) % 4 === 0) { const a = glow('#ff4d4d', .35, .9); a.position.set(x, hh - .9, z + .2); sc.add(a); estrellas.push(a); } }
  // terraza del edificio del cliente (primer plano) con diana y matera
  const ter = new THREE.Group(); ter.position.set(0, 0, 1.2); sc.add(ter);
  ter.add(mesh(new THREE.BoxGeometry(7.5, 1, 4.6), M.std('#5b5f6b', .85), 0, -.5, 0));
  const baranda = M.std('#c9ced8', .35, .6); for (let i = -3.6; i <= 3.6; i += .45) ter.add(mesh(new THREE.CylinderGeometry(.03, .03, .9, 6), baranda, i, .45, -2.2)); ter.add(mesh(new THREE.BoxGeometry(7.4, .06, .08), baranda, 0, .92, -2.2));
  const pad = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, w) => { c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 14, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.font = '900 120px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('E', w / 2, w / 2 + 6); }) })); pad.rotation.x = -Math.PI / 2; pad.position.set(.4, .012, .1); ter.add(pad);
  const padGlow = glow(PAL.acento, 3.4, 0); padGlow.position.set(.4, .1, 1.3); sc.add(padGlow);
  const mat = new THREE.Group(); mat.position.set(-2.7, 0, -.9); ter.add(mat); mat.add(mesh(new THREE.CylinderGeometry(.42, .32, .7, 16), M.std('#b5523b', .8), 0, .35, 0)); [[0, 1.0, 0, .45], [.25, 1.25, .1, .35], [-.25, 1.2, -.05, .38]].forEach(([x, y, z, r]) => mat.add(mesh(new THREE.IcosahedronGeometry(r, 1), M.std('#3f8f46', .8), x, y, z)));
  const letrero = cartel([{ t: '📍 ' + (p.lugar || 'TU CASA'), size: 58, color: '#1b1b1b', peso: 900 }], { w: 512, h: 160, ancho: 1.5, fondo: '#f2c14e', radio: 24 }); letrero.position.set(2.75, 1.45, 2.25); ter.add(letrero); ter.add(mesh(new THREE.CylinderGeometry(.04, .04, 1.0, 6), M.std('#5a3a20', .8), 2.75, .55, 2.22));
  const luzC = new THREE.PointLight(col('#ffd9a8'), 10, 9, 1.6); luzC.position.set(-1.5, 2.6, 2.5); sc.add(luzC);
  // dron + caja colgando
  const dr = dronVolador({ acento: PAL.acento }); dr.scale.setScalar(1.25); sc.add(dr);
  const cj = cajaEnvio({}); cj.scale.setScalar(.42); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.rotation.y = -.3; sc.add(cj);
  const cuerda = mesh(new THREE.CylinderGeometry(.035, .035, 1, 8), M.std('#f2f2f2', .4)); sc.add(cuerda); const gancho_ = glow(PAL.acento, .5, .8); cuerda.add(gancho_);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.36); fr.visible = false; sc.add(fr);
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1380, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const P0 = new THREE.Vector3(6.5, 7.2, -2), P1 = new THREE.Vector3(3.2, 4.8, .5), P2 = new THREE.Vector3(.4, 2.75, 1.3), meta = new THREE.Vector3(.4, 0, 1.3);
  return { sc, cam, cp, upd(t, d) { E.tick(t); dr.userData.tick(t); estrellas.forEach((s, i) => s.material.opacity = .45 + .4 * Math.sin(t * 2.5 + i));
    const tl = d * (p.aterriza ?? .46); const kV = ease(win(t, 0, tl - .5)); const q = new THREE.Vector3(); const a1 = P0.clone().lerp(P1, kV), a2 = P1.clone().lerp(P2, kV); q.copy(a1.lerp(a2, kV));
    const kB = ease(win(t, tl - .5, tl)); const kSuelta = win(t, tl + .15, tl + .3); const kSube = ease(win(t, tl + .35, d * .9));
    const bob = Math.sin(t * 4) * .06; dr.position.set(lerp(q.x, P2.x, kB) + 3.5 * kSube * kSube, lerp(q.y, P2.y, kB) + bob + 5 * kSube, lerp(q.z, P2.z, kB) - 3 * kSube);
    dr.rotation.z = (1 - kV) * .28 + Math.sin(t * 2.3) * .04 - kSube * .25; dr.rotation.x = (1 - kV) * .18; dr.rotation.y = -.4 + kV * .4;
    const largo = lerp(.9, .45, kB); const yCaja = kSuelta > 0 ? 0 : dr.position.y - .45 - largo - .63; const sw = Math.sin(t * 2.6) * .25 * (1 - kB);
    const cjx = kSuelta > 0 ? meta.x : dr.position.x + sw * .6, cjz = kSuelta > 0 ? meta.z : dr.position.z; cj.position.set(cjx, Math.max(0, yCaja), cjz); cj.rotation.z = kSuelta > 0 ? 0 : sw * .35;
    const kL = win(t, tl, tl + .45); if (kL > 0 && kL < 1) cj.position.y += Math.abs(Math.sin(kL * Math.PI * 2)) * .18 * (1 - kL);
    const yTop = dr.position.y - .3, yBot = kSuelta > 0 ? lerp(cj.position.y + .63, yTop, kSuelta) : cj.position.y + .63; cuerda.position.set((dr.position.x + cj.position.x) / 2, (yTop + yBot) / 2, (dr.position.z + cj.position.z) / 2); cuerda.scale.y = Math.max(.01, yTop - yBot); cuerda.rotation.z = Math.atan2(cj.position.x - dr.position.x, yTop - yBot) * .9; cuerda.visible = kSuelta < 1;
    padGlow.material.opacity = .55 * (1 - kL) * (.6 + .4 * Math.sin(t * 6)) * (t < tl ? 1 : 0) + (kL > 0 ? .4 * (1 - kL) : 0);
    const kA = ease(win(t, d * .6, d * .7)); cj.userData.abrir(kA); if (kA > 0) cj.userData.cinta.scale.x = 1 - kA; cj.userData.cinta2.scale.y = 1 - kA;
    const kF = win(t, d * .64, d * .8); fr.visible = kF > 0; fr.position.set(cj.position.x, cj.position.y + lerp(.05, .7, back(kF)), cj.position.z + .1); fr.rotation.y = -.3 + Math.sin(t * 2) * .15; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: .15 });
    const tc = t - d * .7; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.3; s.position.set(meta.x + Math.cos(u.a) * r, 1 + Math.sin(u.a) * r * .7 + tc * .5, meta.z + .8); s.material.opacity = .9 * clamp(1 - tc / 1.4); });
    // cámara: sigue al dron en la ciudad y termina en la terraza
    const kc = ease(win(t, 0, tl + .3)); cam.position.set(lerp(2.6, .9, kc) + Math.sin(t * .6) * .15, lerp(5.8, 3.2, kc), lerp(12.5, 9.8, kc)); cam.lookAt(lerp(4.6, .3, kc), lerp(5.2, 1.6, kc), lerp(-1.2, 1.0, kc));
    if (kL > 0 && kL < .25) cam.position.y += Math.sin(t * 90) * .04; if (t > tl + .5) cam.position.z -= (t - tl - .5) * .18;
    if (st) st.set(win(t, p.stickerT ?? d * .78, (p.stickerT ?? d * .78) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.dron = (st, d, p) => { const tl = d * (p.aterriza ?? .46); return [{ t: st, tipo: 'zumbido', d: tl + 1.2 }, { t: st + tl, tipo: 'golpe' }, { t: st + tl + .2, tipo: 'clic' }, { t: st + d * .6, tipo: 'whoosh' }, { t: st + d * .68, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .78), tipo: 'golpe' }] : [])]; };

def('ascensor', (p) => {
  const E = estudio({ fogNear: 20, fogFar: 44, bg: '#15161c', halo: '#ffd9a8' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false;
  const piso = p.piso || 7; const cP = p.colorPared || '#3b2f2a';
  const pared = canvasTex(512, 512, (c, w, h) => { c.fillStyle = cP; c.fillRect(0, 0, w, h); c.globalAlpha = .12; for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#000' : '#fff'; c.fillRect(i * 32, 0, 2, h); } });
  sc.add(mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshStandardMaterial({ map: pared, roughness: .9 }), 0, 7, -.3));
  const marco = M.std('#c9ced8', .22, .9); const WD = 3.2, HD = 4.6;
  [[-WD / 2 - .2, HD / 2, .34, HD + .2], [WD / 2 + .2, HD / 2, .34, HD + .2]].forEach(([x, y, w, h]) => sc.add(mesh(rbox(w, h, .4, .03), marco, x, y, 0))); sc.add(mesh(rbox(WD + .74, .4, .4, .03), marco, 0, HD + .2, 0));
  // cabina iluminada detrás de las puertas
  const cab = new THREE.Group(); cab.position.set(0, 0, -1.6); sc.add(cab); const cabM = M.std('#e9d8b8', .35, .3, '#ffcf8a'); cabM.emissiveIntensity = .35;
  cab.add(mesh(new THREE.BoxGeometry(WD, HD, .1), cabM, 0, HD / 2, -1.4)); [-1, 1].forEach(s => cab.add(mesh(new THREE.BoxGeometry(.1, HD, 2.8), cabM, s * WD / 2, HD / 2, 0))); cab.add(mesh(new THREE.BoxGeometry(WD, .1, 2.8), M.std('#2a2a2f', .4), 0, 0, 0));
  cab.add(mesh(new THREE.BoxGeometry(WD - .3, .06, .06), M.oro(), 0, 1.2, -1.3)); const espejo = mesh(new THREE.PlaneGeometry(WD - .6, 2.2), new THREE.MeshStandardMaterial({ color: col('#cfe3ef'), roughness: .05, metalness: 1, envMap: ENV, envMapIntensity: 1.4 }), 0, 2.6, -1.33); cab.add(espejo);
  const luzCab = new THREE.PointLight(col('#ffd9a8'), 0, 8, 1.4); luzCab.position.set(0, HD - .4, -1.2); sc.add(luzCab); const haz = glow('#ffd9a8', 5.5, 0); haz.position.set(0, 2.2, .2); sc.add(haz);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.62); fr.position.set(.55, 1.12, -1.3); sc.add(fr);
  const cj = cajaEnvio({}); cj.scale.setScalar(.48); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.position.set(.55, 0, -1.4); cj.rotation.y = -.25; sc.add(cj);
  // puertas metálicas que se abren hacia los lados
  const pTex = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#9aa1ad'); gr.addColorStop(.5, '#e3e7ee'); gr.addColorStop(1, '#8e95a1'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalAlpha = .08; for (let y = 0; y < h; y += 3) { c.fillStyle = y % 6 ? '#000' : '#fff'; c.fillRect(0, y, w, 1); } });
  const puertas = [-1, 1].map(s => { const m = mesh(new THREE.BoxGeometry(WD / 2, HD, .08), [M.std('#8e95a1', .3, .9), M.std('#8e95a1', .3, .9), M.std('#8e95a1', .3, .9), M.std('#8e95a1', .3, .9), new THREE.MeshStandardMaterial({ map: pTex, roughness: .25, metalness: .85, envMap: ENV, envMapIntensity: 1.2 }), M.std('#8e95a1', .3, .9)], s * WD / 4, HD / 2, .05); sc.add(m); return m; });
  // indicador de piso con flecha + botón de llamada
  const indTex = canvasTex(512, 200, (c, w, h, n = 1, arr = true, lleg = false) => { c.fillStyle = '#0b0c10'; rr(c, 0, 0, w, h, 30); c.fill(); c.fillStyle = lleg ? (PAL.acento) : '#ff7a3c'; c.font = '900 140px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w * .62, h / 2 + 8); if (arr) { c.beginPath(); c.moveTo(w * .2, h * .25); c.lineTo(w * .3, h * .62); c.lineTo(w * .1, h * .62); c.closePath(); c.fill(); c.fillRect(w * .17, h * .6, w * .06, h * .2); } });
  const ind = mesh(new THREE.PlaneGeometry(1.5, .6), new THREE.MeshBasicMaterial({ map: indTex }), 0, HD + .85, .1); sc.add(ind); sc.add(mesh(rbox(1.7, .78, .1, .05), M.std('#22242b', .3, .5), 0, HD + .85, .03));
  const panel = mesh(rbox(.42, .9, .08, .05), marco, WD / 2 + 1.0, 1.75, .05); sc.add(panel); const boton = mesh(new THREE.CylinderGeometry(.11, .11, .06, 20), M.std('#f4f4f4', .3, 0, '#ffb347'), WD / 2 + 1.0, 1.9, .12); boton.rotation.x = Math.PI / 2; sc.add(boton); boton.material.emissiveIntensity = 0;
  const lamp = glow('#ffd9a8', 2.4, .5); lamp.position.set(0, HD + 1.9, .3); sc.add(lamp);
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1480, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  let ult = -1;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tAb = d * (p.abre ?? .42);
    const n = Math.min(piso, 1 + Math.floor(win(t, .1, tAb - .15) * piso)); const lleg = t >= tAb - .15; const key = n * 2 + (lleg ? 1 : 0); if (key !== ult) { redraw(indTex, n, !lleg, lleg); ult = key; }
    boton.material.emissiveIntensity = t < tAb ? .9 : .9 * (1 - win(t, tAb, tAb + .4)); boton.position.z = .12 - (t > .25 && t < .45 ? .03 : 0);
    const kO = ease(win(t, tAb, tAb + .9)); puertas.forEach((m, i) => m.position.x = (i ? 1 : -1) * (WD / 4 + kO * WD / 2.05));
    luzCab.intensity = 4 + 16 * kO; haz.material.opacity = .55 * kO; cabM.emissiveIntensity = .35 + .4 * kO;
    const kF = win(t, tAb + .5, tAb + 1.3); fr.position.set(lerp(.55, .0, eout(kF)), 1.12 * (1 - eout(kF)) + Math.abs(Math.sin(kF * Math.PI)) * .5, lerp(-1.3, .6, eout(kF))); fr.rotation.y = -.2 + Math.sin(t * 2) * .12; animFrasco(fr, t, { expr: kO > .3 ? 'feliz' : 'serio', saluda: kO > .5, hablar: kF > 0 && kF < 1 ? .3 : .1 });
    const tc = t - tAb - .3; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(Math.cos(u.a) * r, 2.2 + Math.sin(u.a) * r * .8 + tc * .3, .9); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    const kz = ease(win(t, 0, tAb)); cam.position.set(lerp(1.4, .2, kz) + Math.sin(t * .7) * .1, lerp(4.2, 3.4, kz), lerp(15.0, 12.8, kz) - (t > tAb ? (t - tAb) * .3 : 0)); cam.lookAt(lerp(.6, 0, kz), lerp(3.9, 3.35, kz), 0);
    if (t > tAb - .2 && t < tAb) cam.position.y += Math.sin(t * 70) * .02;
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.ascensor = (st, d, p) => { const tAb = d * (p.abre ?? .42); const n = p.piso || 7; const evs = [{ t: st + .3, tipo: 'clic' }]; for (let i = 1; i < n; i++) evs.push({ t: st + .1 + (tAb - .25) * i / n, tipo: 'beep2' }); return [...evs, { t: st + tAb - .15, tipo: 'ding' }, { t: st + tAb + .1, tipo: 'whoosh' }, { t: st + tAb + .9, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])]; };

// ---- objetos del marañón (cajú) y sus primos (familia Anacardiaceae) ----
function rinon(L = 1, r = .32, curva = 1.4, color = '#8a8f5a', o = {}) { const geo = new THREE.SphereGeometry(1, 40, 24); const P = geo.attributes.position; const R0 = L / curva;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i) * L / 2, y = P.getY(i) * r, z = P.getZ(i) * r * (o.plano ?? .82); const ext = 1 - .18 * Math.pow(Math.abs(P.getX(i)), 3); y *= ext; z *= ext; const a = x / R0; const rr_ = R0 - y; P.setXYZ(i, rr_ * Math.sin(a), R0 - rr_ * Math.cos(a), z); }
  geo.computeVertexNormals(); return new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col(color), roughness: o.rough ?? .5, clearcoat: o.clear ?? .3, envMap: ENV, envMapIntensity: .8 })); }
function maranonFruta(o = {}) { const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 40; i++) { const k = i / 40; const y = -1.0 + k * 2.1; const r = (k < .12 ? Math.sin(k / .12 * Math.PI / 2) * .78 : lerp(.8, .38, Math.pow((k - .12) / .88, 1.3))) * (1 + .05 * Math.sin(k * 9)); pts.push(new THREE.Vector2(Math.max(.001, k > .985 ? .02 : r), y)); }
  const tex = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, o.arriba || '#e8331f'); gr.addColorStop(.55, o.medio || '#f05a24'); gr.addColorStop(1, o.abajo || '#f7c531'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalAlpha = .18; for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? '#fff6c8' : '#8a1a10'; c.fillRect((i * 53) % w, (i * 97) % h, 2, 3); } });
  tex.center.set(.5, .5); tex.rotation = Math.PI; const fruta = mesh(new THREE.LatheGeometry(pts, 44), new THREE.MeshPhysicalMaterial({ map: tex, roughness: .28, clearcoat: .9, clearcoatRoughness: .2, envMap: ENV, envMapIntensity: .9 })); g.add(fruta);
  g.add(mesh(new THREE.CylinderGeometry(.04, .06, .4, 8), M.std('#5b4a2a', .8), 0, 1.25, 0));
  const nuez = rinon(1.35, .36, 1.9, o.nuezColor || '#55522f', { rough: .55, clear: .15 }); nuez.rotation.z = .12; nuez.position.set(.05, -1.42, .05); nuez.scale.setScalar(o.escalaNuez || 1); g.add(nuez);
  g.userData.nuez = nuez; g.userData.fruta = fruta; return g; }
function nuezCruda() { const g = new THREE.Group(); const n = rinon(2.0, .55, 2.2, '#7a7650', { rough: .6, clear: .1 }); n.position.y = -.7; n.rotation.x = .25; g.add(n); return g; }
function nuezPelada() { const g = new THREE.Group(); const n = rinon(1.8, .48, 2.3, '#f1dcae', { rough: .45, clear: .2 }); n.position.y = -.5; g.add(n); const n2 = rinon(1.5, .4, 2.3, '#ecd3a0', { rough: .45, clear: .2 }); n2.position.set(.9, -1.0, .4); n2.rotation.z = .9; g.add(n2); return g; }
function mangoFruta() { const g = new THREE.Group(); const geo = new THREE.SphereGeometry(1, 40, 28); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i) * .78, y = P.getY(i) * 1.05, z = P.getZ(i) * .62; x += .18 * (1 - y * y) * (y < 0 ? .5 : -.2) + .12 * y * y; P.setXYZ(i, x, y, z); } geo.computeVertexNormals();
  const tex = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w * .4, h); gr.addColorStop(0, '#c9322a'); gr.addColorStop(.4, '#f08a24'); gr.addColorStop(.75, '#f5c534'); gr.addColorStop(1, '#7fb43a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalAlpha = .25; for (let i = 0; i < 120; i++) { c.fillStyle = '#fff3b0'; c.fillRect((i * 41) % w, (i * 83) % h, 2, 2); } });
  g.add(mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: .3, clearcoat: .6, envMap: ENV }))); g.add(mesh(new THREE.CylinderGeometry(.04, .05, .3, 8), M.std('#5b4a2a', .8), -.05, 1.12, 0)); const h_ = hoja('#2f7d32', .55); h_.position.set(.1, 1.15, 0); h_.rotation.z = -.9; g.add(h_); return g; }
function pistacho(o = {}) { const g = new THREE.Group(); const cas = M.std('#c9a874', .65); [-1, 1].forEach(s => { const m = mesh(new THREE.SphereGeometry(.5, 28, 18, 0, Math.PI), cas, 0, 0, 0); m.scale.set(.75, 1.15, .62); m.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; m.rotation.z = s * .45; m.position.x = s * .22; g.add(m); });
  const sem = mesh(new THREE.SphereGeometry(.36, 24, 16), new THREE.MeshPhysicalMaterial({ map: canvasTex(128, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#8fbf3a'); gr.addColorStop(.6, '#6e9a2e'); gr.addColorStop(1, '#8a4a6a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), roughness: .5, clearcoat: .3 }), 0, .05, 0); sem.scale.set(.75, 1.2, .62); g.add(sem); g.scale.setScalar(o.escala || 1); return g; }
function arbolMaranon(o = {}) { const g = new THREE.Group(); const tr = mesh(new THREE.CylinderGeometry(.16, .28, 2.2, 10), M.std('#6b4a32', .85), 0, -.2, 0); g.add(tr); [[-.6, .9, .1, .4], [.6, .8, -.1, -.5]].forEach(([x, y, z, r]) => { const b = mesh(new THREE.CylinderGeometry(.06, .1, 1.3, 8), M.std('#6b4a32', .85), x * .5, y, z); b.rotation.z = r; g.add(b); });
  const copa = new THREE.Group(); copa.position.y = 1.7; g.add(copa); [[0, .3, 0, 1.15], [-.95, 0, .2, .85], [.95, .05, .1, .85], [0, .9, -.2, .8], [-.5, -.3, .7, .7], [.55, -.25, .7, .7]].forEach(([x, y, z, r], i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: col(['#2f7d32', '#3f9a4b', '#276b2c'][i % 3]), roughness: .75, flatShading: true, envMap: ENV, envMapIntensity: .5 })); m.position.set(x, y, z); copa.add(m); });
  const frutas = []; [[-.9, -.7, .9], [.7, -.75, .95], [.05, -.95, 1.05], [-1.35, -.35, .4]].forEach(([x, y, z], i) => { const f = maranonFruta(i % 2 ? { arriba: '#f7c531', medio: '#f5b02a', abajo: '#f9d84a' } : {}); f.scale.setScalar(.3); f.position.set(x, 1.7 + y, z); g.add(f); frutas.push(f); });
  g.userData.tick = t => { copa.rotation.z = Math.sin(t * .9) * .03; frutas.forEach((f, i) => f.rotation.z = Math.sin(t * 1.6 + i) * .08); }; return g; }
function primosMaranon() { const g = new THREE.Group(); const m = mangoFruta(); m.scale.setScalar(.62); m.position.set(-1.35, 0, 0); g.add(m); const f = maranonFruta(); f.scale.setScalar(.55); f.position.set(0, .2, .2); g.add(f); const pi = pistacho({ escala: 1.15 }); pi.position.set(1.35, -.2, 0); g.add(pi); return g; }
Object.assign(OBJETOS, { maranon: p => { const g = maranonFruta(p.colorMaranon === 'amarillo' ? { arriba: '#f7c531', medio: '#f5b02a', abajo: '#f9d84a' } : {}); const w = new THREE.Group(); w.add(g); g.position.y = .25 + (p.alzar || 0); w.userData.tick = t => { g.rotation.z = Math.sin(t * 1.4) * .05; if (p.marcaNuez) { const k = .5 + .5 * Math.sin(t * 5); g.userData.nuez.material.emissive = col(PAL.acento); g.userData.nuez.material.emissiveIntensity = .5 * k; } }; return w; },
  maranonAmarillo: p => OBJETOS.maranon({ ...p, colorMaranon: 'amarillo' }), nuezMaranon: () => nuezCruda(), maranonPelado: () => nuezPelada(), mango: () => mangoFruta(), pistacho: () => pistacho({ escala: 1.6 }), arbolMaranon: p => { const a = arbolMaranon(p); a.scale.setScalar(p.escalaArbol || 1); a.position.y = p.alzar || 0; return a; }, primosMaranon: () => primosMaranon(),
  maranonCae: p => { const w = new THREE.Group(); const f = maranonFruta(); f.position.y = .25; w.add(f); const sep = p.separa ?? 1.2; w.userData.tick = t => { const k = ease(win(t, sep, sep + .8)); f.userData.nuez.position.set(.08 + .9 * k, -1.38 - .2 * k, .3 * k); f.userData.nuez.rotation.z = Math.PI / 2 + .25 + k * .6; const g_ = .5 + .5 * Math.sin(t * 5); f.userData.nuez.material.emissive = col(PAL.acento); f.userData.nuez.material.emissiveIntensity = k * .5 * g_; }; return w; } });
Object.assign(API, { dronVolador, texVentanas, rinon, maranonFruta, mangoFruta, pistacho, arbolMaranon }); // (2026-11-30)

// ================= 2026-12-01: plantillas `teleferico` y `pinata` (cierres de promo) + objetos de la uchuva =================
// ---- uchuva (Physalis peruviana): fruta naranja brillante dentro del capacho (= cáliz de la flor que crece y la envuelve) ----
const _texCap = {}; function texCapacho(base = '#d8b36a', vena = '#9b7434') { const k = base + vena; if (_texCap[k]) return _texCap[k]; return _texCap[k] = canvasTex(256, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.30)'); gr.addColorStop(.2, 'rgba(0,0,0,0)'); gr.addColorStop(.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.30)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.strokeStyle = vena; c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
  c.lineWidth = 3; c.globalAlpha = .75; for (let i = 0; i < 14; i++) { const y = 10 + i * 36; [-1, 1].forEach(s => { c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * w * .22, y + 14, w / 2 + s * w * .5, y + 40); c.stroke(); }); }
  c.lineWidth = 1.4; c.globalAlpha = .4; for (let i = 0; i < 90; i++) { const x = (i * 53) % w, y = (i * 97 + i * i) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16 * (i % 2 ? 1 : -1), y + 20); c.stroke(); } c.globalAlpha = 1; }); }
const PERFIL_CAPACHO = (() => { const pts = []; for (let i = 0; i <= 26; i++) { const k = i / 26; pts.push(new THREE.Vector2(Math.max(.012, Math.pow(Math.sin(Math.PI * Math.pow(k, .9)), .8) * (1 - .3 * k)), -1.3 + 2.3 * k)); } return pts; })();
const matFrutaUchuva = c => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .22, clearcoat: 1, clearcoatRoughness: .1, envMap: ENV, envMapIntensity: .6, emissive: col('#ff7a00'), emissiveIntensity: .12 });
export function uchuvaObj(o = {}) { const g = new THREE.Group();
  const fruta = mesh(new THREE.SphereGeometry(.56, 40, 30), matFrutaUchuva(o.biche ? '#a9c04a' : '#f2860c'), 0, -.22, 0); g.add(fruta);
  const cap = new THREE.Group(); cap.position.y = 1; g.add(cap); const verde = o.verde || o.crece != null;
  const mat = new THREE.MeshStandardMaterial({ map: texCapacho(verde ? '#8fb24f' : '#d8b36a', verde ? '#4f7a2a' : '#9b7434'), roughness: .85, side: THREE.DoubleSide, transparent: true, opacity: o.opCapacho ?? .94, envMap: ENV, envMapIntensity: .4 });
  const n = 5, L = Math.PI * 2 / n; const lobulos = [];
  for (let i = 0; i < n; i++) { const geo = new THREE.LatheGeometry(PERFIL_CAPACHO, 10, -L / 2 * .99, L * .99); const P = geo.attributes.position;
    for (let j = 0; j < P.count; j++) { const x = P.getX(j), z = P.getZ(j); const u = Math.atan2(x, z) / (L / 2); const f = 1 + .13 * Math.cos(u * Math.PI / 2); P.setX(j, x * f); P.setZ(j, z * f); }
    geo.translate(0, -1, 0); geo.computeVertexNormals(); const rot = new THREE.Group(); rot.rotation.y = i * L + .3; cap.add(rot); const piv = new THREE.Group(); rot.add(piv); const m = mesh(geo, mat); m.castShadow = true; piv.add(m); lobulos.push(piv); }
  const tallo = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, .95, 0), new THREE.Vector3(0, 1.35, 0), new THREE.Vector3(.3, 1.75, 0)]), 12, .045, 8), M.std(verde ? '#5d8a3a' : '#7a6a3a', .7)); g.add(tallo);
  if (o.abierta) { lobulos.forEach((pv, i) => pv.rotation.x = -(1.85 + (i % 2) * .2)); fruta.position.y = .4; }
  const tAb = o.abre, sC = o.crece;
  g.userData = { fruta, lobulos, cap, tick(t) {
    if (sC != null) { const kc = ease(win(t, sC, sC + (o.durCrece || 1.8))); const s = lerp(.3, 1, kc); cap.scale.setScalar(s); const sf = s * lerp(.35, .92, kc); fruta.scale.setScalar(sf); fruta.position.y = 1 - 1.22 * s; fruta.material.color.copy(col('#9fbf45')).lerp(col('#f2860c'), win(t, sC + (o.durCrece || 1.8) * .7, sC + (o.durCrece || 1.8) + 1.2)); }
    if (tAb != null) { const ka = ease(win(t, tAb, tAb + (o.durAbre || 1.1))); lobulos.forEach((pv, i) => pv.rotation.x = -ka * (1.85 + (i % 2) * .2)); fruta.position.y = lerp(-.22, .4, ka); fruta.material.emissiveIntensity = .07 + .3 * ka * (.6 + .4 * Math.sin(t * 5)); }
    g.rotation.z = Math.sin(t * 1.3) * .05; } };
  return g; }
export function florUchuva(o = {}) { const g = new THREE.Group(); const fl = new THREE.Group(); g.add(fl);
  const pts = []; for (let i = 0; i <= 18; i++) { const k = i / 18; pts.push(new THREE.Vector2(.14 + .95 * Math.pow(k, 1.7), -k * .85 + .12 * Math.pow(k, 4))); }
  const geo = new THREE.LatheGeometry(pts, 40); const P = geo.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j), z = P.getZ(j); const a = Math.atan2(x, z); const r = Math.hypot(x, z); const f = 1 + .1 * Math.cos(5 * a) * Math.min(1, r); P.setX(j, x * f); P.setZ(j, z * f); } geo.computeVertexNormals();
  const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f6d43a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f9e27a'; c.fillRect(0, h * .75, w, h * .25); for (let i = 0; i < 5; i++) { c.fillStyle = '#4a2a4a'; c.beginPath(); c.ellipse((i + .5) / 5 * w, h * .14, 7, 13, 0, 0, 7); c.fill(); } });
  const cor = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5, emissive: col('#f6d43a'), emissiveIntensity: .12 })); fl.add(cor);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const an = mesh(new THREE.CapsuleGeometry(.045, .14, 4, 8), M.std('#6a4fb3', .5), Math.sin(a) * .08, -.32, Math.cos(a) * .08); an.rotation.x = Math.PI; fl.add(an); }
  fl.add(mesh(new THREE.CylinderGeometry(.03, .03, .4, 8), M.std('#9cc76a', .6), 0, -.2, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 5; const s = mesh(new THREE.ConeGeometry(.24, 2.0, 6), M.std("#5f9a3c", .6)); s.scale.z = .35; s.position.set(Math.sin(a) * .95, -.05, Math.cos(a) * .95); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), .12, Math.cos(a)).normalize()); fl.add(s); }
  fl.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, .3, 0), new THREE.Vector3(0, .9, 0), new THREE.Vector3(-.35, 1.4, 0)]), 10, .04, 8), M.std('#5d8a3a', .7)));
  fl.rotation.x = o.inclina ?? -1.2; fl.scale.setScalar(o.escalaFlor || 1.25);
  g.userData.tick = t => { fl.rotation.z = Math.sin(t * 1.5) * .06; }; return g; }
export function mataUchuva(o = {}) { const g = new THREE.Group(); const tallo = M.std('#5f8a3e', .7); const hojaM = '#5c8f45';
  const ramas = []; [[-.9, 2.4, .5], [.1, 2.9, 0], [1.0, 2.3, -.5]].forEach(([x, y, r]) => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(x * .4, y * .45, 0), new THREE.Vector3(x, y, .2)]); g.add(mesh(new THREE.TubeGeometry(c, 16, .07, 8), tallo)); ramas.push(c); });
  for (let i = 0; i < 16; i++) { const c = ramas[i % 3]; const pnt = c.getPoint(.35 + (i % 5) * .13); const h = hoja(i % 2 ? hojaM : '#6fa354', .85 + (i % 3) * .15); h.position.copy(pnt).add(new THREE.Vector3(Math.sin(i * 2.1) * .45, .1, Math.cos(i * 2.1) * .35)); h.rotation.set(.4 + (i % 3) * .2, i * 1.3, Math.sin(i) * 1.2); g.add(h); }
  const frutas = []; [[0, .55, 'verde'], [1, .7, 'tan'], [2, .62, 'verde'], [0, .9, 'abierta'], [1, .45, 'tan']].forEach(([r, k, tipo], i) => { const pnt = ramas[r].getPoint(k); const u = uchuvaObj({ verde: tipo === 'verde', abierta: tipo === 'abierta', biche: tipo === 'verde' }); u.scale.setScalar(.34); u.position.copy(pnt).add(new THREE.Vector3(.2, -.62, .3)); g.add(u); frutas.push(u); });
  if (o.flores !== false) [[2, .8], [1, .3]].forEach(([r, k]) => { const f = florUchuva({ escalaFlor: .45, inclina: .8 }); f.position.copy(ramas[r].getPoint(k)).add(new THREE.Vector3(.1, -.25, .35)); g.add(f); frutas.push(f); });
  const mat_ = mesh(new THREE.CylinderGeometry(.75, .55, .8, 20), M.std('#b85a33', .8), 0, -.35, 0); g.add(mat_); g.add(mesh(new THREE.CylinderGeometry(.7, .7, .06, 20), M.std('#4a3324', .9), 0, .02, 0));
  g.userData.tick = t => { g.rotation.z = Math.sin(t * 1.1) * .025; frutas.forEach((f, i) => { f.rotation.z = Math.sin(t * 1.6 + i) * .12; f.userData.tick?.(t); }); }; return g; }
function tomateObj() { const g = new THREE.Group(); const geo = new THREE.SphereGeometry(.85, 40, 28); const P = geo.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j); const a = Math.atan2(x, z); const f = 1 + .05 * Math.cos(6 * a) * (1 - Math.abs(y) / .85); P.setXYZ(j, x * f, y * .82, z * f); } geo.computeVertexNormals();
  g.add(mesh(geo, new THREE.MeshPhysicalMaterial({ color: col('#d9261c'), roughness: .18, clearcoat: 1, clearcoatRoughness: .12, envMap: ENV, envMapIntensity: 1.1 })));
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const s = mesh(new THREE.ConeGeometry(.07, .55, 5), M.std('#3f8a2e', .6)); s.position.set(Math.sin(a) * .22, .7, Math.cos(a) * .22); s.rotation.set(Math.cos(a) * 1.35, 0, -Math.sin(a) * 1.35); g.add(s); }
  g.add(mesh(new THREE.CylinderGeometry(.04, .06, .3, 8), M.std('#3f8a2e', .6), 0, .82, 0)); return g; }
function uchuvaPelada() { const g = new THREE.Group(); [[-.55, 0, 0], [.55, 0, .1], [0, 0, .55], [0, .55, .2]].forEach(([x, y, z]) => { const f = mesh(new THREE.SphereGeometry(.5, 32, 24), matFrutaUchuva('#f2860c'), x, y, z); g.add(f); g.add(mesh(new THREE.CircleGeometry(.06, 12), M.std('#8a6a2a', .8), x, y + .5, z)).children.at(-1).rotation.x = -Math.PI / 2; }); g.position.y = -.2; return g; }
function uchuvasTrio() { const g = new THREE.Group(); [[-1.45, { verde: true, biche: true }], [0, { abierta: true }], [1.45, {}]].forEach(([x, o], i) => { const u = uchuvaObj(o); u.scale.setScalar(.62); u.position.set(x, -.1 + (i === 1 ? .1 : 0), i === 1 ? .3 : 0); g.add(u); }); g.userData.tick = t => g.children.forEach((u, i) => u.userData.tick?.(t + i)); return g; }
function primosSolanaceas() { const g = new THREE.Group(); const to = tomateObj(); to.scale.setScalar(.72); to.position.set(-1.45, -.3, 0); g.add(to); const u = uchuvaObj({ abierta: true }); u.scale.setScalar(.55); u.position.set(0, .05, .3); g.add(u); const pa = papa({ tipo: 'criolla' }); pa.scale.setScalar(.6); pa.position.set(1.45, -.35, 0); pa.rotation.z = .4; g.add(pa); g.userData.tick = t => u.userData.tick(t); return g; }
const _envolver = (obj, p, y = 0) => { const w = new THREE.Group(); obj.position.y = y + (p.alzar || 0); if (p.escalaObj) obj.scale.multiplyScalar(p.escalaObj); w.add(obj); w.userData.tick = t => obj.userData.tick?.(t); return w; };
Object.assign(OBJETOS, {
  uchuva: p => _envolver(uchuvaObj({ abre: p.abre, durAbre: p.durAbre }), p, .1), uchuvaVerde: p => _envolver(uchuvaObj({ verde: true, biche: true }), p, .1), uchuvaAbierta: p => _envolver(uchuvaObj({ abierta: true }), p, .1),
  uchuvaCrece: p => _envolver(uchuvaObj({ crece: p.crece ?? .4, durCrece: p.durCrece }), p, .1), florUchuva: p => _envolver(florUchuva(p), p, -.2), mataUchuva: p => { const m = mataUchuva(p); m.scale.setScalar(p.escalaMata || .78); return _envolver(m, p, -1.6); },
  uchuvas: p => _envolver(uchuvasTrio(), p, 0), uchuvaPelada: p => _envolver(uchuvaPelada(), p, 0), tomate: p => _envolver(tomateObj(), p, 0), primosSolanaceas: p => _envolver(primosSolanaceas(), p, 0) });

// ---- TELEFÉRICO (cierre de promo "le llega hasta la montaña"): ladera con casitas de colores al atardecer, cable con torres; la cabina del color de acento sube con la caja y el frasco adentro, llega a la estación, la puerta se corre y el frasco sale saltando ----
export function cabinaTeleferico(color = '#e9edf2', o = {}) { const g = new THREE.Group(); const body = new THREE.Group(); body.position.y = -1.95; g.add(body);
  const cm = M.std(color, .35, .2); body.add(mesh(rbox(1.35, 1.3, 1.15, .22), cm));
  const vid = new THREE.MeshPhysicalMaterial({ color: col('#1c2b44'), roughness: .05, metalness: .2, transparent: true, opacity: o.vidrio ?? .55, envMap: ENV, envMapIntensity: 1.5, clearcoat: 1 }); body.add(mesh(rbox(1.38, .52, 1.18, .12), vid, 0, .18, 0));
  body.add(mesh(rbox(1.4, .08, 1.2, .03), M.std('#f2c14e', .4), 0, -.18, 0)); body.add(mesh(rbox(.95, .14, .8, .06), M.std('#3a3f4a', .4, .5), 0, .72, 0));
  const brazo = mesh(new THREE.CylinderGeometry(.045, .045, 1.25, 8), M.std('#3a3f4a', .35, .7), 0, -.62, 0); g.add(brazo); g.add(mesh(rbox(.42, .22, .3, .05), M.std('#2a2e36', .3, .7), 0, -.02, 0));
  const puerta = mesh(rbox(.62, 1.1, .06, .03), M.std(color, .35, .2), 0, -.05, .6); body.add(puerta); puerta.add(mesh(rbox(.5, .42, .03, .02), vid, 0, .22, .03));
  g.userData = { body, puerta }; return g; }
def('teleferico', (p) => {
  const E = estudio({ fogNear: 24, fogFar: 62, bg: '#2a2448' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(110, 50), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2452'); gr.addColorStop(.45, '#6a4a8c'); gr.addColorStop(.75, '#e9806a'); gr.addColorStop(1, '#ffc27a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 14, -34); sc.add(cielo); const sol = glow('#ffd08a', 9, .85); sol.position.set(-10, 6, -33); sc.add(sol);
  const estrellas = []; for (let i = 0; i < 26; i++) { const s = glow('#ffffff', .14, .6); s.position.set(-30 + (i * 37 % 60), 24 + (i * 13 % 12), -33); sc.add(s); estrellas.push(s); }
  // ladera (terreno low-poly que sube hacia la derecha, con un valle bajo el cable)
  const H = (x, z) => .42 * (x + 14) + .9 * Math.sin(.45 * x + .3 * z) + .6 * Math.cos(.7 * z + .2 * x) + .3 * Math.max(0, -z - 3) - 1.5 - 2.2 * Math.exp(-z * z / 5) * clamp((8 - x) / 6);
  const tg = new THREE.PlaneGeometry(56, 40, 84, 60); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -10); const TP = tg.attributes.position; const cols = [];
  for (let i = 0; i < TP.count; i++) { const x = TP.getX(i), z = TP.getZ(i); const y = H(x, z); TP.setY(i, y); const n = .5 + .5 * Math.sin(x * 1.7 + z * 2.3) * Math.cos(x * .9 - z * 1.3); const c = col('#2f6b3a').lerp(col('#7aa84a'), n * .7).lerp(col('#8a6a45'), clamp((y - 9) / 6) * .5); cols.push(c.r, c.g, c.b); }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); tg.computeVertexNormals(); const terreno = new THREE.Mesh(tg.toNonIndexed(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })); terreno.geometry.computeVertexNormals(); terreno.receiveShadow = true; sc.add(terreno);
  // casitas de colores (comuna en la montaña) con ventanas encendidas
  const N = 190, casas = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.std('#ffffff', .8), N), techos = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .18, 1), M.std('#b5523b', .8), N);
  const ccas = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#f1faee', '#ef476f', '#8ecae6', '#ffd166', '#c77dff', '#f7f3ea']; const dm = new THREE.Object3D(); let s_ = 7; const rnd = () => (s_ = (s_ * 9301 + 49297) % 233280) / 233280; const luces = [];
  for (let i = 0; i < N; i++) { let x, z; do { x = -20 + rnd() * 34; z = -2 - rnd() * 17; } while (Math.abs(z) < 2.8 && x < 9); const w = .7 + rnd() * .5, h = .6 + rnd() * .7, d_ = .7 + rnd() * .4; const y = H(x, z);
    dm.position.set(x, y + h / 2 - .1, z); dm.rotation.set(0, (rnd() - .5) * .4, 0); dm.scale.set(w, h, d_); dm.updateMatrix(); casas.setMatrixAt(i, dm.matrix); casas.setColorAt(i, col(ccas[i % ccas.length]));
    dm.position.y = y + h - .05; dm.scale.set(w * 1.08, 1, d_ * 1.08); dm.updateMatrix(); techos.setMatrixAt(i, dm.matrix); techos.setColorAt(i, col(i % 3 ? '#b5523b' : '#7d8597'));
    if (i % 5 === 0) { const l = glow('#ffd98a', .4, .8); l.position.set(x, y + h * .5, z + d_ / 2 + .05); sc.add(l); luces.push(l); } }
  casas.castShadow = true; casas.receiveShadow = true; sc.add(casas); sc.add(techos);
  const arboles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.45, 0), M.std('#2e6b35', .8), 60); for (let i = 0; i < 60; i++) { let x, z; do { x = -20 + rnd() * 30; z = 1 - rnd() * 14; } while (Math.abs(z) < 1.2); dm.position.set(x, H(x, z) + .35, z); dm.rotation.set(rnd(), rnd(), 0); dm.scale.setScalar(.7 + rnd() * .7); dm.updateMatrix(); arboles.setMatrixAt(i, dm.matrix); } sc.add(arboles);
  // cable (dos líneas) + torres + estación de llegada
  const xA = -16, xB = 6.2, zU = .75, zD = -.75; const yEst = H(xB, 0) + .2; const yA = H(xA, 0) + 3.6, yB = yEst + 3.05; const yC = x => lerp(yA, yB, (x - xA) / (xB - xA));
  const cabM = M.std('#2a2e36', .3, .8); [zU, zD].forEach(z => sc.add(barraEntre(new THREE.Vector3(xA, yA, z), new THREE.Vector3(xB + 1.2, yC(xB + 1.2), z), .035, cabM)));
  [-9.5, -3].forEach(x => { const yb = H(x, 0) - .3, yt = yC(x) + .25; sc.add(barraEntre(new THREE.Vector3(x, yb, 0), new THREE.Vector3(x, yt, 0), .14, M.std('#c9ced8', .35, .6))); sc.add(mesh(rbox(.24, .2, 2.0, .04), M.std('#c9ced8', .35, .6), x, yt, 0)); [zU, zD].forEach(z => { const r = mesh(new THREE.TorusGeometry(.14, .04, 8, 16), cabM, x, yt + .12, z); sc.add(r); }); });
  const est = new THREE.Group(); est.position.set(xB + .6, yEst, 0); sc.add(est);
  est.add(mesh(rbox(4.2, .5, 4.4, .05), M.std('#d9d4c7', .8), 0, -.25, .4)); est.add(mesh(rbox(4.6, .2, 3.4, .05), M.std('#3a3f4a', .5, .4), 0, 4.05, 0)); [[-2, -1.4], [2, -1.4], [-2, 1.4], [2, 1.4]].forEach(([x, z]) => est.add(mesh(new THREE.CylinderGeometry(.08, .08, 4, 8), M.std('#c9ced8', .35, .6), x, 2, z)));
  const rueda = mesh(new THREE.TorusGeometry(.78, .07, 10, 32), M.std('#f2c14e', .35, .6), .9, 3.1, 0); rueda.rotation.x = Math.PI / 2; est.add(rueda);
  const franjaE = mesh(rbox(4.62, .12, 3.42, .03), M.neon(PAL.acento), 0, 3.9, 0); est.add(franjaE);
  const letrero = cartel([{ t: '📍 ' + (p.lugar || 'TU CASA'), size: 56, color: '#1b1b1b', peso: 900 }], { w: 640, h: 160, ancho: 1.6, fondo: '#f2c14e', radio: 24 }); letrero.position.set(.65, 1.05, 2.3); est.add(letrero); est.add(mesh(new THREE.CylinderGeometry(.05, .05, .9, 6), M.std('#5a3a20', .8), .65, .45, 2.25));
  const luzE = new THREE.PointLight(col('#ffd9a8'), 14, 10, 1.5); luzE.position.set(xB, yEst + 3.2, 2.2); sc.add(luzE);
  // cabinas: la del cliente (color de acento) + otras que suben y bajan
  const heroeC = cabinaTeleferico(PAL.acento, { vidrio: .38 }); sc.add(heroeC); const otras = []; for (let i = 0; i < 6; i++) { const c = cabinaTeleferico(['#e9edf2', '#f2c14e', '#e9edf2'][i % 3]); sc.add(c); otras.push(c); }
  const cj = cajaEnvio({}); cj.scale.setScalar(.22); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; heroeC.userData.body.add(cj); cj.position.set(-.3, -.62, -.1);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.26); sc.add(fr);
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1450, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const xParada = xB + .25, x0 = p.desde ?? -4.5; const pos = new THREE.Vector3(), tmp = new THREE.Vector3();
  return { sc, cam, cp, upd(t, d) { E.tick(t); estrellas.forEach((s, i) => s.material.opacity = .35 + .35 * Math.sin(t * 2.5 + i)); luces.forEach((l, i) => l.material.opacity = .6 + .3 * Math.sin(t * 3 + i * 1.7));
    const tl = d * (p.llega ?? .48); const kV = win(t, 0, tl); const kk = kV < .85 ? kV / .85 * .9 : .9 + .1 * eout((kV - .85) / .15); const x = lerp(x0, xParada, kk);
    const kArr = win(t, tl, tl + 1.4); const balanceo = Math.sin(t * 2.2) * .05 * (1 - kV) + Math.sin((t - tl) * 7) * .12 * (kArr > 0 ? (1 - kArr) : 0);
    heroeC.position.set(x, yC(x), zU); heroeC.rotation.z = balanceo; heroeC.rotation.x = Math.sin(t * 1.7) * .02;
    otras.forEach((c, i) => { if (i < 2) { const xx = x - 4.2 * (i + 1); c.position.set(xx, yC(xx), zU); c.visible = xx > xA + .5; } else { const xx = xB - ((t * 1.3 + (i - 2) * 5.5) % (xB - xA)); c.position.set(xx, yC(xx), zD); } c.rotation.z = Math.sin(t * 2 + i) * .04; });
    rueda.rotation.z = -t * 2 * (1 - kArr * (t > tl ? 1 : 0));
    const kP = ease(win(t, tl + .35, tl + .85)); heroeC.userData.puerta.position.x = kP * .66;
    const kF = win(t, tl + .75, tl + 1.45); heroeC.userData.body.getWorldPosition(pos); const sal = new THREE.Vector3(xB - .75, yEst, 2.3);
    if (kF <= 0) { fr.position.set(pos.x + .2, pos.y - .62, pos.z + .05); fr.scale.setScalar(.26); } else { tmp.set(pos.x + .2, pos.y - .62, pos.z + .05).lerp(sal, eout(kF)); tmp.y += Math.sin(kF * Math.PI) * .9; fr.position.copy(tmp); fr.scale.setScalar(lerp(.26, .46, eout(kF))); }
    fr.rotation.y = Math.sin(t * 2) * .15; animFrasco(fr, t, { expr: 'feliz', saluda: kF >= 1, hablar: kF > 0 && kF < 1 ? .3 : .12 });
    const tc = t - tl - 1.35; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(sal.x + Math.cos(u.a) * r, sal.y + .9 + Math.sin(u.a) * r * .8 + tc * .3, sal.z + .3); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: acompaña la cabina subiendo por la ladera y termina en la estación
    heroeC.getWorldPosition(tmp); const kc = ease(win(t, 0, tl + .8)); const mx = lerp(tmp.x, xB + .4, kc * .6), my = lerp(tmp.y - 1.9, yEst + 1.1, kc);
    cam.position.set(mx + lerp(-2.6, -1.2, kc) + Math.sin(t * .6) * .12, my + lerp(1.4, .9, kc), lerp(13.5, 10.2, kc) - (t > tl + 1 ? (t - tl - 1) * .25 : 0)); cam.lookAt(mx + .3, my + .35, 0);
    if (kArr > 0 && kArr < .12) cam.position.y += Math.sin(t * 80) * .03;
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.teleferico = (st, d, p) => { const tl = d * (p.llega ?? .48); return [{ t: st, tipo: 'cable', d: tl + .4 }, { t: st + tl * .45, tipo: 'clic' }, { t: st + tl, tipo: 'golpe' }, { t: st + tl + .35, tipo: 'whoosh' }, { t: st + tl + .8, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .76), tipo: 'golpe' }] : [])]; };

// ---- PIÑATA (cierre de promo de temporada): patio de noche con guirnalda de bombillos; una piñata de estrella de 7 puntas se mece, un palo le pega 3 veces y a la tercera revienta: puntas que vuelan, dulces y confeti que caen, y el frasco aterriza y saluda ----
const _texPin = {}; function texPinata(c1, c2, c3) { const k = c1 + c2 + c3; if (_texPin[k]) return _texPin[k]; return _texPin[k] = canvasTex(256, 256, (c, w, h) => { const cs = [c1, c2, c3]; for (let i = 0; i < 8; i++) { c.fillStyle = cs[i % 3]; c.fillRect(0, i * 32, w, 32); c.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < w; x += 12) { c.beginPath(); c.moveTo(x, i * 32 + 32); c.lineTo(x + 6, i * 32 + 20); c.lineTo(x + 12, i * 32 + 32); c.fill(); } } }); }
export function pinataEstrella(o = {}) { const g = new THREE.Group(); const cs = o.colores || ['#ff4f9a', '#ffd23f', '#3ec5c5'];
  const centro = mesh(new THREE.IcosahedronGeometry(.9, 2), new THREE.MeshStandardMaterial({ map: texPinata(cs[0], cs[1], cs[2]), roughness: .75, envMap: ENV, envMapIntensity: .4 })); g.add(centro);
  const puntas = []; const dirs = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2; dirs.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); } dirs.push(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1));
  dirs.forEach((dv, i) => { const pv = new THREE.Group(); const cn = mesh(new THREE.ConeGeometry(.36, 1.4, 20, 1, true), new THREE.MeshStandardMaterial({ map: texPinata(cs[(i + 1) % 3], cs[(i + 2) % 3], '#ffffff'), roughness: .75, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .4 }), 0, 1.45, 0); pv.add(cn);
    for (let k = 0; k < 4; k++) { const fl = mesh(new THREE.BoxGeometry(.05, .55, .02), M.std(cs[k % 3], .7), Math.cos(k * 1.6) * .06, 2.38, Math.sin(k * 1.6) * .06); fl.rotation.z = (k - 1.5) * .25; pv.add(fl); }
    pv.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv); g.add(pv); puntas.push({ pv, dv }); });
  g.userData = { centro, puntas }; return g; }
function dulce(c) { const g = new THREE.Group(); const m = M.std(c, .3); g.add(mesh(new THREE.SphereGeometry(.12, 14, 10), m)); [-1, 1].forEach(s => { const k = mesh(new THREE.ConeGeometry(.09, .14, 8), m, s * .17, 0, 0); k.rotation.z = s * Math.PI / 2; g.add(k); }); return g; }
def('pinata', (p) => {
  const E = estudio({ fogNear: 18, fogFar: 42, bg: '#1b1533' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false;
  const pared = canvasTex(512, 512, (c, w, h) => { c.fillStyle = p.colorPared || '#5a2e3c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 4; for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 40) % 2 ? 0 : 40; x < w; x += 80) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 40); c.stroke(); } } }); pared.wrapS = pared.wrapT = THREE.RepeatWrapping; pared.repeat.set(3, 2);
  sc.add(mesh(new THREE.PlaneGeometry(30, 16), new THREE.MeshStandardMaterial({ map: pared, roughness: .9 }), 0, 7, -5));
  // guirnaldas de bombillos de colores que titilan
  const bombillos = []; [[9.2, -4.6, 1.2], [8.3, -3.2, .9]].forEach(([y0, z, caida], f) => { for (let i = 0; i <= 26; i++) { const k = i / 26; const x = -9 + k * 18; const y = y0 - caida * Math.sin(Math.PI * k) * 1.6; const b = glow(['#ffd36e', '#ff5d8f', '#5ee0ff', '#8dff7a'][(i + f) % 4], .55, .9); b.position.set(x, y, z); sc.add(b); bombillos.push(b); sc.add(mesh(new THREE.SphereGeometry(.07, 8, 6), M.neon('#ffffff'), x, y, z + .05)); } });
  const luzP = new THREE.PointLight(col('#ffd9a8'), 22, 14, 1.4); luzP.position.set(0, 6.5, 3); sc.add(luzP);
  // piñata colgando de la cuerda
  const anc = new THREE.Group(); anc.position.set(0, 9.5, 0); sc.add(anc); const pin = pinataEstrella({ colores: p.colores }); pin.scale.setScalar(.95); pin.position.y = -4.2; anc.add(pin);
  const cuerda = mesh(new THREE.CylinderGeometry(.03, .03, 3.3, 6), M.std('#e8dcc0', .9), 0, -1.65, 0); anc.add(cuerda);
  // palo (entra desde la izquierda y golpea)
  const palo = new THREE.Group(); palo.position.set(-2.2, 1.0, 1.2); sc.add(palo); const pm = mesh(new THREE.CylinderGeometry(.09, .11, 4.6, 12), M.std('#a8743c', .7), 0, 2.3, 0); palo.add(pm); [.6, 1.6, 2.6, 3.6].forEach((y, i) => palo.add(mesh(new THREE.CylinderGeometry(.115, .115, .22, 12), M.std(['#ff4f9a', '#ffd23f', '#3ec5c5', '#ff4f9a'][i], .5), 0, y, 0)));
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.5); fr.visible = false; sc.add(fr);
  const dulces = []; for (let i = 0; i < 26; i++) { const dl = dulce(['#ff4f9a', '#ffd23f', '#3ec5c5', '#8dff7a', '#ffffff', '#c77dff'][i % 6]); dl.visible = false; sc.add(dl); const a = i / 26 * Math.PI * 2; dulces.push({ o: dl, v: new THREE.Vector3(Math.cos(a) * (1.5 + (i % 4) * .7), 2 + (i % 5) * .8, Math.sin(a) * 1.4 + 1.2), w: (i % 7) * 2 + 3 }); }
  const confeti = []; for (let i = 0; i < 70; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ color: col(['#ff4f9a', '#ffd23f', '#3ec5c5', '#8dff7a', '#ffffff', PAL.acento][i % 6]), side: THREE.DoubleSide })); c.visible = false; sc.add(c); confeti.push({ o: c, x: (i * 37 % 60) / 10 - 3, z: (i * 13 % 30) / 10 - .5, v: .9 + (i % 5) * .25, ph: i }); }
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .3, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .8 + (i % 5) * .3 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1450, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const golpes = p.golpes || [.12, .25, .38]; const caida = (y0, vy, tau, piso, reb = .35) => { const tI = (vy + Math.sqrt(vy * vy + 2 * 9.8 * Math.max(0, y0 - piso))) / 9.8; if (tau < tI) return y0 + vy * tau - 4.9 * tau * tau; const v2 = 9.8 * tI - vy; const u = tau - tI; return piso + Math.max(0, v2 * reb * u - 4.9 * u * u); };
  const centroP = new THREE.Vector3();
  return { sc, cam, cp, upd(t, d) { E.tick(t); bombillos.forEach((b, i) => b.material.opacity = .45 + .45 * (Math.sin(t * 5 + i * 1.3) > 0 ? 1 : .3));
    const tg = golpes.map(g => g * d), tR = tg[tg.length - 1];
    // palo: sube antes de cada golpe y baja después
    let rz = .45; tg.forEach(th => { if (t >= th - .45 && t < th - .12) rz = lerp(.45, .75, ease(win(t, th - .45, th - .12))); else if (t >= th - .12 && t < th) rz = lerp(.75, -.47, win(t, th - .12, th)); else if (t >= th && t < th + .4) rz = lerp(-.47, .45, ease(win(t, th, th + .4))); }); palo.rotation.z = rz; palo.position.x = -2.2 - win(t, tR + .4, tR + 1.2) * 4;
    // vaivén de la piñata: impulso en cada golpe
    let sw = Math.sin(t * 1.6) * .06; tg.forEach((th, i) => { if (t > th) sw += Math.sin((t - th) * 4.2) * Math.exp(-(t - th) * 1.6) * (.22 + i * .05); }); anc.rotation.z = sw; anc.rotation.x = Math.sin(t * 1.2) * .04;
    const roto = t >= tR; const u = t - tR; pin.getWorldPosition(centroP);
    if (!roto) { pin.userData.centro.visible = true; const tb = tg.reduce((m, th) => (t > th && t - th < .25 ? .25 - (t - th) : m), 0); pin.scale.setScalar(.95 * (1 + tb * .5)); }
    else { pin.userData.centro.visible = u < .06; pin.userData.puntas.forEach(({ pv, dv }, i) => { if (pv.parent !== sc) { const wp = new THREE.Vector3(); pv.getWorldPosition(wp); const q = new THREE.Quaternion(); pv.getWorldQuaternion(q); sc.add(pv); pv.position.copy(wp); pv.quaternion.copy(q); pv.scale.setScalar(.95); pv.userData.p0 = wp.clone(); pv.userData.v = new THREE.Vector3(dv.x * 3.5 + (dv.z ? 1.6 * dv.z : 0), dv.y * 3 + 2.5, dv.z * .6 - .4); pv.userData.w = new THREE.Vector3(i * .7 + 2, i * 1.1 + 1, i * .5 + 3); }
        const pu = pv.userData; pv.position.set(pu.p0.x + pu.v.x * Math.min(u, 1.6) * .9, caida(pu.p0.y, pu.v.y, u, .3), pu.p0.z + pu.v.z * Math.min(u, 1.2) * .6); if (pv.position.y > .31) pv.rotation.set(pu.w.x * u, pu.w.y * u, pu.w.z * u); });
      cuerda.scale.y = 1; }
    dulces.forEach(({ o, v, w }, i) => { o.visible = roto; if (!roto) return; const uu = u; o.position.set(centroP.x + v.x * Math.min(uu, 1.4) * .8, caida(centroP.y, v.y, uu, .13, .4), centroP.z + v.z * Math.min(uu, 1.4) * .7); if (o.position.y > .14) o.rotation.set(w * uu, w * .7 * uu, 0); });
    confeti.forEach(({ o, x, z, v, ph }) => { o.visible = roto; if (!roto) return; const y = centroP.y + 1.2 - v * u * 1.6; o.position.set(x + Math.sin(u * 2 + ph) * .4, Math.max(.02, y), z + 1); o.rotation.set(u * 4 + ph, u * 3, ph); });
    // frasco: cae del centro y aterriza con rebote
    fr.visible = roto; if (roto) { const yF = caida(centroP.y - .6, 1.5, u, 0, .3); fr.position.set(lerp(centroP.x, .3, clamp(u)), yF, lerp(0, 1.6, clamp(u))); const kL = win(u, .9, 2); fr.rotation.y = Math.sin(t * 2) * .15 + (1 - clamp(u * 1.2)) * 6; fr.rotation.z = (1 - clamp(u * 1.3)) * .6; animFrasco(fr, t, { expr: kL > 0 ? 'feliz' : 'sorpresa', saluda: kL > .4, brazosArriba: kL > 0 && kL < .4, hablar: .15 }); }
    const tc = u - .95; chis.forEach(s => { const q = s.userData; if (!roto || tc < 0) { s.material.opacity = 0; return; } const r = q.v * tc * 1.3; s.position.set(.3 + Math.cos(q.a) * r, 1.1 + Math.sin(q.a) * r * .8 + tc * .3, 2.0); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: mira la piñata arriba y baja con el frasco al piso
    const kc = ease(win(t, tR + .2, tR + 1.3)); cam.position.set(Math.sin(t * .5) * .3 + lerp(.6, .2, kc), lerp(5.0, 2.6, kc), lerp(12.5, 9.6, kc) - t * .08); cam.lookAt(0, lerp(5.2, 1.3, kc), 0);
    tg.forEach(th => { if (t > th && t < th + .12) cam.position.x += Math.sin(t * 90) * .05; }); if (u > 0 && u < .2) cam.position.y += Math.sin(t * 70) * .06;
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.pinata = (st, d, p) => { const g = (p.golpes || [.12, .25, .38]).map(x => x * d); const tR = g[g.length - 1]; return [...g.slice(0, -1).map(x => ({ t: st + x, tipo: 'palo' })), { t: st + tR, tipo: 'palo' }, { t: st + tR + .02, tipo: 'crujido' }, { t: st + tR + .1, tipo: 'cascabel', d: .9 }, { t: st + tR + 1.0, tipo: 'golpe' }, { t: st + tR + 1.2, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .76), tipo: 'golpe' }] : [])]; };
Object.assign(API, { uchuvaObj, florUchuva, mataUchuva, tomateObj, cabinaTeleferico, pinataEstrella, texCapacho }); // (2026-12-01)

// =====================================================================================================
// (2026-12-02) MEJORA DEL DÍA: plantillas `tren` (cierre de promo) y `noticiero` (formato ÚLTIMA HORA), pajarito 3D animado
// (`pajaro`, `pajaroAji`, `pajaroVuela`), objetos del ají (`aji`, `ajiVerde`, `ajiCorte`, `mataAji`), `vasoLeche`,
// frasco reutilizado (`frascoAretes`, `frascoFlores`, `frascoEsqueje` con raíces que crecen) y `caneca`; SFX `pito`, `chucu`, `noticia`, `pio`.
// =====================================================================================================
(() => { const css = document.createElement('style'); css.textContent = `
.nvVivo{position:absolute;left:64px;top:560px;display:flex;align-items:center;gap:14px;padding:10px 24px;border-radius:12px;background:#e11d2e;color:#fff;font-weight:900;font-size:36px;letter-spacing:2px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
.nvVivo i{width:18px;height:18px;border-radius:50%;background:#fff;display:inline-block}
.nvLt{position:absolute;left:0;top:1480px;width:1080px;height:200px;overflow:hidden}
.nvEt{position:absolute;left:40px;top:0;padding:12px 30px;background:#e11d2e;color:#fff;font-weight:900;font-size:40px;letter-spacing:2px;border-radius:10px 10px 0 0}
.nvBar{position:absolute;left:40px;top:66px;width:1000px;min-height:120px;padding:14px 34px;box-sizing:border-box;background:#fff;color:#101522;font-weight:900;font-size:58px;line-height:1.04;letter-spacing:-1px;border-left:16px solid var(--acento);box-shadow:0 16px 40px rgba(0,0,0,.45);display:flex;align-items:center}
.nvTk{position:absolute;left:0;top:1705px;width:1080px;height:84px;background:#0d1424;border-top:5px solid var(--acento);overflow:hidden}
.nvHora{position:absolute;left:0;top:0;height:84px;width:210px;white-space:nowrap;background:var(--acento);color:#0b0f0c;font-weight:900;font-size:32px;display:flex;align-items:center;justify-content:center;z-index:2}
.nvTxt{position:absolute;left:225px;top:0;height:84px;white-space:nowrap;color:#ffd54a;font-weight:800;font-size:42px;line-height:84px}
`; document.head.appendChild(css); })();

// ---------------- PAJARITO 3D (mira hacia +x) ----------------
export function pajaro(o = {}) {
  const g = new THREE.Group(); const cu = new THREE.Group(); g.add(cu);
  const cuerpoM = M.std(o.color || '#ff7d12', .45), alaM = M.std(o.ala || '#26262e', .55), pechoM = M.std(o.pecho || '#ffd36a', .6), picoM = M.std('#f5c542', .35), negro = M.std('#111116', .25);
  const cuerpo = mesh(new THREE.SphereGeometry(.5, 24, 18), cuerpoM); cuerpo.scale.set(1.25, .95, .9); cu.add(cuerpo);
  const pecho = mesh(new THREE.SphereGeometry(.42, 20, 14), pechoM, .22, -.08, 0); pecho.scale.set(.9, .85, .82); cu.add(pecho);
  const cab = new THREE.Group(); cab.position.set(.48, .42, 0); cu.add(cab);
  cab.add(mesh(new THREE.SphereGeometry(.36, 22, 16), o.cabeza ? M.std(o.cabeza, .5) : cuerpoM));
  const pico = mesh(new THREE.ConeGeometry(.1, .32, 12), picoM, .4, -.04, 0); pico.rotation.z = -Math.PI / 2; cab.add(pico);
  [-1, 1].forEach(s => { const e = mesh(new THREE.SphereGeometry(.075, 12, 10), negro, .2, .08, s * .28); cab.add(e); e.add(mesh(new THREE.SphereGeometry(.024, 8, 8), M.neon('#ffffff'), .03, .03, s * .05)); });
  const alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(-.05, .2, s * .38); const a = mesh(new THREE.SphereGeometry(.42, 18, 12), alaM, -.18, 0, s * .12); a.scale.set(1.15, .2, .62); pv.add(a); cu.add(pv); return { pv, s }; });
  const cola = new THREE.Group(); cola.position.set(-.58, .12, 0); cu.add(cola); [-1, 0, 1].forEach(i => { const p = mesh(new THREE.BoxGeometry(.5, .05, .14), alaM, -.22, 0, i * .1); p.rotation.y = i * .25; cola.add(p); }); cola.rotation.z = .45;
  const patas = [-1, 1].map(s => { const pt = new THREE.Group(); pt.position.set(.05, -.42, s * .16); pt.add(mesh(new THREE.CylinderGeometry(.025, .025, .3, 6), picoM, 0, -.12, 0)); [-1, 0, 1].forEach(k => { const d = mesh(new THREE.CylinderGeometry(.018, .018, .16, 6), picoM, .06, -.27, k * .05); d.rotation.z = Math.PI / 2; d.rotation.y = k * .5; pt.add(d); }); cu.add(pt); return pt; });
  g.userData = { cu, cab, alas, cola, patas, pico };
  if (o.escala) g.scale.setScalar(o.escala);
  return g;
}
// aleteo (k 0..1 intensidad), picoteo (fase 0..1), salto
export function animPajaro(b, t, o = {}) { const u = b.userData; const fl = o.vuela ? Math.sin(t * 22) : (o.aletea ? Math.sin(t * 18) * .6 : Math.sin(t * 3) * .05);
  u.alas.forEach(({ pv, s }) => { pv.rotation.x = s * (o.vuela ? .15 + fl * 1.0 : .05 + Math.max(0, fl) * .9 * (o.aletea || 0)); });
  u.cola.rotation.z = .45 + Math.sin(t * 5) * .06; u.patas.forEach(pt => pt.visible = !o.vuela);
  const pk = o.pico ?? 0; u.cab.rotation.z = -pk * .9 + Math.sin(t * 2.3) * .06; u.cab.position.x = .48 + pk * .12; u.cab.position.y = .42 - pk * .2;
  u.cu.position.y = (o.salto ? Math.abs(Math.sin(t * 7)) * .18 * o.salto : 0) + Math.sin(t * 4) * .02; u.cu.rotation.z = o.vuela ? -.1 : -pk * .25; }

// ---------------- AJÍ ----------------
export function aji(o = {}) { const g = new THREE.Group(); const L = o.largo || 2.1, R = o.r || .3, curva = o.curva ?? .35;
  const pts = []; for (let i = 0; i <= 28; i++) { const k = i / 28; const r = k < .08 ? R * (.75 + k / .08 * .25) : R * Math.pow(1 - (k - .08) / .92, .75) * (1 - .06 * Math.sin(k * 9)); pts.push(new THREE.Vector2(Math.max(.004, r), -k * L)); }
  const geo = new THREE.LatheGeometry(pts, 32); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = -y / L; P.setX(i, P.getX(i) + curva * k * k); P.setZ(i, P.getZ(i) * (1 - .08 * Math.sin(Math.atan2(P.getZ(i), P.getX(i)) * 3))); } geo.computeVertexNormals();
  const piel = new THREE.MeshPhysicalMaterial({ color: col(o.color || (o.verde ? '#3d8b2a' : '#d1141b')), roughness: .22, clearcoat: 1, clearcoatRoughness: .12, envMap: ENV, envMapIntensity: 1.1 });
  const cuerpo = mesh(geo, piel); g.add(cuerpo);
  const verde = M.std('#3f7f2a', .55); const caliz = mesh(new THREE.SphereGeometry(R * .98, 16, 10, 0, Math.PI * 2, 0, Math.PI * .42), verde, 0, -.02, 0); caliz.rotation.x = Math.PI; caliz.scale.y = .55; g.add(caliz);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const s = mesh(new THREE.ConeGeometry(.06, .2, 6), verde, Math.cos(a) * R * .85, -.1, Math.sin(a) * R * .85); s.rotation.z = Math.PI + Math.cos(a) * .5; s.rotation.x = -Math.sin(a) * .5; g.add(s); }
  const tallo = mesh(new THREE.CylinderGeometry(.045, .06, .55, 8), verde, -.06, .25, 0); tallo.rotation.z = .25; g.add(tallo);
  g.userData = { cuerpo, piel }; return g; }
export function ajiCorte(o = {}) { // ají partido a lo largo: venas blancas (placenta) que brillan + semillas pegadas
  const g = new THREE.Group(); const L = 2.4, R = .42; const pts = []; for (let i = 0; i <= 24; i++) { const k = i / 24; const r = k < .06 ? R * (.8 + k / .06 * .2) : R * Math.pow(1 - (k - .06) / .94, .7); pts.push(new THREE.Vector2(Math.max(.004, r), -k * L)); }
  const piel = new THREE.MeshPhysicalMaterial({ color: col('#c8121a'), roughness: .25, clearcoat: 1, envMap: ENV, envMapIntensity: 1, side: THREE.FrontSide });
  const pulpa = M.std('#ff5a3c', .6); pulpa.side = THREE.BackSide;
  const half = new THREE.Group(); half.rotation.y = Math.PI / 2; g.add(half);
  half.add(mesh(new THREE.LatheGeometry(pts, 24, 0, Math.PI), piel)); half.add(mesh(new THREE.LatheGeometry(pts.map(v => new THREE.Vector2(v.x * .96, v.y)), 24, 0, Math.PI), pulpa));
  const plaM = M.std('#fff4e2', .5, 0, '#ff9b3d'); plaM.emissiveIntensity = .2;
  const plac = mesh(new THREE.SphereGeometry(.24, 16, 12), plaM, .08, -.35, 0); plac.scale.set(.55, 1.4, .9); half.add(plac);
  const venas = []; [-.5, 0, .5].forEach(a => { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(.1, -.3, a * .25), new THREE.Vector3(R * .45, -.9, a * .5 * R), new THREE.Vector3(R * .25, -1.6, a * .3 * R), new THREE.Vector3(.04, -2.15, 0)]); const v = mesh(new THREE.TubeGeometry(c, 30, .035, 6), plaM); half.add(v); venas.push(v); });
  const semM = M.std('#f3dc8a', .55); const sg = new THREE.SphereGeometry(.075, 10, 8); const n = 22; const sem = new THREE.InstancedMesh(sg, semM, n); const dm = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const k = i / n; dm.position.set(.12 + Math.sin(i * 2.4) * .1, -.18 - k * .7, Math.cos(i * 2.4) * .18); dm.rotation.set(i, i * 2, 0); dm.scale.set(1, 1, .35); dm.updateMatrix(); sem.setMatrixAt(i, dm.matrix); } half.add(sem);
  const verde = M.std('#3f7f2a', .55); const tallo = mesh(new THREE.CylinderGeometry(.06, .08, .6, 8), verde, 0, .28, 0); tallo.rotation.z = .2; g.add(tallo); const cal = mesh(new THREE.SphereGeometry(R * .95, 14, 8, 0, Math.PI * 2, 0, Math.PI * .4), verde, 0, -.02, 0); cal.rotation.x = Math.PI; cal.scale.y = .5; g.add(cal);
  const fuego = glow('#ff7a2a', 2.6, 0); fuego.position.set(0, -.8, .3); g.add(fuego);
  g.rotation.z = Math.PI / 2 - .12; g.position.x = -1.55; g.scale.setScalar(1.3); const w = new THREE.Group(); w.add(g);
  w.userData.tick = t => { const k = .5 + .5 * Math.sin(t * 4); plaM.emissiveIntensity = .25 + .55 * k * clamp(t / .8); fuego.material.opacity = .35 * k * clamp(t / .8); };
  return w; }
export function mataAji(o = {}) { const g = new THREE.Group(); const verde = M.std('#3c7d33', .6), tallo = M.std('#4e7a2e', .7);
  g.add(mesh(new THREE.CylinderGeometry(.6, .45, .7, 20), M.std('#b85a33', .8), 0, .35, 0)); g.add(mesh(new THREE.CylinderGeometry(.56, .56, .05, 20), M.std('#3a2618', .9), 0, .68, 0));
  const ramas = []; [[0, 1.6, 0, 0], [-.5, 1.3, .2, .6], [.55, 1.4, -.1, -.6], [.2, 1.9, .3, -.3], [-.3, 1.95, -.25, .35]].forEach(([x, y, z, r], i) => { const rm = mesh(new THREE.CylinderGeometry(.03, .045, 1.2, 6), tallo, x * .5, .7 + (y - .7) / 2, z * .5); rm.rotation.z = r * .6; g.add(rm);
    for (let j = 0; j < 4; j++) { const h = hoja(i % 2 ? '#3c7d33' : '#4f9a3d', .55); h.position.set(x + Math.sin(j * 1.7) * .35, y + Math.cos(j * 2.1) * .2, z + Math.cos(j * 1.3) * .3); h.rotation.set(Math.sin(j) * .6, j * 1.4, Math.PI / 2 + Math.sin(j * 3) * .8); g.add(h); } });
  const ajis = [[-.5, 1.15, .45, false], [.45, 1.2, .4, false], [.05, 1.45, .55, true], [-.15, 1.0, -.3, false], [.6, 1.65, .1, true]].map(([x, y, z, v]) => { const a = aji({ largo: .8, r: .12, verde: v, curva: .15 }); a.position.set(x, y, z); a.rotation.z = Math.sin(x * 5) * .2; g.add(a); return a; });
  [[-.2, 1.75, .5], [.35, 1.85, .45], [-.6, 1.6, .2]].forEach(([x, y, z]) => { const f = manzanilla(.22); f.position.set(x, y, z); g.add(f); });
  g.userData.tick = t => { ajis.forEach((a, i) => a.rotation.z = Math.sin(t * 1.6 + i) * .08); }; return g; }
export function vasoLeche() { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.38, .32, 1.1, 28, 1, true), M.vidrio(), 0, .55, 0)); g.add(mesh(new THREE.CylinderGeometry(.35, .3, .82, 28), M.std('#fbfaf4', .35), 0, .43, 0)); g.add(mesh(new THREE.CylinderGeometry(.33, .33, .02, 28), M.std('#ffffff', .2), 0, .85, 0)); return g; }
// pájaro posado en una rama picoteando un ají que cuelga (gancho / dato)
export function pajaroAji(o = {}) { const g = new THREE.Group(); const rama = mesh(new THREE.CylinderGeometry(.07, .1, 3.4, 10), M.std('#6b4a2e', .8), 0, 0, 0); rama.rotation.z = Math.PI / 2 + .06; g.add(rama);
  for (let j = 0; j < 6; j++) { const h = hoja(j % 2 ? '#3c7d33' : '#4f9a3d', .6); h.position.set(-1.5 + j * .62, .12 + Math.sin(j * 2) * .1, -.15 + (j % 3) * .12); h.rotation.set(.4, j, Math.PI / 2 + Math.sin(j * 2.2) * .9); g.add(h); }
  const piv = new THREE.Group(); piv.position.set(.85, -.05, 0); g.add(piv); const a = aji({ largo: 1.5, r: .23, curva: .25 }); a.position.y = -.25; piv.add(a);
  const b = pajaro(o); b.scale.setScalar(.95); b.position.set(-.25, .55, 0); g.add(b);
  g.userData.tick = t => { const per = 1.25, ph = (t % per) / per; const pk = ph < .25 ? Math.sin(ph / .25 * Math.PI) : 0; animPajaro(b, t, { pico: pk, aletea: ph > .55 && ph < .7 ? 1 : 0 });
    const kk = Math.floor(t / per); const dt = t - kk * per - per * .12; piv.rotation.z = Math.sin(t * 1.4) * .05 + (dt > 0 ? Math.sin(dt * 9) * Math.exp(-dt * 3) * .22 : 0); b.rotation.y = -.25 + Math.sin(t * .8) * .1; };
  g.userData.pajaro = b; return g; }
// pájaro que vuela soltando semillas que caen al piso y germinan (dispersión de semillas)
export function pajaroVuela(o = {}) { const g = new THREE.Group(); const suelo = mesh(new THREE.CylinderGeometry(2.1, 2.1, .12, 40), M.std('#4a3423', .95), 0, -1.45, 0); g.add(suelo); g.add(mesh(new THREE.CylinderGeometry(2.12, 2.12, .03, 40), M.std('#5f8f3a', .8), 0, -1.38, 0));
  const ma = mataAji(); ma.scale.setScalar(.55); ma.position.set(-1.5, -1.4, -.7); g.add(ma);
  const b = pajaro(o); b.scale.setScalar(.75); g.add(b);
  const semM = M.std('#f3dc8a', .5), verde = M.std('#5aa63f', .6); const T0 = o.t0 ?? .3, VEL = 1.25;
  const sems = [0, 1, 2, 3].map(i => { const s = mesh(new THREE.SphereGeometry(.09, 10, 8), semM); s.scale.set(1, .6, 1); g.add(s); const br = new THREE.Group(); const tl = mesh(new THREE.CylinderGeometry(.025, .03, .5, 6), verde, 0, .25, 0); br.add(tl); [-1, 1].forEach(k => { const h = hoja('#5aa63f', .32); h.position.set(k * .12, .5, 0); h.rotation.z = -k * 1.0; br.add(h); }); g.add(br); return { s, br, td: T0 + .55 + i * .55 }; });
  const px = t => -2.4 + (t - T0) * VEL, py = t => .55 + Math.sin(t * 2.2) * .15;
  g.userData.tick = t => { b.visible = t >= T0 - .05; b.position.set(px(t), py(t), .2); b.rotation.y = 0; b.rotation.z = Math.sin(t * 3) * .05; animPajaro(b, t, { vuela: true }); ma.userData.tick(t);
    sems.forEach(({ s, br, td }) => { const u = t - td; const x0 = px(td) - .2; s.visible = u > 0; const yF = py(td) - .3 - 4.9 * u * u; const land = -1.36; s.position.set(x0, Math.max(land, yF), .2); const tl = u > 0 && yF <= land ? u - Math.sqrt((py(td) - .3 - land) / 4.9) : -1;
      br.position.set(x0, land, .2); br.scale.setScalar(tl > .1 ? back(clamp((tl - .1) / .6)) : .001); if (tl > .1) s.visible = false; }); };
  return g; }

// ---------------- FRASCO REUTILIZADO (segunda vida del vidrio) ----------------
export function frascoVacio(o = {}) { const g = new THREE.Group(); const r = .95, h = 1.7; const ar = AROMAS[o.aroma || 'lavanda'];
  const vid = mesh(new THREE.CylinderGeometry(r, r, h, 6, 1, true), M.vidrio(), 0, h / 2 + .05, 0); vid.rotation.y = Math.PI / 6; vid.castShadow = false; g.add(vid);
  const base = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, .12, 6), M.vidrio(), 0, .1, 0); base.rotation.y = Math.PI / 6; g.add(base);
  const aro = mesh(new THREE.TorusGeometry(r * .98, .03, 6, 6), M.vidrio(), 0, h + .05, 0); aro.rotation.x = Math.PI / 2; aro.rotation.z = Math.PI / 6; g.add(aro);
  const ap = r * Math.cos(Math.PI / 6); const et = canvasTex(512, 200, (c, w, hh) => { c.fillStyle = ar.banda; rr(c, 0, 0, w, hh, 26); c.fill(); c.fillStyle = ar.tinta; c.textAlign = 'center'; c.font = '700 96px P'; c.fillText('EcoVital', w / 2, 132); });
  const etq = new THREE.Mesh(new THREE.PlaneGeometry(r * .98, r * .38), new THREE.MeshStandardMaterial({ map: et, roughness: .7, transparent: true })); etq.position.set(0, .42, ap + .012); g.add(etq);
  if (o.agua) { const ag = mesh(new THREE.CylinderGeometry(r * .93, r * .93, h * .62, 6), new THREE.MeshPhysicalMaterial({ color: col('#9fd8ff'), roughness: .05, transparent: true, opacity: .32, envMap: ENV, depthWrite: false }), 0, h * .31 + .14, 0); ag.rotation.y = Math.PI / 6; g.add(ag); }
  g.userData = { h, r }; return g; }
export function frascoReuso(modo = 'flores', o = {}) { const w = new THREE.Group(); const f = frascoVacio({ aroma: o.aroma, agua: modo !== 'aretes' }); f.position.y = -1.2; w.add(f); const H = f.userData.h; const ticks = [];
  if (modo === 'aretes') { const oroM = M.oro(), perla = new THREE.MeshPhysicalMaterial({ color: col('#fbf6ee'), roughness: .2, clearcoat: 1, envMap: ENV, envMapIntensity: 1.2 });
    const tapa = mesh(new THREE.CylinderGeometry(1.0, 1.0, .42, 6), oroM, 1.45, -1.0, .5); tapa.rotation.z = 1.3; tapa.rotation.y = .4; w.add(tapa);
    const items = []; for (let i = 0; i < 7; i++) { let m; if (i % 3 === 0) { m = mesh(new THREE.TorusGeometry(.22, .05, 10, 24), oroM); } else if (i % 3 === 1) { m = mesh(new THREE.SphereGeometry(.14, 14, 12), perla); } else { m = mesh(rbox(.5, .1, .12, .04), M.std(['#e76f9a', '#3ee6b3', '#f2c14e'][i % 3], .4)); } const by = -1.2 + .35 + (i % 4) * .22; m.userData = { x: Math.sin(i * 2.2) * .45, z: Math.cos(i * 2.2) * .35, by, d: .1 + i * .12, rot: i }; w.add(m); items.push(m); }
    ticks.push(t => items.forEach(m => { const u = m.userData; const k = eout(win(t, u.d, u.d + .5)); m.position.set(u.x * (1 - .2 * (1 - k)), lerp(1.6, u.by, k) + (k >= 1 ? 0 : Math.sin(k * Math.PI) * .2), u.z); m.rotation.set(u.rot + t * (1 - k) * 4, u.rot * 2, k * .4); })); }
  if (modo === 'flores') { const lv = lavanda(6); lv.scale.setScalar(1.15); lv.position.y = -1.2 + .2; w.add(lv); for (let i = 0; i < 3; i++) { const fl = new THREE.Group(); fl.add(mesh(new THREE.CylinderGeometry(.025, .025, 2.0, 6), M.std('#5f8f4e', .7), 0, 1.0, 0)); const m = manzanilla(.75); m.position.y = 2.05; m.rotation.x = -.3; fl.add(m); fl.position.set((i - 1) * .35, -1.2 + .2, .2); fl.rotation.z = (i - 1) * .28; w.add(fl); ticks.push(t => fl.rotation.z = (i - 1) * .28 + Math.sin(t * 1.5 + i) * .04); } }
  if (modo === 'esqueje') { const tallo = M.std('#4f8f3a', .6); const y0 = -1.2 + .25; w.add(mesh(new THREE.CylinderGeometry(.045, .05, 2.6, 8), tallo, 0, y0 + 1.3, 0)); for (let j = 0; j < 4; j++) { const h = hoja(j % 2 ? '#3c8d3f' : '#5aae4a', .75); h.position.set(Math.sin(j * 2) * .25, y0 + 2.2 + j * .22, Math.cos(j * 2) * .15); h.rotation.set(.3, j * 1.6, Math.PI / 2 + (j % 2 ? .8 : -.8)); w.add(h); }
    const rM = M.std('#f4efe2', .6); const raices = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * .2, -.25, Math.sin(a) * .15), new THREE.Vector3(Math.cos(a) * .42, -.5 - (i % 3) * .08, Math.sin(a) * .3), new THREE.Vector3(Math.cos(a + .4) * .55, -.72 - (i % 2) * .1, Math.sin(a + .4) * .4)]);
      const rz = mesh(new THREE.TubeGeometry(c, 20, .022, 5), rM, 0, y0 + 1.0, 0); w.add(rz); raices.push(rz); }
    const crece = o.crece ?? .5, dur = o.durCrece ?? 2.2; ticks.push(t => raices.forEach((rz, i) => { const k = eout(win(t, crece + i * .07, crece + i * .07 + dur)); rz.scale.set(.15 + .85 * k, .05 + .95 * k, .15 + .85 * k); rz.visible = k > .01; })); }
  w.userData.tick = t => ticks.forEach(f => f(t)); return w; }
export function caneca(o = {}) { const w = new THREE.Group(); const gris = M.std('#5b6270', .45, .5); const b = mesh(new THREE.CylinderGeometry(1.0, .8, 2.0, 28, 1, true), gris, 0, -.4, 0); b.material.side = THREE.DoubleSide; w.add(b); w.add(mesh(new THREE.CylinderGeometry(.8, .8, .05, 28), gris, 0, -1.4, 0));
  [-1, 1].forEach(s => { const a = mesh(new THREE.TorusGeometry(.18, .04, 8, 16, Math.PI), gris, s * .98, .45, 0); a.rotation.y = s * Math.PI / 2; w.add(a); });
  const tapa = new THREE.Group(); tapa.position.set(-1.0, .62, 0); w.add(tapa); tapa.add(mesh(new THREE.CylinderGeometry(1.06, 1.06, .12, 28), M.std('#6b7383', .4, .5), 1.0, 0, 0));
  const fr = frasco({ aroma: o.aroma }); fr.scale.setScalar(.55); w.add(fr); const x = glow('#ff3b3b', 3, 0); x.position.set(0, .8, .8); w.add(x);
  w.userData.tick = t => { const k = eout(win(t, .2, .8)); fr.position.set(0, lerp(2.4, -.3, k) + (k >= 1 ? Math.abs(Math.sin(t * 3)) * .12 : 0), .1); fr.rotation.z = (1 - k) * 2; animFrasco(fr, t, { expr: 'sorpresa', brazosArriba: k >= 1 }); tapa.rotation.z = -1.6 + 1.6 * 0; tapa.rotation.z = -lerp(1.7, 1.5, Math.sin(t * 2) * .5 + .5); x.material.opacity = .35 * win(t, .8, 1.1); };
  return w; }
Object.assign(OBJETOS, {
  pajaro: p => { const b = pajaro(p); b.userData.tick = t => animPajaro(b, t, { aletea: (t % 2) < .4 ? 1 : 0 }); return b; },
  pajaroAji: p => pajaroAji(p), pajaroVuela: p => pajaroVuela(p), aji: p => { const a = aji(p); a.position.y = .9; a.rotation.z = -.15; const g = new THREE.Group(); g.add(a); g.position.y = 0; const w = new THREE.Group(); w.add(g); w.position.y = (p.alzar || 0); return w; },
  ajiVerde: p => { const a = aji({ ...p, verde: true }); a.position.y = .9; const w = new THREE.Group(); w.add(a); return w; }, ajiCorte: p => ajiCorte(p),
  mataAji: p => { const m = mataAji(p); m.scale.setScalar(p.escalaMata || 1); m.position.y = -1.3 + (p.alzar || 0); const w = new THREE.Group(); w.add(m); w.userData.tick = t => m.userData.tick(t); return w; },
  vasoLeche: () => vasoLeche(), frascoAretes: p => frascoReuso('aretes', p), frascoFlores: p => frascoReuso('flores', p), frascoEsqueje: p => frascoReuso('esqueje', p), caneca: p => caneca(p) });

// ---------------- TREN (cierre de promo "llega en tren a tu estación") ----------------
export function trenJuguete(color = '#9be15d') {
  const g = new THREE.Group(); const cA = M.std(color, .35, .25), neg = M.std('#1d1f24', .5, .4), oro = M.oro(), crema = M.std('#f4ead7', .5); const ruedas = [];
  const rueda = (par, x, r = .3) => [-1, 1].forEach(s => { const w = mesh(new THREE.CylinderGeometry(r, r, .14, 22), neg, x, r, s * .56); w.rotation.x = Math.PI / 2; const aro = mesh(new THREE.TorusGeometry(r * .62, .04, 6, 18), oro, 0, s * .08, 0); aro.rotation.x = Math.PI / 2; w.add(aro); const rayo = mesh(new THREE.BoxGeometry(r * 1.3, .03, .06), oro, 0, s * .08, 0); w.add(rayo); par.add(w); ruedas.push({ w, r }); });
  const loco = new THREE.Group(); g.add(loco);
  loco.add(mesh(rbox(3.1, .26, 1.15, .06), neg, .1, .62, 0));
  const cald = mesh(new THREE.CylinderGeometry(.5, .5, 1.9, 28), cA, .62, 1.22, 0); cald.rotation.z = Math.PI / 2; loco.add(cald);
  [.0, .55, 1.1].forEach(x => { const fr = mesh(new THREE.TorusGeometry(.5, .035, 8, 28), oro, x + .1, 1.22, 0); fr.rotation.y = Math.PI / 2; loco.add(fr); });
  loco.add(mesh(new THREE.CylinderGeometry(.5, .5, .08, 28), neg, 1.58, 1.22, 0)).children.at(-1).rotation.z = Math.PI / 2;
  loco.add(mesh(rbox(1.15, 1.35, 1.2, .1), cA, -.85, 1.42, 0)); loco.add(mesh(rbox(1.4, .14, 1.4, .05), neg, -.85, 2.14, 0));
  const vent = M.std('#20304a', .1, .3, '#ffd98a'); vent.emissiveIntensity = .5; [-1, 1].forEach(s => loco.add(mesh(rbox(.7, .5, .04, .05), vent, -.85, 1.62, s * .6)));
  const chim = mesh(new THREE.CylinderGeometry(.2, .14, .62, 16), neg, 1.2, 1.95, 0); loco.add(chim); loco.add(mesh(new THREE.CylinderGeometry(.27, .22, .12, 16), oro, 1.2, 2.28, 0));
  loco.add(mesh(new THREE.SphereGeometry(.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), oro, .4, 1.68, 0));
  const faro = mesh(new THREE.CylinderGeometry(.14, .14, .14, 16), M.std('#fff6c8', .2, 0, '#ffe08a'), 1.66, 1.55, 0); faro.rotation.z = Math.PI / 2; loco.add(faro); const fg = glow('#ffe7a0', 1.6, .7); fg.position.set(1.8, 1.55, 0); loco.add(fg);
  const quita = mesh(new THREE.ConeGeometry(.55, .5, 4), M.std('#c8323a', .4), 1.75, .45, 0); quita.rotation.z = -Math.PI / 2; quita.rotation.x = Math.PI / 4; quita.scale.set(1, .7, 1); loco.add(quita);
  rueda(loco, -.8, .36); rueda(loco, .2, .3); rueda(loco, 1.05, .3);
  const vagon = (x, c2) => { const v = new THREE.Group(); v.position.x = x; g.add(v); v.add(mesh(rbox(2.4, .22, 1.15, .05), neg, 0, .6, 0)); const m2 = M.std(c2, .45);
    v.add(mesh(rbox(2.4, .62, .1, .04), m2, 0, 1.0, .55)); v.add(mesh(rbox(2.4, .62, .1, .04), m2, 0, 1.0, -.55)); v.add(mesh(rbox(.1, .62, 1.1, .04), m2, 1.15, 1.0, 0)); v.add(mesh(rbox(.1, .62, 1.1, .04), m2, -1.15, 1.0, 0)); v.add(mesh(new THREE.BoxGeometry(2.4, .06, .12), oro, 0, 1.32, .56));
    v.add(mesh(new THREE.BoxGeometry(.5, .1, .14), neg, 1.4, .6, 0)); rueda(v, -.75, .28); rueda(v, .75, .28); return v; };
  const v1 = vagon(-2.95, '#f2c14e'); const lv = lavanda(5); lv.scale.setScalar(.5); lv.position.set(-.5, .7, 0); v1.add(lv); const lv2 = lavanda(5); lv2.scale.setScalar(.5); lv2.position.set(.5, .7, 0); v1.add(lv2);
  const v2 = vagon(-5.65, '#f4ead7');
  g.userData = { loco, v1, v2, ruedas, chimenea: chim }; return g; }
def('tren', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 70, bg: '#f2a46e' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false; E.motas.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(140, 60), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a7fd6'); gr.addColorStop(.45, '#9fb6e8'); gr.addColorStop(.75, '#ffc79a'); gr.addColorStop(1, '#ffdcae'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 18, -45); sc.add(cielo); const sol = glow('#fff1c4', 14, .9); sol.position.set(12, 9, -44); sc.add(sol);
  const nubes = []; for (let i = 0; i < 7; i++) { const n = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: 1, emissive: col('#ffe8d0'), emissiveIntensity: .35 }); [[0, 0, 1.4], [1.3, .2, 1.1], [-1.3, .1, 1.0], [.5, .8, 1.0]].forEach(([x, y, r]) => n.add(mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, 0))); n.scale.set(1, .6, .6); n.position.set(-30 + i * 10, 13 + (i % 3) * 2.5, -38); sc.add(n); nubes.push(n); }
  const pasto = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#5f9a3e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { c.fillStyle = ['#6fae47', '#548c36', '#7dbb52', '#4f8233'][i % 4]; c.fillRect((i * 97) % w, (i * 53) % h, 3, 7); } }); pasto.wrapS = pasto.wrapT = THREE.RepeatWrapping; pasto.repeat.set(18, 14);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(160, 110), new THREE.MeshStandardMaterial({ map: pasto, roughness: .95 })); suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; sc.add(suelo);
  [[-28, -34, 14, '#4f8a3a'], [-8, -40, 18, '#5c9a43'], [14, -36, 15, '#4a8236'], [32, -42, 17, '#3f7a33'], [-40, -42, 16, '#558f3e'], [2, -30, 9, '#6aa84b']].forEach(([x, z, r, c]) => { const m = mesh(new THREE.SphereGeometry(r, 28, 16), M.std(c, .95), x, -r * .62, z); m.scale.y = .55; sc.add(m); });
  for (let i = 0; i < 22; i++) { const x = -26 + (i * 41 % 52), z = -6 - (i * 23 % 16); if (Math.abs(z + 1.7) < 1.5) continue; const tr = new THREE.Group(); tr.add(mesh(new THREE.CylinderGeometry(.12, .16, .9, 8), M.std('#6b4a2e', .8), 0, .45, 0)); tr.add(mesh(new THREE.ConeGeometry(.8, 1.9, 8), M.std(['#2f6b2f', '#3d7d36', '#2a5f2c'][i % 3], .8), 0, 1.7, 0)); tr.add(mesh(new THREE.ConeGeometry(.62, 1.4, 8), M.std(['#3d7d36', '#4a8f3e', '#2f6b2f'][i % 3], .8), 0, 2.45, 0)); tr.scale.setScalar(.8 + (i % 4) * .2); tr.position.set(x, 0, z); sc.add(tr); }
  // vía: balasto, durmientes (instanciados) y rieles
  sc.add(mesh(new THREE.BoxGeometry(90, .1, 1.9), M.std('#8c7b6a', .95), -20, .05, 0));
  const dur = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .1, 1.55), M.std('#6a4a32', .85), 160); const dm = new THREE.Object3D(); for (let i = 0; i < 160; i++) { dm.position.set(-64 + i * .55, .13, 0); dm.updateMatrix(); dur.setMatrixAt(i, dm.matrix); } dur.receiveShadow = true; sc.add(dur);
  [-1, 1].forEach(s => sc.add(mesh(new THREE.BoxGeometry(90, .09, .07), M.std('#b8bec8', .3, .9), -20, .22, s * .52)));
  // estación (detrás de la vía): andén, techo del color de acento, letrero 📍 y farol
  const est = new THREE.Group(); est.position.set(.6, 0, -2.0); sc.add(est);
  est.add(mesh(rbox(7.5, .55, 1.8, .05), M.std('#d9c7a8', .8), 0, .27, 0)); est.add(mesh(new THREE.BoxGeometry(7.5, .03, .14), M.std('#f2c14e', .5), 0, .56, .86));
  est.add(mesh(rbox(5.6, 2.6, .2, .05), M.std('#f1e3cc', .85), 0, 1.85, -.75)); [-1.8, 0, 1.8].forEach(x => { est.add(mesh(rbox(.9, 1.1, .05, .04), M.std('#2c3e5a', .2, .3, '#ffd98a'), x, 2.0, -.63)); });
  const techoM = M.std(PAL.acento, .45); est.add(mesh(rbox(7.9, .18, 2.4, .06), techoM, 0, 3.35, .1)); [-3.4, 3.4].forEach(x => est.add(mesh(new THREE.CylinderGeometry(.07, .07, 2.8, 10), M.std('#3a3f4a', .4, .6), x, 1.95, .75)));
  const lugar = p.lugar || 'TU CASA'; const letrero = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#14233d'; rr(c, 6, 6, w - 12, h - 12, 40); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; rr(c, 14, 14, w - 28, h - 28, 34); c.stroke(); c.fillStyle = '#ffffff'; c.font = '800 112px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('📍 ' + lugar, w / 2, h / 2 + 6); });
  const ltr = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), new THREE.MeshBasicMaterial({ map: letrero, toneMapped: false })); ltr.position.set(0, 2.85, 1.12); est.add(ltr); [-1.2, 1.2].forEach(x => est.add(mesh(new THREE.CylinderGeometry(.015, .015, .35, 6), M.std('#333', .4), x, 3.25, 1.12)));
  const banca = new THREE.Group(); banca.position.set(-2.5, .55, .2); est.add(banca); banca.add(mesh(rbox(1.4, .08, .45, .03), M.std('#8a5a36', .6), 0, .45, 0)); banca.add(mesh(rbox(1.4, .4, .06, .03), M.std('#8a5a36', .6), 0, .7, -.2)); [-.6, .6].forEach(x => banca.add(mesh(new THREE.BoxGeometry(.06, .45, .4), M.std('#333', .4, .6), x, .22, 0)));
  const reloj = mesh(new THREE.CylinderGeometry(.32, .32, .08, 24), M.std('#ffffff', .4), 2.6, 2.75, 1.2); reloj.rotation.x = Math.PI / 2; est.add(reloj);
  // tren
  const tr = trenJuguete(PAL.acento); sc.add(tr); const T = tr.userData;
  const cj = cajaEnvio({}); cj.scale.setScalar(.36); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.position.set(-.5, .7, 0); T.v2.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.4); sc.add(fr);
  const humo = []; for (let i = 0; i < 18; i++) { const s = glow('#ffffff', 1, 0); s.material.blending = THREE.NormalBlending; sc.add(s); humo.push(s); }
  const vapor = []; for (let i = 0; i < 10; i++) { const s = glow('#ffffff', 1, 0); s.material.blending = THREE.NormalBlending; sc.add(s); vapor.push(s); }
  const chis = []; for (let i = 0; i < 22; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / 22 * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1480, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const X_FIN = (p.paraEn ?? .25) + 5.65, DIST = 22;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tS = d * (p.llega ?? .44);
    const kM = clamp(t / tS); const xL = (t < tS ? X_FIN - DIST * Math.pow(1 - kM, 2) : X_FIN + Math.sin((t - tS) * 9) * Math.exp(-(t - tS) * 5) * .08); tr.position.x = xL;
    T.ruedas.forEach(({ w, r }) => w.rotation.y = -(xL + DIST) / r); const vel = t < tS ? 2 * DIST * (1 - kM) / tS : 0;
    T.loco.position.y = Math.abs(Math.sin(t * 14)) * .02 * clamp(vel / 4); T.v1.position.y = Math.abs(Math.sin(t * 14 + 1)) * .02 * clamp(vel / 4); T.v2.position.y = Math.abs(Math.sin(t * 14 + 2)) * .02 * clamp(vel / 4);
    nubes.forEach((n, i) => n.position.x = -30 + i * 10 + t * .25);
    // humo de la chimenea (más seguido cuando va rápido) + vapor al frenar
    humo.forEach((s, i) => { const per = .16 * 18; const tb = Math.floor((t - i * .16) / per) * per + i * .16; const age = t - tb; if (tb < 0 || tb > tS + .6 || age > 2.2) { s.material.opacity = 0; return; } const xb = (tb < tS ? X_FIN - DIST * Math.pow(1 - clamp(tb / tS), 2) : X_FIN) + 1.2; s.position.set(xb - age * .5, 2.4 + age * 1.3, age * .25); s.scale.setScalar(.45 + age * 1.1); s.material.opacity = .55 * clamp(1 - age / 2.2) * clamp(age / .1); s.material.color.set(age < .3 ? '#ffffff' : '#e9e4dc'); });
    vapor.forEach((s, i) => { const age = t - tS - i * .03; if (age < 0 || age > 1.6) { s.material.opacity = 0; return; } const xw = X_FIN - .8 + (i % 5) * .5 - (i > 4 ? 3 : 0); s.position.set(xw + (i % 2 ? 1 : -1) * age * .6, .35 + age * .7, .9 + age * .5); s.scale.setScalar(.4 + age * 1.3); s.material.opacity = .5 * clamp(1 - age / 1.6); });
    // frasco: viaja en el último vagón junto a la caja y salta al pasto frente a la cámara
    const tJ = tS + .45, kJ = win(t, tJ, tJ + .75); const xv = xL - 5.65; if (t < tJ) { fr.position.set(xv + .45, .72 + T.v2.position.y, 0); fr.rotation.y = -.5; fr.scale.setScalar(.4); }
    else { const k = eout(kJ); fr.position.set(lerp(xv + .45, xv + .2, k), lerp(.72, 0, k) + Math.sin(kJ * Math.PI) * 1.3, lerp(0, 2.3, k)); fr.scale.setScalar(lerp(.4, .55, k)); fr.rotation.y = lerp(-.5, 0, k) + (kJ < 1 ? kJ * Math.PI * 2 : Math.sin(t * 2) * .12); }
    animFrasco(fr, t, { expr: t > tS ? 'feliz' : 'sorpresa', saluda: t > tJ + .8, brazosArriba: t > tJ + .55 && t < tJ + .8, hablar: .12 });
    const tc = t - tJ - .7; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(fr.position.x + Math.cos(u.a) * r, .9 + Math.sin(u.a) * r * .8 + tc * .3, 2.6); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: sigue a la locomotora que llega y termina en el último vagón y el frasco
    const kc = ease(win(t, tS * .35, tS + .5)); const xF = X_FIN - 5.45; const lookX = lerp(xL + .6, xF, kc);
    cam.position.set(lookX + lerp(1.8, .35, kc), lerp(1.5, 2.3, kc), lerp(8.0, 10.6, kc) + (t > tJ ? -win(t, tJ, d) * .8 : 0)); cam.lookAt(lookX, lerp(1.4, 1.55, kc), lerp(0, .6, kc));
    if (t > tS && t < tS + .25) cam.position.y += Math.sin(t * 60) * .03;
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.tren = (st, d, p) => { const tS = d * (p.llega ?? .44); const tJ = tS + .45; return [{ t: st + .02, tipo: 'chucu', d: tS }, { t: st + .25, tipo: 'pito' }, { t: st + tS - .1, tipo: 'whoosh' }, { t: st + tS + .05, tipo: 'golpe' }, { t: st + tJ, tipo: 'pop' }, { t: st + tJ + .75, tipo: 'golpe' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .76), tipo: 'pop' }] : [])]; };

// ---------------- NOTICIERO (formato "ÚLTIMA HORA": set de noticias con presentador, pantalla y cintillo) ----------------
// p = {titular (html), etiqueta ('ÚLTIMA HORA'), ticker (texto que corre abajo), hora ('10:00'), pantalla (OBJETOS en la pantalla de atrás), escalaPantalla,
//      persona {...}, accion ('hablar'), frasco:true (frasco en el escritorio; con cierre:true salta y saluda), aroma, sticker, stickerY, stickerT, enfoque:'pantalla'}
def('noticiero', (p) => {
  const E = estudio({ fogNear: 18, fogFar: 44, bg: '#070b16', halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.position.set(-2, 4, -8);
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(22, 9), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 420, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1a3a'); gr.addColorStop(1, '#16306a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 46; i++) { const bw = 14 + rnd() * 30, bh = 60 + rnd() * 220, x = i * 23 - 10; c.fillStyle = '#0a1430'; c.fillRect(x, h - bh, bw, bh); for (let y = h - bh + 8; y < h - 6; y += 12) for (let xx = x + 4; xx < x + bw - 4; xx += 8) if (rnd() > .55) { c.fillStyle = rnd() > .85 ? '#9fd8ff' : '#ffd98a'; c.globalAlpha = .5 + rnd() * .5; c.fillRect(xx, y, 4, 5); c.globalAlpha = 1; } } }), fog: false }));
  fondo.position.set(0, 4.2, -7.5); sc.add(fondo);
  [-1, 1].forEach(s => { const col2 = mesh(rbox(.5, 9, .5, .1), M.std("#121a2e", .4, .6), s * 6.6, 4.5, -6); sc.add(col2); const ln = mesh(new THREE.BoxGeometry(.06, 8.6, .06), M.neon(PAL.acento), s * 6.6 + (s > 0 ? -.27 : .27), 4.5, -5.74); sc.add(ln); });
  sc.add(mesh(new THREE.BoxGeometry(14, .06, .06), M.neon(PAL.acento), 0, .02, 1.95));
  // pantalla grande con objeto 3D flotando
  const pant = new THREE.Group(); pant.position.set(1.5, 3.7, -2.6); pant.rotation.y = -.18; pant.scale.setScalar(.9); sc.add(pant);
  pant.add(mesh(rbox(3.4, 2.3, .16, .06), M.std('#0d1220', .3, .5), 0, 0, -.05));
  const pTex = canvasTex(512, 340, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .6); gr.addColorStop(0, PAL.acento); gr.addColorStop(1, '#0b1430'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalAlpha = .12; c.fillStyle = '#fff'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2); });
  pant.add(new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.1), new THREE.MeshBasicMaterial({ map: pTex, toneMapped: false })).translateZ(.04));
  let obP = null; if (p.pantalla && OBJETOS[p.pantalla]) { obP = OBJETOS[p.pantalla](p); obP.scale.setScalar(p.escalaPantalla ?? .42); obP.position.set(0, -.05, .55); pant.add(obP); }
  // escritorio con logo
  const desk = new THREE.Group(); desk.position.set(0, 0, .75); sc.add(desk);
  desk.add(mesh(rbox(4.6, 1.2, 1.3, .12), M.std('#141c30', .35, .5), 0, .6, 0)); desk.add(mesh(rbox(4.9, .1, 1.55, .04), M.std('#eef1f6', .15, .1), 0, 1.22, -.02));
  const logo = canvasTex(1024, 220, (c, w, h) => { c.fillStyle = '#0d1424'; c.fillRect(0, 0, w, h); c.fillStyle = PAL.acento; c.fillRect(0, h - 18, w, 18); c.fillStyle = '#fff'; c.font = '900 104px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.logo || 'NOTICIAS 🌿', w / 2, h / 2 - 6); });
  desk.add(new THREE.Mesh(new THREE.PlaneGeometry(3.9, .84), new THREE.MeshBasicMaterial({ map: logo, toneMapped: false })).translateY(.66).translateZ(.66));
  const mic = new THREE.Group(); mic.position.set(-.55, 1.27, .15); desk.add(mic); mic.add(mesh(new THREE.CylinderGeometry(.1, .12, .05, 12), M.std('#222', .4, .6))); const brz = mesh(new THREE.CylinderGeometry(.018, .018, .5, 6), M.std('#333', .4, .6), 0, .25, 0); brz.rotation.x = -.5; mic.add(brz); mic.add(mesh(new THREE.SphereGeometry(.07, 10, 10), M.std('#111', .5), 0, .45, .13));
  const pape = mesh(rbox(.7, .03, .5, .01), M.std('#fbfbf7', .7), .9, 1.29, .1); pape.rotation.y = .2; desk.add(pape);
  const pe = persona(p.persona || { tono: 3, peinado: 'largo', ropa: '#1d3557' }); pe.position.set(p.anclaX ?? -.7, .05, -.35); pe.rotation.y = .12; sc.add(pe);
  let fr = null; if (p.frasco) { fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.34); fr.position.set(.75, 1.27, .9); fr.rotation.y = -.3; sc.add(fr); }
  const chis = []; if (p.cierre) for (let i = 0; i < 26; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .22, 0); s.userData = { a: i / 26 * Math.PI * 2, v: .6 + (i % 5) * .2 }; sc.add(s); chis.push(s); }
  // capa HTML: EN VIVO, cintillo (lower third) y ticker
  const vivo = el('div', 'nvVivo', cp, '<i></i>EN VIVO'); const lt = el('div', 'nvLt', cp); const et = el('div', 'nvEt', lt, p.etiqueta || 'ÚLTIMA HORA'); const bar = el('div', 'nvBar', lt, p.titular || '');
  const tk = el('div', 'nvTk', cp); el('div', 'nvHora', tk, p.hora || '10:00'); const tkTxt = (p.ticker || 'Envíos a toda Colombia · Pagas al recibir').trim(); const tkt = el('div', 'nvTxt', tk, (tkTxt + '   •   ').repeat(4));
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1330, cls: 'grande', rot: -5 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const foc = p.enfoque === 'pantalla';
    camara(cam, t, 0, d, foc ? [1.3, 3.2, 11.5] : [.5, 2.7, 13.4], foc ? [1.4, 3.3, 9.2] : [.2, 2.6, 11.6], foc ? [1.1, 2.9, -1] : [.3, 2.15, 0]);
    if (t < .3) cam.position.x += (1 - t / .3) * .6;
    animPersona(pe, t, { accion: p.accion || 'hablar', k: eout(win(t, 0, .5)), hablar: p.hablar ?? .7 }); pe.userData.cuerpo.position.y += .0;
    if (obP) { obP.userData.tick?.(t); obP.rotation.y = Math.sin(t * .8) * .4 + (p.giroPantalla ?? 0) * t; obP.scale.setScalar((p.escalaPantalla ?? .42) * back(win(t, .15, .6))); }
    if (fr) { if (p.cierre) { const tj = d * .32; const k = win(t, tj, tj + .6); fr.position.set(lerp(.75, .1, eout(k)), 1.27 + Math.sin(k * Math.PI) * 1.0 + (k >= 1 ? Math.abs(Math.sin(t * 6)) * .12 : 0), lerp(.9, 1.55, eout(k))); fr.scale.setScalar(lerp(.34, .5, eout(k))); fr.rotation.y = k < 1 ? -.3 + k * Math.PI * 2 : Math.sin(t * 2) * .15; animFrasco(fr, t, { expr: 'feliz', saluda: k >= 1, brazosArriba: k > .6 && k < 1, hablar: .1 });
        const tc = t - tj - .5; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.3; s.position.set(fr.position.x + Math.cos(u.a) * r, 1.9 + Math.sin(u.a) * r * .8 + tc * .3, 1.8); s.material.opacity = .85 * clamp(1 - tc / 1.4); }); }
      else animFrasco(fr, t, { expr: 'feliz', hablar: .2 }); }
    vivo.style.opacity = (Math.sin(t * 5) > -.6 ? 1 : .55) * win(t, 0, .2); vivo.querySelector('i').style.opacity = Math.sin(t * 6) > 0 ? 1 : .25;
    const kl = win(t, .15, .5); et.style.transform = `translateX(${(1 - eout(kl)) * -600}px)`; const kb = win(t, .3, .7); bar.style.transform = `translateX(${(1 - eout(kb)) * -1100}px)`; bar.style.opacity = kb;
    tkt.style.transform = `translateX(${-t * 170}px)`; tk.style.opacity = win(t, 0, .25);
    if (st) st.set(win(t, p.stickerT ?? d * .6, (p.stickerT ?? d * .6) + .3)); } };
});
SFX.noticiero = (st, d, p) => [...(p.jingle !== false ? [{ t: st + .02, tipo: 'noticia' }] : []), { t: st + .3, tipo: 'whoosh' }, ...(p.cierre ? [{ t: st + d * .32, tipo: 'whoosh' }, { t: st + d * .32 + .6, tipo: 'pop' }] : []), ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .6), tipo: 'golpe' }] : [])];
const _sfxPajaro = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; return (o === 'pajaroAji' || o === 'pajaroVuela' || o === 'pajaro') ? [.25, 1.3, 2.4].filter(x => x < d - .2).map(x => ({ t: st + x, tipo: 'pio' })) : []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxPajaro(st, d, p)]; });
Object.assign(API, { pajaro, animPajaro, aji, ajiCorte, mataAji, vasoLeche, pajaroAji, pajaroVuela, frascoVacio, frascoReuso, caneca, trenJuguete }); // (2026-12-02)

// ======================= (2026-12-03) MARACUYÁ Y SU FAMILIA (Passifloraceae) + ABEJORRO =======================
// florPasiflora {abre: s (los pétalos se abren en vivo), durAbre, escalaFlor}: 5 sépalos + 5 pétalos blancos, corona de ~90 filamentos con bandas morado/blanco/morado (InstancedMesh),
// columna central (androginóforo) con 5 anteras amarillas colgando y 3 estigmas morados arriba. Mira hacia +z (de frente a la cámara).
export function florPasiflora(p = {}) {
  const g = new THREE.Group(); const flor = new THREE.Group(); g.add(flor);
  const petSh = new THREE.Shape(); petSh.moveTo(0, 0); petSh.quadraticCurveTo(.26, .55, .1, 1.18); petSh.quadraticCurveTo(0, 1.26, -.1, 1.18); petSh.quadraticCurveTo(-.26, .55, 0, 0);
  const petGeo = new THREE.ExtrudeGeometry(petSh, { depth: .02, bevelEnabled: true, bevelSize: .012, bevelThickness: .01, bevelSegments: 1 });
  const piezas = [];
  for (let i = 0; i < 10; i++) { const sep = i % 2 === 0; const piv = new THREE.Group(); piv.rotation.z = i / 10 * Math.PI * 2; flor.add(piv); const inc = new THREE.Group(); piv.add(inc);
    const m = mesh(petGeo, M.std(sep ? '#e7f0dc' : '#fbf9ff', .55), 0, .12, sep ? -.04 : 0); m.scale.set(sep ? .95 : 1.05, sep ? 1 : .96, 1); inc.add(m); if (sep) { const pun = mesh(new THREE.ConeGeometry(.03, .12, 6), M.std('#9cc77c', .6), 0, 1.36, -.04); inc.add(pun); } piezas.push(inc); }
  // corona de filamentos (3 bandas de color instanciadas)
  const NF = 92, seg = [['#4a1460', 0, .22], ['#ffffff', .22, .46], ['#7b2c95', .46, .78]]; const fil = [];
  seg.forEach(([c, a, b]) => { const geo = new THREE.CylinderGeometry(.012, .014, b - a, 5); geo.translate(0, (a + b) / 2, 0); const im = new THREE.InstancedMesh(geo, M.std(c, .5), NF); im.castShadow = true; flor.add(im); fil.push(im); });
  const fm = new THREE.Object3D(); const ponFil = k => { for (let i = 0; i < NF; i++) { const a = i / NF * Math.PI * 2 + (i % 2) * .03; const r0 = .2 + (i % 2) * .03; fm.position.set(Math.cos(a) * r0, Math.sin(a) * r0, .05 + (i % 2) * .02); fm.rotation.set(0, 0, a - Math.PI / 2); fm.rotateX(lerp(1.2, .18 + (i % 3) * .06, k)); const L = (.9 + (i * 37 % 9) / 30) * lerp(.35, 1, k); fm.scale.set(1, L, 1); fm.updateMatrix(); fil.forEach(im => im.setMatrixAt(i, fm.matrix)); } fil.forEach(im => im.instanceMatrix.needsUpdate = true); };
  // centro
  flor.add(mesh(new THREE.CylinderGeometry(.22, .26, .08, 24), M.std('#5a2a6e', .5), 0, 0, .04)).children.at(-1).rotation.x = Math.PI / 2;
  const col1 = mesh(new THREE.CylinderGeometry(.06, .07, .55, 12), M.std('#c9dfb0', .5), 0, 0, .32); col1.rotation.x = Math.PI / 2; flor.add(col1);
  const ovario = mesh(new THREE.SphereGeometry(.11, 16, 12), M.std('#a9cf7d', .45), 0, 0, .62); ovario.scale.set(1, 1, 1.3); flor.add(ovario);
  const anteras = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3; const st = new THREE.Group(); st.position.set(0, 0, .55); st.rotation.z = a; flor.add(st); const f = mesh(new THREE.CylinderGeometry(.018, .018, .32, 6), M.std('#cfe3b8', .5), 0, .16, 0); st.add(f); const an = mesh(new THREE.CapsuleGeometry(.05, .16, 4, 8), M.std('#e9d84a', .45), 0, .34, .02); an.rotation.z = Math.PI / 2; st.add(an); st.rotation.x = .25; anteras.push(an); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 - .5; const sg = new THREE.Group(); sg.position.set(0, 0, .7); sg.rotation.z = a; flor.add(sg); const e = mesh(new THREE.CylinderGeometry(.02, .025, .3, 6), M.std('#6d3a5c', .5), 0, .14, .06); e.rotation.x = -.45; sg.add(e); sg.add(mesh(new THREE.SphereGeometry(.055, 10, 8), M.std('#4a2a3a', .5), 0, .28, .17)); }
  // tallito y hoja
  const tal = mesh(new THREE.CylinderGeometry(.03, .04, 1.4, 8), M.std('#5f8f4e', .7), 0, -.85, -.2); flor.add(tal); const hj = hoja('#4f8f3e', .9); hj.position.set(.45, -1.1, -.25); hj.rotation.z = -.9; flor.add(hj);
  const ab = p.abre, dur = p.durAbre ?? 1.4; const abrir = k => { piezas.forEach((inc, i) => inc.rotation.x = lerp(1.25, .06 + (i % 2) * .04, k)); ponFil(k); anteras.forEach(a => a.scale.setScalar(lerp(.5, 1, k))); };
  abrir(ab === undefined ? 1 : 0); if (p.escalaFlor) flor.scale.setScalar(p.escalaFlor);
  g.userData = { flor, abrir, anteras, tick(t) { if (ab !== undefined) abrir(eout(win(t, ab, ab + dur))); flor.rotation.z = Math.sin(t * .9) * .05; flor.rotation.x = Math.sin(t * .7) * .06; } };
  return g;
}
// abejorro carpintero (Xylocopa): grande, negro y peludo con alas oscuras que baten
export function abejorro(p = {}) {
  const g = new THREE.Group(); const cuerpo = new THREE.Group(); g.add(cuerpo); const neg = M.std('#141418', .85); const brillo = new THREE.MeshStandardMaterial({ color: col('#1a1a2a'), roughness: .25, metalness: .4, envMap: ENV, envMapIntensity: 1.3 });
  const torax = mesh(new THREE.SphereGeometry(.36, 20, 16), neg, 0, 0, 0); cuerpo.add(torax); // pelitos del tórax
  const pel = new THREE.InstancedMesh(new THREE.ConeGeometry(.018, .09, 4), M.std(p.pelo || '#2a2620', .9), 120); const pm = new THREE.Object3D(); for (let i = 0; i < 120; i++) { const u = (i * .618) % 1, v = Math.acos(1 - 2 * ((i + .5) / 120)); const d = new THREE.Vector3(Math.sin(v) * Math.cos(u * 6.283), Math.cos(v), Math.sin(v) * Math.sin(u * 6.283)); pm.position.copy(d).multiplyScalar(.36); pm.lookAt(d.clone().multiplyScalar(2)); pm.rotateX(Math.PI / 2); pm.updateMatrix(); pel.setMatrixAt(i, pm.matrix); } cuerpo.add(pel);
  const abd = mesh(new THREE.SphereGeometry(.42, 22, 16), brillo, -.62, -.08, 0); abd.scale.set(1.35, .95, .95); cuerpo.add(abd);
  const cabeza = mesh(new THREE.SphereGeometry(.24, 18, 14), neg, .42, .02, 0); cuerpo.add(cabeza);
  [-1, 1].forEach(s => { const o = mesh(new THREE.SphereGeometry(.1, 12, 10), M.std('#2b2b38', .15, .3), .5, .08, s * .15); o.scale.set(.7, 1.2, .7); cuerpo.add(o); const b = mesh(new THREE.SphereGeometry(.03, 8, 8), M.neon('#ffffff'), .58, .14, s * .17); cuerpo.add(b);
    const an = mesh(new THREE.CylinderGeometry(.012, .012, .36, 5), neg, .6, .3, s * .09); an.rotation.z = -.7; an.rotation.x = s * .3; cuerpo.add(an); });
  for (let i = 0; i < 3; i++) [-1, 1].forEach(s => { const pa = mesh(new THREE.CylinderGeometry(.018, .012, .42, 5), neg, .1 - i * .16, -.34, s * .2); pa.rotation.x = s * .5; pa.rotation.z = .25 - i * .2; cuerpo.add(pa); });
  const alaM = new THREE.MeshPhysicalMaterial({ color: col('#3a3550'), roughness: .2, transparent: true, opacity: .5, side: THREE.DoubleSide, iridescence: 1, iridescenceIOR: 1.6, envMap: ENV, envMapIntensity: 1.4, depthWrite: false });
  const alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(-.05, .3, s * .12); cuerpo.add(pv); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.25, .55, -.25, .95); sh.quadraticCurveTo(-.55, .5, 0, 0); const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), alaM); a.rotation.x = s * -Math.PI / 2; a.rotation.z = -.5; pv.add(a); pv.userData.s = s; return pv; });
  // polen pegado en la espalda (aparece con polen(k))
  const pol = []; for (let i = 0; i < 14; i++) { const d = mesh(new THREE.SphereGeometry(.035, 6, 6), M.std('#f2d64b', .5, 0, '#e8c33a'), (Math.sin(i * 2.1)) * .25 - .1, .3 + Math.cos(i * 1.3) * .05, Math.cos(i * 2.7) * .2); d.scale.setScalar(0); cuerpo.add(d); pol.push(d); }
  g.userData = { cuerpo, alas, polen(k) { pol.forEach((d, i) => d.scale.setScalar(clamp(k * 14 - i))); }, aletea(t, f = 1) { alas.forEach(pv => { pv.rotation.x = pv.userData.s * (.2 + Math.sin(t * 70) * .7 * f); }); cuerpo.position.y = Math.sin(t * 9) * .03 * f; } };
  if (p.escalaAbejorro) g.scale.setScalar(p.escalaAbejorro);
  g.userData.tick = t => g.userData.aletea(t); return g;
}
// abejorroFlor: el abejorro llega volando, se posa sobre la columna de la flor, se mueve (se carga de polen) y se va a otra flor. p.llega (s), p.sale (s)
export function abejorroFlor(p = {}) {
  const g = new THREE.Group(); const f = florPasiflora({ ...p, abre: undefined }); g.add(f); const b = abejorro({}); b.scale.setScalar(.75); g.add(b); const t0 = p.llega ?? .4, t1 = p.sale ?? 2.4;
  const f2 = florPasiflora({}); f2.scale.setScalar(.45); f2.position.set(2.6, 1.3, -1.6); if (p.otraFlor !== false) g.add(f2);
  g.userData.tick = t => { f.userData.tick(t); b.userData.aletea(t, (t > t0 + .7 && t < t1) ? .25 : 1);
    const kA = eout(win(t, t0, t0 + .7)); const kS = ease(win(t, t1, t1 + 1.1));
    const pPos = new THREE.Vector3(-3.2, 2.2, 1.2).lerp(new THREE.Vector3(0, .42, .78), kA); if (kS > 0) pPos.lerp(new THREE.Vector3(2.6, 1.75, -1.0), kS);
    b.position.copy(pPos); if (kA < 1) b.position.y += Math.sin(kA * Math.PI) * .6; if (kA >= 1 && kS === 0) { b.position.x += Math.sin(t * 5) * .06; b.rotation.z = Math.sin(t * 4) * .1; }
    b.rotation.y = kS > 0 ? -.4 : (kA < 1 ? -.3 : -.15 + Math.sin(t * 2) * .2); b.rotation.x = -.35; b.userData.polen(win(t, t0 + .8, t1 - .2)); f2.rotation.y = .3; };
  return g;
}
// frutas (se ven de frente con giroHeroe 0; tienen manchitas pintadas en textura)
const texPuntos = (base, punto, n = 600, tam = 3, alpha = .55) => canvasTex(512, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); let s = 11; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < n; i++) { c.globalAlpha = alpha * (.4 + r() * .6); c.fillStyle = punto; c.beginPath(); c.arc(r() * w, r() * h, tam * (.5 + r()), 0, 7); c.fill(); } c.globalAlpha = 1; });
export function pasifloraFruta(tipo = 'maracuya', p = {}) {
  const T = { maracuya: { c: '#efb81c', pt: '#fff3b0', n: 420, sc: [1, 1.08, 1], tal: .5, r: .9 }, granadilla: { c: '#f08a24', pt: '#fff2d8', n: 700, sc: [1, 1.1, 1], tal: 1.1, r: .82, bract: true }, gulupa: { c: '#4e1d3e', pt: '#8a4f74', n: 500, sc: [1, 1.05, 1], tal: .45, r: .78, arruga: .04 },
    curuba: { c: '#efd35c', pt: '#d9e8a0', n: 300, sc: [.62, 1.75, .62], tal: .35, r: .8 }, badea: { c: '#a8c96a', pt: '#e2f0b8', n: 260, sc: [.95, 1.65, .95], tal: .4, r: 1.0, costillas: true } }[tipo];
  const g = new THREE.Group(); const geo = new THREE.SphereGeometry(T.r, 48, 32);
  if (T.arruga || T.costillas) { const pos = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const n = v.clone().normalize(); const a = Math.atan2(v.z, v.x); let k = 1; if (T.arruga) k += T.arruga * (Math.sin(v.x * 14 + v.y * 9) * Math.cos(v.z * 12 - v.y * 7)); if (T.costillas) k += .04 * Math.cos(a * 6) * (1 - Math.abs(n.y)); v.copy(n.multiplyScalar(T.r * k)); pos.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); }
  const mat = new THREE.MeshPhysicalMaterial({ map: texPuntos(T.c, T.pt, T.n, tipo === 'granadilla' ? 2.4 : 3), roughness: tipo === 'granadilla' ? .38 : .45, clearcoat: tipo === 'gulupa' ? .2 : .6, clearcoatRoughness: .3, envMap: ENV, envMapIntensity: .9 });
  const fr = mesh(geo, mat); fr.scale.set(...T.sc); g.add(fr); const top = T.r * T.sc[1];
  const tal = mesh(new THREE.CylinderGeometry(.04, .06, T.tal, 8), M.std(tipo === 'granadilla' ? '#c9b98a' : '#6b8f3e', .7), 0, top + T.tal / 2 - .03, 0); tal.rotation.z = .15; g.add(tal);
  if (T.bract) for (let i = 0; i < 3; i++) { const h = hoja('#b8c98a', .5); h.position.set(Math.cos(i * 2.1) * .2, top + .25, Math.sin(i * 2.1) * .2); h.rotation.set(.3, i * 2.1, .6); g.add(h); }
  g.userData.tick = () => {}; if (p.escalaFruta) g.scale.setScalar(p.escalaFruta); return g;
}
// maracuyá partido: cáscara amarilla con la capa blanca por dentro y pulpa de sacos dorados con semillas negras
export function maracuyaCorte(p = {}) {
  const g = new THREE.Group(); const r = .95; const cas = mesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: texPuntos('#f1c232', '#fff6c8', 900), roughness: .45, clearcoat: .6, envMap: ENV, side: THREE.DoubleSide })); g.add(cas);
  const blanco = mesh(new THREE.SphereGeometry(r * .93, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.std('#f7efd8', .8)); blanco.material.side = THREE.BackSide; g.add(blanco);
  g.add(mesh(new THREE.RingGeometry(r * .8, r, 64), M.std('#f9f2dc', .7), 0, 0, 0)).children.at(-1).rotation.x = -Math.PI / 2;
  const sacoM = new THREE.MeshPhysicalMaterial({ color: col('#f5a623'), roughness: .1, transmission: .2, transparent: true, opacity: .82, clearcoat: 1, emissive: col('#c46a00'), emissiveIntensity: .15, envMap: ENV, envMapIntensity: 1.4 });
  const N = 70, sacos = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 12, 10), sacoM, N), sem = new THREE.InstancedMesh(new THREE.SphereGeometry(.055, 8, 6), M.std('#1c1410', .3), N); const o = new THREE.Object3D();
  for (let i = 0; i < N; i++) { const a = i * 2.399, rr2 = Math.sqrt(i / N) * r * .72, y = -.05 - (1 - rr2 / r) * .25 + (i % 3) * .04; o.position.set(Math.cos(a) * rr2, y, Math.sin(a) * rr2); o.rotation.set(i, i * 2, 0); o.scale.set(1, .8, 1.15); o.updateMatrix(); sacos.setMatrixAt(i, o.matrix); o.scale.set(1, .45, 1.2); o.position.y += .03; o.updateMatrix(); sem.setMatrixAt(i, o.matrix); }
  g.add(sacos); g.add(sem); g.rotation.x = .75; const w = new THREE.Group(); w.add(g); w.userData.tick = t => { g.rotation.x = .75 + Math.sin(t * .8) * .06; }; return w;
}
// buñuelos: plato con buñuelos dorados (textura porosa) y uno partido
export function bunuelos(p = {}) {
  const g = new THREE.Group(); const plato = mesh(new THREE.CylinderGeometry(1.5, 1.2, .14, 48), M.std('#f4f1ea', .3), 0, .07, 0); g.add(plato); g.add(mesh(new THREE.TorusGeometry(1.42, .05, 8, 48), M.std('#c84b3c', .4), 0, .15, 0)).children.at(-1).rotation.x = Math.PI / 2;
  const tex = texPuntos('#c9822e', '#7a4316', 1400, 2.2, .5); const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: .55, envMap: ENV, envMapIntensity: .6, emissive: col('#5a2c08'), emissiveIntensity: .1 });
  const geo = new THREE.SphereGeometry(.42, 32, 24); const pos = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); v.multiplyScalar(1 + .035 * Math.sin(v.x * 23) * Math.sin(v.y * 19) * Math.sin(v.z * 21)); pos.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
  [[-.55, .55, .2], [.5, .55, .25], [0, .55, -.5], [.05, 1.15, -.05], [-.2, .55, .75]].forEach(([x, y, z]) => g.add(mesh(geo, bm, x, y, z)));
  const vap = []; for (let i = 0; i < 6; i++) { const s = glow('#ffffff', .6, 0); s.material.blending = THREE.NormalBlending; g.add(s); vap.push(s); }
  g.userData.tick = t => vap.forEach((s, i) => { const ph = (t * .5 + i / 6) % 1; s.position.set(Math.sin(i * 2) * .5 + Math.sin(t + i) * .1, 1.2 + ph * 1.6, Math.cos(i * 2) * .3); s.scale.setScalar(.4 + ph * .8); s.material.opacity = .35 * Math.sin(ph * Math.PI); });
  return g;
}
Object.assign(OBJETOS, {
  florPasiflora: p => florPasiflora(p), abejorro: p => abejorro(p), abejorroFlor: p => abejorroFlor(p),
  ...Object.fromEntries(['maracuya', 'granadilla', 'gulupa', 'curuba', 'badea'].map(k => [k, p => { const f = pasifloraFruta(k, p); f.position.y = p.alzar || 0; const w = new THREE.Group(); w.add(f); return w; }])), maracuyaCorte: p => maracuyaCorte(p),
  maracuyas: p => { const g = new THREE.Group(); const a = pasifloraFruta('maracuya'); a.position.set(-.75, 0, 0); const b = maracuyaCorte(); b.position.set(.85, -.2, .3); b.scale.setScalar(.9); g.add(a); g.add(b); g.userData.tick = t => b.userData.tick(t); return g; },
  bunuelos: p => bunuelos(p), palmera: p => { const pm = palmera({ curva: .07 }); pm.scale.setScalar(.48); pm.position.set(-.3, -1.4, 0); const arena = mesh(new THREE.SphereGeometry(1.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.std('#f0d9a8', .95), 0, -1.45, 0); arena.scale.y = .3; pm.parent; const sl = OBJETOS.sol(); sl.scale.setScalar(.5); sl.position.set(1.0, 1.9, -1.2); const w = new THREE.Group(); w.add(pm); w.add(arena); w.add(sl); w.userData.tick = t => { pm.userData.tick(t); sl.rotation.z = t * .3; }; return w; } });
const _sfxAbejorro = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; return (o === 'abejorroFlor' || o === 'abejorro') ? [{ t: st + (p.llega ?? .4) - .2, tipo: 'zumbido', d: Math.min(d - .1, 2.4) }] : []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxAbejorro(st, d, p)]; });

// ======================= (2026-12-03) PORTERÍA (cierre de promo "te dejaron el paquete en portería") =======================
// p = {aroma, apto ('APTO 502'), llega (fracción en que la caja entra al mostrador, .2), timbre (fracción del citófono, .42), sale (fracción en que el frasco sale, .6), sticker, stickerY (~1500), stickerT, titulo}
// Portería de conjunto residencial de noche: fachada de ladrillo, letrero PORTERÍA con luz, ventanilla de vidrio con mostrador, reja verde a un lado, citófono con botón que se ilumina,
// libro de minuta, matera; la caja con la guía "APTO 502 · PAGO CONTRA ENTREGA" entra deslizando por el mostrador, suena el citófono (ondas), la caja se abre y el frasco salta y saluda.
def('porteria', (p) => {
  const E = estudio({ fogNear: 18, fogFar: 46, bg: '#0c1222', halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.position.set(0, 5, -8); E.motas.visible = false;
  const ladrillo = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#6e3626'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = -64 + (y / 32 % 2) * 32; x < w; x += 64) { c.fillStyle = ['#a4523a', '#9a4b33', '#b05d42', '#8f4430'][((x + y) / 32 & 3)]; c.fillRect(x + 3, y + 3, 58, 26); } });
  ladrillo.wrapS = ladrillo.wrapT = THREE.RepeatWrapping; ladrillo.repeat.set(4, 3);
  const ladM = new THREE.MeshStandardMaterial({ map: ladrillo, roughness: .9, envMap: ENV, envMapIntensity: .2 }); const FZ = -.6; // fachada con hueco para la ventanilla
  [[-6.35, 5.5, 7.3, 11], [6.35, 5.5, 7.3, 11], [0, 8.2, 5.4, 5.6], [0, .97, 5.4, 1.95]].forEach(([x, y, w, h]) => { const tx = ladrillo.clone(); tx.needsUpdate = true; tx.repeat.set(w / 4.5, h / 3.7); const m = new THREE.MeshStandardMaterial({ map: tx, roughness: .9, envMap: ENV, envMapIntensity: .2 }); sc.add(mesh(new THREE.PlaneGeometry(w, h), m, x, y, FZ)); });
  // interior de la portería: pared cálida, estante con carpetas, portero detrás de la ventanilla
  sc.add(mesh(new THREE.PlaneGeometry(6, 4), M.std('#d9c29a', .9, 0, '#f3e3b8'), 0, 3.6, -2.8)); sc.children.at(-1).material.emissiveIntensity = .18; (0); const lamp0 = glow('#fff1c4', 5, .35); lamp0.position.set(0, 4.6, -2.4); sc.add(lamp0); const luzI = new THREE.PointLight(col('#ffe2b0'), 6, 8, 1.6); luzI.position.set(0, 4.4, -1.6); sc.add(luzI);
  sc.add(mesh(rbox(2.2, .08, .5, .02), M.std('#8a5a36', .6), -1.6, 4.1, -2.6)); ['#c0392b', '#2b59c3', '#f2c14e', '#3ea36a', '#7b4ea3'].forEach((c, i) => sc.add(mesh(rbox(.16, .55, .4, .02), M.std(c, .6), -2.4 + i * .3, 4.42, -2.6)));
  const portero = persona({ tono: 1, peinado: 'corto', ropa: '#1d3557' }); portero.position.set(-1.0, .35, -1.75); portero.scale.setScalar(.95); sc.add(portero);
  const gorra = new THREE.Group(); gorra.position.set(0, .5, -.02); gorra.scale.setScalar(.92); portero.userData.cab.add(gorra); gorra.add(mesh(new THREE.CylinderGeometry(.6, .6, .25, 24), M.std('#14233d', .6))); const vis = mesh(new THREE.CylinderGeometry(.45, .45, .04, 24, 1, false, -Math.PI / 2, Math.PI), M.std('#0d1424', .4), 0, -.1, .3); vis.rotation.y = Math.PI / 2; gorra.add(vis); gorra.add(mesh(new THREE.BoxGeometry(.25, .12, .02), M.oro(), 0, .02, .6));
  // edificios del conjunto detrás (arriba de la pared)
  for (let i = 0; i < 5; i++) { const hh = 6 + (i % 3) * 2; const tx = texVentanas(i + 3, '#2a3048', '#ffd98a'); tx.repeat.set(1, hh / 6); tx.wrapT = THREE.RepeatWrapping; const ed = mesh(new THREE.BoxGeometry(3.2, hh, 2), new THREE.MeshStandardMaterial({ map: tx, roughness: .8, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: .45 }), -7 + i * 3.6, 9 + hh / 2 - 3, -9); sc.add(ed); }
  // ventanilla: marco, vidrio, interior iluminado y mostrador
  const marcoM = M.std('#e9e4da', .5); const vent = new THREE.Group(); vent.position.set(0, 0, -.55); sc.add(vent);
  
  vent.add(mesh(rbox(5.4, .16, .3, .04), marcoM, 0, 4.95, 0)); [-2.7, 2.7].forEach(x => vent.add(mesh(rbox(.16, 3.1, .3, .04), marcoM, x, 3.45, 0)));
  const vid = mesh(new THREE.PlaneGeometry(5.2, 2.2), M.vidrio(), 0, 3.85, .05); vid.castShadow = false; vent.add(vid); 
  const mostr = mesh(rbox(6.2, .18, 1.6, .05), M.std('#8a5a36', .55), 0, 1.9, .55); sc.add(mostr); 
  // letrero PORTERÍA con luz
  const ltx = canvasTex(1024, 220, (c, w, h) => { c.fillStyle = '#10182c'; rr(c, 6, 6, w - 12, h - 12, 30); c.fill(); c.strokeStyle = PAL.acento; c.lineWidth = 10; rr(c, 16, 16, w - 32, h - 32, 24); c.stroke(); c.fillStyle = '#ffffff'; c.font = '900 118px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PORTERÍA', w / 2, h / 2 + 6); });
  const letr = new THREE.Mesh(new THREE.PlaneGeometry(3.6, .78), new THREE.MeshBasicMaterial({ map: ltx, toneMapped: false })); letr.position.set(.2, 1.5, 1.37); letr.scale.setScalar(.85); sc.add(letr); const lg = glow(PAL.acento, 5, .35); lg.position.set(.2, 1.5, 1.45); lg.scale.setScalar(.6); sc.add(lg);
  // reja verde a la izquierda
  const rejaM = M.std('#2f6b4f', .45, .5); const reja = new THREE.Group(); reja.position.set(-5.4, 0, -.2); sc.add(reja); for (let i = 0; i < 9; i++) { reja.add(mesh(new THREE.CylinderGeometry(.04, .04, 4.2, 8), rejaM, -1.4 + i * .35, 2.1, 0)); reja.add(mesh(new THREE.ConeGeometry(.08, .2, 6), rejaM, -1.4 + i * .35, 4.3, 0)); } [1, 3.6].forEach(y => reja.add(mesh(rbox(3.1, .1, .1, .02), rejaM, 0, y, 0)));
  // citófono a la derecha
  const cit = new THREE.Group(); cit.position.set(3.55, 3.3, -.52); sc.add(cit); cit.add(mesh(rbox(.75, 1.15, .14, .06), M.std('#cfd3da', .3, .7))); cit.add(mesh(rbox(.5, .3, .03, .03), M.std('#1a2030', .2, .2, '#3ee6b3'), 0, .28, .08));
  for (let i = 0; i < 6; i++) cit.add(mesh(new THREE.CylinderGeometry(.045, .045, .03, 12), M.std('#888', .3, .8), -.15 + (i % 3) * .15, -.05 - Math.floor(i / 3) * .15, .08)).children.at(-1).rotation.x = Math.PI / 2;
  const boton = mesh(new THREE.CylinderGeometry(.09, .09, .05, 16), M.std('#d8d8d8', .3, .2), 0, -.4, .09); boton.rotation.x = Math.PI / 2; cit.add(boton); const bGlow = glow(PAL.acento, 1.2, 0); bGlow.position.set(0, -.4, .2); cit.add(bGlow);
  const ondas = []; for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(.5, .025, 6, 40), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: 0, toneMapped: false })); o.position.set(3.55, 3.3, -.4); sc.add(o); ondas.push(o); }
  // utilería sobre el mostrador: libro de minuta, esfero y matera
  const libro = mesh(rbox(1.0, .08, .7, .02), M.std('#1f3a6a', .6), -2.1, 2.04, .5); libro.rotation.y = .2; sc.add(libro); sc.add(mesh(rbox(.92, .02, .62, .01), M.std('#fbfbf5', .7), -2.1, 2.09, .5)).children.at(-1).rotation.y = .2;
  const esf = mesh(new THREE.CylinderGeometry(.025, .025, .7, 8), M.std('#2b59c3', .4), -1.75, 2.12, .55); esf.rotation.z = Math.PI / 2; esf.rotation.y = .5; sc.add(esf);
  const mat = new THREE.Group(); mat.position.set(2.5, 2, .25); sc.add(mat); mat.add(mesh(new THREE.CylinderGeometry(.26, .2, .4, 16), M.std('#c8693f', .8), 0, .2, 0)); for (let k = 0; k < 7; k++) { const h = hoja(['#3f8f46', '#5fae4f'][k % 2], .45); h.position.set(Math.sin(k * 2.3) * .12, .6 + (k % 3) * .1, Math.cos(k * 2.3) * .1); h.rotation.set(.2, k * .9, Math.sin(k) * .7); mat.add(h); }
  // caja con guía del apartamento
  const cj = cajaEnvio({}); cj.scale.setScalar(.42); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; sc.add(cj);
  const guia = canvasTex(512, 300, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = '900 84px P'; c.textAlign = 'center'; c.fillText(p.apto || 'APTO 502', w / 2, 110); c.fillStyle = '#c0392b'; c.font = '800 44px P'; c.fillText('PAGO CONTRA', w / 2, 190); c.fillText('ENTREGA', w / 2, 245); c.fillStyle = '#111'; for (let i = 0; i < 26; i++) c.fillRect(40 + i * 17, 262, i % 3 ? 6 : 10, 30); });
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .65), new THREE.MeshStandardMaterial({ map: guia, roughness: .8 })); gm.position.set(.55, .75, .93); cj.add(gm);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.42); sc.add(fr);
  const chis = []; for (let i = 0; i < 24; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .24, 0); s.userData = { a: i / 24 * Math.PI * 2, v: .7 + (i % 5) * .22 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1500, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tL = d * (p.llega ?? .2), tT = d * (p.timbre ?? .42), tS = d * (p.sale ?? .6);
    // caja: entra deslizando por el mostrador desde la derecha con giro y frena con rebote
    const kc = win(t, tL - .55, tL); cj.position.set(lerp(5.2, .2, eout(kc)) + (t > tL ? Math.sin((t - tL) * 18) * Math.exp(-(t - tL) * 7) * .05 : 0), 1.99, .55); cj.rotation.y = lerp(-.9, -.12, eout(kc));
    const ka = win(t, tS - .45, tS - .05); cj.userData.cinta.scale.x = Math.max(.001, 1 - ka); cj.userData.cinta2.scale.y = Math.max(.001, 1 - ka); cj.userData.abrir(eout(win(t, tS - .2, tS + .25)));
    if (t > tS - .55 && t < tS - .1) cj.rotation.z = Math.sin(t * 40) * .03; else cj.rotation.z = 0;
    // citófono: el botón se ilumina y salen ondas
    const kt = t - tT; bGlow.material.opacity = kt > 0 && kt < 1.6 ? (Math.sin(kt * 16) > 0 ? .9 : .3) : 0; boton.position.z = kt > 0 && kt < .2 ? .06 : .09;
    ondas.forEach((o, i) => { const a = kt - i * .2; if (a < 0 || a > 1.1) { o.material.opacity = 0; return; } o.scale.setScalar(1 + a * 1.8); o.material.opacity = .8 * (1 - a / 1.1); });
    // frasco: adentro de la caja; salta al mostrador frente a la caja y saluda
    const kj = win(t, tS, tS + .7); const cx = cj.position.x; if (t < tS) { fr.visible = t > tS - .3; fr.position.set(cx, 2.0, .55); fr.scale.setScalar(.3); }
    else { fr.visible = true; const k = eout(kj); fr.position.set(lerp(cx, cx + 1.15, k), lerp(2.2, 2.0, k) + Math.sin(kj * Math.PI) * 1.2, lerp(.55, 1.15, k)); fr.scale.setScalar(lerp(.3, .44, k)); fr.rotation.y = kj < 1 ? kj * Math.PI * 2 : Math.sin(t * 2) * .15; }
    animFrasco(fr, t, { expr: t > tS + .7 ? 'feliz' : 'sorpresa', saluda: t > tS + .9, brazosArriba: t > tS + .55 && t < tS + .9, hablar: .12 });
    const tc = t - tS - .6; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(fr.position.x + Math.cos(u.a) * r, 2.7 + Math.sin(u.a) * r * .8 + tc * .3, 1.5); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: de frente a la portería, se acerca al mostrador
    camara(cam, t, 0, d, [.6, 4.0, 13.5], [.35, 3.3, 9.0], [.25, 2.85, 0]); animPersona(portero, t, { accion: t > d * (p.timbre ?? .42) ? 'señalar' : 'hablar', k: 1, hablar: .3 }); if (t > tL && t < tL + .2) cam.position.y += Math.sin(t * 70) * .02;
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.porteria = (st, d, p) => { const tL = d * (p.llega ?? .2), tT = d * (p.timbre ?? .42), tS = d * (p.sale ?? .6); return [{ t: st + tL - .5, tipo: 'whoosh' }, { t: st + tL, tipo: 'golpe' }, { t: st + tT, tipo: 'citofono' }, { t: st + tS - .45, tipo: 'cinta' }, { t: st + tS, tipo: 'whoosh' }, { t: st + tS + .7, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])]; };

// ======================= (2026-12-03) LANCHA (cierre de promo "te llega hasta la costa") =======================
// p = {aroma, lugar ('LA COSTA': letrero 📍 del muelle), llega (fracción en que atraca, .5), sticker, stickerY (~1500), stickerT, titulo}
// Mar Caribe al atardecer con olas que se mueven de verdad (malla de 6.400 vértices desplazada cada cuadro), sol, nubes, playa con palmeras que se mecen, muelle de madera con postes y letrero 📍;
// la lancha (casco del color de acento con franja blanca, motor fuera de borda, la caja y el frasco a bordo) llega cabeceando sobre las olas dejando estela de espuma, frena, golpea suave el muelle,
// y el frasco salta a las tablas del muelle y saluda entre chispas.
export function palmera(o = {}) { const g = new THREE.Group(); const tr = M.std('#8a6a45', .85); const N = 9; let y = 0, x = 0; const segs = [];
  for (let i = 0; i < N; i++) { const s = mesh(new THREE.CylinderGeometry(.16 - i * .008, .19 - i * .008, .62, 10), tr, x, y + .3, 0); s.rotation.z = -(o.curva ?? .06) * i; g.add(s); segs.push(s); x += Math.sin((o.curva ?? .06) * i) * .6; y += Math.cos((o.curva ?? .06) * i) * .58; }
  const copa = new THREE.Group(); copa.position.set(x, y + .1, 0); g.add(copa); const hm = M.std('#3f8f46', .6); hm.side = THREE.DoubleSide;
  for (let i = 0; i < 9; i++) { const pv = new THREE.Group(); pv.rotation.y = i / 9 * Math.PI * 2; copa.add(pv); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.5, .32, 2.1, -.1); sh.quadraticCurveTo(.5, -.3, 0, 0); const f = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), i % 2 ? hm : M.std('#4fa553', .6)); f.material.side = THREE.DoubleSide; f.rotation.x = Math.PI / 2; f.castShadow = true; const fp = new THREE.Group(); fp.add(f); fp.rotation.z = -.55 - (i % 3) * .18; f.rotation.y = (i % 2 ? .35 : -.35); pv.add(fp); }
  for (let i = 0; i < 3; i++) copa.add(mesh(new THREE.SphereGeometry(.14, 10, 8), M.std('#6b4a22', .6), Math.cos(i * 2.1) * .15, -.15, Math.sin(i * 2.1) * .15));
  g.userData = { copa, tick(t) { copa.rotation.z = Math.sin(t * 1.1 + (o.fase || 0)) * .06; copa.rotation.x = Math.sin(t * .8 + (o.fase || 0)) * .04; } }; return g; }
export function lancha(color = '#3ee6b3') { const g = new THREE.Group(); const casco = new THREE.Group(); g.add(casco);
  const sh = new THREE.Shape(); sh.moveTo(-1.6, .55); sh.lineTo(1.3, .55); sh.quadraticCurveTo(2.1, .55, 2.25, .75); sh.quadraticCurveTo(1.7, -.05, 1.0, -.12); sh.lineTo(-1.6, -.1); sh.lineTo(-1.6, .55);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 3, curveSegments: 12 }); geo.translate(0, 0, -.65);
  // afinar la proa (las caras laterales se juntan hacia adelante)
  const pos = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const k = clamp((v.x - .6) / 1.7); v.z *= 1 - k * .82; v.z *= 1 - clamp((.55 - v.y) / .7) * .15; pos.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
  casco.add(mesh(geo, M.std(color, .35, .15))); const franja = mesh(new THREE.BoxGeometry(3.2, .1, 1.52), M.std('#ffffff', .4), -.05, .52, 0); franja.scale.z = 1; casco.add(franja);
  casco.add(mesh(rbox(3.1, .06, 1.2, .02), M.std('#d9c39a', .7), -.1, .44, 0)); // piso de madera
  casco.add(mesh(rbox(.3, .35, 1.2, .04), M.std('#ffffff', .5), -.9, .62, 0)); // banca
  const motor = new THREE.Group(); motor.position.set(-1.75, .5, 0); casco.add(motor); motor.add(mesh(rbox(.42, .55, .4, .1), M.std('#1d1f24', .4, .3), 0, .2, 0)); motor.add(mesh(new THREE.CylinderGeometry(.06, .06, .8, 8), M.std('#333', .4, .5), -.05, -.3, 0)); const helice = mesh(new THREE.BoxGeometry(.04, .4, .1), M.std('#bbb', .3, .8), -.05, -.7, 0); motor.add(helice);
  const lpos = new THREE.Group(); lpos.position.set(1.2, .62, 0); casco.add(lpos); lpos.add(mesh(rbox(.9, .45, .08, .04), new THREE.MeshPhysicalMaterial({ color: col('#bfe6f7'), roughness: .05, transparent: true, opacity: .5, envMap: ENV })).translateY(.2)); // parabrisas
  g.userData = { casco, helice }; return g; }
def('lancha', (p) => {
  const E = estudio({ fogNear: 25, fogFar: 80, bg: '#f6b27a' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false; E.motas.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3f6fd1'); gr.addColorStop(.45, '#8fb3ec'); gr.addColorStop(.78, '#ffc08e'); gr.addColorStop(1, '#ffe0b0'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 20, -55); sc.add(cielo); const sol = glow('#fff1c4', 12, .7); sol.position.set(-10, 6, -54); sc.add(sol); const solD = mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({ color: col('#fff4d6'), fog: false }), -10, 6, -54.5); sc.add(solD);
  const nubes = []; for (let i = 0; i < 6; i++) { const n = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: 1, emissive: col('#ffe2cc'), emissiveIntensity: .4 }); [[0, 0, 1.5], [1.4, .2, 1.1], [-1.4, .1, 1.1], [.4, .9, 1.0]].forEach(([x, y, r]) => n.add(mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, 0))); n.scale.set(1.2, .55, .6); n.position.set(-36 + i * 13, 14 + (i % 3) * 3, -46); sc.add(n); nubes.push(n); }
  // mar: malla con olas
  const mg = new THREE.PlaneGeometry(90, 70, 79, 79); mg.rotateX(-Math.PI / 2); const base = mg.attributes.position.array.slice();
  const marM = new THREE.MeshPhysicalMaterial({ color: col('#0b7d96'), roughness: .32, metalness: .05, clearcoat: .6, clearcoatRoughness: .3, envMap: ENV, envMapIntensity: .55, flatShading: true });
  const mar = new THREE.Mesh(mg, marM); mar.position.set(0, 0, -20); mar.receiveShadow = true; sc.add(mar); const marLejos = mesh(new THREE.PlaneGeometry(200, 60), M.std('#2a8fb0', .3), 0, -.05, -70); marLejos.rotation.x = -Math.PI / 2; sc.add(marLejos);
  const ola = (x, z, t) => .16 * Math.sin(x * .55 + t * 1.6) + .1 * Math.sin(z * .8 - t * 1.25 + x * .2) + .05 * Math.sin((x + z) * 1.7 + t * 2.6);
  // playa y palmeras (a la derecha, detrás del muelle)
  const arena = mesh(new THREE.CylinderGeometry(9, 10, .6, 40), M.std('#f0d9a8', .95), 13, -.05, -9); arena.scale.z = .55; sc.add(arena);
  const palmas = []; [[9.5, -8.5, .07, 1.2], [12, -10.5, .05, 1.4], [7.6, -11.5, .08, 1.0], [14.5, -7.5, .06, 1.25], [-14, -16, .05, 1.1]].forEach(([x, z, c, s], i) => { const pm = palmera({ curva: c, fase: i }); pm.position.set(x, .2, z); pm.rotation.y = -.8 + i * .5; pm.scale.setScalar(s); sc.add(pm); palmas.push(pm); });
  for (let i = 0; i < 3; i++) { const casita = mesh(rbox(1.6, 1.2, 1.4, .05), M.std(['#f6f0e0', '#ffd27a', '#8fd3c7'][i], .8), 10 + i * 2.2, .9, -13 - i * .6); sc.add(casita); const techo = mesh(new THREE.ConeGeometry(1.25, .7, 4), M.std('#c9653f', .8), 10 + i * 2.2, 1.85, -13 - i * .6); techo.rotation.y = Math.PI / 4; sc.add(techo); }
  // muelle de madera
  const mu = new THREE.Group(); mu.position.set(2.6, 0, .6); sc.add(mu); const tabla = M.std('#9a6a3e', .8);
  for (let i = 0; i < 16; i++) mu.add(mesh(rbox(1.9, .1, .42, .02), i % 2 ? tabla : M.std('#8d5f36', .8), 0, .75, 1.4 - i * .46));
  [[-.95, 1.0], [.95, 1.0], [-.95, -1.4], [.95, -1.4], [-.95, -4.4], [.95, -4.4]].forEach(([x, z]) => { mu.add(mesh(new THREE.CylinderGeometry(.11, .12, 1.9, 10), M.std('#6e4a2c', .85), x, .3, z)); });
  const llanta = mesh(new THREE.TorusGeometry(.26, .1, 10, 20), M.std('#1a1a1a', .6), -1.05, .55, .6); llanta.rotation.y = Math.PI / 2; mu.add(llanta);
  const lugar = p.lugar || 'LA COSTA'; const ltx = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#14233d'; rr(c, 6, 6, w - 12, h - 12, 40); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; rr(c, 14, 14, w - 28, h - 28, 34); c.stroke(); c.fillStyle = '#ffffff'; c.font = '800 112px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('📍 ' + lugar, w / 2, h / 2 + 6); });
  const letr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .65), new THREE.MeshBasicMaterial({ map: ltx, toneMapped: false })); letr.position.set(.2, 2.55, -1.3); mu.add(letr); [-.8, 1.2].forEach(x => mu.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.9, 8), M.std('#6e4a2c', .85), x, 1.65, -1.35)));
  // lancha con caja y frasco
  const L = lancha(PAL.acento); sc.add(L); const cj = cajaEnvio({}); cj.scale.setScalar(.3); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.position.set(-.1, .48, 0); L.userData.casco.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.36); sc.add(fr);
  const espuma = []; for (let i = 0; i < 26; i++) { const s = glow('#ffffff', 1, 0); s.material.blending = THREE.NormalBlending; sc.add(s); espuma.push(s); }
  const chis = []; for (let i = 0; i < 24; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .24, 0); s.userData = { a: i / 24 * Math.PI * 2, v: .7 + (i % 5) * .22 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1500, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const XF = .55, ZF = 1.2, DIST = 16;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tA = d * (p.llega ?? .5);
    // olas
    const pa = mg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; pa.array[i * 3 + 1] = ola(x, z - 20, t); } pa.needsUpdate = true; mg.computeVertexNormals();
    nubes.forEach((n, i) => n.position.x = -36 + i * 13 + t * .3); palmas.forEach(pm => pm.userData.tick(t));
    // lancha: llega frenando (de la izquierda), cabecea con las olas, golpe suave contra el muelle
    const k = clamp(t / tA); const x = t < tA ? XF - DIST * Math.pow(1 - k, 2) : XF - Math.sin((t - tA) * 6) * Math.exp(-(t - tA) * 3) * .12; const vel = t < tA ? 2 * DIST * (1 - k) / tA : 0;
    L.position.set(x, ola(x, ZF - 20 + 20, t) * .9 + .05, ZF); L.rotation.z = (ola(x + 1, ZF, t) - ola(x - 1, ZF, t)) * .35 + clamp(vel / 10) * .08; L.rotation.x = (ola(x, ZF + .6, t) - ola(x, ZF - .6, t)) * .4; L.userData.helice.rotation.x = t * 40 * clamp(vel / 2 + .1);
    espuma.forEach((s, i) => { const per = 26 * .07; const tb = Math.floor((t - i * .07) / per) * per + i * .07; const age = t - tb; if (tb < 0 || tb > tA || age > 1.8) { s.material.opacity = 0; return; } const kb = clamp(tb / tA); const xb = XF - DIST * Math.pow(1 - kb, 2) - 1.9; s.position.set(xb - age * .3, .12, ZF + (i % 2 ? 1 : -1) * (.3 + age * .7)); s.scale.setScalar(.35 + age * .9); s.material.opacity = .65 * clamp(1 - age / 1.8) * clamp(2 * DIST * (1 - kb) / tA / 3); });
    // frasco: va a bordo junto a la caja y salta al muelle
    const tJ = tA + .5, kJ = win(t, tJ, tJ + .75); L.updateMatrixWorld(true); const vb = new THREE.Vector3(.75, .5, 0); L.localToWorld(vb);
    if (t < tJ) { fr.position.copy(vb); fr.rotation.y = .3; fr.scale.setScalar(.36); } else { const kk = eout(kJ); fr.position.set(lerp(vb.x, 2.55, kk), lerp(vb.y, .8, kk) + Math.sin(kJ * Math.PI) * 1.3, lerp(vb.z, 1.75, kk)); fr.scale.setScalar(lerp(.36, .48, kk)); fr.rotation.y = kJ < 1 ? .3 + kJ * Math.PI * 2 : -.2 + Math.sin(t * 2) * .12; }
    animFrasco(fr, t, { expr: t > tA ? 'feliz' : 'sorpresa', saluda: t > tJ + .9, brazosArriba: t > tJ + .55 && t < tJ + .9, hablar: .12 });
    const tc = t - tJ - .7; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(fr.position.x + Math.cos(u.a) * r, 1.6 + Math.sin(u.a) * r * .8 + tc * .3, 1.9); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: sigue a la lancha y termina frente al muelle
    const kc = ease(win(t, tA * .3, tA + .3)); const lx = lerp(x + .5, 1.95, kc); cam.position.set(lx - lerp(1.5, .2, kc), lerp(3.1, 3.2, kc), lerp(9.8, 10.6, kc) - (t > tJ ? win(t, tJ, d) * .8 : 0)); cam.lookAt(lx, lerp(.9, 1.45, kc), 0);
    if (t > tA && t < tA + .2) cam.position.y += Math.sin(t * 60) * .03;
    if (st) st.set(win(t, p.stickerT ?? d * .78, (p.stickerT ?? d * .78) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.lancha = (st, d, p) => { const tA = d * (p.llega ?? .5); return [{ t: st, tipo: 'olas', d: d }, { t: st + .05, tipo: 'motor', d: tA + .1 }, { t: st + tA, tipo: 'golpe' }, { t: st + tA + .5, tipo: 'whoosh' }, { t: st + tA + 1.25, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .78), tipo: 'golpe' }] : [])]; };
Object.assign(API, { florPasiflora, abejorro, abejorroFlor, pasifloraFruta, maracuyaCorte, bunuelos, palmera, lancha, texPuntos }); // (2026-12-03)

// ======================= (2026-12-04) COLIBRÍ 3D ANIMADO + NEVERA + CIERRES `chiva` y `bandeja` + formato CITA A CIEGAS (`cita`) =======================
// colibri {color, garganta, escala}: cuerpo iridiscente (MeshPhysical con iridescence), garganta brillante, pico largo y fino, alas en forma de cuchilla que barren adelante/atrás muy rápido
// + "abanico" translúcido (desenfoque de movimiento de las alas), cola en tijera y patitas. Mira hacia +x. animColibri(b, t, {dormido, atras, inclina}).
export function colibri(o = {}) {
  const g = new THREE.Group(); const cu = new THREE.Group(); g.add(cu);
  const verde = new THREE.MeshPhysicalMaterial({ color: col(o.color || '#0b7a45'), roughness: .3, metalness: .55, clearcoat: 1, clearcoatRoughness: .1, iridescence: .55, iridescenceIOR: 1.5, envMap: ENV, envMapIntensity: 1.1 });
  const gorg = new THREE.MeshPhysicalMaterial({ color: col(o.garganta || '#ff1f6b'), roughness: .18, metalness: .5, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, envMap: ENV, envMapIntensity: 1.6, emissive: col(o.garganta || '#ff1f6b'), emissiveIntensity: .25 });
  const blanco = M.std('#e9e6dc', .65), negro = M.std('#121216', .25), alaM = new THREE.MeshStandardMaterial({ color: col('#8fa39b'), roughness: .35, metalness: .3, envMap: ENV, side: THREE.DoubleSide, transparent: true, opacity: .75 });
  const cuerpo = mesh(new THREE.SphereGeometry(.34, 28, 20), verde); cuerpo.scale.set(1.35, .8, .74); cu.add(cuerpo); const lomo = mesh(new THREE.SphereGeometry(.3, 22, 16), M.std('#0a4f33', .4, .4), -.05, .08, 0); lomo.scale.set(1.35, .62, .7); cu.add(lomo);
  const vientre = mesh(new THREE.SphereGeometry(.27, 22, 16), blanco, .04, -.12, 0); vientre.scale.set(1.15, .62, .7); cu.add(vientre);
  const cab = new THREE.Group(); cab.position.set(.42, .2, 0); cu.add(cab); cab.add(mesh(new THREE.SphereGeometry(.2, 24, 18), verde)); cab.add(mesh(new THREE.SphereGeometry(.16, 18, 12), M.std('#0a4f33', .4, .4), -.04, .08, 0));
  const gar = mesh(new THREE.SphereGeometry(.2, 20, 14), gorg, .07, -.09, 0); gar.scale.set(.85, .72, .96); cab.add(gar);
  const pico = mesh(new THREE.CylinderGeometry(.011, .03, .8, 10), negro, .58, -.03, 0); pico.rotation.z = -Math.PI / 2 + .1; cab.add(pico);
  const ojos = [-1, 1].map(s => { const e = mesh(new THREE.SphereGeometry(.052, 12, 10), negro, .1, .06, s * .175); cab.add(e); e.add(mesh(new THREE.SphereGeometry(.017, 8, 8), M.neon('#ffffff'), .02, .02, s * .035)); const pa = mesh(new THREE.SphereGeometry(.058, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), verde, .1, .06, s * .175); pa.rotation.z = Math.PI; pa.visible = false; cab.add(pa); return { e, pa }; });
  // alas: cuchilla larga y angosta en el plano horizontal, pivote en el hombro
  const sh = new THREE.Shape(); sh.moveTo(0, -.06); sh.quadraticCurveTo(.35, -.16, 1.05, -.05); sh.quadraticCurveTo(1.12, 0, 1.0, .04); sh.quadraticCurveTo(.4, .12, 0, .07); sh.lineTo(0, -.06);
  const wg = new THREE.ShapeGeometry(sh, 10); wg.rotateX(-Math.PI / 2);
  const alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(-.02, .24, s * .2); cu.add(pv); const w = new THREE.Mesh(wg, alaM); w.rotation.y = -s * Math.PI / 2; w.castShadow = true; pv.add(w);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(1.1, 28, (s > 0 ? -Math.PI / 2 : Math.PI / 2) - 1.15, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col('#dff7ee'), transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); fan.position.copy(pv.position); cu.add(fan); return { pv, w, fan, s }; });
  const cola = new THREE.Group(); cola.position.set(-.45, -.02, 0); cu.add(cola); const colaM = M.std('#1d3a33', .5, .3);
  [-1, -.4, .4, 1].forEach(i => { const f = mesh(new THREE.BoxGeometry(.48, .025, .09), colaM, -.22, 0, i * .05); f.rotation.y = i * .32; cola.add(f); });
  const patas = [-1, 1].map(s => { const pt = mesh(new THREE.CylinderGeometry(.012, .012, .12, 6), negro, .02, -.33, s * .06); cu.add(pt); return pt; });
  g.userData = { cu, cab, alas, cola, ojos, patas, cuerpo };
  if (o.escala) g.scale.setScalar(o.escala); return g;
}
export function animColibri(b, t, o = {}) { const u = b.userData;
  if (o.dormido) { u.alas.forEach(({ pv, fan, s }) => { pv.rotation.set(0, s * 2.35, s * .25); fan.visible = false; }); u.ojos.forEach(({ e, pa }) => { e.visible = false; pa.visible = true; });
    const r = 1 + Math.sin(t * 1.4) * .035; u.cuerpo.scale.set(1.45 * r, .98 * r, .95 * r); u.cu.rotation.z = .55; u.cab.rotation.z = -.35; u.cola.rotation.z = -.9; u.patas.forEach(p => p.visible = true); return; }
  const ph = t * Math.PI * 2 * 11.7; u.alas.forEach(({ pv, fan, s }) => { pv.rotation.y = s * (Math.sin(ph) * 1.05); pv.rotation.x = s * .18 * Math.cos(ph); pv.rotation.z = s * .12; fan.visible = true; fan.material.opacity = .2 + .06 * Math.sin(t * 9); });
  u.ojos.forEach(({ e, pa }) => { e.visible = true; pa.visible = false; e.scale.y = Math.sin(t * 1.7) > .96 ? .15 : 1; });
  u.cu.position.y = Math.sin(t * 7.3) * .035; u.cu.rotation.z = (o.inclina ?? .62) + (o.atras ? .18 : 0) + Math.sin(t * 3.1) * .03; u.cab.rotation.z = -(o.inclina ?? .62) * .75;
  u.cola.rotation.z = -.25 + (o.atras ? .45 : 0) + Math.sin(t * 5) * .08; u.cola.children.forEach((f, i) => f.rotation.y = [-1, -.4, .4, 1][i] * (o.atras ? .6 : .32)); u.patas.forEach(p => p.visible = false); }
// flor tubular roja (tipo heliconia/fucsia) con néctar: 3 trompetas en un tallo
export function florTubular(o = {}) { const g = new THREE.Group(); const roja = M.std(o.color || '#e2264d', .4), tallo = M.std('#3f7f2a', .6);
  const pts = []; for (let i = 0; i <= 18; i++) { const k = i / 18; pts.push(new THREE.Vector2(.04 + .025 * k + Math.pow(k, 9) * .07, -k * .72)); } const tg = new THREE.LatheGeometry(pts, 20); roja.side = THREE.DoubleSide;
  g.add(mesh(new THREE.CylinderGeometry(.035, .05, 3.2, 8), tallo, 0, -1.2, 0));
  // racimo de flores colgando de ramitas cortas; la boca de cada tubo mira a la izquierda (-x)
  const fl = [[0, .35, 0, .25], [.05, -.1, .25, .5], [-.02, -.5, -.2, .1], [.04, -.85, .15, .65], [0, .7, -.1, -.15]].map(([x, y, z, r]) => { const piv = new THREE.Group(); piv.position.set(x, y, z); piv.rotation.z = -Math.PI / 2 + r; g.add(piv); const f = mesh(tg, roja); piv.add(f); const cal = mesh(new THREE.SphereGeometry(.06, 10, 8), tallo, 0, 0, 0); cal.scale.y = 1.4; piv.add(cal); const est = mesh(new THREE.SphereGeometry(.022, 8, 8), M.neon('#ffe27a'), 0, -.78, 0); piv.add(est); return piv; });
  for (let j = 0; j < 4; j++) { const h = hoja(j % 2 ? '#3c7d33' : '#4f9a3d', 1.0); h.position.set(.25 + Math.sin(j * 2.1) * .2, -1.5 - j * .4, Math.cos(j * 2.1) * .2); h.rotation.set(.3, j * 2, Math.PI / 2 + Math.sin(j * 2.2) * .8); g.add(h); }
  g.userData = { flores: fl, boca: new THREE.Vector3(-.72 * Math.cos(.25), .35 - .72 * Math.sin(.25), 0), tick(t) { g.rotation.z = Math.sin(t * 1.2) * .025; } }; return g; }
// escena: colibrí comiendo de la flor (se acerca y se aleja; con atras: s se aleja de REVERSA dejando estela de puntos)
export function colibriFlor(o = {}) { const g = new THREE.Group(); const fl = florTubular(); fl.scale.setScalar(1.1); g.add(fl);
  const b = colibri(o); b.scale.setScalar(1.05); g.add(b); { b.position.set(-.55, .15, 0); animColibri(b, 0, {}); g.updateMatrixWorld(true); const tip = new THREE.Vector3(0, .4, 0); b.userData.cab.children.find(m => m.geometry && m.geometry.type === 'CylinderGeometry').localToWorld(tip); g.worldToLocal(tip); fl.position.set(tip.x - fl.userData.boca.x * 1.1 + .03, tip.y - fl.userData.boca.y * 1.1, 0); } const trail = []; for (let i = 0; i < 10; i++) { const s = glow('#ffffff', .22, 0); g.add(s); trail.push(s); }
  const flecha = o.atras != null ? (() => { const tx = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.font = '900 110px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('⟵', w / 2, h / 2 + 4); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.set(-.6, 1.15, .2); g.add(m); return m; })() : null;
  const X0 = -.55; const hist = [];
  g.userData.tick = t => { fl.userData.tick(t); let x = X0 + Math.sin(t * 1.6) * .08, y = .15 + Math.sin(t * 2.3) * .05, atras = false;
    if (o.atras != null) { const a = t - o.atras; if (a > 0) { const k = a < 1.3 ? eout(a / 1.3) : 1 - ease(clamp((a - 2.2) / 1.0)); x = X0 - k * 1.7; y += k * .35; atras = a < 1.6; } if (flecha) flecha.material.opacity = a > .1 && a < 2.2 ? Math.min(1, (a - .1) * 4) * (.75 + .25 * Math.sin(t * 10)) : 0; if (flecha) flecha.position.x = x - .5; }
    b.position.set(x, y, 0); animColibri(b, t, { atras }); hist.unshift([x, y]); if (hist.length > 40) hist.pop();
    trail.forEach((s, i) => { const h = hist[(i + 1) * 3]; if (!h || o.atras == null) { s.material.opacity = 0; return; } s.position.set(h[0] - .25, h[1] + .15, 0); s.material.opacity = Math.abs(h[0] - x) > .05 ? .5 * (1 - i / 10) : 0; s.scale.setScalar(.22 * (1 - i / 14)); }); };
  return g; }
// colibrí dormido en TORPOR: posado en una ramita de noche, alas recogidas, plumas infladas, luna y "z" que suben, termómetro que baja
export function colibriDormido(o = {}) { const g = new THREE.Group(); const rama = mesh(new THREE.CylinderGeometry(.05, .07, 3, 10), M.std('#5b4029', .85), 0, -.4, 0); rama.rotation.z = Math.PI / 2 - .08; g.add(rama);
  for (let j = 0; j < 4; j++) { const h = hoja(j % 2 ? '#2f6b32' : '#3c7d33', .55); h.position.set(-1.2 + j * .8, -.28, -.15 + (j % 2) * .25); h.rotation.set(.4, j, Math.PI / 2 + Math.sin(j * 2.2) * .9); g.add(h); }
  const b = colibri(o); b.position.set(0, -.05, 0); b.scale.setScalar(1.05); g.add(b);
  const luna = glow('#cfe3ff', 2.2, .55); luna.position.set(1.4, 1.5, -1.5); g.add(luna); g.add(mesh(new THREE.CircleGeometry(.32, 32), new THREE.MeshBasicMaterial({ color: col('#eef4ff') }), 1.4, 1.5, -1.52));
  const zs = [0, 1, 2].map(i => { const tx = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.font = '900 100px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('z', w / 2, h / 2); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(.35, .35), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); g.add(m); return m; });
  const termo = new THREE.Group(); termo.position.set(-1.35, .55, .1); g.add(termo); termo.add(mesh(new THREE.CylinderGeometry(.09, .09, 1.2, 14), M.vidrio(), 0, 0, 0)); termo.add(mesh(new THREE.SphereGeometry(.15, 14, 12), M.std('#4fb3ff', .3, 0, '#4fb3ff'), 0, -.66, 0)); const liq = mesh(new THREE.CylinderGeometry(.05, .05, 1, 10), M.std('#4fb3ff', .3, 0, '#4fb3ff'), 0, 0, 0); termo.add(liq);
  g.userData.tick = t => { animColibri(b, t, { dormido: true }); const k = clamp(t / 2.2); const hL = lerp(1.0, .25, eout(k)); liq.scale.y = hL; liq.position.y = -.6 + hL / 2; liq.material.color.set(k > .5 ? '#4fb3ff' : '#ff7a4a'); liq.material.emissive.set(k > .5 ? '#4fb3ff' : '#ff7a4a');
    zs.forEach((z, i) => { const a = (t * .5 + i / 3) % 1; z.position.set(.5 + a * .6, .4 + a * 1.1, .2); z.material.opacity = Math.sin(a * Math.PI); z.scale.setScalar(.6 + a * .8); }); };
  return g; }
// NEVERA {abre: s, frasco:true, aroma}: nevera blanca 3D; la puerta se abre sobre su bisagra, se prende la luz de adentro, sale vapor frío; adentro: leche, huevos, tomates, jarra de jugo y el frasco (con cara, tiritando de frío)
export function nevera(o = {}) { const g = new THREE.Group(); const bl = M.std('#f4f5f7', .3, .1), gris = M.std('#c9ced6', .35, .6); const Wd = 2.3, Hd = 3.9, Dd = 1.5;
  [[Wd, .08, Dd, 0, 0], [Wd, .08, Dd, 0, Hd], [.08, Hd, Dd, -Wd / 2, Hd / 2], [.08, Hd, Dd, Wd / 2, Hd / 2]].forEach(([w, h, d, x, y]) => g.add(mesh(rbox(w, h, d, .03), bl, x, y, 0)));
  const fondo = mesh(new THREE.PlaneGeometry(Wd, Hd), M.std('#eef4fb', .5, 0, '#dff0ff'), 0, Hd / 2, -Dd / 2 + .05); fondo.material.emissiveIntensity = 0; g.add(fondo);
  const luz = new THREE.PointLight(col('#e6f4ff'), 0, 5, 1.5); luz.position.set(0, Hd - .5, .2); g.add(luz); const lg = glow('#e6f4ff', 3.5, 0); lg.position.set(0, Hd - .4, .2); g.add(lg);
  const repisa = M.vidrio(); [1.1, 2.1, 3.0].forEach(y => g.add(mesh(new THREE.BoxGeometry(Wd - .12, .04, Dd - .2), repisa, 0, y, -.05)));
  g.add(mesh(rbox(Wd - .2, .6, Dd - .25, .05), M.std('#dfe9f2', .3, 0), 0, .4, -.05)); // cajón de verduras
  // contenido
  const leche = new THREE.Group(); leche.position.set(-.7, 2.14, -.2); g.add(leche); leche.add(mesh(new THREE.CylinderGeometry(.2, .2, .7, 16), M.std('#ffffff', .4), 0, .35, 0)); leche.add(mesh(new THREE.CylinderGeometry(.08, .08, .12, 12), M.std('#2b59c3', .4), 0, .76, 0));
  const jarra = new THREE.Group(); jarra.position.set(.65, 2.14, -.25); g.add(jarra); jarra.add(mesh(new THREE.CylinderGeometry(.24, .22, .65, 18, 1, true), M.vidrio(), 0, .33, 0)); jarra.add(mesh(new THREE.CylinderGeometry(.22, .2, .45, 18), M.std('#ffa62b', .3), 0, .25, 0));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(.11, 12, 10), M.std('#f5ead6', .6), -.75 + (i % 3) * .24, 3.12, .1 - Math.floor(i / 3) * .25)).children.at(-1).scale.y = 1.25;
  [[.35, 3.15, -.1], [.62, 3.15, .05], [.5, 3.15, -.3]].forEach(([x, y, z]) => g.add(mesh(new THREE.SphereGeometry(.15, 14, 12), M.std('#e0352b', .35), x, y, z)));
  [[-.4, .55, 0], [.1, .62, .05], [.5, .55, -.05]].forEach(([x, y, z], i) => g.add(mesh(new THREE.SphereGeometry(.16, 12, 10), M.std(['#7cb83a', '#f28c28', '#5aa63f'][i], .5), x, y + .18, z)));
  let fr = null; if (o.frasco !== false) { fr = frasco({ aroma: o.aroma }); fr.scale.setScalar(.34); fr.position.set(-.05, 1.14, .2); g.add(fr); }
  const escarcha = []; for (let i = 0; i < 18; i++) { const s = glow('#e6f6ff', .5, 0); s.material.blending = THREE.NormalBlending; g.add(s); escarcha.push(s); }
  // puerta con bisagra a la izquierda (repisas en la puerta)
  const pv = new THREE.Group(); pv.position.set(-Wd / 2 - .02, 0, Dd / 2); g.add(pv); const puerta = new THREE.Group(); puerta.position.x = Wd / 2 + .02; pv.add(puerta);
  puerta.add(mesh(rbox(Wd + .06, Hd + .06, .14, .06), bl, 0, Hd / 2, .07)); const asa = mesh(rbox(.08, 1.2, .1, .03), gris, Wd / 2 - .2, Hd / 2 + .4, .2); puerta.add(asa);
  [1.2, 2.4].forEach(y => { puerta.add(mesh(rbox(Wd - .3, .3, .25, .02), M.std('#e7eef5', .3), 0, y, -.13)); [-.6, -.2, .25].forEach((x, i) => puerta.add(mesh(new THREE.CylinderGeometry(.1, .1, .5, 12), M.std(['#3ea36a', '#c0392b', '#f2c14e'][i], .4), x, y + .3, -.13))); });
  const iman = mesh(new THREE.CircleGeometry(.14, 20), M.std('#ff5a5a', .4), -.4, 3.2, .145); puerta.add(iman);
  g.userData = { fr, tick(t) { const ab = o.abre ?? .4; const k = eout(win(t, ab, ab + .7)); pv.rotation.y = -k * 1.95; const on = win(t, ab + .1, ab + .3); luz.intensity = on * 9; lg.material.opacity = on * .55; fondo.material.emissiveIntensity = on * .5;
    escarcha.forEach((s, i) => { const a = ((t - ab) * .7 + i / 18) % 1; if (t < ab + .2) { s.material.opacity = 0; return; } s.position.set(-.9 + (i % 6) * .36 + Math.sin(t + i) * .1, 2.6 - a * 2.4, .7 + a * 1.2); s.scale.setScalar(.4 + a * 1.1); s.material.opacity = .22 * Math.sin(a * Math.PI) * on; });
    if (fr) { animFrasco(fr, t, { expr: k > .5 ? 'sorpresa' : 'serio', hablar: 0, bob: .3 }); fr.userData.rig.position.x = k > .5 ? Math.sin(t * 60) * .02 : 0; } } };
  return g; }
Object.assign(OBJETOS, {
  colibri: p => { const g = colibriFlor({}); g.position.y = -.3 + (p.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = t => g.userData.tick(t); return w; },
  colibriAtras: p => { const g = colibriFlor({ atras: p.atras ?? .9 }); g.position.y = -.3 + (p.alzar || 0); const w = new THREE.Group(); w.add(g); w.userData.tick = t => g.userData.tick(t); return w; },
  colibriSolo: p => { const b = colibri(p); b.scale.setScalar(1.5); const w = new THREE.Group(); w.add(b); w.userData.tick = t => { animColibri(b, t, {}); b.position.y = (p.alzar || 0) + Math.sin(t * 2) * .1; }; return w; },
  colibriDormido: p => { const g = colibriDormido(p); g.position.y = (p.alzar || 0); g.scale.setScalar(1.15); const w = new THREE.Group(); w.add(g); w.userData.tick = t => g.userData.tick(t); return w; },
  florTubular: p => _envolver(florTubular(p), p, .3),
  nevera: p => { const n = nevera(p); n.scale.setScalar(p.escalaNevera || .62); n.position.y = -1.25 + (p.alzar || 0); const w = new THREE.Group(); w.add(n); w.userData.tick = t => n.userData.tick(t); return w; },
});
const _sfxColibri = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; if (o === 'colibri' || o === 'colibriAtras' || o === 'colibriSolo') return [{ t: st + .05, tipo: 'aleteo', d: d - .15 }]; if (o === 'nevera') { const ab = p.abre ?? .4; return [{ t: st + ab, tipo: 'whoosh' }, { t: st + ab + .15, tipo: 'clic' }]; } return []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxColibri(st, d, p)]; });

// ---------------- helpers 2026-12-04 ----------------
function texCorazon(color = '#ff4f8b') { return canvasTex(128, 128, (c, w, h) => { c.fillStyle = color; c.beginPath(); c.moveTo(64, 112); c.bezierCurveTo(10, 72, 4, 40, 30, 22); c.bezierCurveTo(48, 10, 60, 22, 64, 34); c.bezierCurveTo(68, 22, 80, 10, 98, 22); c.bezierCurveTo(124, 40, 118, 72, 64, 112); c.fill(); }); }
function curvaCorazon(n = 80, s = 1) { const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push(new THREE.Vector3(s * 16 * Math.pow(Math.sin(a), 3) / 16, s * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16, 0)); } return new THREE.CatmullRomCurve3(pts, true); }
function corazonesSube(sc, n = 14, color = '#ff4f8b') { const tx = texCorazon(color); return Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: 0, depthWrite: false })); s.userData = { a: i * 2.39, v: .6 + (i % 4) * .2, dx: (i % 5 - 2) * .25 }; sc.add(s); return s; }); }
function animCorazones(hs, t0, t, cx, cy, cz) { hs.forEach((s, i) => { const u = s.userData; const a = t - t0 - i * .08; if (a < 0) { s.material.opacity = 0; return; } const k = (a * .55) % 1.4; s.position.set(cx + u.dx + Math.sin(a * 3 + u.a) * .25, cy + k * 2.6 * u.v, cz + .3); s.scale.setScalar(.25 + .2 * Math.sin(u.a)); s.material.opacity = .95 * clamp(1 - k / 1.4) * clamp(a * 4); }); }

// ======================= CHIVA (cierre de promo "le llega en chiva hasta el pueblo") =======================
// p = {aroma, lugar ('TU PUEBLO': letrero 📍), llega (fracción en que frena, .46), sticker, stickerY (~1500), stickerT, titulo}
// Carretera de montaña al atardecer (cordillera low-poly en 3 planos, cielo degradado, sol, nubes que se mueven, pinos, tienda de pueblo con toldo a rayas y letrero 📍);
// la CHIVA (bus de escalera colombiano: carrocería amarilla pintada a mano con franjas roja/azul/verde y rombos, nombre "LA ECOVITAL" en el techo, ventanas abiertas con bancas de colores,
// capó rojo con parrilla cromada y farolas, escalera atrás, parrilla en el techo con bultos, la caja y el frasco) llega por la carretera levantando polvo, pita "pi-piii", frena con cabeceo
// y el frasco salta del techo al pasto frente a la cámara y saluda entre chispas.
export function chivaBus(o = {}) { const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const AM = '#ffcf33', RO = '#e63946', AZ = '#1d4ed8', VE = '#2a9d8f';
  const lado = canvasTex(1024, 400, (c, w, h) => { c.fillStyle = AM; c.fillRect(0, 0, w, h); c.fillStyle = RO; c.fillRect(0, 0, w, 52); c.fillStyle = AZ; c.fillRect(0, 52, w, 14);
    for (let i = 0; i < 6; i++) { const x = 34 + i * 164; c.fillStyle = '#2a1a10'; rr(c, x, 84, 136, 132, 12); c.fill(); c.fillStyle = [RO, VE, AZ][i % 3]; c.fillRect(x + 10, 168, 116, 46); c.fillStyle = '#5a3a22'; c.fillRect(x + 10, 214, 116, 2); c.strokeStyle = RO; c.lineWidth = 6; rr(c, x - 4, 80, 144, 140, 14); c.stroke(); }
    c.fillStyle = VE; c.fillRect(0, 236, w, 26); c.fillStyle = RO; c.fillRect(0, 262, w, 14); c.fillStyle = AZ; c.fillRect(0, 276, w, 64); c.fillStyle = AM; for (let x = 10; x < w; x += 44) { c.beginPath(); c.moveTo(x, 308); c.lineTo(x + 14, 290); c.lineTo(x + 28, 308); c.lineTo(x + 14, 326); c.fill(); }
    c.fillStyle = RO; c.fillRect(0, 340, w, 60); c.fillStyle = '#ffffff'; c.font = '800 40px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LA ECOVITAL', w / 2, 28); c.fillStyle = AM; c.font = '700 34px P'; c.fillText('★  PAGO CONTRA ENTREGA  ★', w / 2, 371); });
  const atras = canvasTex(400, 400, (c, w, h) => { c.fillStyle = AM; c.fillRect(0, 0, w, h); c.fillStyle = RO; c.fillRect(0, 0, w, 52); c.fillStyle = AZ; c.fillRect(0, 276, w, 64); c.fillStyle = '#2a1a10'; rr(c, 60, 84, 280, 130, 12); c.fill(); c.fillStyle = RO; c.fillRect(0, 340, w, 60); });
  const mats = [M.std(AM, .55), new THREE.MeshStandardMaterial({ map: atras, roughness: .6 }), M.std(RO, .6), M.std('#222', .8), new THREE.MeshStandardMaterial({ map: lado, roughness: .55, envMap: ENV, envMapIntensity: .4 }), new THREE.MeshStandardMaterial({ map: lado, roughness: .55, envMap: ENV, envMapIntensity: .4 })];
  const caja = new THREE.Mesh(new THREE.BoxGeometry(4.3, 2.0, 1.95), mats); caja.position.set(-.35, 1.65, 0); caja.castShadow = true; body.add(caja);
  const techo = mesh(rbox(4.6, .14, 2.15, .05), M.std(RO, .55), -.35, 2.72, 0); body.add(techo);
  const rielM = M.std('#c9ced6', .3, .8); [-1, 1].forEach(s => { body.add(mesh(new THREE.CylinderGeometry(.035, .035, 4.4, 8), rielM, -.35, 3.02, s * 1.0)).children.at(-1).rotation.z = Math.PI / 2; for (let i = 0; i < 7; i++) body.add(mesh(new THREE.CylinderGeometry(.03, .03, .3, 6), rielM, -2.45 + i * .7, 2.87, s * 1.0)); });
  [[-1.9, .2, '#c9a46b'], [-1.35, -.45, '#8fb36b'], [-1.0, .45, '#d8c49a']].forEach(([x, z, c]) => { const b = mesh(new THREE.SphereGeometry(.38, 14, 10), M.std(c, .9), x, 3.0, z); b.scale.set(1.2, .7, .9); body.add(b); });
  const capo = mesh(rbox(1.15, 1.0, 1.7, .12), M.std(RO, .4, .1), 2.35, 1.12, 0); body.add(capo); body.add(mesh(rbox(.08, .7, 1.2, .03), M.std('#d9dde3', .2, 1), 2.94, 1.1, 0));
  for (let i = 0; i < 6; i++) body.add(mesh(new THREE.BoxGeometry(.03, .55, .05), M.std('#888', .3, .9), 2.99, 1.1, -.45 + i * .18));
  [-1, 1].forEach(s => { const f = mesh(new THREE.CylinderGeometry(.17, .17, .12, 18), M.std('#fff7d6', .2, 0, '#fff1b0'), 2.95, 1.5, s * .62); f.rotation.z = Math.PI / 2; body.add(f); const gl = glow('#fff1c4', 1.6, .6); gl.position.set(3.1, 1.5, s * .62); body.add(gl); });
  body.add(mesh(rbox(.12, .22, 2.0, .04), M.std('#d9dde3', .2, 1), 3.0, .62, 0)); // bómper
  const parab = mesh(new THREE.PlaneGeometry(1.7, .8), M.vidrio(), 1.82, 2.1, 0); parab.rotation.y = Math.PI / 2; body.add(parab);
  const esc = new THREE.Group(); esc.position.set(-2.55, 1.6, .55); body.add(esc); [-.25, .25].forEach(z => esc.add(mesh(new THREE.CylinderGeometry(.035, .035, 2.4, 8), rielM, 0, 0, z))); for (let i = 0; i < 6; i++) esc.add(mesh(new THREE.CylinderGeometry(.025, .025, .5, 6), rielM, 0, -1.0 + i * .4, 0)).children.at(-1).rotation.x = Math.PI / 2;
  const ruedas = [[-1.6, 1], [-1.6, -1], [2.25, 1], [2.25, -1]].map(([x, s]) => { const r = new THREE.Group(); r.position.set(x, .48, s * .98); const ll = mesh(new THREE.CylinderGeometry(.48, .48, .32, 24), M.std('#1a1a1a', .8)); ll.rotation.x = Math.PI / 2; r.add(ll); const rin = mesh(new THREE.CylinderGeometry(.24, .24, .34, 6), M.std(AM, .4, .3)); rin.rotation.x = Math.PI / 2; r.add(rin); g.add(r); return r; });
  g.userData = { body, ruedas }; return g; }
def('chiva', (p) => {
  const E = estudio({ fogNear: 30, fogFar: 95, bg: '#f4a56e' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false; E.motas.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a78d6'); gr.addColorStop(.45, '#a8b9ee'); gr.addColorStop(.75, '#ffb98a'); gr.addColorStop(1, '#ffdcae'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false }));
  cielo.position.set(0, 22, -70); sc.add(cielo); const sol = glow('#fff1c4', 14, .7); sol.position.set(12, 9, -68); sc.add(sol); sc.add(mesh(new THREE.CircleGeometry(1.8, 32), new THREE.MeshBasicMaterial({ color: col('#fff4d6'), fog: false }), 12, 9, -68.5));
  const nubes = []; for (let i = 0; i < 6; i++) { const n = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: 1, emissive: col('#ffe2cc'), emissiveIntensity: .45 }); [[0, 0, 1.5], [1.4, .2, 1.1], [-1.4, .1, 1.1], [.4, .9, 1.0]].forEach(([x, y, r]) => n.add(mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, 0))); n.scale.set(1.3, .55, .6); n.position.set(-40 + i * 15, 17 + (i % 3) * 3, -60); sc.add(n); nubes.push(n); }
  // cordillera en 3 planos
  [['#5f8f6a', -48, 16, 12], ['#4f8a4f', -34, 12, 9], ['#3f7f3a', -22, 8, 6]].forEach(([c, z, h, r], j) => { const m = new THREE.MeshStandardMaterial({ color: col(c), roughness: 1, flatShading: true }); for (let i = 0; i < 9; i++) { const mo = new THREE.Mesh(new THREE.ConeGeometry(r + (i % 3) * 2, h + ((i * 7) % 5) * 1.6, 7), m); mo.position.set(-44 + i * 11 + j * 4, (h) / 2 - 1, z - (i % 2) * 3); mo.rotation.y = i; sc.add(mo); } });
  const pasto = mesh(new THREE.PlaneGeometry(160, 60), M.std('#6aa84f', .95), 0, 0, -18); pasto.rotation.x = -Math.PI / 2; sc.add(pasto);
  const via = canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#3d3d44'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; for (let x = 0; x < w; x += 128) c.fillRect(x + 20, 29, 70, 6); c.fillStyle = '#e9e9e9'; c.fillRect(0, 2, w, 3); c.fillRect(0, h - 5, w, 3); }); via.wrapS = THREE.RepeatWrapping; via.repeat.set(16, 1);
  const carretera = new THREE.Mesh(new THREE.PlaneGeometry(90, 3.4), new THREE.MeshStandardMaterial({ map: via, roughness: .85 })); carretera.rotation.x = -Math.PI / 2; carretera.position.set(0, .02, 0); carretera.receiveShadow = true; sc.add(carretera);
  const pino = (x, z, s) => { const pg = new THREE.Group(); pg.add(mesh(new THREE.CylinderGeometry(.12, .16, 1, 8), M.std('#6b4a2e', .9), 0, .5, 0)); [[1.1, 1.8, 1.4], [.8, 1.5, 2.3], [.5, 1.1, 3.0]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshStandardMaterial({ color: col('#2f6b32'), roughness: .9, flatShading: true })); c.position.y = y; c.castShadow = true; pg.add(c); }); pg.position.set(x, 0, z); pg.scale.setScalar(s); sc.add(pg); };
  [[-9, -5, 1.2], [-6.5, -7.5, 1.4], [-12, -9, 1.6], [7.5, -6, 1.3], [10, -8.5, 1.5], [14, -5.5, 1.1], [-15, -4.5, 1.2], [5.5, -10, 1.7]].forEach(a => pino(...a));
  // tienda del pueblo con toldo a rayas
  const tienda = new THREE.Group(); tienda.position.set(4.2, 0, -4.4); sc.add(tienda); tienda.add(mesh(rbox(3.6, 2.6, 2.2, .05), M.std('#f6f0e0', .8), 0, 1.3, 0)); tienda.add(mesh(new THREE.BoxGeometry(1.0, 1.6, .05), M.std('#2a9d8f', .6), -.8, .8, 1.11)); tienda.add(mesh(new THREE.BoxGeometry(1.1, .8, .05), M.std('#2b3550', .3, 0, '#ffd98a'), .7, 1.3, 1.11));
  const toldo = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e63946'; c.fillRect(i * 32, 0, 32, h); } }); const tl = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.0), new THREE.MeshStandardMaterial({ map: toldo, side: THREE.DoubleSide, roughness: .8 })); tl.position.set(0, 2.45, 1.45); tl.rotation.x = -1.0; tienda.add(tl);
  const techoT = mesh(new THREE.ConeGeometry(2.7, 1.1, 4), M.std('#c9653f', .8), 0, 3.15, 0); techoT.rotation.y = Math.PI / 4; techoT.scale.z = .65; tienda.add(techoT);
  const lugar = p.lugar || 'TU PUEBLO'; const ltx = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#14233d'; rr(c, 6, 6, w - 12, h - 12, 40); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; rr(c, 14, 14, w - 28, h - 28, 34); c.stroke(); c.fillStyle = '#ffffff'; c.font = '800 112px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('📍 ' + lugar, w / 2, h / 2 + 6); });
  const letr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: ltx, toneMapped: false })); letr.position.set(-2.6, 2.3, -2.2); sc.add(letr); [-3.6, -1.6].forEach(x => sc.add(mesh(new THREE.CylinderGeometry(.05, .05, 2.3, 8), M.std('#6e4a2c', .85), x, 1.1, -2.25)));
  const C = chivaBus({}); sc.add(C); const cj = cajaEnvio({}); cj.scale.setScalar(.3); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.position.set(.3, 2.82, 0); C.userData.body.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.34); sc.add(fr);
  const polvo = []; for (let i = 0; i < 22; i++) { const s = glow('#e8d2a8', 1, 0); s.material.blending = THREE.NormalBlending; sc.add(s); polvo.push(s); }
  const chis = []; for (let i = 0; i < 24; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .24, 0); s.userData = { a: i / 24 * Math.PI * 2, v: .7 + (i % 5) * .22 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1500, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const XF = 0, DIST = 20;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tA = d * (p.llega ?? .46); nubes.forEach((n, i) => n.position.x = -40 + i * 15 + t * .35);
    const k = clamp(t / tA); const x = t < tA ? XF - DIST * Math.pow(1 - k, 2) : XF; const vel = t < tA ? 2 * DIST * (1 - k) / tA : 0; C.position.set(x, 0, 0);
    C.userData.ruedas.forEach(r => r.rotation.z = -(x + DIST) / .48); const sa = t - tA; C.userData.body.rotation.z = t < tA ? -.012 * clamp(vel / 6) + Math.sin(t * 13) * .006 : Math.sin(sa * 9) * Math.exp(-sa * 4) * .05; C.userData.body.position.y = Math.abs(Math.sin(t * 11)) * .03 * clamp(vel / 4);
    polvo.forEach((s, i) => { const per = 22 * .08; const tb = Math.floor((t - i * .08) / per) * per + i * .08; const age = t - tb; if (tb < 0 || tb > tA || age > 1.6) { s.material.opacity = 0; return; } const kb = clamp(tb / tA); const xb = XF - DIST * Math.pow(1 - kb, 2) - 1.9; s.position.set(xb - age * .5, .3 + age * .5, (i % 2 ? 1 : -1) * (.9 + age * .4)); s.scale.setScalar(.6 + age * 1.6); s.material.opacity = .5 * clamp(1 - age / 1.6) * clamp(2 * DIST * (1 - kb) / tA / 4); });
    const tJ = tA + .55, kJ = win(t, tJ, tJ + .8); C.updateMatrixWorld(true); const vb = new THREE.Vector3(.95, 2.88, 0); C.localToWorld(vb);
    if (t < tJ) { fr.position.copy(vb); fr.rotation.y = .4; fr.scale.setScalar(.34); } else { const kk = eout(kJ); fr.position.set(lerp(vb.x, 1.6, kk), lerp(vb.y, .02, kk) + Math.sin(kJ * Math.PI) * 1.5, lerp(vb.z, 2.6, kk)); fr.scale.setScalar(lerp(.34, .5, kk)); fr.rotation.y = kJ < 1 ? .4 + kJ * Math.PI * 2 : -.25 + Math.sin(t * 2) * .12; }
    animFrasco(fr, t, { expr: t > tA ? 'feliz' : 'sorpresa', saluda: t > tJ + 1.0, brazosArriba: t > tJ + .6 && t < tJ + 1.0, hablar: .12 });
    const tc = t - tJ - .8; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(fr.position.x + Math.cos(u.a) * r, .9 + Math.sin(u.a) * r * .8 + tc * .3, 3.0); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    const kc = ease(win(t, tA * .2, tA + .5)); const lx = lerp(x + .8, .9, kc); const pz = t > tJ ? win(t, tJ, d) * 1.3 : 0; cam.position.set(lx + lerp(7.0, 5.6, kc) - pz * .5, lerp(3.4, 3.0, kc), lerp(11.5, 10.6, kc) - pz); cam.lookAt(lx - .2, lerp(1.6, 1.35, kc), lerp(0, .9, kc));
    if (t > tA && t < tA + .2) cam.position.y += Math.sin(t * 60) * .03;
    if (st) st.set(win(t, p.stickerT ?? d * .78, (p.stickerT ?? d * .78) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.chiva = (st, d, p) => { const tA = d * (p.llega ?? .46); return [{ t: st + .05, tipo: 'motor', d: tA + .1 }, { t: st + tA - .55, tipo: 'corneta' }, { t: st + tA, tipo: 'golpe' }, { t: st + tA + .55, tipo: 'whoosh' }, { t: st + tA + 1.35, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .78), tipo: 'golpe' }] : [])]; };

// ======================= BANDEJA (cierre de promo "servido": cena con velas y campana de plata) =======================
// p = {aroma, abre (fracción en que se levanta la campana, .34), tarjeta ('TU PEDIDO|PAGAS AL RECIBIR'), sticker, stickerY (~1500), stickerT, titulo}
// Comedor de noche: pared oscura con guirnalda de bombillos cálidos y ventana con ciudad iluminada; mesa redonda con mantel blanco, 2 velas con llama que titila (luz que parpadea), rosa en florero,
// 2 copas de vidrio, tarjeta de mesa; plato con CAMPANA DE PLATA (cloche) que tiembla, se levanta girando hacia atrás con rayos de luz y vapor, y debajo está el frasco que se levanta, saluda y suelta corazones.
def('bandeja', (p) => {
  const E = estudio({ fogNear: 16, fogFar: 42, bg: '#140c18', halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.position.set(0, 5, -7);
  const pared = mesh(new THREE.PlaneGeometry(30, 14), M.std('#2a1a2c', .9), 0, 6, -6); sc.add(pared);
  const ven = new THREE.Group(); ven.position.set(2.8, 5.2, -5.9); sc.add(ven); const tx = texVentanas(7, '#1d2540', '#ffd98a'); ven.add(mesh(new THREE.PlaneGeometry(3.2, 4), new THREE.MeshStandardMaterial({ map: tx, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: .5 }))); [[0, 2.05, 3.4, .12], [0, -2.05, 3.4, .12], [-1.65, 0, .12, 4.2], [1.65, 0, .12, 4.2], [0, 0, .08, 4]].forEach(([x, y, w, h]) => ven.add(mesh(new THREE.BoxGeometry(w, h, .1), M.std('#e9e4da', .5), x, y, .05)));
  const bombs = []; for (let i = 0; i < 18; i++) { const x = -7 + i * .82, y = 8.4 - Math.sin(i / 17 * Math.PI) * 1.1 + (i % 2) * .05; const b = glow(['#ffcf7a', '#ffe9b0', PAL.acento][i % 3], .8, .7); b.position.set(x, y, -5.8); sc.add(b); bombs.push(b); sc.add(mesh(new THREE.SphereGeometry(.06, 8, 8), M.neon('#fff3c9'), x, y, -5.78)); }
  // mesa con mantel
  sc.add(mesh(new THREE.CylinderGeometry(2.75, 3.0, 2.0, 48, 1, true), M.std('#e9dbe2', .9), 0, 1.0, 0)); sc.children.at(-1).material.side = THREE.DoubleSide; const tope = mesh(new THREE.CylinderGeometry(2.75, 2.75, .06, 48), M.std('#efe3e8', .85), 0, 2.0, 0); sc.add(tope); const camino = mesh(new THREE.BoxGeometry(5.5, .01, .9), M.std(PAL.acento, .6), 0, 2.035, .3); sc.add(camino);
  const plato = mesh(new THREE.CylinderGeometry(1.05, .8, .07, 40), M.std('#ffffff', .25), 0, 2.07, .5); sc.add(plato); const borde = mesh(new THREE.TorusGeometry(1.0, .035, 8, 48), M.oro(), 0, 2.1, .5); borde.rotation.x = Math.PI / 2; sc.add(borde);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.4); fr.position.set(0, 2.1, .5); sc.add(fr);
  const plata = new THREE.MeshStandardMaterial({ color: col('#dfe3ea'), roughness: .12, metalness: 1, envMap: ENV, envMapIntensity: 1.5 });
  const cloche = new THREE.Group(); sc.add(cloche); const dom = mesh(new THREE.SphereGeometry(.98, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), plata); dom.scale.y = 1.12; cloche.add(dom); const aroC = mesh(new THREE.TorusGeometry(.98, .045, 10, 48), plata); aroC.rotation.x = Math.PI / 2; cloche.add(aroC); cloche.add(mesh(new THREE.SphereGeometry(.13, 16, 12), M.oro(), 0, 1.16, 0)); cloche.add(mesh(new THREE.CylinderGeometry(.05, .07, .1, 12), M.oro(), 0, 1.07, 0));
  const velas = [[-1.65, -.2], [1.65, -.2]].map(([x, z]) => { sc.add(mesh(new THREE.CylinderGeometry(.13, .13, .9, 16), M.std('#fff7e6', .7), x, 2.48, z)); sc.add(mesh(new THREE.CylinderGeometry(.22, .25, .08, 16), M.oro(), x, 2.06, z)); const ll = mesh(new THREE.SphereGeometry(.07, 12, 10), M.neon('#ffd36e'), x, 3.02, z); ll.scale.y = 1.9; sc.add(ll); const gl = glow('#ffb347', 1.3, .7); gl.position.set(x, 3.05, z); sc.add(gl); const pl = new THREE.PointLight(col('#ffb05a'), 6, 7, 1.6); pl.position.set(x, 3.2, z + .2); sc.add(pl); return { ll, gl, pl }; });
  const flor = new THREE.Group(); flor.position.set(.95, 2.03, -.85); sc.add(flor); flor.add(mesh(new THREE.CylinderGeometry(.13, .18, .7, 16), M.vidrio(), 0, .35, 0)); try { const ro = rosa({}); ro.scale.setScalar(.32); ro.position.y = .95; flor.add(ro); } catch (e) { flor.add(mesh(new THREE.SphereGeometry(.22, 14, 12), M.std('#e2335a', .5), 0, 1.1, 0)); }
  const copa = x => { const pts = [new THREE.Vector2(.0, 0), new THREE.Vector2(.25, 0), new THREE.Vector2(.04, .05), new THREE.Vector2(.03, .55), new THREE.Vector2(.18, .7), new THREE.Vector2(.26, 1.0), new THREE.Vector2(.24, 1.15)]; const c = mesh(new THREE.LatheGeometry(pts, 24), M.vidrio(), x, 2.03, -.6); sc.add(c); };
  copa(-.9); copa(-.45);
  const [l1, l2] = (p.tarjeta || 'TU PEDIDO|PAGAS AL RECIBIR').split('|'); const tt = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.strokeStyle = PAL.acento; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#2a1a2c'; c.textAlign = 'center'; c.font = '700 52px P'; c.fillText(l1, w / 2, 105); c.font = '900 50px P'; c.fillStyle = '#c0392b'; c.fillText(l2 || '', w / 2, 180); });
  const tarjeta = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .5), new THREE.MeshStandardMaterial({ map: tt, roughness: .8, side: THREE.DoubleSide })); tarjeta.position.set(-1.35, 2.3, 1.05); tarjeta.rotation.set(-.3, .45, 0); sc.add(tarjeta);
  const rayos = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 32, 1, true), new THREE.MeshBasicMaterial({ color: col('#fff1c4'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); rayos.position.set(0, 3.7, .5); rayos.rotation.x = Math.PI; sc.add(rayos);
  const destello = glow('#fff1c4', 3.5, 0); destello.position.set(0, 2.9, .7); sc.add(destello);
  const vapor = []; for (let i = 0; i < 10; i++) { const s = glow('#ffffff', .6, 0); s.material.blending = THREE.NormalBlending; sc.add(s); vapor.push(s); }
  const hs = corazonesSube(sc, 14, '#ff4f8b');
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1500, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tO = d * (p.abre ?? .34);
    velas.forEach((v, i) => { const f = .85 + .15 * Math.sin(t * 17 + i * 3) + .08 * Math.sin(t * 31 + i); v.ll.scale.set(1, 1.9 * f, 1); v.gl.material.opacity = .55 * f; v.pl.intensity = 5 * f; });
    bombs.forEach((b, i) => b.material.opacity = .45 + .3 * Math.sin(t * 2.2 + i * 1.3));
    const sh = t > tO - .6 && t < tO ? Math.sin(t * 46) * .025 : 0; const kL = eout(win(t, tO, tO + .75)); cloche.position.set(sh + kL * 1.2, 2.1 + kL * 3.4, .5 - kL * 2.6); cloche.rotation.x = -kL * 1.2; cloche.rotation.z += -kL * .5; cloche.rotation.z = sh * 2;
    rayos.material.opacity = .32 * Math.sin(clamp((t - tO) / 1.6) * Math.PI); rayos.rotation.y = t * .5; destello.material.opacity = .9 * Math.sin(clamp((t - tO) / .8) * Math.PI);
    vapor.forEach((s, i) => { const a = (t - tO) * .6 + i / 10; if (t < tO) { s.material.opacity = 0; return; } const ph = a % 1; s.position.set(Math.sin(i * 2.3) * .4, 2.4 + ph * 2.0, .5 + Math.cos(i * 1.7) * .3); s.scale.setScalar(.4 + ph * .9); s.material.opacity = .18 * Math.sin(ph * Math.PI) * clamp(1 - (t - tO) / 4); });
    const kU = win(t, tO + .3, tO + .9); fr.position.y = 2.1 + Math.sin(kU * Math.PI) * .45; fr.rotation.y = kU < 1 && kU > 0 ? kU * Math.PI * 2 : Math.sin(t * 1.5) * .15;
    animFrasco(fr, t, { expr: t > tO + .3 ? 'feliz' : 'serio', saluda: t > tO + 1.1, brazosArriba: t > tO + .7 && t < tO + 1.1, hablar: 0 });
    animCorazones(hs, tO + .6, t, 0, 2.8, .5);
    camara(cam, t, 0, d, [.4, 5.6, 9.6], [.1, 4.1, 6.6], [0, 2.4, .3], [0, 2.55, .5]);
    if (st) st.set(win(t, p.stickerT ?? d * .7, (p.stickerT ?? d * .7) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.bandeja = (st, d, p) => { const tO = d * (p.abre ?? .34); return [{ t: st + .2, tipo: 'tilin' }, { t: st + tO - .55, tipo: 'teclas', d: .5 }, { t: st + tO, tipo: 'whoosh' }, { t: st + tO + .05, tipo: 'ding' }, { t: st + tO + .9, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .7), tipo: 'golpe' }] : [])]; };

// ======================= CITA (formato CITA A CIEGAS / concurso de citas) =======================
// p = {a, b (héroes: aerosol, frasco, frasco2, nube o cualquier OBJETOS), etA, etB, aromaA, aromaB, persona {…}, elige (0 | 1; sin poner = sin revelar), revela (s), letrero ('¿CON QUIÉN SALES?' dentro del corazón; false = sin letrero, usar `titulo` abajo), sticker, stickerY, stickerT, titulo}
// Set de TV romántico: corazón de neón gigante en la pared, letrero, piso brillante; a la izquierda los 2 participantes en podios numerados (1 y 2) con reflectores, en el centro un PANEL DIVISORIO
// con corazones y a la derecha la persona que elige (piensa). Al revelar: el panel baja y se esconde en el piso, el reflector del elegido se pinta del color de acento, el otro se apaga,
// el elegido salta, salen corazones y la persona celebra.
def('cita', (p) => {
  const E = estudio({ bg: '#1a0e22', halo: '#ff4f8b', rejilla: true, fogNear: 16, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0;
  const neonC = new THREE.Mesh(new THREE.TubeGeometry(curvaCorazon(90, 1), 160, .07, 8, true), M.neon('#ff4f8b')); neonC.position.set(-.25, 2.9, -5.2); neonC.scale.setScalar(1.5); sc.add(neonC); const ng = glow('#ff4f8b', 7, .3); ng.position.set(-.25, 2.9, -5.3); sc.add(ng);
  const ltx = canvasTex(1024, 200, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.font = '900 104px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = PAL.acento; c.shadowBlur = 30; c.fillStyle = '#ffffff'; c.fillText(p.letrero || '¿CON QUIÉN SALES?', w / 2, h / 2); });
  const letr = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.25), new THREE.MeshBasicMaterial({ map: ltx, transparent: true, toneMapped: false, depthWrite: false })); letr.position.set(-.25, 3.0, -5.0); letr.scale.setScalar(.7); letr.visible = p.letrero !== false; sc.add(letr);
  const podio = (x, n) => { const g = new THREE.Group(); g.position.set(x, 0, 0); sc.add(g); g.add(mesh(new THREE.CylinderGeometry(.85, .95, .5, 32), M.std('#2a1838', .4, .3), 0, .25, 0)); const ar = mesh(new THREE.TorusGeometry(.9, .04, 8, 48), M.neon(PAL.acento), 0, .5, 0); ar.rotation.x = Math.PI / 2; g.add(ar);
    if (n) { const nt = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1a0e22'; c.font = '900 84px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 70); }); const pl = new THREE.Mesh(new THREE.CircleGeometry(.24, 32), new THREE.MeshBasicMaterial({ map: nt, toneMapped: false })); pl.position.set(0, .26, .93); g.add(pl); }
    const cono = new THREE.Mesh(new THREE.ConeGeometry(1.15, 6, 32, 1, true), new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cono.position.set(0, 3.5, 0); g.add(cono); const halo = glow('#ffffff', 2.4, 0); halo.position.set(0, .55, .2); g.add(halo); return { g, cono, halo }; };
  const P1 = podio(-2.15, '1'), P2 = podio(-.65, '2'), P3 = podio(1.75, null); [P1, P2, P3].forEach(P => P.g.scale.setScalar(.82));
  const A = crearHeroe(p.a || 'aerosol', { ...p, aroma: p.aromaA || p.aroma }), B = crearHeroe(p.b || 'frasco', { ...p, aroma: p.aromaB || p.aroma || 'lavanda' });
  [[A, P1], [B, P2]].forEach(([h, P]) => { h.obj.scale.setScalar(.62); h.obj.position.set(0, .5, 0); h.obj.rotation.y = .5; if (h.obj.position.y < .5) h.obj.position.y = .5; P.g.add(h.obj); });
  const pe = persona(p.persona || {}); pe.position.set(0, .5, 0); pe.scale.setScalar(.85); pe.rotation.y = -.5; P3.g.add(pe);
  const panTx = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff4f8b'); gr.addColorStop(1, '#b0306a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 30; y < h; y += 70) for (let x = (y / 70 % 2) * 40 + 20; x < w; x += 80) { c.beginPath(); c.moveTo(x, y + 18); c.bezierCurveTo(x - 22, y, x - 14, y - 14, x, y - 4); c.bezierCurveTo(x + 14, y - 14, x + 22, y, x, y + 18); c.fill(); } });
  const panel = new THREE.Group(); panel.position.set(.55, 0, 0); panel.scale.set(1, .85, .8); sc.add(panel); panel.add(mesh(rbox(.22, 3.6, 2.6, .06), new THREE.MeshStandardMaterial({ map: panTx, roughness: .5, emissive: col('#ff4f8b'), emissiveIntensity: .15 }), 0, 1.8, 0)); const bordeP = mesh(rbox(.26, .1, 2.7, .03), M.oro(), 0, 3.62, 0); panel.add(bordeP);
  const eA = etiqueta(cp, p.etA || 'PARTICIPANTE 1', { cls: 'b mini' }), eB = etiqueta(cp, p.etB || 'PARTICIPANTE 2', { cls: 'a mini' });
  const hs = corazonesSube(sc, 16, '#ff4f8b'); const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1480, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const el_ = p.elige; const Ps = [P1, P2]; const Hs = [A, B];
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tR = p.revela ?? d * .45; const rev = el_ != null && el_ >= 0; const kR = rev ? win(t, tR, tR + .5) : 0;
    neonC.material.color.set(Math.sin(t * 6) > -.6 ? '#ff4f8b' : '#ff8ab4'); ng.material.opacity = .25 + .08 * Math.sin(t * 6);
    [P1, P2, P3].forEach((P, i) => { const on = win(t, .1 + i * .25, .25 + i * .25); let op = .13 * on, c = '#ffffff'; if (rev && i < 2) { if (i === el_) { op = lerp(.13, .26, kR); c = PAL.acento; } else op = lerp(.13, .015, kR); } P.cono.material.opacity = op; P.cono.material.color.set(c); P.halo.material.opacity = op * 4; P.halo.material.color.set(c); });
    Hs.forEach((h, i) => { h.anim(t + i, d); if (rev && i === el_) { const j = t - tR; h.obj.position.y = .5 + (j > 0 && j < 1.2 ? Math.abs(Math.sin(j * 8)) * .35 * (1 - j / 1.2) : 0); h.obj.rotation.y = .5 + (j > 0 && j < .6 ? j / .6 * Math.PI * 2 : 0); } else if (rev) { h.obj.scale.setScalar(lerp(.62, .5, kR)); } });
    panel.position.y = -kR * 3.9; animPersona(pe, t, { accion: rev && t > tR + .2 ? 'celebrar' : 'pensar', k: 1, hablar: 0 });
    if (rev) animCorazones(hs, tR + .2, t, Ps[el_].g.position.x, 1.2, 0);
    camara(cam, t, 0, d, [-.2, 2.3, 12.6], [-.25, 2.15, 11.3], [-.2, .95, 0]);
    cam.updateMatrixWorld(); const [ax, ay] = proyectar(A.obj, cam, [0, 1.35, 0]), [bx, by] = proyectar(B.obj, cam, [0, 1.35, 0]); eA.set(Math.max(190, ax - 20), ay - 150, ax, ay, win(t, .3, .6) * (rev && el_ !== 0 ? 1 - kR * .6 : 1)); eB.set(bx + 20, by - 230, bx, by, win(t, .5, .8) * (rev && el_ !== 1 ? 1 - kR * .6 : 1));
    if (st) st.set(win(t, p.stickerT ?? (rev ? tR + .4 : d * .6), (p.stickerT ?? (rev ? tR + .4 : d * .6)) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.cita = (st, d, p) => { const tR = p.revela ?? d * .45; const rev = p.elige != null && p.elige >= 0; return [{ t: st + .1, tipo: 'clic' }, { t: st + .35, tipo: 'clic' }, { t: st + .6, tipo: 'clic' }, ...(rev ? [{ t: st + tR - .1, tipo: 'whoosh' }, { t: st + tR + .1, tipo: 'ding' }, { t: st + tR + .3, tipo: 'pop' }] : []), ...(p.sticker ? [{ t: st + (p.stickerT ?? (rev ? tR + .4 : d * .6)), tipo: 'golpe' }] : [])]; };
Object.assign(API, { colibri, animColibri, florTubular, colibriFlor, colibriDormido, nevera, chivaBus, texCorazon, curvaCorazon, corazonesSube, animCorazones }); // (2026-12-04)

// ======================= (2026-12-05) HORMIGAS ARRIERAS 3D ANIMADAS =======================
// hormiga(o): hormiga arriera (Atta) mirando hacia +x: gaster, pecíolo, tórax con espinas, cabeza en corazón, ojos, mandíbulas, antenas acodadas y 6 patas de 2 segmentos.
// animHormiga(a, t, {vel, quieta, mandibula}) = marcha en trípode (3 patas arriba, 3 abajo), antenas que tantean y cuerpo que rebota. o.hojaCarga = pedazo de hoja en las mandíbulas (vela verde).
// o.jinete = hormiguita mínima encima de la hoja. o.reina = hormiga culona (gaster enorme + alas). o.color.
const matHormiga = (c = '#9a4220', cc = .7) => new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .32, clearcoat: cc, clearcoatRoughness: .3, envMap: ENV, envMapIntensity: .9 });
function pedazoHoja(c = '#4caf50', s = 1) { const sh = new THREE.Shape(); sh.moveTo(-.7, 0); for (let i = 0; i <= 7; i++) { const x = -.7 + i * .2; sh.lineTo(x, (i % 2 ? -.06 : .02)); } sh.absarc(0, 0, .7, 0, Math.PI, false);
  const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: col(c), roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .6 })); m.geometry.translate(0, 0, -.012);
  const ner = mesh(new THREE.BoxGeometry(.02, .62, .03), M.std('#a5d6a7', .6), 0, .31, 0); m.add(ner); for (let i = -1; i <= 1; i += 2) { const n2 = mesh(new THREE.BoxGeometry(.012, .35, .03), ner.material, i * .14, .3, 0); n2.rotation.z = -i * .7; m.add(n2); } m.scale.setScalar(s); return m; }
export function hormiga(o = {}) {
  const g = new THREE.Group(); const cuerpo = new THREE.Group(); g.add(cuerpo); const reina = !!o.reina; const m = matHormiga(o.color || (reina ? '#7a2e14' : '#a2461f')); const pm = matHormiga(o.colorPatas || '#7a3218', .4);
  const gaster = mesh(new THREE.SphereGeometry(reina ? .62 : .4, 24, 18), m, reina ? -1.25 : -.95, reina ? .62 : .5, 0); gaster.scale.set(reina ? 1.45 : 1.25, 1, reina ? 1.05 : 1); cuerpo.add(gaster);
  if (reina) for (let i = 0; i < 5; i++) { const b = mesh(new THREE.TorusGeometry(.6 - Math.abs(i - 2) * .1, .012, 6, 30), M.std('#5a2010', .5), -1.25 + (i - 2) * .22, .62, 0); b.rotation.y = Math.PI / 2; b.scale.set(1, 1.0, 1.03); cuerpo.add(b); }
  [-.5, -.36].forEach((x, i) => cuerpo.add(mesh(new THREE.SphereGeometry(.09 + i * .02, 12, 10), m, x, .48, 0)));
  const torax = mesh(new THREE.CapsuleGeometry(.16, .42, 6, 12), m, 0, .52, 0); torax.rotation.z = Math.PI / 2 - .12; cuerpo.add(torax);
  [-1, 1].forEach(s => { [[.08, .66], [-.16, .63]].forEach(([x, y]) => { const e = mesh(new THREE.ConeGeometry(.04, .2, 6), m, x, y + .07, s * .08); e.rotation.set(s * .5, 0, .5); cuerpo.add(e); }); });
  const cab = new THREE.Group(); cab.position.set(.55, .6, 0); cuerpo.add(cab);
  const cr = mesh(new THREE.SphereGeometry(.3, 22, 16), m); cr.scale.set(.95, .9, 1.15); cab.add(cr); [-1, 1].forEach(s => cab.add(mesh(new THREE.SphereGeometry(.19, 16, 12), m, -.08, .14, s * .15)));
  [-1, 1].forEach(s => { const ojo = mesh(new THREE.SphereGeometry(.07, 12, 10), M.std('#120c0a', .15, .2), .17, .07, s * .27); cab.add(ojo); cab.add(mesh(new THREE.SphereGeometry(.022, 6, 6), M.neon('#ffffff'), .21, .1, s * .3)); });
  const mand = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(.26, -.08, s * .1); cab.add(pv); const md = mesh(new THREE.ConeGeometry(.055, .32, 6), pm, .14, 0, 0); md.rotation.z = -Math.PI / 2; md.rotation.x = s * .25; pv.add(md); pv.userData.s = s; return pv; });
  const ant = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(.18, .22, s * .12); cab.add(pv); const L1 = .45; pv.add(barraEntre(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.12, L1, s * .1), .022, pm)); const codo = new THREE.Group(); codo.position.set(.12, L1, s * .1); pv.add(codo); codo.add(barraEntre(new THREE.Vector3(0, 0, 0), new THREE.Vector3(.42, .08, s * .08), .025, pm)); codo.add(mesh(new THREE.SphereGeometry(.04, 8, 8), pm, .42, .08, s * .08)); pv.userData = { s, codo }; return pv; });
  // patas: 3 pares en el tórax; trípode A = (0,+), (1,-), (2,+)
  const patas = []; [.18, 0, -.2].forEach((x, i) => [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(x, .46, s * .1); cuerpo.add(pv); const kx = (1 - i) * .18, fx = (1 - i) * .42; const rod = new THREE.Vector3(kx, .2, s * .38), pie = new THREE.Vector3(fx, -.46, s * .72);
    pv.add(barraEntre(new THREE.Vector3(0, 0, 0), rod, .035, pm)); pv.add(barraEntre(rod, pie, .026, pm)); pv.add(mesh(new THREE.SphereGeometry(.04, 8, 6), pm, rod.x, rod.y, rod.z)); pv.userData = { s, grupo: (i % 2 === 0) === (s > 0) ? 0 : 1 }; patas.push(pv); }));
  let carga = null, jin = null; if (o.hojaCarga) { carga = new THREE.Group(); carga.position.set(.42, -.08, 0); cab.add(carga); const h = pedazoHoja(o.colorHoja || '#4caf50', o.tamHoja || 1); h.rotation.z = .32; h.position.set(-.1, -.02, 0); carga.add(h);
    if (o.jinete) { jin = hormiga({ escala: 1 }); jin.scale.setScalar(.26); jin.position.set(-.28, .72, 0); jin.rotation.z = .3; h.add(jin); jin.scale.setScalar(.26 / (o.tamHoja || 1)); } }
  let alas = null; if (reina) { const am = new THREE.MeshPhysicalMaterial({ color: col('#d8d2c0'), roughness: .15, transparent: true, opacity: .45, side: THREE.DoubleSide, iridescence: .8, envMap: ENV, depthWrite: false }); alas = [-1, 1].flatMap(s => [0, 1].map(k => { const pv = new THREE.Group(); pv.position.set(-.05 - k * .12, .7, s * .1); cuerpo.add(pv); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(-.6, .35 - k * .1, -1.9 + k * .4, .1); sh.quadraticCurveTo(-1.0, -.15, 0, 0); const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), am); a.rotation.x = s * Math.PI / 2; pv.add(a); pv.userData = { s, k }; return pv; })); }
  g.userData = { cuerpo, cab, patas, ant, mand, carga, jin, alas, reina };
  if (o.escala) g.scale.setScalar(o.escala); return g;
}
export function animHormiga(a, t, o = {}) { const u = a.userData; const v = o.vel ?? 1; const ph = t * 7 * v;
  u.patas.forEach(pv => { const f = ph + (pv.userData.grupo ? Math.PI : 0); const s = pv.userData.s; const sw = o.quieta ? Math.sin(t * 2 + s) * .04 : Math.sin(f) * .38, lift = o.quieta ? 0 : Math.max(0, Math.cos(f)) * .28; pv.rotation.y = sw; pv.rotation.x = -s * lift; });
  u.cuerpo.position.y = o.quieta ? 0 : Math.abs(Math.sin(ph)) * .025; u.cuerpo.rotation.z = o.quieta ? 0 : Math.sin(ph * 2) * .015;
  u.ant.forEach((pv, i) => { const s = pv.userData.s; pv.rotation.z = -.2 + Math.sin(t * 5 + i * 1.7) * .22; pv.rotation.x = s * (.25 + Math.sin(t * 3.3 + i) * .15); pv.userData.codo.rotation.z = -.5 + Math.sin(t * 4 + i) * .2; });
  const mo = o.mandibula ?? (u.carga ? 0 : .25 + .25 * Math.sin(t * 6)); u.mand.forEach(pv => pv.rotation.y = -pv.userData.s * mo);
  if (u.carga) u.carga.rotation.z = Math.sin(ph) * .05; if (u.jin) { animHormiga(u.jin, t + .3, { quieta: true }); u.jin.userData.cab.rotation.z = Math.sin(t * 3) * .15; }
  if (u.alas) u.alas.forEach(pv => { pv.rotation.y = (pv.userData.s) * (o.vuela ? Math.sin(t * 40 + pv.userData.k) * .6 : .05 + Math.sin(t * 2) * .03); });
}
// texturas de tierra
const texTierra = (base = '#6b4429', grano = '#3f2716') => texPuntos(base, grano, 1600, 2.2, .5);
// hormigasHoja: diorama — fila de hormigas que caminan por un caminito de tierra cargando pedazos de hoja (vela verde) desde una mata hasta el hormiguero (montículo con hueco), donde entran y desaparecen.
// p = {n (9), vel (.07), jinete:true (una lleva hormiguita encima), escalaHormiga (.3)}
export function hormigasHoja(p = {}) {
  const g = new THREE.Group(); const base = mesh(new THREE.CylinderGeometry(3.7, 3.9, .35, 48), new THREE.MeshStandardMaterial({ map: texTierra(), roughness: .95 }), 0, -.18, 0); g.add(base);
  const camino = mesh(new THREE.TorusGeometry(2.2, .32, 4, 40, 2.4), M.std('#8a6038', 1), 0, .005, 0); camino.rotation.x = -Math.PI / 2; camino.scale.z = .02; // marca del caminito
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(-3.0, 0, 1.6), new THREE.Vector3(-1.6, 0, 2.1), new THREE.Vector3(-.2, 0, 1.6), new THREE.Vector3(.9, 0, .7), new THREE.Vector3(1.6, 0, -.4), new THREE.Vector3(1.9, 0, -1.3)]);
  const trazo = mesh(new THREE.TubeGeometry(curva, 60, .26, 6), M.std('#9a6d42', 1)); trazo.scale.y = .04; g.add(trazo);
  // hormiguero: montículo de tierra suelta con hueco oscuro
  const mon = mesh(new THREE.ConeGeometry(1.15, .9, 28, 3, true), new THREE.MeshStandardMaterial({ map: texTierra('#8a5a34', '#4a2c18'), roughness: 1, side: THREE.DoubleSide }), 2.05, .4, -1.55); g.add(mon); const hueco = mesh(new THREE.CircleGeometry(.32, 24), M.std('#120a05', 1), 2.05, .86, -1.55); hueco.rotation.x = -Math.PI / 2; g.add(hueco);
  for (let i = 0; i < 40; i++) { const gr = mesh(new THREE.SphereGeometry(.05 + (i % 3) * .02, 6, 5), M.std(i % 2 ? '#7a4e2c' : '#a67448', 1), 2.05 + Math.cos(i * 2.4) * (.9 + (i % 5) * .12), .03, -1.55 + Math.sin(i * 2.4) * (.9 + (i % 5) * .12)); g.add(gr); }
  // mata con hojas (de donde salen las hojas) + pasto
  const mata = new THREE.Group(); mata.position.set(-2.9, 0, 1.2); g.add(mata); mata.add(mesh(new THREE.CylinderGeometry(.06, .09, 1.6, 8), M.std('#5d4a2a', .8), 0, .8, 0));
  for (let i = 0; i < 14; i++) { const h = hoja(i % 3 ? '#3f9a4b' : '#5bb85c', .85); const a = i * 2.4, y = .5 + (i % 5) * .26; h.position.set(Math.cos(a) * .35, y, Math.sin(a) * .35); h.rotation.set(Math.cos(a) * .8, -a, Math.PI / 2 - .5); mata.add(h); }
  for (let i = 0; i < 26; i++) { const a = i * 1.9, r = 2.6 + (i % 4) * .28; const b = mesh(new THREE.ConeGeometry(.04, .45 + (i % 3) * .15, 4), M.std(i % 2 ? '#5fae4f' : '#3f8f46', .8), Math.cos(a) * r, .2, Math.sin(a) * r); b.rotation.z = Math.sin(i) * .3; g.add(b); }
  const N = p.n || 9; const ants = []; for (let i = 0; i < N; i++) { const a = hormiga({ hojaCarga: i % 3 !== 2, jinete: p.jinete !== false && i === 1, tamHoja: .9 + (i % 2) * .2, colorHoja: ['#4caf50', '#66bb6a', '#7cb342'][i % 3] }); a.scale.setScalar(p.escalaHormiga || .3); g.add(a); ants.push(a); }
  const tg = new THREE.Vector3();
  g.userData.tick = t => { ants.forEach((a, i) => { const u = ((t * (p.vel || .07)) + i / N) % 1; const q = curva.getPointAt(u); a.position.copy(q); curva.getTangentAt(u, tg); a.rotation.y = Math.atan2(-tg.z, tg.x); const sEnt = u > .9 ? 1 - (u - .9) / .1 : (u < .05 ? u / .05 : 1); a.scale.setScalar((p.escalaHormiga || .3) * sEnt); a.position.y = u > .88 ? (u - .88) * 6.5 : 0; animHormiga(a, t + i * .37, { vel: 1.1 }); });
    mata.rotation.z = Math.sin(t * 1.2) * .03; };
  return g;
}
// hormigueroCorte: corte del suelo — capas de tierra con túneles y CÁMARAS donde está el jardín de hongo (esponja blanca) que crece; hormiguitas que recorren los túneles y en la superficie entran con hojas.
// p = {crece: s (el hongo crece de .55 a 1 desde ese segundo), durCrece (2)}
export function hormigueroCorte(p = {}) {
  const g = new THREE.Group(); const W = 6.4, Hh = 4.6, D = 1.2;
  const camaras = [[-1.5, -1.0, .9, .62], [1.2, -.6, .8, .55], [-.2, -2.6, 1.0, .65], [1.9, -2.9, .7, .5]]; const tuneles = [[[0.2, .05], [-.1, -.5], [-1.0, -.9]], [[0.2, .05], [.7, -.4], [1.0, -.6]], [[-1.2, -1.5], [-.7, -2.2], [-.4, -2.5]], [[1.3, -1.1], [1.6, -2.1], [1.85, -2.6]], [[.4, -2.6], [1.2, -2.8], [1.6, -2.9]]];
  const X = x => (x / W + .5) * 1024, Y = y => (-y / Hh) * 740;
  const tex = canvasTex(1024, 740, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7a4e2c'); gr.addColorStop(.35, '#6b4228'); gr.addColorStop(.7, '#5a361f'); gr.addColorStop(1, '#4a2c19'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 2200; i++) { c.globalAlpha = .25 + r() * .3; c.fillStyle = r() > .5 ? '#3a2212' : '#9a6a40'; c.beginPath(); c.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); c.fill(); }
    for (let i = 0; i < 26; i++) { c.globalAlpha = .7; c.fillStyle = ['#8d8273', '#a39a8c', '#6f665a'][i % 3]; c.beginPath(); c.ellipse(r() * w, 60 + r() * (h - 60), 6 + r() * 12, 4 + r() * 8, r() * 3, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = '#1c0f07'; c.lineCap = 'round'; c.lineWidth = 34; tuneles.forEach(tn => { c.beginPath(); tn.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.stroke(); });
    camaras.forEach(([x, y, rx, ry]) => { c.fillStyle = '#1c0f07'; c.beginPath(); c.ellipse(X(x), Y(y), rx / W * 1024, ry / Hh * 740, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(190,140,90,.55)'; c.lineWidth = 5; c.stroke(); });
    c.fillStyle = '#3f8f46'; c.fillRect(0, 0, w, 16); });
  const frente = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }); const lado = M.std('#5a361f', 1);
  const bloque = mesh(new THREE.BoxGeometry(W, Hh, D), [lado, lado, M.std('#4f8f3e', .9), lado, frente, lado], 0, -Hh / 2, 0); g.add(bloque);
  for (let i = 0; i < 40; i++) { const b = mesh(new THREE.ConeGeometry(.04, .3 + (i % 3) * .12, 4), M.std(i % 2 ? '#5fae4f' : '#3f8f46', .8), -W / 2 + .1 + i * (W - .2) / 39, .15, (i % 3 - 1) * .35); b.rotation.z = Math.sin(i) * .3; g.add(b); }
  const mon = mesh(new THREE.ConeGeometry(.75, .55, 24, 2, true), new THREE.MeshStandardMaterial({ map: texTierra('#8a5a34', '#4a2c18'), roughness: 1, side: THREE.DoubleSide }), .2, .27, 0); g.add(mon);
  // jardines de hongo (esponja) dentro de las cámaras
  const hongos = camaras.map(([x, y, rx, ry], i) => { const h = bultos(140, 1, .16, i % 2 ? '#ece6d6' : '#f2eee2', { casquete: 1.7, alto: 1, r: .9 }); const w2 = new THREE.Group(); w2.add(h); w2.position.set(x, y - ry * .2, D / 2 - .05); w2.scale.set(rx * .78, ry * .82, .35); g.add(w2);
    const puntos = []; for (let k = 0; k < 6; k++) { const pt = mesh(new THREE.SphereGeometry(.05, 8, 6), M.std('#ffffff', .3, 0, '#fff6d8'), x + Math.cos(k * 2.3) * rx * .45, y - ry * .15 + Math.sin(k * 1.7) * ry * .35, D / 2 + .08); g.add(pt); puntos.push(pt); } return { w2, puntos, rx, ry }; });
  // hormiguitas en los túneles (van y vienen)
  const rutas = tuneles.map(tn => new THREE.CatmullRomCurve3(tn.map(([x, y]) => new THREE.Vector3(x, y, D / 2 + .1)))); const mini = []; for (let i = 0; i < 10; i++) { const a = hormiga({ hojaCarga: i % 2 === 0, tamHoja: .8 }); a.scale.setScalar(.15); g.add(a); mini.push(a); }
  const sup = []; for (let i = 0; i < 4; i++) { const a = hormiga({ hojaCarga: true }); a.scale.setScalar(.2); g.add(a); sup.push(a); }
  const tg = new THREE.Vector3();
  g.userData.tick = t => { const k = p.crece != null ? ease(win(t, p.crece, p.crece + (p.durCrece || 2))) : 1; hongos.forEach((h, i) => { const s = lerp(.55, 1, k); h.w2.scale.set(h.rx * .78 * s, h.ry * .82 * s, .35); h.puntos.forEach((pt, j) => pt.scale.setScalar(clamp(k * 6 - j * .8) * (1 + .15 * Math.sin(t * 4 + j)))); });
    mini.forEach((a, i) => { const ru = rutas[i % rutas.length]; let u = ((t * .16) + i * .29) % 1; if (i % 2) u = 1 - u; const q = ru.getPointAt(u); a.position.copy(q); ru.getTangentAt(u, tg); if (i % 2) tg.negate(); a.rotation.set(0, tg.x < 0 ? Math.PI : 0, 0); a.rotateZ(Math.atan2(tg.y, Math.abs(tg.x))); animHormiga(a, t + i, { vel: 1.3 }); });
    sup.forEach((a, i) => { const u = ((t * .12) + i / 4) % 1; a.position.set(lerp(-3.0, .1, u), .02, .25); a.rotation.y = 0; a.scale.setScalar(.2 * (u > .9 ? (1 - u) * 10 : 1)); animHormiga(a, t + i * .5, { vel: 1.1 }); }); };
  g.position.y = 1.4; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w;
}
// hongoJardin: de cerca, la esponja del hongo con sus bolitas blancas (comida de las hormigas) y 3 hormigas que la cuidan; una pone un pedacito de hoja masticada.
export function hongoJardin(p = {}) {
  const g = new THREE.Group(); const h = bultos(380, 1.6, .2, '#efe9db', { casquete: 1.1, alto: .75, r: .85 }); g.add(h);
  const bol = []; for (let i = 0; i < 22; i++) { const a = i * 2.39996, y = 1 - (i + .5) / 22 * .9, r = Math.sqrt(1 - y * y); const b = mesh(new THREE.SphereGeometry(.075, 10, 8), M.std('#ffffff', .25, 0, '#fff3c9'), Math.cos(a) * r * 1.62, y * 1.25 + .06, Math.sin(a) * r * 1.62); g.add(b); bol.push(b); }
  const ants = [0, 1, 2].map(i => { const a = hormiga({ hojaCarga: i === 0, tamHoja: .5, colorHoja: '#7cb342' }); a.scale.setScalar(.34); g.add(a); return a; });
  g.userData.tick = t => { ants.forEach((a, i) => { const ang = t * .35 + i * 2.1; const r = 1.0 + i * .18; const y = Math.sqrt(Math.max(0, 1 - Math.pow(r / 1.65, 2))) * 1.2 + .02; a.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r); a.rotation.set(0, -ang - Math.PI / 2 * 0, 0); a.rotation.y = -ang - Math.PI / 2; a.rotation.z = 0; animHormiga(a, t + i, { vel: .8 }); }); bol.forEach((b, i) => b.scale.setScalar(1 + .2 * Math.sin(t * 3 + i))); };
  g.position.y = -.5; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w;
}
// mosca parasitoide (fórida) simple: cuerpo jorobado + 2 alas que baten
function moscaForida() { const g = new THREE.Group(); const mm = M.std('#2b2620', .5); const c = mesh(new THREE.SphereGeometry(.12, 12, 10), mm); c.scale.set(1.3, 1, 1); g.add(c); g.add(mesh(new THREE.SphereGeometry(.07, 10, 8), mm, .15, .02, 0)); [-1, 1].forEach(s => g.add(mesh(new THREE.SphereGeometry(.03, 6, 6), M.std('#a3261c', .3), .19, .05, s * .05)));
  const am = new THREE.MeshPhysicalMaterial({ color: col('#e8eef5'), transparent: true, opacity: .5, roughness: .1, side: THREE.DoubleSide, depthWrite: false }); const al = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(0, .08, s * .04); g.add(pv); const a = mesh(new THREE.CircleGeometry(.2, 16), am, -.12, 0, s * .12); a.scale.set(1.3, .55, 1); a.rotation.x = -Math.PI / 2; pv.add(a); pv.userData.s = s; return pv; });
  g.userData.tick = t => al.forEach(pv => pv.rotation.x = pv.userData.s * Math.sin(t * 60) * .6); return g; }
// hormigaJinete: hormiga grande con su hoja + hormiguita mínima encima; una mosca llega y la mínima la espanta (levanta la cabeza y abre mandíbulas), la mosca se va. p.llega (s, .6)
export function hormigaJinete(p = {}) {
  const g = new THREE.Group(); const a = hormiga({ hojaCarga: true, jinete: true, tamHoja: 1.15 }); a.scale.setScalar(.95); a.position.set(-.35, -1.0, 0); g.add(a); const mo = moscaForida(); mo.scale.setScalar(1.6); g.add(mo); const t0 = p.llega ?? .6;
  g.userData.tick = t => { animHormiga(a, t, { vel: .55 }); a.position.x = -.35 + Math.sin(t * .8) * .08; const u = a.userData; const kA = eout(win(t, t0, t0 + .9)); const kS = ease(win(t, t0 + 1.5, t0 + 2.3)); const pos = new THREE.Vector3(2.8, 1.6, 1.0).lerp(new THREE.Vector3(.35, .95, .35), kA); if (kS > 0) pos.lerp(new THREE.Vector3(3.2, 2.8, -.5), kS); mo.position.copy(pos); mo.position.y += Math.sin(t * 7) * .06; mo.rotation.y = kS > 0 ? -.6 : 2.6; mo.userData.tick(t);
    if (u.jin) { const amen = win(t, t0 + .6, t0 + 1.0) * (1 - win(t, t0 + 2.0, t0 + 2.4)); u.jin.userData.cab.rotation.z = .5 * amen + Math.sin(t * 9) * .12 * amen; u.jin.userData.mand.forEach(pv => pv.rotation.y = -pv.userData.s * .5 * amen); u.jin.position.y = .72 + .08 * amen; } };
  return g;
}
// hormigaCulona (reina de la arriera, con alas): de lado sobre una hoja, alas que tiemblan; p.vuela = baten.
export function hormigaCulona(p = {}) { const g = new THREE.Group(); const a = hormiga({ reina: true }); a.scale.setScalar(.85); a.position.set(.35, -.55, 0); g.add(a); const hj = hoja('#3f9a4b', 3.6); hj.rotation.set(-Math.PI / 2, 0, Math.PI / 2); hj.position.set(0, -.6, 0); hj.scale.set(1.25, 3.6, 3.6); g.add(hj);
  g.userData.tick = t => animHormiga(a, t, { quieta: true, vuela: p.vuela }); return g; }
Object.assign(OBJETOS, {
  hormiga: p => { const a = hormiga({ hojaCarga: p.hojaCarga, jinete: p.jinete }); a.position.y = -.5 + (p.alzar || 0); const w = new THREE.Group(); w.add(a); w.userData.tick = t => animHormiga(a, t, { quieta: !p.camina, vel: .8 }); return w; },
  hormigaHoja: p => { const a = hormiga({ hojaCarga: true, tamHoja: 1.1 }); a.position.set(-.3, -.75 + (p.alzar || 0), 0); const w = new THREE.Group(); w.add(a); w.userData.tick = t => animHormiga(a, t, { vel: .6 }); return w; },
  hormigasHoja: p => { const h = hormigasHoja(p); const w = new THREE.Group(); const inc = new THREE.Group(); inc.rotation.x = p.inclina ?? .38; inc.add(h); w.add(inc); w.userData.tick = h.userData.tick; return w; }, hormigueroCorte: p => hormigueroCorte(p), hongoJardin: p => hongoJardin(p), hormigaJinete: p => hormigaJinete(p), hormigaCulona: p => hormigaCulona(p),
  pedazoHoja: p => { const h = pedazoHoja('#4caf50', 1.8); h.position.y = -.5; const w = new THREE.Group(); w.add(h); return w; } });

// ======================= (2026-12-05) FÚTBOL: balón, estadio de noche y plantilla CANCHA =======================
// balon(r): balón de fútbol clásico (12 pentágonos negros sobre blanco, caras pintadas por cara en una icosfera).
export function balon(r = .22) { const geo = new THREE.IcosahedronGeometry(r, 4).toNonIndexed(); const P = geo.attributes.position; const cols = []; const ico = new THREE.IcosahedronGeometry(1, 0); const IP = ico.attributes.position; const vs = []; for (let i = 0; i < IP.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(IP, i).normalize(); if (!vs.some(w => w.distanceTo(v) < .01)) vs.push(v); }
  const c = new THREE.Vector3(); for (let i = 0; i < P.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(new THREE.Vector3().fromBufferAttribute(P, i + k)); c.normalize(); const neg = vs.some(v => v.angleTo(c) < .3); const cc = neg ? [.05, .05, .07] : [.95, .95, .95]; for (let k = 0; k < 3; k++) cols.push(...cc); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals(); return mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .6, envMap: ENV, envMapIntensity: .8 })); }
// marcador: tablero electrónico con 2 equipos, goles, minuto y una línea de mensaje que aparece después del gol
function texMarcador(o) { return canvasTex(1024, 360, (c, w, h, s = {}) => { const g1 = s.g1 ?? 0, g2 = s.g2 ?? 0, flash = s.flash || 0; c.fillStyle = '#05070c'; rr(c, 0, 0, w, h, 30); c.fill(); c.strokeStyle = PAL.acento; c.lineWidth = 10; rr(c, 8, 8, w - 16, h - 16, 26); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 20; x < w; x += 12) for (let y = 20; y < h; y += 12) c.fillRect(x, y, 6, 6);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 54px P'; c.fillStyle = '#ffffff'; c.fillText(o.local || 'LOCAL', w * .25, 70); c.fillText(o.visita || 'VISITA', w * .75, 70);
  c.font = '900 150px P'; c.fillStyle = flash > 0 && Math.floor(flash * 8) % 2 ? PAL.acento : '#ffd23f'; c.fillText(String(g1), w * .25, 190); c.fillStyle = '#ffd23f'; c.fillText(String(g2), w * .75, 190); c.fillStyle = '#ffffff'; c.font = '900 110px P'; c.fillText('-', w / 2, 180);
  c.font = '800 46px P'; c.fillStyle = '#ff5a5a'; c.fillText(s.min || o.minuto || "90'", w / 2, 70);
  if (s.msg) { c.fillStyle = PAL.acento; rr(c, 40, 278, w - 80, 66, 18); c.fill(); c.fillStyle = '#0b0f0c'; c.font = '900 46px P'; c.fillText(s.msg, w / 2, 312); } else { c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '700 36px P'; c.fillText(o.pie || 'EN VIVO ●', w / 2, 312); } }); }
// estadio de noche (lo usan `cancha` y el escenario 'cancha' de `persona`): pasto a rayas con líneas, arco con red, tribunas con hinchada de colores, 2 torres de luz, flashes de celulares
export function estadioNoche(g, o = {}) { const pasto = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f8f3a' : '#3aa046'; c.fillRect(0, i * 64, w, 64); } c.globalAlpha = .12; for (let i = 0; i < 3000; i++) { c.fillStyle = i % 2 ? '#1f6b2a' : '#5cc466'; c.fillRect((i * 97) % w, (i * 53 + (i * i) % 29) % h, 2, 5); } c.globalAlpha = 1; }); pasto.wrapS = pasto.wrapT = THREE.RepeatWrapping; pasto.repeat.set(5, 5);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: pasto, roughness: .9 })); piso.rotation.x = -Math.PI / 2; piso.position.y = .01; piso.receiveShadow = true; g.add(piso);
  const lin = M.std('#f4f4f4', .6, 0, '#cfd8cf'); const L = (w, d, x, z) => g.add(mesh(new THREE.BoxGeometry(w, .02, d), lin, x, .025, z)); const zA = o.zArco ?? -5;
  L(16, .1, 0, zA); L(.1, 3.6, -4.6, zA + 1.8); L(.1, 3.6, 4.6, zA + 1.8); L(9.3, .1, 0, zA + 3.6); L(.1, 1.3, -2.1, zA + .65); L(.1, 1.3, 2.1, zA + .65); L(4.3, .1, 0, zA + 1.3); const pen = mesh(new THREE.CircleGeometry(.12, 16), lin, 0, .03, zA + 2.6); pen.rotation.x = -Math.PI / 2; g.add(pen);
  const arco = mesh(new THREE.TorusGeometry(1.6, .05, 6, 40, Math.PI * .7), lin, 0, .03, zA + 3.6); arco.rotation.x = -Math.PI / 2; arco.rotation.z = Math.PI * .15 + Math.PI; g.add(arco);
  // arco con red
  const blanco = M.std('#ffffff', .3, .2); const AW = 4.2, AH = 1.9, AD = 1.4; [-1, 1].forEach(s => g.add(mesh(new THREE.CylinderGeometry(.07, .07, AH, 12), blanco, s * AW / 2, AH / 2, zA))); const trav = mesh(new THREE.CylinderGeometry(.07, .07, AW + .14, 12), blanco, 0, AH, zA); trav.rotation.z = Math.PI / 2; g.add(trav);
  const redTex = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; for (let i = 0; i <= w; i += 21) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }); redTex.wrapS = redTex.wrapT = THREE.RepeatWrapping;
  const redM = (rx, ry) => { const t = redTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .2, side: THREE.DoubleSide, roughness: .8, emissive: col('#ffffff'), emissiveIntensity: .15 }); };
  const fondoGeo = new THREE.PlaneGeometry(AW, AH, 14, 8); const fondo = new THREE.Mesh(fondoGeo, redM(5, 2.4)); fondo.position.set(0, AH / 2, zA - AD); g.add(fondo); const base0 = Float32Array.from(fondoGeo.attributes.position.array);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(AW, AD), redM(5, 1.8)); techo.rotation.x = -Math.PI / 2 + .25; techo.position.set(0, AH - .08, zA - AD / 2); g.add(techo); [-1, 1].forEach(s => { const lado = new THREE.Mesh(new THREE.PlaneGeometry(AD, AH), redM(1.8, 2.4)); lado.rotation.y = Math.PI / 2; lado.position.set(s * AW / 2, AH / 2, zA - AD / 2); g.add(lado); });
  // tribunas con hinchada
  const hin = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#141a2a'; c.fillRect(0, 0, w, h); let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; const cs = ['#ffd23f', '#e63946', '#1d4e89', '#ffffff', PAL.acento, '#2a9d8f', '#f4a261']; for (let y = 8; y < h; y += 18) for (let x = 4; x < w; x += 13) { c.fillStyle = cs[Math.floor(r() * cs.length)]; c.globalAlpha = .55 + r() * .45; c.beginPath(); c.arc(x + r() * 4, y + r() * 3, 4.5, 0, 7); c.fill(); c.fillStyle = '#e0b48c'; c.globalAlpha = .7; c.beginPath(); c.arc(x + 1, y - 6, 2.6, 0, 7); c.fill(); } c.globalAlpha = 1; }); hin.wrapS = THREE.RepeatWrapping; hin.repeat.set(2, 1);
  const trib = []; for (let k = 0; k < 3; k++) { const t2 = mesh(new THREE.BoxGeometry(46, 2.4, .3), [M.std('#141a2a', .9), M.std('#141a2a', .9), M.std('#141a2a', .9), M.std('#141a2a', .9), new THREE.MeshStandardMaterial({ map: hin, roughness: .9, emissive: col('#ffffff'), emissiveMap: hin, emissiveIntensity: .35 }), M.std('#141a2a', .9)], 0, 1.4 + k * 2.3, -12 - k * 2.2); t2.rotation.x = -.35; g.add(t2); trib.push(t2); }
  g.add(mesh(new THREE.BoxGeometry(46, .9, .4), M.std(PAL.acento, .5, 0, PAL.acento), 0, .45, -10.6)); // valla publicitaria con el color de acento
  // torres de luz
  const torres = [-1, 1].map(s => { const tg = new THREE.Group(); tg.position.set(s * 10.5, 0, -11); g.add(tg); tg.add(mesh(new THREE.CylinderGeometry(.18, .3, 14, 8), M.std('#9aa3b5', .4, .6), 0, 7, 0)); const panel = mesh(new THREE.BoxGeometry(2.6, 1.6, .3), M.std('#d8dde8', .3, .4), 0, 14.2, 0); panel.rotation.x = .3; tg.add(panel);
    for (let i = 0; i < 6; i++) { const b = mesh(new THREE.CircleGeometry(.28, 16), M.neon('#ffffff'), -.85 + (i % 3) * .85, 14.55 - Math.floor(i / 3) * .7, .2); b.rotation.x = .3; tg.add(b); } const gl = glow('#eef4ff', 9, .55); gl.position.set(0, 14.2, .8); tg.add(gl); return tg; });
  const flashes = []; for (let i = 0; i < 14; i++) { const f = glow('#ffffff', .5, 0); f.position.set(-16 + (i * 7.3) % 32, 1.5 + (i % 3) * 2.3, -11.6 - (i % 3) * 2.2); g.add(f); flashes.push(f); }
  const dummy = new THREE.Vector3();
  g.userData.red = { geo: fondoGeo, base0 }; g.userData.bulge = (k, x = 0, y = 1) => { const P = fondoGeo.attributes.position; for (let i = 0; i < P.count; i++) { const bx = base0[i * 3], by = base0[i * 3 + 1]; const d2 = (bx - x) ** 2 + (by - (y - AH / 2)) ** 2; P.setZ(i, -k * 1.1 * Math.exp(-d2 / 1.2)); } P.needsUpdate = true; };
  g.userData.tick = (t, fiesta = 0) => { flashes.forEach((f, i) => { const on = ((Math.sin(t * (3 + i * .7) + i * 5) > .93) ? 1 : 0) + fiesta * (Math.sin(t * 9 + i) > .5 ? 1 : 0); f.material.opacity = .9 * Math.min(1, on); }); trib.forEach((t2, k) => t2.position.y = 1.4 + k * 2.3 + (fiesta ? Math.abs(Math.sin(t * 8 + k)) * .08 * fiesta : 0)); };
  return g;
}
// confeti de papelitos (planos de colores que caen girando)
function confeti(sc, n = 60) { const cs = ['#ffd23f', '#e63946', '#3ee6b3', '#ffffff', '#b98cff', '#ff8a3d']; const arr = []; for (let i = 0; i < n; i++) { const m = mesh(new THREE.PlaneGeometry(.12, .2), new THREE.MeshBasicMaterial({ color: col(cs[i % cs.length]), side: THREE.DoubleSide, transparent: true, opacity: 0 })); m.castShadow = false; sc.add(m); m.userData = { x: (Math.sin(i * 12.9) * .5) * 7, z: Math.cos(i * 7.7) * 2.5, v: .8 + (i % 7) * .18, r: i }; arr.push(m); } return arr; }
function animConfeti(arr, t0, t, cx = 0, cz = 0, alto = 6) { arr.forEach(m => { const u = m.userData, a = t - t0; if (a < 0) { m.material.opacity = 0; return; } m.material.opacity = clamp(1.5 - a / 3); m.position.set(cx + u.x + Math.sin(a * 2 + u.r) * .4, alto - a * u.v * 1.6, cz + u.z); m.rotation.set(a * 4 + u.r, a * 3, a * 2 + u.r); }); }
// CANCHA (2026-12-05, formato NARRACIÓN DE PARTIDO): estadio de noche con hinchada, torres de luz y flashes; marcador electrónico gigante (local vs visita con goles, minuto y mensaje).
// p = {local ('NOVIO'), visita ('SUDOR'), goles:[0,0] (marcador inicial), gol (fracción en que el frasco patea y es GOL; sin poner = el frasco hace "dominadas" con el balón), aroma, persona {…} (jugador al lado que celebra), mensaje (texto que sale en el marcador después del gol, p. ej. 'PAGAS AL RECIBIR 💵'), minuto ("90'"), pie, caja:true (caja de envío al lado = cierre), sticker, stickerY, stickerT, titulo}
// Al gol: patada (golpe seco), el balón vuela en arco al ángulo, la RED SE INFLA, destello, confeti, la tribuna salta con flashes, el marcador titila y suma +1 al local, el frasco celebra con los brazos arriba y saluda. SFX: silbato, patada, estadio (rugido de la hinchada).
def('cancha', (p) => {
  const E = estudio({ fogNear: 22, fogFar: 60, bg: '#060a16', halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.position.set(0, 9, -16); E.halo.scale.set(30, 14, 1);
  const est = new THREE.Group(); sc.add(est); estadioNoche(est, {});
  const spot = new THREE.SpotLight(col('#f2f6ff'), 160, 40, .6, .5, 1.2); spot.position.set(-6, 14, 8); spot.target.position.set(0, 0, 0); sc.add(spot); sc.add(spot.target);
  const [g1, g2] = p.goles || [0, 0]; const mt = texMarcador(p); redraw(mt, { g1, g2, min: p.minuto }); const tablero = new THREE.Group(); tablero.position.set(p.marcadorX ?? 0, p.marcadorY ?? 4.1, -9.5); sc.add(tablero);
  tablero.add(mesh(new THREE.BoxGeometry(5.9, 2.2, .3), M.std('#1b2232', .4, .5), 0, 0, -.2)); tablero.add(new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.97), new THREE.MeshBasicMaterial({ map: mt, toneMapped: false }))); [-1.8, 1.8].forEach(x => tablero.add(mesh(new THREE.CylinderGeometry(.1, .1, 4, 8), M.std('#9aa3b5', .4, .6), x, -2.9, -.2)));
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.5); fr.position.set(-.55, 0, 2.6); fr.rotation.y = .5; sc.add(fr);
  const bal = balon(.24); bal.position.set(.35, .24, 2.75); sc.add(bal);
  let pe = null; if (p.persona) { pe = persona(p.persona); pe.scale.setScalar(.6); pe.position.set(-1.45, 0, 1.2); pe.rotation.y = .4; sc.add(pe); }
  let cj = null; if (p.caja) { cj = cajaEnvio({}); cj.scale.setScalar(.42); cj.userData.abrir(1); cj.position.set(1.45, 0, 2.0); cj.rotation.y = -.45; sc.add(cj); }
  const dest = glow('#ffffff', 4, 0); dest.position.set(.9, 1.4, -5.2); sc.add(dest); const conf = confeti(sc, 70);
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1500, cls: 'grande', rot: -6 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const gol = p.gol != null; let ultimo = '';
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tK = d * (p.gol ?? .4); const vuelo = .55; const tG = tK + vuelo; const fiesta = gol ? win(t, tG, tG + .3) : 0; est.userData.tick(t, fiesta);
    if (gol) { // carrera corta, patada y vuelo del balón al ángulo
      const kc = win(t, 0, tK); fr.position.set(lerp(-1.4, -.15, ease(kc)), t < tK ? Math.abs(Math.sin(t * 9)) * .12 : 0, lerp(3.1, 2.75, ease(kc)));
      const kv = win(t, tK, tG); const A = new THREE.Vector3(.35, .24, 2.75), B = new THREE.Vector3(1.25, 1.45, -5.6); if (t < tK) { bal.position.copy(A); } else if (t < tG) { bal.position.lerpVectors(A, B, kv); bal.position.y += Math.sin(kv * Math.PI) * 1.6; bal.rotation.x -= .4; bal.rotation.z += .2; } else { const a = t - tG; bal.position.set(1.25, Math.max(.24, 1.45 - a * 2.2), -5.85 + Math.min(.5, a) * .3); bal.rotation.x -= .05; }
      est.userData.bulge(t > tG ? Math.sin(clamp((t - tG) / .7) * Math.PI) * (1 - clamp((t - tG - .7) / .6)) : 0, 1.25, 1.45); dest.material.opacity = .95 * Math.sin(clamp((t - tG) / .5) * Math.PI);
      const sc_ = { g1: g1 + (t > tG ? 1 : 0), g2, min: p.minuto, flash: t > tG && t < tG + 1.5 ? (t - tG) : 0, msg: t > tG + 1.0 ? p.mensaje : '' }; const key = JSON.stringify([sc_.g1, sc_.msg, Math.floor((sc_.flash || 0) * 8) % 2]); if (key !== ultimo) { redraw(mt, sc_); ultimo = key; }
      animFrasco(fr, t, { expr: t > tG ? 'feliz' : (t > tK - .3 ? 'sorpresa' : 'feliz'), brazosArriba: t > tG && t < tG + 1.3, saluda: t > tG + 1.3, salto: t > tG && t < tG + 1.3 ? 1 : 0, hablar: .1, ladeo: t > tK - .15 && t < tK + .15 ? -.25 : 0 }); fr.rotation.y = t > tG + .2 ? lerp(.5, -.15, win(t, tG + .2, tG + .7)) : .5;
      animConfeti(conf, tG + .1, t, .2, .5, 6.5);
    } else { // dominadas: el balón rebota sobre la tapa del frasco
      fr.position.set(-.15, 0, 2.7); const b = Math.abs(Math.sin(t * 3.6)); bal.position.set(-.15 + Math.sin(t * 1.8) * .05, 1.12 + b * 1.1, 2.75); bal.rotation.x = t * 3; animFrasco(fr, t, { expr: 'feliz', hablar: .15, ladeo: Math.sin(t * 3.6) * .05 }); fr.rotation.y = .1 + Math.sin(t * 1.2) * .1;
      est.userData.bulge(0); dest.material.opacity = 0; animConfeti(conf, 1e9, t); }
    if (pe) animPersona(pe, t, { accion: gol ? (t > tG ? 'celebrar' : 'señalar') : 'hablar', k: 1, hablar: gol ? 0 : .5 });
    if (cj) cj.rotation.y = -.45 + Math.sin(t * 2) * .03;
    // cámara: lateral-frontal, sigue el balón y al gol se acerca al frasco
    if (gol) { const k0 = ease(win(t, 0, tK)), kv = ease(win(t, tK, tG)), kf = ease(win(t, tG + .2, tG + 1.4)); cam.position.set(lerp(lerp(1.6, .9, k0), .3, kf), lerp(2.7, 2.55, kf), lerp(lerp(11.6, 11.0, k0) - kv * .4, 10.5, kf)); cam.lookAt(lerp(lerp(.1, .3, kv), -.1, kf), lerp(lerp(2.0, 2.3, kv), 2.0, kf), lerp(lerp(-.6, -2.0, kv), .2, kf)); if (t > tG && t < tG + .25) cam.position.y += Math.sin(t * 70) * .05; }
    else camara(cam, t, 0, d, [1.4, 2.6, 11.8], [.6, 2.4, 10.4], [0, 2.1, -.8], [0, 1.9, .2]);
    if (st) st.set(win(t, p.stickerT ?? (gol ? tG + .15 : d * .55), (p.stickerT ?? (gol ? tG + .15 : d * .55)) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.cancha = (st, d, p) => { const gol = p.gol != null; const tK = d * (p.gol ?? .4), tG = tK + .55; return gol ? [{ t: st + .05, tipo: 'estadio', d: d - .1, fuerte: tG }, { t: st + tK, tipo: 'patada' }, { t: st + tG, tipo: 'golpe' }, { t: st + tG + .05, tipo: 'silbato', largo: true }, ...(p.sticker ? [{ t: st + (p.stickerT ?? tG + .15), tipo: 'pop' }] : [])] : [{ t: st + .05, tipo: 'estadio', d: d - .1 }, { t: st + .15, tipo: 'silbato' }, ...[...Array(Math.max(1, Math.floor(d * 3.6 / Math.PI)))].map((_, i) => ({ t: st + (i + .5) * Math.PI / 3.6, tipo: 'patada', suave: true })), ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .55), tipo: 'golpe' }] : [])]; };
// escenario 'cancha' para `persona`/`respuesta`: estadio de noche detrás de la persona
function escenarioCancha(g) { const e = new THREE.Group(); e.position.set(0, 0, 3.5); g.add(e); estadioNoche(e, { zArco: -9.5 }); const tk = e.userData.tick; g.userData.tick = t => tk(t, 0); }

// ======================= (2026-12-05) GLOBOS (cierre de promo "te llega volando al balcón") =======================
// p = {aroma, lugar ('TU BALCÓN': letrero 📍 en la baranda), llega (fracción en que aterriza, .45), colores:[…] (globos), sticker, stickerY (~1600), stickerT, titulo}
// Tarde soleada con cielo degradado y nubes; fachada de edificio de apartamentos color pastel con ventanas y un balcón al frente (piso, baranda, matera con flores); la caja de envío sube colgando de un racimo de 9 globos brillantes con cuerdas que se mecen,
// llega al balcón, aterriza con rebote y golpe, las cuerdas se sueltan y los globos se van al cielo girando, la caja se abre y el frasco salta frente a la cámara, gira y saluda entre chispas.
def('globos', (p) => {
  const E = estudio({ fogNear: 30, fogFar: 90, bg: '#9fd0f5' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.visible = false; E.piso.visible = false; E.motas.visible = false;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), new THREE.MeshBasicMaterial({ map: canvasTex(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3d7fd9'); gr.addColorStop(.6, '#9fd0f5'); gr.addColorStop(1, '#ffe3c2'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), fog: false })); cielo.position.set(0, 20, -50); sc.add(cielo);
  const sol = glow('#fff6d6', 16, .8); sol.position.set(-14, 22, -48); sc.add(sol);
  const nubes = []; for (let i = 0; i < 7; i++) { const n = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col('#ffffff'), roughness: 1, emissive: col('#ffffff'), emissiveIntensity: .35 }); [[0, 0, 1.5], [1.4, .2, 1.1], [-1.4, .1, 1.1], [.4, .9, 1.0]].forEach(([x, y, r]) => n.add(mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, 0))); n.scale.set(1.4, .6, .6); n.position.set(-30 + i * 10, 10 + (i % 3) * 4, -40); sc.add(n); nubes.push(n); }
  // fachada con ventanas (de día) y balcón al frente
  const fach = canvasTex(512, 1024, (c, w, h) => { c.fillStyle = '#f2d1b3'; c.fillRect(0, 0, w, h); for (let y = 30; y < h; y += 170) for (let x = 40; x < w; x += 160) { c.fillStyle = '#ffffff'; c.fillRect(x - 8, y - 8, 116, 136); c.fillStyle = '#7fb6de'; c.fillRect(x, y, 100, 120); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x + 8, y + 8, 30, 104); c.fillStyle = '#e9b48f'; c.fillRect(x - 10, y + 128, 120, 12); } });
  const edificio = mesh(new THREE.BoxGeometry(12, 22, 1), [M.std('#e4bf9e', .9), M.std('#e4bf9e', .9), M.std('#e4bf9e', .9), M.std('#e4bf9e', .9), new THREE.MeshStandardMaterial({ map: fach, roughness: .9 }), M.std('#e4bf9e', .9)], 0, 2, -3.2); sc.add(edificio);
  const puerta = mesh(new THREE.BoxGeometry(1.6, 2.6, .1), M.std('#2b4f6e', .3, .1), -1.2, 1.3, -2.65); sc.add(puerta); sc.add(mesh(new THREE.BoxGeometry(1.4, 2.4, .02), new THREE.MeshStandardMaterial({ color: col('#bfe1f5'), roughness: .05, metalness: .2, emissive: col('#ffe9c4'), emissiveIntensity: .25 }), -1.2, 1.3, -2.58));
  const balc = new THREE.Group(); sc.add(balc); balc.add(mesh(new THREE.BoxGeometry(6.4, .25, 3.2), M.std('#e9e4da', .6), 0, -.13, -1.1)); const bm = M.std('#2d3142', .35, .7);
  balc.add(mesh(new THREE.BoxGeometry(6.4, .1, .14), M.std('#8a5a36', .5), 0, 1.0, .45)); [-3.2, 3.2].forEach(x => balc.add(mesh(new THREE.BoxGeometry(.08, .08, 3.2), bm, x, 1.0, -1.1))); for (let i = 0; i <= 26; i++) balc.add(mesh(new THREE.CylinderGeometry(.025, .025, 1.0, 6), bm, -3.2 + i * 6.4 / 26, .5, .45));
  const matera = new THREE.Group(); matera.position.set(-2.4, 0, -.4); balc.add(matera); matera.add(mesh(new THREE.CylinderGeometry(.42, .32, .6, 18), M.std('#c8693f', .8), 0, .3, 0)); for (let i = 0; i < 8; i++) { const f = new THREE.Group(); const a = i * 2.4; f.position.set(Math.cos(a) * .25, .75 + (i % 3) * .18, Math.sin(a) * .25); matera.add(f); f.add(mesh(new THREE.SphereGeometry(.13, 10, 8), M.std(['#e63946', '#ffd23f', '#f78fb3'][i % 3], .5), 0, 0, 0)); const h = hoja('#3f9a4b', .4); h.position.set(.1, -.15, 0); f.add(h); }
  const lugar = p.lugar || 'TU BALCÓN'; const ltx = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#14233d'; rr(c, 6, 6, w - 12, h - 12, 40); c.fill(); c.strokeStyle = PAL.acento; c.lineWidth = 10; rr(c, 14, 14, w - 28, h - 28, 34); c.stroke(); c.fillStyle = '#ffffff'; c.font = '800 112px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('📍 ' + lugar, w / 2, h / 2 + 6); });
  const letr = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .43), new THREE.MeshBasicMaterial({ map: ltx, toneMapped: false })); letr.position.set(-.95, .55, .53); balc.add(letr);
  // caja + racimo de globos
  const viaje = new THREE.Group(); sc.add(viaje); const cj = cajaEnvio({}); cj.scale.setScalar(.5); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; viaje.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.34); fr.visible = false; sc.add(fr);
  const colores = p.colores || [PAL.acento, '#e63946', '#ffd23f', '#3d7bf2', '#ffffff', '#f78fb3', '#3ee6b3', '#ff8a3d', '#b98cff']; const racimo = new THREE.Group(); racimo.position.set(0, 3.6, 0); viaje.add(racimo);
  const nudo = new THREE.Vector3(0, .8, 0); const glob = colores.map((c, i) => { const a = i * 2.39996, r = i ? .55 + (i % 3) * .25 : 0; const gp = new THREE.Vector3(Math.cos(a) * r, (i % 3) * .45 + (i ? 0 : .3), Math.sin(a) * r * .7); const gm = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .15, clearcoat: 1, clearcoatRoughness: .05, envMap: ENV, envMapIntensity: 1.2, sheen: .3 });
    const b = new THREE.Group(); b.position.copy(gp); racimo.add(b); const s = mesh(new THREE.SphereGeometry(.5, 28, 22), gm); s.scale.set(1, 1.18, 1); b.add(s); b.add(mesh(new THREE.ConeGeometry(.07, .12, 8), gm, 0, -.62, 0)); b.add(mesh(new THREE.SphereGeometry(.09, 8, 6), M.neon('#ffffff'), -.2, .28, .38));
    const cuerda = mesh(new THREE.CylinderGeometry(.008, .008, 1, 4), M.std('#f4f4f4', .6)); viaje.add(cuerda); return { b, gp, cuerda, fase: i * 1.3 }; });
  const chis = []; for (let i = 0; i < 24; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .24, 0); s.userData = { a: i / 24 * Math.PI * 2, v: .7 + (i % 5) * .22 }; sc.add(s); chis.push(s); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  const B = new THREE.Vector3(.6, .0, -.6); const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tL = d * (p.llega ?? .45); nubes.forEach((n, i) => n.position.x = -30 + i * 10 + t * .4);
    const k = clamp(t / tL); const A = new THREE.Vector3(-5.5, -6, 2.5); const pos = new THREE.Vector3().lerpVectors(A, B, ease(k)); pos.x += Math.sin(k * Math.PI * 2) * .6 * (1 - k); pos.y += t < tL ? 0 : Math.abs(Math.sin((t - tL) * 10)) * .12 * Math.exp(-(t - tL) * 5);
    viaje.position.copy(pos); viaje.rotation.z = t < tL ? Math.sin(t * 2.2) * .08 * (1 - k * .7) : 0; viaje.rotation.y = Math.sin(t * .9) * .2 * (1 - k);
    const tS = tL + .35; const kU = t > tS ? (t - tS) : 0; racimo.position.set(kU * .6, 3.6 + kU * kU * 1.6 + kU * 2.2, -kU * .8); racimo.rotation.y = t * .4 + kU; racimo.rotation.z = Math.sin(t * 1.7) * .06;
    glob.forEach(o => { o.b.position.y = o.gp.y + Math.sin(t * 2 + o.fase) * .06; o.b.rotation.z = Math.sin(t * 1.6 + o.fase) * .12; viaje.updateMatrixWorld(true); o.b.getWorldPosition(tmpA); tmpA.y -= .62; const base = viaje.localToWorld(nudo.clone()); if (t > tS) tmpB.copy(tmpA).add(new THREE.Vector3(0, -1.3, 0)); else tmpB.copy(base); const v = new THREE.Vector3().subVectors(tmpA, tmpB); const L = v.length(); viaje.worldToLocal(tmpA.copy(tmpB).addScaledVector(v, .5)); o.cuerda.position.copy(tmpA); o.cuerda.scale.set(1, L, 1); const dir = v.clone().normalize(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); const qv = new THREE.Quaternion(); viaje.getWorldQuaternion(qv); o.cuerda.quaternion.copy(qv.invert().multiply(q)); });
    const tO = tS + .25; cj.userData.abrir(eout(win(t, tO, tO + .5))); cj.userData.cinta.scale.x = 1 - win(t, tO - .2, tO); cj.userData.cinta2.scale.y = 1 - win(t, tO - .2, tO);
    const tJ = tO + .45; if (t > tJ) { fr.visible = true; const kJ = win(t, tJ, tJ + .75), kk = eout(kJ); fr.position.set(lerp(B.x, .05, kk), lerp(.3, 1.06, kk) + Math.sin(kJ * Math.PI) * 1.2, lerp(B.z, .45, kk)); fr.scale.setScalar(lerp(.2, .46, kk)); fr.rotation.y = kJ < 1 ? kJ * Math.PI * 2 : -.1 + Math.sin(t * 2) * .12; animFrasco(fr, t, { expr: 'feliz', saluda: t > tJ + 1.0, brazosArriba: t > tJ + .6 && t < tJ + 1.0, hablar: .12 }); }
    const tc = t - tJ - .7; chis.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.2; s.position.set(fr.position.x + Math.cos(u.a) * r, 1.6 + Math.sin(u.a) * r * .8 + tc * .3, 1.2); s.material.opacity = .85 * clamp(1 - tc / 1.4); });
    // cámara: sigue la caja subiendo y termina frente al frasco en el balcón
    const kc = ease(win(t, 0, tL + .4)); const look = new THREE.Vector3(lerp(pos.x, -.1, kc), lerp(pos.y + 2.0, 1.0, kc), lerp(pos.z, -.1, kc)); cam.position.set(lerp(-1.5, .25, kc), lerp(look.y + 1.2, 3.3, kc), lerp(11.5, 6.6, kc) - (t > tJ ? win(t, tJ, d) * .5 : 0)); cam.lookAt(look); if (t > tL && t < tL + .2) cam.position.y += Math.sin(t * 60) * .03;
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.globos = (st, d, p) => { const tL = d * (p.llega ?? .45), tS = tL + .35; return [{ t: st + .1, tipo: 'whoosh' }, { t: st + tL, tipo: 'golpe' }, { t: st + tS, tipo: 'globo' }, { t: st + tS + .25, tipo: 'cinta' }, { t: st + tS + .7, tipo: 'whoosh' }, { t: st + tS + 1.4, tipo: 'pop' }, ...(p.sticker ? [{ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }] : [])]; };
const _sfxHormiga = (st, d, p) => { const o = p.objeto || p.heroe; return o === 'hormigaJinete' ? [{ t: st + (p.llega ?? .6), tipo: 'zumbido', d: 2.2 }] : []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxHormiga(st, d, p)]; });
Object.assign(API, { hormiga, animHormiga, pedazoHoja, hormigasHoja, hormigueroCorte, hongoJardin, hormigaJinete, hormigaCulona, balon, estadioNoche, confeti, animConfeti, texMarcador }); // (2026-12-05)

// ======================= 2026-12-06: PEREZOSO 3D animado, ENTREVISTA DE TRABAJO, PIZARRA (explicado como a un niño de 5), cierre VELITAS =======================
// chispas reutilizables (2026-12-06): crea n sprites; animChispas(arr, t0, t, x, y, z) las abre en círculo desde un punto
function chispasN(sc, n = 20) { const a = []; for (let i = 0; i < n; i++) { const s = glow(['#ffd36e', '#ffffff', PAL.acento][i % 3], .26, 0); s.userData = { a: i / n * Math.PI * 2, v: .7 + (i % 5) * .25 }; sc.add(s); a.push(s); } return a; }
function animChispas(arr, t0, t, x, y, z) { const tc = t - t0; arr.forEach(s => { const u = s.userData; if (tc < 0) { s.material.opacity = 0; return; } const r = u.v * tc * 1.3; s.position.set(x + Math.cos(u.a) * r, y + Math.sin(u.a) * r * .85 + tc * .3, z); s.material.opacity = .9 * clamp(1 - tc / 1.3); }); }

// ---------- PEREZOSO (perezoso de tres dedos) ----------
// pelaje con mechones y manchas verdes de algas (las algas viven en los canales de cada pelo: Smithsonian)
function texPelaje(base = '#8d7c5e', alga = '#86a04c', nAlga = 70) { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); let s = 77; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, l = 10 + rnd() * 26; c.strokeStyle = rnd() < .5 ? 'rgba(60,45,30,.35)' : 'rgba(225,205,165,.28)'; c.lineWidth = 1 + rnd() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - .5) * 6, y + l); c.stroke(); }
  for (let i = 0; i < nAlga; i++) { const x = rnd() * w, y = rnd() * h, r = 8 + rnd() * 30; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, alga + 'cc'); g.addColorStop(1, alga + '00'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }); }
export function perezosoModel(o = {}) {
  const g = new THREE.Group(); const tx = texPelaje(o.base || '#a08c68', o.alga || '#86a04c', o.algas ?? 70); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  const pel = new THREE.MeshStandardMaterial({ map: tx, roughness: .95, envMap: ENV, envMapIntensity: .3 }); const pelC = new THREE.MeshStandardMaterial({ color: col('#ffffff'), map: tx, roughness: .95, envMap: ENV, envMapIntensity: .3 });
  const cuerpo = new THREE.Group(); g.add(cuerpo);
  const torso = mesh(new THREE.CapsuleGeometry(.55, .9, 8, 20), pel); torso.scale.set(1, 1, .85); cuerpo.add(torso);
  const nM = 200; const mech = new THREE.InstancedMesh(new THREE.ConeGeometry(.13, .3, 6), pelC, nM); const d = new THREE.Object3D();
  for (let i = 0; i < nM; i++) { const a = i * 2.399, y = -.9 + (i / nM) * 1.75; const ry = Math.max(0, Math.abs(y) - .45) / .58; const r = .54 * Math.sqrt(Math.max(.05, 1 - ry * ry));
    d.position.set(Math.cos(a) * r, y, Math.sin(a) * r * .85); d.position.multiplyScalar(.93); d.lookAt(Math.cos(a) * r * 1.5, y - 2.4, Math.sin(a) * r * 1.5); d.rotateX(Math.PI / 2); d.scale.set(1, .8 + (i % 5) * .12, .55); d.updateMatrix(); mech.setMatrixAt(i, d.matrix); }
  mech.castShadow = true; cuerpo.add(mech);
  const cab = new THREE.Group(); cab.position.set(0, 1.02, .14); cab.scale.setScalar(1.22); cuerpo.add(cab);
  const cr = mesh(new THREE.SphereGeometry(.46, 32, 24), pel); cr.scale.set(1.06, .95, .95); cab.add(cr);
  const nC = 50; const mc = new THREE.InstancedMesh(new THREE.ConeGeometry(.09, .2, 5), pelC, nC);
  for (let i = 0; i < nC; i++) { const a = i * 2.399, ph = Math.acos(1 - (i + .5) / nC * 1.15); const v = new THREE.Vector3(Math.sin(ph) * Math.cos(a), Math.cos(ph), Math.sin(ph) * Math.sin(a)); if (v.z > .45 && v.y < .55) v.z = -v.z; d.position.copy(v).multiplyScalar(.42); d.lookAt(v.x * 2, v.y * 2 - 1.2, v.z * 2); d.rotateX(Math.PI / 2); d.scale.set(1, 1, .55); d.updateMatrix(); mc.setMatrixAt(i, d.matrix); } cab.add(mc);
  const masc = mesh(new THREE.SphereGeometry(.36, 32, 20), M.std('#efe2c4', .85), 0, .0, .2); masc.scale.set(1.14, .9, .68); cab.add(masc);
  const ojos = [-1, 1].map(s => { const mancha = mesh(new THREE.SphereGeometry(.12, 16, 12), M.std('#3b2a1d', .8), s * .17, .05, .38); mancha.scale.set(1.6, .55, .4); mancha.rotation.z = s * -.32; cab.add(mancha);
    const e = mesh(new THREE.SphereGeometry(.052, 12, 10), M.std('#120e0b', .2), s * .13, .055, .445); e.add(mesh(new THREE.SphereGeometry(.017, 8, 8), M.neon('#ffffff'), .015, .02, .04)); cab.add(e); return e; });
  const parp = [-1, 1].map(s => { const pp = mesh(new THREE.SphereGeometry(.058, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.std('#3b2a1d', .8), s * .13, .055, .44); pp.scale.y = .05; cab.add(pp); return pp; });
  cab.add(mesh(new THREE.SphereGeometry(.075, 14, 10), M.std('#2a1d15', .35), 0, -.06, .5)); cab.children.at(-1).scale.set(1.35, .8, .6);
  const boca = mesh(new THREE.TorusGeometry(.085, .016, 6, 18, Math.PI), M.std('#3a2418', .5), 0, -.15, .465); boca.rotation.z = Math.PI; cab.add(boca);
  const garra = (dir = 1) => { const gg = new THREE.Group(); const gm = M.std('#2a2018', .35); for (let k = -1; k <= 1; k++) { const c = mesh(new THREE.TorusGeometry(.12, .024, 6, 12, Math.PI * .8), gm, k * .065, 0, 0); c.rotation.set(0, Math.PI / 2, 0); c.position.y = -.06 * dir; c.scale.y = dir; gg.add(c); } return gg; };
  const miembro = (x, y, l1, l2, r) => { const piv = new THREE.Group(); piv.position.set(x, y, .05); cuerpo.add(piv); piv.add(mesh(new THREE.CapsuleGeometry(r, l1, 6, 12), pel, 0, -l1 / 2 - r * .3, 0));
    const codo = new THREE.Group(); codo.position.y = -l1 - r * .2; piv.add(codo); codo.add(mesh(new THREE.CapsuleGeometry(r * .88, l2, 6, 12), pel, 0, -l2 / 2 - r * .3, 0));
    const mano = new THREE.Group(); mano.position.y = -l2 - r * .35; codo.add(mano); mano.add(mesh(new THREE.SphereGeometry(r * .95, 12, 10), pel)); const ga = garra(-1); ga.position.y = -.05; mano.add(ga); return { piv, codo, mano }; };
  const brazos = [-1, 1].map(s => miembro(s * .48, .55, .62, .55, .18)); const piernas = [-1, 1].map(s => miembro(s * .3, -.75, .4, .35, .18));
  g.userData = { cuerpo, cab, ojos, parp, boca, brazos, piernas }; if (o.escala) g.scale.setScalar(o.escala); return g;
}
// modo: colgado (de una rama, brazos arriba) | tronco (abrazado bajando) | nada (nado de perrito) | quieto
export function animPerezoso(pz, t, o = {}) { const u = pz.userData; const m = o.modo || 'colgado'; const [bL, bR] = u.brazos, [pL, pR] = u.piernas;
  const bl = ((t + (o.fase || 0)) % 4.2) > 3.75 ? 1 : 0; u.parp.forEach(pp => pp.scale.y = bl ? 1 : .05);
  u.cab.rotation.set(Math.sin(t * .5) * .08 + (o.cabX || 0), Math.sin(t * .4) * .25 + (o.cabY || 0), Math.sin(t * .35) * .12); u.boca.scale.set(1, 1 + .2 * Math.sin(t * .7), 1);
  [bL, bR, pL, pR].forEach(q => { q.piv.rotation.set(0, 0, 0); q.codo.rotation.set(0, 0, 0); });
  if (m === 'colgado') { bL.piv.rotation.z = -(Math.PI - .42); bR.piv.rotation.z = Math.PI - .42; bL.codo.rotation.z = -.25; bR.codo.rotation.z = .25;
    pL.piv.rotation.x = -.9 + Math.sin(t * .6) * .15; pL.codo.rotation.x = .8; pR.piv.rotation.x = -.25 + Math.sin(t * .6 + 1) * .1; pR.piv.rotation.z = .15; u.cuerpo.rotation.z = Math.sin(t * .7) * .05; }
  if (m === 'tronco') { const c = Math.sin(t * 1.6); bL.piv.rotation.x = -2.2 - c * .35; bR.piv.rotation.x = -2.2 + c * .35; bL.piv.rotation.z = -.35; bR.piv.rotation.z = .35; bL.codo.rotation.x = -.6; bR.codo.rotation.x = -.6;
    pL.piv.rotation.x = -1.0 + c * .3; pR.piv.rotation.x = -1.0 - c * .3; pL.codo.rotation.x = .9; pR.codo.rotation.x = .9; }
  if (m === 'nada') { const c = t * 3.2; bL.piv.rotation.x = -1.6 + Math.sin(c) * .7; bR.piv.rotation.x = -1.6 + Math.sin(c + Math.PI) * .7; bL.piv.rotation.z = -.35; bR.piv.rotation.z = .35; bL.codo.rotation.x = -.4 - Math.max(0, Math.sin(c)) * .5; bR.codo.rotation.x = -.4 - Math.max(0, Math.sin(c + Math.PI)) * .5;
    pL.piv.rotation.x = .3 + Math.sin(c * .8) * .3; pR.piv.rotation.x = .3 - Math.sin(c * .8) * .3; }
  if (m === 'quieto') { bL.piv.rotation.z = -.25; bR.piv.rotation.z = .25; bL.codo.rotation.x = -.5; bR.codo.rotation.x = -.5; }
}
function polillas(n = 5) { const arr = []; const g = new THREE.Group(); const cm = M.std('#5e5446', .7), am = new THREE.MeshStandardMaterial({ color: col('#b8a98c'), roughness: .8, side: THREE.DoubleSide, transparent: true, opacity: .95 });
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.16, .1, .22, -.04); sh.quadraticCurveTo(.12, -.12, 0, -.06); const ag = new THREE.ShapeGeometry(sh);
  for (let i = 0; i < n; i++) { const b = new THREE.Group(); const cu = mesh(new THREE.CapsuleGeometry(.025, .1, 4, 8), cm); cu.rotation.x = Math.PI / 2; b.add(cu); const alas = [-1, 1].map(s => { const pv = new THREE.Group(); const a = new THREE.Mesh(ag, am); a.scale.x = s; pv.add(a); b.add(pv); return pv; }); b.userData = { alas, i }; g.add(b); arr.push(b); }
  g.userData.tick = (t, cx = 0, cy = 0, cz = 0, R = .9) => arr.forEach((b, i) => { const ph = t * (.7 + i * .13) + i * 1.9; const posado = Math.sin(t * .5 + i * 2.3) > .55; const rr2 = posado ? .58 : R + .25 * Math.sin(ph * 1.7);
    b.position.set(cx + Math.cos(ph) * rr2, cy + Math.sin(ph * .8 + i) * .7, cz + Math.sin(ph) * rr2 * .9); b.lookAt(cx + Math.cos(ph + .3) * rr2 * 2, b.position.y, cz + Math.sin(ph + .3) * rr2 * 2); const f = posado ? .15 + .1 * Math.sin(t * 3 + i) : .9 * Math.sin(t * 38 + i); b.userData.alas.forEach((a, s) => a.rotation.z = (s ? -1 : 1) * f); });
  return g; }
// perezoso colgado de una rama con hojas (se mece despacio); p.polillas = polillas que vuelan alrededor y se posan en su pelo
export function perezosoRama(p = {}) { const g = new THREE.Group(); const pz = perezosoModel(p); g.add(pz);
  const rama = mesh(new THREE.CylinderGeometry(.12, .16, 6.5, 12), M.std('#5b3b22', .9), 0, 1.92, -.05); rama.rotation.z = Math.PI / 2 + .03; g.add(rama);
  for (let i = 0; i < 9; i++) { const h = hoja(['#3f8f46', '#5fae4f', '#2e7a3e'][i % 3], .42 + (i % 3) * .08); h.position.set(-2.9 + i * .72, 2.0 + (i % 2 ? .12 : -.16), (i % 2 ? .15 : -.2)); h.rotation.set(.4, i, (i % 2 ? 1 : -1) * 2.3); if (Math.abs(h.position.x) > .6) g.add(h); }
  const po = p.polillas ? polillas(6) : null; if (po) g.add(po);
  g.userData.tick = t => { animPerezoso(pz, t, { modo: 'colgado' }); pz.rotation.z = Math.sin(t * .8) * .04; pz.rotation.y = Math.sin(t * .35) * .2; if (po) po.userData.tick(t, 0, .1, .1, 1.0); };
  g.position.y = -.35; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
// close-up de pelos: cada pelo tiene canales a lo largo y en ellos crecen algas verdes (p.crece = segundo en que empiezan a crecer)
export function peloAlgas(p = {}) { const g = new THREE.Group(); const tm = M.std('#cbb68e', .7); const am = M.std('#47b52a', .45, 0, '#2f9a1a'); am.emissiveIntensity = .5; const nG = 6;
  const pelos = [-1.1, 0, 1.1].map((x, j) => { const geo = new THREE.CylinderGeometry(.3, .3, 5.2, 72, 40, true); const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const vx = pos.getX(i), vz = pos.getZ(i); const a = Math.atan2(vz, vx); const k = 1 - .22 * Math.pow(Math.max(0, Math.cos(a * nG)), 6); pos.setX(i, vx * k); pos.setZ(i, vz * k); } geo.computeVertexNormals();
    const pe = new THREE.Group(); pe.position.set(x, 0, -Math.abs(x) * .4); pe.rotation.z = (j - 1) * .12; const m = mesh(geo, tm); pe.add(m); const tapa = mesh(new THREE.CircleGeometry(.3, 36), tm, 0, 2.6, 0); tapa.rotation.x = -Math.PI / 2; pe.add(tapa); g.add(pe); return pe; });
  const nA = 3 * nG * 26; const alg = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 8, 6), am, nA); g.add(alg); const d = new THREE.Object3D(); const info = [];
  pelos.forEach((pe, j) => { for (let gi = 0; gi < nG; gi++) for (let k = 0; k < 26; k++) { const a = gi / nG * Math.PI * 2 + (k % 2 ? .05 : -.05), y = -2.4 + k * .19 + (gi % 2) * .08; info.push({ pe, a, y, s: .6 + ((k * 7 + gi * 3) % 5) * .15, ord: (k + gi * .5) / 26 }); } });
  g.userData.tick = t => { const t0 = p.crece ?? .3, dur = p.durCrece ?? 2.0; pelos.forEach((pe, j) => pe.rotation.z = (j - 1) * .12 + Math.sin(t * 1.2 + j) * .03); g.updateMatrixWorld(true);
    info.forEach((q, i) => { const k = clamp((t - t0 - q.ord * dur) / .5); const r = .3 * .8; d.position.set(Math.cos(q.a) * r, q.y, Math.sin(q.a) * r); d.position.applyMatrix4(q.pe.matrix); d.scale.setScalar(q.s * back(k) + .0001); d.updateMatrix(); alg.setMatrixAt(i, d.matrix); }); alg.instanceMatrix.needsUpdate = true; };
  g.scale.setScalar(.85); const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
// bajando por el tronco despacio (más o menos una vez por semana baja a hacer popó: Smithsonian / WCS)
export function perezosoBaja(p = {}) { const g = new THREE.Group(); const tx = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#5b3d26'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = i % 2 ? 'rgba(30,18,10,.5)' : 'rgba(140,110,80,.35)'; c.lineWidth = 3 + (i % 4); c.beginPath(); const x = (i * 37) % w; c.moveTo(x, 0); c.bezierCurveTo(x + 10, h * .3, x - 10, h * .6, x + 5, h); c.stroke(); } });
  const tronco = mesh(new THREE.CylinderGeometry(.5, .62, 7, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: .95, envMap: ENV, envMapIntensity: .3 }), 0, 2.2, -.2); g.add(tronco);
  const suelo = mesh(new THREE.CylinderGeometry(2.4, 2.4, .12, 40), M.std('#4a6b2e', .95), 0, -1.3, 0); g.add(suelo); for (let i = 0; i < 10; i++) { const h = hoja(['#6b8f3a', '#a5872f', '#3f8f46'][i % 3], .35); h.position.set(Math.cos(i * 2.1) * (.9 + (i % 3) * .4), -1.2, Math.sin(i * 2.1) * (.9 + (i % 3) * .4)); h.rotation.set(-Math.PI / 2, 0, i); g.add(h); }
  const pz = perezosoModel(p); pz.scale.setScalar(.72); pz.rotation.y = Math.PI; g.add(pz);
  g.userData.tick = t => { const k = ease(clamp(t / (p.durBaja ?? 3.4))); pz.position.set(0, lerp(2.1, .05, k) + Math.sin(t * 3.2) * .03, .52); animPerezoso(pz, t, { modo: 'tronco', cabY: Math.PI * .95, cabX: .15 }); };
  g.position.y = -.2; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
// nadando (nado de perrito) con ondas en el agua — los perezosos son buenos nadadores
export function perezosoNada(p = {}) { const g = new THREE.Group(); const agua = mesh(new THREE.CircleGeometry(3.6, 64), new THREE.MeshPhysicalMaterial({ color: col('#0f5f7a'), roughness: .3, transparent: true, opacity: .9, clearcoat: .4, envMap: ENV, envMapIntensity: .25 }), 0, 0, 0); agua.rotation.x = -Math.PI / 2; g.add(agua);
  const ondas = []; for (let i = 0; i < 4; i++) { const o = mesh(new THREE.TorusGeometry(1, .02, 6, 48), new THREE.MeshBasicMaterial({ color: col('#d8f6ff'), transparent: true, opacity: .6 })); o.rotation.x = Math.PI / 2; o.position.y = .02; g.add(o); ondas.push(o); }
  const pz = perezosoModel(p); pz.scale.setScalar(.8); pz.rotation.x = .85; g.add(pz); g.rotation.x = .3;
  g.userData.tick = t => { pz.position.set(Math.sin(t * .5) * .2, .2 + Math.sin(t * 3.2) * .04, .2); animPerezoso(pz, t, { modo: 'nada', cabX: -.75 }); ondas.forEach((o, i) => { const ph = (t * .45 + i / 4) % 1; o.scale.setScalar(.6 + ph * 2.6); o.material.opacity = .6 * (1 - ph); o.position.x = pz.position.x; }); };
  g.position.y = .1; const w = new THREE.Group(); w.add(g); w.userData.tick = g.userData.tick; return w; }
Object.assign(OBJETOS, { perezoso: p => perezosoRama(p), perezosoPolillas: p => perezosoRama({ ...p, polillas: true }), perezosoSolo: p => { const pz = perezosoModel(p); const w = new THREE.Group(); w.add(pz); pz.position.y = -.2 + (p.alzar || 0); const po = p.polillas ? polillas(6) : null; if (po) w.add(po); w.userData.tick = t => { animPerezoso(pz, t, { modo: 'quieto' }); if (po) po.userData.tick(t, 0, pz.position.y + .2, .1, 1.0); }; return w; },
  peloAlgas: p => peloAlgas(p), perezosoBaja: p => perezosoBaja(p), perezosoNada: p => perezosoNada(p) });

// ======================= ENTREVISTA (formato ENTREVISTA DE TRABAJO) =======================
// p = {candidatos:['aerosol','frasco'] (1 o 2; frasco, frasco2, aerosol o cualquier OBJETOS), activo (índice del que habla; los demás se atenúan), aroma, persona {…entrevistador; gafas:true}, accion ('hablar'),
//      hoja {titulo, lineas:[…]} (hoja de vida que entra abajo, línea por línea), hojaT (fracción), resultado ('CONTRATADO'), tipoRes ('si'|'no'), revela (s), caja:true (cierre: cae la caja de envío con guía),
//      placa ('RR.HH.'), sticker, stickerY, stickerT, titulo (abajo, solo sin hoja)}
// Oficina de día con ventanal (ciudad), reloj de pared que corre, mata, escritorio con placa, portátil, taza y lapicero; entrevistador 3D (gafas) detrás del escritorio y candidatos en sillas.
// Al revelar: sello sobre la hoja de vida con golpe; si 'si' el candidato salta con los brazos arriba + confeti + el entrevistador celebra; si 'no' el candidato se apaga y tiembla.
def('entrevista', (p) => {
  const E = estudio({ bg: '#2a2420', fogNear: 20, fogFar: 46, halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.visible = false;
  const pisoTx = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#8a6446' : '#7b5a3f'; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, i * 64, w, 3); for (let k = 0; k < 3; k++) c.fillRect((i * 137 + k * 211) % w, i * 64, 3, 64); } }); pisoTx.wrapS = pisoTx.wrapT = THREE.RepeatWrapping; pisoTx.repeat.set(5, 5);
  const piso = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: pisoTx, roughness: .55, envMap: ENV, envMapIntensity: .3 })); piso.rotation.x = -Math.PI / 2; sc.add(piso);
  sc.add(mesh(new THREE.PlaneGeometry(40, 16), M.std(p.colorPared || '#e6d8c3', .95), 0, 7, -4.5)); sc.add(mesh(new THREE.BoxGeometry(40, .28, .1), M.std('#6b4a33', .7), 0, .14, -4.44));
  const cielo = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb9ec'); gr.addColorStop(1, '#d9f1fb'); c.fillStyle = gr; c.fillRect(0, 0, w, h); let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 10; i++) { const bw = 22 + r() * 40, bh = 110 + r() * 270, x = i * 27 - 12; c.fillStyle = ['#9fb3c8', '#b7c6d6', '#8aa0b8'][i % 3]; c.fillRect(x, h - bh, bw, bh); c.fillStyle = 'rgba(255,255,255,.55)'; for (let y = h - bh + 10; y < h; y += 22) for (let xx = x + 5; xx < x + bw - 6; xx += 12) c.fillRect(xx, y, 6, 10); } });
  const ven = new THREE.Group(); ven.position.set(-2.4, 4.3, -4.42); sc.add(ven); ven.add(mesh(new THREE.PlaneGeometry(3.4, 4.6), new THREE.MeshBasicMaterial({ map: cielo, toneMapped: false })));
  [[0, 2.35, 3.6, .14], [0, -2.35, 3.6, .14], [-1.75, 0, .14, 4.8], [1.75, 0, .14, 4.8], [0, 0, .08, 4.6], [0, .4, 3.4, .07]].forEach(([x, y, w, h]) => ven.add(mesh(new THREE.BoxGeometry(w, h, .12), M.std('#f4f1ea', .5), x, y, .06)));
  const luzV = new THREE.PointLight(col('#fff3dc'), 14, 16, 1.5); luzV.position.set(-2.2, 4.2, -1.5); sc.add(luzV);
  const relTx = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fffdf7'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill(); c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillRect(128 + Math.cos(a) * 100 - 4, 128 + Math.sin(a) * 100 - 4, 8, 8); } });
  const reloj = new THREE.Group(); reloj.position.set(3.1, 4.05, -4.38); sc.add(reloj); reloj.add(mesh(new THREE.CylinderGeometry(.55, .55, .08, 40), M.std('#1d1d22', .4), 0, 0, 0)); reloj.children[0].rotation.x = Math.PI / 2; const cara = mesh(new THREE.CircleGeometry(.5, 40), new THREE.MeshStandardMaterial({ map: relTx, roughness: .6 }), 0, 0, .05); reloj.add(cara);
  const aguja = (l, w, c) => { const pv = new THREE.Group(); pv.position.z = .07; pv.add(mesh(new THREE.BoxGeometry(w, l, .015), M.std(c, .4), 0, l / 2 - .04, 0)); reloj.add(pv); return pv; }; const hH = aguja(.26, .045, '#222'), hM = aguja(.38, .03, '#222'), hS = aguja(.42, .012, '#d33');
  const matera = new THREE.Group(); matera.position.set(3.6, 0, -3.4); sc.add(matera); matera.add(mesh(new THREE.CylinderGeometry(.45, .35, .9, 20), M.std('#c8693f', .8), 0, .45, 0)); for (let i = 0; i < 9; i++) { const h = hoja(['#3f8f46', '#5fae4f', '#2e7a3e'][i % 3], .9); h.position.set(Math.sin(i * 2.4) * .3, 1.4 + (i % 3) * .35, Math.cos(i * 2.4) * .3); h.rotation.set(Math.sin(i) * .5, i * 2.4, Math.cos(i * 1.3) * .6); matera.add(h); }
  // escritorio
  const madera = M.std('#5e3d27', .55), xE = 1.8;
  sc.add(mesh(rbox(3.3, .14, 1.6, .03), M.std('#7a5236', .45), xE, 1.55, -.55)); sc.add(mesh(rbox(3.3, 1.48, .1, .02), madera, xE, .76, .2)); [-1, 1].forEach(s => sc.add(mesh(rbox(.1, 1.48, 1.5, .02), madera, xE + s * 1.6, .76, -.55)));
  const placaTx = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1a1612'; rr(c, 0, 0, w, h, 18); c.fill(); c.fillStyle = '#e8b84a'; c.font = '800 64px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.placa || 'RR.HH.', w / 2, h / 2 + 4); });
  const placa = mesh(new THREE.BoxGeometry(1.0, .25, .12), [M.std('#1a1612', .4), M.std('#1a1612', .4), M.std('#1a1612', .4), M.std('#1a1612', .4), new THREE.MeshStandardMaterial({ map: placaTx, roughness: .4 }), M.std('#1a1612', .4)], xE - .6, 1.75, .02); placa.rotation.x = -.25; sc.add(placa);
  const port = new THREE.Group(); port.position.set(xE + .65, 1.63, -.6); port.rotation.y = 2.2; sc.add(port); port.add(mesh(rbox(.95, .05, .65, .02), M.std('#c9ccd2', .3, .7))); const pant = mesh(rbox(.95, .62, .04, .02), M.std('#c9ccd2', .3, .7), 0, .32, -.32); pant.rotation.x = -.25; port.add(pant);
  const taza = mesh(new THREE.CylinderGeometry(.13, .11, .28, 18), M.std('#ffffff', .35), xE - 1.2, 1.76, -.7); sc.add(taza);
  const silla = (x, z, ry, c) => { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; sc.add(s); const m = M.std(c, .5); s.add(mesh(rbox(1.0, .14, .95, .05), m, 0, .86, 0)); s.add(mesh(rbox(1.0, 1.15, .12, .05), m, 0, 1.5, -.45)); [[-.42, -.4], [.42, -.4], [-.42, .4], [.42, .4]].forEach(([a, b]) => s.add(mesh(new THREE.CylinderGeometry(.035, .035, .86, 8), M.std('#2a2a2e', .3, .8), a, .43, b))); return s; };
  silla(xE + .1, -1.45, 0, '#2c3442');
  const pe = persona({ gafas: true, ...(p.persona || {}) }); pe.position.set(xE + .1, -.05, -1.25); pe.rotation.y = -.5; sc.add(pe);
  const cands = (p.candidatos || ['frasco']).slice(0, 2); const n = cands.length; const xs = n === 1 ? [-.9] : [-1.6, -.35];
  const C = cands.map((c, i) => { silla(xs[i], 1.0, .45, n === 2 && i === 0 ? '#6b7280' : PAL.acento); let obj, anim, esFr = false; if (c === 'frasco') { obj = frasco({ aroma: p.aroma }); esFr = true; } else { const H = crearHeroe(c, p); obj = H.obj; anim = H.anim; }
    const w = new THREE.Group(); w.add(obj); if (!esFr && OBJETOS[c]) obj.position.y = .9; w.position.set(xs[i], .93, 1.0); w.rotation.y = .42; w.scale.setScalar(c === 'aerosol' ? .54 : .56); sc.add(w); return { w, obj, anim, esFr, c }; });
  const act = p.activo ?? -1; const res = p.resultado; const si = (p.tipoRes || 'si') === 'si'; const tR = p.revela ?? 1.2; const quien = p.elegido ?? (n - 1);
  // hoja de vida (HTML)
  let hv = null, hvL = [], selloE = null; if (p.hoja) { hv = el('div', '', cp); hv.style.cssText = 'position:absolute;left:540px;top:1370px;width:800px;transform:translate(-50%,0);background:#fffdf6;border-radius:28px;padding:26px 40px 30px;box-sizing:border-box;box-shadow:0 24px 60px rgba(0,0,0,.45);font-family:P;color:#1a1612';
    const tt = el('div', '', hv, p.hoja.titulo || 'HOJA DE VIDA'); tt.style.cssText = 'font-weight:900;font-size:44px;letter-spacing:1px;padding:6px 22px;border-radius:14px;background:' + (n === 2 && act === 0 ? '#6b7280;color:#fff' : 'var(--acento);color:#0b0f0c') + ';display:inline-block;margin-bottom:14px';
    hvL = (p.hoja.lineas || []).map(L => { const e = el('div', '', hv, L); e.style.cssText = 'font-weight:700;font-size:44px;line-height:1.25;padding:4px 0;border-bottom:2px dashed rgba(0,0,0,.12)'; return e; });
    if (res) { selloE = el('div', 'sticker sello ' + (si ? 'realidad' : 'mito'), hv, res); selloE.style.cssText += ';position:absolute;left:50%;top:55%;font-size:' + (res.length > 10 ? 86 : 104) + 'px;background:rgba(255,253,246,.85)'; } }
  const tit = !p.hoja && p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) tit.style.width = '960px'; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1180, cls: 'grande', rot: -5 }) : null;
  const selloSolo = !p.hoja && res ? sticker(cp, res, { y: p.selloY || 1380, cls: 'sello ' + (si ? 'realidad' : 'mito'), rot: -12 }) : null;
  const conf = res && si ? confeti(sc, 70) : null;
  let cj = null; if (p.caja) { cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.42); sc.add(cj);
    const gt = canvasTex(600, 380, (c, w, h) => { c.fillStyle = '#fff'; rr(c, 0, 0, w, h, 18); c.fill(); c.fillStyle = PAL.acento; rr(c, 0, 0, w, 90, 18); c.fill(); c.fillRect(0, 60, w, 30); c.fillStyle = '#0b0f0c'; c.font = '800 44px P'; c.textAlign = 'center'; c.fillText('ENVÍO · COLOMBIA', w / 2, 62); c.fillStyle = '#111'; c.font = '900 50px P'; c.fillText('PAGO CONTRA', w / 2, 165); c.fillText('ENTREGA', w / 2, 225); for (let i = 0; i < 46; i++) c.fillRect(40 + i * 11, 270, i % 3 ? 4 : 8, 74); });
    const guia = mesh(new THREE.PlaneGeometry(1.35, .86), new THREE.MeshStandardMaterial({ map: gt, roughness: .6 }), .35, .75, .95); cj.add(guia); }
  const chis = chispasN(sc, 18);
  return { sc, cam, cp, upd(t, d) { E.tick(t); const kR = res ? win(t, tR, tR + .25) : 0;
    const sec = t * 6; hS.rotation.z = -Math.floor(sec) * Math.PI / 30; hM.rotation.z = -1.1 - t * .02; hH.rotation.z = -2.6;
    animPersona(pe, t, { accion: kR > 0 ? (si ? 'celebrar' : 'pensar') : (p.accion || 'hablar'), k: 1, hablar: kR > 0 ? 0 : .6 });
    C.forEach((q, i) => { const habla = act === -1 || act === i; const gan = kR > 0 && i === quien && si; const pierde = kR > 0 && i === quien && !si;
      if (q.esFr) animFrasco(q.obj, t, { expr: gan ? 'feliz' : (pierde ? 'serio' : 'feliz'), hablar: habla && !kR ? .55 : 0, brazosArriba: gan && t < tR + 1.6, saluda: gan && t >= tR + 1.6, salto: gan ? .6 : 0, fase: i });
      else { q.anim?.(t, d); if (gan) q.w.position.y = .93 + Math.abs(Math.sin(t * 6)) * .25; }
      if (pierde) q.w.position.x = xs[i] + Math.sin(t * 40) * .03 * (1 - win(t, tR, tR + .8));
      const dim = (n === 2 && act !== -1 && !habla) ? .55 : 1; q.w.scale.setScalar((q.c === 'aerosol' ? .54 : .56) * (dim < 1 ? .94 : 1 + (habla && act !== -1 ? .04 * Math.sin(t * 4) : 0))); });
    if (conf) animConfeti(conf, tR, t, -.6, 1.4, 6); if (res && si) animChispas(chis, tR + .1, t, xs[quien], 1.9, 1.3);
    if (hv) { const k = win(t, d * (p.hojaT ?? .18), d * (p.hojaT ?? .18) + .35); hv.style.opacity = k; hv.style.transform = `translate(-50%,${(1 - eout(k)) * 120}px) rotate(${(1 - eout(k)) * -4}deg)`; hvL.forEach((e, i) => { const kk = win(t, d * (p.hojaT ?? .18) + .3 + i * .35, d * (p.hojaT ?? .18) + .55 + i * .35); e.style.opacity = kk; e.style.transform = `translateX(${(1 - eout(kk)) * -40}px)`; });
      if (selloE) { const s = kR <= 0 ? 0 : (kR < 1 ? 2.4 - 1.4 * back(kR) : 1); selloE.style.opacity = clamp(kR * 3); selloE.style.transform = `translate(-50%,-50%) rotate(-12deg) scale(${s})`; } }
    if (selloSolo) selloSolo.set(kR, -12);
    if (cj) { const t0 = tR + (p.tCaja ?? .9); const k = win(t, t0, t0 + .45); cj.visible = t > t0; cj.position.set(1.45, lerp(5, 0, k * k) + (k >= 1 ? Math.abs(Math.sin((t - t0 - .45) * 10)) * .12 * Math.exp(-(t - t0 - .45) * 4) : 0), 2.0); cj.rotation.y = -.4; }
    const z = 12.2 - win(t, 0, d) * 1.4 - (kR > 0 ? eout(win(t, tR, tR + .4)) * .8 : 0); cam.position.set(.3 + Math.sin(t * .3) * .15, 3.0, z); cam.lookAt(.15, 1.85, 0); if (kR > 0 && kR < 1) { cam.position.x += Math.sin(t * 80) * .06; cam.position.y += Math.sin(t * 65) * .05; }
    if (st) st.set(win(t, p.stickerT ?? d * .72, (p.stickerT ?? d * .72) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.entrevista = (st, d, p) => { const e = [{ t: st + .05, tipo: 'clic' }]; if (p.hoja) { const h0 = d * (p.hojaT ?? .18); e.push({ t: st + h0, tipo: 'whoosh' }); (p.hoja.lineas || []).forEach((_, i) => e.push({ t: st + h0 + .3 + i * .35, tipo: 'teclas', d: .22 })); }
  if (p.resultado) { const tR = p.revela ?? 1.2; e.push({ t: st + tR, tipo: 'sello' }); e.push({ t: st + tR + .12, tipo: (p.tipoRes || 'si') === 'si' ? 'ding' : 'golpe' }); } if (p.caja) e.push({ t: st + (p.revela ?? 1.2) + (p.tCaja ?? .9) + .45, tipo: 'golpe' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .72), tipo: 'pop' }); return e; };

// ======================= PIZARRA (formato "te lo explico como a un niño de 5 años") =======================
// p = {lineas:[…] (1–4; la 1ª es el título, más grande y subrayado), inicio (s en que empieza a escribir; 0 = desde el cuadro 0), fin (fracción en que termina), marca (índice de línea que se encierra con un círculo de tiza del color de acento),
//      tachar (índice de línea que se tacha en rojo), heroe (frasco | aerosol | bacteria | cualquier OBJETOS; abajo a la derecha), aroma, persona {…} + accion (persona a la izquierda en vez de héroe), titulo (abajo), sticker, stickerY, stickerT, colorPared}
// Salón con pared, pizarra verde con marco de madera y bandeja con tizas y borrador; el texto se ESCRIBE EN VIVO letra por letra con textura de tiza, la tiza 3D sigue la letra que se escribe y suelta polvo.
def('pizarra', (p) => {
  const E = estudio({ bg: '#1f2530', fogNear: 18, fogFar: 44, halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.halo.position.set(0, 3, -3); E.motas.visible = false;
  sc.add(mesh(new THREE.PlaneGeometry(30, 14), M.std(p.colorPared || '#3b4658', .95), 0, 6, -2.7));
  const BW = 4.7, BH = 3.2, BY = 2.95, BZ = -2.45; const tab = new THREE.Group(); tab.position.set(0, BY, BZ); sc.add(tab);
  const mad = M.std('#8a5a36', .55); [[0, BH / 2 + .1, BW + .4, .2], [0, -BH / 2 - .1, BW + .4, .2], [-BW / 2 - .1, 0, .2, BH], [BW / 2 + .1, 0, .2, BH]].forEach(([x, y, w, h]) => tab.add(mesh(rbox(w, h, .2, .04), mad, x, y, .05)));
  tab.add(mesh(rbox(BW + .3, .1, .32, .03), mad, 0, -BH / 2 - .22, .2)); [[-1.4, '#ffffff'], [-1.15, '#ffd36e'], [-.95, '#ff9eb5']].forEach(([x, c]) => { const ti = mesh(new THREE.CylinderGeometry(.035, .035, .3, 10), M.std(c, .9), x, -BH / 2 - .13, .22); ti.rotation.z = Math.PI / 2; tab.add(ti); });
  const borr = new THREE.Group(); borr.position.set(1.4, -BH / 2 - .1, .22); tab.add(borr); borr.add(mesh(rbox(.6, .14, .2, .03), M.std('#7a5236', .6), 0, .06, 0)); borr.add(mesh(rbox(.6, .06, .2, .02), M.std('#d9d4c7', .95), 0, -.04, 0));
  const lineas = p.lineas || ['DESODORANTE']; const TOT = lineas.reduce((a, l) => a + l.length, 0);
  const fondo = document.createElement('canvas'); fondo.width = 1040; fondo.height = 708; { const c = fondo.getContext('2d'); c.fillStyle = '#2b4a3a'; c.fillRect(0, 0, 1040, 708); let s = 11; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { const x = r() * 1040, y = r() * 708, R = 60 + r() * 160; const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 14; i++) { c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 18 + r() * 20; c.beginPath(); const x = r() * 1040, y = r() * 708; c.moveTo(x, y); c.quadraticCurveTo(x + 120, y + (r() - .5) * 80, x + 260, y + (r() - .5) * 40); c.stroke(); } }
  const tiza = { x: 0, y: 0 }; const tamano = (i) => i === 0 ? (lineas[0].length > 13 ? 84 : 100) : (lineas[i].length > 18 ? 66 : 76);
  const lyY = (i) => { const n = lineas.length; const alto = 708 - 120; const paso = Math.min(150, alto / Math.max(1, n)); return 110 + i * paso + (n < 3 ? 60 : 0); };
  const tx = canvasTex(1040, 708, (c, w, h, k = 0, kM = 0, kT = 0) => { c.drawImage(fondo, 0, 0); let resto = Math.floor(k * TOT + .0001); c.textAlign = 'left'; c.textBaseline = 'middle';
    lineas.forEach((L, i) => { const fs = tamano(i); c.font = `800 ${fs}px P`; const W0 = c.measureText(L).width; const x0 = (w - W0) / 2, y = lyY(i); const nVis = Math.max(0, Math.min(L.length, resto)); resto -= L.length; if (nVis <= 0) return;
      const sub = L.slice(0, nVis); c.fillStyle = i === 0 ? 'rgba(255,255,255,.95)' : 'rgba(244,241,232,.92)'; c.fillText(sub, x0, y); const wv = c.measureText(sub).width; if (nVis < L.length || (resto <= 0 && nVis === L.length)) { tiza.x = x0 + wv; tiza.y = y; }
      if (i === 0 && nVis === L.length) { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x0, y + fs * .62); c.lineTo(x0 + W0, y + fs * .58); c.stroke(); }
      if (p.marca === i && kM > 0) { c.strokeStyle = PAL.acento; c.lineWidth = 9; c.beginPath(); c.ellipse(w / 2, y, W0 / 2 + 50, fs * .78, -.03, -Math.PI * .6, -Math.PI * .6 + Math.PI * 2.1 * kM); c.stroke(); }
      if (p.tachar === i && kT > 0) { c.strokeStyle = '#ff5a5a'; c.lineWidth = 12; c.beginPath(); c.moveTo(x0 - 20, y + 6); c.lineTo(x0 - 20 + (W0 + 40) * kT, y - 4); c.stroke(); } });
    c.globalCompositeOperation = 'destination-out'; let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${.35 + r() * .5})`; c.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 2); } c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1; c.fillStyle = '#2b4a3a'; });
  // el 'destination-out' perfora el verde también: se dibuja la pizarra sobre un plano verde oscuro detrás
  tab.add(mesh(new THREE.PlaneGeometry(BW, BH), M.std('#263f32', .9), 0, 0, -.01)); const board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ map: tx, roughness: .9, transparent: true, envMap: ENV, envMapIntensity: .15, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: .12 })); board.position.z = .005; tab.add(board);
  const tizaM = mesh(new THREE.CylinderGeometry(.045, .045, .34, 10), M.std('#f7f5ee', .9)); sc.add(tizaM); const polvo = []; for (let i = 0; i < 12; i++) { const s = glow('#ffffff', .12, 0); s.material.blending = THREE.NormalBlending; sc.add(s); polvo.push(s); }
  let H = null, pe = null; if (p.persona) { pe = persona(p.persona); pe.position.set(-1.75, 0, .9); pe.rotation.y = .55; pe.scale.setScalar(.82); sc.add(pe); } if (p.heroe) { H = crearHeroe(p.heroe, p); const w = new THREE.Group(); w.add(H.obj); if (OBJETOS[p.heroe]) H.obj.position.y = .9; w.position.set(1.55, 0, 1.1); w.scale.setScalar(p.escalaHeroe2 ?? .5); w.rotation.y = -.3; sc.add(w); H.w = w; }
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) tit.style.width = '960px'; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1560, cls: 'grande', rot: -5 }) : null;
  const luz = new THREE.SpotLight(col('#fff4dc'), 40, 18, .55, .6, 1.4); luz.position.set(0, 7.5, 3); luz.target.position.set(0, BY, BZ); sc.add(luz); sc.add(luz.target);
  return { sc, cam, cp, upd(t, d) { E.tick(t); const t0 = p.inicio ?? .15, t1 = d * (p.fin ?? .72); const k = clamp((t - t0) / Math.max(.3, t1 - t0)); const kM = p.marca != null ? eout(win(t, t1 + .1, t1 + .6)) : 0; const kT = p.tachar != null ? eout(win(t, t1 + .1, t1 + .45)) : 0;
    redraw(tx, k, kM, kT); const escribiendo = k > 0 && k < 1;
    const bx = (tiza.x / 1040 - .5) * BW, by = BY + (.5 - tiza.y / 708) * BH; tizaM.position.set(bx + .12 + (escribiendo ? Math.sin(t * 30) * .03 : .3), by - .05 + (escribiendo ? Math.sin(t * 23) * .03 : -.2), BZ + .2); tizaM.rotation.set(.3, 0, -.9 + (escribiendo ? Math.sin(t * 30) * .1 : 0)); tizaM.visible = k > 0 && t < t1 + 1.2;
    polvo.forEach((s, i) => { const ph = (t * 1.3 + i / 12) % 1; s.position.set(bx + Math.sin(i * 2.3) * .15, by - ph * 1.2, BZ + .25); s.material.opacity = escribiendo ? .5 * (1 - ph) : 0; });
    if (pe) animPersona(pe, t, { accion: p.accion || 'señalar', k: eout(win(t, 0, .5)), hablar: p.hablar ?? .5 }); if (H) H.anim(t, d);
    const z = 11.4 - win(t, 0, d) * 1.1; cam.position.set(Math.sin(t * .35) * .25, 3.0, z); cam.lookAt(0, 2.45, BZ);
    if (tit) tit.style.opacity = win(t, .05, .35); if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); } };
});
SFX.pizarra = (st, d, p) => { const t0 = p.inicio ?? .15, t1 = d * (p.fin ?? .72); const e = [{ t: st + t0, tipo: 'tiza', d: Math.max(.3, t1 - t0) }]; if (p.marca != null) e.push({ t: st + t1 + .1, tipo: 'tiza', d: .45 }); if (p.tachar != null) e.push({ t: st + t1 + .1, tipo: 'tiza', d: .35 }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .74), tipo: 'pop' }); return e; };

// ======================= VELITAS (cierre de promo de temporada: noche de velitas, 7 de diciembre) =======================
// p = {aroma, abre (fracción en que se abre la caja, .55), sticker, stickerY (~1560), stickerT, titulo, colores:[…] (faroles)}
// Barrio de noche (cielo con estrellas y luna, fachadas de colores con ventanas encendidas, andén con sardinel); fila de 12 FAROLES de papel de colores con estampado y ~26 velitas en el piso
// que se encienden una por una de atrás hacia adelante (llama que titila, halo cálido, luz que sube); al final de la fila la caja de envío se abre y el frasco salta al andén entre chispas.
def('velitas', (p) => {
  const E = estudio({ bg: '#0a0f22', fogNear: 14, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.visible = false; E.key.intensity = .35;
  const cielo = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#050817'); gr.addColorStop(.7, '#16204a'); gr.addColorStop(1, '#2b2f63'); c.fillStyle = gr; c.fillRect(0, 0, w, h); let s = 9; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${.3 + r() * .7})`; c.fillRect(r() * w, r() * h * .75, 1.5, 1.5); } }), fog: false }));
  cielo.position.set(0, 12, -22); sc.add(cielo); const luna = mesh(new THREE.CircleGeometry(1.1, 40), M.neon('#fff4d6'), 7, 13, -21); sc.add(luna); const lg = glow('#fff4d6', 7, .35); lg.position.set(7, 13, -20.8); sc.add(lg);
  sc.add(mesh(new THREE.PlaneGeometry(60, 60), M.std('#2a2d36', .9), 0, -.02, 0)); sc.children.at(-1).rotation.x = -Math.PI / 2;
  const anden = mesh(new THREE.BoxGeometry(5.2, .22, 30), M.std('#4a4e58', .9), -1.2, .11, -6); sc.add(anden); const sard = mesh(new THREE.BoxGeometry(.25, .26, 30), M.std('#7d786c', .8), 1.4, .13, -6); sc.add(sard);
  const colsF = ['#f2b8a0', '#a8d5ba', '#f6d47a', '#b9c6f0', '#e8a3c4', '#f4e3c1']; for (let i = 0; i < 7; i++) { const hh = 2.7 + (i % 3) * .7; const z = 2 - i * 3.6; const casa = mesh(rbox(1.2, hh, 3.5, .04), M.std(colsF[i % 6], .9), -4.4, hh / 2, z); sc.add(casa);
    const tx = texVentanas(i + 3, colsF[i % 6], '#ffcf7a'); const fa = mesh(new THREE.PlaneGeometry(3.3, hh - .2), new THREE.MeshStandardMaterial({ map: tx, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: .35, roughness: .9 }), -3.79, hh / 2, z); fa.rotation.y = Math.PI / 2; sc.add(fa);
    const te = mesh(new THREE.BoxGeometry(1.6, .18, 3.7), M.std('#9a4a32', .8), -4.3, hh + .09, z); sc.add(te); }
  const colsP = p.colores || ['#ff5a7a', '#ffd23f', '#3ee6b3', '#b98cff', '#ff8a3d', '#7fd1ff']; const faroles = [];
  const texF = (c1) => canvasTex(256, 256, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(10 + i * 22, 128, 6, 0, Math.PI * 2); c.fill(); } c.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < 12; i++) c.fillRect(i * 21.3, 0, 3, h); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, 60, w, 5); c.fillRect(0, 190, w, 5); });
  for (let i = 0; i < 12; i++) { const z = -13 + i * 1.25, x = .5 + (i % 2) * .25; const g = new THREE.Group(); g.position.set(x, .22, z); sc.add(g); const c1 = colsP[i % colsP.length]; const tx = texF(c1);
    const papel = new THREE.MeshStandardMaterial({ map: tx, roughness: .9, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: 0, side: THREE.DoubleSide }); const perf = [[0, 0], [.17, 0], [.28, .1], [.32, .3], [.28, .5], [.17, .6], [0, .6]].map(([a, b]) => new THREE.Vector2(a, b)); g.add(mesh(new THREE.LatheGeometry(perf, 14), papel, 0, .04, 0));
    g.add(mesh(new THREE.CylinderGeometry(.19, .19, .05, 14), M.std('#2a2018', .7), 0, .03, 0)); g.add(mesh(new THREE.CylinderGeometry(.19, .19, .05, 14), M.std('#2a2018', .7), 0, .66, 0)); const asa = mesh(new THREE.TorusGeometry(.13, .012, 6, 16, Math.PI), M.std('#2a2018', .5), 0, .68, 0); g.add(asa);
    const ll = mesh(new THREE.SphereGeometry(.05, 10, 8), M.neon('#ffd36e'), 0, .38, 0); ll.scale.y = 1.8; g.add(ll); const gl = glow(c1, 1.6, 0); gl.position.y = .4; g.add(gl); faroles.push({ g, papel, ll, gl, i }); }
  const velas = []; for (let i = 0; i < 26; i++) { const z = -13.4 + i * .6, x = -.25 - (i % 3) * .28; const v = mesh(new THREE.CylinderGeometry(.045, .045, .22, 10), M.std('#fff7e6', .8), x, .33, z); sc.add(v); const ll = mesh(new THREE.SphereGeometry(.03, 8, 6), M.neon('#ffcf6a'), x, .48, z); ll.scale.y = 1.9; sc.add(ll); const gl = glow('#ffb347', 1.1, 0); gl.position.set(x, .5, z); sc.add(gl); velas.push({ ll, gl, z }); }
  const luces = [0, 1, 2].map(i => { const l = new THREE.PointLight(col('#ffb05a'), 0, 9, 1.4); l.position.set(.2, 1.2, -10 + i * 5.2); sc.add(l); return l; });
  const B = new THREE.Vector3(.35, .22, 3.0); const cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.36); cj.position.copy(B); cj.rotation.y = -.5; sc.add(cj);
  const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.2); fr.visible = false; sc.add(fr); const chis = chispasN(sc, 22);
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1560, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tE = d * .5; const tO = d * (p.abre ?? .55);
    faroles.forEach(f => { const ti = .05 + (f.i / 12) * tE; const k = eout(win(t, ti, ti + .35)); const fl = .85 + .15 * Math.sin(t * 15 + f.i * 2) + .06 * Math.sin(t * 29 + f.i); f.papel.emissiveIntensity = 1.25 * k * fl; f.gl.material.opacity = .7 * k * fl; f.ll.visible = k > 0; f.ll.scale.set(1, 1.8 * fl, 1); f.g.rotation.y = Math.sin(t * .7 + f.i) * .08; });
    velas.forEach((v, i) => { const ti = .1 + (i / 26) * tE; const k = win(t, ti, ti + .2); const fl = .8 + .2 * Math.sin(t * 19 + i * 3); v.ll.visible = k > 0; v.ll.scale.set(1, 1.9 * fl, 1); v.gl.material.opacity = .95 * k * fl; });
    luces.forEach((l, i) => l.intensity = 4.5 * win(t, .2 + i * tE / 3, .6 + i * tE / 3) * (.9 + .1 * Math.sin(t * 13 + i)));
    const sh = t > tO - .5 && t < tO ? Math.sin(t * 46) * .02 : 0; cj.position.x = B.x + sh; cj.userData.abrir(eout(win(t, tO, tO + .45))); cj.userData.cinta.scale.x = Math.max(.001, 1 - win(t, tO - .2, tO)); cj.userData.cinta2.scale.y = Math.max(.001, 1 - win(t, tO - .2, tO));
    const tJ = tO + .35; if (t > tJ) { fr.visible = true; const kJ = win(t, tJ, tJ + .7), kk = eout(kJ); fr.position.set(lerp(B.x, -.55, kk), lerp(.4, .22, kk) + Math.sin(kJ * Math.PI) * 1.0, lerp(B.z, 3.35, kk)); fr.scale.setScalar(lerp(.12, .36, kk)); fr.rotation.y = kJ < 1 ? kJ * Math.PI * 2 : .35 + Math.sin(t * 1.4) * .15; animFrasco(fr, t, { expr: 'feliz', brazosArriba: kJ >= 1 && t < tJ + 1.3, saluda: t >= tJ + 1.3 }); }
    animChispas(chis, tJ + .65, t, -.55, 1.0, 3.4);
    const kc = ease(win(t, 0, tO + .6)); cam.position.set(lerp(3.0, 1.5, kc), lerp(3.1, 1.95, kc), lerp(12.5, 10.2, kc)); cam.lookAt(lerp(-.4, -.1, kc), lerp(.9, .95, kc), lerp(-4.5, 2.8, kc));
    if (st) st.set(win(t, p.stickerT ?? d * .76, (p.stickerT ?? d * .76) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.velitas = (st, d, p) => { const tE = d * .5, tO = d * (p.abre ?? .55); const e = [0, 3, 6, 9].map(i => ({ t: st + .05 + (i / 12) * tE, tipo: 'fosforo' })); e.push({ t: st + tO - .45, tipo: 'teclas', d: .4 }, { t: st + tO - .15, tipo: 'cinta' }, { t: st + tO + .35, tipo: 'whoosh' }, { t: st + tO + 1.05, tipo: 'pop' }, { t: st + .2, tipo: 'cascabel' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .76), tipo: 'golpe' }); return e; };
Object.assign(API, { perezosoModel, animPerezoso, perezosoRama, peloAlgas, perezosoBaja, perezosoNada, polillas, texPelaje, chispasN, animChispas }); // (2026-12-06)

// ======================= 2026-12-07: RANA DE CRISTAL 3D (transparente, con órganos y sangre que se guarda en el hígado) =======================
// Datos: Taboada et al., Science 2022 (Duke / NSF): la rana de cristal (Hyalinobatrachium fleischmanni) duerme de día boca abajo debajo de hojas grandes;
// mientras duerme saca de circulación casi el 90 % de sus glóbulos rojos y los guarda en el hígado (cubierto de cristales que reflejan), y se le ven
// huesos, ojos y órganos; de noche, cuando se activa, la sangre vuelve a circular y deja de ser transparente.
function hojaGrande(o = {}) { const L = o.largo || 3.6, A = o.ancho || 1.5; const sh = new THREE.Shape(); sh.moveTo(0, -L / 2); sh.bezierCurveTo(A * .75, -L * .3, A * .62, L * .25, 0, L / 2); sh.bezierCurveTo(-A * .62, L * .25, -A * .75, -L * .3, 0, -L / 2);
  const geo = new THREE.ShapeGeometry(sh, 40); const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); pos.setZ(i, -Math.pow(x / A, 2) * (o.curva ?? .45) + Math.sin(y * 1.3) * .06); } geo.computeVertexNormals();
  const tex = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, o.c2 || '#2f7a33'); gr.addColorStop(.5, o.c1 || '#4fa548'); gr.addColorStop(1, o.c2 || '#2f7a33'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(220,255,190,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.lineWidth = 2.2; for (let i = 1; i < 12; i++) { const y = i / 12 * h; c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w * .75, y - 30, w, y - 70); c.moveTo(w / 2, y); c.quadraticCurveTo(w * .25, y - 30, 0, y - 70); c.stroke(); } });
  const uv = geo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / A / 1.3 + .5, pos.getY(i) / L + .5);
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .55, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .5 })); m.rotation.x = -Math.PI / 2; const g = new THREE.Group(); g.add(m);
  const tallo = barraEntre(new THREE.Vector3(0, -.02, L / 2), new THREE.Vector3(0, -.25, L / 2 + .9), .05, M.std('#3b7a34', .6)); g.add(tallo); return g; }
function texIrisRana() { return canvasTex(128, 128, (c, w, h) => { const r = c.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, '#f6f0d8'); r.addColorStop(.55, '#d9c78a'); r.addColorStop(.85, '#b9a46a'); r.addColorStop(1, '#6b6040'); c.fillStyle = r; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill();
  c.strokeStyle = 'rgba(90,70,30,.35)'; c.lineWidth = 1.5; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; c.beginPath(); c.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); c.stroke(); }
  c.fillStyle = '#0b0b0b'; c.beginPath(); c.ellipse(64, 64, 30, 15, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(50, 52, 7, 0, 7); c.fill(); }); }
export function ranaModel(o = {}) {
  const g = new THREE.Group(); const u = g.userData; u.vasos = []; u.curvas = [];
  const piel = new THREE.MeshPhysicalMaterial({ map: texPuntos('#8fd64a', '#f4f08a', 420, 2.2, .7), color: col('#ffffff'), roughness: .22, clearcoat: 1, clearcoatRoughness: .08, transparent: true, opacity: .9, depthWrite: false, envMap: ENV, envMapIntensity: 1.0, side: THREE.FrontSide });
  const pielDedo = new THREE.MeshPhysicalMaterial({ color: col('#c9f08c'), roughness: .3, clearcoat: .8, transparent: true, opacity: .9, depthWrite: false, envMap: ENV, envMapIntensity: .8 });
  const hueso = M.std('#f7f3e6', .45); const higado = new THREE.MeshStandardMaterial({ color: col('#eef3f6'), roughness: .18, metalness: .75, envMap: ENV, envMapIntensity: 1.6, emissive: col('#ff2a3a'), emissiveIntensity: 0 });
  const rojo = new THREE.MeshBasicMaterial({ color: col('#e0182b'), transparent: true, opacity: 1, depthWrite: false });
  // cuerpo y cabeza
  const cuerpo = mesh(new THREE.SphereGeometry(1, 40, 28), piel); cuerpo.scale.set(.74, .4, .98); cuerpo.position.set(0, .5, -.05); cuerpo.rotation.x = -.18; cuerpo.renderOrder = 3; g.add(cuerpo);
  const cabeza = mesh(new THREE.SphereGeometry(1, 36, 24), piel); cabeza.scale.set(.6, .32, .5); cabeza.position.set(0, .62, .78); cabeza.renderOrder = 3; g.add(cabeza);
  const tinte = mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: col('#ff5a5a'), transparent: true, opacity: .16, depthWrite: false })); tinte.scale.set(.6, .3, .82); tinte.position.copy(cuerpo.position); tinte.rotation.x = -.18; tinte.renderOrder = 2; g.add(tinte);
  // ojos grandes dorado-plateados que miran adelante
  u.ojos = []; u.parpados = [];
  [-1, 1].forEach(s => { const ojo = new THREE.Group(); ojo.position.set(s * .34, .86, .9); g.add(ojo); ojo.add(mesh(new THREE.SphereGeometry(.2, 24, 18), M.std('#d8d2b8', .15, .3)));
    const iris = mesh(new THREE.CircleGeometry(.165, 32), new THREE.MeshStandardMaterial({ map: texIrisRana(), roughness: .15, envMap: ENV, envMapIntensity: 1.2 })); const dir = new THREE.Vector3(s * .5, .32, .8).normalize(); iris.position.copy(dir.clone().multiplyScalar(.201)); iris.lookAt(dir.clone().multiplyScalar(2)); ojo.add(iris);
    const brillo = mesh(new THREE.SphereGeometry(.212, 24, 18), new THREE.MeshPhysicalMaterial({ color: col('#ffffff'), transparent: true, opacity: .14, clearcoat: 1, roughness: 0, depthWrite: false })); ojo.add(brillo);
    const pa = mesh(new THREE.SphereGeometry(.222, 24, 18), new THREE.MeshPhysicalMaterial({ color: col('#9fd655'), roughness: .3, clearcoat: .8 })); pa.scale.setScalar(.01); ojo.add(pa); u.parpados.push(pa); u.ojos.push(ojo); });
  // boca (línea) y garganta que late
  const boca = mesh(new THREE.TorusGeometry(.42, .012, 6, 30, Math.PI * .8), M.std('#5f8a34', .5)); boca.position.set(0, .56, .86); boca.rotation.set(Math.PI / 2 + .15, 0, Math.PI * .1); boca.scale.set(1, 1.05, .6); g.add(boca);
  const garganta = mesh(new THREE.SphereGeometry(.26, 20, 14), piel); garganta.scale.set(1, .5, .9); garganta.position.set(0, .4, .78); garganta.renderOrder = 3; g.add(garganta); u.garganta = garganta;
  // esqueleto (blanco) visible por dentro
  const esq = new THREE.Group(); g.add(esq); esq.add(barraEntre(new THREE.Vector3(0, .64, .55), new THREE.Vector3(0, .58, -.62), .035, hueso));
  for (let i = 0; i < 8; i++) { const z = .5 - i * .14; esq.add(mesh(new THREE.BoxGeometry(.16, .03, .05), hueso, 0, .635 - i * .008, z)); }
  esq.add(barraEntre(new THREE.Vector3(0, .58, -.58), new THREE.Vector3(.3, .42, -.78), .028, hueso)); esq.add(barraEntre(new THREE.Vector3(0, .58, -.58), new THREE.Vector3(-.3, .42, -.78), .028, hueso));
  const craneo = mesh(new THREE.SphereGeometry(1, 16, 10), hueso); craneo.scale.set(.32, .08, .26); craneo.position.set(0, .7, .78); esq.add(craneo);
  // órganos: corazón rojo que late, hígado plateado (2 lóbulos), intestino enrollado
  const corazon = mesh(new THREE.SphereGeometry(.12, 20, 14), new THREE.MeshStandardMaterial({ color: col('#d11a2a'), roughness: .35, emissive: col('#7a0010'), emissiveIntensity: .4 })); corazon.position.set(0, .36, .5); g.add(corazon); u.corazon = corazon;
  const hig = new THREE.Group(); hig.position.set(0, .33, .2); g.add(hig); [-1, 1].forEach(s => { const l = mesh(new THREE.SphereGeometry(.17, 20, 14), higado); l.scale.set(1.1, .55, 1); l.position.x = s * .13; hig.add(l); }); u.higado = hig; u.matHigado = higado;
  const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 5; const r = .1 + .12 * (i / 60); pts.push(new THREE.Vector3(Math.cos(a) * r, .3 + Math.sin(a * .5) * .02, -.18 + Math.sin(a) * r * .9)); }
  g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, .032, 8), M.std('#efe3c6', .5)));
  // patas: piel transparente + hueso adentro + dedos con discos
  const pata = (puntos, r) => { puntos = puntos.map(p => new THREE.Vector3(...p)); for (let i = 0; i < puntos.length - 1; i++) { const a = puntos[i], b = puntos[i + 1]; const s = barraEntre(a, b, r * (1 - i * .15), piel); s.renderOrder = 3; g.add(s); const j = mesh(new THREE.SphereGeometry(r * (1 - i * .15), 12, 10), piel, b.x, b.y, b.z); j.renderOrder = 3; g.add(j); esq.add(barraEntre(a, b, r * .3, hueso)); } return puntos.at(-1); };
  const dedos = (p, dirs) => dirs.forEach(([dx, dz]) => { const q = new THREE.Vector3(p.x + dx, .03, p.z + dz); g.add(barraEntre(p, q, .022, pielDedo)); const d = mesh(new THREE.SphereGeometry(.05, 12, 8), pielDedo, q.x, q.y, q.z); d.scale.y = .45; g.add(d); });
  [-1, 1].forEach(s => { const m1 = pata([[s * .36, .42, .5], [s * .58, .2, .62], [s * .52, .05, .88]], .075); dedos(m1, [[s * .16, .12], [s * .05, .2], [-s * .06, .18]]);
    const m2 = pata([[s * .42, .36, -.6], [s * .9, .26, -.1], [s * .62, .1, -.72], [s * .82, .05, -.28]], .12); dedos(m2, [[s * .3, .18], [s * .2, .3], [s * .05, .32], [-s * .08, .26]]); });
  // vasos sanguíneos (rojos): desaparecen cuando la sangre se guarda
  const vaso = arr => { const c = new THREE.CatmullRomCurve3(arr.map(p => new THREE.Vector3(...p))); u.curvas.push(c); const v = mesh(new THREE.TubeGeometry(c, 60, .018, 6), rojo); v.renderOrder = 2; g.add(v); u.vasos.push(v); };
  [-1, 1].forEach(s => { vaso([[0, .36, .5], [s * .3, .42, .5], [s * .56, .2, .62], [s * .5, .07, .86]]); vaso([[0, .36, .45], [s * .25, .44, .0], [s * .45, .36, -.58], [s * .86, .26, -.1], [s * .62, .12, -.7], [s * .8, .07, -.3]]); vaso([[0, .38, .52], [s * .18, .56, .7], [s * .3, .66, .92], [s * .12, .66, 1.05]]); });
  vaso([[0, .37, .48], [0, .5, .1], [0, .52, -.3], [0, .45, -.6]]); vaso([[0, .34, .45], [.12, .28, .25], [-.12, .3, .05], [0, .34, -.2], [.1, .38, -.45]]);
  u.rojo = rojo; u.piel = piel; u.pielDedo = pielDedo; u.tinte = tinte;
  // k = 0 despierta (sangre circulando, más opaca) · 1 dormida (sangre en el hígado, transparente)
  u.estado = (k) => { piel.opacity = lerp(.93, .34, k); pielDedo.opacity = lerp(.95, .45, k); rojo.opacity = 1 - k; tinte.material.opacity = .16 * (1 - k); corazon.material.color.set(k > .9 ? '#c84a55' : '#d11a2a'); u.dormida = k; };
  u.animar = (t, op = {}) => { const k = u.dormida || 0; const lat = Math.pow(Math.max(0, Math.sin(t * (k > .5 ? 5 : 9))), 8); corazon.scale.setScalar(1 + .22 * lat); garganta.scale.set(1, .5 + .12 * Math.max(0, Math.sin(t * 5)) * (1 - k), .9);
    const parp = k > .5 ? 1 : (((t * .45 + (op.fase || 0)) % 1) > .94 ? 1 : 0); u.parpados.forEach(p => p.scale.setScalar(parp ? 1 : .01)); g.position.y = (op.y0 || 0) + Math.sin(t * 2.2) * .01 * (1 - k); };
  u.estado(o.dormida ? 1 : 0); return g;
}
// sangre en partículas (glóbulos rojos) que circulan por los vasos y se van al hígado
function globulos(rana, n = 150) { const u = rana.userData; const geo = new THREE.SphereGeometry(.03, 8, 6); const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: col('#ff2335') }), n); im.renderOrder = 4; rana.add(im);
  const datos = []; for (let i = 0; i < n; i++) datos.push({ c: u.curvas[i % u.curvas.length], f: (i * .6180339) % 1, v: .22 + (i % 7) * .03, r: i / n }); const dm = new THREE.Object3D(); const H = new THREE.Vector3();
  im.userData.tick = (t, tG, dG) => { u.higado.getWorldPosition(H); rana.worldToLocal(H); datos.forEach((d, i) => { const p = d.c.getPointAt((d.f + t * d.v) % 1); let s = 1; if (tG != null) { const a = tG + d.r * dG * .55; const k = eout(win(t, a, a + dG * .45)); p.lerp(H.clone().add(new THREE.Vector3(Math.sin(i) * .14, Math.cos(i * 1.7) * .05, Math.sin(i * 2.3) * .1)), k); s = k >= 1 ? .55 : 1; } dm.position.copy(p); dm.scale.set(s, s * .55, s); dm.rotation.set(i, i * 2, 0); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); im.instanceMatrix.needsUpdate = true; };
  return im; }
// rana sentada sobre una hoja; {duerme: s} → la sangre se va al hígado y se vuelve transparente · {despierta: s} hace lo contrario
export function ranaCristal(p = {}) { const w = new THREE.Group(); const hoja = p.sinHoja ? null : hojaGrande({}); if (hoja) { hoja.position.y = -.05; w.add(hoja); } const r = ranaModel({ dormida: p.dormida || (p.despierta != null) }); w.add(r); r.scale.setScalar(p.escalaRana || 1);
  const gl = glow('#ff3344', 1.6, 0); gl.position.set(0, .4, .25); r.add(gl); const dur = p.durDuerme || 1.6;
  w.userData.tick = t => { let k = p.dormida ? 1 : 0; if (p.duerme != null) k = ease(win(t, p.duerme, p.duerme + dur)); if (p.despierta != null) k = 1 - ease(win(t, p.despierta, p.despierta + dur)); r.userData.estado(k); r.userData.animar(t); gl.material.opacity = .5 * Math.sin(Math.PI * clamp(p.duerme != null ? win(t, p.duerme, p.duerme + dur) : 0)); };
  w.userData.rana = r; return w; }
// close-up de la sangre: glóbulos que circulan y luego se guardan en el hígado (que brilla)
export function ranaSangre(p = {}) { const w = new THREE.Group(); const r = ranaModel({}); w.add(r); const im = globulos(r, p.n || 160); const tG = p.guarda ?? .9, dG = p.durGuarda || 2.2; const gl = glow('#ff3344', 1.4, 0); r.userData.higado.add(gl);
  w.userData.tick = t => { const k = ease(win(t, tG + dG * .2, tG + dG)); r.userData.estado(Math.max(k, .45)); r.userData.u = k; r.userData.rojo.opacity = .35 * (1 - k); im.userData.tick(t, tG, dG); r.userData.matHigado.emissiveIntensity = .9 * ease(win(t, tG + dG * .5, tG + dG)); gl.material.opacity = .7 * win(t, tG + dG * .6, tG + dG) * (.8 + .2 * Math.sin(t * 6)); r.userData.animar(t); };
  return w; }
// panza vista desde abajo (como a través de un vidrio): huesos, ojos y órganos a la vista
export function ranaVientre(p = {}) { const w = new THREE.Group(); const vid = mesh(new THREE.BoxGeometry(3.2, 3.6, .05), new THREE.MeshPhysicalMaterial({ color: col('#dff6ff'), transparent: true, opacity: .12, roughness: 0, clearcoat: 1, depthWrite: false })); vid.position.z = -.12; w.add(vid);
  const r = ranaModel({ dormida: true }); r.rotation.x = -Math.PI / 2; r.position.set(0, -.15, .45); w.add(r); w.userData.tick = t => { r.userData.estado(p.despierta != null ? 1 - ease(win(t, p.despierta, p.despierta + 1.4)) : 1); r.userData.animar(t); r.rotation.z = Math.sin(t * .8) * .05; }; return w; }
// duerme boca abajo debajo de una hoja grande; {despierta: s} → abre los ojos, vuelve la sangre y se da vuelta hacia la cámara
export function ranaHoja(p = {}) { const w0 = new THREE.Group(); const w = new THREE.Group(); w0.add(w); w.rotation.x = -.5; const hoja = hojaGrande({ largo: 4.2, ancho: 1.9, curva: -.35 }); hoja.position.y = 1.0; hoja.rotation.x = .12; w.add(hoja);
  const r = ranaModel({ dormida: true }); r.rotation.set(Math.PI, 0, 0); r.position.set(0, .93, .2); w.add(r); const luna = p.luna ? glow('#dfe8ff', 3, 0) : null; if (luna) { luna.position.set(1.6, 2.2, -1.5); w.add(luna); }
  w.userData.tick = t => { const k = p.despierta != null ? 1 - ease(win(t, p.despierta, p.despierta + 1.6)) : 1; r.userData.estado(k); r.userData.animar(t); r.rotation.y = Math.sin(t * .6) * .1; if (luna) luna.material.opacity = .55 * (1 - k); hoja.rotation.z = Math.sin(t * .9) * .03; }; w0.userData.tick = w.userData.tick; return w0; }
Object.assign(OBJETOS, { ranaCristal: p => ranaCristal(p), ranaDespierta: p => ranaCristal({ ...p, sinHoja: true }), ranaDormida: p => ranaCristal({ ...p, sinHoja: true, dormida: true }), ranaSangre: p => ranaSangre(p), ranaVientre: p => ranaVientre(p), ranaHoja: p => ranaHoja(p),
  ranaSola: p => { const r = ranaModel({}); const w = new THREE.Group(); w.add(r); r.position.y = (p.alzar || 0) - .3; w.userData.tick = t => r.userData.animar(t); return w; } });
const _sfxRana = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (o === 'ranaSangre' || o === 'ranaVientre') for (let k = .2; k < d - .3; k += .75) e.push({ t: st + k, tipo: 'latido' }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxRana(st, d, p)]; });
Object.assign(API, { ranaModel, ranaCristal, ranaSangre, ranaVientre, ranaHoja, hojaGrande, globulos }); // (2026-12-07)

// ======================= 2026-12-07: ESPEJO (formato GRWM "arréglate conmigo") + cierre ESPEJO EMPAÑADO + LUCIÉRNAGAS 3D =======================
// acción nueva de persona: 'aplicar' (levanta un brazo y con la otra mano se aplica el desodorante en la axila)
export function aplicarPersona(pe, t, k = 1) { const u = pe.userData; const [L, Rr] = u.brazos; Rr.piv.rotation.set(0, 0, 2.45 * k); Rr.codo.rotation.set(0, 0, .95 * k); const fr = Math.sin(t * 9) * .08;
  L.piv.rotation.set(-.55 * k, 0, 1.15 * k + fr); L.codo.rotation.set(-.85 * k, 0, 0); u.cab.rotation.set(.05, -.3 * k, -.15 * k); }
function texAzulejo(c1 = '#efe3d3', c2 = '#d9c6ae') { const t = canvasTex(512, 512, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 3 ? c1 : c2; rr(c, j * 128 + 4, i * 64 + 4, 120, 56, 6); c.fill(); } c.strokeStyle = 'rgba(150,120,90,.35)'; c.lineWidth = 4; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; }
function banoGRWM(sc, o = {}) { const g = new THREE.Group(); sc.add(g);
  g.add(mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ map: texAzulejo(o.c1, o.c2), roughness: .35, envMap: ENV, envMapIntensity: .35 }), 0, 5, -3.6));
  const cort = mesh(new THREE.PlaneGeometry(2.6, 6.5, 40, 1), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f6f1e7' : (o.cortina || '#3e7f6e'); c.fillRect(i * 32, 0, 32, h); } }), roughness: .8, side: THREE.DoubleSide }), -3.6, 3.6, -3.2);
  const pc = cort.geometry.attributes.position; for (let i = 0; i < pc.count; i++) pc.setZ(i, Math.sin(pc.getX(i) * 6) * .14); cort.geometry.computeVertexNormals(); g.add(cort); g.add(barraEntre(new THREE.Vector3(-5, 6.9, -3.2), new THREE.Vector3(-2.2, 6.9, -3.2), .04, M.oro()));
  const vent = mesh(new THREE.PlaneGeometry(1.6, 1.9), new THREE.MeshBasicMaterial({ map: canvasTex(128, 160, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1230'); gr.addColorStop(1, '#2a2350'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { c.fillStyle = ['#ffb347', '#ffd36e', '#ff7a4a'][i % 3]; c.beginPath(); c.arc(10 + i * 13, 120 + Math.sin(i) * 10, 3, 0, 7); c.fill(); } c.fillStyle = '#fff4d6'; c.beginPath(); c.arc(95, 35, 12, 0, 7); c.fill(); }) }), 3.3, 4.9, -3.55); g.add(vent);
  [[0, 0.95, 1.7, .08], [0, -.95, 1.7, .08], [.8, 0, .08, 2.0], [-.8, 0, .08, 2.0]].forEach(([x, y, w_, h_]) => g.add(mesh(new THREE.BoxGeometry(w_, h_, .08), M.std('#f4efe6', .5), 3.3 + x, 4.9 + y, -3.5)));
  const rep = mesh(rbox(2.2, .1, .5, .03), M.std('#8a5a36', .6), 3.2, 3.2, -3.3); g.add(rep); const mat = mesh(new THREE.CylinderGeometry(.22, .17, .36, 16), M.std('#c8693f', .8), 2.6, 3.43, -3.25); g.add(mat); for (let k = 0; k < 6; k++) { const h = hoja(['#3f8f46', '#5fae4f'][k % 2], .55); h.position.set(2.6 + Math.sin(k * 2) * .2, 3.85, -3.2); h.rotation.set(.2, k, Math.sin(k * 1.7) * .6); g.add(h); }
  const tl = mesh(rbox(.9, 1.4, .12, .05), M.std(o.toalla || '#e9c46a', .9), -1.6, 4.2, -3.45); g.add(tl); g.add(barraEntre(new THREE.Vector3(-2.2, 4.95, -3.4), new THREE.Vector3(-1.0, 4.95, -3.4), .03, M.oro()));
  return g; }
// marco del espejo con bombillos (va pegado a la cámara: la cámara ES el espejo)
function marcoEspejo(cam) { const g = new THREE.Group(); cam.add(g); const D = 1.2, hh = D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), hw = hh * cam.aspect; g.position.z = -D;
  const mad = M.std('#6b4a2e', .4, .3); [[0, hh - .012, hw * 2, .024], [0, -hh + .012, hw * 2, .024], [-hw + .012, 0, .024, hh * 2], [hw - .012, 0, .024, hh * 2]].forEach(([x, y, w_, h_]) => g.add(mesh(new THREE.BoxGeometry(w_, h_, .004), mad, x, y, 0)));
  const bul = []; const add = (x, y) => { const b = mesh(new THREE.SphereGeometry(.016, 12, 10), new THREE.MeshBasicMaterial({ color: col('#fff1c9') }), x, y, .004); g.add(b); const gl = glow('#ffd48a', .1, .6); gl.position.set(x, y, .006); g.add(gl); bul.push({ b, gl }); };
  for (let i = 0; i < 7; i++) { const y = -hh * .78 + i * (hh * 1.56 / 6); add(-hw + .018, y); add(hw - .018, y); } for (let i = 0; i < 4; i++) add(-hw * .6 + i * hw * .4, hh - .018);
  return { g, bul }; }
// niebla del espejo empañado (canvas HTML) + dedo que escribe
function vahoCanvas(cp) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'vaho'; cv.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px;pointer-events:none'; cp.appendChild(cv);
  const dedo = el('div', '', cp); dedo.style.cssText = 'position:absolute;width:86px;height:118px;border-radius:44px 44px 30px 30px;background:linear-gradient(160deg,#f2c6a4,#d89a74);box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transform:translate(-50%,-12%) rotate(-18deg)'; const una = el('div', '', dedo); una.style.cssText = 'position:absolute;left:18px;top:10px;width:50px;height:46px;border-radius:24px 24px 14px 14px;background:rgba(255,236,226,.85)';
  return { cv, g: cv.getContext('2d'), dedo }; }
function dibujaVaho(v, t, o) { const { g } = v; const k = o.k; g.clearRect(0, 0, W, H); if (k <= 0) return; g.globalCompositeOperation = 'source-over';
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, `rgba(236,238,242,${.62 * k})`); gr.addColorStop(.6, `rgba(232,236,240,${.74 * k})`); gr.addColorStop(1, `rgba(225,230,236,${.8 * k})`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  let s = 5; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H, r = 3 + rnd() * 9; g.fillStyle = `rgba(255,255,255,${.35 * k})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = `rgba(120,130,140,${.12 * k})`; g.beginPath(); g.arc(x + r * .3, y + r * .4, r * .7, 0, 7); g.fill(); }
  // texto escrito con el dedo: se borra la niebla letra por letra
  const lineas = o.lineas; const fs = o.fs || 150; g.font = `900 ${fs}px Poppins, Arial, sans-serif`; g.textBaseline = 'middle'; g.globalCompositeOperation = 'destination-out';
  const tot = lineas.reduce((a, l) => a + l.length, 0); let hechas = o.p * tot, pos = null;
  lineas.forEach((l, li) => { const y = o.y0 + li * fs * 1.08; const wl = g.measureText(l).width; let x = W / 2 - wl / 2;
    for (let c = 0; c < l.length; c++) { const ch = l[c]; const cw = g.measureText(ch).width; const kc = clamp(hechas); hechas -= 1;
      if (kc > 0 && ch !== ' ') { g.save(); g.beginPath(); g.rect(x - 4, y - fs * .7, (cw + 8) * kc, fs * 1.4); g.clip(); g.fillStyle = 'rgba(0,0,0,1)'; g.fillText(ch, x, y); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(25,12,6,.42)'; g.fillText(ch, x, y); g.globalCompositeOperation = 'destination-out'; g.restore(); if (kc < 1) pos = [x + cw * kc, y]; if (kc >= 1) { const dl = clamp((o.t - o.tChar(li, c)) * 60, 0, 70 + (c * 37 % 50)); g.fillRect(x + cw * ((c * 13 % 7) / 9 + .15), y + fs * .42, 10, dl); } }
      x += cw; } });
  g.globalCompositeOperation = 'source-over'; return pos; }
// ESPEJO — p = {modo:'grwm'|'empañado', persona{…}, accion ('hablar','mostrar','aplicar','pensar','celebrar','señalar'), item ('frasco'|'toalla'|'camiseta'|OBJETOS), aroma,
//   pasos:['Secarse bien','Un poquito','Esperar 1 min'] (checklist), activo (índice del paso actual), hecho (true: se marca ✓ a mitad de escena), tituloLista,
//   vapor, rec:true, titulo, sticker, stickerY, stickerT, texto ('PAGAS AL|RECIBIR' en modo empañado), escribe (fracción en que empieza), abre (fracción en que se abre la caja)}
def('espejo', (p) => {
  const E = estudio({ bg: '#20160f', fogNear: 16, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); E.piso.visible = false; E.motas.visible = false; E.halo.visible = false; cam.userData.off = 0; sc.add(cam);
  banoGRWM(sc, p); sc.add(mesh(new THREE.PlaneGeometry(20, 12), M.std('#6b4a36', .8), 0, 0, 0)); sc.children.at(-1).rotation.x = -Math.PI / 2;
  const pe = persona(p.persona || {}); sc.add(pe);
  // lavamanos: mesón de mármol, mueble de madera, poceta, grifo dorado, vela encendida y matica
  const MY = .78; const mes = mesh(rbox(4.2, .14, 1.2, .04), new THREE.MeshPhysicalMaterial({ color: col('#f3efe9'), roughness: .2, clearcoat: .8, envMap: ENV, envMapIntensity: .7 }), 0, MY, 2.05); sc.add(mes); sc.add(mesh(rbox(4.0, MY - .07, 1.1, .04), M.std('#7a4e33', .6), 0, (MY - .07) / 2, 2.05));
  const poc = mesh(new THREE.SphereGeometry(.5, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.std('#ffffff', .2), 0, MY + .08, 2.05); poc.scale.set(1.2, .4, .8); sc.add(poc); sc.add(barraEntre(new THREE.Vector3(0, MY + .06, 1.6), new THREE.Vector3(0, MY + .48, 1.6), .04, M.oro())); sc.add(barraEntre(new THREE.Vector3(0, MY + .48, 1.6), new THREE.Vector3(0, MY + .44, 1.92), .035, M.oro()));
  const vela = mesh(new THREE.CylinderGeometry(.11, .11, .26, 16), M.std('#fff6e6', .7), -1.55, MY + .2, 2.2); sc.add(vela); const llama = mesh(new THREE.SphereGeometry(.045, 10, 8), M.neon('#ffcf6a'), -1.55, MY + .4, 2.2); llama.scale.y = 1.9; sc.add(llama); const glv = glow('#ffb347', 1.2, .8); glv.position.set(-1.55, MY + .42, 2.2); sc.add(glv); const lv = new THREE.PointLight(col('#ffb05a'), 2.5, 5, 1.6); lv.position.set(-1.55, MY + .7, 2.3); sc.add(lv);
  const mt = mesh(new THREE.CylinderGeometry(.14, .11, .22, 14), M.std('#c8693f', .8), 1.65, MY + .18, 2.25); sc.add(mt); for (let k = 0; k < 5; k++) { const h = hoja('#4f9a4b', .4); h.position.set(1.65 + Math.sin(k * 2) * .1, MY + .46, 2.25); h.rotation.set(.2, k * 1.2, Math.sin(k) * .5); sc.add(h); }
  // objeto en la mano
  let it = null; const item = p.item; if (item === 'frasco') { it = frasco({ aroma: p.aroma }); it.scale.setScalar(.34); } else if (item && OBJETOS[item]) { it = OBJETOS[item](p); it.scale.setScalar(p.escalaItem || .3); } if (it) sc.add(it);
  // frasco sobre el mesón (cuando no está en la mano) y caja de envío (modo empañado)
  let frM = null; if (!it && p.modo !== 'empañado') { frM = frasco({ aroma: p.aroma }); frM.scale.setScalar(.3); frM.position.set(1.0, MY + .07, 2.2); frM.rotation.y = -.3; sc.add(frM); }
  let cj = null, frJ = null, chis = null; if (p.modo === 'empañado') { cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.33); cj.position.set(.95, MY + .07, 2.15); cj.rotation.y = -.35; sc.add(cj); frJ = frasco({ aroma: p.aroma }); frJ.scale.setScalar(.15); frJ.visible = false; sc.add(frJ); chis = chispasN(sc, 20); }
  const marco = marcoEspejo(cam);
  const vap = []; if (p.vapor) for (let i = 0; i < 14; i++) { const s = glow('#ffffff', 2.2 + (i % 3), 0); sc.add(s); vap.push(s); }
  // capa: REC + GRWM + lista de pasos
  const rec = p.rec !== false ? el('div', '', cp, '<span style="display:inline-block;width:26px;height:26px;border-radius:50%;background:#ff3b3b;margin-right:12px;vertical-align:-3px"></span>REC') : null; if (rec) rec.style.cssText += ';position:absolute;left:92px;top:112px;font-weight:800;font-size:38px;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)';
  const pill = el('div', '', cp, 'GRWM ✨'); pill.style.cssText = 'position:absolute;right:92px;top:104px;padding:8px 22px;border-radius:30px;background:var(--acento);color:#140c08;font-weight:900;font-size:36px;box-shadow:0 8px 24px rgba(0,0,0,.35)';
  let lista = null, filas = []; if (p.pasos && p.modo !== 'empañado') { lista = el('div', '', cp); lista.style.cssText = 'position:absolute;left:70px;top:1180px;width:470px;padding:22px 26px;border-radius:28px;background:rgba(20,12,8,.62);border:2px solid rgba(255,255,255,.18);backdrop-filter:blur(6px);color:#fff;font-weight:800;box-shadow:0 14px 40px rgba(0,0,0,.35)';
    if (p.tituloLista) { const tt = el('div', '', lista, p.tituloLista); tt.style.cssText = 'font-size:30px;color:var(--acento);margin-bottom:10px;letter-spacing:1px'; }
    filas = p.pasos.map((x, i) => { const f = el('div', '', lista, `<span class="bx" style="display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;border:4px solid rgba(255,255,255,.7);margin-right:16px;font-size:30px;vertical-align:middle"></span><span>${x}</span>`); f.style.cssText = 'font-size:36px;margin:10px 0;opacity:.55;transition:none'; return f; }); }
  const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1620, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) { tit.style.width = '960px'; tit.style.top = (p.tituloY || 1560) + 'px'; }
  const vaho = p.modo === 'empañado' ? vahoCanvas(cp) : null; const lineasV = (p.texto || 'PAGAS AL|RECIBIR').split('|');
  return { sc, cam, cp, upd(t, d) { E.tick(t);
    const z = lerp(8.6, 7.7, ease(win(t, 0, d))); cam.position.set(Math.sin(t * .5) * .12, 2.5 + Math.sin(t * .9) * .03, z); cam.lookAt(0, 2.15, 0);
    const ac = p.accion || 'hablar'; if (ac === 'aplicar') { animPersona(pe, t, { accion: 'hablar', hablar: .3 }); aplicarPersona(pe, t, eout(win(t, .1, .6))); } else animPersona(pe, t, { accion: ac, k: eout(win(t, 0, .5)), hablar: p.hablar ?? .5 });
    if (it) { pe.updateMatrixWorld(true); const v = new THREE.Vector3(); pe.userData.brazos[0].mano.getWorldPosition(v); it.position.set(v.x, v.y - .02, v.z + .18); it.rotation.y = .4; if (item === 'frasco' && ac === 'aplicar') it.scale.setScalar(.24); if (item === 'frasco') animFrasco(it, t, { expr: 'feliz', bob: 0 }); else it.userData.tick?.(t); }
    if (frM) animFrasco(frM, t, { expr: 'feliz', hablar: .2 });
    marco.bul.forEach((b, i) => { const f = .85 + .15 * Math.sin(t * 3 + i * 1.7); b.gl.material.opacity = .55 * f; });
    const fl = .85 + .15 * Math.sin(t * 17) + .07 * Math.sin(t * 31); llama.scale.set(1, 1.9 * fl, 1); glv.material.opacity = .8 * fl; lv.intensity = 2.5 * fl;
    vap.forEach((s, i) => { const ph = (t * .12 + i / vap.length) % 1; s.position.set(-3 + (i * 1.3 % 6), .8 + ph * 6, -1.5 + (i % 3)); s.material.opacity = .12 * Math.sin(ph * Math.PI); });
    if (rec) rec.firstChild.style.opacity = (t % 1) < .6 ? 1 : .25;
    filas.forEach((f, i) => { const act = i === p.activo, done = i < (p.activo ?? -1) || (act && p.hecho && t > d * .55); f.style.opacity = act ? 1 : (done ? .85 : .5); f.style.color = act ? 'var(--acento)' : '#fff'; f.style.transform = act ? `scale(${1 + .05 * back(win(t, .1, .45))})` : 'none'; f.style.transformOrigin = '0 50%'; const bx = f.querySelector('.bx'); bx.textContent = done ? '✓' : ''; bx.style.background = done ? 'var(--acento)' : 'transparent'; bx.style.color = '#140c08'; bx.style.borderColor = done || act ? 'var(--acento)' : 'rgba(255,255,255,.7)'; });
    if (lista) { const k = win(t, 0, .3); lista.style.opacity = k; lista.style.transform = `translateX(${(1 - eout(k)) * -60}px)`; }
    if (vaho) { const tw = d * (p.escribe ?? .12), te = d * (p.finEscribe ?? .62); const kv = win(t, 0, .35); const pr = clamp((t - tw) / (te - tw)); const tot = lineasV.reduce((a, l) => a + l.length, 0); const tChar = (li, c) => { let n = c; for (let j = 0; j < li; j++) n += lineasV[j].length; return tw + (n + 1) / tot * (te - tw); };
      const lim = 1 - .75 * ease(win(t, d * (p.abre ?? .66) - .2, d * (p.abre ?? .66) + .5)); const pos = dibujaVaho(vaho, t, { k: kv * lim, lineas: lineasV, p: pr, y0: p.textoY || 760, fs: p.fs || 150, t, tChar });
      vaho.dedo.style.opacity = pos && t < te ? 1 : clamp(1 - (t - te) * 4) * (t > tw ? 1 : 0); if (pos) { vaho.dedo.style.left = pos[0] + 'px'; vaho.dedo.style.top = pos[1] + 'px'; }
      const tO = d * (p.abre ?? .66); const sh = t > tO - .45 && t < tO ? Math.sin(t * 46) * .015 : 0; cj.position.x = .95 + sh; cj.userData.abrir(eout(win(t, tO, tO + .45))); cj.userData.cinta.scale.x = Math.max(.001, 1 - win(t, tO - .2, tO)); cj.userData.cinta2.scale.y = Math.max(.001, 1 - win(t, tO - .2, tO));
      const tJ = tO + .3; if (t > tJ) { frJ.visible = true; const kJ = win(t, tJ, tJ + .7), kk = eout(kJ); frJ.position.set(lerp(.95, .15, kk), lerp(MY + .2, MY + .07, kk) + Math.sin(kJ * Math.PI) * .9, lerp(2.15, 2.5, kk)); frJ.scale.setScalar(lerp(.12, .33, kk)); frJ.rotation.y = kJ < 1 ? kJ * Math.PI * 2 : Math.sin(t * 1.4) * .15; animFrasco(frJ, t, { expr: 'feliz', brazosArriba: kJ >= 1 && t < tJ + 1.2, saluda: t >= tJ + 1.2 }); } animChispas(chis, tJ + .65, t, .15, MY + .7, 2.5); }
    if (st) st.set(win(t, p.stickerT ?? d * .5, (p.stickerT ?? d * .5) + .3)); if (tit) tit.style.opacity = win(t, p.tituloT ?? .05, (p.tituloT ?? .05) + .3); } };
});
SFX.espejo = (st, d, p) => { const e = []; if (p.hecho) e.push({ t: st + d * .55, tipo: 'pop' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .5), tipo: 'golpe' }); if (p.modo === 'empañado') { const tw = d * (p.escribe ?? .12), te = d * (p.finEscribe ?? .62), tO = d * (p.abre ?? .66); e.push({ t: st + tw, tipo: 'rechinido', d: te - tw }, { t: st + tO - .4, tipo: 'teclas', d: .35 }, { t: st + tO - .15, tipo: 'cinta' }, { t: st + tO + .3, tipo: 'whoosh' }, { t: st + tO + 1.0, tipo: 'pop' }); } return e; };

// ---------- LUCIÉRNAGAS (Lampyridae) ----------
// Datos: Scientific American / Britannica / Smithsonian: la luz sale de una reacción química (luciferina + oxígeno con la enzima luciferasa) en los
// últimos segmentos del abdomen; casi no produce calor ("luz fría"); cada especie tiene su propio código de destellos; la hembra responde desde el pasto;
// hembras de Photuris imitan la respuesta de otra especie y se comen al macho; las larvas también brillan; ~2.000 especies.
function texPronoto() { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f2c94c'; c.fillRect(0, 0, w, h); const r = c.createRadialGradient(128, 140, 10, 128, 140, 110); r.addColorStop(0, '#e2563a'); r.addColorStop(.6, '#ef8a5a'); r.addColorStop(1, 'rgba(242,201,76,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1412'; c.beginPath(); c.ellipse(128, 150, 26, 44, 0, 0, 7); c.fill(); }); }
export function luciernaga(o = {}) { const g = new THREE.Group(); const u = g.userData; const neg = M.std('#1c1714', .45); const luzC = o.color || '#d8ff4a';
  const ely = new THREE.MeshPhysicalMaterial({ color: col('#2a2320'), roughness: .35, clearcoat: .7, envMap: ENV, envMapIntensity: .8 }); const borde = M.std('#e9c45a', .5);
  const pron = mesh(new THREE.SphereGeometry(.34, 24, 16), new THREE.MeshStandardMaterial({ map: texPronoto(), roughness: .45 })); pron.scale.set(1, .32, .9); pron.position.set(0, .12, .42); g.add(pron);
  const cab = mesh(new THREE.SphereGeometry(.15, 16, 12), neg, 0, .02, .66); g.add(cab); [-1, 1].forEach(s => { g.add(mesh(new THREE.SphereGeometry(.07, 12, 10), M.std('#3a3a40', .2, .4), s * .1, .04, .74));
    const pts = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(s * (.06 + i * .045), .08 + i * .05 - i * i * .004, .78 + i * .07)); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .014, 6), neg)); });
  const abd = mesh(new THREE.SphereGeometry(.26, 20, 14), neg); abd.scale.set(1, .6, 1.5); abd.position.set(0, -.02, -.22); g.add(abd);
  const linM = new THREE.MeshStandardMaterial({ color: col('#f6f2c8'), emissive: col(luzC), emissiveIntensity: 0, roughness: .4 }); const lin = mesh(new THREE.SphereGeometry(.23, 20, 14), linM); lin.scale.set(1, .62, .9); lin.position.set(0, -.04, -.55); g.add(lin);
  const gl = glow(luzC, 2.2, 0); gl.position.set(0, -.05, -.58); g.add(gl); const gl2 = glow('#ffffff', .7, 0); gl2.position.copy(gl.position); g.add(gl2);
  u.elitros = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .02, .12, .25); g.add(pv); const e = mesh(new THREE.SphereGeometry(.5, 20, 12, 0, Math.PI, 0, Math.PI), ely); e.scale.set(.32, .22, 1); e.rotation.set(0, s > 0 ? 0 : Math.PI, 0); e.position.set(s * .14, 0, -.42); pv.add(e); const b = mesh(new THREE.TorusGeometry(.5, .012, 6, 30, Math.PI), borde); b.scale.set(.32, 1, 1); b.rotation.set(Math.PI / 2, s > 0 ? 0 : Math.PI, Math.PI / 2); b.position.set(s * .14, 0, -.42); pv.add(b); return pv; });
  u.alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .08, .14, .2); g.add(pv); const a = mesh(new THREE.CircleGeometry(.5, 20), new THREE.MeshPhysicalMaterial({ color: col('#dfe8ff'), transparent: true, opacity: .28, roughness: .1, side: THREE.DoubleSide, depthWrite: false })); a.scale.set(.55, 1.2, 1); a.rotation.x = -Math.PI / 2; a.position.set(s * .32, 0, -.25); pv.add(a); pv.visible = false; return pv; });
  u.patas = []; [-1, 1].forEach(s => [.35, .2, .02].forEach((z, i) => { const p1 = new THREE.Vector3(s * .12, -.05, z), p2 = new THREE.Vector3(s * .36, -.08, z + (i - 1) * .12), p3 = new THREE.Vector3(s * .46, -.26, z + (i - 1) * .2); g.add(barraEntre(p1, p2, .022, neg)); g.add(barraEntre(p2, p3, .018, neg)); }));
  u.lin = lin; u.luz = (k) => { linM.emissiveIntensity = 2.6 * k; gl.material.opacity = .95 * k; gl2.material.opacity = .9 * k; gl.scale.setScalar(1.6 + 1.6 * k); };
  u.vuela = (t, k = 1) => { u.alas.forEach((a, i) => { a.visible = k > 0; a.rotation.z = (i ? -1 : 1) * (.3 + Math.sin(t * 60) * .6) * k; }); u.elitros.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * .6 * k; e.rotation.x = -.25 * k; }); };
  u.luz(0); return g; }
// patrón de destellos: código (lista de [inicio, duración] dentro de un ciclo)
const destello = (t, ciclo, cod, fase = 0) => { const x = ((t + fase) % ciclo + ciclo) % ciclo; let k = 0; cod.forEach(([a, d]) => { if (x >= a && x < a + d) k = Math.max(k, Math.sin(Math.PI * (x - a) / d)); }); return k; };
function pastoNoche(g, n = 260, R = 4.2) { const geo = new THREE.ConeGeometry(.03, 1, 4); geo.translate(0, .5, 0); const im = new THREE.InstancedMesh(geo, M.std('#1f3d24', .8), n); const d = new THREE.Object3D(); let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, rr_ = Math.sqrt(r()) * R; d.position.set(Math.cos(a) * rr_, 0, Math.sin(a) * rr_ * .7); d.scale.set(1, .3 + r() * .55, 1); d.rotation.set((r() - .5) * .4, 0, (r() - .5) * .4); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } g.add(im);
  const suelo = mesh(new THREE.CircleGeometry(R + .3, 40), M.std('#16241a', .9)); suelo.rotation.x = -Math.PI / 2; suelo.scale.y = .75; g.add(suelo); return im; }
// pradera de noche con muchas luciérnagas que titilan (cada una con su ritmo)
export function luciernagas(p = {}) { const w = new THREE.Group(); const base = new THREE.Group(); base.position.y = -1.4; w.add(base); pastoNoche(base);
  [[-2.8, -1.6, 1.3], [2.6, -1.4, 1.0], [-1.2, -2.6, .9]].forEach(([x, z, s]) => { for (let k = 0; k < 4; k++) base.add(mesh(new THREE.SphereGeometry(.55 * s, 12, 10), M.std('#173322', .9), x + Math.sin(k * 2) * .4 * s, .45 * s + (k % 2) * .3 * s, z + Math.cos(k * 2) * .3 * s)); });
  const bichos = []; const n = p.n || 44; for (let i = 0; i < n; i++) { const cerca = i < 6; let o; if (cerca) { o = luciernaga({}); o.scale.setScalar(.42); } else { o = new THREE.Group(); const gl = glow('#d8ff4a', 1.5, 0); o.add(gl); const gl2 = glow('#ffffff', .25, 0); o.add(gl2); o.userData.luz = k => { gl.material.opacity = .95 * k; gl2.material.opacity = .9 * k; }; o.userData.vuela = () => {}; }
    base.add(o); bichos.push({ o, i, cx: Math.sin(i * 2.1) * 3.2, cy: .6 + (i * .37 % 1) * 2.8, cz: Math.cos(i * 1.3) * 2.2, f: .25 + (i % 5) * .08, ciclo: 1.6 + (i % 4) * .5, fase: i * .37 }); }
  w.userData.tick = t => bichos.forEach(b => { const a = t * b.f + b.i; b.o.position.set(b.cx + Math.sin(a) * .7, b.cy + Math.sin(a * 1.7) * .25, b.cz + Math.cos(a * .8) * .5); b.o.rotation.y = a + Math.PI / 2; b.o.userData.luz(destello(t, b.ciclo, [[0, .45]], b.fase)); b.o.userData.vuela(t + b.i, 1); });
  return w; }
// una luciérnaga grande flotando (vuela y brilla), para quiz, sello, versus y persona
export function luciernagaSola(p = {}) { const w = new THREE.Group(); const l = luciernaga({}); w.add(l); l.scale.setScalar(p.escalaLuci || 1); l.position.y = (p.alzar || 0); l.rotation.y = p.ladeo ?? .9;
  w.userData.tick = t => { l.position.y = (p.alzar || 0) + Math.sin(t * 2.1) * .1; l.rotation.z = Math.sin(t * 1.3) * .08; l.userData.vuela(t, 1); l.userData.luz(p.fija ? 1 : .55 + .45 * Math.pow(Math.abs(Math.sin(t * 1.6)), 3)); }; return w; }
// close-up de la reacción: moléculas de oxígeno (O₂) que entran al abdomen, luciferina (amarilla) y cada encuentro hace brillar más la luz
export function luciernagaLuz(p = {}) { const w = new THREE.Group(); const l = luciernaga({}); l.rotation.y = Math.PI / 2 + .35; l.scale.setScalar(1.6); w.add(l); const L = new THREE.Vector3();
  const mol = []; for (let i = 0; i < 12; i++) { const m = new THREE.Group(); const ox = i % 2 === 0; if (ox) { m.add(mesh(new THREE.SphereGeometry(.09, 12, 10), M.std('#ff5a5a', .4), -.07, 0, 0)); m.add(mesh(new THREE.SphereGeometry(.09, 12, 10), M.std('#ff5a5a', .4), .07, 0, 0)); } else { m.add(mesh(new THREE.SphereGeometry(.11, 12, 10), M.std('#ffe14a', .3, 0, '#ffe14a'))); } w.add(m); mol.push({ m, i, a: i / 12 * Math.PI * 2 }); }
  w.userData.tick = t => { l.userData.vuela(t, .4); l.userData.luz(.25); l.userData.lin.getWorldPosition(L); w.worldToLocal(L);
    let br = 0; mol.forEach(o => { const ph = ((t * .45 + o.i / 12) % 1); const r = 1.6 * (1 - ph); o.m.position.set(L.x + Math.cos(o.a + t * .6) * r, L.y + Math.sin(o.a * 2 + t) * r * .5, L.z + Math.sin(o.a + t * .6) * r * .6); o.m.scale.setScalar(ph > .9 ? (1 - ph) * 10 : 1); o.m.rotation.set(t, t * 1.3, 0); if (ph > .88) br = Math.max(br, (ph - .88) / .12); });
    l.userData.luz(clamp(.35 + .65 * br + .15 * Math.sin(t * 5))); }; return w; }
// código de destellos: el macho vuela dibujando su destello (estela en J) y la hembra le responde desde el pasto con su propio destello
export function luciernagaCodigo(p = {}) { const w = new THREE.Group(); const base = new THREE.Group(); base.position.y = -1.3; w.add(base); pastoNoche(base, 160, 2.8);
  const m = luciernaga({}); m.scale.setScalar(.5); base.add(m); const f = luciernaga({}); f.scale.setScalar(.45); f.position.set(.9, .55, .6); f.rotation.y = -2.2; base.add(f); const tallo = mesh(new THREE.ConeGeometry(.04, .55, 4), M.std('#2b5a33', .8), .9, .27, .6); base.add(tallo);
  const estela = []; for (let i = 0; i < 26; i++) { const s = glow('#d8ff4a', .45, 0); base.add(s); estela.push(s); } const C = 3.0; const cod = [[0, .55]];
  const pos = (t) => { const x = ((t % C) / C); return new THREE.Vector3(-1.5 + x * 2.6, 2.0 - Math.pow(Math.max(0, x - .1), 2) * 1.2 + Math.sin(t * 1.8) * .1, -.2); };
  w.userData.tick = t => { const P = pos(t); m.position.copy(P); m.rotation.y = Math.PI / 2; m.rotation.z = -.15; m.userData.vuela(t, 1); const km = destello(t, C, cod, -.2); m.userData.luz(km);
    estela.forEach((s, i) => { const tt = t - i * .03; const k = destello(tt, C, cod, -.2); s.position.copy(pos(tt)); s.position.y += (i * .03) * -.4 * k; s.material.opacity = .55 * k * (1 - i / estela.length); });
    const kf = destello(t, C, [[1.1, .4]], -.2); f.userData.luz(kf); f.userData.vuela(t, 0); }; return w; }
// la trampa: una hembra grande (Photuris) copia la respuesta de otra especie; el macho baja… y ella se lo lleva (su luz se apaga)
export function luciernagaTrampa(p = {}) { const w = new THREE.Group(); const base = new THREE.Group(); base.position.y = -1.3; w.add(base); pastoNoche(base, 160, 2.8);
  const m = luciernaga({}); m.scale.setScalar(.42); base.add(m); const h = luciernaga({ color: '#ffe14a' }); h.scale.setScalar(.62); h.position.set(.7, .4, .5); h.rotation.y = -2.0; base.add(h); const ojo = glow('#ff3b3b', 1.4, 0); ojo.position.set(.7, .8, .6); base.add(ojo);
  const tA = p.ataca ?? 2.4; w.userData.tick = t => { const k = eout(win(t, 0, tA)); const P = new THREE.Vector3(lerp(-2.2, .25, k), lerp(2.0, .7, k) + Math.sin(t * 2.5) * .12 * (1 - k), lerp(-.3, .45, k)); m.position.copy(P); m.rotation.y = Math.PI / 2 - .3; m.userData.vuela(t, 1 - win(t, tA - .3, tA));
    const kc = win(t, tA, tA + .25); if (kc > 0) { h.position.x = lerp(.7, .38, Math.sin(kc * Math.PI)); m.scale.setScalar(.42 * (1 - eout(win(t, tA + .15, tA + .5)))); }
    m.userData.luz(t < tA ? destello(t, 1.2, [[0, .4]]) : 0); h.userData.luz(t < tA ? destello(t, 1.2, [[.55, .3]]) : .25); ojo.material.opacity = .8 * Math.sin(Math.PI * win(t, tA - .05, tA + .6)); }; return w; }
// bombillo viejo (incandescente) caliente: filamento al rojo + ondas de calor que suben
export function bombillo(p = {}) { const w = new THREE.Group(); const pts = []; for (let i = 0; i <= 30; i++) { const k = i / 30; const a = k * Math.PI * .85; pts.push(new THREE.Vector2(Math.max(.001, Math.sin(a) * .62 * (k < .7 ? 1 : 1 - (k - .7) * 1.6)), -Math.cos(a) * .62 + (k > .7 ? (k - .7) * .6 : 0))); }
  const vid = mesh(new THREE.LatheGeometry(pts, 36), new THREE.MeshPhysicalMaterial({ color: col('#fff3d6'), transparent: true, opacity: .35, roughness: .05, clearcoat: 1, envMap: ENV, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide, emissive: col('#ffb347'), emissiveIntensity: .35 })); vid.rotation.x = Math.PI; vid.position.y = .25; w.add(vid);
  const ros = mesh(new THREE.CylinderGeometry(.27, .24, .45, 24), M.std('#c9c9cf', .25, 1), 0, -.42, 0); w.add(ros); for (let i = 0; i < 4; i++) w.add(mesh(new THREE.TorusGeometry(.265, .02, 6, 24), M.std('#b0b0b8', .25, 1), 0, -.28 - i * .09, 0)); w.children.slice(-4).forEach(c => c.rotation.x = Math.PI / 2);
  const fil = []; for (let i = 0; i <= 20; i++) fil.push(new THREE.Vector3(-.18 + i * .018, .3 + Math.sin(i * 1.6) * .05, 0)); w.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fil), 40, .012, 6), M.neon('#ffd27a'))); const gf = glow('#ffb347', 2.4, .8); gf.position.y = .3; w.add(gf);
  const ondas = []; for (let i = 0; i < 4; i++) { const c = []; for (let j = 0; j <= 16; j++) c.push(new THREE.Vector3(Math.sin(j * .9) * .12, j * .06, 0)); const o = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 30, .018, 6), new THREE.MeshBasicMaterial({ color: col('#ff6a3d'), transparent: true, opacity: .0, depthWrite: false })); o.position.x = -.3 + i * .2; w.add(o); ondas.push(o); }
  w.userData.tick = t => { ondas.forEach((o, i) => { const ph = (t * .5 + i / 4) % 1; o.position.y = .9 + ph * 1.1; o.material.opacity = .8 * Math.sin(ph * Math.PI); }); gf.material.opacity = .75 + .1 * Math.sin(t * 9); }; return w; }
Object.assign(OBJETOS, { luciernagas: p => luciernagas(p), luciernagaSola: p => luciernagaSola(p), luciernagaLuz: p => luciernagaLuz(p), luciernagaCodigo: p => luciernagaCodigo(p), luciernagaTrampa: p => luciernagaTrampa(p), bombillo: p => bombillo(p) });
const _sfxLuci = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; return ['luciernagas', 'luciernagaCodigo', 'luciernagaTrampa'].includes(o) ? [{ t: st + .05, tipo: 'grillos', d: d - .1 }] : []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxLuci(st, d, p)]; });
Object.assign(API, { aplicarPersona, banoGRWM, marcoEspejo, vahoCanvas, dibujaVaho, texAzulejo, luciernaga, luciernagas, luciernagaSola, luciernagaLuz, luciernagaCodigo, luciernagaTrampa, bombillo, destello, pastoNoche }); // (2026-12-07)

// ======================= 2026-12-07: ESTILO EDITORIAL "REVISTA CIENTÍFICA" (anuncios para pauta) =======================
// Basado en la referencia que mandó Juan David (anuncios hechos con código, estilo revista): fondo de papel claro con nubes,
// UNA palabra gigante en serif azul por escena con frases cortas en cursiva arriba/abajo, ilustraciones recortadas con borde
// blanco (aquí: objetos 3D con contorno blanco "inverted hull" + medallón con anillo punteado), etiquetas tipo píldora con línea,
// contadores, medidor circular, etiqueta de ingredientes con resaltador y FOTOS REALES del frasco (estudio/fotos/*.png) como recorte.
// Se activa con "estilo":"editorial" en el guion (subtítulos serif en cursiva abajo, sin viñeta oscura).
export const FONDOS_ED = { papel: ['#f5f8fc', '#e3ecf7'], crema: ['#fcf7ee', '#efe3cf'], rosa: ['#fcf3f5', '#f0dde5'], menta: ['#f2f9f5', '#d9eee3'], lila: ['#f6f3fc', '#e5ddf4'], cielo: ['#eef5fd', '#cbe0f4'], arena: ['#fbf8f1', '#ece3d0'] };
function texPapel(f = 'papel') { const [c1, c2] = FONDOS_ED[f] || FONDOS_ED.papel; return canvasTex(540, 960, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(.55, c1); gr.addColorStop(1, c2); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  let s = 21; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '90,110,150'},${.04 + r() * .06})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1); } c.strokeStyle = 'rgba(120,140,180,.05)'; for (let i = 0; i < 70; i++) { c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + 20 + r() * 40, y + (r() - .5) * 6); c.stroke(); } }); }
function texNube(seed = 1) { return canvasTex(512, 256, (c, w, h) => { let s = seed * 97 + 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; const bolas = []; for (let i = 0; i < 9; i++) bolas.push([90 + i * 40 + r() * 20, 150 - Math.sin(i / 8 * Math.PI) * 60 - r() * 20, 50 + Math.sin(i / 8 * Math.PI) * 40 + r() * 20]);
  bolas.forEach(([x, y, rr_]) => { const g = c.createRadialGradient(x, y + rr_ * .35, rr_ * .2, x, y, rr_); g.addColorStop(0, 'rgba(214,228,248,1)'); g.addColorStop(.6, 'rgba(246,249,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rr_, 0, 7); c.fill(); });
  bolas.forEach(([x, y, rr_]) => { const g = c.createRadialGradient(x - rr_ * .3, y - rr_ * .35, 0, x, y, rr_ * .9); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.7, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rr_ * .9, 0, 7); c.fill(); }); }); }
// contorno blanco de "recorte" (inverted hull): cada malla recibe una copia empujada por la normal, del lado de atrás
export function contorno(obj, grosor = .035, color = '#ffffff') { const mat = new THREE.MeshBasicMaterial({ color: col(color), side: THREE.BackSide }); mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${grosor.toFixed(4)};`); };
  const lista = []; obj.traverse(m => { if (!m.isMesh || m.isInstancedMesh || m.userData.sinContorno) return; const mm = Array.isArray(m.material) ? m.material[0] : m.material; if (!mm || (mm.transparent && mm.opacity < .5) || mm.blending === THREE.AdditiveBlending || !m.geometry.attributes.normal) return; lista.push(m); });
  lista.forEach(m => { const h = new THREE.Mesh(m.geometry, mat); h.userData.sinContorno = true; h.castShadow = false; h.receiveShadow = false; h.raycast = () => {}; m.add(h); }); return obj; }
function medallon(color = '#cfe0f5', anillo = '#7f9bd0') { const tx = canvasTex(512, 512, (c, w, h) => { c.fillStyle = color; c.beginPath(); c.arc(256, 256, 200, 0, 7); c.fill(); const g = c.createRadialGradient(220, 200, 20, 256, 256, 200); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(256, 256, 200, 0, 7); c.fill();
  c.setLineDash([10, 12]); c.strokeStyle = anillo; c.lineWidth = 4; c.beginPath(); c.arc(256, 256, 238, 0, 7); c.stroke(); }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = -1; return m; }
// piel en corte (como el "folículo" de la referencia): epidermis, dermis, grasa; glándula sudorípara enrollada con su conducto al poro,
// pelo con folículo, gotitas de sudor que salen y (opcional) bacterias en la superficie y vapor de olor
export function pielCorte(p = {}) { const g = new THREE.Group(); const W_ = 3.2, D = 2.2;
  const capa_ = (h, y, c, rough = .6) => { const m = mesh(new THREE.BoxGeometry(W_, h, D), M.std(c, rough)); m.position.y = y; g.add(m); return m; };
  capa_(.9, -.75, '#f2d27c', .7); capa_(1.1, .25, '#f4bfae', .65); const epi = capa_(.22, .91, '#e9a08c', .5); const sup = mesh(new THREE.BoxGeometry(W_ + .02, .04, D + .02), M.std('#f1b19b', .45), 0, 1.03, 0); g.add(sup);
  const grasa = new THREE.InstancedMesh(new THREE.SphereGeometry(.17, 12, 10), M.std('#f7dc8a', .5), 60); const d = new THREE.Object3D(); for (let i = 0; i < 60; i++) { d.position.set(-1.5 + (i % 12) * .27, -.45 - Math.floor(i / 12) * .15 - (i % 2) * .05, D / 2 + .02 - (Math.floor(i / 12) % 2) * .06); d.scale.set(1, .8, .35); d.updateMatrix(); grasa.setMatrixAt(i, d.matrix); } g.add(grasa);
  for (let i = 0; i < 14; i++) { const pts = []; for (let j = 0; j <= 10; j++) pts.push(new THREE.Vector3(-1.55 + j * .31, .1 + Math.sin(j * 1.3 + i) * .08 + (i % 5) * .14 - .2, D / 2 + .012)); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .01, 4), M.std('#e8a596', .6))); }
  // glándula sudorípara: ovillo + conducto que sube en espiral hasta el poro
  const gl = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 8; gl.push(new THREE.Vector3(.55 + Math.cos(a) * .2, -.1 + Math.sin(a * .5) * .1, D / 2 + .03 + Math.sin(a) * .04)); } for (let i = 1; i <= 20; i++) gl.push(new THREE.Vector3(.55 + Math.sin(i * .9) * .05, -.1 + i / 20 * 1.12, D / 2 + .03));
  const glM = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gl), 260, .045, 8), M.std('#d9708a', .4)); g.add(glM);
  // pelo y folículo
  const fol = mesh(new THREE.CylinderGeometry(.09, .13, 1.2, 14), M.std('#e7a18e', .5), -.7, .35, D / 2 + .02); g.add(fol); const bulbo = mesh(new THREE.SphereGeometry(.16, 16, 12), M.std('#c9695a', .5), -.7, -.25, D / 2 + .02); g.add(bulbo);
  const pelo = mesh(new THREE.CylinderGeometry(.035, .045, 2.0, 8), M.std('#3a2a22', .45), -.7, 1.0, D / 2 + .02); pelo.rotation.z = -.25; g.add(pelo);
  // gotas de sudor que salen del poro
  const gotas = []; for (let i = 0; i < 4; i++) { const go = gota('#7fc8ff', .09); go.position.set(.55, 1.05, D / 2 + .03); g.add(go); gotas.push(go); }
  let bact = null; if (p.bacterias) { bact = []; for (let i = 0; i < 6; i++) { const b = mesh(new THREE.CapsuleGeometry(.07, .18, 6, 10), M.std(i % 2 ? '#7bc96f' : '#a88be0', .45), -1.2 + i * .45, 1.12, D / 2 - .3 - (i % 3) * .35); b.rotation.z = Math.PI / 2; g.add(b); bact.push(b); } }
  let olor = null; if (p.olor) { olor = nubeOlor({ color: '#9fbf6a' }); olor.scale.setScalar(.45); olor.position.set(.3, 2.1, 0); g.add(olor); }
  g.rotation.x = .28; g.rotation.y = -.45;
  g.userData.tick = t => { gotas.forEach((go, i) => { const ph = (t * .5 + i / 4) % 1; go.position.y = 1.08 + ph * .9; go.position.x = .55 + Math.sin(i * 2) * ph * .25; go.scale.setScalar(Math.sin(ph * Math.PI) * 1.2); });
    if (bact) bact.forEach((b, i) => { b.position.x = -1.2 + i * .45 + Math.sin(t * 2 + i) * .06; b.rotation.y = t * 1.5 + i; }); if (olor) { olor.position.y = 2.0 + Math.sin(t * 1.5) * .12; olor.rotation.z = Math.sin(t) * .1; } };
  return g; }
Object.assign(OBJETOS, { pielCorte: p => pielCorte(p), pielBacterias: p => pielCorte({ ...p, bacterias: true }), pielOlor: p => pielCorte({ ...p, bacterias: true, olor: true }) });

// REVISTA — p = {palabra, arriba, abajo, palabraY (px, 250), tam (px, 220), fondo (papel|crema|rosa|menta|lila|cielo|arena), nubes (true),
//   heroe (OBJETOS / frasco / aerosol / nube / gota…), heroeY, escala, giro, medallon (true), colorMedallon, contornoGrosor,
//   foto ('lavanda'|'citronela'|'ambos'), fotoY (px centro), fotoW (px), fotoT (s), fotoX,
//   pills:[{t, x, y, a:[x,y] (punta de la línea), at (s), cls:'clara'|'acento'}], num:{pre, desde, hasta, suf, x, y},
//   medidor:{valor, x, y, r, txt}, etiqueta:{titulo, lineas:[…], clave, x, y}, cita (html grande), citaY, sello (texto sticker), selloY}
const FOTO_SRC = { lavanda: 'fotos/lavanda.png', citronela: 'fotos/citronela.png' };
def('revista', (p) => {
  const E = estudio({ bg: (FONDOS_ED[p.fondo || 'papel'] || FONDOS_ED.papel)[0], fogNear: 30, fogFar: 60 }); const sc = E.sc, cam = E.cam; const cp = capa(); E.piso.visible = false; E.motas.visible = false; E.halo.visible = false; cam.userData.off = 0;
  sc.background = texPapel(p.fondo || 'papel'); sc.children.filter(c => c.isHemisphereLight).forEach(h => { h.intensity = 1.1; h.groundColor = col('#c9d6ea'); }); E.key.intensity = 2.0; E.rim.color = col('#ffffff'); E.rim.intensity = 12;
  const nubes = []; if (p.nubes !== false) for (let i = 0; i < (p.nNubes ?? 4); i++) { const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: texNube(i + 1), transparent: true, depthWrite: false, fog: false, toneMapped: false })); const s_ = 3.4 + (i % 2) * 1.6; n.scale.set(s_, s_ / 2, 1); n.position.set([-3.2, 3.4, -2.6, 3.0][i % 4], [4.6, 3.6, -.6, -1.4][i % 4], -5 - i * .3); sc.add(n); nubes.push(n); }
  let H = null, med = null; if (p.heroe) { H = crearHeroe(p.heroe, p); sc.add(H.obj); H.obj.position.set(p.heroeX || 0, p.heroeY ?? 1.2, 0); const es = p.escala || 1; H.obj.scale.setScalar(es); contorno(H.obj, p.contornoGrosor ?? .04); H.es = es;
    if (p.medallon !== false) { med = medallon(p.colorMedallon || '#d3e2f6'); med.scale.setScalar(p.tamMedallon || 5.4); med.position.set(p.heroeX || 0, (p.heroeY ?? 1.2) + (p.medY ?? .3), -2.4); sc.add(med); } }
  const pal = p.palabra ? el('div', 'edPal', cp, p.palabra) : null; const Y = p.palabraY ?? 250, T = p.tam || 220; if (pal) { pal.style.top = Y + 'px'; pal.style.fontSize = T + 'px'; }
  const arr = p.arriba ? el('div', 'edArr', cp, p.arriba) : null; if (arr) { arr.style.right = (p.arrX ?? 90) + 'px'; arr.style.top = (Y - 52) + 'px'; }
  const aba = p.abajo ? el('div', 'edArr', cp, p.abajo) : null; if (aba) { aba.style.right = (p.abaX ?? 110) + 'px'; aba.style.top = (Y + T * .9 + 2) + 'px'; }
  const fotos = []; const fl = p.foto === 'ambos' ? ['lavanda', 'citronela'] : p.foto ? [p.foto] : []; fl.forEach((f, i) => { const im = el('img', 'edFoto', cp); im.src = FOTO_SRC[f]; const w = p.fotoW || (fl.length > 1 ? 470 : 640); im.style.width = w + 'px'; const cx = (p.fotoX ?? 540) + (fl.length > 1 ? (i ? 225 : -225) : 0); im.style.left = (cx - w / 2) + 'px'; im.style.top = ((p.fotoY ?? 1050) - w * .55) + 'px'; fotos.push({ im, i }); });
  const pills = (p.pills || []).map((q, i) => { const e = el('div', 'edPill ' + (q.cls || ''), cp, q.t); e.style.left = q.x + 'px'; e.style.top = q.y + 'px'; const ln = q.a ? el('div', 'edLn', cp) : null; return { e, ln, q, i }; });
  const num = p.num ? el('div', 'edNum', cp, '') : null; if (num) { num.style.left = (p.num.x ?? 540) + 'px'; num.style.top = (p.num.y ?? 1480) + 'px'; num.style.transform = 'translate(-50%,0)'; }
  let medi = null; if (p.medidor) { const m = p.medidor, r = m.r || 110; medi = el('div', '', cp, `<svg width="${r * 2 + 30}" height="${r * 2 + 30}" viewBox="0 0 ${r * 2 + 30} ${r * 2 + 30}"><circle cx="${r + 15}" cy="${r + 15}" r="${r}" fill="rgba(255,255,255,.85)" stroke="rgba(22,52,142,.15)" stroke-width="18"/><circle class="arc" cx="${r + 15}" cy="${r + 15}" r="${r}" fill="none" stroke="var(--tinta,#16348e)" stroke-width="18" stroke-linecap="round" transform="rotate(-90 ${r + 15} ${r + 15})" stroke-dasharray="${2 * Math.PI * r}" stroke-dashoffset="${2 * Math.PI * r}"/><text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" font-family="PF,serif" font-weight="900" font-size="${r * .62}" fill="var(--tinta,#16348e)">0%</text></svg>${m.txt ? `<div style="text-align:center;font-family:CG,serif;font-style:italic;font-weight:700;font-size:42px;color:#2b3f6e;margin-top:6px">${m.txt}</div>` : ''}`); medi.style.cssText = `position:absolute;left:${(m.x ?? 540) - r - 15}px;top:${m.y ?? 1200}px`; medi.C = 2 * Math.PI * r; }
  let eti = null; if (p.etiqueta) { const q = p.etiqueta; eti = el('div', '', cp, `<div style="font-family:P,sans-serif;font-weight:800;font-size:30px;letter-spacing:3px;color:#c0392b;margin-bottom:12px">${q.titulo || 'INGREDIENTES'}</div>` + q.lineas.map((l, i) => `<div class="li" style="position:relative;font-family:P,sans-serif;font-weight:500;font-size:34px;color:#333;margin:6px 0;padding:2px 8px;white-space:nowrap">${i === q.clave ? '<span class="mk" style="position:absolute;left:0;top:4px;height:42px;width:0;background:rgba(255,214,64,.75);border-radius:6px;z-index:-1"></span>' : ''}${l}</div>`).join(''));
    eti.style.cssText = `position:absolute;left:${q.x ?? 150}px;top:${q.y ?? 760}px;width:${q.w ?? 780}px;padding:28px 34px;background:#fffdf7;border-radius:10px;box-shadow:0 18px 40px rgba(22,52,142,.18);transform:rotate(-2deg);isolation:isolate;border:6px solid #fff`; }
  const cita = p.cita ? el('div', 'edCita', cp, p.cita) : null; if (cita) cita.style.top = (p.citaY ?? 1330) + 'px';
  const st = p.sello ? sticker(cp, p.sello, { y: p.selloY || 1480, cls: 'grande', rot: -5 }) : null; if (st) { st.e.style.background = 'var(--tinta,#16348e)'; st.e.style.color = '#fff'; }
  // (2026-12-07) BUSCADOR: barra de búsqueda genérica que escribe la pregunta y despliega sugerencias (una se resalta)
  let bus = null; if (p.buscador) { const q = p.buscador; bus = el('div', '', cp, `<div class="bb" style="display:flex;align-items:center;gap:22px;background:#fff;border-radius:60px;padding:24px 34px;box-shadow:0 16px 40px rgba(22,52,142,.18);border:3px solid rgba(22,52,142,.12)"><svg width="46" height="46" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7" stroke="#16348e" stroke-width="2.6" fill="none"/><path d="M15.5 15.5 L21 21" stroke="#16348e" stroke-width="2.6" stroke-linecap="round"/></svg><span class="tx" style="font-family:P,sans-serif;font-weight:500;font-size:42px;color:#1c2540;white-space:nowrap"></span><span class="cu" style="width:3px;height:46px;background:#16348e"></span></div><div class="sug" style="margin-top:10px;background:#fff;border-radius:30px;box-shadow:0 16px 40px rgba(22,52,142,.15);overflow:hidden">${(q.sugerencias || []).map(x => `<div class="sg" style="display:flex;align-items:center;gap:20px;padding:18px 34px;font-family:P,sans-serif;font-size:36px;color:#3a4566;border-top:1px solid rgba(22,52,142,.08)"><span style="opacity:.5">🔍</span><span>${x}</span></div>`).join('')}</div>`); bus.style.cssText = `position:absolute;left:70px;top:${q.y ?? 660}px;width:940px`; }
  // (2026-12-07) TIER LIST: tablero S/A/B/C con fichas que vuelan a su fila
  let tier = null, fichas = []; if (p.tier) { const q = p.tier; const filas = q.filas || [['S', '#ff8a8a'], ['A', '#ffc27a'], ['B', '#ffe48a'], ['C', '#a8e6a1']]; tier = el('div', '', cp, filas.map(([l, c]) => `<div style="display:flex;height:${q.alto || 175}px;margin-bottom:10px;border-radius:14px;overflow:hidden;box-shadow:0 8px 20px rgba(22,52,142,.12)"><div style="width:140px;background:${c};display:flex;align-items:center;justify-content:center;font-family:PF,serif;font-weight:900;font-size:80px;color:#16348e">${l}</div><div class="fila" style="flex:1;background:rgba(255,255,255,.88);position:relative"></div></div>`).join('')); tier.style.cssText = `position:absolute;left:60px;top:${q.y ?? 640}px;width:960px`;
    const rows = tier.querySelectorAll('.fila'); const cuenta = {}; fichas = (q.items || []).map((it, i) => { const f = el('div', 'edPill ' + (it.cls || 'clara'), rows[it.fila]); const n = cuenta[it.fila] = (cuenta[it.fila] || 0) + 1; f.innerHTML = it.t; f.style.left = (30 + (n - 1) * 340) + "px"; f.style.top = "50%"; f.style.fontSize = "38px"; return { f, it, i }; }); }
  // (2026-12-07) RECETA: tarjeta de recetario con ingredientes que se marcan uno por uno (formato programa de cocina)
  let rec = null; if (p.receta) { const q = p.receta; rec = el('div', '', cp, `<div style="font-family:P,sans-serif;font-weight:800;font-size:28px;letter-spacing:4px;color:#c0392b">${q.titulo || 'RECETA'}</div><div style="font-family:PF,serif;font-weight:800;font-size:54px;color:#16348e;margin:6px 0 14px">${q.nombre || ''}</div>` + (q.items || []).map(x => `<div class="ri" style="display:flex;align-items:center;gap:18px;font-family:CG,serif;font-weight:700;font-style:italic;font-size:44px;color:#2b3f6e;margin:6px 0"><span class="ck" style="display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border:3px solid #16348e;border-radius:10px;font-family:P,sans-serif;font-style:normal;font-size:30px;color:#fff"></span>${x}</div>`).join(''));
    rec.style.cssText = `position:absolute;left:${q.x ?? 110}px;top:${q.y ?? 640}px;width:${q.w ?? 860}px;padding:34px 40px;background:#fffdf7 repeating-linear-gradient(0deg,transparent 0 63px,rgba(22,52,142,.07) 63px 65px);border-radius:12px;box-shadow:0 18px 40px rgba(22,52,142,.18);border:6px solid #fff;transform:rotate(-1.5deg)`; }
  // (2026-12-07) ENCUENTRA EL FRASCO: objetos 3D regados + el frasco escondido; a la hora `revela` sale un círculo con ¡AQUÍ!
  const regados = []; let escondido = null, aro = null; if (p.escena) { p.escena.forEach(o => { const ob = o.o === 'frasco' ? frasco({ aroma: o.aroma }) : (OBJETOS[o.o] ? OBJETOS[o.o]({}) : null); if (!ob) return; ob.position.set(o.x, o.y, o.z || 0); ob.scale.setScalar(o.s || .5); ob.rotation.y = o.ry || 0; contorno(ob, .03); sc.add(ob); regados.push(ob); if (o.o === 'frasco') escondido = ob; });
    aro = el('div', '', cp, '<div style="width:100%;height:100%;border-radius:50%;border:10px solid #e63946;box-shadow:0 0 0 6px #fff,0 10px 30px rgba(0,0,0,.25)"></div><div style="position:absolute;left:50%;top:-74px;transform:translateX(-50%);background:#e63946;color:#fff;font-family:P,sans-serif;font-weight:900;font-size:40px;padding:6px 24px;border-radius:30px;white-space:nowrap">' + (p.aroLabel || '¡AQUÍ!') + '</div>'); aro.style.cssText = 'position:absolute;width:240px;height:240px;opacity:0'; }
  return { sc, cam, cp, upd(t, d) { E.tick(t); const kc = ease(win(t, 0, d)); cam.position.set(Math.sin(t * .4) * .15, 1.9, lerp(10.8, 9.7, kc)); cam.lookAt(0, 1.75, 0);
    if (bus) { const q = p.buscador, tx = q.texto || ''; const n = Math.floor(clamp((t - .2) / (d * .38)) * tx.length); bus.querySelector('.tx').textContent = tx.slice(0, n); bus.querySelector('.cu').style.opacity = (t % .8) < .45 ? 1 : 0; const kb = eout(win(t, 0, .3)); bus.style.opacity = kb; bus.style.transform = `translateY(${(1 - kb) * 40}px)`;
      const sg = bus.querySelectorAll('.sg'); const ts = .2 + d * .4; sg.forEach((e, i) => { const k = win(t, ts + i * .15, ts + i * .15 + .2); e.style.opacity = k; e.style.display = k > 0 ? 'flex' : 'none'; const on = i === q.elige && t > d * (q.eligeT ?? .66); e.style.background = on ? '#16348e' : '#fff'; e.style.color = on ? '#fff' : '#3a4566'; e.style.fontWeight = on ? 700 : 400; }); bus.querySelector('.sug').style.opacity = t > ts ? 1 : 0; }
    if (tier) { const kt = eout(win(t, 0, .35)); tier.style.opacity = kt; fichas.forEach(o => { const t0 = o.it.at ?? (.5 + o.i * (d - 1.2) / Math.max(1, fichas.length)); const k = back(win(t, t0, t0 + .4)); o.f.style.opacity = clamp(k * 2); o.f.style.transform = `translate(0,-50%) translateY(${(1 - clamp(k)) * -260}px) rotate(${(1 - clamp(k)) * -12}deg) scale(${Math.max(0, .6 + .4 * k)})`; }); }
    if (rec) { const kr = eout(win(t, 0, .4)); rec.style.opacity = kr; rec.style.transform = `rotate(-1.5deg) translateY(${(1 - kr) * 60}px)`; const ri = rec.querySelectorAll('.ri'); ri.forEach((e, i) => { const t0 = .5 + i * (d - 1.1) / ri.length; const on = t > t0; const ck = e.querySelector('.ck'); ck.textContent = on ? '✓' : ''; ck.style.background = on ? '#16348e' : 'transparent'; e.style.opacity = t > t0 - .5 ? 1 : .35; }); }
    if (regados.length) { regados.forEach((ob, i) => { ob.position.y += Math.sin(t * 1.6 + i) * .002; if (ob !== escondido) ob.rotation.y += .004; else animFrasco(ob, t, { expr: t > (p.revela ?? d * .6) ? 'feliz' : 'feliz', saluda: t > (p.revela ?? d * .6) + .3 }); });
      if (escondido && aro) { cam.updateMatrixWorld(); const [x, y] = proyectar(escondido, cam, [0, .35, 0]); const k = back(win(t, p.revela ?? d * .6, (p.revela ?? d * .6) + .35)); aro.style.left = (x - 120) + 'px'; aro.style.top = (y - 120) + 'px'; aro.style.opacity = clamp(k * 2); aro.style.transform = `scale(${Math.max(0, k)})`; } }
    nubes.forEach((n, i) => { n.position.x += 0; n.material.opacity = win(t, 0, .4); n.position.x = [-3.2, 3.4, -2.6, 3.0][i % 4] + Math.sin(t * .25 + i) * .35 + t * .05 * (i % 2 ? -1 : 1); });
    if (H) { const k = back(win(t, .05, .5)); H.anim(t, d); H.obj.scale.setScalar(Math.max(.001, H.es * k)); H.obj.position.y = (p.heroeY ?? 1.2) + Math.sin(t * 1.6) * .06; if (p.giro != null) H.obj.rotation.y = (p.giroBase || 0) + Math.sin(t * .7) * p.giro; }
    if (med) { med.material.opacity = eout(win(t, 0, .4)); med.material.rotation = t * .1; med.scale.setScalar((p.tamMedallon || 5.4) * (.85 + .15 * eout(win(t, 0, .5)))); }
    if (pal) { const k = eout(win(t, 0, .35)); pal.style.opacity = k; pal.style.transform = `translate(-50%,${(1 - k) * 60}px) scale(${1.06 - .06 * k})`; pal.style.clipPath = `inset(0 0 ${(1 - k) * 100}% 0)`; }
    [arr, aba].forEach((e, i) => { if (!e) return; const k = back(win(t, .15 + i * .2, .45 + i * .2)); e.style.opacity = clamp(k * 2); e.style.transform = `rotate(${i ? 1.5 : -2}deg) translateX(${(1 - clamp(k)) * 40}px) scale(${.8 + .2 * k})`; });
    fotos.forEach(f => { const t0 = (p.fotoT ?? .2) + f.i * .25; const k = back(win(t, t0, t0 + .55)); f.im.style.opacity = clamp(win(t, t0, t0 + .2)); f.im.style.transform = `translateY(${(1 - clamp(k)) * 220 + Math.sin(t * 1.5 + f.i) * 8}px) rotate(${(f.i ? 4 : -4) * (1 - clamp(k)) + Math.sin(t * 1.1 + f.i) * 1.5}deg) scale(${.7 + .3 * k})`; });
    pills.forEach(o => { const t0 = o.q.at ?? (.45 + o.i * .45); const k = back(win(t, t0, t0 + .35)); o.e.style.opacity = clamp(k * 2); o.e.style.transform = `translate(-50%,-50%) scale(${Math.max(0, k)})`; if (o.ln) { const [ax, ay] = o.q.a; const dx = ax - o.q.x, dy = ay - o.q.y, L = Math.hypot(dx, dy); o.ln.style.left = o.q.x + 'px'; o.ln.style.top = o.q.y + 'px'; o.ln.style.width = L * eout(win(t, t0 + .15, t0 + .5)) + 'px'; o.ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; o.ln.style.opacity = win(t, t0 + .1, t0 + .2) * .85; } });
    if (num) { const q = p.num; const k = eout(win(t, .3, d * .7)); const v = Math.round(lerp(q.desde ?? 0, q.hasta ?? 0, k)); num.innerHTML = (q.pre || '') + v.toLocaleString('es-CO') + (q.suf || ''); const kk = back(win(t, .2, .5)); num.style.opacity = clamp(kk * 2); num.style.transform = `translate(-50%,0) scale(${Math.max(0, kk)})`; }
    if (medi) { const m = p.medidor; const k = eout(win(t, .3, d * .75)); medi.querySelector('.arc').setAttribute('stroke-dashoffset', medi.C * (1 - k * (m.valor / 100))); medi.querySelector('text').textContent = Math.round(k * m.valor) + '%'; medi.style.opacity = win(t, .1, .35); }
    if (eti) { const k = eout(win(t, .1, .5)); eti.style.opacity = k; eti.style.transform = `rotate(-2deg) translateY(${(1 - k) * 80}px)`; const mk = eti.querySelector('.mk'); if (mk) mk.style.width = (eout(win(t, d * .4, d * .4 + .5)) * 100) + '%'; }
    if (cita) { const k = eout(win(t, p.citaT ?? .3, (p.citaT ?? .3) + .4)); cita.style.opacity = k; cita.style.transform = `translate(-50%,${(1 - k) * 40}px)`; }
    if (st) st.set(win(t, p.selloT ?? d * .55, (p.selloT ?? d * .55) + .3)); } };
});
SFX.revista = (st, d, p) => { const e = [{ t: st + .02, tipo: 'papel' }]; if (p.buscador) e.push({ t: st + .2, tipo: 'teclas', d: d * .38 }, { t: st + d * (p.buscador.eligeT ?? .66), tipo: 'pop' }); if (p.tier) (p.tier.items || []).forEach((it, i, arr) => e.push({ t: st + (it.at ?? (.5 + i * (d - 1.2) / Math.max(1, arr.length))) + .3, tipo: 'golpe' })); if (p.receta) (p.receta.items || []).forEach((x, i, arr) => e.push({ t: st + .5 + i * (d - 1.1) / arr.length, tipo: 'pop' })); if (p.escena) e.push({ t: st + (p.revela ?? d * .6), tipo: 'ding' }); (p.pills || []).forEach((q, i) => e.push({ t: st + (q.at ?? (.45 + i * .45)), tipo: 'pop' })); if (p.foto) e.push({ t: st + (p.fotoT ?? .2) + .1, tipo: 'whoosh' }); if (p.sello) e.push({ t: st + (p.selloT ?? d * .55), tipo: 'golpe' }); if (p.etiqueta) e.push({ t: st + d * .4, tipo: 'rechinido', d: .45 }); if (p.num || p.medidor) e.push({ t: st + .3, tipo: 'teclas', d: Math.max(.4, d * .4) }); return e; };
Object.assign(API, { contorno, medallon, texPapel, texNube, pielCorte, FONDOS_ED }); // (2026-12-07)

// ======================= 2026-12-08: FLAMENCO 3D (séptimo animal) =======================
// Flamenco de perfil (mira hacia +x): cuerpo, alas con plumas negras, cuello en S hecho de 22 esferas que se recalculan cada cuadro
// (puede bajar la cabeza al agua boca abajo para filtrar), pico doblado (base clara + punta negra), patas largas con el TOBILLO
// (lo que parece una "rodilla al revés") y patas palmeadas; puede recoger una pata. El rosado sale de un parámetro (gris → rosado).
const _V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export function barraU(r1, r2, mat) { const m = mesh(new THREE.CylinderGeometry(r2, r1, 1, 10), mat); return m; }
export function ponBarra(m, a, b) { const v = new THREE.Vector3().subVectors(b, a); m.position.copy(a).addScaledVector(v, .5); m.scale.set(1, Math.max(.001, v.length()), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); }
const FLAM = { gris: '#c9c3bf', rosa: '#f58ea6', ala: '#ec5b80', alaGris: '#b2aaa6', pata: '#ee7d96', pataGris: '#a89e98' };
export function flamencoModel(o = {}) { const g = new THREE.Group(); const u = g.userData;
  const mC = new THREE.MeshPhysicalMaterial({ color: col(FLAM.rosa), roughness: .75, sheen: 1, sheenColor: col('#ffd6e0'), sheenRoughness: .5, envMap: ENV, envMapIntensity: .55 });
  const mA = new THREE.MeshPhysicalMaterial({ color: col(FLAM.ala), roughness: .7, sheen: 1, sheenColor: col('#ffc2d2'), envMap: ENV, envMapIntensity: .5 });
  const mP = M.std(FLAM.pata, .5); const neg = M.std('#16121a', .4);
  const cuerpo = new THREE.Group(); g.add(cuerpo); u.cuerpo = cuerpo;
  const tor = mesh(new THREE.SphereGeometry(.55, 32, 24), mC); tor.scale.set(1.38, .78, .76); cuerpo.add(tor);
  const pecho = mesh(new THREE.SphereGeometry(.42, 24, 18), mC, .42, .12, 0); pecho.scale.set(1, .9, .85); cuerpo.add(pecho);
  const cola = mesh(new THREE.SphereGeometry(.3, 18, 12), mA, -.78, .1, 0); cola.scale.set(1.3, .5, .55); cola.rotation.z = .25; cuerpo.add(cola);
  [-1, 1].forEach(s => { const a = mesh(new THREE.SphereGeometry(.5, 28, 18), mA, -.08, .1, s * .33); a.scale.set(1.25, .55, .28); a.rotation.z = .12; cuerpo.add(a);
    const pn = mesh(new THREE.SphereGeometry(.3, 18, 12), neg, -.62, .12, s * .3); pn.scale.set(1.3, .32, .3); pn.rotation.z = .2; cuerpo.add(pn); });
  // cuello: esferas sobre una curva que se recalcula
  const cuelloM = mesh(new THREE.BufferGeometry(), mC); g.add(cuelloM); u.cuelloM = cuelloM; const cB = mesh(new THREE.SphereGeometry(.17, 16, 12), mC); g.add(cB); u.cuello = [cB];
  const cab = new THREE.Group(); g.add(cab); u.cab = cab; cab.add(mesh(new THREE.SphereGeometry(.16, 22, 16), mC)); const cab2 = mesh(new THREE.SphereGeometry(.12, 16, 12), mC, .09, -.02, 0); cab.add(cab2);
  [-1, 1].forEach(s => { const oj = mesh(new THREE.SphereGeometry(.035, 12, 10), M.std('#f2d23a', .3), .06, .05, s * .13); cab.add(oj); cab.add(mesh(new THREE.SphereGeometry(.018, 8, 8), neg, .075, .055, s * .155)); });
  const pico = new THREE.Group(); pico.position.set(.17, -.02, 0); cab.add(pico); const p1 = mesh(new THREE.CylinderGeometry(.055, .085, .26, 14), M.std('#f4dede', .45), .12, 0, 0); p1.rotation.z = -Math.PI / 2; pico.add(p1);
  const codo = new THREE.Group(); codo.position.set(.25, 0, 0); codo.rotation.z = -1.0; pico.add(codo); const p2 = mesh(new THREE.CylinderGeometry(.012, .055, .3, 14), neg, .14, 0, 0); p2.rotation.z = -Math.PI / 2; codo.add(p2); u.pico = pico;
  // patas: muslo (oculto) → tobillo → pie
  u.patas = [-1, 1].map(s => { const t1 = barraU(.06, .045, mP), t2 = barraU(.045, .04, mP); g.add(t1); g.add(t2); const tob = mesh(new THREE.SphereGeometry(.07, 12, 10), mP); g.add(tob);
    const pie = new THREE.Group(); g.add(pie); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(.32, .12); sh.lineTo(.3, -.12); sh.closePath(); const pm = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: col(FLAM.pata), roughness: .5, side: THREE.DoubleSide })); pm.rotation.x = -Math.PI / 2; pie.add(pm); return { s, t1, t2, tob, pie }; });
  u.mats = { mC, mA, mP, pm: u.patas.map(p => p.pie.children[0].material) };
  u.rosa = k => { mC.color.lerpColors(col(FLAM.gris), col(FLAM.rosa), k); mA.color.lerpColors(col(FLAM.alaGris), col(FLAM.ala), k); mP.color.lerpColors(col(FLAM.pataGris), col(FLAM.pata), k); u.mats.pm.forEach(m => m.color.copy(mP.color)); };
  // pose: come (0 de pie → 1 cabeza al agua boca abajo), pata (0 dos patas → 1 una pata recogida), paso (fase de caminar)
  u.pose = (t, q = {}) => { const c = q.come || 0, pa = q.pata || 0; const bob = Math.sin(t * 1.6) * .025;
    cuerpo.position.set(0, bob - c * .12, 0); cuerpo.rotation.z = -c * .22 + Math.sin(t * 1.1) * .015;
    const A = [_V3(.55, .3), _V3(.9, .75), _V3(.62, 1.25), _V3(.78, 1.72), _V3(1.02, 1.86)], B = [_V3(.55, .25), _V3(1.05, .25), _V3(1.32, -.45), _V3(1.28, -1.25), _V3(1.2, -1.72)];
    const sw = Math.sin(t * 7) * .05 * c; const pts = A.map((a, i) => a.clone().lerp(B[i], ease(c)).add(_V3(0, bob, i > 2 ? sw * (i - 2) : 0))); const cur = new THREE.CatmullRomCurve3(pts);
    const SEG = 40, RAD = 10; const tg = new THREE.TubeGeometry(cur, SEG, 1, RAD, false); const P = tg.attributes.position; for (let i = 0; i <= SEG; i++) { const k = i / SEG; const c0 = cur.getPointAt(k); const r = lerp(.17, .085, Math.pow(k, .6)); for (let j = 0; j <= RAD; j++) { const id = i * (RAD + 1) + j; P.setXYZ(id, c0.x + (P.getX(id) - c0.x) * r, c0.y + (P.getY(id) - c0.y) * r, c0.z + (P.getZ(id) - c0.z) * r); } } tg.computeVertexNormals(); u.cuelloM.geometry.dispose(); u.cuelloM.geometry = tg; u.cuello[0].position.copy(pts[0]); cab.position.copy(pts[4]);
    cab.rotation.set(Math.sin(t * 7) * .25 * c, sw * 3, lerp(Math.sin(t * .9) * .06, Math.PI * .92, ease(c)));
    u.patas.forEach((P, i) => { const sube = i === 1 ? ease(pa) : 0; const ph = q.paso != null ? Math.sin(q.paso + i * Math.PI) : 0;
      const cad = _V3(.02 + i * .02, -.32 + bob - c * .1, P.s * .13); const tob = _V3(lerp(-.05 + ph * .12, .22, sube), lerp(-1.32, -.95, sube), P.s * .13); const pie = _V3(lerp(-.05 + ph * .3, -.42, sube), lerp(-2.32 + Math.max(0, ph) * .12, -.62, sube), P.s * .13);
      ponBarra(P.t1, cad, tob); ponBarra(P.t2, tob, pie); P.tob.position.copy(tob); P.pie.position.copy(pie); P.pie.rotation.z = sube * 1.4; }); };
  u.rosa(o.rosa ?? 1); u.pose(0, {}); return g; }
// pollito de flamenco: plumón gris, pico recto, patas cortas grises, sobre su nido de barro (un volcancito)
export function pollitoFlamenco(p = {}) { const w = new THREE.Group(); const g = new THREE.Group(); w.add(g); const gris = new THREE.MeshPhysicalMaterial({ color: col('#b9b4b0'), roughness: .95, sheen: 1, sheenColor: col('#ffffff'), envMap: ENV, envMapIntensity: .4 });
  if (p.nido !== false) { const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20; pts.push(new THREE.Vector2(lerp(1.5, .55, Math.pow(k, .8)), -1.6 + k * .75 - (k > .92 ? (k - .92) * 1.2 : 0))); } pts.push(new THREE.Vector2(.001, -.92)); const ni = mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ map: texPuntos ? texPuntos('#8a6a4a', 'rgba(60,40,25,.5)', 900, 3) : null, color: col('#8a6a4a'), roughness: .95 })); w.add(ni); g.position.y = -.85; }
  const bod = mesh(new THREE.SphereGeometry(.5, 28, 20), gris, 0, .45, 0); bod.scale.set(1.15, .9, .95); g.add(bod);
  for (let i = 0; i < 70; i++) { const a = i * 2.4, y = (i / 70) * 1.6 - .8; const r = Math.sqrt(1 - y * y * .9); const f = mesh(new THREE.SphereGeometry(.07 + (i % 3) * .02, 8, 6), gris, Math.cos(a) * r * .55, .45 + y * .42, Math.sin(a) * r * .46); g.add(f); }
  const cb = new THREE.Group(); cb.position.set(.38, 1.0, 0); g.add(cb); cb.add(mesh(new THREE.SphereGeometry(.28, 22, 16), gris)); [-1, 1].forEach(s => { cb.add(mesh(new THREE.SphereGeometry(.05, 10, 8), M.std('#1a1a1f', .25), .13, .07, s * .2)); cb.add(mesh(new THREE.SphereGeometry(.016, 6, 6), M.neon('#ffffff'), .16, .1, s * .23)); });
  const pi = mesh(new THREE.ConeGeometry(.075, .32, 12), M.std('#2a2626', .4), .4, -.02, 0); pi.rotation.z = -Math.PI / 2; cb.add(pi);
  [-1, 1].forEach(s => { const l = mesh(new THREE.CylinderGeometry(.05, .05, .45, 8), M.std('#8e8682', .6), .05, -.05, s * .2); g.add(l); });
  w.userData.tick = t => { g.rotation.z = Math.sin(t * 2.2) * .04; cb.rotation.z = Math.sin(t * 1.7) * .12; cb.rotation.y = Math.sin(t * .9) * .25; const pio = Math.abs(Math.sin(t * 5)) > .96 ? .15 : 0; pi.scale.set(1, 1, 1 + pio); bod.scale.y = .9 + Math.sin(t * 3) * .02; };
  w.position.y = p.alzar || 0; if (p.escalaPollito) g.scale.setScalar(p.escalaPollito); return w; }
// flamenco suelto (de pie; opciones: rosa 0..1, cambia: s (gris → rosado en vivo), pata/levanta: s (recoge una pata), come, camina, marcaTobillo)
export function flamencoSolo(p = {}) { const w = new THREE.Group(); const f = flamencoModel({ rosa: p.rosa ?? 1 }); f.position.y = .2 + (p.alzar || 0); f.scale.setScalar(p.escalaFlam || .72); w.add(f); const u = f.userData;
  let anillo = null; if (p.marcaTobillo) { anillo = mesh(new THREE.TorusGeometry(.16, .025, 8, 32), M.neon(PAL.acento)); f.add(anillo); var gA = glow(PAL.acento, .9, 0); f.add(gA); }
  const motas = []; if (p.cambia != null) for (let i = 0; i < 26; i++) { const s = glow(i % 2 ? '#ff7a9a' : '#ffb04a', .22, 0); f.add(s); motas.push(s); }
  w.userData.tick = t => { const pa = p.levanta != null ? win(t, p.levanta, p.levanta + .6) : (p.pata ? 1 : 0); const kr = p.cambia != null ? ease(win(t, p.cambia, p.cambia + (p.durCambio || 2.4))) : (p.rosa ?? 1); u.rosa(kr);
    u.pose(t, { pata: pa, come: p.come ? .5 + .5 * Math.sin(t * .8) : 0, paso: p.camina ? t * 4 : null }); if (p.camina) f.position.x = Math.sin(t * .5) * .2;
    if (anillo) { const P = u.patas[0].tob.position; anillo.position.copy(P); anillo.position.z += .12; const k = .5 + .5 * Math.sin(t * 6); anillo.scale.setScalar(1 + .25 * k); gA.position.copy(anillo.position); gA.material.opacity = .5 + .4 * k; }
    motas.forEach((s, i) => { const ph = ((t * .5 + i / motas.length) % 1); const on = p.cambia != null && t > p.cambia - .3 && t < p.cambia + (p.durCambio || 2.4) + .4; const a = i * 2.39; s.position.set(Math.cos(a) * (1.4 - ph * 1.2), -2.2 + ph * 2.3, Math.sin(a) * (1.0 - ph * .8)); s.material.opacity = on ? .85 * Math.sin(ph * Math.PI) : 0; }); };
  return w; }
// artemia (camaroncito de salmuera) con patitas que baten y pigmento naranja que brilla; con algas verdes flotando y otras artemias nadando
function artemiaModel(c = '#ff7a3d') { const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .3, transmission: .25, thickness: .4, clearcoat: .6, emissive: col('#ff5a1f'), emissiveIntensity: .25, envMap: ENV, envMapIntensity: .8 });
  const segs = []; for (let i = 0; i < 26; i++) { const r = i < 7 ? .17 - i * .004 : lerp(.15, .045, (i - 7) / 19); const s = mesh(new THREE.SphereGeometry(r, 16, 12), m, -i * .082, 0, 0); s.scale.set(1.5, 1, 1); g.add(s); segs.push(s); }
  [-1, 1].forEach(s => { const pt = barraU(.02, .02, m); g.add(pt); ponBarra(pt, _V3(.12, .05, s * .06), _V3(.3, .18, s * .2)); g.add(mesh(new THREE.SphereGeometry(.06, 10, 8), M.std('#141018', .2), .3, .18, s * .2)); const fo = barraU(.025, .012, m); g.add(fo); ponBarra(fo, _V3(-2.05, 0, 0), _V3(-2.35, .06, s * .14)); });
  const patas = []; for (let i = 0; i < 11; i++) [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(-.15 - i * .09, -.1, s * .1); g.add(pv); const pl = mesh(new THREE.PlaneGeometry(.05, .22), new THREE.MeshStandardMaterial({ color: col('#ffd2b8'), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }), 0, -.1, 0); pl.castShadow = false; pv.add(pl); pv.userData = { i, s }; patas.push(pv); });
  g.userData.tick = t => { patas.forEach(pv => { pv.rotation.x = pv.userData.s * (.4 + Math.sin(t * 14 - pv.userData.i * .6) * .45); }); segs.forEach((s, i) => s.position.y = Math.sin(t * 3 - i * .16) * .012 * i * .3); m.emissiveIntensity = .2 + .15 * Math.sin(t * 4); }; return g; }
export function artemias(p = {}) { const w = new THREE.Group(); const a = artemiaModel(); a.scale.setScalar(p.escalaArtemia || 1.05); a.position.x = .9; w.add(a); const gl = glow('#ff8a3d', 2.6, .35); gl.position.set(-.1, 0, 0); w.add(gl);
  const algas = []; for (let i = 0; i < 46; i++) { const s = mesh(new THREE.SphereGeometry(.04 + (i % 4) * .015, 8, 6), M.std(i % 3 ? '#4fb35a' : '#9bd25a', .5, 0, i % 3 ? '#2f7a3a' : '#7ab83a'), 0, 0, 0); w.add(s); algas.push({ s, i, x: Math.sin(i * 2.1) * 2.6, y: Math.cos(i * 1.3) * 1.6, z: Math.sin(i * .7) * 1.2 }); }
  const chicas = []; for (let i = 0; i < 5; i++) { const c = artemiaModel(i % 2 ? '#ff9a5a' : '#ff6a3a'); c.scale.setScalar(.3); w.add(c); chicas.push(c); }
  w.userData.tick = t => { a.userData.tick(t); a.position.y = Math.sin(t * 1.4) * .12; a.rotation.z = Math.sin(t * 1.1) * .08; algas.forEach(o => o.s.position.set(o.x + Math.sin(t * .4 + o.i) * .2, o.y + Math.sin(t * .6 + o.i * 1.3) * .25, o.z));
    chicas.forEach((c, i) => { c.userData.tick(t + i); const a2 = t * .35 + i * 1.25; c.position.set(Math.cos(a2) * 2.4, Math.sin(a2 * 1.3 + i) * 1.3 - .3, Math.sin(a2) * 1.2 - .6); c.rotation.y = -a2 + Math.PI; }); }; return w; }
// agua con ondas (anillos que se abren) — reutilizable
export function aguaOndas(R = 2.6, c = '#5fa8c8') { const g = new THREE.Group(); const ag = mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .08, metalness: .1, transparent: true, opacity: .82, clearcoat: 1, envMap: ENV, envMapIntensity: 1.2 })); ag.rotation.x = -Math.PI / 2; ag.castShadow = false; g.add(ag);
  const ondas = []; for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 40), new THREE.MeshBasicMaterial({ color: col('#e8f6ff'), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = .01; g.add(o); ondas.push(o); }
  g.userData.ondas = (t, x, z, vel = .6) => ondas.forEach((o, i) => { const ph = (t * vel + i / 4) % 1; o.position.x = x; o.position.z = z; o.scale.setScalar(.15 + ph * 1.1); o.material.opacity = .55 * (1 - ph); }); return g; }
// flamenco comiendo: cabeza boca abajo en el agua, mueve el pico de lado a lado y "aspira" camaroncitos (puntos naranja) y algas
export function flamencoCome(p = {}) { const w = new THREE.Group(); const base = new THREE.Group(); base.position.y = -.2; w.add(base); const f = flamencoModel({}); f.scale.setScalar(.72); f.position.set(-.5, 1.67, 0); base.add(f);
  const ag = aguaOndas(2.8); base.add(ag); const pts = []; for (let i = 0; i < 30; i++) { const s = mesh(new THREE.SphereGeometry(.035, 6, 5), M.std(i % 3 ? '#ff7a3d' : '#7bc85a', .4, 0, i % 3 ? '#ff5a1f' : '#3f8a2a')); base.add(s); pts.push({ s, i }); }
  const cabW = new THREE.Vector3(); w.userData.tick = t => { f.userData.pose(t, { come: p.levanta != null ? 1 - win(t, p.levanta, p.levanta + .8) : 1 }); f.userData.cab.getWorldPosition(cabW); base.worldToLocal(cabW);
    ag.userData.ondas(t, cabW.x, cabW.z, .8); pts.forEach(o => { const ph = (t * .45 + o.i / 30) % 1; const a = o.i * 2.4; o.s.position.set(lerp(cabW.x + Math.cos(a) * 1.6, cabW.x, ph), -.06 - (o.i % 4) * .05, lerp(cabW.z + Math.sin(a) * 1.0, cabW.z, ph)); o.s.scale.setScalar(ph > .9 ? (1 - ph) * 10 : 1); }); }; return w; }
// laguna de La Guajira al atardecer: agua, dunas, sol y una bandada (unos comen, otros en una pata, otros caminan)
export function lagunaFlamencos(p = {}) { const w = new THREE.Group(); const base = new THREE.Group(); base.position.y = -1.3; w.add(base); const ag = aguaOndas(4.2, '#7fa9c4'); base.add(ag);
  const arena = mesh(new THREE.RingGeometry(4.1, 6.5, 48), M.std('#d9b98a', .95)); arena.rotation.x = -Math.PI / 2; arena.position.y = -.01; base.add(arena);
  [[-3.6, -3.2, 1.6], [3.4, -3.6, 1.9], [0, -5.2, 2.6], [-5.4, -.8, 1.2]].forEach(([x, z, s]) => { const d = mesh(new THREE.SphereGeometry(1, 24, 12), M.std('#e3c08c', .95), x, -.2, z); d.scale.set(s * 1.6, s * .45, s * .9); base.add(d); });
  const sol = glow('#ff9a4a', 5.5, .75); sol.position.set(1.4, 2.6, -6); base.add(sol); const sol2 = glow('#ffe2a8', 1.8, .95); sol2.position.copy(sol.position); base.add(sol2);
  const bandada = []; const pos = [[-1.9, .4, 'pata'], [-.6, -1.2, 'come'], [.9, .2, 'camina'], [2.1, -1.0, 'pata'], [-2.6, -1.8, 'come'], [.2, -2.4, 'pata'], [2.8, .9, 'camina']].slice(0, p.n || 7);
  pos.forEach(([x, z, modo], i) => { const f = flamencoModel({}); f.scale.setScalar(.46); f.position.set(x, 1.07, z); f.rotation.y = (i % 2 ? -1 : 1) * (.25 + i * .07); base.add(f); bandada.push({ f, modo, i, x }); });
  w.userData.tick = t => { bandada.forEach(b => { b.f.userData.pose(t + b.i * .7, { pata: b.modo === 'pata' ? 1 : 0, come: b.modo === 'come' ? .85 + .15 * Math.sin(t + b.i) : 0, paso: b.modo === 'camina' ? t * 3.5 + b.i : null }); if (b.modo === 'camina') b.f.position.x = b.x + Math.sin(t * .4 + b.i) * .4; }); ag.userData.ondas(t, -.6, -1.2, .5); }; return w; }
Object.assign(OBJETOS, { flamenco: p => flamencoSolo(p), flamencoSolo: p => flamencoSolo(p), flamencoGris: p => flamencoSolo({ ...p, rosa: 0 }), flamencoCambia: p => flamencoSolo({ cambia: .4, ...p }), flamencoUnaPata: p => flamencoSolo({ levanta: .6, ...p }), flamencoTobillo: p => flamencoSolo({ marcaTobillo: true, ...p }),
  pollitoFlamenco: p => pollitoFlamenco(p), artemia: p => artemias(p), flamencoCome: p => flamencoCome(p), lagunaFlamencos: p => lagunaFlamencos(p) });
const _sfxFlam = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; return ['lagunaFlamencos', 'flamencoCome'].includes(o) ? [{ t: st + .05, tipo: 'olas', d: d - .1 }] : []; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'botones', 'contador'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxFlam(st, d, p)]; });
Object.assign(API, { flamencoModel, flamencoSolo, pollitoFlamenco, artemiaModel, artemias, aguaOndas, flamencoCome, lagunaFlamencos, barraU, ponBarra, FLAM }); // (2026-12-08)

// ======================= 2026-12-08: PESEBRE 3D (formato POV de temporada + cierre de promo) =======================
// Pesebre colombiano en una mesa: musgo (1.100 bolitas instanciadas), montañas de papel kraft, camino de aserrín, casita/establo
// con techo de paja y farolito, laguito de ESPEJO con patitos, ovejitas, serpentina de lucecitas que titilan y la ESTRELLA con cola
// que se enciende. Sin figuras religiosas (solo el paisaje). modo 'gancho': la cámara entra y encuentra el frasco entre los regalos
// ("¿EL ORO? 👑"); modo 'cierre': la caja de envío baja por el camino de aserrín, frena, se abre y el frasco salta y saluda.
function texKraft() { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#8a6b47'; c.fillRect(0, 0, w, h); let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 140; i++) { c.strokeStyle = i % 2 ? 'rgba(60,40,20,.35)' : 'rgba(220,190,140,.25)'; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); } }); }
function texPaja() { return canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#c99a3c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.strokeStyle = ['#e8c063', '#a77a28', '#f2d684'][i % 3]; c.lineWidth = 1.5; const x = (i * 37) % w, y = (i * 13) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y + 24); c.stroke(); } }); }
export function estrellaCometa() { const g = new THREE.Group(); const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? .2 : .5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
  const m = new THREE.MeshStandardMaterial({ color: col('#ffd75a'), emissive: col('#ffb820'), emissiveIntensity: .6, metalness: .6, roughness: .25, envMap: ENV }); const st = mesh(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), m); g.add(st);
  const gl = glow('#ffd36e', 3, .6); g.add(gl); const cola = glow('#ffe7a0', 1, .45); cola.scale.set(3.2, .5, 1); cola.position.set(1.5, .35, -.1); cola.material.rotation = .2; g.add(cola); g.userData = { m, gl, cola }; return g; }
function ovejita() { const g = new THREE.Group(); const lana = M.std('#f4f1ea', .95); for (let i = 0; i < 14; i++) { const a = i * 2.4; g.add(mesh(new THREE.SphereGeometry(.16, 10, 8), lana, Math.cos(a) * .22, .42 + Math.sin(i * 1.7) * .08, Math.sin(a) * .14)); }
  const cb = mesh(new THREE.SphereGeometry(.13, 12, 10), M.std('#2b2522', .6), .33, .5, 0); cb.scale.set(1.2, .9, .9); g.add(cb); [-1, 1].forEach(s => { g.add(mesh(new THREE.SphereGeometry(.05, 8, 6), M.std('#2b2522', .6), .3, .58, s * .12)); [-.12, .12].forEach(x => g.add(mesh(new THREE.CylinderGeometry(.03, .03, .3, 6), M.std('#2b2522', .6), x, .15, s * .08))); }); g.userData.cab = cb; return g; }
function patito() { const g = new THREE.Group(); const am = M.std('#ffd23f', .5); const b = mesh(new THREE.SphereGeometry(.12, 14, 10), am); b.scale.set(1.3, .8, 1); g.add(b); g.add(mesh(new THREE.SphereGeometry(.075, 12, 10), am, .11, .1, 0)); const pi = mesh(new THREE.ConeGeometry(.03, .08, 8), M.std('#ff8a2a', .5), .2, .09, 0); pi.rotation.z = -Math.PI / 2; g.add(pi); return g; }
export function pesebreSet(sc) { const g = new THREE.Group(); sc.add(g); const u = g.userData;
  const mesa = mesh(new THREE.BoxGeometry(13, .4, 9), M.std('#5a3a22', .7), 0, -.2, -.5); g.add(mesa);
  // musgo
  const nM = 1100; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 7, 5), new THREE.MeshStandardMaterial({ roughness: .95 }), nM); const d = new THREE.Object3D(); let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; const verdes = ['#2f5a24', '#3b6e2b', '#4f8434', '#2a4f22'];
  for (let i = 0; i < nM; i++) { const x = (r() - .5) * 11.5, z = -4.6 + r() * 8; const enCamino = Math.abs(x - (1.2 * Math.sin((z + 4.6) * .55) + (z < -1 ? (z + 1) * -.6 : 0))) < .45 && z > -3.6; const enLago = Math.hypot(x + 2.6, (z - .3) / .7) < 1.15; if (enCamino || enLago) { d.scale.setScalar(.001); } else { d.position.set(x, .02, z); d.scale.set(1 + r(), .45 + r() * .5, 1 + r()); } d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col(verdes[i % 4])); } g.add(im);
  // camino de aserrín (curva desde la montaña hasta el frente)
  const camino = new THREE.CatmullRomCurve3([_V3(2.9, .06, -3.6), _V3(2.2, .06, -2.4), _V3(1.4, .06, -1.0), _V3(.6, .06, .2), _V3(0, .06, 1.3), _V3(-.2, .06, 2.6)]); u.camino = camino;
  const asM = M.std('#d8b57c', .95); for (let i = 0; i < 90; i++) { const P = camino.getPoint(i / 89); const ds = mesh(new THREE.CircleGeometry(.42, 12), asM, P.x + Math.sin(i * 3.1) * .05, .045, P.z); ds.rotation.x = -Math.PI / 2; ds.castShadow = false; g.add(ds); }
  // montañas de papel kraft
  const kr = new THREE.MeshStandardMaterial({ map: texKraft(), roughness: .95, flatShading: true }); [[-4.2, -4.2, 3.2, 2.2], [-1.6, -4.9, 4.2, 2.6], [1.4, -4.6, 3.6, 2.3], [4.0, -4.0, 3.0, 2.0], [5.6, -3.2, 2.0, 1.4]].forEach(([x, z, h, rr_], i) => { const mo = mesh(new THREE.ConeGeometry(rr_, h, 7, 3), kr, x, h / 2 - .05, z); mo.rotation.y = i * 1.3; g.add(mo); });
  // establo
  const est = new THREE.Group(); est.position.set(0, 0, -1.9); g.add(est); const mad = M.std('#6b4527', .8);
  est.add(mesh(new THREE.BoxGeometry(2.8, .12, 1.7), M.std('#7a5433', .9), 0, .06, 0)); [[-1.3, -.75], [1.3, -.75], [-1.3, .75], [1.3, .75]].forEach(([x, z]) => est.add(mesh(new THREE.CylinderGeometry(.07, .08, 2.0, 8), mad, x, 1.0, z)));
  for (let i = 0; i < 9; i++) est.add(mesh(new THREE.BoxGeometry(.3, 1.9, .06), M.std(i % 2 ? '#5e3c22' : '#6f4a2b', .85), -1.2 + i * .3, .95, -.78));
  const paja = new THREE.MeshStandardMaterial({ map: texPaja(), roughness: .95 }); [-1, 1].forEach(sg => { const t = mesh(new THREE.BoxGeometry(1.75, .14, 2.1), paja, sg * .78, 2.25, 0); t.rotation.z = -sg * .5; est.add(t); });
  const heno = mesh(rbox(.8, .4, .5, .05), paja, .7, .32, -.35); est.add(heno); const lin = mesh(new THREE.SphereGeometry(.08, 10, 8), M.neon('#ffcf6a'), -.9, 1.55, .6); est.add(lin); const lg = glow('#ffb347', 1.6, .7); lg.position.copy(lin.position); est.add(lg); const pl = new THREE.PointLight(col('#ffb05a'), 6, 6, 1.5); pl.position.set(0, 1.4, .4); est.add(pl);
  // estrella
  const es = estrellaCometa(); es.position.set(-.3, 4.4, -2.2); es.scale.setScalar(.9); g.add(es); u.estrella = es;
  // laguito de espejo + piedritas + patitos
  const esp = mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshStandardMaterial({ color: col('#cfe6ff'), metalness: 1, roughness: .04, envMap: ENV, envMapIntensity: 1.6 }), -2.6, .05, .3); esp.rotation.x = -Math.PI / 2; esp.scale.y = .7; g.add(esp);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(.09 + (i % 3) * .03, 8, 6), M.std(['#9a958c', '#c9c2b5', '#7d776d'][i % 3], .8), -2.6 + Math.cos(a) * 1.1, .07, .3 + Math.sin(a) * .78)); }
  u.patos = [0, 1].map(i => { const pt = patito(); pt.position.set(-2.6, .1, .3); g.add(pt); return pt; });
  u.ovejas = [[2.5, .4, -.6], [3.3, -.6, 2.4], [-3.9, -1.7, 1.0]].map(([x, z, ry]) => { const o = ovejita(); o.position.set(x, 0, z); o.rotation.y = ry; g.add(o); return o; });
  // serpentina de lucecitas
  const colsL = ['#ff4a4a', '#ffd23f', '#3ee66b', '#4aa8ff', '#ff6ad5']; u.luces = []; for (let i = 0; i < 46; i++) { const x = -5.6 + i * .245; const y = 2.2 + Math.sin(i * .5) * .5 + Math.max(0, 1.6 - Math.abs(x + 1.6) * .5); const c = colsL[i % 5]; const b = mesh(new THREE.SphereGeometry(.06, 8, 6), new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: 1 }), x, y, -3.3 + Math.cos(i * .4) * .3); g.add(b); const gl = glow(c, .55, .6); gl.position.copy(b.position); g.add(gl); u.luces.push({ b, gl, i }); }
  u.tick = (t, kEst = 1) => { u.luces.forEach(l => { const k = .35 + .65 * (Math.sin(t * 4 + l.i * 1.3) > 0 ? 1 : .15); l.b.material.emissiveIntensity = 1.6 * k; l.gl.material.opacity = .65 * k; });
    es.rotation.y = Math.sin(t * .8) * .25; es.userData.m.emissiveIntensity = .5 + .9 * kEst + .15 * Math.sin(t * 5); es.userData.gl.material.opacity = .35 + .4 * kEst; es.userData.gl.scale.setScalar(2.6 + 1.8 * kEst); es.userData.cola.material.opacity = .25 + .35 * kEst;
    u.patos.forEach((pt, i) => { const a = t * .5 + i * Math.PI; pt.position.set(-2.6 + Math.cos(a) * .5, .1 + Math.sin(t * 3 + i) * .01, .3 + Math.sin(a) * .32); pt.rotation.y = -a - Math.PI / 2; });
    u.ovejas.forEach((o, i) => { o.userData.cab.rotation.z = Math.sin(t * 1.5 + i) * .15 - .1; o.position.y = Math.abs(Math.sin(t * 2 + i)) * .02; }); lg.material.opacity = .6 + .1 * Math.sin(t * 13); };
  return g; }
def('pesebre', (p) => {
  const E = estudio({ bg: '#140d09', fogNear: 16, fogFar: 40 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.halo.visible = false; E.key.intensity = .9; E.rim.color = col('#ffb05a');
  const pared = mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h * .6, 10, w / 2, h * .6, w * .6); gr.addColorStop(0, '#3a2a3e'); gr.addColorStop(1, '#120c14'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), roughness: 1 }), 0, 6, -7); sc.add(pared);
  const P = pesebreSet(sc); const U = P.userData; const cierre = p.modo === 'cierre';
  const regalos = [['#c0392b', '#f2c14e', -.95, .5], ['#2e7d4f', '#f2c14e', .95, .45]].map(([c1, c2, x, z]) => { const rg = caja(c1, { cinta: c2 }); rg.scale.setScalar(.26); rg.position.set(x, .05, z); rg.rotation.y = x * .3; sc.add(rg); return rg; });
  const corona = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const pk = mesh(new THREE.ConeGeometry(.05, .14, 6), M.oro(), Math.cos(a) * .14, .07, Math.sin(a) * .14); corona.add(pk); } const aroC = mesh(new THREE.CylinderGeometry(.16, .16, .07, 20, 1, true), M.oro()); corona.add(aroC);
  const fr = frasco({ aroma: p.aroma }); sc.add(fr); fr.scale.setScalar(.36); const B0 = new THREE.Vector3(0, .05, .55); fr.position.copy(B0); fr.rotation.y = .15; if (!cierre && p.corona !== false) { corona.position.set(0, 2.35, 0); fr.add(corona); } else if (cierre) fr.visible = false;
  let cj = null, chis = null; if (cierre) { cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.3); sc.add(cj); chis = chispasN(sc, 24); }
  const lab = p.etiqueta ? etiqueta(cp, p.etiqueta, {}) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: 'grande', rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tL = d * (p.llega ?? .38); const tO = tL + .55, tJ = tO + .35; U.tick(t, cierre ? win(t, tJ, tJ + .5) : .4 + .6 * win(t, .2, 1.2));
    regalos.forEach((rg, i) => rg.rotation.y = (i ? .3 : -.3) + Math.sin(t * 1.2 + i) * .05);
    if (!cierre) { animFrasco(fr, t, { expr: t > d * .45 ? 'guiño' : 'feliz', hablar: .2 }); corona.rotation.y = t * .8; const kc = ease(win(t, 0, d * .8)); cam.position.set(lerp(-1.5, .6, kc), lerp(5.2, 1.75, kc), lerp(12.5, 5.3, kc)); cam.lookAt(lerp(0, 0, kc), lerp(1.6, 1.05, kc), lerp(-1.5, .4, kc)); }
    else { const kl = win(t, .15, tL); const Pc = U.camino.getPoint(Math.min(.999, .05 + .78 * eout(kl))); const bump = kl >= 1 ? Math.sin(Math.PI * win(t, tL, tL + .3)) * .08 : Math.abs(Math.sin(t * 14)) * .04; cj.position.set(Pc.x, .05 + bump, Pc.z); const Pn = U.camino.getPoint(Math.min(.999, .06 + .78 * eout(kl))); cj.rotation.y = kl < 1 ? Math.atan2(Pn.x - Pc.x, Pn.z - Pc.z) * .6 : lerp(cj.rotation.y, 0, .2);
      cj.userData.abrir(eout(win(t, tO, tO + .45))); cj.userData.cinta.scale.x = Math.max(.001, 1 - win(t, tO - .2, tO)); cj.userData.cinta2.scale.y = Math.max(.001, 1 - win(t, tO - .2, tO));
      if (t > tJ) { fr.visible = true; const kJ = win(t, tJ, tJ + .7), kk = eout(kJ); fr.position.set(lerp(cj.position.x, .35, kk), lerp(.3, .05, kk) + Math.sin(kJ * Math.PI) * .9, lerp(cj.position.z, 2.1, kk)); fr.scale.setScalar(lerp(.1, .34, kk)); fr.rotation.y = kJ < 1 ? kJ * Math.PI * 2 : -.15 + Math.sin(t * 1.4) * .15; animFrasco(fr, t, { expr: 'feliz', brazosArriba: kJ >= 1 && t < tJ + 1.3, saluda: t >= tJ + 1.3 }); }
      animChispas(chis, tJ + .65, t, .35, .9, 2.2); const kc = ease(win(t, 0, tJ + .6)); cam.position.set(lerp(3.5, .9, kc), lerp(5.6, 1.7, kc), lerp(11.5, 6.0, kc)); cam.lookAt(lerp(.5, .2, kc), lerp(1.8, .9, kc), lerp(-1.6, 1.4, kc)); }
    if (lab) { const [x, y] = proyectar(fr, cam, [0, .9, 0]); lab.set(x + 190, y - 230, x + 20, y - 40, win(t, p.etiquetaT ?? d * .5, (p.etiquetaT ?? d * .5) + .3)); }
    if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); } };
});
SFX.pesebre = (st, d, p) => { const e = [{ t: st + .1, tipo: 'cascabel' }]; if (p.modo === 'cierre') { const tL = d * (p.llega ?? .38), tO = tL + .55; e.push({ t: st + .2, tipo: 'whoosh' }, { t: st + tL, tipo: 'golpe' }, { t: st + tO - .15, tipo: 'cinta' }, { t: st + tO + .35, tipo: 'whoosh' }, { t: st + tO + 1.05, tipo: 'pop' }); } else if (p.etiqueta) e.push({ t: st + (p.etiquetaT ?? d * .5), tipo: 'pop' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .74), tipo: 'golpe' }); return e; };
Object.assign(OBJETOS, { estrella: () => { const e = estrellaCometa(); const w = new THREE.Group(); w.add(e); w.userData.tick = t => { e.userData.m.emissiveIntensity = 1.2 + .2 * Math.sin(t * 5); }; return w; }, ovejita: () => { const o = ovejita(); o.scale.setScalar(2.2); o.position.y = -1; const w = new THREE.Group(); w.add(o); return w; } });
Object.assign(API, { pesebreSet, estrellaCometa, ovejita, patito, texKraft, texPaja }); // (2026-12-08)

// ======================= 2026-12-08: PULPO 3D (octavo animal) =======================
// Manto con textura de cromatóforos, ojos saltones con pupila horizontal, sifón y 8 BRAZOS que son tubos que se afinan y se
// recalculan cada cuadro (se ondulan, se enroscan en la punta, caminan o quedan atrás al nadar) con ventosas instanciadas.
// Variantes: corazones visibles (manto transparente: 2 corazones de las branquias + 1 principal que late, sangre AZUL que circula,
// y el principal que se PAUSA al nadar), neuronas que se encienden en los brazos, cambio de color en vivo, arrastrándose y nadando.
const texCromato = () => canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); let s = 21; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? 'rgba(120,40,20,.35)' : 'rgba(255,240,220,.6)'; c.beginPath(); c.arc(r() * w, r() * h, 1.5 + r() * 4, 0, 7); c.fill(); } });
export function pulpoModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const tex = texCromato();
  const piel = new THREE.MeshPhysicalMaterial({ color: col(o.color || '#e0643a'), map: tex, roughness: .45, clearcoat: .6, clearcoatRoughness: .3, sheen: .6, sheenColor: col('#ffd0b0'), envMap: ENV, envMapIntensity: .7, transparent: !!o.transparente, opacity: o.transparente ? .32 : 1, depthWrite: !o.transparente, side: o.transparente ? THREE.DoubleSide : THREE.FrontSide }); u.piel = piel;
  const armM = new THREE.MeshPhysicalMaterial({ color: col(o.color || '#e0643a'), map: tex, roughness: .5, clearcoat: .4, envMap: ENV, envMapIntensity: .6 }); u.armM = armM;
  const manto = new THREE.Group(); g.add(manto); u.manto = manto; const pts = []; for (let i = 0; i <= 30; i++) { const k = i / 30; const a = k * Math.PI; pts.push(new THREE.Vector2(Math.max(.001, Math.sin(a) * (.72 + .18 * Math.sin(a * .5)) * (k > .55 ? 1 - (k - .55) * .45 : 1)), -Math.cos(a) * 1.0 + (k > .5 ? (k - .5) * .5 : 0))); }
  const bolsa = mesh(new THREE.LatheGeometry(pts, 40), piel); bolsa.rotation.x = -.35; bolsa.position.set(0, .55, -.25); manto.add(bolsa); u.bolsa = bolsa;
  const cabeza = mesh(new THREE.SphereGeometry(.62, 32, 24), armM, 0, -.1, .1); cabeza.scale.set(1.05, .75, .95); manto.add(cabeza);
  u.ojos = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * .5, .12, .32); manto.add(e); e.add(mesh(new THREE.SphereGeometry(.2, 20, 16), armM)); e.add(mesh(new THREE.SphereGeometry(.15, 18, 14), M.std('#f2d77a', .25), s * .08, .02, .08)); const pu = mesh(new THREE.BoxGeometry(.12, .045, .04), M.std('#0d0b0c', .2), s * .14, .02, .17); pu.rotation.y = s * .6; e.add(pu); e.add(mesh(new THREE.SphereGeometry(.02, 6, 6), M.neon('#ffffff'), s * .15, .07, .2)); return e; });
  const sif = mesh(new THREE.CylinderGeometry(.07, .1, .3, 12, 1, true), armM, .38, -.3, .3); sif.rotation.z = 1.1; manto.add(sif);
  // brazos
  const NA = 8, SEG = 30, RAD = 8; u.brazos = []; const NS = 13; const vent = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), M.std('#f6d8c4', .5), NA * NS); g.add(vent); u.vent = vent;
  for (let i = 0; i < NA; i++) { const m = mesh(new THREE.BufferGeometry(), armM); g.add(m); u.brazos.push({ m, a: (i + .5) / NA * Math.PI * 2, i }); }
  const dm = new THREE.Object3D();
  u.pose = (t, q = {}) => { const nada = q.nada || 0, cam_ = q.camina || 0; const L = q.largo || 2.3; let iv = 0;
    u.brazos.forEach(B => { const a = B.a + Math.sin(t * .6 + B.i) * .05; const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); const base = new THREE.Vector3(Math.cos(a) * .4, -.42, Math.sin(a) * .4);
      const P = []; let x = 0, y = 0, th = lerp(lerp(-.9, -1.35, cam_), -2.6, nada); const ds = L / SEG;
      for (let k = 0; k <= SEG; k++) { const s = k / SEG; P.push(base.clone().addScaledVector(dir, x).add(new THREE.Vector3(0, y, 0)));
        const ola = Math.sin(t * (2.2 + nada * 4) - s * 5 + B.i * 1.3) * (.08 + .1 * s) * (1 - nada * .7); const paso = cam_ * Math.sin(t * 3.2 + B.i * Math.PI / 2) * .25 * (s < .3 ? 1 : .3);
        th += (lerp(.11, .02, nada) + (cam_ ? -.06 : 0)) * (s > .7 ? lerp(3.2, 1, nada) : 1) + ola * .5 + paso * .3; if (cam_ && y < -1.2 + .02) th = Math.max(th, lerp(-.15, .05, s)); x += Math.cos(th) * ds; y += Math.sin(th) * ds; if (cam_ && y < -1.22) y = -1.22; }
      const cur = new THREE.CatmullRomCurve3(P); const tg = new THREE.TubeGeometry(cur, SEG, 1, RAD, false); const PA = tg.attributes.position;
      for (let k = 0; k <= SEG; k++) { const s = k / SEG; const c0 = cur.getPointAt(s); const r = lerp(.2, .018, Math.pow(s, .8)); for (let j = 0; j <= RAD; j++) { const id = k * (RAD + 1) + j; PA.setXYZ(id, c0.x + (PA.getX(id) - c0.x) * r, c0.y + (PA.getY(id) - c0.y) * r, c0.z + (PA.getZ(id) - c0.z) * r); } }
      tg.computeVertexNormals(); B.m.geometry.dispose(); B.m.geometry = tg; B.cur = cur;
      for (let v = 0; v < NS; v++) { const s = .08 + v / NS * .8; const c0 = cur.getPointAt(s); const tan = cur.getTangentAt(s); const inw = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(-dir.z, 0, dir.x)).normalize(); const r = lerp(.2, .018, Math.pow(s, .8)); dm.position.copy(c0).addScaledVector(inw, -r * .85); dm.scale.setScalar(r * .42); dm.updateMatrix(); vent.setMatrixAt(iv++, dm.matrix); } });
    vent.instanceMatrix.needsUpdate = true; const resp = 1 + Math.sin(t * 2.4) * .04 - nada * .08 * (1 + Math.sin(t * 8)); u.bolsa.scale.set(resp, 1 + (resp - 1) * .5, resp); manto.rotation.x = lerp(Math.sin(t * .9) * .05, -.9, nada); u.ojos.forEach(e => e.scale.y = Math.sin(t * 1.1 + 2) > .985 ? .2 : 1); };
  u.color = c => { piel.color.copy(c); armM.color.copy(c); }; u.pose(0); return g; }
// burbujas que suben (reutilizable)
export function burbujas(g, n = 18, R = 2.4) { const bm = new THREE.MeshPhysicalMaterial({ color: col('#dff6ff'), transparent: true, opacity: .35, roughness: 0, clearcoat: 1, envMap: ENV, envMapIntensity: 1.5, depthWrite: false }); const arr = []; for (let i = 0; i < n; i++) { const b = mesh(new THREE.SphereGeometry(.04 + (i % 4) * .025, 10, 8), bm); b.castShadow = false; g.add(b); arr.push({ b, i }); }
  return t => arr.forEach(o => { const ph = (t * .22 + o.i / n) % 1; o.b.position.set(Math.sin(o.i * 2.3) * R + Math.sin(t * 2 + o.i) * .08, -2 + ph * 5, Math.cos(o.i * 1.7) * R * .6); }); }
export function pulpoSolo(p = {}) { const w = new THREE.Group(); const o = pulpoModel(p); o.position.y = .5 + (p.alzar || 0); o.scale.setScalar(p.escalaPulpo || .85); w.add(o); const bub = burbujas(w, 14);
  const cols = (p.colores || ['#e0643a', '#f3e6d6', '#8a5a3a', '#b8323a']).map(col); const tmp = new THREE.Color();
  w.userData.tick = t => { o.userData.pose(t, { nada: p.nada ? .7 : 0 }); o.position.y = .5 + (p.alzar || 0) + Math.sin(t * 1.3) * .12; bub(t);
    if (p.cambia != null) { const per = p.periodo || 1.3; const x = Math.max(0, t - p.cambia) / per; const i = Math.floor(x) % cols.length, k = ease(clamp((x % 1) * 2.5)); tmp.lerpColors(cols[i], cols[(i + 1) % cols.length], t < p.cambia ? 0 : k); o.userData.color(tmp); } }; return w; }
// corazones: manto transparente con 2 corazones branquiales + 1 principal; la sangre AZUL corre en anillos; con `nada` (s) se pone a nadar y el principal se pausa
export function pulpoCorazones(p = {}) { const w = new THREE.Group(); const o = pulpoModel({ ...p, transparente: true }); o.scale.setScalar(p.escalaPulpo || 1.0); o.position.y = .4 + (p.alzar || 0); w.add(o); const M0 = o.userData.manto; const M_ = new THREE.Group(); M_.position.set(0, .4, -.08); M_.scale.setScalar(1.15); M0.add(M_);
  const cor = (r, c) => { const h = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: col(c), emissive: col(c), emissiveIntensity: .5, roughness: .4 }); [-1, 1].forEach(s => { const lb = mesh(new THREE.SphereGeometry(r, 18, 14), m, s * r * .55, 0, 0); h.add(lb); }); const pt = mesh(new THREE.ConeGeometry(r * 1.25, r * 1.6, 18), m, 0, -r * 1.0, 0); pt.rotation.z = Math.PI; h.add(pt); h.userData.m = m; return h; };
  const cP = cor(.16, '#ff5a8a'); cP.position.set(0, .45, -.35); M_.add(cP); const cB = [-1, 1].map(s => { const c = cor(.09, '#ff8ab0'); c.position.set(s * .42, .25, -.3); M_.add(c); return c; });
  const branq = [-1, 1].map(s => { const b = mesh(new THREE.SphereGeometry(.16, 12, 10), M.std('#f2b8c8', .6), s * .48, .55, -.35); b.scale.set(.6, 1.4, .6); M_.add(b); return b; });
  const sangre = []; const rutas = [[[0, .45, -.35], [.42, .25, -.3], [.48, .7, -.35], [0, .45, -.35]], [[0, .45, -.35], [-.42, .25, -.3], [-.48, .7, -.35], [0, .45, -.35]], [[0, .45, -.35], [0, .95, -.55], [.3, .2, .1], [0, -.2, .2], [-.3, .2, .1], [0, .95, -.55], [0, .45, -.35]]].map(r => new THREE.CatmullRomCurve3(r.map(([x, y, z]) => _V3(x, y, z)), true));
  rutas.forEach((ru, j) => { for (let i = 0; i < 14; i++) { const s = glow('#3fa9ff', .2, .9); M_.add(s); const b = mesh(new THREE.SphereGeometry(.03, 8, 6), M.neon('#2a7fff')); M_.add(b); sangre.push({ s, b, ru, j, i }); } });
  const pausa = p.nada != null ? glow('#9fb3c8', .0, 0) : null; if (pausa) M_.add(pausa);
  w.userData.tick = t => { const kn = p.nada != null ? win(t, p.nada, p.nada + .4) : 0; o.userData.pose(t, { nada: kn }); o.position.y = .4 + (p.alzar || 0) + Math.sin(t * 1.3) * .1 + (p.nada != null ? kn * Math.min(1.2, Math.max(0, t - p.nada) * .6) : 0);
    const latP = kn > .5 ? 0 : Math.pow(Math.max(0, Math.sin(t * 7)), 6); cP.scale.setScalar(1 + .22 * latP); cP.userData.m.emissiveIntensity = kn > .5 ? .05 : .5 + .9 * latP; if (kn > .5) cP.userData.m.color.set('#8a8f9a'); else cP.userData.m.color.set('#ff5a8a');
    cB.forEach((c, i) => { const l = Math.pow(Math.max(0, Math.sin(t * 7 + 1.5 + i * .3)), 6); c.scale.setScalar(1 + .3 * l); c.userData.m.emissiveIntensity = .5 + .9 * l; });
    sangre.forEach(o2 => { const vel = o2.j === 2 && kn > .5 ? .02 : .28; const ph = ((t * vel + o2.i / 14) % 1); const P = o2.ru.getPointAt(ph); o2.s.position.copy(P); o2.b.position.copy(P); }); }; return w; }
// gota de sangre con su átomo: roja (Fe, hierro) o azul (Cu, cobre)
export function gotaSangre(p = {}) { const w = new THREE.Group(); const azul = p.azul; const c = azul ? '#2f7dff' : '#d8203a'; const pts = []; for (let i = 0; i <= 30; i++) { const k = i / 30; const a = k * Math.PI; pts.push(new THREE.Vector2(Math.max(.001, Math.sin(a) * .8 * (1 - Math.pow(k, 3) * .85)), -Math.cos(a) * .8 + Math.pow(k, 4) * 1.0)); }
  const g = mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshPhysicalMaterial({ color: col(c), roughness: .08, clearcoat: 1, transmission: .25, thickness: .6, envMap: ENV, envMapIntensity: 1.3, emissive: col(c), emissiveIntensity: .15 })); w.add(g);
  const at = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (cx, W_, H_) => { cx.fillStyle = azul ? '#ffb35a' : '#c9ced8'; cx.beginPath(); cx.arc(128, 128, 110, 0, 7); cx.fill(); cx.fillStyle = '#1a1a22'; cx.font = '900 110px P'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(azul ? 'Cu' : 'Fe', 128, 136); }), depthTest: false })); at.scale.setScalar(.55); at.position.set(.6, .55, .5); w.add(at);
  w.userData.tick = t => { g.scale.set(1 + Math.sin(t * 3) * .03, 1 - Math.sin(t * 3) * .03, 1); at.position.y = .55 + Math.sin(t * 2) * .06; }; w.position.y = p.alzar || 0; return w; }
// neuronas: puntos de luz en los brazos (2/3) y en la cabeza (1/3); se encienden en olas que bajan por cada brazo
export function pulpoNeuronas(p = {}) { const w = new THREE.Group(); const o = pulpoModel({ ...p, color: '#9a5a4a' }); o.scale.setScalar(p.escalaPulpo || .95); o.position.y = .5; w.add(o); o.userData.piel.transparent = true; o.userData.piel.opacity = .55;
  const cer = glow('#ffe66d', 1.6, .5); o.userData.manto.add(cer); cer.position.set(0, .05, .1); const pts = []; o.userData.pose(0); o.userData.brazos.forEach(B => { for (let i = 0; i < 9; i++) { const s = glow('#ffe66d', .3, 0); o.add(s); pts.push({ s, B, k: .08 + i * .1 }); } });
  w.userData.tick = t => { o.userData.pose(t, {}); pts.forEach(q => { q.s.position.copy(q.B.cur.getPointAt(Math.min(.98, q.k))); const ph = (t * .9 + q.B.i * .13 - q.k * 1.4) % 1; q.s.material.opacity = .2 + .8 * Math.pow(Math.max(0, Math.sin(ph * Math.PI * 2)), 4); }); cer.material.opacity = .45 + .2 * Math.sin(t * 3); }; return w; }
export function pulpoArrastra(p = {}) { const w = new THREE.Group(); const o = pulpoModel(p); o.scale.setScalar(.8); o.position.y = .2; w.add(o); const piso = mesh(new THREE.CircleGeometry(2.6, 40), M.std('#c9b48a', .95), 0, -.78, 0); piso.rotation.x = -Math.PI / 2; w.add(piso);
  for (let i = 0; i < 12; i++) w.add(mesh(new THREE.SphereGeometry(.08 + (i % 3) * .06, 8, 6), M.std(['#8f8a80', '#b7ad9a', '#6f6a62'][i % 3], .8), Math.sin(i * 2.1) * 2.1, -.74, Math.cos(i * 1.4) * 1.4));
  w.userData.tick = t => { o.userData.pose(t, { camina: 1, largo: 2.0 }); o.position.x = Math.sin(t * .4) * .3; o.rotation.y = Math.sin(t * .3) * .3; }; return w; }
Object.assign(OBJETOS, { pulpo: p => pulpoSolo(p), pulpoSolo: p => pulpoSolo(p), pulpoNada: p => pulpoCorazones({ nada: 1.2, ...p }), pulpoColor: p => pulpoSolo({ cambia: .4, ...p }), pulpoCorazones: p => pulpoCorazones(p), pulpoNeuronas: p => pulpoNeuronas(p), pulpoArrastra: p => pulpoArrastra(p), gotaRoja: p => gotaSangre(p), gotaAzul: p => gotaSangre({ ...p, azul: true }) });
const _sfxPulpo = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; return ['pulpoCorazones', 'pulpoNada'].includes(o) ? [{ t: st + .05, tipo: 'latido', d: d - .1 }, { t: st + .3, tipo: 'burbujas' }] : (['pulpo', 'pulpoSolo', 'pulpoColor', 'pulpoNeuronas', 'pulpoArrastra'].includes(o) ? [{ t: st + .3, tipo: 'burbujas' }] : []); };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxPulpo(st, d, p)]; });
Object.assign(API, { pulpoModel, pulpoSolo, pulpoCorazones, pulpoNeuronas, pulpoArrastra, gotaSangre, burbujas, texCromato }); // (2026-12-08)

// ======================= 2026-12-09: BÚHO 3D (noveno animal) =======================
// Búho de frente (mira a +z): cuerpo con textura de plumas en escamas, pecho claro con rayitas, DISCO FACIAL de dos platos con borde oscuro,
// ojos grandes amarillos (con párpados que parpadean) que son TUBOS fijos dentro del cráneo (se ven con `transparente`), pico ganchudo, penachos,
// alas de 7 plumas primarias que se pliegan al cuerpo o se abren y aletean, cola y garras sobre una rama. La CABEZA gira sola (u.pose → gira en radianes).
function texPlumas(base = '#8a6a4a', c2 = '#5a4330', claro = '#d9c3a0') { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  for (let fy = 0; fy < 21; fy++) for (let fx = 0; fx < 15; fx++) { const x = fx * 36 + (fy % 2) * 18, y = fy * 25; c.globalAlpha = .55; c.fillStyle = (fx + fy * 2) % 3 ? c2 : claro; c.beginPath(); c.ellipse(x, y, 17, 13, 0, 0, Math.PI); c.fill();
    c.globalAlpha = .7; c.strokeStyle = 'rgba(30,20,10,.55)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 17, 13, 0, 0, Math.PI); c.stroke(); if ((fx * 7 + fy) % 5 === 0) { c.fillStyle = '#2a1d12'; c.fillRect(x - 2, y + 3, 4, 8); } } c.globalAlpha = 1; }); }
function texPecho() { return canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#ecdcc0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { c.strokeStyle = i % 3 ? 'rgba(110,80,50,.55)' : 'rgba(70,50,30,.6)'; c.lineWidth = 2 + (i % 2); const x = (i * 53) % w, y = (i * 97) % h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (i % 3 - 1) * 2, y + 14 + (i % 4) * 3); c.stroke(); } }); }
function ojoTuboGeo(L = .55, rF = .19, rA = .15) { const pts = [[.001, .02], [rF * .9, .0], [rF, -.05], [rF * .82, -.16], [rA * .8, -L * .55], [rA * 1.05, -L * .8], [rA * 1.15, -L], [.001, -L - .03]].map(([x, y]) => new THREE.Vector2(x, y)); return new THREE.LatheGeometry(pts, 28); }
export function buhoModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const trans = !!o.transparente;
  const tx = texPlumas(o.base || '#8b6b4a', o.c2 || '#5a4330', o.claro || '#d9c3a0');
  const mP = new THREE.MeshPhysicalMaterial({ map: tx, roughness: .9, sheen: .8, sheenColor: col('#ffe8c8'), envMap: ENV, envMapIntensity: .35, transparent: trans, opacity: trans ? .28 : 1, depthWrite: !trans });
  const mPe = new THREE.MeshPhysicalMaterial({ map: texPecho(), roughness: .95, sheen: .8, sheenColor: col('#ffffff'), envMap: ENV, envMapIntensity: .3 });
  const mD = new THREE.MeshPhysicalMaterial({ color: col('#efe2c8'), roughness: .95, sheen: 1, sheenColor: col('#ffffff'), envMap: ENV, envMapIntensity: .3, transparent: trans, opacity: trans ? .3 : 1, depthWrite: !trans });
  const osc = M.std(o.c2 || '#4a3626', .8);
  const cuerpo = new THREE.Group(); g.add(cuerpo); u.cuerpo = cuerpo;
  const tor = mesh(new THREE.SphereGeometry(.85, 36, 28), mP); tor.scale.set(1, 1.22, .88); cuerpo.add(tor);
  const pe = mesh(new THREE.SphereGeometry(.7, 30, 22), mPe, 0, -.12, .26); pe.scale.set(.92, 1.15, .72); cuerpo.add(pe);
  const cola = mesh(new THREE.SphereGeometry(.4, 18, 12), mP, 0, -1.02, -.35); cola.scale.set(.9, 1.0, .35); cola.rotation.x = .5; cuerpo.add(cola);
  // cabeza
  const cab = new THREE.Group(); cab.position.set(0, 1.02, .05); g.add(cab); u.cab = cab;
  const cr = mesh(new THREE.SphereGeometry(.66, 36, 28), mP); cr.scale.set(1.15, .95, .98); cab.add(cr);
  u.ojos = []; [-1, 1].forEach(s => { const dg = new THREE.Group(); dg.position.set(s * .29, -.02, .5); cab.add(dg);
    const disco = mesh(new THREE.SphereGeometry(.36, 28, 20), mD); disco.scale.set(1, 1.05, .32); dg.add(disco);
    const borde = mesh(new THREE.TorusGeometry(.35, .035, 8, 40), osc, 0, 0, .03); borde.scale.y = 1.05; dg.add(borde);
    const ojo = new THREE.Group(); ojo.position.set(0, .03, .1); dg.add(ojo);
    const iris = mesh(new THREE.SphereGeometry(.17, 28, 20), new THREE.MeshPhysicalMaterial({ color: col(o.iris || '#f6b21b'), emissive: col(o.iris || '#f6b21b'), emissiveIntensity: .18, roughness: .15, clearcoat: 1, envMap: ENV })); iris.scale.z = .55; ojo.add(iris);
    const pu = mesh(new THREE.SphereGeometry(.095, 20, 14), M.std('#07070a', .1), 0, 0, .065); pu.scale.z = .4; ojo.add(pu); ojo.add(mesh(new THREE.SphereGeometry(.028, 8, 8), M.neon('#ffffff'), .05, .06, .11));
    const par = mesh(new THREE.SphereGeometry(.185, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), mP, 0, 0, .0); par.rotation.x = -.2; par.scale.set(1, 1, .62); par.position.z = .02; ojo.add(par);
    const tubo = mesh(ojoTuboGeo(), new THREE.MeshStandardMaterial({ color: col('#ffd56a'), emissive: col('#ffb020'), emissiveIntensity: trans ? .55 : 0, roughness: .4, transparent: true, opacity: trans ? .85 : 0 })); tubo.rotation.x = Math.PI / 2; tubo.position.z = .02; tubo.visible = trans; ojo.add(tubo);
    const anillo = mesh(new THREE.TorusGeometry(.175, .03, 8, 28), M.std('#f2ead8', .5), 0, 0, -.18); anillo.visible = trans; ojo.add(anillo);
    u.ojos.push({ ojo, par, pu, tubo, anillo }); });
  const pico = mesh(new THREE.ConeGeometry(.07, .26, 14), M.std('#3a3530', .35), 0, -.2, .66); pico.rotation.x = Math.PI + .35; cab.add(pico);
  [-1, 1].forEach(s => { const pn = mesh(new THREE.ConeGeometry(.12, .42, 10), mP, s * .48, .55, .05); pn.rotation.z = -s * .45; pn.scale.z = .5; cab.add(pn); });
  // alas: 7 primarias + coberteras; pivote en el hombro, cuelgan hacia -y (plegadas) o se abren hacia los lados
  const mAla = new THREE.MeshPhysicalMaterial({ map: tx, roughness: .9, sheen: .8, sheenColor: col('#ffe8c8'), envMap: ENV, envMapIntensity: .35, side: THREE.DoubleSide, transparent: trans, opacity: trans ? .3 : 1, depthWrite: !trans });
  u.alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .7, .42, -.05); g.add(pv); const ala = new THREE.Group(); ala.scale.x = s; pv.add(ala);
    const cob = mesh(new THREE.SphereGeometry(.5, 20, 14), mAla, .12, -.45, 0); cob.scale.set(.55, 1.0, .22); ala.add(cob);
    const plumas = []; for (let i = 0; i < 7; i++) { const f = mesh(new THREE.SphereGeometry(1, 16, 10), mAla); f.scale.set(.13, .62, .035); ala.add(f); plumas.push({ f, i }); }
    return { pv, s, plumas }; });
  // patas con garras
  u.patas = [-1, 1].map(s => { const pg = new THREE.Group(); pg.position.set(s * .3, -1.0, .32); g.add(pg); pg.add(mesh(new THREE.SphereGeometry(.16, 14, 10), mP, 0, .08, 0));
    [-.5, 0, .5, Math.PI].forEach((a, i) => { const d = new THREE.Group(); d.rotation.y = a; pg.add(d); const de = mesh(new THREE.CylinderGeometry(.035, .04, .22, 8), M.std('#c9a35a', .6), 0, -.02, .1); de.rotation.x = Math.PI / 2; d.add(de); const ga = mesh(new THREE.ConeGeometry(.03, .14, 8), M.std('#151214', .3), 0, -.08, .22); ga.rotation.x = 2.3; d.add(ga); }); return pg; });
  // pose: gira (rad, yaw de la cabeza), vuela 0..1, inclina
  u.pose = (t, q = {}) => { const vu = q.vuela || 0; const bob = Math.sin(t * 1.5) * .02;
    cab.rotation.set(Math.sin(t * .7) * .05 + (q.mira || 0), (q.gira || 0) + Math.sin(t * .9) * .04 * (1 - (q.quieta ? 1 : 0)), Math.sin(t * .6) * .06 + (q.ladea || 0)); cab.position.y = 1.02 + bob;
    const parp = Math.sin(t * 1.3 + 1) > .985 || (q.parpadea && Math.sin(t * 3) > .9) ? 1 : 0; u.ojos.forEach(e => { e.par.rotation.x = lerp(-1.75, -.1, parp); e.pu.scale.setScalar(1 + (q.pupila || 0)); });
    const flap = Math.sin(t * (q.vel || 7)); u.alas.forEach(A => { A.plumas.forEach(({ f, i }) => { const a = lerp(-.12 + i * .035, -.05 + i * .13, vu); f.position.set(Math.sin(a) * .95 + .05 - (1 - vu) * .05, -Math.cos(a) * .95 - .2, -i * .012 + (1 - vu) * i * .01); f.rotation.z = a; }); A.pv.rotation.z = A.s * lerp(.04, 1.45 + .65 * flap, vu); A.pv.rotation.y = -A.s * lerp(.1, .15 * flap, vu); A.pv.rotation.x = lerp(0, .2, vu); });
    cuerpo.rotation.x = vu * .35; u.patas.forEach(P => { P.position.y = -1.0 + vu * .25; P.position.z = .32 - vu * .3; P.rotation.x = vu * .9; }); };
  u.pose(0); return g; }
function ramaBuho(L = 3.4) { const g = new THREE.Group(); const r = mesh(new THREE.CylinderGeometry(.12, .16, L, 12), new THREE.MeshStandardMaterial({ map: texCorteza2 ? texCorteza2('#5a4130', '#3a2a1e') : null, color: col('#6b4a32'), roughness: .9 })); r.rotation.z = Math.PI / 2 + .05; g.add(r);
  for (let i = 0; i < 6; i++) { const h = hoja(i % 2 ? '#2f6b3a' : '#3f8a46', .55); h.position.set((i < 3 ? -1 : 1) * (1.05 + (i % 3) * .22), .05 + (i % 2) * .1, (i % 3 - 1) * .15); h.rotation.set(.4, i, (i < 3 ? 1 : -1) * .8); g.add(h); } return g; }
// búho en su rama; gira: s (la cabeza gira hasta 270° con un arco de luz que se dibuja), durGira, arco:true, vuela
export function buhoSolo(p = {}) { const w = new THREE.Group(); const b = buhoModel(p); b.scale.setScalar(p.escalaBuho || .78); b.position.y = .35 + (p.alzar || 0); w.add(b);
  const ra = p.rama === false ? null : ramaBuho(); if (ra) { ra.position.set(0, -.45 + (p.alzar || 0), .25); w.add(ra); }
  const N = 54; const pts = []; if (p.gira != null && p.arco !== false) for (let i = 0; i < N; i++) { const s = glow(PAL.acento, .2, 0); w.add(s); pts.push(s); }
  const ARC = (p.grados || 270) * Math.PI / 180;
  w.userData.tick = t => { let gira = 0, ka = 0; if (p.gira != null) { const D = p.durGira || 2.4; ka = ease(win(t, p.gira, p.gira + D)); const vuelve = p.vuelve !== false ? ease(win(t, p.gira + D + .7, p.gira + D + 1.6)) : 0; gira = -ARC * ka * (1 - vuelve); }
    b.userData.pose(t, { gira, vuela: p.vuela ? 1 : 0, quieta: p.gira != null }); b.position.y = .35 + (p.alzar || 0) + (p.vuela ? Math.sin(t * 7) * .08 : 0);
    const R = .78 * (p.escalaBuho || .78) * 1.25, y0 = b.position.y + 1.02 * (p.escalaBuho || .78); pts.forEach((s, i) => { const a = i / (N - 1) * ARC; s.position.set(-Math.sin(a) * R, y0 + .75 + Math.cos(a) * R * .32, Math.cos(a) * R * .6); s.material.opacity = (i / (N - 1) <= -gira / ARC + .01 && t > (p.gira ?? 0)) ? .95 : 0; }); }; return w; }
// cabeza transparente: se ven los ojos-TUBO fijos con su anillo de hueso; la cabeza gira a los lados y los ojos van con ella
export function buhoOjos(p = {}) { const w = new THREE.Group(); const b = buhoModel({ transparente: true }); b.scale.setScalar(p.escalaBuho || 1.45); b.position.y = -1.15; w.add(b); b.userData.alas.forEach(A => A.pv.visible = false); b.userData.patas.forEach(P => P.visible = false); b.userData.cuerpo.visible = false;
  const gl = glow('#ffcf5a', 2.2, .25); gl.position.set(0, .4, .4); w.add(gl);
  w.userData.tick = t => { b.userData.pose(t, { gira: .55 + Math.sin(t * .9) * .35, quieta: true, pupila: .25 * Math.sin(t * 2) }); b.userData.ojos.forEach(e => { e.tubo.material.emissiveIntensity = .45 + .3 * Math.sin(t * 3); }); gl.material.opacity = .2 + .1 * Math.sin(t * 3); }; return w; }
// ojo de bola (el nuestro: rueda en su cuenca) y ojo de tubo (búho: fijo)
export function ojoBola(p = {}) { const w = new THREE.Group(); const cu = mesh(new THREE.TorusGeometry(.92, .14, 12, 40), M.std('#e7b9a2', .7)); w.add(cu); const o = new THREE.Group(); w.add(o);
  o.add(mesh(new THREE.SphereGeometry(.85, 36, 28), new THREE.MeshPhysicalMaterial({ color: col('#fbfaf6'), roughness: .2, clearcoat: 1, envMap: ENV }))); const ir = mesh(new THREE.SphereGeometry(.38, 28, 20), M.std('#3d7fd6', .2), 0, 0, .58); ir.scale.z = .35; o.add(ir); const pu = mesh(new THREE.SphereGeometry(.18, 20, 14), M.std('#050507', .1), 0, 0, .66); pu.scale.z = .3; o.add(pu); o.add(mesh(new THREE.SphereGeometry(.05, 8, 8), M.neon('#ffffff'), .12, .12, .8));
  w.position.y = (p.alzar || 0) + .2; w.scale.setScalar(p.escalaOjo || .62); w.userData.tick = t => { o.rotation.y = Math.sin(t * 1.6) * .55; o.rotation.x = Math.sin(t * 1.1) * .25; }; return w; }
export function ojoTubo(p = {}) { const w = new THREE.Group(); const g = new THREE.Group(); w.add(g); const tu = mesh(ojoTuboGeo(1.9, .72, .55), new THREE.MeshPhysicalMaterial({ color: col('#f4ead2'), roughness: .3, clearcoat: .6, envMap: ENV })); tu.rotation.x = Math.PI / 2; g.add(tu);
  const ir = mesh(new THREE.SphereGeometry(.62, 30, 22), new THREE.MeshPhysicalMaterial({ color: col('#f6b21b'), emissive: col('#f6b21b'), emissiveIntensity: .2, roughness: .15, clearcoat: 1, envMap: ENV }), 0, 0, .05); ir.scale.z = .4; g.add(ir); const pu = mesh(new THREE.SphereGeometry(.34, 22, 16), M.std('#050507', .1), 0, 0, .25); pu.scale.z = .3; g.add(pu); g.add(mesh(new THREE.SphereGeometry(.07, 8, 8), M.neon('#ffffff'), .15, .18, .38));
  const an = mesh(new THREE.TorusGeometry(.66, .09, 10, 36), M.std('#e9dfc9', .5), 0, 0, -.45); g.add(an); g.rotation.y = .75; g.position.z = .4;
  w.position.y = (p.alzar || 0) + .2; w.scale.setScalar(p.escalaOjo || .5); w.userData.tick = t => { ir.material.emissiveIntensity = .2 + .1 * Math.sin(t * 2); }; return w; }
// búho en vuelo: aletea y el aire pasa por el borde de las plumas y se rompe en remolinos pequeñitos (vuelo silencioso); luna detrás
export function buhoVuela(p = {}) { const w = new THREE.Group(); const b = buhoModel({}); b.scale.setScalar(p.escalaBuho || .7); w.add(b);
  const luna = mesh(new THREE.CircleGeometry(1.5, 40), M.neon('#fff3d0'), 1.4, 1.2, -3); w.add(luna); const gl = glow('#fff3d0', 6, .3); gl.position.set(1.4, 1.2, -2.9); w.add(gl);
  const aire = []; for (let i = 0; i < 40; i++) { const s = glow(i % 3 ? '#bfe6ff' : '#ffffff', .14, 0); w.add(s); aire.push({ s, i }); }
  w.userData.tick = t => { b.userData.pose(t, { vuela: 1, vel: 5.5, mira: -.15 }); b.position.set(Math.sin(t * .6) * .3, .2 + Math.sin(t * 5.5) * .12, 0); b.rotation.z = Math.sin(t * .6) * .08;
    aire.forEach(o => { const ph = (t * .55 + o.i / 40) % 1; const lado = o.i % 2 ? 1 : -1; const x = lado * (.4 + (o.i % 5) * .3); const y = 2.6 - ph * 4.2; const tras = ph > .55 ? (ph - .55) : 0; o.s.position.set(x + Math.sin(ph * 40 + o.i) * tras * .5, y + b.position.y, .2 + Math.cos(ph * 37 + o.i) * tras * .4); o.s.scale.setScalar(.14 * (1 - tras * 1.2)); o.s.material.opacity = .7 * Math.sin(ph * Math.PI); }); }; return w; }
// pluma de búho de cerca: borde delantero con PEINE (dientes) y borde de atrás con FLECOS suaves; el aire llega y se deshace en remolinos chiquitos
export function plumaBuho(p = {}) { const w = new THREE.Group(); const g = new THREE.Group(); g.rotation.z = -.5; w.add(g); const L = 3.2;
  const tx = canvasTex(512, 1024, (c, W_, H_) => { c.clearRect(0, 0, W_, H_); const cx = W_ * .42; c.fillStyle = '#b08a5e'; c.beginPath(); c.moveTo(cx, H_ * .98); c.bezierCurveTo(W_ * .02, H_ * .7, W_ * .05, H_ * .2, cx, H_ * .02); c.bezierCurveTo(W_ * .9, H_ * .25, W_ * .95, H_ * .7, cx, H_ * .98); c.fill();
    for (let i = 0; i < 70; i++) { const y = H_ * .04 + i * H_ * .013; c.strokeStyle = i % 4 ? 'rgba(80,55,30,.5)' : 'rgba(230,205,160,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, y + 18); c.lineTo(W_ * .08, y); c.moveTo(cx, y + 18); c.lineTo(W_ * .92, y); c.stroke(); }
    for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(60,40,22,.55)'; c.fillRect(0, H_ * .12 + i * H_ * .09, W_, 26); }
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { const y = H_ * .1 + i * H_ * .0052; c.fillStyle = '#000'; c.fillRect(W_ * (.86 + (i % 3) * .02) - 30 + Math.sin(i) * 6, y, 80, 2.2); } c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#efe4cc'; c.lineWidth = 9; c.beginPath(); c.moveTo(cx, H_); c.lineTo(cx, 0); c.stroke(); });
  const va = mesh(new THREE.PlaneGeometry(1.6, L), new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: .05, side: THREE.DoubleSide, roughness: .9 })); g.add(va);
  const dientes = []; for (let i = 0; i < 18; i++) { const k = .14 + i / 18 * .7; const y = L / 2 - k * L; const x = -.8 * Math.sin(k * Math.PI) * .9 + .1; const d = mesh(new THREE.ConeGeometry(.035, .22, 6), M.std('#e9dcc0', .6, 0, PAL.acento), x - .08, y, .01); d.rotation.z = Math.PI / 2 + .3; g.add(d); dientes.push(d); }
  const aire = []; for (let i = 0; i < 46; i++) { const s = glow(i % 3 ? '#bfe6ff' : '#ffffff', .16, 0); w.add(s); aire.push({ s, i }); }
  w.position.y = (p.alzar || 0) + .1; w.userData.tick = t => { g.rotation.y = Math.sin(t * .8) * .2; dientes.forEach((d, i) => d.material.emissiveIntensity = .5 + .5 * Math.sin(t * 5 - i * .5));
    aire.forEach(o => { const ph = (t * .45 + o.i / 46) % 1; const fila = (o.i % 6) - 2.5; const x = -3 + ph * 6; const pasado = x > -.6 ? (x + .6) : 0; const n = pasado > 0 ? 1 : 0; o.s.position.set(x, fila * .42 + Math.sin(ph * 50 + o.i) * pasado * .12 * n, .3 + Math.cos(ph * 43 + o.i) * pasado * .1); o.s.scale.setScalar(pasado > 0 ? .16 / (1 + pasado * 1.4) : .2); o.s.material.opacity = .8 * Math.sin(ph * Math.PI); }); }; return w; }
Object.assign(OBJETOS, { buho: p => buhoSolo(p), buhoSolo: p => buhoSolo(p), buhoGira: p => buhoSolo({ gira: .35, ...p }), buhoOjos: p => buhoOjos(p), buhoVuela: p => buhoVuela(p), plumaBuho: p => plumaBuho(p), ojoBola: p => ojoBola(p), ojoTubo: p => ojoTubo(p) });
const _sfxBuho = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (['buho', 'buhoSolo', 'buhoGira', 'buhoOjos'].includes(o) || (p.persona && p.objeto === 'buhoSolo')) e.push({ t: st + .25, tipo: 'ulular' }); if (o === 'buhoGira' || (['buho', 'buhoSolo'].includes(o) && p.gira != null)) e.push({ t: st + (p.gira ?? .35), tipo: 'whoosh' }); if (['buhoVuela', 'plumaBuho'].includes(o)) e.push({ t: st + .1, tipo: 'alas', d: d - .3 }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxBuho(st, d, p)]; });

// ======================= 2026-12-09: MARIPOSA 3D (décimo animal) =======================
// mariposaModel: cuerpo a lo largo de +y (cabeza arriba), alas en el plano xy (cara de arriba hacia +z), patas por debajo (-z).
// 4 alas con forma (ShapeGeometry) y diseño pintado (tipo: azul | naranja | amarilla), bisagra en el cuerpo (se cierran por encima de la espalda),
// antenas con mazo, ojos compuestos, TROMPA enrollada que se estira (u.pose → trompa 0..1), 6 patas de 2 segmentos con SENSORES en la punta (brillan al probar).
const MARIP = { azul: { a: '#0f3fd0', b: '#2fb6ff', borde: '#070914', punto: '#ffffff' }, naranja: { a: '#e8620a', b: '#ff9a1f', borde: '#120d09', punto: '#ffffff', venas: true }, amarilla: { a: '#f2c200', b: '#ffe14a', borde: '#151008', punto: '#ffffff' }, verde: { a: '#0f9a72', b: '#3fe0a6', borde: '#08120f', punto: '#ffe680' } };
function texAla(tipo, trasera) { const C = MARIP[tipo] || MARIP.azul; return canvasTex(512, 512, (c, w, h) => { const gr = c.createRadialGradient(0, h * .55, 10, 0, h * .55, w * 1.05); gr.addColorStop(0, C.b); gr.addColorStop(.55, C.a); gr.addColorStop(1, C.a); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  if (C.venas) { c.strokeStyle = C.borde; c.lineWidth = 7; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, h * .55); c.quadraticCurveTo(w * .4, h * (.15 + i * .14), w, h * (i * .2 - .05)); c.stroke(); } }
  c.strokeStyle = C.borde; c.lineWidth = 60; c.beginPath(); trasera ? c.arc(0, h * .9, w * .95, -1.3, .25) : c.arc(0, h * .55, w * 1.02, -1.0, .6); c.stroke();
  c.fillStyle = C.punto; for (let i = 0; i < 9; i++) { const a = (trasera ? -1.0 : -.85) + i * .16; const R = (trasera ? w * .95 : w * 1.02); c.beginPath(); c.arc(Math.cos(a) * R * .97, (trasera ? h * .9 : h * .55) + Math.sin(a) * R * .97, 9, 0, 7); c.fill(); }
  if (!trasera) { c.fillStyle = C.borde; c.beginPath(); c.arc(w * .62, h * .18, 34, 0, 7); c.fill(); c.fillStyle = C.punto; c.beginPath(); c.arc(w * .62, h * .18, 13, 0, 7); c.fill(); } }); }
function alaGeo(trasera) { const s = new THREE.Shape(); if (!trasera) { s.moveTo(.06, .1); s.bezierCurveTo(.4, .55, .95, 1.05, 1.25, 1.0); s.bezierCurveTo(1.35, .75, 1.25, .35, 1.0, .12); s.bezierCurveTo(.7, -.02, .3, -.05, .06, -.02); }
  else { s.moveTo(.06, -.02); s.bezierCurveTo(.5, -.05, .95, -.25, .95, -.55); s.bezierCurveTo(.92, -.85, .6, -1.05, .38, -.95); s.bezierCurveTo(.2, -.8, .08, -.45, .05, -.2); }
  const geo = new THREE.ShapeGeometry(s, 24); const P = geo.attributes.position, UV = geo.attributes.uv; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); UV.setXY(i, x / 1.35, trasera ? (y + 1.05) / 1.1 * .9 + .05 : (y + .1) / 1.15 * .9 + .1); P.setZ(i, -Math.pow(x / 1.3, 2) * .08); } geo.computeVertexNormals(); return geo; }
export function mariposaModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const tipo = MARIP[o.alaTipo] ? o.alaTipo : (MARIP[o.tipo] ? o.tipo : 'azul');
  const mat = tr => { const tx_ = texAla(tipo, tr); return new THREE.MeshPhysicalMaterial({ map: tx_, side: THREE.DoubleSide, roughness: .45, iridescence: tipo === 'azul' ? .45 : 0, iridescenceIOR: 1.5, envMap: ENV, envMapIntensity: .45, emissive: col('#ffffff'), emissiveMap: tx_, emissiveIntensity: .28 }); };
  const mF = mat(false), mT = mat(true); const mC = new THREE.MeshPhysicalMaterial({ color: col('#2a2320'), roughness: .8, sheen: 1, sheenColor: col('#8a7a6a'), envMap: ENV, envMapIntensity: .4 });
  u.alas = [-1, 1].map(s => { const pv = new THREE.Group(); g.add(pv); const lado = new THREE.Group(); lado.scale.x = s; pv.add(lado); lado.add(mesh(alaGeo(false), mF)); const tra = mesh(alaGeo(true), mT, 0, 0, -.005); lado.add(tra); return { pv, s }; });
  const tor = mesh(new THREE.SphereGeometry(.12, 18, 14), mC, 0, 0, 0); tor.scale.set(.9, 1.4, .9); g.add(tor);
  const abd = []; for (let i = 0; i < 7; i++) { const r = .095 - i * .009; const s = mesh(new THREE.SphereGeometry(r, 14, 10), mC, 0, -.2 - i * .085, 0); s.scale.set(1, 1.2, 1); g.add(s); abd.push(s); } u.abd = abd;
  const cab = new THREE.Group(); cab.position.set(0, .22, .01); g.add(cab); cab.add(mesh(new THREE.SphereGeometry(.085, 16, 12), mC)); [-1, 1].forEach(s => cab.add(mesh(new THREE.SphereGeometry(.05, 14, 10), new THREE.MeshPhysicalMaterial({ color: col('#20262e'), roughness: .2, clearcoat: 1, envMap: ENV }), s * .065, .02, .02)));
  const mAnt = M.std('#1a1614', .5); [-1, 1].forEach(s => { const cur = new THREE.CatmullRomCurve3([_V3(s * .03, .06, .02), _V3(s * .12, .3, .05), _V3(s * .2, .55, .02)]); cab.add(mesh(new THREE.TubeGeometry(cur, 12, .009, 5), mAnt)); cab.add(mesh(new THREE.SphereGeometry(.028, 10, 8), mAnt, s * .2, .56, .02)); });
  const trompa = mesh(new THREE.BufferGeometry(), M.std('#3a2c22', .5)); cab.add(trompa); u.trompa = trompa;
  const mPata = M.std('#2a2320', .6); u.patas = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, par = Math.floor(i / 2); const a = barraU(.014, .011, mPata), b = barraU(.011, .008, mPata); g.add(a); g.add(b); const sen = glow(PAL.acento, .16, 0); g.add(sen); u.patas.push({ a, b, sen, s, par }); }
  // pose: alas (0 abiertas planas → 1.45 cerradas sobre la espalda), aletea (frecuencia), toca (0..1 tamborileo de las patas delanteras), trompa 0..1, sensor 0..1
  u.pose = (t, q = {}) => { const base = q.alas ?? .3; const fl = q.aletea ? (Math.sin(t * q.aletea) * .5 + .5) : 0; const ang = clamp(base + fl * (q.amp ?? 1.1), -.3, 1.5);
    u.alas.forEach(A => { A.pv.rotation.y = -A.s * ang; });
    abd.forEach((s, i) => { s.position.z = -(q.dobla || 0) * Math.pow(i / 6, 2) * .35; });
    u.patas.forEach(P => { const yb = .06 - P.par * .07; const raiz = _V3(P.s * .05, yb, -.06); const tap = P.par === 0 ? (q.toca || 0) * Math.max(0, Math.sin(t * 16 + (P.s > 0 ? 0 : 1.6))) * .09 : 0;
      const rod = _V3(P.s * .2, yb + (P.par - 1) * -.1 + .05, -.17); const pie = _V3(P.s * .27, yb + (1 - P.par) * .2 - .05, -.34 + tap); ponBarra(P.a, raiz, rod); ponBarra(P.b, rod, pie); P.sen.position.copy(pie); P.pie = pie;
      P.sen.material.opacity = (q.sensor || 0) * (P.par === 0 ? (.55 + .45 * Math.sin(t * 16 + (P.s > 0 ? 0 : 1.6))) : .5); });
    const k = q.trompa || 0; const pts = []; for (let i = 0; i <= 30; i++) { const s = i / 30; const ac = (1 - k) * s * 3.2 * Math.PI; const r = .09 * (1 - s * .75); const espiral = _V3(0, .02 - Math.sin(ac) * r, -.05 - (1 - Math.cos(ac)) * r * .2 - r * .0); const recta = _V3(0, -.02 - s * .05, -.04 - s * .62); pts.push(k > 0 ? espiral.clone().lerp(recta, ease(k)) : _V3(0, -.03 + Math.cos(s * 3.2 * Math.PI) * .07 * (1 - s * .7) - .07, -.07 - Math.sin(s * 3.2 * Math.PI) * .07 * (1 - s * .7))); }
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .012, 5, false); u.trompa.geometry.dispose(); u.trompa.geometry = tg; };
  u.pose(0); return g; }
// mariposa volando de frente (espécimen) que aletea y flota
export function mariposaVuela(p = {}) { const w = new THREE.Group(); const m = mariposaModel(p); m.scale.setScalar(p.escalaMarip || 1.25); w.add(m);
  w.userData.tick = t => { m.userData.pose(t, { alas: .15, aletea: p.vel || 11, amp: 1.15 }); m.position.y = (p.alzar || 0) + Math.sin(t * 2.2) * .15 + Math.sin(t * 11) * .03; m.rotation.z = Math.sin(t * 1.3) * .12; m.rotation.x = -.35 + Math.sin(t * 1.7) * .08; }; return w; }
// mariposa posada en una hoja grande, de lado: tamborilea la hoja con las patas delanteras (ondas + jugo verde que sube a los sensores de las patas que se encienden); con `pone` (s) dobla el abdomen y deja un huevo
export function mariposaPatas(p = {}) { const w = new THREE.Group(); const hj = hojaGrande({ largo: 4.2, ancho: 1.9, curva: .25 }); hj.rotation.set(0, Math.PI / 2 + .15, 0); hj.position.set(0, -.62, .9); w.add(hj);
  const o1 = new THREE.Group(); o1.rotation.y = -Math.PI / 2 + (p.vista ?? .55); w.add(o1); const o2 = new THREE.Group(); o2.rotation.x = -Math.PI / 2; o1.add(o2); const m = mariposaModel(p); o2.add(m); const S = p.escalaMarip || 1.9; o1.scale.setScalar(S); o1.position.y = -.62 + .34 * S;
  const ondas = []; for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 32), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; w.add(r); ondas.push(r); }
  const jugo = []; for (let i = 0; i < 18; i++) { const s = glow(i % 2 ? '#8dff7a' : '#d6ff6a', .14, 0); w.add(s); jugo.push({ s, i }); }
  const huevo = mesh(new THREE.SphereGeometry(.11, 16, 12), new THREE.MeshPhysicalMaterial({ color: col('#f3eccf'), roughness: .3, clearcoat: .8, envMap: ENV })); huevo.scale.y = 1.25; huevo.visible = false; w.add(huevo); const hg = glow(PAL.acento, .7, 0); w.add(hg);
  const tT = p.tamborilea ?? .4; const v = new THREE.Vector3();
  w.userData.tick = t => { const toca = t > tT ? 1 : 0; const kp = p.pone != null ? win(t, p.pone, p.pone + .5) : 0; const vuelve = p.pone != null ? win(t, p.pone + .9, p.pone + 1.3) : 0;
    m.userData.pose(t, { alas: 1.32, aletea: 2.2, amp: .12, toca: toca * (1 - kp), sensor: toca ? clamp((t - tT) * 1.5) : 0, dobla: kp * (1 - vuelve) });
    m.updateMatrixWorld(true); const pie = m.userData.patas[0]; v.copy(pie.pie); m.localToWorld(v); w.worldToLocal(v);
    ondas.forEach((r, i) => { const ph = ((t - tT) * 1.3 + i / 3) % 1; r.position.set(v.x, -.6, v.z); r.scale.setScalar(.05 + ph * .45); r.material.opacity = toca && kp < .5 ? .6 * (1 - ph) : 0; });
    jugo.forEach(o => { const ph = ((t - tT) * .9 + o.i / 18) % 1; o.s.position.set(v.x + Math.sin(o.i * 2.1) * .25 * (1 - ph), -.58 + ph * (v.y + .58), v.z + Math.cos(o.i * 1.7) * .25 * (1 - ph)); o.s.material.opacity = toca ? .85 * Math.sin(ph * Math.PI) : 0; });
    if (p.pone != null) { const a = m.userData.abd[6]; a.getWorldPosition(v); w.worldToLocal(v); huevo.visible = t > p.pone + .45; huevo.position.set(v.x, -.52, v.z); huevo.scale.setScalar(back(win(t, p.pone + .45, p.pone + .75))); huevo.scale.y *= 1.25; hg.position.copy(huevo.position); hg.material.opacity = huevo.visible ? .45 + .25 * Math.sin(t * 5) : 0; } };
  return w; }
// mariposa en una flor: la trompa enrollada se estira como un pitillo hasta el néctar (que brilla)
export function mariposaLengua(p = {}) { const w = new THREE.Group(); const fl = new THREE.Group(); fl.position.y = -1.2; w.add(fl); fl.add(mesh(new THREE.CylinderGeometry(.05, .07, 2.4, 10), M.std('#3f7f2a', .6), 0, -1.0, 0));
  const pet = new THREE.MeshPhysicalMaterial({ color: col(p.colorFlor || '#ff5fa2'), roughness: .5, sheen: 1, sheenColor: col('#ffffff'), side: THREE.DoubleSide, envMap: ENV }); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; const pt = mesh(new THREE.SphereGeometry(.34, 16, 10), pet, Math.cos(a) * .45, .1, Math.sin(a) * .45); pt.scale.set(1, .12, .38); pt.rotation.y = -a; pt.rotation.z = .25; fl.add(pt); }
  const cen = mesh(new THREE.SphereGeometry(.28, 22, 16), M.std('#f6c21b', .6), 0, .22, 0); cen.scale.y = .55; fl.add(cen); const nec = glow('#ffe26a', 1.2, 0); nec.position.set(0, .35, 0); fl.add(nec);
  const o1 = new THREE.Group(); o1.rotation.y = -Math.PI / 2 + .55; w.add(o1); const o2 = new THREE.Group(); o2.rotation.x = -Math.PI / 2; o1.add(o2); const m = mariposaModel(p); o2.add(m); o1.scale.setScalar(p.escalaMarip || 1.9); o1.position.set(0, -.85 + .32 * 1.9, 0);
  m.position.y = -.42; const tE = p.estira ?? .6;
  w.userData.tick = t => { const k = ease(win(t, tE, tE + .9)); m.userData.pose(t, { alas: 1.3, aletea: 2.4, amp: .15, trompa: k }); nec.material.opacity = k > .9 ? .5 + .3 * Math.sin(t * 6) : 0; fl.rotation.y = Math.sin(t * .5) * .05; }; return w; }
// escamas del ala de cerca: cientos de escamitas como tejas de un techo (InstancedMesh) con un brillo que las recorre
export function alaEscamas(p = {}) { const w = new THREE.Group(); const C = MARIP[p.alaTipo] || MARIP.azul; const NX = 13, NY = 12, n = NX * NY;
  const txE = canvasTex(128, 128, (c, w_, h_) => { const r = c.createRadialGradient(64, 50, 6, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(.7, '#d8d8d8'); r.addColorStop(.93, '#5a5a5a'); r.addColorStop(1, '#2a2a2a'); c.fillStyle = r; c.fillRect(0, 0, w_, h_); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(20 + i * 15, 10); c.lineTo(20 + i * 15, 118); c.stroke(); } });
  const geo = new THREE.CircleGeometry(.26, 20); geo.scale(1, 1.45, 1); const inst = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ map: txE, roughness: .4, iridescence: .4, iridescenceIOR: 1.6, envMap: ENV, envMapIntensity: .6, side: THREE.DoubleSide, emissive: col('#ffffff'), emissiveMap: txE, emissiveIntensity: .04 }), n); inst.position.y = .55 + (p.alzar || 0); w.add(inst);
  const d = new THREE.Object3D(); const c1 = col(C.a), c2 = col(C.b), cb = col(C.borde), tmp = new THREE.Color(); let i = 0;
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { d.position.set((x - NX / 2) * .4 + (y % 2) * .2, (y - NY / 2) * .3, y * .012); d.rotation.set(-.3, 0, Math.sin(x * 1.7 + y) * .06); d.updateMatrix(); inst.setMatrixAt(i, d.matrix); const k = (x + y * .6) / (NX + NY * .6); tmp.copy(c1).lerp(c2, (Math.sin(k * 3) * .5 + .5) * .7).multiplyScalar(.85); if (x > NX - 3 + Math.sin(y) * 1.2) tmp.copy(cb); if ((x * 3 + y * 5) % 17 === 0) tmp.set('#ffffff'); inst.setColorAt(i, tmp); i++; }
  inst.instanceColor.needsUpdate = true; w.rotation.set(-.15, .35, .08); w.scale.setScalar(p.escalaEscamas || .55);
  const brillo = glow('#ffffff', 1.8, 0); w.add(brillo);
  w.userData.tick = t => { const ph = (t * .35) % 1; brillo.position.set(-2.6 + ph * 5.2, .55 + (p.alzar || 0) + Math.sin(ph * 6) * .6, .2); brillo.material.opacity = .45 * Math.sin(ph * Math.PI); inst.material.iridescenceIOR = 1.6 + .15 * Math.sin(t * 1.5); }; return w; }
// muchas mariposas de colores volando alrededor (Colombia)
export function mariposasMuchas(p = {}) { const w = new THREE.Group(); const tipos = ['azul', 'naranja', 'amarilla', 'verde']; const ms = []; for (let i = 0; i < (p.n || 14); i++) { const m = mariposaModel({ tipo: tipos[i % 4] }); m.scale.setScalar(.42 + (i % 3) * .1); w.add(m); ms.push({ m, i }); }
  w.userData.tick = t => ms.forEach(({ m, i }) => { const a = t * (.35 + (i % 4) * .07) + i * 1.9; m.position.set(Math.cos(a) * (1.4 + (i % 3) * .55), Math.sin(a * 1.6 + i) * 1.0 + (i % 5 - 2) * .35, Math.sin(a) * 1.2 - .3); m.rotation.set(-.6 + Math.sin(t + i) * .2, 0, Math.sin(a) * .5); m.userData.pose(t + i, { alas: .1, aletea: 10 + (i % 3) * 2, amp: 1.2 }); }); return w; }
Object.assign(OBJETOS, { mariposa: p => mariposaVuela(p), mariposaNaranja: p => mariposaVuela({ tipo: 'naranja', ...p }), mariposaPatas: p => mariposaPatas(p), mariposaHuevo: p => mariposaPatas({ pone: 1.0, tamborilea: .2, ...p }), mariposaLengua: p => mariposaLengua(p), alaEscamas: p => alaEscamas(p), mariposas: p => mariposasMuchas(p) });
const _sfxMarip = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (['mariposa', 'mariposaNaranja', 'mariposas'].includes(o)) e.push({ t: st + .1, tipo: 'alas', d: d - .3 }); if (['mariposaPatas', 'mariposaHuevo'].includes(o)) e.push({ t: st + (p.tamborilea ?? (o === 'mariposaHuevo' ? .2 : .4)), tipo: 'teclas', d: 1.0 }); if (o === 'mariposaHuevo' || (o === 'mariposaPatas' && p.pone != null)) e.push({ t: st + (p.pone ?? 1.0) + .5, tipo: 'pop' }); if (o === 'mariposaLengua') e.push({ t: st + (p.estira ?? .6), tipo: 'whoosh' }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador', 'botones'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxMarip(st, d, p)]; });

// ======================= 2026-12-09: EXAMEN SORPRESA (plantilla nueva + cierre de promo) =======================
// p = {preguntas:[{q, r, ok, corrige}] (1–3), activa (índice que se responde y se califica EN VIVO en esta escena; las anteriores salen ya calificadas; sin poner = examen en blanco),
//      nombre ('Mi novio'), tema ('Su desodorante'), nota ('5.0': se encierra en rojo arriba a la derecha), tNota (fracción), persona {…} + accion (el alumno, detrás del pupitre),
//      heroe (frasco/aerosol/OBJETOS sobre el pupitre) + aroma, caja:true + tCaja (fracción: cae la caja de envío al pupitre, se abre y salta el frasco = cierre), sticker, stickerY, stickerT, titulo}
// Salón de clase de día (pared con tablero de corcho, ventana con cielo), pupitre de madera con la hoja de EXAMEN: preguntas impresas, respuesta escrita a mano en vivo (tinta azul)
// y un ESFERO ROJO 3D que sigue la letra, marca ✓ o ✗ con trazo que se dibuja y escribe la corrección; la nota se encierra en un círculo rojo con golpe de cámara.
def('examen', (p) => {
  const E = estudio({ bg: '#e9dcc6', fogNear: 20, fogFar: 46, halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.visible = false;
  const piso = mesh(new THREE.PlaneGeometry(40, 40), M.std('#b88b5e', .7)); piso.rotation.x = -Math.PI / 2; sc.add(piso);
  sc.add(mesh(new THREE.PlaneGeometry(40, 16), M.std(p.colorPared || '#f1e3c8', .95), 0, 7, -4)); sc.add(mesh(new THREE.BoxGeometry(40, 1.1, .08), M.std('#7fa48a', .8), 0, .55, -3.95));
  const corcho = canvasTex(512, 320, (c, w, h) => { c.fillStyle = '#c99a62'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? 'rgba(120,80,40,.35)' : 'rgba(240,200,150,.3)'; c.fillRect((i * 97) % w, (i * 53) % h, 3, 3); } [['#ffe066', 60, 50], ['#9ee6ff', 250, 70], ['#ffb3c7', 380, 150], ['#c6f5a6', 120, 190]].forEach(([cc, x, y]) => { c.fillStyle = cc; c.save(); c.translate(x, y); c.rotate((x % 7 - 3) * .03); c.fillRect(0, 0, 110, 90); c.restore(); c.fillStyle = '#d33'; c.beginPath(); c.arc(x + 55, y + 6, 7, 0, 7); c.fill(); }); });
  const tc = mesh(new THREE.PlaneGeometry(4.2, 2.6), new THREE.MeshStandardMaterial({ map: corcho, roughness: .9 }), -2.4, 4.4, -3.95); sc.add(tc); [[0, 1.35, 4.4, .12], [0, -1.35, 4.4, .12], [-2.15, 0, .12, 2.8], [2.15, 0, .12, 2.8]].forEach(([x, y, w, h]) => sc.add(mesh(new THREE.BoxGeometry(w, h, .1), M.std('#6b4a33', .6), -2.4 + x, 4.4 + y, -3.9)));
  const cielo = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc4f2'); gr.addColorStop(1, '#dff3fb'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.9)'; [[60, 70], [170, 120]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 22, 0, 7); c.arc(x + 24, y - 8, 26, 0, 7); c.arc(x + 50, y, 20, 0, 7); c.fill(); }); c.fillStyle = '#5fa85a'; c.fillRect(0, h * .82, w, h * .18); });
  const ven = mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: cielo, toneMapped: false }), 2.9, 4.4, -3.94); sc.add(ven); [[0, 1.3, 2.8, .12], [0, -1.3, 2.8, .12], [-1.3, 0, .12, 2.7], [1.3, 0, .12, 2.7], [0, 0, .08, 2.6]].forEach(([x, y, w, h]) => sc.add(mesh(new THREE.BoxGeometry(w, h, .1), M.std('#f7f3ea', .5), 2.9 + x, 4.4 + y, -3.9)));
  const luz = new THREE.PointLight(col('#fff3dc'), 16, 18, 1.5); luz.position.set(1.5, 5, 2.5); sc.add(luz);
  // pupitre
  const DY = 1.5; const madera = new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#a8743f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = i % 2 ? 'rgba(90,55,25,.35)' : 'rgba(230,180,120,.25)'; c.lineWidth = 2 + (i % 3); c.beginPath(); const y = (i * 37) % h; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * .02 + i) * 5); c.stroke(); } }), roughness: .55, envMap: ENV, envMapIntensity: .3 });
  sc.add(mesh(rbox(5.0, .14, 3.0, .04), madera, 0, DY, 0)); const met = M.std('#30343c', .35, .7); [[-2.3, -1.3], [2.3, -1.3], [-2.3, 1.3], [2.3, 1.3]].forEach(([x, z]) => sc.add(mesh(new THREE.CylinderGeometry(.05, .05, DY, 8), met, x, DY / 2, z)));
  // hoja de examen
  const PW = 2.55, PH = 3.3, CW = 1000, CH = 1294; const PR = p.preguntas || []; const act = p.activa ?? -1; const hayAct = act >= 0 && act < PR.length;
  const tiempos = { esc: 0, marca: 0, corr: 0, nota: 0, nom: 1 }; let pen = { x: CW * .5, y: CH * .5 };
  const lineaY = i => 470 + i * 270;
  const tx = canvasTex(CW, CH, (c, w, h, s = tiempos) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,140,220,.22)'; c.lineWidth = 2; for (let y = 300; y < h; y += 54) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = 'rgba(220,60,60,.35)'; c.beginPath(); c.moveTo(80, 0); c.lineTo(80, h); c.stroke();
    c.fillStyle = PAL.acento; c.fillRect(0, 0, w, 120); c.fillStyle = '#111'; c.font = '900 70px P'; c.textBaseline = 'middle'; c.fillText(p.encabezado || 'EXAMEN SORPRESA', 50, 64);
    c.font = '700 40px P'; c.fillStyle = '#333'; c.fillText('Nombre:', 110, 190); c.fillText('Tema:', 110, 252);
    const mano = (txt, x, y, k, color, fs = 62) => { c.font = `700 italic ${fs}px CG`; c.fillStyle = color; const n = Math.floor(txt.length * clamp(k) + .0001); const sub = txt.slice(0, n); c.fillText(sub, x, y); return x + c.measureText(sub).width; };
    mano(p.nombre || 'Mi novio', 290, 186, s.nom, '#1c3fae'); mano(p.tema || 'Su desodorante', 250, 248, s.nom, '#1c3fae');
    PR.forEach((Q, i) => { const y = lineaY(i); c.fillStyle = '#151515'; c.font = '700 52px P'; c.fillText(`${i + 1}. ${Q.q}`, 110, y);
      const kE = i < act ? 1 : (i === act ? s.esc : 0); const kM = i < act ? 1 : (i === act ? s.marca : 0); const kC = i < act ? 1 : (i === act ? s.corr : 0);
      if (kE > 0) { const xe = mano(Q.r || '', 140, y + 92, kE, '#1c3fae', 66); if (i === act && kE < 1) pen = { x: xe, y: y + 92 }; if (Q.ok === false && kM > 0) { c.strokeStyle = '#d42020'; c.lineWidth = 7; c.beginPath(); c.moveTo(134, y + 96); c.lineTo(134 + (xe - 134 + 10) * clamp(kM * 2), y + 86); c.stroke(); } }
      if (kM > 0) { c.strokeStyle = '#d42020'; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); const X = 860, Y = y + 60; if (Q.ok !== false) { const a = clamp(kM * 2), b = clamp(kM * 2 - 1); c.moveTo(X - 50, Y); c.lineTo(X - 50 + 35 * a, Y + 40 * a); if (b > 0) c.lineTo(X - 15 + 85 * b, Y + 40 - 100 * b); if (i === act && kM < 1) pen = { x: X - 15 + 85 * b, y: Y + 40 - 100 * b }; } else { const a = clamp(kM * 2), b = clamp(kM * 2 - 1); c.moveTo(X - 45, Y - 45); c.lineTo(X - 45 + 90 * a, Y - 45 + 90 * a); if (b > 0) { c.moveTo(X + 45, Y - 45); c.lineTo(X + 45 - 90 * b, Y - 45 + 90 * b); } if (i === act && kM < 1) pen = { x: X + 45 - 90 * b, y: Y - 45 + 90 * b }; } c.stroke(); }
      if (Q.corrige && kC > 0) { const xe = mano(Q.corrige, 140, y + 172, kC, '#d42020', 64); if (i === act && kC < 1) pen = { x: xe, y: y + 172 }; } });
    if (p.nota && s.nota > 0) { c.save(); c.translate(820, 215); c.rotate(-.12); c.font = '700 italic 150px CG'; c.fillStyle = '#d42020'; c.textAlign = 'center'; const k1 = clamp(s.nota * 2); c.globalAlpha = k1; c.fillText(p.nota, 0, 10); c.globalAlpha = 1; c.strokeStyle = '#d42020'; c.lineWidth = 10; c.beginPath(); c.ellipse(0, 0, 135, 95, 0, -1.9, -1.9 + Math.PI * 2.15 * clamp(s.nota * 2 - 1)); c.stroke(); c.restore(); if (s.nota >= 1) pen = { x: 820, y: 300 }; } });
  const hoja = new THREE.Group(); hoja.position.set(p.hojaX ?? 0, DY + .08, .15); hoja.rotation.set(-Math.PI / 2, 0, p.giroHoja ?? -.04); sc.add(hoja);
  const papel = mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: tx, roughness: .85, emissive: col('#ffffff'), emissiveMap: tx, emissiveIntensity: .18 })); hoja.add(papel);
  hoja.add(mesh(new THREE.PlaneGeometry(PW, PH), M.std('#e8e1d2', .9), .03, -.03, -.005));
  // esfero rojo
  const esf = new THREE.Group(); sc.add(esf); const cuer = mesh(new THREE.CylinderGeometry(.05, .05, .9, 14), M.std('#f4f4f2', .35), 0, .45, 0); esf.add(cuer); esf.add(mesh(new THREE.CylinderGeometry(.056, .056, .32, 14), M.std('#d42020', .35), 0, .8, 0)); const pun = mesh(new THREE.ConeGeometry(.05, .14, 14), M.std('#d42020', .3), 0, -.06, 0); pun.rotation.x = Math.PI; esf.add(pun); esf.add(mesh(new THREE.BoxGeometry(.02, .3, .05), M.std('#d42020', .3), .06, .75, 0));
  let pe = null; if (p.persona) { pe = persona(p.persona); pe.position.set(p.personaX ?? .75, -.2, -2.6); pe.rotation.y = -.15; pe.scale.setScalar(.88); sc.add(pe); }
  let H = null; if (p.heroe) { H = crearHeroe(p.heroe, p); const w = new THREE.Group(); w.add(H.obj); if (OBJETOS[p.heroe]) H.obj.position.y = .9; w.position.set(-.95, DY + .07, -1.35); w.scale.setScalar(.3); w.rotation.y = .35; sc.add(w); H.w = w; }
  let cj = null, fr = null; const chis = chispasN(sc, 20); if (p.caja) { cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.48); cj.rotation.y = .35; sc.add(cj); fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.4); sc.add(fr); }
  const conf = p.nota ? confeti(sc, 50) : null;
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) tit.style.width = '960px'; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1250, cls: 'grande', rot: -6 }) : null;
  const v = new THREE.Vector3();
  return { sc, cam, cp, upd(t, d) { E.tick(t); const a0 = d * (p.tEsc ?? .08), a1 = d * (p.finEsc ?? .42), m0 = d * (p.tMarca ?? .5), c0 = m0 + .55, c1 = c0 + d * .22; const tn = d * (p.tNota ?? .12);
    const s = { nom: act < 0 && !p.nota ? win(t, .1, .9) : 1, esc: win(t, a0, a1), marca: win(t, m0, m0 + .45), corr: win(t, c0, c1), nota: p.nota ? win(t, tn, tn + .8) : 0 }; redraw(tx, s);
    const escribe = (hayAct && t > a0 && t < c1 + .1) || (p.nota && t > tn && t < tn + .85) || (act < 0 && !p.nota && t < 1);
    const lx = (pen.x / CW - .5) * PW, ly = (.5 - pen.y / CH) * PH; v.set(lx, ly, 0); hoja.localToWorld(v); const ag = escribe ? Math.sin(t * 34) * .025 : 0;
    esf.position.set(v.x + .05 + ag, v.y + (escribe ? .02 : .35) + Math.abs(Math.sin(t * 28)) * (escribe ? .02 : 0), v.z + ag * .5); esf.rotation.set(-.35, 0, -.5); esf.visible = (hayAct || p.nota || t < 1.2);
    if (pe) animPersona(pe, t, { accion: p.accion || 'pensar', k: eout(win(t, 0, .5)), hablar: p.hablar ?? .4 }); if (H) H.anim(t, d);
    if (conf) animConfeti(conf, tn + .7, t, .3, 1.2, 4.6);
    if (cj) { const t0 = d * (p.tCaja ?? .32); const k = win(t, t0, t0 + .45); cj.visible = t > t0; const bote = k >= 1 ? Math.abs(Math.sin((t - t0 - .45) * 10)) * .1 * Math.exp(-(t - t0 - .45) * 4) : 0; cj.position.set(-.85, DY + .07 + lerp(5, 0, k * k) + bote, -1.45);
      const ka = ease(win(t, t0 + .75, t0 + 1.15)); cj.userData.cinta.scale.x = 1 - ka; cj.userData.cinta2.scale.y = Math.max(.001, 1 - ka); cj.userData.abrir(ka); const kf = win(t, t0 + 1.0, t0 + 1.5); fr.visible = kf > 0; fr.position.set(-.85 + .05 * eout(kf), DY + .1 + lerp(.2, .95, back(kf)) + (kf >= 1 ? Math.abs(Math.sin((t - t0) * 5)) * .06 : 0), -1.45 + .3 * eout(kf)); fr.rotation.y = .4 + (1 - eout(kf)) * 3;
      animFrasco(fr, t, { expr: 'feliz', saluda: kf >= 1, brazosArriba: kf > 0 && kf < 1, hablar: 0 }); animChispas(chis, t0 + 1.0, t, -.8, DY + 1.1, -1.1); }
    const kN = p.nota ? win(t, tn + .75, tn + .95) : 0; const kMk = hayAct ? win(t, m0 + .35, m0 + .55) : 0;
    const z0 = p.camZ ?? 6.3; cam.position.set(Math.sin(t * .4) * .12, p.camY ?? 6.1, z0 - win(t, 0, d) * .4); cam.lookAt(p.mirarX ?? 0, DY + .55, p.mirarZ ?? -.8); if ((kN > 0 && kN < 1) || (kMk > 0 && kMk < 1)) { cam.position.x += Math.sin(t * 80) * .05; cam.position.y += Math.sin(t * 66) * .04; }
    if (tit) tit.style.opacity = win(t, .05, .35); if (st) st.set(win(t, p.stickerT ?? d * .74, (p.stickerT ?? d * .74) + .3)); } };
});
SFX.examen = (st, d, p) => { const e = []; const act = p.activa ?? -1; if (act >= 0 && act < (p.preguntas || []).length) { const a0 = d * (p.tEsc ?? .08), a1 = d * (p.finEsc ?? .42), m0 = d * (p.tMarca ?? .5); e.push({ t: st + a0, tipo: 'esfero', d: a1 - a0 }); e.push({ t: st + m0, tipo: 'esfero', d: .4 }); const Q = (p.preguntas || [])[act] || {}; e.push({ t: st + m0 + .42, tipo: Q.ok === false ? 'golpe' : 'ding' }); if (Q.corrige) e.push({ t: st + m0 + .55, tipo: 'esfero', d: d * .22 }); }
  else if (!p.nota && act < 0) e.push({ t: st + .1, tipo: 'esfero', d: .8 }); if (p.nota) { const tn = d * (p.tNota ?? .12); e.push({ t: st + tn, tipo: 'esfero', d: .8 }); e.push({ t: st + tn + .8, tipo: 'sello' }); e.push({ t: st + tn + .85, tipo: 'ding' }); }
  if (p.caja) { const t0 = d * (p.tCaja ?? .32); e.push({ t: st + t0, tipo: 'whoosh' }); e.push({ t: st + t0 + .45, tipo: 'golpe' }); e.push({ t: st + t0 + .75, tipo: 'cinta' }); e.push({ t: st + t0 + 1.0, tipo: 'pop' }); } if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .74), tipo: 'pop' }); return e; };
Object.assign(API, { buhoModel, buhoSolo, buhoOjos, buhoVuela, plumaBuho, ojoBola, ojoTubo, texPlumas, mariposaModel, mariposaVuela, mariposaPatas, mariposaLengua, alaEscamas, mariposasMuchas, texAla }); // (2026-12-09)

// ================= 2026-12-10: CHIGÜIRO 3D (11.º animal), TUCÁN 3D (12.º animal) y plantilla JUICIO =================
// texto 3D en un plano (canvas): etiquetas que viven en la escena (siguen a la cámara sin corrimiento)
export function textoPlano(txt, o = {}) { const fs = o.fs || 96, pad = 34; const cv = document.createElement('canvas').getContext('2d'); cv.font = `900 ${fs}px P`; const w = Math.ceil(cv.measureText(txt).width) + pad * 2, h = fs + pad * 1.6;
  const tx = canvasTex(w, h, (c, W_, H_) => { c.fillStyle = o.fondo || PAL.acento; rr(c, 4, 4, W_ - 8, H_ - 8, 26); c.fill(); if (o.borde !== false) { c.strokeStyle = '#ffffff'; c.lineWidth = 7; rr(c, 4, 4, W_ - 8, H_ - 8, 26); c.stroke(); } c.fillStyle = o.color || '#101410'; c.font = `900 ${fs}px P`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W_ / 2, H_ / 2 + 4); });
  const alto = o.alto || .34; const m = new THREE.Mesh(new THREE.PlaneGeometry(alto * w / h, alto), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 6; return m; }
function texPelajeChig() { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#8b5e3c'; c.fillRect(0, 0, w, h); let s = 11; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, L = 8 + r() * 14; c.strokeStyle = ['rgba(60,36,20,.55)', 'rgba(170,120,80,.45)', 'rgba(110,72,44,.6)'][i % 3]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 4, y + L); c.stroke(); } }); }
// CHIGÜIRO (capibara): de perfil mirando a +x. Ojos, oídos y nariz ARRIBA de la cabeza (u.marcas). pose(t, {camina, nada, mastica})
export function chiguiroModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const tx = texPelajeChig(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  const pel = new THREE.MeshStandardMaterial({ map: tx, color: col('#c08a5f'), roughness: .95, envMap: ENV, envMapIntensity: .3 }); const osc = M.std('#3a2618', .8); const negro = M.std('#0c0a09', .25);
  const cuerpo = mesh(new THREE.SphereGeometry(1, 36, 26), pel); cuerpo.scale.set(1.18, .74, .7); cuerpo.position.y = 1.05; g.add(cuerpo);
  const lomo = mesh(new THREE.SphereGeometry(.8, 28, 20), pel, -.45, 1.22, 0); lomo.scale.set(1, .82, .84); g.add(lomo);
  const cab = new THREE.Group(); cab.position.set(1.08, 1.42, 0); g.add(cab); u.cab = cab;
  const cr = mesh(new THREE.SphereGeometry(.5, 30, 22), pel, 0, 0, 0); cr.scale.set(1.05, .92, .82); cab.add(cr);
  const hoc = mesh(new THREE.SphereGeometry(.44, 28, 20), pel, .55, -.12, 0); hoc.scale.set(1.05, .88, .78); cab.add(hoc); // hocico cuadrado
  const top = mesh(rbox(.95, .36, .62, .16), pel, .38, .14, 0); cab.add(top); // frente plana (cabeza "de caja")
  const narizP = mesh(new THREE.SphereGeometry(.2, 18, 14), osc, .93, .0, 0); narizP.scale.set(.5, .7, 1.05); cab.add(narizP);
  const fosas = []; [-1, 1].forEach(s => { const f = mesh(new THREE.SphereGeometry(.055, 10, 8), negro, .96, .13, s * .09); f.scale.set(.6, .5, 1.3); cab.add(f); fosas.push(f); });
  const mand = new THREE.Group(); mand.position.set(.35, -.32, 0); cab.add(mand); const mn = mesh(new THREE.SphereGeometry(.3, 20, 14), pel, .3, 0, 0); mn.scale.set(1.15, .5, .72); mand.add(mn); u.mand = mand;
  [-1, 1].forEach(s => cab.add(mesh(new THREE.BoxGeometry(.07, .16, .07), M.std('#f3ead8', .4), .98, -.25, s * .045)));
  const ojos = []; [-1, 1].forEach(s => { const e = mesh(new THREE.SphereGeometry(.09, 16, 12), negro, .2, .26, s * .34); cab.add(e); e.add(mesh(new THREE.SphereGeometry(.025, 8, 8), M.neon('#ffffff'), .04, .04, s * .06)); ojos.push(e); }); u.ojos = ojos;
  const orejas = []; [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(-.22, .4, s * .26); cab.add(pv); const ore = mesh(new THREE.SphereGeometry(.13, 16, 12), osc); ore.scale.set(.75, 1, .4); ore.position.y = .08; pv.add(ore); orejas.push(pv); }); u.orejas = orejas;
  // marcas (para los anillos de neón): posiciones locales en la cabeza
  u.marcas = { ojo: new THREE.Vector3(.2, .3, .36), oreja: new THREE.Vector3(-.22, .52, .28), nariz: new THREE.Vector3(.96, .16, .1) };
  const patas = []; [[.62, .3], [.62, -.3], [-.62, .3], [-.62, -.3]].forEach(([x, z], i) => { const pv = new THREE.Group(); pv.position.set(x, .72, z); g.add(pv); const L = mesh(new THREE.CylinderGeometry(.16, .13, .66, 14), pel, 0, -.33, 0); pv.add(L);
    const pie = new THREE.Group(); pie.position.set(.06, -.68, 0); pv.add(pie); for (let k = 0; k < (i < 2 ? 4 : 3); k++) { const d = mesh(new THREE.SphereGeometry(.06, 10, 8), osc, .1, 0, (k - (i < 2 ? 1.5 : 1)) * .075); d.scale.set(1.6, .7, 1); pie.add(d); } patas.push(pv); });
  u.patas = patas; u.cuerpo = cuerpo;
  u.pose = (t, q = {}) => { const cam_ = q.camina || 0, nd = q.nada || 0; patas.forEach((pv, i) => { const ph = (i === 0 || i === 3) ? 0 : Math.PI; pv.rotation.z = Math.sin(t * (6 + nd * 2) + ph) * (.35 * cam_ + .55 * nd); });
    g.children[0].position.y = 1.05 + Math.abs(Math.sin(t * 6)) * .03 * cam_; mand.rotation.z = -(q.mastica ? Math.max(0, Math.sin(t * 9)) * .16 : 0); cab.rotation.z = Math.sin(t * .8) * .04 + (q.alzaCab || 0); cab.rotation.y = Math.sin(t * .6) * .1;
    orejas.forEach((pv, i) => pv.rotation.x = (i ? 1 : -1) * Math.max(0, Math.sin(t * 2.3 + i * 1.7) - .85) * 2.2); const bl = Math.sin(t * 1.3) > .985 ? .15 : 1; ojos.forEach(e => e.scale.y = bl); };
  return g; }
function pastoLlano(g, n = 140, R = 3.2, color = '#5d8f3a') { const geo = new THREE.ConeGeometry(.035, 1, 4); geo.translate(0, .5, 0); const im = new THREE.InstancedMesh(geo, M.std(color, .8), n); const d = new THREE.Object3D(); let s = 9; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) { const a = r() * 7, rr_ = .6 + r() * R; d.position.set(Math.cos(a) * rr_, 0, Math.sin(a) * rr_ * .6); d.rotation.set((r() - .5) * .5, r() * 3, (r() - .5) * .5); d.scale.set(1, .25 + r() * .45, 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } g.add(im); return im; }
export function chiguiroSolo(p = {}) { const w = new THREE.Group(); const c = chiguiroModel(p); c.scale.setScalar(p.escalaChig || .62); c.position.y = -.1 + (p.alzar || 0); c.rotation.y = p.mira ?? -.55; w.add(c);
  if (p.pasto !== false) { const pg = new THREE.Group(); pg.position.y = -.1 + (p.alzar || 0); w.add(pg); pastoLlano(pg, 90, 1.8); }
  w.userData.tick = t => c.userData.pose(t, { mastica: p.mastica !== false, camina: p.camina || 0 }); return w; }
// chigüiro en el agua: se va hundiendo hasta que solo quedan afuera ojos, oídos y nariz; anillos de neón + etiquetas en cada uno
export function chiguiroAgua(p = {}) { const w0 = new THREE.Group(); const w = new THREE.Group(); w0.add(w); w.rotation.x = p.inclina ?? .42; w.position.y = -.3; const c = chiguiroModel(p); const S = p.escalaChig || 1.15; c.scale.setScalar(S); c.rotation.y = p.mira ?? -1.05; w.add(c);
  const ag = aguaOndas(3.4, p.colorAgua || '#1d5a52'); ag.position.y = .02; ag.children[0].material.opacity = .9; ag.children[0].material.envMapIntensity = .35; w.add(ag); const orilla = mesh(new THREE.TorusGeometry(3.45, .3, 8, 48), M.std('#3e5a2a', .95)); orilla.rotation.x = Math.PI / 2; w.add(orilla);
  const mk = []; const marcas = p.marcas !== false ? ['ojo', 'oreja', 'nariz'] : []; const nombres = { ojo: 'OJOS', oreja: 'OÍDOS', nariz: 'NARIZ' };
  marcas.forEach((k, i) => { const r = mesh(new THREE.TorusGeometry(.17, .025, 8, 30), M.neon(PAL.acento)); r.renderOrder = 5; w.add(r); const gl = glow(PAL.acento, .55, 0); w.add(gl); const tp = textoPlano(nombres[k], { alto: .26 }); w.add(tp); mk.push({ k, r, gl, tp, i }); });
  const v = new THREE.Vector3(); const t0 = p.sumerge ?? .2, D = p.durSumerge || 1.6;
  w.userData.tick = t => { const ks = ease(win(t, t0, t0 + D)); c.position.y = lerp(-.25, -1.36 * S, ks) + Math.sin(t * 1.6) * .03; c.position.x = -.35 + Math.sin(t * .5) * .12; c.userData.pose(t, { nada: .6 }); ag.userData.ondas(t, c.position.x + .3, .7, .5);
    mk.forEach(m => { const ka = back(win(t, t0 + D + .15 + m.i * .45, t0 + D + .55 + m.i * .45)); v.copy(c.userData.marcas[m.k]); c.userData.cab.localToWorld(v); w.worldToLocal(v); m.r.position.copy(v); m.r.lookAt(v.x, v.y + 5, v.z + 2.5); m.r.scale.setScalar(Math.max(.001, ka) * (1 + .12 * Math.sin(t * 5))); m.gl.position.copy(v); m.gl.material.opacity = .55 * clamp(ka);
      m.tp.position.set(v.x + [-.85, -.2, .75][m.i], v.y + .55 + m.i * .32, v.z + .2); m.tp.scale.setScalar(Math.max(.001, ka)); }); }; w0.userData.tick = w.userData.tick; return w0; }
// bajo el agua: se sumerge entero, suelta burbujas y un anillo de 60 puntos se llena (aguanta hasta 5 minutos)
export function chiguiroBucea(p = {}) { const w = new THREE.Group(); const fondo = mesh(new THREE.PlaneGeometry(16, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#7fd3c8'); gr.addColorStop(.25, '#2a8f8a'); gr.addColorStop(1, '#06313a'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false }), 0, .5, -3); w.add(fondo);
  const sup = mesh(new THREE.PlaneGeometry(16, .06), M.neon('#d8fff8'), 0, 3.05, -2.9); w.add(sup); const rayos = []; for (let i = 0; i < 6; i++) { const r = mesh(new THREE.PlaneGeometry(.5, 7), new THREE.MeshBasicMaterial({ color: col('#e9fffb'), transparent: true, opacity: .08, depthWrite: false, side: THREE.DoubleSide }), -3 + i * 1.2, 0, -2.5); r.rotation.z = .25; w.add(r); rayos.push(r); }
  const plantas = []; for (let i = 0; i < 9; i++) { const pl = mesh(new THREE.ConeGeometry(.08, 1.4 + (i % 3) * .5, 5), M.std(['#2f7a4a', '#3f9a5a', '#25603b'][i % 3], .8), -3.2 + i * .8, -1.7, -1.5 - (i % 2)); plantas.push(pl); w.add(pl); }
  const c = chiguiroModel(p); c.scale.setScalar(p.escalaChig || .8); c.rotation.y = -.35; c.position.set(-.5, -.4, 0); w.add(c); const bg = new THREE.Group(); w.add(bg); const bub = burbujas(bg, 12, .25);
  const N = 60, pts = []; for (let i = 0; i < N; i++) { const s = glow(PAL.acento, .2, 0); const a = Math.PI / 2 - i / N * Math.PI * 2; s.position.set(1.2 + Math.cos(a) * .85, 1.65 + Math.sin(a) * .85, .5); w.add(s); pts.push(s); }
  const tp = textoPlano(p.texto || '5 MIN', { alto: .42, fondo: '#ffffff' }); tp.position.set(1.2, 1.65, .55); w.add(tp);
  const v = new THREE.Vector3(); w.userData.tick = t => { c.userData.pose(t, { nada: 1 }); c.position.y = -.4 + Math.sin(t * 1.4) * .1; v.copy(c.userData.marcas.nariz); c.userData.cab.localToWorld(v); w.worldToLocal(v); bg.position.set(v.x, v.y + 2.05, v.z); bub(t * 1.6);
    const kk = win(t, .3, (p.dur || 3.2)); pts.forEach((s, i) => { const on = i / N < kk; s.material.opacity = on ? .95 : .15; s.scale.setScalar(on ? .22 : .14); }); rayos.forEach((r, i) => r.material.opacity = .05 + .05 * Math.sin(t * 1.3 + i)); plantas.forEach((pl, i) => pl.rotation.z = Math.sin(t * 1.2 + i) * .12); }; return w; }
// pata de cerca: dedos unidos por una membrana que brilla; rema en el agua
export function chiguiroPata(p = {}) { const w = new THREE.Group(); w.add(mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#5fc2b6'); gr.addColorStop(.3, '#1f7f7a'); gr.addColorStop(1, '#06313a'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false }), 0, .5, -3)); const g = new THREE.Group(); w.add(g); g.rotation.x = .2; g.scale.setScalar(1.25); const tx = texPelajeChig(); const pel = new THREE.MeshStandardMaterial({ map: tx, color: col('#e0a878'), roughness: .95 });
  const pierna = mesh(new THREE.CylinderGeometry(.42, .55, 1.3, 20), pel, 0, 1.1, 0); const pier2 = mesh(new THREE.SphereGeometry(.56, 20, 14), pel, 0, .5, 0); pier2.scale.y = .6; g.add(pier2); g.add(pierna); const palma = mesh(new THREE.SphereGeometry(.6, 24, 18), M.std('#4a3020', .75), 0, .35, .05); palma.scale.set(1.1, .55, .7); g.add(palma);
  const dedos = []; const N = 4; for (let i = 0; i < N; i++) { const a = (i - 1.5) * .28; const pv = new THREE.Group(); pv.position.set(Math.sin(a) * .5, .2, 0); pv.rotation.z = a; g.add(pv); const d = mesh(new THREE.CapsuleGeometry(.13, .7, 6, 12), M.std('#3e281a', .75), 0, -.42, 0); pv.add(d); const u_ = mesh(new THREE.ConeGeometry(.08, .2, 10), M.std('#1e1410', .4), 0, -.88, 0); u_.rotation.x = Math.PI; pv.add(u_); dedos.push(pv); }
  const memb = []; for (let i = 0; i < N - 1; i++) { const sh = new THREE.Shape(); sh.moveTo(-.04, .05); sh.lineTo(-.24, -.78); sh.quadraticCurveTo(0, -.6, .24, -.78); sh.lineTo(.04, .05); const m = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 3; m.material.emissiveIntensity = 0; m.position.set(Math.sin((i - 1) * .28) * .5, .2, .02); w.userData; g.add(m); memb.push(m); }
  const ag = { userData: { ondas() {} } }; const bb = new THREE.Group(); w.add(bb); const bub = burbujas(bb, 16, .9);
  const tp = textoPlano(p.texto || 'MEMBRANA', { alto: .34 }); w.add(tp); tp.position.set(1.0, -.75, .8);
  w.userData.tick = t => { g.rotation.x = .2 + Math.sin(t * 3) * .3; g.position.y = .1 + Math.sin(t * 3) * .1; const ab = .5 + .5 * Math.sin(t * 3); dedos.forEach((pv, i) => pv.rotation.z = (i - 1.5) * (.2 + .18 * ab)); memb.forEach((m, i) => { m.rotation.z = (i - 1) * (.2 + .18 * ab); m.scale.set(.9 + .5 * ab, 1, 1); m.material.opacity = .45 + .3 * (.5 + .5 * Math.sin(t * 4)); }); bub(t); ag.userData.ondas(t, 0, 0, .7); tp.scale.setScalar(back(win(t, .6, 1.1)) + .001); }; return w; }
// manada en la orilla de un caño de los Llanos al atardecer (cielo, sol, palmas)
export function chiguiroManada(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(22, 12), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#2b3f73'); gr.addColorStop(.5, '#f08a4b'); gr.addColorStop(.8, '#ffd27a'); gr.addColorStop(1, '#ffe7b0'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false }), 0, 3.6, -7); w.add(cielo);
  const sol = mesh(new THREE.CircleGeometry(.9, 32), M.neon('#fff1c4'), 2.2, 1.2, -6.9); w.add(sol); const gs = glow('#ffcf7a', 5, .5); gs.position.set(2.2, 1.2, -6.8); w.add(gs);
  const suelo = mesh(new THREE.PlaneGeometry(22, 14), M.std('#6f8f3c', .95)); suelo.rotation.x = -Math.PI / 2; suelo.position.z = -1; w.add(suelo); const cano = mesh(new THREE.PlaneGeometry(22, 2.2), new THREE.MeshPhysicalMaterial({ color: col('#5d8fa0'), roughness: .1, clearcoat: 1, envMap: ENV })); cano.rotation.x = -Math.PI / 2; cano.position.set(0, .02, -3.2); w.add(cano);
  for (let i = 0; i < 4; i++) { const pa = new THREE.Group(); pa.position.set(-5 + i * 3.3, 0, -5.2); w.add(pa); pa.add(mesh(new THREE.CylinderGeometry(.08, .12, 3.2, 8), M.std('#3a2a1a', .9), 0, 1.6, 0)); for (let k = 0; k < 7; k++) { const h = mesh(new THREE.ConeGeometry(.12, 1.5, 4), M.std('#1f3a22', .9), 0, 3.2, 0); h.rotation.z = Math.PI / 2 + .6; h.rotation.y = k / 7 * Math.PI * 2; h.position.y = 3.15; h.geometry.translate(0, .7, 0); pa.add(h); } }
  const pg = new THREE.Group(); w.add(pg); pastoLlano(pg, 220, 4.5, '#557f33');
  const n = p.n || 9, cs = []; let s = 21; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < n; i++) { const c = chiguiroModel({}); const sc_ = (i % 4 === 0 ? .3 : .42) * (.9 + r() * .2); c.scale.setScalar(sc_); c.position.set(-3 + (i % 5) * 1.5 + r() * .4, 0, -1.8 + Math.floor(i / 5) * 1.5 + r() * .3); c.rotation.y = (r() - .5) * 2.4; w.add(c); cs.push({ c, f: r() * 6, cam: i % 3 === 0 }); }
  w.userData.tick = t => cs.forEach((o, i) => { o.c.userData.pose(t + o.f, { mastica: !o.cam, camina: o.cam ? 1 : 0 }); if (o.cam) o.c.translateX(.004); }); return w; }
// nadando en la superficie visto bajo el agua: rema con las 4 patas (dedos con membrana: puntos de luz en cada pata)
export function chiguiroNada(p = {}) { const w = new THREE.Group(); w.add(mesh(new THREE.PlaneGeometry(16, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#9fe0f0'); gr.addColorStop(.22, '#9fe0f0'); gr.addColorStop(.23, '#3aa39b'); gr.addColorStop(1, '#073a42'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false }), 0, .5, -3));
  const sup = mesh(new THREE.PlaneGeometry(16, .05), M.neon('#e8fffb'), 0, 2.35, -2.9); w.add(sup); const c = chiguiroModel(p); c.scale.setScalar(p.escalaChig || .9); c.rotation.y = -.15; w.add(c); const bg = new THREE.Group(); w.add(bg); const bub = burbujas(bg, 14, 1.2);
  const luces = c.userData.patas.map(() => { const s = glow(PAL.acento, .5, 0); w.add(s); return s; }); const v = new THREE.Vector3();
  w.userData.tick = t => { c.userData.pose(t, { nada: 1.3 }); c.position.set(-.3 + Math.sin(t * .6) * .15, .7 + Math.sin(t * 2.2) * .05, 0); bg.position.set(c.position.x, 1.2, 0); bub(t);
    c.userData.patas.forEach((pv, i) => { v.set(.06, -.68, 0); pv.localToWorld(v); w.worldToLocal(v); luces[i].position.copy(v); luces[i].material.opacity = clamp(win(t, .5 + i * .15, .9 + i * .15)) * (.55 + .35 * Math.sin(t * 6 + i)); }); }; return w; }
Object.assign(OBJETOS, { chiguiroNada: p => chiguiroNada(p) });
Object.assign(OBJETOS, { chiguiro: p => chiguiroSolo(p), chiguiroSolo: p => chiguiroSolo(p), chiguiroAgua: p => chiguiroAgua(p), chiguiroBucea: p => chiguiroBucea(p), chiguiroPata: p => chiguiroPata(p), chiguiroManada: p => chiguiroManada(p) });

// ---------- TUCÁN (toco) ----------
const TERM = ['#120a3a', '#4b1fa0', '#d6336c', '#ff9f1c', '#fff7c2']; function termico(v) { v = clamp(v) * 4; const i = Math.min(3, Math.floor(v)), f = v - i; return col(TERM[i]).clone().lerp(col(TERM[i + 1]), f); }
function picoGeo(L = 1.55) { const geo = new THREE.CylinderGeometry(1, 1, 1, 26, 34, false); geo.rotateZ(-Math.PI / 2); const pos = geo.attributes.position; const cols = []; const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const k = v.x + .5; const h = .3 * Math.pow(1 - k, .75) + .025, wd = .19 * Math.pow(1 - k, .9) + .02; const cy = -.22 * k * k + .04 * Math.sin(k * Math.PI); const ny = v.y, nz = v.z;
    pos.setXYZ(i, k * L, cy + ny * h * (ny > 0 ? 1.08 : .92), nz * wd); let c = col('#ff5a00').clone(); if (ny > .7) c.lerp(col('#ffb300'), .6); if (k > .86) c = col('#141414'); if (k < .05) c = col('#1b1b1b'); if (Math.abs(ny) < .1 && k < .86) c.lerp(col('#c2300a'), .5); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals(); return geo; }
// mira a +x. pose(t, {duerme 0-1, termico 0-1 (colores de cámara térmica), calor 0-1 (el pico se calienta), mira})
export function tucanModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const mats = [];
  const reg = (m, base, temp) => { mats.push({ m, base: m.color.clone(), temp }); return m; };
  const negroM = reg(M.std('#121212', .45), 0, .25), blancoM = reg(M.std('#f6f1e2', .6), 0, .45), rojoM = reg(M.std('#d62828', .5), 0, .3), azulM = reg(M.std('#3a6fd8', .4), 0, .55), naranjaM = reg(M.std('#f4a12a', .45), 0, .6), patasM = reg(M.std('#4a6a9a', .5), 0, .3);
  const picoM = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .6, envMap: ENV, envMapIntensity: .35 }); const picoT = new THREE.MeshBasicMaterial({ color: col('#4b1fa0') });
  const cuerpo = new THREE.Group(); cuerpo.position.y = 1.0; g.add(cuerpo);
  const tor = mesh(new THREE.SphereGeometry(.62, 30, 22), negroM); tor.scale.set(.82, 1.12, .74); tor.rotation.z = -.32; cuerpo.add(tor);
  const gar = mesh(new THREE.SphereGeometry(.42, 24, 18), blancoM, .26, .42, 0); gar.scale.set(.6, .9, .72); cuerpo.add(gar);
  const cola = new THREE.Group(); cola.position.set(-.38, -.55, 0); cuerpo.add(cola); const cl = mesh(rbox(.24, 1.05, .2, .08), negroM, 0, -.48, 0); cola.add(cl); const sub = mesh(new THREE.SphereGeometry(.15, 14, 10), rojoM, .05, -.05, 0); cola.add(sub); u.cola = cola;
  [-1, 1].forEach(s => { const al = mesh(new THREE.SphereGeometry(.5, 22, 16), negroM, -.12, -.05, s * .36); al.scale.set(.95, 1.15, .3); al.rotation.z = -.35; cuerpo.add(al); });
  [-.12, .1].forEach((z, i) => { const pa = mesh(new THREE.CylinderGeometry(.045, .045, .38, 8), patasM, .05, -.72, z); cuerpo.add(pa); for (let k = 0; k < 2; k++) { const d = mesh(new THREE.CapsuleGeometry(.03, .14, 4, 8), patasM, .05 + (k ? .07 : -.07), -.93, z); d.rotation.z = Math.PI / 2; cuerpo.add(d); } });
  const cab = new THREE.Group(); cab.position.set(.18, .78, 0); cuerpo.add(cab); u.cab = cab; const cr = mesh(new THREE.SphereGeometry(.34, 26, 20), negroM); cr.scale.set(1.05, 1, .92); cab.add(cr);
  const cara = mesh(new THREE.SphereGeometry(.24, 20, 16), blancoM, .12, -.1, 0); cara.scale.set(.8, .9, 1.05); cab.add(cara);
  [-1, 1].forEach(s => { const pi = mesh(new THREE.CircleGeometry(.15, 20), naranjaM, .14, .06, s * .305); pi.rotation.y = s > 0 ? 0 : Math.PI; cab.add(pi); const an = mesh(new THREE.TorusGeometry(.085, .03, 8, 20), azulM, .14, .07, s * .31); an.rotation.y = s > 0 ? 0 : Math.PI; cab.add(an); const oj = mesh(new THREE.SphereGeometry(.055, 12, 10), M.std('#050505', .15), .14, .07, s * .3); cab.add(oj); oj.add(mesh(new THREE.SphereGeometry(.016, 6, 6), M.neon('#fff'), .02, .02, s * .04)); });
  const pico = mesh(picoGeo(), picoM, .26, .02, 0); cab.add(pico); u.pico = pico;
  // vasos sanguíneos del pico (se ensanchan y brillan con el calor)
  const vasos = []; const vm = new THREE.MeshBasicMaterial({ color: col('#ff3355'), transparent: true, opacity: 0 }); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const pts = []; for (let j = 0; j <= 16; j++) { const k = .04 + j / 16 * .8; const h = .3 * Math.pow(1 - k, .75) + .025, wd = .19 * Math.pow(1 - k, .9) + .02; const cy = -.22 * k * k + .04 * Math.sin(k * Math.PI); const yy = (-.55 + i * .17) + Math.sin(j * .9 + i) * .08; pts.push(new THREE.Vector3(k * 1.55, cy + yy * h, s * wd * Math.sqrt(Math.max(.05, 1 - yy * yy)) * 1.04)); }
    const tb = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, .018, 5), vm); pico.add(tb); vasos.push(tb); } u.vasos = vm;
  u.pose = (t, q = {}) => { const du = q.duerme || 0, te = q.termico || 0, ca = q.calor ?? 0;
    cab.rotation.y = lerp(Math.sin(t * .7) * .25 + (q.mira || 0), Math.PI * .92, ease(du)); cab.rotation.z = lerp(Math.sin(t * 1.1) * .06, .3, ease(du)); cab.position.set(lerp(.18, -.02, du), lerp(.78, .62, du), 0); cola.rotation.z = lerp(Math.sin(t * 1.7) * .05, 2.5, ease(win(du, .2, 1)));
    cuerpo.position.y = 1.0 + Math.sin(t * 2) * .015 * (1 - du); mats.forEach(o => o.m.color.copy(o.base).lerp(termico(o.temp * (1 - du * .3)), te)); picoT.color.copy(termico(.2 + .78 * ca)); pico.material = te > .5 ? picoT : picoM; vm.opacity = q.vasos ?? 0; };
  return g; }
export function tucanSolo(p = {}) { const w = new THREE.Group(); const b = tucanModel(p); b.scale.setScalar(p.escalaTucan || .9); b.position.set(-.35, -.2 + (p.alzar || 0), 0); b.rotation.y = p.mira ?? -.35; w.add(b);
  const ra = p.rama === false ? null : ramaBuho(); if (ra) { ra.position.set(0, -.25 + (p.alzar || 0) + .08, .1); ra.scale.setScalar(.95); w.add(ra); }
  w.userData.tick = t => b.userData.pose(t, { mira: Math.sin(t * .5) * .2 }); return w; }
// CÁMARA TÉRMICA: todo en colores de calor; el pico pasa de frío (morado) a caliente (amarillo) y suelta ondas de calor
export function tucanTermico(p = {}) { const w = new THREE.Group(); const fondo = mesh(new THREE.PlaneGeometry(14, 14), M.neon('#0b0620'), 0, 1, -2.5); w.add(fondo);
  const b = tucanModel(p); b.scale.setScalar(p.escalaTucan || .95); b.position.set(-.55, -.35 + (p.alzar || 0), 0); b.rotation.y = -.15; w.add(b); const ra = ramaBuho(); ra.position.set(-.2, -.2 + (p.alzar || 0), .1); ra.traverse(o => { if (o.material) o.material = M.neon('#24105e'); }); w.add(ra);
  const ondas = []; for (let i = 0; i < 22; i++) { const s = glow(i % 2 ? '#ffb347' : '#fff1a8', .3, 0); w.add(s); ondas.push({ s, i }); }
  const esc = []; if (p.texto !== false) for (let i = 0; i < 5; i++) { const q = mesh(new THREE.PlaneGeometry(.32, .22), M.neon(TERM[i]), 1.9, -.5 + i * .24, .5); w.add(q); esc.push(q); }
  const tp = p.texto === false ? null : textoPlano(p.texto || 'CÁMARA TÉRMICA', { alto: .28, fondo: '#ffffff' }); if (tp) { tp.position.set(0, 2.55, .3); w.add(tp); }
  const v = new THREE.Vector3(); const t0 = p.calienta ?? .5, D = p.durCalienta || 1.6;
  w.userData.tick = t => { const k = ease(win(t, t0, t0 + D)); const ca = p.frio ? .05 : (p.caliente ? 1 : k); b.userData.pose(t, { termico: 1, calor: ca, mira: .05 }); v.set(.85, -.02, 0); b.userData.pico.localToWorld(v); w.worldToLocal(v);
    ondas.forEach(o => { const ph = (t * .5 + o.i / 22) % 1; o.s.position.set(v.x - .55 + (o.i % 6) * .22 + Math.sin(ph * 9 + o.i) * .08, v.y + .1 + ph * 1.6, v.z + .2); o.s.material.opacity = .55 * ca * Math.sin(ph * Math.PI); }); }; return w; }
export const tucanFrio = p => tucanTermico({ ...p, frio: true, texto: false }), tucanCalor = p => tucanTermico({ ...p, caliente: true, texto: false });
// pico de cerca: los vasos sanguíneos se ensanchan y brillan (radiador)
export function tucanPico(p = {}) { const w = new THREE.Group(); const b = tucanModel(p); b.scale.setScalar(p.escalaTucan || 1.55); b.position.set(-1.25, -1.95 + (p.alzar || 0), 0); b.rotation.y = -.1; w.add(b);
  const ondas = []; for (let i = 0; i < 26; i++) { const s = glow(i % 2 ? '#ff8a5b' : '#ffd36e', .34, 0); w.add(s); ondas.push({ s, i }); } const v = new THREE.Vector3(); const t0 = p.abre ?? .4;
  w.userData.tick = t => { const k = ease(win(t, t0, t0 + 1.4)); b.userData.pose(t, { vasos: .25 + .7 * k * (.8 + .2 * Math.sin(t * 6)), mira: .03 }); b.userData.vasos.color.setHSL(.98, 1, .45 + .15 * k); v.set(.75, .05, 0); b.userData.pico.localToWorld(v); w.worldToLocal(v);
    ondas.forEach(o => { const ph = (t * .45 + o.i / 26) % 1; o.s.position.set(v.x - 1.0 + (o.i % 7) * .32 + Math.sin(ph * 8 + o.i) * .1, v.y + .3 + ph * 1.8, v.z + .3); o.s.material.opacity = .5 * k * Math.sin(ph * Math.PI); }); }; return w; }
// a dormir: gira la cabeza, acuesta el pico sobre la espalda y dobla la cola encima; luna y "z"
export function tucanDuerme(p = {}) { const w = new THREE.Group(); const luna = mesh(new THREE.CircleGeometry(.7, 32), M.neon('#fff3d0'), 1.5, 2.2, -2.5); w.add(luna); const gl = glow('#fff3d0', 3.5, .35); gl.position.set(1.5, 2.2, -2.4); w.add(gl);
  const b = tucanModel(p); b.scale.setScalar(p.escalaTucan || .95); b.position.set(-.2, -.25 + (p.alzar || 0), 0); b.rotation.y = -.45; w.add(b); const ra = ramaBuho(); ra.position.set(0, -.2 + (p.alzar || 0), .1); w.add(ra);
  const zs = []; for (let i = 0; i < 3; i++) { const z = textoPlano('z', { alto: .3 - i * .04, fondo: 'rgba(255,255,255,.9)', borde: false }); w.add(z); zs.push(z); } const t0 = p.duerme ?? .5;
  w.userData.tick = t => { const k = win(t, t0, t0 + 1.6); b.userData.pose(t, { duerme: k }); zs.forEach((z, i) => { const ph = ((t - t0 - 1.6) * .45 + i / 3) % 1; const on = t > t0 + 1.6; z.position.set(.4 + ph * .5, 1.5 + ph * 1.1, .3); z.material.opacity = on ? Math.sin(ph * Math.PI) : 0; }); }; return w; }
Object.assign(OBJETOS, { tucan: p => tucanSolo(p), tucanSolo: p => tucanSolo(p), tucanTermico: p => tucanTermico(p), tucanFrio: p => tucanFrio(p), tucanCalor: p => tucanCalor(p), tucanPico: p => tucanPico(p), tucanDuerme: p => tucanDuerme(p) });
const _sfxAnim1210 = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (o === 'chiguiroAgua') e.push({ t: st + (p.sumerge ?? .2) + .2, tipo: 'splash' }); if (o === 'chiguiroBucea' || o === 'chiguiroPata' || o === 'chiguiroNada') e.push({ t: st + .2, tipo: 'burbujas', d: d - .4 }); if (['tucan', 'tucanSolo'].includes(o) || p.objeto === 'tucanSolo') e.push({ t: st + .3, tipo: 'graznido' }); if (o === 'tucanTermico' || o === 'tucanPico') e.push({ t: st + (p.calienta ?? p.abre ?? .5), tipo: 'whoosh' }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxAnim1210(st, d, p)]; });

// ---------- plantilla JUICIO (formato "mi novio en juicio") ----------
// {modo:'acusado'|'prueba'|'sentencia', persona (acusado), juez {persona}, prueba {heroe, n, texto}, sentencia ('UN FRASCO|PARA CADA UNO'), golpe (fracción del mazo), caja:true + tCaja, aroma, cartel ('ACUSADO'), sticker, stickerY, stickerT, titulo}
function texMaderaJ(c1 = '#5b3a24', c2 = '#3f2716') { const t = canvasTex(512, 512, (c, w, h) => { c.fillStyle = c1; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? c1 : c2; c.globalAlpha = .35; c.fillRect(i * 64, 0, 64, h); c.globalAlpha = 1; c.strokeStyle = 'rgba(20,10,5,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); }
  for (let i = 0; i < 90; i++) { c.strokeStyle = i % 2 ? 'rgba(25,14,6,.25)' : 'rgba(200,150,100,.12)'; c.lineWidth = 1.5; const x = (i * 41) % w; c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= h; y += 32) c.lineTo(x + Math.sin(y * .03 + i) * 4, y); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function texBalanza() { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#e8b84a'; c.beginPath(); c.arc(256, 256, 240, 0, 7); c.fill(); c.fillStyle = '#3f2716'; c.beginPath(); c.arc(256, 256, 214, 0, 7); c.fill(); c.strokeStyle = '#e8b84a'; c.fillStyle = '#e8b84a'; c.lineWidth = 16; c.lineCap = 'round';
  c.beginPath(); c.moveTo(256, 110); c.lineTo(256, 390); c.moveTo(150, 170); c.lineTo(362, 170); c.moveTo(190, 400); c.lineTo(322, 400); c.stroke(); [150, 362].forEach(x => { c.lineWidth = 6; c.beginPath(); c.moveTo(x, 170); c.lineTo(x - 50, 280); c.moveTo(x, 170); c.lineTo(x + 50, 280); c.stroke(); c.beginPath(); c.ellipse(x, 282, 62, 18, 0, 0, Math.PI); c.fill(); }); c.beginPath(); c.arc(256, 104, 16, 0, 7); c.fill(); }); }
function mazoJuez() { const g = new THREE.Group(); const mad = M.std('#6b3f20', .35); const cab = mesh(new THREE.CylinderGeometry(.13, .13, .5, 20), mad); cab.rotation.x = Math.PI / 2; g.add(cab); [-1, 1].forEach(s => { const b = mesh(new THREE.CylinderGeometry(.14, .14, .05, 20), M.oro()); b.rotation.x = Math.PI / 2; b.position.z = s * .17; g.add(b); });
  const mango = mesh(new THREE.CylinderGeometry(.04, .05, .9, 12), mad, .0, -.45, 0); g.add(mango); return g; }
def('juicio', (p) => {
  const E = estudio({ bg: '#2a1a10', fogNear: 18, fogFar: 40, halo: PAL.acento }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.visible = false; const modo = p.modo || 'acusado';
  const piso = mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7a1f24'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,.12)' : 'rgba(255,200,200,.06)'; c.fillRect((i * 37) % w, (i * 71) % h, 3, 3); } }), roughness: .95 })); piso.rotation.x = -Math.PI / 2; sc.add(piso);
  const tm = texMaderaJ(); tm.repeat.set(5, 2); const pared = mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ map: tm, roughness: .7, envMap: ENV, envMapIntensity: .3 }), 0, 7, -5); sc.add(pared);
  sc.add(mesh(new THREE.BoxGeometry(30, .2, .2), M.std('#2a180c', .5), 0, 2.3, -4.9)); const em = mesh(new THREE.CircleGeometry(1.15, 48), new THREE.MeshStandardMaterial({ map: texBalanza(), roughness: .4, metalness: .3, envMap: ENV }), 0, 6.3, -4.9); sc.add(em);
  [-1, 1].forEach(s => { const ban = mesh(new THREE.PlaneGeometry(1.1, 3.4), M.std(s < 0 ? '#1d4e89' : PAL.acento, .8), s * 3.1, 5.8, -4.85); sc.add(ban); sc.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.4, 8), M.oro(), s * 3.1, 7.55, -4.8)).children; });
  const luz = new THREE.PointLight(col('#ffe2b8'), 22, 22, 1.4); luz.position.set(0, 7, 3); sc.add(luz); const luz2 = new THREE.SpotLight(col('#fff1d6'), 40, 20, .5, .6, 1); luz2.position.set(0, 9, 4); sc.add(luz2); sc.add(luz2.target);
  // estrado del juez
  const tmB = texMaderaJ('#7a4b2c', '#5a3520'); tmB.repeat.set(2, 1); const madB = new THREE.MeshStandardMaterial({ map: tmB, roughness: .5, envMap: ENV, envMapIntensity: .4 });
  const juez = persona(p.juez || { tono: 1, peinado: 'calvo', barba: true, ropa: '#16161b', pelo: '#d6d6d6', gafas: true }); juez.position.set(0, 1.05, -3.4); juez.scale.setScalar(.92); sc.add(juez);
  const banco = mesh(rbox(4.6, 2.3, 1.3, .06), madB, 0, 1.15, -2.55); sc.add(banco); sc.add(mesh(rbox(4.9, .14, 1.6, .04), M.std('#3f2716', .4), 0, 2.33, -2.55));
  const placa = mesh(new THREE.PlaneGeometry(1.5, .42), new THREE.MeshBasicMaterial({ map: canvasTex(512, 144, (c, w, h) => { c.fillStyle = '#e8b84a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a180c'; c.font = '900 92px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.placa || 'JUEZ', w / 2, h / 2 + 6); }), toneMapped: false }), 0, 1.55, -1.89); sc.add(placa);
  const bloque = mesh(new THREE.CylinderGeometry(.22, .25, .1, 24), M.std('#4a2a16', .4), 1.25, 2.45, -2.25); sc.add(bloque); const mazo = mazoJuez(); sc.add(mazo);
  // estrado del acusado (izquierda) y mesa de pruebas (derecha)
  const ac = persona(p.persona || { tono: 2, peinado: 'corto', barba: true, ropa: '#1d4e89' }); ac.scale.setScalar(.86); ac.position.set(-1.45, 0, -.4); ac.rotation.y = .35; sc.add(ac);
  const box = mesh(rbox(1.9, 1.25, 1.0, .05), madB, -1.45, .62, .45); sc.add(box); sc.add(mesh(new THREE.BoxGeometry(2.0, .08, 1.1), M.std('#3f2716', .4), -1.45, 1.27, .45));
  const cartel = textoPlano(p.cartel || 'ACUSADO', { alto: .36, fondo: '#ffffff' }); cartel.position.set(-1.45, .75, .97); sc.add(cartel);
  const mesa = mesh(rbox(1.8, .12, 1.2, .04), madB, 1.35, 1.05, .6); sc.add(mesa); [[-.8, -.5], [.8, -.5], [-.8, .5], [.8, .5]].forEach(([x, z]) => sc.add(mesh(new THREE.CylinderGeometry(.05, .05, 1.0, 8), M.std('#3f2716', .5), 1.35 + x, .5, .6 + z)));
  let H = null, bolsa = null, tag = null; const PR = p.prueba; if (PR && PR.heroe) { H = crearHeroe(PR.heroe, { ...p, ...PR }); const w = new THREE.Group(); w.add(H.obj); if (OBJETOS[PR.heroe]) H.obj.position.y = .2; w.scale.setScalar(PR.escala || .42); H.w = w;
    bolsa = new THREE.Group(); bolsa.add(w); const bm = new THREE.MeshPhysicalMaterial({ color: col('#eaf6ff'), roughness: .15, transparent: true, opacity: .22, clearcoat: 1, envMap: ENV, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }); const bb = mesh(rbox(1.25, 1.35, .7, .12), bm, 0, .55, 0); bb.castShadow = false; bolsa.add(bb);
    bolsa.add(mesh(new THREE.BoxGeometry(1.27, .1, .72), M.std('#d62828', .5), 0, 1.2, 0)); tag = textoPlano(`PRUEBA #${PR.n || 1}`, { alto: .24, fondo: '#d62828', color: '#ffffff' }); tag.position.set(0, 1.45, .4); bolsa.add(tag); bolsa.position.set(1.35, 1.12, .6); bolsa.rotation.y = -.25; sc.add(bolsa); }
  // sentencia: tarjeta que sube del estrado y se escribe en vivo
  let sent = null, stx = null; const ST = (p.sentencia || '').split('|'); if (p.sentencia) { stx = canvasTex(1000, 560, (c, w, h, k = 0) => { c.fillStyle = '#fffdf6'; rr(c, 6, 6, w - 12, h - 12, 30); c.fill(); c.strokeStyle = PAL.acento; c.lineWidth = 12; rr(c, 6, 6, w - 12, h - 12, 30); c.stroke(); c.fillStyle = '#d62828'; c.font = '900 72px P'; c.textAlign = 'center'; c.fillText('SENTENCIA', w / 2, 110);
      const tot = ST.join('').length; let n = Math.floor(tot * clamp(k)); c.fillStyle = '#14110a'; c.font = '900 84px P'; ST.forEach((ln, i) => { const s = ln.slice(0, Math.max(0, n)); n -= ln.length; c.fillText(s, w / 2, 250 + i * 110); }); });
    sent = mesh(new THREE.PlaneGeometry(2.6, 1.46), new THREE.MeshBasicMaterial({ map: stx, transparent: true, toneMapped: false }), 0, 3.6, -1.6); sent.renderOrder = 7; sc.add(sent); }
  let cj = null, fr = null; const chis = chispasN(sc, 20); if (p.caja) { cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.5); cj.rotation.y = .3; sc.add(cj); fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.42); sc.add(fr); }
  const conf = modo === 'sentencia' ? confeti(sc, 50) : null;
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; if (tit) tit.style.width = '960px'; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1250, cls: 'grande', rot: -6 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const tg = d * (p.golpe ?? (modo === 'sentencia' ? .18 : .5)); const kg = win(t, tg - .35, tg); const golpeado = t >= tg; const rebote = golpeado ? Math.exp(-(t - tg) * 7) * Math.abs(Math.sin((t - tg) * 18)) : 0;
    mazo.position.set(1.25 + .1, 2.55 + .55 * Math.sin(kg * Math.PI) * (kg < 1 ? 1 : 0) + rebote * .15 + .02, -2.25); mazo.rotation.set(0, .5, golpeado ? -.05 - rebote * .3 : lerp(-.05, -1.1, Math.sin(kg * Math.PI * .5)) * (kg > 0 ? 1 : 0) + (kg > .8 ? (kg - .8) * 5 : 0));
    animPersona(juez, t, { accion: modo === 'sentencia' && t > tg ? 'señalar' : 'hablar', k: eout(win(t, 0, .5)), hablar: .35 });
    animPersona(ac, t, { accion: p.accion || (modo === 'prueba' ? 'sorpresa' : modo === 'sentencia' ? (p.caja ? 'celebrar' : 'pensar') : 'pensar'), k: eout(win(t, 0, .5)), fase: 1.3 });
    if (bolsa) { const kb = win(t, .15, .65); bolsa.position.y = 1.12 + lerp(3.5, 0, eout(kb)) + (kb >= 1 ? Math.abs(Math.sin((t - .65) * 9)) * .1 * Math.exp(-(t - .65) * 4) : 0); bolsa.rotation.y = -.25 + Math.sin(t * .8) * .15; tag.scale.setScalar(back(win(t, .9, 1.3)) + .001); tag.rotation.z = Math.sin(t * 3) * .06 * Math.exp(-(t - 1) * .8); H.anim(t, d); }
    if (sent) { const ks = win(t, tg + .1, tg + .6); const kx = p.caja ? win(t, d * (p.tCaja ?? .42) - .35, d * (p.tCaja ?? .42) + .05) : 0; sent.position.y = lerp(2.2, 3.75, eout(ks)) + kx * 2.5; sent.scale.setScalar(Math.max(.001, back(ks) * (1 - kx))); redraw(stx, win(t, tg + .3, tg + 1.25)); }
    if (conf) animConfeti(conf, tg + .2, t, 0, -1, 6);
    if (cj) { const t0 = d * (p.tCaja ?? .42); const k = win(t, t0, t0 + .45); cj.visible = t > t0; const bote = k >= 1 ? Math.abs(Math.sin((t - t0 - .45) * 10)) * .1 * Math.exp(-(t - t0 - .45) * 4) : 0; cj.position.set(-1.0, 2.4 + lerp(5, 0, k * k) + bote, -2.0);
      const ka = ease(win(t, t0 + .7, t0 + 1.1)); cj.userData.cinta.scale.x = 1 - ka; cj.userData.cinta2.scale.y = Math.max(.001, 1 - ka); cj.userData.abrir(ka); const kf = win(t, t0 + .95, t0 + 1.45); fr.visible = kf > 0; fr.position.set(-1.0 + .3 * eout(kf), 2.45 + lerp(.2, 1.0, back(kf)) + (kf >= 1 ? Math.abs(Math.sin((t - t0) * 5)) * .06 : 0), -2.0 + .7 * eout(kf)); fr.rotation.y = .3 + (1 - eout(kf)) * 3;
      animFrasco(fr, t, { expr: 'feliz', saluda: kf >= 1, brazosArriba: kf > 0 && kf < 1, hablar: 0 }); animChispas(chis, t0 + .95, t, -.7, 3.4, -1.4); }
    // cámara por modo
    const kz = win(t, 0, d); let px, py, pz, lx, ly, lz; if (modo === 'acusado') { px = lerp(-.2, -.6, kz); py = 3.1; pz = lerp(9.4, 8.6, eout(kz)); lx = -.45; ly = 2.0; lz = -1.2; } else if (modo === 'prueba') { px = lerp(.4, .7, kz); py = 2.9; pz = lerp(8.0, 7.3, eout(kz)); lx = .85; ly = 1.85; lz = -.6; } else { px = Math.sin(t * .4) * .2; py = 3.4; pz = lerp(8.2, 7.6, eout(kz)); lx = 0; ly = 2.6; lz = -2; }
    cam.position.set(px, py, pz); cam.lookAt(lx, ly, lz); if (t > tg && t < tg + .3) { cam.position.x += Math.sin(t * 80) * .06; cam.position.y += Math.sin(t * 66) * .05; }
    if (tit) tit.style.opacity = win(t, .05, .35); if (st) st.set(win(t, p.stickerT ?? d * .7, (p.stickerT ?? d * .7) + .3)); } };
});
SFX.juicio = (st, d, p) => { const m = p.modo || 'acusado'; const tg = d * (p.golpe ?? (m === 'sentencia' ? .18 : .5)); const e = [{ t: st + .1, tipo: 'murmullo', d: Math.min(1.6, d * .5) }, { t: st + tg, tipo: 'mazo' }]; if (p.prueba) e.push({ t: st + .65, tipo: 'golpe' }, { t: st + .95, tipo: 'pop' }); if (p.sentencia) e.push({ t: st + tg + .3, tipo: 'teclas', d: .95 }); if (p.caja) { const t0 = d * (p.tCaja ?? .42); e.push({ t: st + t0 + .45, tipo: 'golpe' }, { t: st + t0 + .7, tipo: 'cinta' }, { t: st + t0 + .95, tipo: 'whoosh' }, { t: st + t0 + 1.4, tipo: 'pop' }); } if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .7) + .15, tipo: 'golpe' }); return e; };

// ---------- DELFÍN ROSADO (boto, Inia geoffrensis) — 2026-12-11 ----------
// piel: gris (cría) → rosado (adulto) con cicatrices rosadas que aparecen una por una (k = 0..1)
function texPielDelfin(rosa = .85, nCic = 60) { return canvasTex(512, 256, (c, w, h, k = rosa) => { const g0 = col('#8d97a3'), p0 = col('#f39aa6'); const base = g0.clone().lerp(p0, clamp(k)); const panza = base.clone().lerp(col('#ffe3e6'), .45);
  const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#' + base.getHexString()); gr.addColorStop(.35, '#' + base.clone().lerp(col('#5e6671'), .25 * (1 - k)).getHexString()); gr.addColorStop(.5, '#' + panza.getHexString()); gr.addColorStop(.65, '#' + base.getHexString()); gr.addColorStop(1, '#' + base.getHexString()); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  let s = 31; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; const n = Math.floor(nCic * clamp(k * 1.15)); c.lineCap = 'round';
  for (let i = 0; i < nCic; i++) { const x = r() * w, y = r() * h, L = 14 + r() * 40, a = (r() - .5) * 1.2, wd = 1.5 + r() * 3; if (i >= n) continue; c.strokeStyle = r() > .5 ? 'rgba(255,190,200,.95)' : 'rgba(255,140,160,.9)'; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); c.lineWidth = wd * .6; c.beginPath(); c.moveTo(x, y + 5); c.lineTo(x + Math.cos(a) * L * .8, y + 5 + Math.sin(a) * L * .8); c.stroke(); }
  for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,255,255,${.04 + r() * .05})`; c.fillRect(r() * w, r() * h, 2, 2); } }); }
function latheX(perfil, seg = 32) { const pts = perfil.map(([y, rr_]) => new THREE.Vector2(rr_, y)); const g = new THREE.LatheGeometry(pts, seg); g.rotateZ(-Math.PI / 2); return g; }
// mira a +x. userData.pose(t, {nada 0-1 (vel. de aleteo), gira (rad, cabeza hacia la cámara = negativo), boca 0-1, alza (cabeza arriba)}) · userData.rosa(k)
export function delfinModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const tx = texPielDelfin(o.rosa ?? .85, o.cicatrices ?? 60);
  const piel = new THREE.MeshPhysicalMaterial({ map: tx, roughness: .32, clearcoat: .7, clearcoatRoughness: .25, envMap: ENV, envMapIntensity: .55, sheen: .3, sheenColor: col('#ffd0d8') });
  const del = new THREE.Group(); g.add(del); // cuerpo delantero
  const tronco = mesh(latheX([[-.55, .36], [-.3, .45], [0, .5], [.35, .49], [.7, .43], [.95, .37], [1.05, .3]], 40), piel); tronco.scale.z = .92; del.add(tronco);
  const giba = mesh(new THREE.SphereGeometry(.5, 24, 12), piel, -.05, .4, 0); giba.scale.set(.9, .16, .1); del.add(giba); // aleta dorsal baja (casi una quilla)
  const aletas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(.55, -.22, s * .4); del.add(pv); const a = mesh(new THREE.SphereGeometry(.5, 20, 12), piel, -.22, -.08, s * .2); a.scale.set(.62, .07, .36); a.rotation.y = s * .35; pv.add(a); return { pv, s }; });
  // parte de atrás (se dobla) + aleta caudal
  const atras = new THREE.Group(); atras.position.x = -.45; g.add(atras); const cola = mesh(latheX([[-1.45, .07], [-1.25, .12], [-.9, .2], [-.5, .3], [-.15, .37], [.12, .38]], 32), piel); cola.scale.z = .85; atras.add(cola);
  const quilla = mesh(new THREE.SphereGeometry(.5, 16, 10), piel, -.85, .14, 0); quilla.scale.set(1.0, .12, .05); atras.add(quilla);
  const caudal = new THREE.Group(); caudal.position.x = -1.4; atras.add(caudal); [-1, 1].forEach(s => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(-.15, s * .25, -.5, s * .55); sh.quadraticCurveTo(-.38, s * .25, -.22, 0); const f = mesh(new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), piel); f.rotation.x = Math.PI / 2; caudal.add(f); });
  // cabeza (cuello NO soldado: gira sola)
  const cuello = mesh(new THREE.SphereGeometry(.33, 24, 18), piel, 1.02, 0, 0); g.add(cuello); const cab = new THREE.Group(); cab.position.set(1.05, 0, 0); g.add(cab); u.cab = cab;
  const melon = mesh(new THREE.SphereGeometry(.36, 30, 22), piel, .22, .08, 0); melon.scale.set(1.05, .95, .88); cab.add(melon);
  const frente = mesh(new THREE.SphereGeometry(.22, 20, 14), piel, .38, .2, 0); frente.scale.set(1, .9, .95); cab.add(frente);
  const rostroGeo = new THREE.CylinderGeometry(.055, .14, .95, 20, 10); rostroGeo.rotateZ(-Math.PI / 2); { const P = rostroGeo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setY(i, P.getY(i) - .05 * Math.pow((x + .475) / .95, 2)); } rostroGeo.computeVertexNormals(); }
  const rostro = mesh(rostroGeo, piel, .95, -.04, 0); cab.add(rostro); const mand = new THREE.Group(); mand.position.set(.5, -.1, 0); cab.add(mand); const mdg = rostroGeo.clone(); const mdm = mesh(mdg, piel, .45, -.03, 0); mdm.scale.set(.98, .75, .85); mand.add(mdm); u.mand = mand;
  const punta = mesh(new THREE.SphereGeometry(.06, 12, 10), piel, 1.42, -.08, 0); cab.add(punta);
  const linea = mesh(new THREE.TorusGeometry(.5, .008, 6, 40, Math.PI * .35), M.std('#7a3a46', .5), .78, .32, 0); linea.rotation.z = -Math.PI * .62; linea.scale.set(1.2, .5, 1); cab.add(linea);
  [-1, 1].forEach(s => { const oj = mesh(new THREE.SphereGeometry(.045, 12, 10), M.std('#12090b', .15), .3, .0, s * .3); cab.add(oj); oj.add(mesh(new THREE.SphereGeometry(.014, 6, 6), M.neon('#ffffff'), .015, .015, s * .03)); u['ojo' + s] = oj; });
  u.rosa = k => redraw(tx, k); u.tx = tx; u.del = del; u.atras = atras; u.caudal = caudal; u.punta = punta;
  u.pose = (t, q = {}) => { const v = q.nada ?? .5, f = t * (3 + 4 * v); atras.rotation.z = Math.sin(f) * (.08 + .1 * v); caudal.rotation.z = Math.sin(f - .9) * (.25 + .3 * v); del.rotation.z = -Math.sin(f) * .03; aletas.forEach(a => { a.pv.rotation.x = a.s * (.25 + Math.sin(f * .5) * .12); a.pv.rotation.z = -.15 + Math.sin(f * .5 + 1) * .1; });
    cab.rotation.y = q.gira || 0; cab.rotation.z = (q.alza || 0) + Math.sin(f * .5) * .04; cuello.rotation.y = (q.gira || 0) * .5; mand.rotation.z = -.2 * (q.boca || 0); const bl = Math.sin(t * 1.4 + 1) > .985 ? .15 : 1; u['ojo-1'].scale.y = u.ojo1.scale.y = bl; };
  return g; }
function fondoRio(w, o = {}) { const fondo = mesh(new THREE.PlaneGeometry(18, 16), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, o.c0 || '#c9b26b'); gr.addColorStop(.18, o.c1 || '#8a7a3c'); gr.addColorStop(.6, o.c2 || '#3d3a1c'); gr.addColorStop(1, '#141307'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, .5, -4); w.add(fondo);
  const rayos = []; for (let i = 0; i < 7; i++) { const r = mesh(new THREE.PlaneGeometry(.55, 9), new THREE.MeshBasicMaterial({ color: col('#fff1c2'), transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, fog: false }), -3.6 + i * 1.2, 1.2, -3.5); r.rotation.z = .3; r.castShadow = false; w.add(r); rayos.push(r); }
  const mot = []; for (let i = 0; i < 40; i++) { const s = glow('#e9d9a0', .06 + (i % 4) * .03, .35); s.position.set(((i * 37) % 80) / 10 - 4, ((i * 53) % 60) / 10 - 2, ((i * 29) % 30) / 10 - 2); w.add(s); mot.push(s); }
  return t => { rayos.forEach((r, i) => r.material.opacity = .045 + .04 * Math.sin(t * 1.2 + i * 1.7)); mot.forEach((s, i) => { s.position.y = ((i * 53) % 60) / 10 - 2 + ((t * .12 + i * .07) % 1) * .8; }); }; }
// delfín nadando en el agua del río (fondo de agua color té). {rosa, cambia: s (gris → rosado con cicatrices en vivo), durCambia, texto, fondo:false, escalaDelfin, alzar, mira, cria}
export function delfinSolo(p = {}) { const w = new THREE.Group(); const tk = p.fondo === false ? null : fondoRio(w); const d = delfinModel({ rosa: p.cambia != null ? 0 : (p.rosa ?? .9) }); const S = (p.escalaDelfin || .95) * (p.cria ? .62 : 1); d.scale.setScalar(S); d.position.set((p.dx ?? -.6) * S, (p.alzar || 0), 0); d.rotation.y = p.mira ?? -.55; w.add(d);
  const chis = []; if (p.cambia != null) for (let i = 0; i < 26; i++) { const s = glow(i % 2 ? '#ff9fb0' : '#ffffff', .22, 0); w.add(s); chis.push({ s, i }); }
  const tp = p.texto ? textoPlano(p.texto, { alto: .34 }) : null; if (tp) { tp.position.set(.2, 1.35 + (p.alzar || 0), .9); w.add(tp); }
  const bg = new THREE.Group(); w.add(bg); const bub = burbujas(bg, 8, .5); let kPrev = -1;
  w.userData.tick = t => { tk?.(t); d.userData.pose(t, { nada: p.nada ?? .45, gira: Math.sin(t * .6) * .25 + (p.giraCab || 0) }); d.position.y = (p.alzar || 0) + Math.sin(t * 1.3) * .08; bg.position.set(d.position.x + 1.3 * S * Math.cos(d.rotation.y), d.position.y + .3, -1.3 * S * Math.sin(d.rotation.y)); bub(t);
    if (p.cambia != null) { const k = ease(win(t, p.cambia, p.cambia + (p.durCambia || 2))); const kq = Math.round(k * 40) / 40; if (kq !== kPrev) { d.userData.rosa(kq); kPrev = kq; } chis.forEach(o => { const ph = (t * .8 + o.i / 26) % 1; const a = o.i * 2.4; o.s.position.set(d.position.x + Math.cos(a) * 1.3 * S, d.position.y + Math.sin(a * 1.3) * .45 * S, Math.sin(a) * .6); o.s.material.opacity = (k > 0 && k < 1 ? .9 : 0) * Math.sin(ph * Math.PI); }); }
    if (tp) tp.scale.setScalar(back(win(t, (p.cambia ?? .4) + .6, (p.cambia ?? .4) + 1.1)) + .001); };
  return w; }
// bosque inundado: troncos y raíces bajo el agua; el delfín se mete entre los árboles y en `gira` voltea la cabeza 90° (arco de luz + 90°)
export function delfinBosque(p = {}) { const w = new THREE.Group(); const tk = fondoRio(w, { c0: '#b8c27a', c1: '#6f7a3a', c2: '#2c3316' }); const corteza = new THREE.MeshStandardMaterial({ map: texCorteza2('#8a7350', '#5a4630'), roughness: .9 }); const lzB = new THREE.PointLight(col('#fff2c8'), 30, 14, 1.4); lzB.position.set(0, 3, 3); w.add(lzB);
  const tr = [[-2.6, -1.2, .32], [-1.1, -2.4, .4], [1.0, -1.6, .3], [2.5, -.6, .38], [.1, -3.2, .5], [-3.6, -2.8, .45], [3.4, -2.9, .42], [1.9, .9, .22]]; tr.forEach(([x, z, r], i) => { const tg = new THREE.Group(); tg.position.set(x, 0, z); w.add(tg); tg.add(mesh(new THREE.CylinderGeometry(r * .85, r, 9, 14), corteza, 0, 1.5, 0)); for (let k = 0; k < 4; k++) { const ra = mesh(new THREE.CylinderGeometry(.05, .14, 1.6, 7), corteza); ra.position.set(Math.cos(k * 1.6 + i) * r * 1.4, -2.3, Math.sin(k * 1.6 + i) * r * 1.4); ra.rotation.set(Math.sin(k * 1.6 + i) * .6, 0, -Math.cos(k * 1.6 + i) * .6); tg.add(ra); } });
  const hojas = []; for (let i = 0; i < 14; i++) { const h = hoja(i % 2 ? '#4f7a2e' : '#7a6a2e', .5); h.position.set(-4 + i * .6, 3.4 + Math.sin(i) * .15, -1.5 + Math.cos(i * 2) * 1.2); h.rotation.x = -Math.PI / 2; w.add(h); hojas.push(h); }
  const sup = mesh(new THREE.PlaneGeometry(18, .05), M.neon('#f3f0c8'), 0, 3.5, -3.9); w.add(sup);
  const d = delfinModel({ rosa: p.rosa ?? .9 }); const S = p.escalaDelfin || .72; d.scale.setScalar(S); w.add(d);
  const N = 24, pts = []; for (let i = 0; i < N; i++) { const s = glow(PAL.acento, .2, 0); w.add(s); pts.push(s); } const tp = textoPlano(p.texto || '90°', { alto: .42, fondo: '#ffffff' }); w.add(tp);
  const g0 = p.gira ?? 1.2, v = new THREE.Vector3();
  w.userData.tick = t => { tk(t); hojas.forEach((h, i) => h.position.y = 3.4 + Math.sin(t * 1.1 + i) * .04); const ka = ease(win(t, 0, g0)); d.position.set(lerp(-2.0, -.35, ka), -.1 + Math.sin(t * 1.4) * .08, lerp(-.6, .5, ka)); d.rotation.y = lerp(.35, -.15, ka) + Math.sin(t * 1.1) * .08 * (1 - ka);
    const kg = ease(win(t, g0, g0 + .7)); const vuelve = p.vuelve ? ease(win(t, g0 + 1.8, g0 + 2.4)) : 0; const gi = -Math.PI / 2 * kg * (1 - vuelve); d.userData.pose(t, { nada: lerp(.8, .2, kg), gira: gi });
    d.userData.cab.getWorldPosition(v); w.worldToLocal(v); const R = .95 * S; pts.forEach((s, i) => { const a = -i / (N - 1) * Math.PI / 2; const on = i / (N - 1) <= kg + .001 && kg > 0; s.position.set(v.x + Math.cos(a + d.rotation.y) * R, v.y + .55 * S, v.z - Math.sin(a + d.rotation.y) * R); s.material.opacity = on ? .95 * (1 - vuelve) : 0; });
    tp.position.set(v.x + .7, v.y + 1.05, v.z + .6); tp.scale.setScalar(Math.max(.001, back(win(t, g0 + .5, g0 + .9)) * (1 - vuelve))); };
  return w; }
// el macho lleva una rama en la boca, saca la cabeza del agua y la lanza para impresionar (cortejo)
export function delfinPalo(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(22, 12), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#7fb6d8'); gr.addColorStop(.6, '#f2d9a0'); gr.addColorStop(1, '#e8c27a'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 3.2, -6); w.add(cielo);
  const selva = []; for (let i = 0; i < 26; i++) { const b = mesh(new THREE.SphereGeometry(.7 + (i % 3) * .3, 10, 8), M.std(['#2f5a2a', '#3d6e30', '#24481f'][i % 3], .9), -9 + i * .72, -.2 + (i % 4) * .2, -5.6 - (i % 2) * .4); b.scale.y = .7; w.add(b); selva.push(b); }
  const rio = mesh(new THREE.PlaneGeometry(24, 12), new THREE.MeshPhysicalMaterial({ color: col('#7a6a3a'), roughness: .15, clearcoat: 1, envMap: ENV, envMapIntensity: .9 })); rio.rotation.x = -Math.PI / 2; rio.position.set(0, -.3, -1); w.add(rio);
  const ag = aguaOndas(2.6, '#8a7a44'); ag.position.y = -.28; w.add(ag);
  const d = delfinModel({ rosa: p.rosa ?? 1 }); const S = p.escalaDelfin || 1.35; d.scale.setScalar(S); d.rotation.y = -.75; w.add(d);
  const rama = new THREE.Group(); const palo = mesh(new THREE.CylinderGeometry(.06, .08, 1.7, 8), M.std('#7a5530', .8)); palo.rotation.z = Math.PI / 2; rama.add(palo); for (let i = 0; i < 6; i++) { const h = hoja(i % 2 ? '#3f8a3a' : '#5ea444', .55); h.position.set(-.7 + i * .26, .1, (i % 2 ? .16 : -.16)); h.rotation.set(Math.PI / 2 + (i % 2 ? .5 : -.5), 0, i); rama.add(h); } d.userData.cab.add(rama); rama.position.set(.9, -.1, 0); rama.rotation.y = Math.PI / 2 - .5;
  const salp = []; for (let i = 0; i < 16; i++) { const s = glow('#ffffff', .18, 0); w.add(s); salp.push(s); } const anillo = mesh(new THREE.TorusGeometry(1, .03, 6, 40), new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: 0 })); anillo.rotation.x = Math.PI / 2; w.add(anillo);
  const tl = p.lanza ?? 1.6; let suelta = false; const rp = new THREE.Vector3(), rq = new THREE.Quaternion(); const tp = p.texto ? textoPlano(p.texto, { alto: .32 }) : null; if (tp) { w.add(tp); }
  w.userData.tick = t => { const ks = eout(win(t, 0, .7)); d.position.set(-1.0, lerp(-1.4, -.6, ks) + Math.sin(t * 2) * .04, .6); const kt = win(t, tl - .5, tl); const alza = lerp(.15, .75, ks) + Math.sin(kt * Math.PI) * .35 - (t > tl ? ease(win(t, tl, tl + .6)) * .4 : 0); d.rotation.z = alza * .6; d.userData.pose(t, { nada: .3, alza: alza * .6, boca: t > tl ? 1 : .15, gira: Math.sin(t * .8) * .15 }); ag.userData.ondas?.(t, d.position.x + .8 * S, .2, .5);
    if (t > tl && !suelta) { suelta = true; rama.getWorldPosition(rp); w.worldToLocal(rp); w.attach(rama); rama.userData.p0 = rama.position.clone(); }
    if (suelta) { const a = t - tl; const fin = Math.min(a, .95); rama.position.set(rama.userData.p0.x + fin * 1.0, rama.userData.p0.y + fin * 2.2 - 4.9 * fin * fin + fin * 1.4, rama.userData.p0.z + fin * .9); rama.rotation.z = -fin * 6; rama.rotation.x = fin * 2; if (a > .95) { rama.position.y = -.25 + Math.sin(t * 2) * .02; rama.rotation.set(0, Math.PI / 2 + .4, 0); }
      const kz = win(a, .95, 1.8); anillo.position.set(rama.userData.p0.x + .95, -.26, rama.userData.p0.z + .85); anillo.scale.setScalar(.2 + 1.4 * kz); anillo.material.opacity = a > .95 ? .7 * (1 - kz) : 0; salp.forEach((s, i) => { const b = a - .95; const an = i / 16 * Math.PI * 2; s.position.set(anillo.position.x + Math.cos(an) * b * 1.2, -.2 + b * 2.4 - 6 * b * b, anillo.position.z + Math.sin(an) * b * .6); s.material.opacity = b > 0 && b < .6 ? .9 : 0; }); }
    if (tp) { tp.position.set(.9, 2.0, .6); tp.scale.setScalar(back(win(t, .6, 1.0)) + .001); } };
  return w; }
export const delfinGris = p => delfinSolo({ ...p, rosa: 0, cria: true, fondo: false }), delfinRosado = p => delfinSolo({ ...p, rosa: 1, fondo: false });
Object.assign(OBJETOS, { delfin: p => delfinSolo(p), delfinSolo: p => delfinSolo(p), delfinCambia: p => delfinSolo({ cambia: .4, ...p }), delfinGris: p => delfinGris(p), delfinRosado: p => delfinRosado(p), delfinBosque: p => delfinBosque(p), delfinPalo: p => delfinPalo(p) });
const _sfxDelfin = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (typeof o === 'string' && o.startsWith('delfin')) e.push({ t: st + .1, tipo: 'burbujas', d: Math.min(2, d - .3) }); if (o === 'delfinPalo') e.push({ t: st + .2, tipo: 'splash' }, { t: st + (p.lanza ?? 1.6), tipo: 'whoosh' }, { t: st + (p.lanza ?? 1.6) + .95, tipo: 'splash' }); if (o === 'delfinBosque') e.push({ t: st + (p.gira ?? 1.2), tipo: 'whoosh' }, { t: st + (p.gira ?? 1.2) + .6, tipo: 'pop' }); if (o === 'delfinCambia' || p.cambia != null && String(o).startsWith('delfin')) e.push({ t: st + (p.cambia ?? .4), tipo: 'whoosh' }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxDelfin(st, d, p)]; });

// ---------- OSO DE ANTEOJOS (Tremarctos ornatus) — 2026-12-11 ----------
function texPelajeOso(base = '#2a1f17') { return canvasTex(512, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); let s = 5; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; c.lineCap = 'round';
  for (let i = 0; i < 3200; i++) { const x = r() * w, y = r() * h, L = 6 + r() * 14, a = Math.PI / 2 + (r() - .5) * .7; c.strokeStyle = r() > .55 ? 'rgba(90,62,40,.55)' : (r() > .5 ? 'rgba(0,0,0,.5)' : 'rgba(140,100,70,.25)'); c.lineWidth = 1 + r() * 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); } }); }
const MARCAS_OSO = [ { ojoI: 1.0, ojoD: 1.0, ceja: true, rayas: true, pecho: .9, hocico: 1 }, { ojoI: .55, ojoD: 1.0, ceja: false, rayas: true, pecho: .55, hocico: .8 }, { ojoI: .8, ojoD: .35, ceja: true, rayas: false, pecho: 1.15, hocico: 1.1 }, { ojoI: .0, ojoD: .5, ceja: false, rayas: true, pecho: .4, hocico: .7 } ];
// cabeza con las manchas claras ("anteojos"), diferentes en cada oso (m = 0..3 o un objeto)
export function osoCabeza(m = 0, pel) { const mk = typeof m === 'number' ? MARCAS_OSO[m % MARCAS_OSO.length] : m; const g = new THREE.Group(); const u = g.userData; pel = pel || new THREE.MeshStandardMaterial({ map: texPelajeOso(), color: col('#ffffff'), roughness: .95, envMap: ENV, envMapIntensity: .25 });
  const crema = M.std('#ead7ad', .8), tan = M.std('#b98d5e', .8), negro = M.std('#0d0907', .3);
  const cr = mesh(new THREE.SphereGeometry(.45, 30, 24), pel); cr.scale.set(1, .9, .92); g.add(cr);
  [-1, 1].forEach(s => { const o_ = mesh(new THREE.SphereGeometry(.14, 16, 12), pel, s * .32, .33, -.06); o_.scale.z = .6; g.add(o_); const oi = mesh(new THREE.CircleGeometry(.08, 16), M.std('#3a2a20', .9), s * .32, .33, .03); g.add(oi); });
  const hoc = mesh(new THREE.SphereGeometry(.23, 24, 18), tan, 0, -.12, .36); hoc.scale.set(1 * mk.hocico, .78, 1.05); g.add(hoc);
  const hocC = mesh(new THREE.SphereGeometry(.2, 20, 14), crema, 0, -.17, .4); hocC.scale.set(.95 * mk.hocico, .55, .95); g.add(hocC);
  const nariz = mesh(new THREE.SphereGeometry(.075, 16, 12), new THREE.MeshPhysicalMaterial({ color: col('#0b0806'), roughness: .25, clearcoat: 1, envMap: ENV }), 0, -.05, .6); nariz.scale.set(1.35, .8, .9); g.add(nariz);
  const mand = mesh(new THREE.SphereGeometry(.14, 16, 12), tan, 0, -.3, .36); mand.scale.set(1, .45, 1); g.add(mand); u.mand = mand;
  [-1, 1].forEach((s, i) => { const oj = mesh(new THREE.SphereGeometry(.045, 12, 10), negro, s * .16, .06, .39); g.add(oj); oj.add(mesh(new THREE.SphereGeometry(.014, 6, 6), M.neon('#ffffff'), .012, .014, .035)); u['ojo' + i] = oj;
    const arc = s < 0 ? mk.ojoI : mk.ojoD; if (arc > 0) { const an = mesh(new THREE.TorusGeometry(.085, .028, 8, 28, Math.PI * 2 * arc), crema, s * .16, .06, .375); an.rotation.z = s < 0 ? -Math.PI * .3 : Math.PI * (1.3 - 2 * arc); an.scale.z = .6; an.rotation.y = s * -.35; g.add(an); }
    if (mk.rayas) { const ry = mesh(new THREE.CapsuleGeometry(.025, .16, 4, 8), crema, s * .12, -.06, .47); ry.rotation.z = s * .5; ry.rotation.x = .5; g.add(ry); } });
  if (mk.ceja) { const cj = mesh(new THREE.TorusGeometry(.2, .025, 8, 30, Math.PI * .7), crema, 0, .1, .4); cj.rotation.z = Math.PI * .15; cj.rotation.x = -.35; g.add(cj); }
  u.marcas = mk; return g; }
// mira a +z, sentado. pose(t, {mastica, come 0-1 (las manos a la boca), mira (rad), saluda, alza})
export function osoModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const pel = new THREE.MeshStandardMaterial({ map: texPelajeOso(o.color), color: col('#ffffff'), roughness: .95, envMap: ENV, envMapIntensity: .25, ...(o.sheen ? {} : {}) }); const mk = typeof o.marcas === 'number' || typeof o.marcas === 'object' ? o.marcas : 0; const MK = typeof mk === 'number' ? MARCAS_OSO[mk] : mk;
  const crema = M.std('#ead7ad', .8), garra = M.std('#e6dccb', .4), pata = M.std('#140e0a', .8);
  const tor = mesh(new THREE.SphereGeometry(.72, 30, 24), pel, 0, 1.0, 0); tor.scale.set(1, 1.18, .88); g.add(tor);
  const pecho = mesh(new THREE.TorusGeometry(.3 * MK.pecho, .06, 8, 24, Math.PI), crema, 0, 1.62, .6); pecho.rotation.z = Math.PI; pecho.rotation.x = -.35; pecho.scale.set(1, .8, .5); g.add(pecho);
  const piernas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .38, .42, .25); g.add(pv); const mu = mesh(new THREE.CapsuleGeometry(.23, .45, 6, 14), pel, 0, 0, .25); mu.rotation.x = Math.PI / 2 - .15; pv.add(mu); const pie = mesh(new THREE.SphereGeometry(.2, 16, 12), pata, 0, -.06, .62); pie.scale.set(1, .7, 1.2); pv.add(pie); const pl = mesh(new THREE.CircleGeometry(.13, 16), M.std('#3b2a22', .9), 0, -.02, .82); pv.add(pl); for (let k = 0; k < 4; k++) { const ga = mesh(new THREE.ConeGeometry(.025, .09, 6), garra, -.1 + k * .066, -.08, .82); ga.rotation.x = Math.PI / 2; pv.add(ga); } return pv; });
  const brazos = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .6, 1.5, .18); g.add(pv); const b = mesh(new THREE.CapsuleGeometry(.18, .55, 6, 14), pel, 0, -.38, 0); pv.add(b); const ma = mesh(new THREE.SphereGeometry(.17, 16, 12), pata, 0, -.78, .03); ma.scale.set(1, .85, 1); pv.add(ma); for (let k = 0; k < 4; k++) { const ga = mesh(new THREE.ConeGeometry(.022, .1, 6), garra, -.09 + k * .06, -.9, .1); ga.rotation.x = Math.PI * .8; pv.add(ga); } pv.userData.s = s; pv.userData.mano = ma; return pv; });
  const cab = osoCabeza(mk, pel); cab.position.set(0, 2.08, .14); g.add(cab); u.cab = cab; u.brazos = brazos; u.tor = tor;
  u.pose = (t, q = {}) => { const ms = q.mastica ? Math.abs(Math.sin(t * 7)) : 0; cab.userData.mand.position.y = -.3 - ms * .05; cab.rotation.y = (q.mira || 0) + Math.sin(t * .6) * .12; cab.rotation.x = Math.sin(t * .9) * .05 - (q.come || 0) * .15 + (q.alza || 0); tor.scale.y = 1.18 + Math.sin(t * 2) * .012;
    const bl = Math.sin(t * 1.2 + .5) > .985 ? .12 : 1; cab.userData.ojo0.scale.y = cab.userData.ojo1.scale.y = bl; const co = q.come || 0;
    brazos.forEach((pv, i) => { const s = pv.userData.s; let rx = lerp(.15, -1.75, co) + Math.sin(t * 7 + i) * .06 * co * (q.mastica ? 1 : 0), rz = lerp(s * .25, -s * .32, co); if (q.saluda && s > 0) { rx = -2.6; rz = -.3 + Math.sin(t * 9) * .3; } pv.rotation.set(rx, 0, rz); }); };
  return g; }
function bromelia(o = {}) { const g = new THREE.Group(); const N = o.n || 16; for (let i = 0; i < N; i++) { const L = .5 + (i % 3) * .12; const sh = new THREE.Shape(); sh.moveTo(-.05, 0); sh.quadraticCurveTo(-.06, L * .6, 0, L); sh.quadraticCurveTo(.06, L * .6, .05, 0); const h = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: col(i % 2 ? '#4f8a3a' : '#6aa24a'), roughness: .6, side: THREE.DoubleSide })); const pv = new THREE.Group(); pv.rotation.y = i / N * Math.PI * 2 + (i % 2) * .2; g.add(pv); h.rotation.x = -.45 - (i % 3) * .2; pv.add(h); }
  const ce = mesh(new THREE.ConeGeometry(.09, .32, 8), M.std('#d62839', .5), 0, .18, 0); g.add(ce); for (let i = 0; i < 6; i++) { const b = mesh(new THREE.ConeGeometry(.04, .2, 5), M.std('#ff4d5e', .5), Math.cos(i) * .08, .12, Math.sin(i) * .08); b.rotation.set(Math.sin(i) * .5, 0, -Math.cos(i) * .5); g.add(b); } return g; }
export function frailejon(o = {}) { const g = new THREE.Group(); const H_ = o.alto || 1.6; const seco = M.std('#8a6f4a', .95); const tr = mesh(new THREE.CylinderGeometry(.13, .17, H_, 10), seco, 0, H_ / 2, 0); g.add(tr); for (let i = 0; i < 26; i++) { const f = mesh(new THREE.ConeGeometry(.06, .45, 5), M.std(i % 2 ? '#9a7f56' : '#7a6040', .95), Math.cos(i * 2.4) * .15, .2 + (i / 26) * (H_ - .3), Math.sin(i * 2.4) * .15); f.rotation.set(Math.sin(i * 2.4) * .5 + Math.PI, 0, -Math.cos(i * 2.4) * .5); g.add(f); }
  const hm = new THREE.MeshStandardMaterial({ color: col('#b9c7a6'), roughness: 1, emissive: col('#2a3322'), emissiveIntensity: .3 }); const cor = new THREE.Group(); cor.position.y = H_; g.add(cor); for (let i = 0; i < 30; i++) { const h = mesh(new THREE.SphereGeometry(.1, 10, 8), hm); h.scale.set(.6, 3.2, .35); const a = i * 2.4, r = .1 + (i % 3) * .07; h.position.set(Math.cos(a) * r, .22, Math.sin(a) * r); h.rotation.set(Math.sin(a) * (.3 + (i % 3) * .25), 0, -Math.cos(a) * (.3 + (i % 3) * .25)); cor.add(h); }
  for (let k = 0; k < 3; k++) { const a = k * 2.1; const ta = mesh(new THREE.CylinderGeometry(.015, .02, .7, 5), M.std('#9fae8a', .9), Math.cos(a) * .25, .55, Math.sin(a) * .25); ta.rotation.set(Math.sin(a) * .4, 0, -Math.cos(a) * .4); cor.add(ta); const fl = new THREE.Group(); fl.position.set(Math.cos(a) * .4, .88, Math.sin(a) * .4); cor.add(fl); fl.add(mesh(new THREE.SphereGeometry(.05, 8, 6), M.std('#c98a1a', .6))); for (let j = 0; j < 10; j++) { const pe = mesh(new THREE.SphereGeometry(.03, 6, 4), M.std('#ffd23f', .5), Math.cos(j / 10 * 6.28) * .08, 0, Math.sin(j / 10 * 6.28) * .08); pe.scale.set(1.8, .3, .8); pe.rotation.y = -j / 10 * 6.28; fl.add(pe); } }
  g.userData.tick = t => cor.rotation.z = Math.sin(t * .8 + (o.f || 0)) * .03; return g; }
function nieblaPlanos(w, n = 6, op = .18) { const tx = canvasTex(256, 128, (c, W_, H_) => { const r = c.createRadialGradient(W_ / 2, H_ / 2, 0, W_ / 2, H_ / 2, W_ / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W_, H_); }); const arr = []; for (let i = 0; i < n; i++) { const m = mesh(new THREE.PlaneGeometry(9, 3), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, fog: false }), -6 + i * 2.6, .3 + (i % 3) * .9, -1.5 - (i % 3) * 1.2); m.castShadow = false; m.renderOrder = 4; w.add(m); arr.push({ m, i }); } return t => arr.forEach(o => { o.m.position.x = ((-6 + o.i * 2.6 + t * (.25 + (o.i % 3) * .1)) + 9) % 18 - 9; }); }
// oso sentado (estudio). {marcas, escalaOso, alzar, come, bromelia:true (en las manos), saluda}
export function osoSolo(p = {}) { const w = new THREE.Group(); const b = osoModel({ marcas: p.marcas ?? 0 }); const S = p.escalaOso || 1.15; b.scale.setScalar(S); b.position.set(0, -1.0 + (p.alzar || 0), 0); b.rotation.y = p.mira ?? .25; w.add(b);
  const musgo = []; if (p.musgo !== false) for (let i = 0; i < 18; i++) { const m = mesh(new THREE.SphereGeometry(.2 + (i % 3) * .08, 10, 8), M.std(['#2f5a2c', '#3f6a34', '#244a22'][i % 3], .95), Math.cos(i * 2.4) * (1.1 + (i % 4) * .2), -1.05 + (p.alzar || 0), Math.sin(i * 2.4) * (.8 + (i % 3) * .2)); m.scale.set(.8, .35, .8); w.add(m); musgo.push(m); }
  let br = null; if (p.bromelia) { br = bromelia(); br.scale.setScalar(.75); w.add(br); }
  const v = new THREE.Vector3(); w.userData.tick = t => { const co = p.bromelia ? (p.come ?? .85) : (p.come || 0); b.userData.pose(t, { mastica: !!p.bromelia, come: co, mira: Math.sin(t * .5) * .25, saluda: p.saluda }); if (br) { b.userData.brazos[1].userData.mano.getWorldPosition(v); w.worldToLocal(v); br.position.set(v.x - .12, v.y - .05, v.z + .15); br.rotation.set(-.9 + Math.sin(t * 7) * .05, t * .2, .3); } };
  return w; }
// 3 osos de frente: cada uno con sus "anteojos" distintos (como una huella); etiquetas OSO 1/2/3 y anillos que marcan las manchas
export function osoCaras(p = {}) { const w = new THREE.Group(); const cabs = []; [0, 1, 2].forEach(i => { const c = osoCabeza(i); c.scale.setScalar(p.escalaCab || .95); c.position.set((i - 1) * 1.45, i === 1 ? .25 : -.05, i === 1 ? .3 : 0); w.add(c); const tp = textoPlano(`OSO ${i + 1}`, { alto: .24, fondo: i === 1 ? PAL.acento : '#ffffff' }); tp.position.set((i - 1) * 1.45, -.85, .5); w.add(tp); const an = mesh(new THREE.TorusGeometry(.62, .025, 8, 48), M.neon(PAL.acento)); an.position.copy(c.position); an.position.z += .1; w.add(an); cabs.push({ c, tp, an, i }); });
  w.userData.tick = t => cabs.forEach(o => { o.c.rotation.y = Math.sin(t * .8 + o.i) * .25; o.c.rotation.x = Math.sin(t * 1.1 + o.i) * .06; o.c.position.y = (o.i === 1 ? .25 : -.05) + Math.sin(t * 2 + o.i) * .03; const k = back(win(t, .3 + o.i * .35, .7 + o.i * .35)); o.c.scale.setScalar(Math.max(.001, (p.escalaCab || .95) * k)); o.tp.scale.setScalar(Math.max(.001, back(win(t, .6 + o.i * .35, 1 + o.i * .35)))); o.an.scale.setScalar(Math.max(.001, eout(win(t, 1.4 + o.i * .25, 1.8 + o.i * .25)))); o.an.material.color.set(PAL.acento); });
  return w; }
// en la copa de un árbol del bosque de niebla: arma una plataforma de ramas, se sienta y una rama más se dobla y se suma a la plataforma
export function osoPlataforma(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(20, 16), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#d9e4dc'); gr.addColorStop(.5, '#a9c0b0'); gr.addColorStop(1, '#5e7a66'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 1, -5); w.add(cielo);
  for (let i = 0; i < 9; i++) { const a = mesh(new THREE.ConeGeometry(.9 + (i % 3) * .3, 3 + (i % 2), 7), M.std(['#5f7f6a', '#6f8f78', '#506f5c'][i % 3], .95), -5 + i * 1.3, -1.5 + (i % 2) * .4, -4.2); w.add(a); }
  const corteza = new THREE.MeshStandardMaterial({ map: texCorteza2('#5a4632', '#3a2c1e'), roughness: .9 }); const tronco = mesh(new THREE.CylinderGeometry(.3, .42, 8, 14), corteza, .15, -3.2, -.6); w.add(tronco);
  const musgoM = [M.std('#4f8a3a', .95), M.std('#6aa24a', .95)]; for (let i = 0; i < 20; i++) { const m = mesh(new THREE.SphereGeometry(.12 + (i % 3) * .05, 8, 6), musgoM[i % 2], .15 + Math.cos(i * 2.2) * .35, -4 + i * .2, -.6 + Math.sin(i * 2.2) * .35); m.scale.set(1, .6, 1); w.add(m); }
  const br1 = bromelia({ n: 12 }); br1.scale.setScalar(.6); br1.position.set(.55, -1.6, -.3); br1.rotation.z = -.5; w.add(br1);
  const pal = new THREE.Group(); pal.position.set(0, -.15, 0); w.add(pal); const ram = M.std('#6b4f33', .85); for (let i = 0; i < 26; i++) { const L = 1.8 + (i % 4) * .3; const r_ = mesh(new THREE.CylinderGeometry(.035, .05, L, 6), ram); r_.rotation.z = Math.PI / 2; const pv = new THREE.Group(); pv.rotation.y = i / 26 * Math.PI * 2.1; pv.position.y = (i % 3) * .04; pv.add(r_); pal.add(pv); if (i % 2) { const h = hoja('#4f7a3a', .35); h.position.set(L * .45, .05, 0); h.rotation.x = Math.PI / 2; pv.add(h); } }
  const nueva = new THREE.Group(); nueva.position.set(1.1, 1.9, -.4); w.add(nueva); const rn = mesh(new THREE.CylinderGeometry(.04, .06, 1.9, 7), ram, 0, -.95, 0); nueva.add(rn); for (let i = 0; i < 5; i++) { const h = hoja('#5e9a44', .45); h.position.set(.1, -.4 - i * .3, 0); h.rotation.set(0, 0, (i % 2 ? .6 : -.6)); nueva.add(h); }
  const b = osoModel({ marcas: p.marcas ?? 2 }); b.scale.setScalar(p.escalaOso || .78); b.position.set(-.1, -.12, .2); b.rotation.y = .3; w.add(b); const tkN = nieblaPlanos(w, 7, .22);
  const tp = p.texto ? textoPlano(p.texto, { alto: .3 }) : null; if (tp) { tp.position.set(-1.1, -.75, 1.1); w.add(tp); } const t0 = p.dobla ?? 1.0;
  w.userData.tick = t => { tkN(t); const k = ease(win(t, t0, t0 + 1.0)); nueva.rotation.z = lerp(0, 1.35, k); nueva.position.y = 1.9 - .3 * k; b.userData.pose(t, { come: k > 0 && k < 1 ? .6 : 0, mira: lerp(-.2, .6, k) * (1 - win(t, t0 + 1.4, t0 + 2)) , saluda: false }); b.userData.brazos[1].rotation.x = k > 0 && k < 1 ? -2.4 : b.userData.brazos[1].rotation.x;
    if (k >= 1) pal.rotation.y = Math.sin((t - t0 - 1) * 12) * .02 * Math.exp(-(t - t0 - 1) * 3); if (tp) tp.scale.setScalar(back(win(t, t0 + 1.0, t0 + 1.4)) + .001); };
  return w; }
// páramo con frailejones y niebla que pasa; el oso sentado mira alrededor
export function osoParamo(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(24, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#8fb3d1'); gr.addColorStop(.6, '#dfe8e4'); gr.addColorStop(1, '#c9d3c0'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 3, -8); w.add(cielo);
  for (let i = 0; i < 7; i++) { const m = mesh(new THREE.ConeGeometry(2.5 + (i % 3), 3 + (i % 2) * 1.5, 6), M.std(['#5a6f7a', '#6c8290', '#4f6470'][i % 3], .95), -9 + i * 3, .2, -7 + (i % 2)); w.add(m); }
  const suelo = mesh(new THREE.CircleGeometry(9, 40), M.std('#7d8a4a', .95)); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -1.0; w.add(suelo); const pas = new THREE.Group(); pas.position.y = -1.0; w.add(pas); pastoLlano(pas, 160, 4, '#a3a05a');
  const fr = []; [[-2.2, -.6, 1.4], [1.9, -1.4, 1.9], [2.8, .4, 1.2], [-3.2, -2.4, 2.1], [-.9, -3.2, 1.7], [.9, -4, 1.5], [3.6, -3, 2.2]].forEach(([x, z, h], i) => { const f = frailejon({ alto: h, f: i }); f.position.set(x, -1.0, z); f.scale.setScalar(.8); w.add(f); fr.push(f); });
  const b = osoModel({ marcas: p.marcas ?? 1 }); b.scale.setScalar(p.escalaOso || .72); b.position.set(1.05, -1.0, 1.0); b.rotation.y = -.3; w.add(b); const tkN = nieblaPlanos(w, 7, .3);
  const tp = p.etiquetaOso ? textoPlano(p.etiquetaOso, { alto: .32, fondo: '#ffffff' }) : null; if (tp) { tp.position.set(.9, 1.0, 1.2); w.add(tp); }
  w.userData.tick = t => { tkN(t); fr.forEach(f => f.userData.tick(t)); b.userData.pose(t, { mira: Math.sin(t * .7) * .6, alza: .05 }); if (tp) tp.scale.setScalar(back(win(t, .8, 1.2)) + .001); };
  return w; }
Object.assign(OBJETOS, { oso: p => osoSolo(p), osoSolo: p => osoSolo(p), osoBromelia: p => osoSolo({ bromelia: true, ...p }), osoCaras: p => osoCaras(p), osoPlataforma: p => osoPlataforma(p), osoParamo: p => osoParamo(p), frailejon: p => frailejon(p), bromelia: p => { const b = bromelia(); b.scale.setScalar(p.escalaObj || 1.6); return b; } });

// ---------- plantilla CLIMA (formato "PRONÓSTICO DEL CLIMA" / el novio da el pronóstico del sudor) — 2026-12-11 ----------
// p = {ciudades:[[nombre, '33°', 'sol'|'nube'|'lluvia']] (hasta 5, con CIUDADES del mapa), titulo ('PRONÓSTICO DEL SUDOR'), dia ('SÁBADO'), alerta ('ALERTA NARANJA' en la pantalla),
//      prob {texto:'PROBABILIDAD DE MAL OLOR', valor 0-1, final:'BAJA'} (barra que se llena y baja), persona {presentador}, accion ('señalar'), termometro:true + sube (fracción) + nivel (0-1),
//      heroe (frasco, frasco2, toalla o cualquier OBJETOS: a la derecha en primer plano) + aroma, cierre:true (el frasco salta hacia la cámara), sticker, stickerY, stickerT, banda ('EL CLIMA'), hora}
function texClimaPantalla(p) { const ciu = p.ciudades || []; const S = 62; const xy = ([lo, la]) => [512 + (lo + 73.8) * S, 860 - (la - 4.5) * S];
  return canvasTex(1024, 1280, (c, w, h, k = 1, kp = 0, ka = 0) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d3b66'); gr.addColorStop(1, '#0a6e8a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 2; for (let i = 0; i < w; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); } for (let i = 0; i < h; i += 64) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
    c.fillStyle = '#ffd23f'; c.font = '900 64px P'; c.textAlign = 'center'; c.fillText(p.titulo || 'PRONÓSTICO DEL SUDOR', w / 2, 92); c.fillStyle = '#ffffff'; c.font = '800 44px P'; c.fillText(p.dia || 'ESTE FIN DE SEMANA', w / 2, 150);
    c.save(); c.beginPath(); COLOMBIA.forEach((q, i) => { const [x, y] = xy(q); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); const g2 = c.createLinearGradient(0, 240, 0, 1150); g2.addColorStop(0, '#ff3b3b'); g2.addColorStop(.35, '#ff8a3d'); g2.addColorStop(.7, '#ffd23f'); g2.addColorStop(1, '#ffb347'); c.fillStyle = g2; c.globalAlpha = .55 + .35 * k; c.fill(); c.globalAlpha = 1; c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.stroke(); c.restore();
    ciu.forEach(([n, tmp, ic], i) => { const ki = clamp((k * (ciu.length + 1) - i - .3) * 1.4); if (ki <= 0) return; const [x, y] = xy(CIUDADES[n] || [-74, 4.7]); const s = .6 + .4 * back(ki);
      c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = clamp(ki * 2); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill();
      const ix = 0, iy = -86; if (ic === 'nube' || ic === 'lluvia') { c.fillStyle = '#e8f1ff'; [[-22, 0, 26], [8, -12, 32], [34, 2, 24]].forEach(([a, b, r]) => { c.beginPath(); c.arc(ix + a, iy + b, r, 0, 7); c.fill(); }); if (ic === 'lluvia') { c.strokeStyle = '#7fd1ff'; c.lineWidth = 6; for (let j = 0; j < 3; j++) { c.beginPath(); c.moveTo(ix - 16 + j * 18, iy + 26); c.lineTo(ix - 24 + j * 18, iy + 46); c.stroke(); } } }
      else { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(ix, iy, 28, 0, 7); c.fill(); c.strokeStyle = '#ffd23f'; c.lineWidth = 7; for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283 + kp * 2; c.beginPath(); c.moveTo(ix + Math.cos(a) * 38, iy + Math.sin(a) * 38); c.lineTo(ix + Math.cos(a) * 52, iy + Math.sin(a) * 52); c.stroke(); } }
      c.font = '900 50px P'; const tw = c.measureText(tmp).width + 28; c.fillStyle = '#d62839'; rr(c, 34, -32, tw, 62, 18); c.fill(); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.fillText(tmp, 48, 16); c.font = '800 30px P'; c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 6; c.strokeText(n.toUpperCase(), 36, 62); c.fillText(n.toUpperCase(), 36, 62); c.restore(); });
    if (p.alerta) { const kk = clamp(k * 1.6 - .6); if (kk > 0) { c.globalAlpha = kk * (.75 + .25 * Math.sin(kp * 20)); c.fillStyle = '#ff3b3b'; rr(c, 120, 1100, 784, 110, 26); c.fill(); c.fillStyle = '#ffffff'; c.font = '900 62px P'; c.textAlign = 'center'; c.fillText(p.alerta, w / 2, 1176); c.globalAlpha = 1; } }
    if (p.prob) { const v = lerp(.95, p.prob.valor ?? .1, ease(ka)); c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, 60, 1040, 904, 200, 30); c.fill(); c.fillStyle = '#ffffff'; c.font = '800 40px P'; c.textAlign = 'left'; c.fillText(p.prob.texto || 'PROBABILIDAD DE MAL OLOR', 100, 1098); c.fillStyle = 'rgba(255,255,255,.2)'; rr(c, 100, 1130, 620, 64, 32); c.fill(); const cb = v > .5 ? '#ff3b3b' : '#3ee6b3'; c.fillStyle = cb; rr(c, 100, 1130, Math.max(64, 620 * v), 64, 32); c.fill(); c.fillStyle = cb; c.font = '900 64px P'; c.textAlign = 'right'; c.fillText(ka > .7 ? (p.prob.final || 'BAJA') : Math.round(v * 100) + '%', 924, 1185); } }); }
function termometro3D() { const g = new THREE.Group(); const vid = M.vidrio(); const tubo = mesh(new THREE.CylinderGeometry(.16, .16, 2.4, 20, 1, true), vid, 0, 1.55, 0); tubo.castShadow = false; g.add(tubo); const tapa = mesh(new THREE.SphereGeometry(.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), vid, 0, 2.75, 0); g.add(tapa);
  const bulbo = mesh(new THREE.SphereGeometry(.32, 24, 18), new THREE.MeshPhysicalMaterial({ color: col('#ff2d3d'), roughness: .15, clearcoat: 1, envMap: ENV, emissive: col('#ff2d3d'), emissiveIntensity: .35 }), 0, .3, 0); g.add(bulbo);
  const merc = mesh(new THREE.CylinderGeometry(.09, .09, 1, 14), new THREE.MeshStandardMaterial({ color: col('#ff2d3d'), emissive: col('#ff2d3d'), emissiveIntensity: .5 })); merc.geometry.translate(0, .5, 0); merc.position.y = .45; g.add(merc);
  for (let i = 0; i < 9; i++) { const r = mesh(new THREE.BoxGeometry(i % 2 ? .1 : .18, .025, .02), M.std('#ffffff', .4), .22, .7 + i * .24, .05); g.add(r); } const base = mesh(rbox(.6, 2.9, .12, .05), M.std('#f4f1ea', .5), 0, 1.45, -.2); g.add(base);
  const gl = glow('#ff3b3b', 1.4, .35); gl.position.set(0, .3, .2); g.add(gl); g.userData.nivel = k => { merc.scale.y = .15 + 2.1 * clamp(k); gl.material.opacity = .25 + .4 * k; }; return g; }
def('clima', (p) => {
  const E = estudio({ bg: '#07172a', fogNear: 18, fogFar: 40, halo: '#2a8fd8' }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.motas.visible = false;
  // set: pared azul con franjas, piso brillante, pantalla gigante con el mapa del clima
  const pared = mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#0a2540'); gr.addColorStop(.5, '#103a63'); gr.addColorStop(1, '#0a2540'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(127,209,255,.08)'; for (let i = 0; i < 12; i++) c.fillRect(i * 46, 0, 8, h); }), roughness: .6 }), 0, 6, -4); sc.add(pared);
  [-1, 1].forEach(s => { const n = mesh(new THREE.BoxGeometry(.08, 9, .08), M.neon('#7fd1ff'), s * 3.4, 4, -3.9); sc.add(n); const gn = glow('#7fd1ff', 3, .2); gn.position.set(s * 3.4, 3, -3.8); sc.add(gn); });
  const tx = texClimaPantalla(p); const marco = mesh(rbox(4.5, 5.55, .2, .08), M.std('#0b0f1c', .3, .5), .55, 3.15, -2.6); sc.add(marco); const pant = mesh(new THREE.PlaneGeometry(4.3, 5.375), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }), .55, 3.15, -2.48); sc.add(pant);
  const brillo = mesh(new THREE.PlaneGeometry(4.3, 5.375), new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: .05, depthWrite: false }), .55, 3.15, -2.46); sc.add(brillo);
  // sol 3D que flota junto a la pantalla con rayos que giran
  const sol = new THREE.Group(); sol.position.set(2.75, 5.2, -1.6); sc.add(sol); sol.add(mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshStandardMaterial({ color: col('#ffd23f'), emissive: col('#ffb300'), emissiveIntensity: .9 }))); const rayos = new THREE.Group(); sol.add(rayos); for (let i = 0; i < 10; i++) { const r = mesh(new THREE.ConeGeometry(.09, .35, 6), M.neon('#ffd23f'), 0, 0, 0); const a = i / 10 * Math.PI * 2; r.position.set(Math.cos(a) * .66, Math.sin(a) * .66, 0); r.rotation.z = a - Math.PI / 2; rayos.add(r); } const gs = glow('#ffcf5a', 3.2, .55); sol.add(gs);
  const pe = persona(p.persona || { tono: 2, peinado: 'corto', barba: true, ropa: '#1d4e89' }); pe.position.set(-1.95, 0, .2); pe.rotation.y = .45; sc.add(pe);
  let term = null; if (p.termometro) { term = termometro3D(); term.position.set(2.35, 0, .6); term.scale.setScalar(.95); sc.add(term); }
  let H = null; if (p.heroe) { H = crearHeroe(p.heroe, p); const hw = new THREE.Group(); hw.add(H.obj); if (OBJETOS[p.heroe]) H.obj.position.y = .9; hw.scale.setScalar(p.escalaHeroe2 || .55); hw.position.set(p.termometro ? 1.2 : 2.1, 0, 1.0); hw.rotation.y = -.3; sc.add(hw); H.w = hw; }
  const chis = chispasN(sc, 22);
  // capa de TV del clima: banda abajo con logo, hora y texto
  const banda = el('div', '', cp, `<div style="display:flex;align-items:stretch;border-radius:22px;overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,.5)"><div style="background:#ffd23f;color:#0d3b66;font-weight:900;font-size:46px;padding:16px 26px;display:flex;align-items:center">☀ ${p.banda || 'EL CLIMA'}</div><div style="background:#fff;color:#0d3b66;font-weight:800;font-size:44px;padding:16px 28px;white-space:nowrap">${p.linea || 'Pronóstico del sudor'}</div><div style="background:#0d3b66;color:#fff;font-weight:800;font-size:40px;padding:16px 22px;display:flex;align-items:center">${p.hora || '6:00 P.M.'}</div></div>`);
  Object.assign(banda.style, { position: 'absolute', left: '540px', top: (p.bandaY || 1395) + 'px', transform: 'translate(-50%,0)' });
  const vivo = el('div', '', cp, '● EN VIVO'); Object.assign(vivo.style, { position: 'absolute', left: '70px', top: '470px', background: '#d62839', color: '#fff', fontWeight: 900, fontSize: '34px', padding: '8px 18px', borderRadius: '12px' });
  const tit = p.titulo2 ? el('div', 'mapaTit', cp, p.titulo2) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1250, cls: 'grande', rot: -6 }) : null;
  return { sc, cam, cp, upd(t, d) { E.tick(t); const k = win(t, .15, d * .7); const ka = win(t, d * .45, d * .8); redraw(tx, k, t, ka); rayos.rotation.z = t * .8; sol.position.y = 5.2 + Math.sin(t * 1.5) * .08; gs.material.opacity = .45 + .15 * Math.sin(t * 3);
    animPersona(pe, t, { accion: p.accion || 'señalar', k: eout(win(t, .1, .6)), hablar: .4 });
    if (term) { const ks = win(t, d * (p.sube ?? .25), d * (p.sube ?? .25) + 1.1); term.userData.nivel(lerp(.15, p.nivel ?? .95, eout(ks)) + Math.sin(t * 6) * .01 * ks); term.rotation.y = Math.sin(t * .8) * .15; }
    if (H) { H.anim(t, d); if (p.cierre) { const kc = win(t, d * .3, d * .3 + .6); H.w.position.set(lerp(2.1, .9, eout(kc)), lerp(0, .3, back(kc)) + (kc > 0 && kc < 1 ? Math.sin(kc * Math.PI) * 1.2 : 0), lerp(1.0, 2.6, eout(kc))); H.w.scale.setScalar(lerp(p.escalaHeroe2 || .55, .75, eout(kc))); H.w.rotation.y = -.3 + (1 - eout(kc)) * 6.28 * (kc > 0 ? 1 : 0); animChispas(chis, d * .3 + .5, t, H.w.position.x, 1.5, H.w.position.z); } }
    const kz = win(t, 0, d); cam.position.set(lerp(.1, -.2, kz) + Math.sin(t * .5) * .1, lerp(3.0, 2.9, kz), lerp(14.2, 13.0, eout(kz))); cam.lookAt(0, 2.75, 0);
    const kb = win(t, .05, .45); banda.style.opacity = kb; banda.style.transform = `translate(-50%,0) translateX(${(1 - eout(kb)) * -200}px)`; vivo.style.opacity = .6 + .4 * Math.sin(t * 6);
    if (tit) tit.style.opacity = win(t, .1, .4); if (st) st.set(win(t, p.stickerT ?? d * .6, (p.stickerT ?? d * .6) + .3)); } };
});
SFX.clima = (st, d, p) => { const e = [{ t: st + .05, tipo: 'noticia' }]; (p.ciudades || []).forEach((c, i) => { const k = (i + .3) / ((p.ciudades.length + 1) * 1.4) + (i) / (p.ciudades.length + 1); e.push({ t: st + .15 + (d * .7 - .15) * ((i + .3 + 1 / 1.4) / ((p.ciudades.length + 1))), tipo: 'pop' }); }); if (p.termometro) e.push({ t: st + d * (p.sube ?? .25), tipo: 'whoosh' }); if (p.alerta) e.push({ t: st + d * .45, tipo: 'beep2' }); if (p.cierre) e.push({ t: st + d * .3, tipo: 'whoosh' }, { t: st + d * .3 + .6, tipo: 'pop' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .6) + .15, tipo: 'golpe' }); return e; };

// ---------- cierre de promo AVIONETA con pancarta (2026-12-11) ----------
// p = {aroma, pancarta ('ENVÍOS A TODA COLOMBIA · PAGAS AL RECIBIR'), suelta (fracción en que cae la caja, .4), lugar ('TU CASA' letrero), sticker, stickerY, stickerT, titulo, colorAvion}
export function avionetaModel(o = {}) { const g = new THREE.Group(); const c1 = M.std('#f4f1ea', .35, .1), c2 = M.std(o.color || PAL.acento, .4, .1), vid = M.std('#1b2a3a', .1, .3);
  const fus = mesh(new THREE.CapsuleGeometry(.32, 1.9, 8, 20), c1); fus.rotation.z = Math.PI / 2; g.add(fus); const fr = mesh(new THREE.CapsuleGeometry(.33, .5, 8, 20), c2, .2, 0, 0); fr.rotation.z = Math.PI / 2; g.add(fr);
  const cab = mesh(new THREE.SphereGeometry(.3, 20, 14), vid, .55, .22, 0); cab.scale.set(1.3, .65, .9); g.add(cab);
  const ala = mesh(rbox(.75, .07, 3.6, .03), c1, .25, .32, 0); g.add(ala); [-1, 1].forEach(s => { const pu = mesh(rbox(.75, .075, .4, .03), c2, .25, .325, s * 1.62); g.add(pu); const so = mesh(new THREE.CylinderGeometry(.02, .02, .45, 6), c1, .25, .08, s * .7); so.rotation.x = s * .5; g.add(so); });
  const ec = mesh(rbox(.45, .05, 1.3, .02), c1, -1.15, .08, 0); g.add(ec); const ev = mesh(rbox(.5, .6, .05, .02), c2, -1.18, .35, 0); g.add(ev);
  const nar = mesh(new THREE.ConeGeometry(.16, .3, 16), M.std('#d62839', .4), 1.36, 0, 0); nar.rotation.z = -Math.PI / 2; g.add(nar); const hel = new THREE.Group(); hel.position.x = 1.5; g.add(hel); [0, 1].forEach(i => { const b = mesh(rbox(.05, 1.0, .1, .02), M.std('#2a2a2a', .4), 0, 0, 0); b.rotation.x = i * Math.PI / 2; hel.add(b); }); const disco = mesh(new THREE.CircleGeometry(.55, 30), new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false })); disco.rotation.y = Math.PI / 2; hel.add(disco);
  [-1, 1].forEach(s => { const r = mesh(new THREE.CylinderGeometry(.1, .1, .06, 14), M.std('#1a1a1a', .6), .45, -.45, s * .35); r.rotation.x = Math.PI / 2; g.add(r); const pa = mesh(new THREE.CylinderGeometry(.02, .02, .4, 6), c1, .45, -.25, s * .3); pa.rotation.x = s * .3; g.add(pa); });
  g.userData.tick = t => { hel.rotation.x = t * 40; }; return g; }
function texPancarta(txt) { return canvasTex(1600, 220, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = PAL.acento; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#d62839'; c.font = '900 108px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 108; while (c.measureText(txt).width > w - 80 && fs > 50) { fs -= 4; c.font = `900 ${fs}px P`; } c.fillText(txt, w / 2, h / 2 + 6); }); }
def('avioneta', (p) => {
  const E = estudio({ bg: '#8cc7e8', fogNear: 30, fogFar: 70 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; E.halo.visible = false;
  const cielo = mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3c8fd0'); gr.addColorStop(.55, '#9fd3f0'); gr.addColorStop(.85, '#ffe2b0'); gr.addColorStop(1, '#ffd08a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), toneMapped: false, fog: false }), 0, 10, -25); sc.add(cielo);
  const sol = mesh(new THREE.CircleGeometry(1.1, 32), M.neon('#fff4cf'), 9, 13, -24); sc.add(sol); const gS = glow('#ffd98a', 6, .45); gS.position.set(9, 13, -23.5); sc.add(gS);
  const nubes = []; for (let i = 0; i < 7; i++) { const n = new THREE.Group(); for (let j = 0; j < 4; j++) n.add(mesh(new THREE.SphereGeometry(.8 + (j % 2) * .4, 14, 10), M.std('#ffffff', .9), j * .9, (j % 2) * .35, 0)); n.position.set(-14 + i * 5, 7 + (i % 3), -16 - (i % 2) * 3); n.scale.y = .6; sc.add(n); nubes.push(n); }
  const montes = [['#5f9a4a', -9, -14, 7], ['#4f8a3a', 2, -16, 9], ['#6aa850', 11, -13, 6], ['#3f7a34', -2, -11, 5]]; montes.forEach(([c_, x, z, r]) => { const m = mesh(new THREE.SphereGeometry(r, 24, 16), M.std(c_, .95), x, -r * .62, z); m.scale.y = .55; sc.add(m); });
  const suelo = mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6fae4f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? 'rgba(40,90,30,.35)' : 'rgba(150,200,90,.25)'; c.fillRect(0, i * 14, w, 6); } }), roughness: .95 })); suelo.material.map.wrapS = suelo.material.map.wrapT = THREE.RepeatWrapping; suelo.material.map.repeat.set(6, 6); suelo.rotation.x = -Math.PI / 2; sc.add(suelo);
  const casa = new THREE.Group(); casa.position.set(2.6, 0, -2.2); sc.add(casa); casa.add(mesh(rbox(2.2, 1.6, 1.8, .05), M.std('#f6e7c8', .8), 0, .8, 0)); const tej = mesh(new THREE.ConeGeometry(1.75, 1.0, 4), M.std('#c0502f', .7), 0, 2.1, 0); tej.rotation.y = Math.PI / 4; tej.scale.z = .85; casa.add(tej); casa.add(mesh(rbox(.5, .9, .05, .02), M.std('#2f6f9a', .6), -.3, .45, .92)); casa.add(mesh(rbox(.45, .45, .05, .02), M.std('#ffd98a', .5, 0, '#ffb347'), .55, .95, .92));
  for (let i = 0; i < 6; i++) { const ar = new THREE.Group(); ar.position.set(-5 + i * 2.2 + (i % 2) * .5, 0, -5 - (i % 3) * 1.5); ar.add(mesh(new THREE.CylinderGeometry(.08, .12, 1.2, 8), M.std('#6b4a2a', .9), 0, .6, 0)); ar.add(mesh(new THREE.IcosahedronGeometry(.75, 1), M.std(['#3f8a3a', '#2f7a34', '#5ea444'][i % 3], .9), 0, 1.6, 0)); sc.add(ar); }
  const letrero = textoPlano('📍 ' + (p.lugar || 'TU CASA'), { alto: .36, fondo: '#ffffff' }); letrero.position.set(2.6, 3.2, -1.3); sc.add(letrero);
  const av = avionetaModel({ color: p.colorAvion }); av.scale.setScalar(1.15); sc.add(av); const ban = new THREE.Mesh(new THREE.PlaneGeometry(6.4, .9, 40, 2), new THREE.MeshStandardMaterial({ map: texPancarta(p.pancarta || 'ENVÍOS A TODA COLOMBIA · PAGAS AL RECIBIR'), side: THREE.DoubleSide, roughness: .8 })); sc.add(ban); const bp0 = ban.geometry.attributes.position.array.slice();
  const cuerdas = [0, 1].map(() => { const m = mesh(new THREE.CylinderGeometry(.012, .012, 1, 4), M.std('#333333', .6)); sc.add(m); return m; });
  const cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.42); sc.add(cj); const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.4); sc.add(fr); fr.visible = false;
  const polvo = []; for (let i = 0; i < 14; i++) { const s = glow('#e8d9b0', .5, 0); sc.add(s); polvo.push(s); } const chis = chispasN(sc, 22);
  const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: '', rot: -6 }) : null; const a = new THREE.Vector3(), b = new THREE.Vector3();
  return { sc, cam, cp, upd(t, d) { E.tick(t); nubes.forEach((n, i) => n.position.x = -14 + i * 5 + t * .25);
    const ts = d * (p.suelta ?? .38); const kv = t / d; const ax = lerp(-3.5, 9, kv * 1.05), ay = 4.4 + Math.sin(t * 1.3) * .15; av.position.set(ax, ay, -.5); av.rotation.set(Math.sin(t * 1.3) * .05, 0, Math.sin(t * 1.7) * .04); av.userData.tick(t);
    const P = ban.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x0 = bp0[i * 3], y0 = bp0[i * 3 + 1]; const kk = (3.2 - x0) / 6.4; P.setXYZ(i, x0, y0 + Math.sin(t * 6 - x0 * 1.6) * .12 * kk, Math.sin(t * 5 - x0 * 1.2) * .25 * kk); } P.needsUpdate = true; ban.geometry.computeVertexNormals(); ban.position.set(ax - 1.7 - 3.2, ay - .15, -.5);
    a.set(ax - 1.05, ay, -.5); [0, 1].forEach(i => { b.set(ax - 1.75 - 3.2 + 6.4 / 2 * 2 - 6.4 + 6.4, ay - .15 + (i ? -.45 : .45), -.5); b.x = ax - 1.7 - 3.2 + 3.2; const m = cuerdas[i]; m.position.copy(a).add(b).multiplyScalar(.5); m.scale.y = a.distanceTo(b); m.lookAt(b); m.rotateX(Math.PI / 2); });
    const tx0 = lerp(-3.5, 9, ts / d * 1.05); const kc = win(t, ts, ts + .9); const land = kc >= 1; const bx = lerp(tx0 + .2, .1, eout(kc)); const by = t < ts ? ay - .55 : lerp(ay - .55, 0, kc * kc); const bote = land ? Math.abs(Math.sin((t - ts - .9) * 9)) * .12 * Math.exp(-(t - ts - .9) * 4) : 0; cj.position.set(t < ts ? ax + .3 : bx, by + bote, t < ts ? -.5 : lerp(-.5, .9, kc)); cj.rotation.set(0, t < ts ? 0 : .3 + (1 - kc) * 3, t < ts ? 0 : (1 - kc) * .8);
    polvo.forEach((s, i) => { const q = t - ts - .9; const an = i / 14 * Math.PI * 2; s.position.set(cj.position.x + Math.cos(an) * q * 1.6, .15 + q * .4, cj.position.z + Math.sin(an) * q * .9); s.material.opacity = q > 0 && q < 1 ? .6 * (1 - q) : 0; });
    const ka = ease(win(t, ts + 1.2, ts + 1.6)); cj.userData.cinta.scale.x = Math.max(.001, 1 - ka); cj.userData.cinta2.scale.y = Math.max(.001, 1 - ka); cj.userData.abrir(ka); const kf = win(t, ts + 1.5, ts + 2.0); fr.visible = kf > 0; fr.position.set(cj.position.x + .2 * eout(kf), lerp(.3, .75, back(kf)) + (kf >= 1 ? Math.abs(Math.sin((t - ts) * 5)) * .05 : 0), cj.position.z + .8 * eout(kf)); fr.rotation.y = .2 + (1 - eout(kf)) * 4;
    animFrasco(fr, t, { expr: 'feliz', saluda: kf >= 1, brazosArriba: kf > 0 && kf < 1 }); animChispas(chis, ts + 1.5, t, fr.position.x, 1.2, fr.position.z);
    letrero.scale.setScalar(back(win(t, ts + .9, ts + 1.3)) + .001);
    const kcam = ease(win(t, ts - .2, ts + 1.2)); cam.position.set(lerp(ax - 2.2, .4, kcam), lerp(3.4, 2.0, kcam), lerp(10.5, 7.0, kcam)); cam.lookAt(lerp(ax - 2.4, .3, kcam), lerp(4.1, .9, kcam), lerp(-.5, .2, kcam)); if (t > ts + .9 && t < ts + 1.15) cam.position.y += Math.sin(t * 70) * .05;
    if (tit) tit.style.opacity = win(t, .1, .4); if (st) st.set(win(t, p.stickerT ?? d * .75, (p.stickerT ?? d * .75) + .3)); } };
});
SFX.avioneta = (st, d, p) => { const ts = d * (p.suelta ?? .38); const e = [{ t: st, tipo: 'motor', d: Math.min(d, ts + 1) }, { t: st + ts, tipo: 'whoosh' }, { t: st + ts + .9, tipo: 'golpe' }, { t: st + ts + 1.2, tipo: 'cinta' }, { t: st + ts + 1.5, tipo: 'whoosh' }, { t: st + ts + 1.95, tipo: 'pop' }]; if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .75) + .15, tipo: 'golpe' }); return e; };

// =====================================================================================================
// (2026-12-12) ABEJA MELÍFERA 3D + DANZA DEL MENEO, MURCIÉLAGO 3D (alas de membrana con dedos), plantilla AEROPUERTO
// =====================================================================================================
function texAbdomenAbeja() { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e0a238'; c.fillRect(0, 0, w, h); const bandas = [[.0, .12], [.28, .38], [.52, .62], [.74, .84], [.93, 1]]; c.fillStyle = '#2a1c10'; bandas.forEach(([a, b]) => c.fillRect(0, a * h, w, (b - a) * h)); c.globalAlpha = .25; for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#fff2c0' : '#6a4310'; c.fillRect((i * 97) % w, (i * 53) % h, 2, 1 + (i % 3)); } c.globalAlpha = 1; }); }
function texAlaAbeja() { return canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(235,245,255,.42)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,40,20,.75)'; c.lineWidth = 3; [[.1, .1, .9, .3], [.1, .1, .8, .7], [.3, .3, .6, .9], [.5, .2, .95, .55], [.2, .5, .45, .95]].forEach(([a, b, x, y]) => { c.beginPath(); c.moveTo(a * w, b * h); c.quadraticCurveTo((a + x) / 2 * w + 20, (b + y) / 2 * h - 10, x * w, y * h); c.stroke(); }); }); }
export function abejaModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const cuerpo = new THREE.Group(); g.add(cuerpo); const negro = M.std('#1d160e', .5, .1);
  const tor = mesh(new THREE.SphereGeometry(.28, 20, 16), M.std('#7a4c18', .9)); cuerpo.add(tor);
  const N = 160; const pel = new THREE.InstancedMesh(new THREE.ConeGeometry(.014, .085, 4), M.std('#e8bf6a', .95), N); const pm = new THREE.Object3D(); for (let i = 0; i < N; i++) { const v = Math.acos(1 - 2 * ((i + .5) / N)), a = i * 2.39996; const d = new THREE.Vector3(Math.sin(v) * Math.cos(a), Math.cos(v), Math.sin(v) * Math.sin(a)); pm.position.copy(d).multiplyScalar(.27); pm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); pm.updateMatrix(); pel.setMatrixAt(i, pm.matrix); } cuerpo.add(pel);
  const abdP = new THREE.Group(); abdP.position.set(-.22, -.02, 0); cuerpo.add(abdP); const ag = new THREE.SphereGeometry(.3, 28, 20); ag.rotateZ(Math.PI / 2);
  const abd = mesh(ag, new THREE.MeshStandardMaterial({ map: texAbdomenAbeja(), roughness: .45, envMap: ENV, envMapIntensity: .6 }), -.4, -.04, 0); abd.scale.set(1.5, .92, .92); abdP.add(abd);
  const agu = mesh(new THREE.ConeGeometry(.025, .14, 6), negro, -.9, -.07, 0); agu.rotation.z = Math.PI / 2; abdP.add(agu);
  const cab = new THREE.Group(); cab.position.set(.33, .02, 0); cuerpo.add(cab); const cr = mesh(new THREE.SphereGeometry(.19, 18, 14), negro); cr.scale.set(.85, 1.05, 1.12); cab.add(cr);
  const ojoM = new THREE.MeshPhysicalMaterial({ color: col('#2b1a0e'), roughness: .25, clearcoat: 1, clearcoatRoughness: .1, envMap: ENV, envMapIntensity: 1.2 });
  [-1, 1].forEach(s => { const oj = mesh(new THREE.SphereGeometry(.1, 16, 12), ojoM, .04, .05, s * .14); oj.scale.set(.75, 1.35, .6); cab.add(oj); const br = mesh(new THREE.SphereGeometry(.025, 8, 6), M.neon('#ffffff'), .09, .12, s * .19); cab.add(br); });
  const antenas = [-1, 1].map(s => { const a1 = new THREE.Group(); a1.position.set(.13, .1, s * .05); cab.add(a1); const b1 = mesh(new THREE.CylinderGeometry(.012, .012, .2, 5), negro, 0, .1, 0); a1.add(b1); a1.rotation.set(s * .35, 0, -.5); const a2 = new THREE.Group(); a2.position.y = .2; a1.add(a2); const b2 = mesh(new THREE.CylinderGeometry(.012, .016, .24, 5), negro, 0, .12, 0); a2.add(b2); a2.rotation.z = -1.0; return { a1, a2, s }; });
  const patas = []; for (let i = 0; i < 3; i++) [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(.12 - i * .14, -.18, s * .12); cuerpo.add(pv); const m1 = mesh(new THREE.CylinderGeometry(.02, .016, .26, 5), negro, 0, -.13, 0); pv.add(m1); const pv2 = new THREE.Group(); pv2.position.y = -.26; pv.add(pv2); const m2 = mesh(new THREE.CylinderGeometry(.016, .01, .28, 5), negro, 0, -.14, 0); pv2.add(m2); pv.rotation.set(s * .7, 0, .35 - i * .3); pv2.rotation.set(-s * .9, 0, 0);
    if (i === 2 && o.polen) { const cb = mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#f0a020', .5, 0, '#c87a10'), 0, -.12, 0); pv2.add(cb); } patas.push({ pv, pv2, s, i }); });
  const alaM = new THREE.MeshPhysicalMaterial({ map: texAlaAbeja(), color: col('#ffffff'), roughness: .15, transparent: true, opacity: .75, side: THREE.DoubleSide, iridescence: 1, iridescenceIOR: 1.5, envMap: ENV, envMapIntensity: 1.3, depthWrite: false });
  const ala = (L, Wd) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(Wd * .7, L * .2, Wd * .5, L * .9, 0, L); sh.bezierCurveTo(-Wd * .45, L * .85, -Wd * .3, L * .3, 0, 0); const geo = new THREE.ShapeGeometry(sh, 10); const pos = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / Wd + .5, pos.getY(i) / L); return new THREE.Mesh(geo, alaM); };
  const alas = []; [-1, 1].forEach(s => [[.62, .32, .04], [.42, .22, -.1]].forEach(([L, Wd, dx], k) => { const pv = new THREE.Group(); pv.position.set(.02 + dx, .2, s * .08); cuerpo.add(pv); const a = ala(L, Wd); a.rotation.x = s * Math.PI / 2; pv.add(a); a.renderOrder = 3; alas.push({ pv, s, k }); }));
  u.pose = (t, q = {}) => { const fl = q.aletea ?? 1, me = q.meneo ?? 0, pl = q.plegada ?? (fl > 0 ? 0 : 1);
    alas.forEach(({ pv, s, k }) => { const f = Math.sin(t * 95 + k * .6); pv.rotation.set(-s * (.15 + (fl > 0 ? f * .85 * fl : 0)), -s * lerp(.35, 1.35 + k * .1, pl), 0); });
    abdP.rotation.y = Math.sin(t * 2 * Math.PI * 7.5) * .42 * me; abdP.rotation.z = -.08 + Math.sin(t * 3) * .03; cuerpo.rotation.x = Math.sin(t * 2 * Math.PI * 7.5) * .18 * me; cab.rotation.y = -abdP.rotation.y * .3;
    antenas.forEach(({ a1, a2, s }) => { a1.rotation.x = s * (.35 + Math.sin(t * 5 + s) * .12); a2.rotation.z = -1.0 + Math.sin(t * 4.3 + s * 2) * .2; });
    patas.forEach(({ pv, s, i }) => { pv.rotation.z = .35 - i * .3 + (q.camina ? Math.sin(t * 14 + i * 2 + (s > 0 ? Math.PI : 0)) * .3 : 0); });
    if (fl > 0) cuerpo.position.y = Math.sin(t * 8) * .025 * fl; };
  u.pose(0, {}); return g; }
export function abejaSola(p = {}) { const w = new THREE.Group(); const b = abejaModel({ polen: p.polen }); const S = p.escalaAbeja || 1.7; b.scale.setScalar(S); b.position.y = (p.alzar || 0); b.rotation.y = p.mira ?? -.55; b.rotation.z = .1; w.add(b); const gl = glow('#ffd36e', 3.2, .25); gl.position.set(0, (p.alzar || 0), -.6); w.add(gl);
  w.userData.tick = t => { b.userData.pose(t, { aletea: 1 }); b.position.y = (p.alzar || 0) + Math.sin(t * 2.1) * .1; b.position.x = Math.sin(t * 1.3) * .1; b.rotation.y = (p.mira ?? -.55) + Math.sin(t * .9) * .15; }; return w; }
// panal: pared de celdas hexagonales instanciadas (cera), unas con miel brillante y otras tapadas
export function panal(o = {}) { const g = new THREE.Group(); const r = o.r || .22, Wd = o.ancho || 8, Hh = o.alto || 10; const dx = 1.5 * r, dy = Math.sqrt(3) * r; const cols_ = Math.ceil(Wd / dx), rows = Math.ceil(Hh / dy); const n = cols_ * rows;
  const fondo = mesh(new THREE.PlaneGeometry(Wd + 1, Hh + 1), M.std('#3a1f04', .9), 0, 0, -.12); g.add(fondo);
  const tg = new THREE.CylinderGeometry(r * 1.02, r * 1.02, .24, 6, 1, true); tg.rotateX(Math.PI / 2); const cera = new THREE.MeshStandardMaterial({ color: col(o.cera || '#9a5e16'), roughness: .55, metalness: 0, emissive: col('#4a2400'), emissiveIntensity: .25, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .6 });
  const celdas = new THREE.InstancedMesh(tg, cera, n); const dg = new THREE.CircleGeometry(r * .98, 6); const miel = new THREE.MeshPhysicalMaterial({ color: col('#e88a0c'), roughness: .08, clearcoat: 1, clearcoatRoughness: .05, emissive: col('#7a3a00'), emissiveIntensity: .45, envMap: ENV, envMapIntensity: 1.2 }); const tapa = new THREE.MeshStandardMaterial({ color: col('#8a5a1c'), roughness: .95, emissive: col('#2a1400'), emissiveIntensity: .2 });
  const mi = new THREE.InstancedMesh(dg, miel, n), ta = new THREE.InstancedMesh(dg, tapa, n); const m = new THREE.Object3D(); let a = 0, b = 0, c = 0; let s = 3; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < cols_; i++) for (let j = 0; j < rows; j++) { const x = -Wd / 2 + i * dx, y = -Hh / 2 + j * dy + (i % 2 ? dy / 2 : 0); m.position.set(x, y, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.updateMatrix(); celdas.setMatrixAt(a++, m.matrix); const q = rnd(); const capped = (y > Hh * .18 && q < .75) || q < .1; if (capped) { m.position.z = .1; m.updateMatrix(); ta.setMatrixAt(b++, m.matrix); } else if (q < .6) { m.position.z = -.02 - rnd() * .06; m.updateMatrix(); mi.setMatrixAt(c++, m.matrix); } }
  celdas.count = a; ta.count = b; mi.count = c; celdas.castShadow = false; g.add(celdas); g.add(mi); g.add(ta); return g; }
const _ruta8 = (fase, ang, L) => { // fase 0..2 (dos vueltas): 0–.38 meneo hacia arriba, .38–1 vuelta por la derecha; 1–1.38 meneo, 1.38–2 vuelta por la izquierda
  const d = new THREE.Vector2(Math.sin(ang), Math.cos(ang)), pr = new THREE.Vector2(d.y, -d.x); const A = d.clone().multiplyScalar(-L / 2), B = d.clone().multiplyScalar(L / 2); const ph = ((fase % 2) + 2) % 2; const lado = ph < 1 ? 1 : -1; const f = ph % 1; const R_ = L / 2;
  if (f < .38) { const k = f / .38; return { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, rumbo: Math.atan2(d.y, d.x), meneo: 1 }; }
  const a = (f - .38) / .62 * Math.PI; const x = d.x * R_ * Math.cos(a) + pr.x * lado * R_ * Math.sin(a), y = d.y * R_ * Math.cos(a) + pr.y * lado * R_ * Math.sin(a); const tx = -d.x * Math.sin(a) + pr.x * lado * Math.cos(a), ty = -d.y * Math.sin(a) + pr.y * lado * Math.cos(a); return { x, y, rumbo: Math.atan2(ty, tx), meneo: 0 }; };
// abejaBaila: danza del meneo en el panal (oscuridad de la colmena) con la traza del "8" que se dibuja y seguidoras que la persiguen.
// p = {angulo (grados desde la vertical, 30), largo (1.7), periodo (s por vuelta, 1.75), seguidoras:true, traza:true, sol:false (línea vertical = SOL + arco del ángulo + flores al final), escalaBaile}
export function abejaBaila(p = {}) { const w = new THREE.Group(); const pa = panal({ ancho: 16, alto: 20 }); pa.position.z = -.2; w.add(pa); const lz = new THREE.PointLight(col('#ffc56a'), 14, 9, 1.4); lz.position.set(0, 1, 3); w.add(lz);
  const ang = (p.angulo ?? 30) * Math.PI / 180, L = p.largo || 2.0, T = p.periodo || 1.75; const S = p.escalaBaile || 1; const capa_ = new THREE.Group(); capa_.scale.setScalar(S); w.add(capa_);
  const mk = () => { const h = new THREE.Group(); const b = abejaModel({ polen: true }); b.rotation.x = Math.PI / 2; b.scale.setScalar(.62); h.add(b); capa_.add(h); return { h, b }; }; const bail = mk(); bail.b.scale.setScalar(.85);
  let traza = null; if (p.traza !== false) { const pts = []; for (let i = 0; i <= 240; i++) { const q = _ruta8(i / 120, ang, L); pts.push(new THREE.Vector3(q.x, q.y, .08)); } const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, .028, 6, false); traza = mesh(tg, new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: .95, toneMapped: false })); traza.castShadow = false; capa_.add(traza); traza.userData.tot = tg.index.count; }
  const seg = []; if (p.seguidoras !== false) for (let i = 0; i < 6; i++) { const f = mk(); f.b.scale.setScalar(.5); seg.push({ ...f, a: i / 6 * Math.PI * 2 + .3, r: 1.25 + (i % 2) * .25 }); }
  let solG = null; if (p.sol) { solG = new THREE.Group(); capa_.add(solG); const Ax = -Math.sin(ang) * L / 2, Ay = -Math.cos(ang) * L / 2; const dash = []; for (let i = 0; i < 11; i++) { const m = mesh(new THREE.BoxGeometry(.05, .16, .02), M.neon('#ffffff'), Ax, Ay + .15 + i * .3, .1); solG.add(m); dash.push(m); }
    const sol = mesh(new THREE.SphereGeometry(.26, 20, 14), new THREE.MeshStandardMaterial({ color: col('#ffd23f'), emissive: col('#ffb300'), emissiveIntensity: 1 }), Ax, Ay + 3.6, .2); solG.add(sol); const gs = glow('#ffd36e', 2.2, .6); gs.position.copy(sol.position); solG.add(gs);
    const tS = textoPlano('SOL', { alto: .3, fondo: '#ffd23f' }); tS.position.set(Ax - .62, Ay + 3.6, .25); solG.add(tS);
    const arco = mesh(new THREE.TorusGeometry(.75, .025, 6, 40, ang), M.neon(PAL.acento), Ax, Ay, .1); arco.rotation.z = Math.PI / 2 - ang; solG.add(arco); const tA = textoPlano(Math.round(ang * 180 / Math.PI) + '°', { alto: .3, fondo: PAL.acento }); tA.position.set(Ax + Math.sin(ang / 2) * 1.15, Ay + Math.cos(ang / 2) * 1.15, .25); solG.add(tA);
    const fl = new THREE.Group(); for (let i = 0; i < 4; i++) { const m_ = manzanilla(.55); m_.position.set((i % 2) * .35 - .15, Math.floor(i / 2) * .32, 0); fl.add(m_); } fl.position.set(Ax + Math.sin(ang) * 3.3, Ay + Math.cos(ang) * 3.3, .25); solG.add(fl); const tF = textoPlano('FLORES', { alto: .26, fondo: '#ffffff' }); tF.position.set(fl.position.x + .1, fl.position.y + .65, .3); solG.add(tF);
    const ext = []; for (let i = 0; i < 5; i++) { const dd = L + .25 + i * .25; const m = mesh(new THREE.BoxGeometry(.05, .16, .02), M.neon(PAL.acento), Ax + Math.sin(ang) * dd, Ay + Math.cos(ang) * dd, .1); m.rotation.z = -ang; solG.add(m); ext.push(m); } solG.userData = { dash, ext, sol, arco, tA, tF, fl, tS }; }
  let _piso = false; w.userData.tick = t => { if (!_piso && w.parent) { _piso = true; w.parent.children.forEach(c => { if (c.geometry?.type === 'CircleGeometry' && c.geometry.parameters.radius === 30) c.visible = false; }); } const fase = t / T; const q = _ruta8(fase, ang, L); bail.h.position.set(q.x, q.y, .12); bail.h.rotation.z = q.rumbo; bail.b.userData.pose(t, { aletea: q.meneo ? .25 : 0, plegada: q.meneo ? .4 : 1, meneo: q.meneo, camina: !q.meneo });
    if (traza) traza.geometry.setDrawRange(0, Math.min(traza.userData.tot, Math.floor(clamp(fase / 2) * traza.userData.tot / 3) * 3 + 3));
    seg.forEach((f, i) => { const a = f.a + Math.sin(t * .8 + i) * .25; const x = q.x * .55 + Math.cos(a) * f.r, y = q.y * .55 + Math.sin(a) * f.r; f.h.position.set(x, y, .1); f.h.rotation.z = Math.atan2(q.y - y, q.x - x) + Math.sin(t * 3 + i) * .15; f.b.userData.pose(t + i, { aletea: 0, plegada: 1, camina: true }); });
    if (solG) { const u = solG.userData; const k1 = win(t, .1, .6), k2 = win(t, .5, 1.1), k3 = win(t, 1.0, 1.7); u.dash.forEach((m, i) => m.scale.setScalar(clamp(k1 * 11 - i) + .001)); u.sol.scale.setScalar(back(k1) + .001); u.tS.scale.setScalar(back(k1) + .001); u.arco.scale.setScalar(eout(k2) + .001); u.tA.scale.setScalar(back(k2) + .001); u.ext.forEach((m, i) => m.scale.setScalar(clamp(k3 * 6 - i) + .001)); u.fl.scale.setScalar(back(win(t, 1.4, 1.9)) + .001); u.tF.scale.setScalar(back(win(t, 1.5, 2.0)) + .001); u.fl.rotation.z = Math.sin(t * 2) * .1; u.sol.rotation.y = t; } };
  return w; }
// abejasFlores: las abejas salen de la colmena y van a un parche de flores guiándose por el olor (ondas de aroma que suben de las flores)
export function abejasFlores(p = {}) { const w = new THREE.Group(); const suelo = mesh(new THREE.CylinderGeometry(3.2, 3.2, .12, 48), M.std('#5c8f3a', .9), 0, -1.5, 0); w.add(suelo);
  const caja = new THREE.Group(); caja.position.set(-2.1, -1.45, -.6); w.add(caja); [0, 1, 2].forEach(i => caja.add(mesh(rbox(1.2, .5, 1.0, .04), M.std(['#f2e3c2', '#e9d3a6', '#f2e3c2'][i], .7), 0, .27 + i * .52, 0))); caja.add(mesh(rbox(1.35, .12, 1.15, .03), M.std('#b85a33', .6), 0, 1.62, 0)); caja.add(mesh(rbox(.4, .06, .05, .02), M.std('#2a1c10', .8), 0, .12, .52));
  const flores = new THREE.Group(); flores.position.set(1.6, -1.45, .2); w.add(flores); for (let i = 0; i < 7; i++) { const l = lavanda(2); l.scale.setScalar(.55); l.position.set(Math.cos(i * 2.4) * .7, 0, Math.sin(i * 2.4) * .5); flores.add(l); } for (let i = 0; i < 5; i++) { const m_ = manzanilla(.45); m_.position.set(Math.cos(i * 1.9 + 1) * .6, .75 + (i % 2) * .2, Math.sin(i * 1.9 + 1) * .4 + .3); flores.add(m_); }
  const ondas = []; for (let i = 0; i < 5; i++) { const o_ = mesh(new THREE.TorusGeometry(.4, .02, 6, 40), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: 0, toneMapped: false })); o_.rotation.x = Math.PI / 2; w.add(o_); ondas.push(o_); }
  const bs = [0, 1, 2, 3].map(i => { const b = abejaModel({}); b.scale.setScalar(.42); w.add(b); return { b, t0: (p.t0 ?? .2) + i * .45 }; });
  w.userData.tick = t => { ondas.forEach((o_, i) => { const ph = ((t * .5 + i / 5) % 1); o_.position.set(1.6, -.6 + ph * 2.2, .2); o_.scale.setScalar(.5 + ph * 1.6); o_.material.opacity = .5 * (1 - ph); });
    flores.children.forEach((c, i) => c.rotation.z = Math.sin(t * 1.5 + i) * .06);
    bs.forEach(({ b, t0 }, i) => { const k = ease(win(t, t0, t0 + 1.8)); const x = lerp(-2.1, 1.6 + Math.cos(i * 1.7) * .5, k), y = lerp(-.2, .1 + (i % 2) * .25, k) + Math.sin(k * Math.PI) * 1.0, z = lerp(-.2, .5 + Math.sin(i) * .3, k); b.position.set(x, y, z); b.visible = t > t0; b.rotation.y = k < 1 ? -.3 : Math.sin(t * 3 + i) * .8; if (k >= 1) { b.position.x += Math.sin(t * 4 + i) * .15; b.position.y += Math.sin(t * 5 + i) * .06; } b.userData.pose(t + i, { aletea: 1 }); }); };
  return w; }

// ---------------- MURCIÉLAGO 3D ----------------
function _ocultaPiso(w) { if (w.userData._piso || !w.parent) return; w.userData._piso = true; w.parent.children.forEach(c => { if (c.geometry?.type === 'CircleGeometry' && c.geometry.parameters.radius === 30) c.visible = false; }); }
const _ptsAlaAbierta = { E: [.42, -.05], Wr: [.82, .12], dedos: [[70, .72], [36, .95], [2, .88], [-34, .72]], B: [-.04, -.58] };
const _ptsAlaCerrada = { E: [.2, -.26], Wr: [.24, .22], dedos: [[-92, .52], [-97, .55], [-102, .55], [-108, .5]], B: [-.04, -.5] };
export function murcielagoModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const cuerpo = new THREE.Group(); g.add(cuerpo);
  const pel = new THREE.MeshStandardMaterial({ map: texPelajeOso(o.color || '#5a3d2b'), color: col('#ffffff'), roughness: .95, envMap: ENV, envMapIntensity: .25 });
  const tronco = mesh(new THREE.SphereGeometry(.26, 20, 16), pel); tronco.scale.set(.95, 1.45, .85); cuerpo.add(tronco); const pecho = mesh(new THREE.SphereGeometry(.2, 16, 12), M.std('#8a6a4c', .95), 0, .1, .1); pecho.scale.set(.9, 1.2, .6); cuerpo.add(pecho);
  const cab = new THREE.Group(); cab.position.set(0, .46, .02); cuerpo.add(cab); const cr = mesh(new THREE.SphereGeometry(.2, 20, 16), pel); cab.add(cr);
  const hoc = mesh(new THREE.SphereGeometry(.12, 14, 10), M.std('#6b4a36', .8), 0, -.04, .15); hoc.scale.set(.9, .8, 1.2); cab.add(hoc); cab.add(mesh(new THREE.SphereGeometry(.04, 10, 8), M.std('#1a1210', .3), 0, -.01, .29));
  const boca = mesh(new THREE.TorusGeometry(.04, .012, 6, 12, Math.PI), M.std('#2a1210', .6), 0, -.1, .25); boca.rotation.z = Math.PI; cab.add(boca);
  const ojoM = new THREE.MeshPhysicalMaterial({ color: col('#0e0907'), roughness: .1, clearcoat: 1, envMap: ENV, envMapIntensity: 1.5 }); const brillos = [];
  [-1, 1].forEach(s => { const oj = mesh(new THREE.SphereGeometry(.05, 14, 10), ojoM, s * .085, .05, .16); cab.add(oj); const b = mesh(new THREE.SphereGeometry(.016, 8, 6), M.neon('#ffffff'), s * .07, .07, .205); cab.add(b); const gl = glow('#fff1c0', .22, 0); gl.position.set(s * .085, .05, .22); cab.add(gl); brillos.push(gl);
    const or = new THREE.Group(); or.position.set(s * .12, .14, 0); cab.add(or); const oe = mesh(new THREE.ConeGeometry(.1, .32, 12), pel, 0, .16, 0); oe.scale.z = .45; or.add(oe); const oi = mesh(new THREE.ConeGeometry(.07, .24, 10), M.std('#c98f80', .7), 0, .14, .035); oi.scale.z = .3; or.add(oi); or.rotation.set(-.1, 0, -s * .35); u['oreja' + s] = or; });
  const garras = []; [-1, 1].forEach(s => { const pa = mesh(new THREE.CylinderGeometry(.03, .025, .2, 6), M.std('#3a2a20', .8), s * .09, -.44, 0); pa.rotation.z = s * .2; cuerpo.add(pa); const pie = new THREE.Group(); pie.position.set(s * .11, -.54, 0); cuerpo.add(pie); for (let k = 0; k < 4; k++) { const gz = mesh(new THREE.TorusGeometry(.04, .009, 5, 10, Math.PI * 1.1), M.std('#1a1210', .5), (k - 1.5) * .025, 0, 0); gz.rotation.y = Math.PI / 2; pie.add(gz); } garras.push(pie); });
  const memb = new THREE.MeshStandardMaterial({ color: col(o.membrana || '#3a2620'), roughness: .7, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .3, emissive: col('#2a1008'), emissiveIntensity: .25 }); const hueso = M.std('#2a1a14', .6);
  const alas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * .17, .2, 0); cuerpo.add(pv); const NT = 12; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NT * 9), 3)); const m = new THREE.Mesh(geo, memb); m.castShadow = true; pv.add(m); const hs = []; for (let i = 0; i < 6; i++) { const h = barraU(.022, .014, hueso); pv.add(h); hs.push(h); } const pul = mesh(new THREE.ConeGeometry(.02, .07, 5), hueso); pv.add(pul); return { pv, s, geo, hs, pul }; });
  const V = (x, y) => new THREE.Vector3(x, y, 0); const tmp = [];
  u.alas = (f, s) => { alas.forEach(A => { if (s != null && A.s !== s) return; const sx = A.s; const L = (a, b) => lerp(a, b, f); const E = V(sx * L(_ptsAlaCerrada.E[0], _ptsAlaAbierta.E[0]), L(_ptsAlaCerrada.E[1], _ptsAlaAbierta.E[1])); const Wr = V(sx * L(_ptsAlaCerrada.Wr[0], _ptsAlaAbierta.Wr[0]), L(_ptsAlaCerrada.Wr[1], _ptsAlaAbierta.Wr[1]));
    const T = _ptsAlaAbierta.dedos.map(([an, ln], i) => { const a = L(_ptsAlaCerrada.dedos[i][0], an) * Math.PI / 180, l = L(_ptsAlaCerrada.dedos[i][1], ln); return V(Wr.x + sx * Math.cos(a) * l, Wr.y + Math.sin(a) * l); }); const B = V(sx * L(_ptsAlaCerrada.B[0], _ptsAlaAbierta.B[0]), L(_ptsAlaCerrada.B[1], _ptsAlaAbierta.B[1])); const S0 = V(0, 0);
    const mid = (a, b, k = .28) => a.clone().add(b).multiplyScalar(.5).lerp(Wr, k); const P = A.geo.attributes.position.array; let n = 0; const tri = (a, b, c) => { [a, b, c].forEach(v => { P[n++] = v.x; P[n++] = v.y; P[n++] = v.z; }); };
    for (let i = 0; i < 3; i++) { const m_ = mid(T[i], T[i + 1]); tri(Wr, T[i], m_); tri(Wr, m_, T[i + 1]); } const m4 = mid(T[3], B, .2); tri(Wr, T[3], m4); tri(Wr, m4, B); tri(Wr, B, S0); tri(Wr, S0, E); tri(E, S0, Wr); const mB = mid(B, S0, .1); tri(B, S0, mB);
    A.geo.attributes.position.needsUpdate = true; A.geo.computeVertexNormals(); A.geo.computeBoundingSphere(); ponBarra(A.hs[0], S0, E); ponBarra(A.hs[1], E, Wr); T.forEach((tt, i) => ponBarra(A.hs[2 + i], Wr, tt)); A.pul.position.copy(Wr).add(V(0, .05)); }); };
  u.pose = (t, q = {}) => { let f = q.abre ?? 1, fl = q.flap ?? 0; if (q.vuela) { const ph = t * (q.vel || 9); fl = Math.sin(ph) * .85; f = .72 + .28 * Math.sin(ph + 1.2); cuerpo.position.y = -Math.sin(ph) * .05; }
    u.alas(clamp(f)); alas.forEach(A => { A.pv.rotation.y = -A.s * fl; A.pv.rotation.x = q.vuela ? Math.sin(t * (q.vel || 9) + .6) * .12 : 0; });
    cab.rotation.set(Math.sin(t * 1.3) * .08 + (q.cabX || 0), Math.sin(t * .9) * .25 + (q.mira || 0), 0); [-1, 1].forEach(s => { u['oreja' + s].rotation.x = -.1 + Math.sin(t * 3.1 + s) * .08; });
    const bl = Math.sin(t * 1.7) > .97 ? .15 : 1; brillos.forEach(b => b.material.opacity = (q.brillo ?? .5) * (.7 + .3 * Math.sin(t * 4))); garras.forEach(pie => pie.rotation.x = (q.agarra ?? 0) * 1.2); };
  u.pose(0, { abre: .1 }); return g; }
// murciélago volando de frente que aletea (para quiz, botones, persona, comentario). p = {fruta:true (lleva una fruta en la boca), escalaMurci, alzar}
export function murcielagoSolo(p = {}) { const w = new THREE.Group(); const b = murcielagoModel(p); const S = p.escalaMurci || 1.9; b.scale.setScalar(S); w.add(b); let fr = null; if (p.fruta) { fr = mesh(new THREE.SphereGeometry(.11, 16, 12), M.std('#b6c94a', .5)); fr.scale.set(1, 1.15, 1); fr.position.set(0, .34, .28); b.children[0].add(fr); }
  const gl = glow(PAL.acento, 4.5, .2); gl.position.z = -.8; w.add(gl); w.userData.tick = t => { b.userData.pose(t, { vuela: true, brillo: .6 }); b.position.y = (p.alzar || 0) + Math.sin(t * 2) * .1; b.rotation.y = Math.sin(t * .7) * .2; }; return w; }
function _cueva(w, o = {}) { const fondo = mesh(new THREE.PlaneGeometry(20, 16), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, W_, H_) => { const gr = c.createRadialGradient(W_ / 2, H_ * .55, 20, W_ / 2, H_ / 2, W_ * .7); gr.addColorStop(0, '#3a3042'); gr.addColorStop(1, '#0c0a10'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); c.globalAlpha = .18; for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#6a5a70' : '#000'; c.beginPath(); c.arc((i * 131) % W_, (i * 71) % H_, 6 + (i % 7) * 4, 0, 7); c.fill(); } c.globalAlpha = 1; }), roughness: 1 }), 0, 1, -4); w.add(fondo);
  const roca = M.std('#2b2530', .95); const techo = mesh(new THREE.BoxGeometry(14, 1.2, 4), roca, 0, (o.techoY ?? 3.4) + .6, -1); w.add(techo); for (let i = 0; i < 16; i++) { const st = mesh(new THREE.ConeGeometry(.1 + (i % 4) * .05, .5 + (i * 37 % 7) * .15, 7), roca, -6 + i * .8 + Math.sin(i) * .2, (o.techoY ?? 3.4) - .1 - (i * 37 % 7) * .07, -1.6 - (i % 3) * .6); st.rotation.x = Math.PI; w.add(st); }
  const luz = new THREE.PointLight(col('#9fb8ff'), 14, 10, 1.4); luz.position.set(1.5, 1.5, 3); w.add(luz); return o.techoY ?? 3.4; }
// murcielagoCuelga: cueva con el murciélago colgado boca abajo envuelto en sus alas (se mece, gira la cabeza) + colonia atrás. p.suelta: s → se suelta, cae, se voltea, abre las alas y sale volando
export function murcielagoCuelga(p = {}) { const w = new THREE.Group(); const ty = _cueva(w, { techoY: p.techoY ?? 3.0 }); const S = p.escalaMurci || 1.7;
  const b = murcielagoModel(p); b.scale.setScalar(S); w.add(b); const col_ = []; if (p.colonia !== false) for (let i = 0; i < 7; i++) { const c = murcielagoModel({ color: '#3a2a20' }); c.scale.setScalar(.7 + (i % 3) * .12); c.rotation.z = Math.PI; c.position.set(-3.2 + i * 1.05 + (i > 2 ? .9 : 0), ty - .55 * (.7 + (i % 3) * .12) - .02, -2.2 - (i % 2) * .7); c.userData.pose(0, { abre: .05, flap: 1.1, agarra: 1 }); w.add(c); col_.push(c); }
  const ts = p.suelta; const g = 9.8 * .35;
  w.userData.tick = t => { _ocultaPiso(w); col_.forEach((c, i) => { c.rotation.x = Math.sin(t * 1.1 + i) * .05; });
    const u_ = ts == null ? -1 : t - ts; if (u_ < 0) { b.rotation.set(0, Math.sin(t * .6) * .25, Math.PI + Math.sin(t * 1.2) * .06); b.position.set(0, ty - .56 * S, .3); b.userData.pose(t, { abre: .05, flap: 1.15, agarra: 1, cabX: 0, brillo: .6 }); }
    else { const yC = ty - .56 * S - g * u_ * u_ * .5; const kf = ease(win(u_, .1, .55)); const ko = eout(win(u_, .3, .7)); b.rotation.set(0, 0, Math.PI * (1 - kf)); const yv = Math.max(yC, lerp(ty - 2.6, 1.6, eout(win(u_, .55, 1.6)))); b.position.set(lerp(0, 1.2, eout(win(u_, .5, 2))), u_ < .55 ? yC : yv, lerp(.3, 1.6, eout(win(u_, .5, 2)))); b.userData.pose(t, ko < 1 ? { abre: ko, flap: lerp(1.15, 0, ko), agarra: 1 - ko } : { vuela: true, brillo: .6 }); } };
  return w; }
// murcielagoVuela: noche con luna; el murciélago vuela (los árboles pasan) y lanza ondas de eco ")" hacia una polilla; el eco vuelve. Sus ojos brillan = también ve.
export function murcielagoVuela(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(26, 16), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#0b1030'); gr.addColorStop(.7, '#28305e'); gr.addColorStop(1, '#3e3f6e'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 2, -6); w.add(cielo);
  const luna = mesh(new THREE.CircleGeometry(.75, 32), M.neon('#fff3cf'), -2.2, 3.4, -5.8); w.add(luna); const gL = glow('#fff3cf', 4, .4); gL.position.set(-2.2, 3.4, -5.7); w.add(gL); for (let i = 0; i < 40; i++) { const e = glow('#ffffff', .1 + (i % 3) * .05, .7); e.position.set(-9 + (i * 4.7) % 18, -1 + (i * 3.3) % 7, -5.9); w.add(e); }
  const arb = []; for (let i = 0; i < 9; i++) { const a = new THREE.Group(); const hh = 1.6 + (i * 37 % 5) * .35; a.add(mesh(new THREE.ConeGeometry(.7, hh, 7), M.std('#0b1a1a', .9), 0, hh / 2, 0)); a.position.set(-8 + i * 2, -3.3, -3.5 - (i % 2) * .8); w.add(a); arb.push(a); }
  const b = murcielagoModel(p); b.scale.setScalar(p.escalaMurci || 1.9); b.rotation.y = .55; w.add(b);
  const pol = new THREE.Group(); pol.add(mesh(new THREE.CapsuleGeometry(.04, .14, 4, 8), M.std('#d9c9a0', .8))); const pa = [-1, 1].map(s => { const a = mesh(new THREE.CircleGeometry(.16, 12), new THREE.MeshStandardMaterial({ color: col('#efe3c0'), side: THREE.DoubleSide, roughness: .8 })); a.position.x = s * .1; a.scale.y = .7; pol.add(a); return a; }); pol.position.set(2.4, 1.1, .3); pol.scale.setScalar(1.8); w.add(pol); const gP = glow('#fff3cf', .7, .5); pol.add(gP);
  const arcG = new THREE.TorusGeometry(1, .05, 6, 30, 1.3); arcG.rotateZ(-.65); const ida = [], vuelta = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(arcG, new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: 0, toneMapped: false })); w.add(m); ida.push(m); const v = new THREE.Mesh(arcG, new THREE.MeshBasicMaterial({ color: col('#ffffff'), transparent: true, opacity: 0, toneMapped: false })); v.rotation.z = Math.PI; w.add(v); vuelta.push(v); }
  const et = p.texto !== false ? textoPlano(p.texto || 'ECO', { alto: .3, fondo: PAL.acento }) : null; if (et) { w.add(et); }
  w.userData.tick = t => { _ocultaPiso(w); arb.forEach((a, i) => { a.position.x = ((-8 + i * 2 - t * 1.4) % 18 + 18) % 18 - 9; }); const bx = -1.15, by = .5 + Math.sin(t * 1.6) * .15; b.position.set(bx, by, .4); b.userData.pose(t, { vuela: true, brillo: .9, mira: .5 });
    pol.position.set(1.55 + Math.sin(t * 2.3) * .15, 1.9 + Math.sin(t * 3.1) * .15, .3); pa.forEach((a, i) => a.rotation.y = (i ? 1 : -1) * Math.sin(t * 30) * .9);
    const mx = bx + .35, my = by + .75; const dist = pol.position.x - mx; const P_ = .55;
    ida.forEach((m, i) => { const ph = ((t - .15) / P_ - i) ; const k = ph / 2.2; if (ph < 0 || k > 1) { m.material.opacity = 0; return; } m.position.set(mx + k * dist, my + (pol.position.y - my) * k, .4); m.scale.setScalar(.15 + k * .55); m.material.opacity = .95 * (1 - k * .6); });
    vuelta.forEach((m, i) => { const ph = ((t - .15) / P_ - i) - 2.2; const k = ph / 2.2; if (ph < 0 || k > 1) { m.material.opacity = 0; return; } m.position.set(pol.position.x - k * dist, pol.position.y + (my - pol.position.y) * k, .4); m.scale.setScalar(.6 - k * .35); m.material.opacity = .8 * (1 - k * .5); });
    if (et) { et.position.set(mx + dist * .45, my + .95, .5); et.scale.setScalar(back(win(t, .6, 1.0)) + .001); } };
  return w; }
// murcielagoGarras: de cerca, las patas agarradas a una rama: las garras se cierran solas con el peso (tendón que se enciende) y el cuerpo cuelga relajado
export function murcielagoGarras(p = {}) { const w = new THREE.Group(); _cueva(w, { techoY: 4.6 }); const rama = mesh(new THREE.CylinderGeometry(.22, .25, 9, 18), new THREE.MeshStandardMaterial({ map: texCorteza2('#5a4632', '#3a2c1e'), roughness: .9 }), 0, 1.9, 0); rama.rotation.z = Math.PI / 2; w.add(rama);
  const S = p.escalaMurci || 2.6; const b = murcielagoModel(p); b.scale.setScalar(S); b.rotation.z = Math.PI; b.position.set(0, 1.9 + .22 - .54 * S + .02 - .06, 0); w.add(b);
  const tend = [-1, 1].map(s => { const t_ = mesh(new THREE.CylinderGeometry(.03, .03, .7, 8), new THREE.MeshBasicMaterial({ color: col(PAL.acento), transparent: true, opacity: 0, toneMapped: false }), -s * .09 * S, 1.9 - .25, .18); w.add(t_); const gl = glow(PAL.acento, .8, 0); gl.position.set(-s * .09 * S, 1.75, .25); w.add(gl); return { t_, gl }; });
  const cierra = p.cierra ?? .8; w.userData.tick = t => { _ocultaPiso(w); const k = ease(win(t, cierra, cierra + .6)); b.rotation.x = Math.sin(t * 1.1) * .06 * (1 - .5 * k); b.rotation.y = Math.sin(t * .7) * .15; b.userData.pose(t, { abre: .05, flap: 1.15, agarra: lerp(.2, 1.15, k), brillo: .6 }); tend.forEach(({ t_, gl }) => { t_.material.opacity = .85 * k * (.75 + .25 * Math.sin(t * 6)); gl.material.opacity = .7 * k; }); };
  return w; }
// murcielagoFruta: de noche, el murciélago cruza con una fruta y suelta semillas que caen y germinan (siembra el bosque)
export function murcielagoFruta(p = {}) { const w = new THREE.Group(); const cielo = mesh(new THREE.PlaneGeometry(22, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#0c1433'); gr.addColorStop(1, '#2e3a66'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 2, -5); w.add(cielo); const luna = mesh(new THREE.CircleGeometry(.55, 32), M.neon('#fff3cf'), 2.6, 3.2, -4.8); w.add(luna); const gl = glow('#fff3cf', 3, .4); gl.position.set(2.6, 3.2, -4.7); w.add(gl);
  const suelo = mesh(new THREE.CylinderGeometry(3.4, 3.4, .14, 48), M.std('#3a2a1e', .95), 0, -1.5, 0); w.add(suelo); w.add(mesh(new THREE.CylinderGeometry(3.42, 3.42, .03, 48), M.std('#2f5a2a', .85), 0, -1.42, 0));
  const arbol = new THREE.Group(); arbol.position.set(-2.4, -1.45, -1.2); w.add(arbol); arbol.add(mesh(new THREE.CylinderGeometry(.14, .2, 2.4, 10), M.std('#4a3423', .9), 0, 1.2, 0)); for (let i = 0; i < 6; i++) arbol.add(mesh(new THREE.IcosahedronGeometry(.6, 1), M.std(['#1f4a2a', '#2a5a30'][i % 2], .9), Math.cos(i) * .6, 2.5 + (i % 3) * .3, Math.sin(i) * .5)); const frutas = []; for (let i = 0; i < 5; i++) { const f = mesh(new THREE.SphereGeometry(.1, 12, 10), M.std('#c7d24a', .5), Math.cos(i * 2) * .7, 2.2 + (i % 2) * .3, Math.sin(i * 2) * .5 + .3); arbol.add(f); frutas.push(f); }
  const b = murcielagoModel(p); b.scale.setScalar(p.escalaMurci || 1.5); w.add(b); const fr = mesh(new THREE.SphereGeometry(.11, 14, 10), M.std('#c7d24a', .5)); fr.position.set(0, .34, .28); b.children[0].add(fr);
  const T0 = p.t0 ?? .2, VEL = 1.0; const px = t => -1.9 + (t - T0) * VEL, py = t => .9 + Math.sin(t * 2) * .12; const semM = M.std('#2a1a10', .5), verde = M.std('#5aa63f', .6);
  const sems = [0, 1, 2, 3].map(i => { const s = mesh(new THREE.SphereGeometry(.07, 10, 8), semM); s.scale.set(1, .6, 1); w.add(s); const br = new THREE.Group(); br.add(mesh(new THREE.CylinderGeometry(.025, .03, .5, 6), verde, 0, .25, 0)); [-1, 1].forEach(k => { const h = hoja('#5aa63f', .32); h.position.set(k * .12, .5, 0); h.rotation.z = -k * 1.0; br.add(h); }); w.add(br); return { s, br, td: T0 + .5 + i * .5 }; });
  w.userData.tick = t => { _ocultaPiso(w); b.position.set(px(t), py(t), .4); b.rotation.y = .9; b.userData.pose(t, { vuela: true, brillo: .7, mira: .4 });
    sems.forEach(({ s, br, td }) => { const u_ = t - td; const x0 = px(td); const land = -1.38; const yF = py(td) + .2 - 4.9 * u_ * u_; s.visible = u_ > 0; s.position.set(x0, Math.max(land, yF), .4); const tl = u_ > 0 && yF <= land ? u_ - Math.sqrt(Math.max(0, (py(td) + .2 - land) / 4.9)) : -1; br.visible = tl > 0; br.position.set(x0, land, .4); br.scale.setScalar(Math.max(.001, eout(clamp(tl / .7)))); }); };
  return w; }
Object.assign(OBJETOS, { abeja2: p => abejaSola(p), abejaSola: p => abejaSola(p), panal: p => panal(p), abejaBaila: p => abejaBaila(p), abejaSol: p => abejaBaila({ ...p, sol: true, seguidoras: false }), abejasFlores: p => abejasFlores(p),
  murcielago: p => murcielagoSolo(p), murcielagoSolo: p => murcielagoSolo(p), murcielagoCuelga: p => murcielagoCuelga(p), murcielagoVuela: p => murcielagoVuela(p), murcielagoGarras: p => murcielagoGarras(p), murcielagoFruta: p => murcielagoFruta(p) });
Object.assign(API, { abejaModel, abejaSola, panal, abejaBaila, abejasFlores, murcielagoModel, murcielagoSolo, murcielagoCuelga, murcielagoVuela, murcielagoGarras, murcielagoFruta });
const _sfxAnim1212 = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (['abeja2', 'abejaSola', 'abejaBaila', 'abejaSol', 'abejasFlores'].includes(o) || ['abejaSola'].includes(p.objeto)) e.push({ t: st + .1, tipo: 'abeja', d: Math.max(.5, d - .3) }); if (['murcielagoVuela'].includes(o)) e.push({ t: st + .15, tipo: 'eco', d: d - .3 }); if (['murcielago', 'murcielagoSolo', 'murcielagoFruta'].includes(o) || p.objeto === 'murcielagoSolo') e.push({ t: st + .2, tipo: 'alas', d: Math.max(.5, d - .5) }); if (o === 'murcielagoCuelga' && p.suelta != null) e.push({ t: st + p.suelta + .3, tipo: 'whoosh' }, { t: st + p.suelta + .6, tipo: 'alas', d: d - p.suelta - .8 }); if (o === 'murcielagoGarras') e.push({ t: st + (p.cierra ?? .8) + .3, tipo: 'clic' }); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador', 'botones'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxAnim1212(st, d, p)]; });

// ---------------- plantilla AEROPUERTO (formato POV "me pararon en el aeropuerto") ----------------
// p = {modo:'rayos'|'revision'|'llegadas', persona {novio}, guardia {persona}, accion, aroma, alerta (fracción en que suena la alarma, .5), pantalla (texto de la pantalla en 'revision'),
//      lugar ('TU CIUDAD': pantalla de llegadas), llega (fracción en que la caja frena frente a la cámara, .45), sticker, stickerY, stickerT, titulo}
export function maletaViaje(o = {}) { const g = new THREE.Group(); const c = M.std(o.color || PAL.acento, .35, .1); g.add(mesh(rbox(1.1, 1.45, .55, .14), c, 0, .85, 0)); for (let i = 0; i < 4; i++) g.add(mesh(rbox(.06, 1.3, .58, .03), M.std(o.color || PAL.acento, .5, .1), -.36 + i * .24, .85, 0));
  const met = M.std('#b8bcc4', .25, .9); [-1, 1].forEach(s => g.add(mesh(new THREE.CylinderGeometry(.025, .025, .7, 8), met, s * .25, 1.85, -.2))); g.add(mesh(rbox(.6, .08, .08, .03), M.std('#2a2a2a', .6), 0, 2.2, -.2)); [-1, 1].forEach(s => [-1, 1].forEach(z => g.add(mesh(new THREE.SphereGeometry(.07, 10, 8), M.std('#1a1a1a', .6), s * .45, .07, z * .2))));
  const tag = mesh(rbox(.22, .3, .02, .02), M.std('#ffe08a', .6), .58, 1.3, .1); tag.rotation.z = .2; g.add(tag); return g; }
function texRayosX(p, k = 1, alerta = 0, ok = false) { return canvasTex(768, 512, (c, w, h, kk = k, al = alerta) => { c.fillStyle = '#05121f'; c.fillRect(0, 0, w, h); const X = w * clamp(kk); c.save(); c.beginPath(); c.rect(0, 0, X, h); c.clip();
  c.strokeStyle = '#4ad1ff'; c.lineWidth = 10; c.fillStyle = 'rgba(40,140,255,.25)'; rr(c, 110, 90, 540, 340, 40); c.fill(); c.stroke(); c.fillStyle = 'rgba(80,230,140,.45)'; [[180, 150, 160, 90], [190, 270, 200, 110], [430, 300, 160, 90]].forEach(([x, y, a, b]) => { c.beginPath(); c.ellipse(x + a / 2, y + b / 2, a / 2, b / 2, .2, 0, 7); c.fill(); });
  c.fillStyle = 'rgba(255,150,40,.95)'; const cx = 500, cy = 190; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; c.lineTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 50 + 22); } c.closePath(); c.fill(); c.fillStyle = 'rgba(255,220,120,1)'; c.fillRect(cx - 48, cy - 58, 96, 34);
  if (al > 0) { c.strokeStyle = ok ? '#3ddc84' : (Math.sin(al * 30) > 0 ? '#ff3b3b' : '#ffd23f'); c.lineWidth = 9; c.setLineDash(ok ? [] : [22, 14]); c.strokeRect(cx - 100, cy - 90, 200, 200); c.setLineDash([]); c.fillStyle = ok ? '#3ddc84' : '#ff3b3b'; c.font = '900 64px P'; c.textAlign = 'center'; c.fillText(ok ? '✓' : '?', cx + 140, cy - 40); }
  c.restore(); c.fillStyle = 'rgba(74,209,255,.9)'; c.fillRect(X - 4, 0, 8, h); c.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < h; y += 6) c.fillRect(0, y, w, 2);
  c.fillStyle = '#4ad1ff'; c.font = '800 30px P'; c.textAlign = 'left'; c.fillText(ok ? (p.pantalla || 'DESODORANTE NATURAL · SIN ALUMINIO') : 'RAYOS X · BANDA 2', 24, 42); }); }
function texLlegadas(p) { return canvasTex(1024, 384, (c, w, h) => { c.fillStyle = '#0b1220'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = '900 58px P'; c.textAlign = 'left'; c.fillText('LLEGADAS  ·  EQUIPAJE', 36, 78); c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(0, 104, w, 3);
  [['EV 07', p.lugar || 'TU CIUDAD', 'EN BANDA'], ['EV 12', 'MEDELLÍN', 'A TIEMPO'], ['EV 21', 'CALI', 'A TIEMPO']].forEach((r, i) => { c.font = '800 46px P'; c.fillStyle = i ? '#cfe3ff' : '#ffffff'; c.fillText(r[0], 36, 175 + i * 82); c.fillText(r[1], 230, 175 + i * 82); c.fillStyle = i ? '#7fd1ff' : '#3ddc84'; c.textAlign = 'right'; c.fillText(r[2], w - 36, 175 + i * 82); c.textAlign = 'left'; }); }); }
function _terminal(sc, o = {}) { const g = new THREE.Group(); sc.add(g); const pared = mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1734'); gr.addColorStop(.62, '#22325e'); gr.addColorStop(.63, '#1a1f2a'); gr.addColorStop(1, '#141820'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = i % 3 ? '#ffd27a' : '#ff5a5a'; c.globalAlpha = .8; c.fillRect((i * 97) % w, h * .6 + (i * 13) % 14, 3, 3); } c.globalAlpha = 1; for (let i = 0; i < 30; i++) { c.fillStyle = '#ffffff'; c.fillRect((i * 151) % w, (i * 37) % (h * .5), 2, 2); } }), toneMapped: false, fog: false }), 0, 4, -6.5); g.add(pared);
  const marco = M.std('#c9ced6', .3, .7); for (let i = -6; i <= 6; i++) g.add(mesh(new THREE.BoxGeometry(.12, 12, .12), marco, i * 2, 5, -6.3)); for (let j = 0; j < 4; j++) g.add(mesh(new THREE.BoxGeometry(26, .1, .12), marco, 0, 1.5 + j * 2.6, -6.3));
  const av = avionetaModel({ color: PAL.acento }); av.scale.setScalar(1.6); av.position.set(4.5, 2.0, -9); av.rotation.y = .4; sc.add(av); g.userData.av = av;
  const piso = mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d9dde3'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8bec8'; c.lineWidth = 3; for (let i = 0; i <= w; i += 64) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } }), roughness: .18, metalness: .1, envMap: ENV, envMapIntensity: .6 })); piso.material.map.wrapS = piso.material.map.wrapT = THREE.RepeatWrapping; piso.material.map.repeat.set(5, 5); piso.rotation.x = -Math.PI / 2; piso.position.y = .005; piso.receiveShadow = true; g.add(piso);
  const letrero = mesh(rbox(5.2, .8, .12, .06), M.std('#0b1220', .4), 0, 7.4, -3); g.add(letrero); letrero.visible = !!o.conLetrero; const lt = mesh(new THREE.PlaneGeometry(5.0, .62), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#0b1220'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = '900 76px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.letrero || 'CONTROL DE SEGURIDAD', w / 2, h / 2 + 4); }), toneMapped: false }), 0, 7.4, -2.93); g.add(lt); lt.visible = !!o.conLetrero;
  [[-1, '#7fd1ff'], [1, '#ffd27a']].forEach(([s, c_]) => { const l = new THREE.PointLight(col(c_), 22, 14, 1.4); l.position.set(s * 4, 6, 2); g.add(l); }); return g; }
def('aeropuerto', (p) => {
  const E = estudio({ bg: '#121826', fogNear: 22, fogFar: 50 }); const sc = E.sc, cam = E.cam; const cp = capa(); cam.userData.off = 0; E.piso.visible = false; E.motas.visible = false; const modo = p.modo || 'rayos';
  const T = _terminal(sc, { letrero: modo === 'llegadas' ? 'LLEGADAS  ·  EQUIPAJE' : 'CONTROL DE SEGURIDAD' }); const chis = chispasN(sc, 22); const al0 = (p.alerta ?? .45);
  let upd = () => {}; const gris = M.std('#9aa3ad', .35, .6), negro = M.std('#1c2128', .5, .3);
  if (modo === 'rayos' || modo === 'revision') {
    const maq = new THREE.Group(); maq.position.set(modo === 'revision' ? 1.8 : 0, 0, modo === 'revision' ? -2.2 : -.4); sc.add(maq); maq.add(mesh(rbox(3.0, 1.5, 1.8, .12), M.std('#e8ebef', .35, .2), 0, 1.75, 0)); maq.add(mesh(new THREE.BoxGeometry(2.9, .16, 1.82), M.neon(PAL.acento), 0, 2.42, 0)); const hue = mesh(new THREE.BoxGeometry(3.05, .9, 1.25), negro, 0, 1.6, 0); maq.add(hue);
    const cort = []; [-1, 1].forEach(s => { for (let i = 0; i < 6; i++) { const cu = mesh(new THREE.BoxGeometry(.02, .8, .19), M.std('#3a3f48', .8), s * 1.53, 1.62, -.5 + i * .2); maq.add(cu); cort.push({ cu, s, i }); } });
    const banda = mesh(new THREE.BoxGeometry(9, .14, 1.1), new THREE.MeshStandardMaterial({ map: canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#22262c'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3f48'; for (let i = 0; i < w; i += 32) c.fillRect(i, 0, 6, h); }), roughness: .6 }), 0, 1.15, 0); banda.material.map.wrapS = THREE.RepeatWrapping; banda.material.map.repeat.set(6, 1); maq.add(banda); maq.add(mesh(new THREE.BoxGeometry(9, .95, 1.0), gris, 0, .6, 0));
    const baliza = new THREE.Group(); baliza.position.set(1.0, 2.68, .3); maq.add(baliza); baliza.add(mesh(new THREE.CylinderGeometry(.16, .18, .3, 16), new THREE.MeshStandardMaterial({ color: col('#ff3b3b'), emissive: col('#ff1a1a'), emissiveIntensity: 0, transparent: true, opacity: .9 }))); const gB = glow('#ff3b3b', 2.6, 0); baliza.add(gB); const luzB = new THREE.PointLight(col('#ff3b3b'), 0, 8, 1.5); baliza.add(luzB);
    const rx = textoPlano('RAYOS X', { alto: .34, fondo: '#0b1220', color: '#4ad1ff' }); rx.position.set(0, 1.95, .93); maq.add(rx); const mal = maletaViaje({ color: p.colorMaleta || '#2f6fdf' }); mal.scale.setScalar(.55); mal.rotation.y = Math.PI / 2; maq.add(mal);
    const tx = texRayosX(p, 0, 0, modo === 'revision'); const mon = new THREE.Group(); if (modo === 'revision') { mon.position.set(-1.7, 0, -2.6); mon.rotation.y = .25; } else mon.position.set(0, 0, -1.4); sc.add(mon); mon.add(mesh(new THREE.CylinderGeometry(.06, .06, 5, 10), gris, 0, 7.3, -.1)); mon.add(mesh(rbox(3.6, 2.45, .16, .08), negro, 0, 4.4, 0)); const pant = mesh(new THREE.PlaneGeometry(3.45, 2.3), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }), 0, 4.4, .085); mon.add(pant); const gM = glow('#4ad1ff', 6, .18); gM.position.set(0, 4.4, -.3); mon.add(gM);
    const gu = persona(p.guardia || { tono: 3, peinado: 'corto', barba: false, ropa: '#1f2d4a', pelo: '#1a120c', gafas: true }); gu.position.set(modo === 'revision' ? -1.15 : -2.3, 0, modo === 'revision' ? -.1 : -1.7); gu.rotation.y = modo === 'revision' ? .35 : .35; sc.add(gu);
    const nv = modo === 'rayos' ? persona(p.persona || { tono: 1, peinado: 'corto', barba: true, ropa: '#e2725b' }) : null; if (nv) { nv.position.set(2.0, 0, .3); nv.rotation.y = -.6; sc.add(nv); }
    let mesa = null, fr = null, bandeja = null; if (modo === 'revision') { mesa = mesh(rbox(4.2, .14, 1.6, .05), M.std('#c9ced6', .3, .7), .4, 1.6, 1.1); sc.add(mesa); sc.add(mesh(new THREE.BoxGeometry(4.0, 1.6, 1.4), gris, .4, .8, 1.1)); bandeja = new THREE.Group(); bandeja.position.set(.75, 1.68, 1.3); sc.add(bandeja); bandeja.add(mesh(rbox(1.7, .22, 1.2, .08), M.std('#5a6270', .5, .2), 0, .1, 0)); bandeja.add(mesh(rbox(1.5, .06, 1.0, .03), M.std('#3a4150', .6), 0, .2, 0)); fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.42); fr.position.set(0, .25, .05); bandeja.add(fr); mal.visible = false; T.userData.av.visible = false; }
    const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1600, cls: modo === 'rayos' ? 'alerta' : '', rot: -6 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
    upd = (t, d) => { const kx = win(t, 0, d * al0); mal.position.set(lerp(-4.0, 0, eout(kx)), 1.23, 0); cort.forEach(({ cu, s, i }) => { const near = Math.abs(mal.position.x - s * 1.53) < .9; cu.rotation.z = near ? Math.sin(t * 12 + i) * .25 : Math.sin(t * 2 + i) * .03; });
      banda.material.map.offset.x = -t * (kx < 1 ? .8 : 0); const ka = modo === 'revision' ? 1 : win(t, d * al0, d * al0 + .1); const kscan = modo === 'revision' ? 1 : win(t, d * .12, d * al0);
      redraw(tx, kscan, modo === 'revision' ? clamp(win(t, .3, .5)) : (ka > 0 ? (t - d * al0) + .01 : 0), modo === 'revision');
      if (modo === 'rayos') { const on = ka > 0; gB.material.opacity = on ? .55 + .4 * Math.sin(t * 14) : 0; luzB.intensity = on ? 25 + 20 * Math.sin(t * 14) : 0; baliza.children[0].material.emissiveIntensity = on ? 1.2 : 0; baliza.rotation.y = t * 8; }
      else { gB.material.opacity = 0; }
      animPersona(gu, t, { accion: modo === 'revision' ? (t > d * .45 ? 'oler' : 'hablar') : (ka > 0 ? 'señalar' : 'hablar'), k: eout(win(t, modo === 'revision' ? d * .45 : d * al0, (modo === 'revision' ? d * .45 : d * al0) + .4)), hablar: .4 });
      if (nv) animPersona(nv, t, { accion: ka > 0 ? (p.accion || 'sorpresa') : 'pensar', k: eout(win(t, d * al0, d * al0 + .4)) });
      if (fr) { const kj = win(t, d * .2, d * .2 + .7); fr.position.y = .25 + Math.sin(kj * Math.PI) * .9; fr.rotation.y = (1 - eout(kj)) * 6.28 * (kj > 0 ? 1 : 0); animFrasco(fr, t, { expr: 'feliz', saluda: kj >= 1, brazosArriba: kj > 0 && kj < 1 }); animChispas(chis, d * .2 + .55, t, .75, 2.6, 1.4); }
      if (modo === 'rayos') { const kz = win(t, 0, d); cam.position.set(lerp(-1.6, .1, kz) + (ka > 0 && ka < 1 ? Math.sin(t * 80) * .06 : 0), lerp(4.4, 3.8, kz), lerp(12.8, 11.0, eout(kz))); cam.lookAt(lerp(-1.0, 0, kz), 2.85, 0); }
      else { const kz = win(t, 0, d); cam.position.set(lerp(.5, .1, kz), lerp(3.8, 3.5, kz), lerp(11.2, 9.6, eout(kz))); cam.lookAt(0, 2.6, .4); }
      if (st) st.set(win(t, p.stickerT ?? (modo === 'rayos' ? d * al0 + .15 : d * .55), (p.stickerT ?? (modo === 'rayos' ? d * al0 + .15 : d * .55)) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); };
  } else { // LLEGADAS: banda de equipaje que da la vuelta; la caja de envío sale por la cortina, frena frente a la cámara, se abre y sale el frasco
    const pant = mesh(new THREE.PlaneGeometry(4.2, 1.575), new THREE.MeshBasicMaterial({ map: texLlegadas(p), toneMapped: false }), 0, 4.5, -3.5); sc.add(pant); sc.add(mesh(rbox(4.4, 1.75, .1, .05), negro, 0, 4.5, -3.58));
    const Lr = 2.6, Rr = 1.5; const per = 2 * Lr * 2 + 2 * Math.PI * Rr; const ruta = s => { s = ((s % per) + per) % per; if (s < 2 * Lr) return [Lr - s, Rr, Math.PI]; s -= 2 * Lr; if (s < Math.PI * Rr) { const a = s / Rr; return [-Lr - Math.sin(a) * Rr, Math.cos(a) * Rr, Math.PI + a]; } s -= Math.PI * Rr; if (s < 2 * Lr) return [-Lr + s, -Rr, 0]; s -= 2 * Lr; const a = s / Rr; return [Lr + Math.sin(a) * Rr, -Math.cos(a) * Rr, a]; };
    const cin = new THREE.Group(); cin.position.set(0, 0, .2); sc.add(cin); const isla = mesh(rbox(2 * Lr + .2, .7, 2 * Rr - .9, .2), M.std('#c9ced6', .25, .8), 0, .35, 0); cin.add(isla); const base = mesh(rbox(2 * Lr + 2 * Rr + 1.4, .45, 2 * Rr + 1.4, .3), M.std('#4a515c', .5, .4), 0, .22, 0); cin.add(base);
    const NS = 46; const lam = new THREE.InstancedMesh(rbox(.36, .08, .8, .03), M.std('#2a2f37', .5, .3), NS); cin.add(lam); const mo = new THREE.Object3D();
    const borde = mesh(new THREE.TorusGeometry(1, .03, 6, 80), M.neon(PAL.acento)); borde.rotation.x = Math.PI / 2; borde.scale.set(Lr + Rr + .7, Rr + .7, 1); borde.position.y = .5; cin.add(borde);
    const cortina = new THREE.Group(); cortina.position.set(Lr + .6, 0, -Rr - .5); cin.add(cortina); cortina.add(mesh(rbox(2.2, 2.6, .5, .08), M.std('#5a626e', .4, .5), 0, 1.6, -.3)); const tiras = []; for (let i = 0; i < 7; i++) { const tr = mesh(new THREE.BoxGeometry(.24, 1.1, .03), M.std('#1a1d22', .8), -.75 + i * .25, 1.0, .0); cortina.add(tr); tiras.push(tr); }
    const mals = ['#d62839', '#2f6fdf', '#f2c14e'].map((c_, i) => { const m = maletaViaje({ color: c_ }); m.scale.setScalar(.5); cin.add(m); return { m, s0: i * 4.2 + 1.2 }; });
    const cj = cajaEnvio({}); cj.userData.abrir(0); cj.userData.cinta.scale.x = 1; cj.userData.cinta2.scale.y = 1; cj.scale.setScalar(.36); cin.add(cj); const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.36); sc.add(fr); fr.visible = false;
    const sIni = 4 * Lr + Math.PI * Rr - .2, sFin = per + Lr; // la caja sale por la cortina (atrás a la derecha), da la curva y frena al frente, en el centro
    const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1650, cls: '', rot: -6 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null;
    upd = (t, d) => { const tl = d * (p.llega ?? .5); const vel = (sFin - sIni) / tl; const tt = Math.min(t, tl) + (t > tl ? Math.min(.25, t - tl) * .5 : 0); const sCin = tt * vel;
      for (let i = 0; i < NS; i++) { const [x, z, a] = ruta(i / NS * per + sCin); mo.position.set(x, .62, z); mo.rotation.set(0, -a, 0); mo.updateMatrix(); lam.setMatrixAt(i, mo.matrix); } lam.instanceMatrix.needsUpdate = true;
      mals.forEach(({ m, s0 }) => { const [x, z, a] = ruta(s0 + sCin); m.position.set(x, .66, z); m.rotation.set(0, -a, 0); });
      const [cx, cz, ca] = ruta(Math.min(sFin, sIni + sCin)); cj.position.set(cx, .66 + .18 + (t > tl ? Math.abs(Math.sin((t - tl) * 10)) * .08 * Math.exp(-(t - tl) * 5) : 0), cz); cj.rotation.y = -ca + Math.PI / 2;
      tiras.forEach((tr, i) => { tr.rotation.x = Math.sin(t * 9 + i) * .08 * (t < tl ? 1 : .3); });
      const ka = ease(win(t, tl + .45, tl + .85)); cj.userData.cinta.scale.x = Math.max(.001, 1 - ka); cj.userData.cinta2.scale.y = Math.max(.001, 1 - ka); cj.userData.abrir(ka); const kf = win(t, tl + .8, tl + 1.35); fr.visible = kf > 0; fr.position.set(cx * (1 - eout(kf)), lerp(1.0, .62, eout(kf)) + Math.sin(kf * Math.PI) * 1.1, cz + .2 + 1.0 * eout(kf)); fr.rotation.y = (1 - eout(kf)) * 6.28;
      animFrasco(fr, t, { expr: 'feliz', saluda: kf >= 1, brazosArriba: kf > 0 && kf < 1 }); animChispas(chis, tl + .8, t, fr.position.x, 1.4, fr.position.z);
      const kc = ease(win(t, 0, tl + 1.2)); cam.position.set(lerp(2.4, .1, kc), lerp(6.0, 3.3, kc), lerp(12.5, 7.8, kc)); cam.lookAt(lerp(.8, 0, kc), lerp(2.2, 1.25, kc), lerp(-.4, 1.2, kc));
      if (st) st.set(win(t, p.stickerT ?? tl + 1.1, (p.stickerT ?? tl + 1.1) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); };
  }
  return { sc, cam, cp, upd(t, d) { E.tick(t); if (T.userData.av) { T.userData.av.position.x = 4.5 - t * .6; T.userData.av.userData.tick(t); } upd(t, d); } };
});
SFX.aeropuerto = (st, d, p) => { const m = p.modo || 'rayos'; const e = []; if (m === 'rayos') { const a = d * (p.alerta ?? .45); e.push({ t: st + .05, tipo: 'banda', d: a }, { t: st + a, tipo: 'sirena' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? a + .15) + .15, tipo: 'golpe' }); }
  if (m === 'revision') { e.push({ t: st + .3, tipo: 'beep2' }, { t: st + d * .2, tipo: 'whoosh' }, { t: st + d * .2 + .7, tipo: 'pop' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .55) + .15, tipo: 'golpe' }); }
  if (m === 'llegadas') { const tl = d * (p.llega ?? .5); e.push({ t: st + .05, tipo: 'banda', d: tl + .3 }, { t: st + tl + .45, tipo: 'cinta' }, { t: st + tl + .8, tipo: 'whoosh' }, { t: st + tl + 1.3, tipo: 'pop' }); if (p.sticker) e.push({ t: st + (p.stickerT ?? tl + 1.1) + .15, tipo: 'golpe' }); } return e; };
Object.assign(API, { maletaViaje, texRayosX });

// ---------------- (2026-12-13) TORTUGA MARINA 3D (decimoséptimo animal) ----------------
function texCaparazon(base = '#6b5a2e', borde = '#2e2412', claro = '#a88b4a') { return canvasTex(1024, 512, (c, w, h) => { c.fillStyle = borde; c.fillRect(0, 0, w, h);
  const filas = [[0, .3, 5], [.3, .78, 8], [.78, 1, 26]]; let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  filas.forEach(([v0, v1, n], fi) => { for (let i = 0; i < n; i++) { const x0 = i / n * w, x1 = (i + 1) / n * w, y0 = v0 * h, y1 = v1 * h; const g = 5; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const gr = c.createRadialGradient(cx, cy, 2, cx, cy, Math.max(x1 - x0, y1 - y0) * .7); gr.addColorStop(0, claro); gr.addColorStop(.55, base); gr.addColorStop(1, borde); c.fillStyle = gr; c.beginPath(); c.moveTo(x0 + g, y0 + g); c.lineTo(x1 - g, y0 + g); c.lineTo(x1 - g, y1 - g); c.lineTo(x0 + g, y1 - g); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(30,20,8,.35)'; c.lineWidth = 2; for (let k = 0; k < 7; k++) { const a = r() * 6.28; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (x1 - x0) * .45, cy + Math.sin(a) * (y1 - y0) * .45); c.stroke(); }
    c.fillStyle = 'rgba(255,230,170,.10)'; for (let k = 0; k < 12; k++) c.fillRect(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 6, 3); } }); }); }
function texPielTortuga(base = '#8a7a52', esc = '#5b4d2c') { return canvasTex(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 22) for (let x = (y / 22 % 2) * 11; x < w; x += 22) { c.fillStyle = esc; c.beginPath(); c.ellipse(x, y, 9, 7, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,200,.18)'; c.beginPath(); c.ellipse(x - 2, y - 2, 4, 3, 0, 0, 7); c.fill(); } }); }
// mira a +x. o = {cria (tortuguita oscura), color}. userData.pose(t, {nada 0-1, camina 0-1, cava 0-1, cabeza})
export function tortugaModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const cuerpo = new THREE.Group(); g.add(cuerpo);
  const cria = !!o.cria; const tex = cria ? texCaparazon('#3b3a33', '#121210', '#5d5b4f') : texCaparazon(o.color || '#6b5a2e'); const piel = new THREE.MeshStandardMaterial({ map: texPielTortuga(cria ? '#4a4a44' : '#8a7a52', cria ? '#26261f' : '#5b4d2c'), roughness: .6, envMap: ENV, envMapIntensity: .5 });
  const sg = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); const cap = mesh(sg, new THREE.MeshPhysicalMaterial({ map: tex, roughness: .35, clearcoat: .6, clearcoatRoughness: .3, envMap: ENV, envMapIntensity: .8 })); cap.scale.set(1.25, .5, 1.0); cuerpo.add(cap);
  const quilla = mesh(new THREE.TorusGeometry(1, .035, 6, 64), M.std(cria ? '#1d1d19' : '#3a2e16', .5)); quilla.rotation.x = Math.PI / 2; quilla.scale.set(1.25, 1.0, 1); cuerpo.add(quilla);
  const pl = mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.std(cria ? '#3a3a33' : '#e6d29a', .6)); pl.scale.set(1.2, .2, .95); cuerpo.add(pl);
  const cuello = mesh(new THREE.CylinderGeometry(.2, .26, .5, 14), piel, 1.25, .02, 0); cuello.rotation.z = Math.PI / 2 + .25; cuerpo.add(cuello);
  const cab = new THREE.Group(); cab.position.set(1.55, .1, 0); cuerpo.add(cab); const cr = mesh(new THREE.SphereGeometry(.3, 24, 18), piel); cr.scale.set(1.35, .85, .9); cab.add(cr);
  const pico = mesh(new THREE.ConeGeometry(.12, .2, 12), M.std('#2b2418', .4), .4, -.05, 0); pico.rotation.z = -Math.PI / 2; pico.scale.set(1, 1, 1.6); cab.add(pico);
  const ojoM = new THREE.MeshPhysicalMaterial({ color: col('#0b0907'), roughness: .1, clearcoat: 1, envMap: ENV, envMapIntensity: 1.4 }); const ojos = [-1, 1].map(s => { const e = mesh(new THREE.SphereGeometry(.075, 14, 10), ojoM, .2, .08, s * .21); cab.add(e); cab.add(mesh(new THREE.SphereGeometry(.022, 8, 6), M.neon('#ffffff'), .26, .12, s * .26)); return e; });
  const aleta = (L, Wd) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(Wd * .9, L * .15, Wd * .7, L * .75, Wd * .15, L); sh.bezierCurveTo(-Wd * .2, L * .7, -Wd * .35, L * .3, 0, 0); const geo = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 14 }); geo.rotateX(Math.PI / 2); return mesh(geo, piel); };
  const aletas = []; [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(.7, -.06, s * .78); cuerpo.add(pv); const a = aleta(1.55, .5); a.scale.z = s; a.rotation.y = s * .0; pv.add(a); a.rotation.z = 0; a.position.set(0, 0, 0); a.rotation.set(0, s > 0 ? -.55 : Math.PI + .55, 0); aletas.push({ pv, s, del: true });
    const pt = new THREE.Group(); pt.position.set(-.95, -.08, s * .55); cuerpo.add(pt); const b = aleta(.62, .38); b.rotation.set(0, s > 0 ? -1.2 : Math.PI + 1.2, 0); pt.add(b); aletas.push({ pv: pt, s, del: false }); });
  const cola = mesh(new THREE.ConeGeometry(.08, .3, 8), piel, -1.32, -.04, 0); cola.rotation.z = Math.PI / 2; cuerpo.add(cola);
  u.cab = cab; u.pose = (t, q = {}) => { const na = q.nada ?? 0, ca = q.camina ?? 0, cv = q.cava ?? 0;
    aletas.forEach(({ pv, s, del }) => { if (del) { const f = Math.sin(t * 3.2); pv.rotation.set(s * (f * .75 * na), (ca ? Math.sin(t * 5 + (s > 0 ? 0 : Math.PI)) * .5 * ca : 0) + s * f * .2 * na, -f * .25 * na); }
      else { pv.rotation.set(s * Math.sin(t * 3.2 + 1) * .25 * na, cv ? Math.sin(t * 7 + (s > 0 ? 0 : Math.PI)) * .7 * cv : Math.sin(t * 5 + (s > 0 ? Math.PI : 0)) * .3 * ca, 0); } });
    cuerpo.position.y = Math.sin(t * 3.2 * 2) * .04 * na + Math.abs(Math.sin(t * 5)) * .05 * ca; cuerpo.rotation.z = Math.sin(t * 3.2) * .05 * na; cab.rotation.set(0, Math.sin(t * .8) * .2 + (q.cabeza || 0), Math.sin(t * 1.1) * .08);
    const bl = Math.sin(t * 1.3 + 2) > .97 ? .15 : 1; ojos.forEach(e => e.scale.y = bl); };
  u.pose(0, {}); return g; }
function _fondoMar(w, o = {}) { const fondo = mesh(new THREE.PlaneGeometry(22, 18), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#7fe0ff'); gr.addColorStop(.2, '#1f9fd0'); gr.addColorStop(.6, '#0b4f78'); gr.addColorStop(1, '#04192c'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 1, -5); w.add(fondo);
  const rayos = []; for (let i = 0; i < 8; i++) { const r = mesh(new THREE.PlaneGeometry(.6, 11), new THREE.MeshBasicMaterial({ color: col('#e6fbff'), transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), -4.2 + i * 1.2, 2, -4.4); r.rotation.z = .25; r.castShadow = false; w.add(r); rayos.push(r); }
  const arena = mesh(new THREE.PlaneGeometry(22, 8), M.std('#c8b27a', .95), 0, -2.4, -1); arena.rotation.x = -Math.PI / 2; w.add(arena); const piedras = []; for (let i = 0; i < 9; i++) { const pd = mesh(new THREE.DodecahedronGeometry(.18 + (i % 3) * .1, 0), M.std(['#7d7466', '#5f5a52', '#968b78'][i % 3], .9), -4 + i * 1.05, -2.3, -2.5 + (i % 2) * 1.2); w.add(pd); piedras.push(pd); }
  const algas = []; for (let i = 0; i < 6; i++) { const al = new THREE.Group(); al.position.set(-4.5 + i * 1.8 + (i % 2) * .4, -2.4, -3 + (i % 3) * .6); w.add(al); for (let k = 0; k < 5; k++) { const sg = mesh(new THREE.CylinderGeometry(.05, .07, .55, 6), M.std(['#2e8b57', '#3aa36a', '#1f6e44'][i % 3], .7), 0, .27 + k * .5, 0); al.add(sg); } algas.push(al); }
  const mot = []; for (let i = 0; i < 36; i++) { const s = glow('#dff8ff', .05 + (i % 4) * .03, .4); s.position.set(((i * 37) % 90) / 10 - 4.5, ((i * 53) % 70) / 10 - 2.5, ((i * 29) % 30) / 10 - 2); w.add(s); mot.push(s); }
  const bub = burbujas(w, 14, 3);
  return t => { _ocultaPiso(w); rayos.forEach((r, i) => r.material.opacity = .05 + .04 * Math.sin(t * 1.2 + i)); algas.forEach((a, i) => a.children.forEach((s, k) => s.rotation.z = Math.sin(t * 1.4 + i + k * .5) * .12 * (k + 1) * .4)); mot.forEach((s, i) => s.position.y += Math.sin(t + i) * .002); bub(t); }; }
export function tortugaSola(p = {}) { const w = new THREE.Group(); const tt = tortugaModel(p); const S = p.escalaTortuga || 1.05; tt.scale.setScalar(S); tt.position.y = (p.alzar || 0); tt.rotation.y = p.mira ?? -.6; tt.rotation.x = .25; w.add(tt); const gl = glow('#7fe0ff', 4, .22); gl.position.set(0, p.alzar || 0, -.8); w.add(gl);
  w.userData.tick = t => { tt.userData.pose(t, { nada: 1 }); tt.position.y = (p.alzar || 0) + Math.sin(t * 1.6) * .12; tt.rotation.y = (p.mira ?? -.6) + Math.sin(t * .7) * .12; }; return w; }
export function tortugaNada(p = {}) { const w = new THREE.Group(); const tk = _fondoMar(w); const tt = tortugaModel(p); tt.scale.setScalar(p.escalaTortuga || 1); w.add(tt);
  w.userData.tick = t => { tk(t); const x = lerp(-2.6, 2.2, ease(clamp(t / 4.5))); tt.position.set(x, .4 + Math.sin(t * 1.5) * .25, 0); tt.rotation.set(.18, -.35, Math.sin(t * 1.6) * .06); tt.userData.pose(t, { nada: 1 }); }; return w; }
// nidoCorte: corte de la arena con ~70 huevos; el sol calienta, el termómetro sube y los huevos pasan de azul (más machos) a rosado (más hembras)
export function nidoCorte(p = {}) { const w = new THREE.Group(); const t0 = p.sube ?? .8, dur = p.durSube || 1.8; const fija = p.calor;
  const tx = canvasTex(512, 320, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#f1d9a0'); gr.addColorStop(.35, '#d9b878'); gr.addColorStop(1, '#9c7a45'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 2600; i++) { c.fillStyle = r() < .5 ? 'rgba(90,60,25,.25)' : 'rgba(255,245,210,.3)'; c.fillRect(r() * W_, r() * H_, 2, 2); }
    c.fillStyle = 'rgba(60,38,15,.55)'; c.beginPath(); c.ellipse(W_ * .5, H_ * .66, W_ * .2, H_ * .25, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(60,38,15,.35)'; c.fillRect(W_ * .47, 0, W_ * .06, H_ * .45); });
  const bloque = mesh(new THREE.BoxGeometry(4.6, 2.9, 1.4), [M.std('#c9a96a', .95), M.std('#c9a96a', .95), M.std('#e8cf98', .95), M.std('#9c7a45', .95), new THREE.MeshStandardMaterial({ map: tx, roughness: .95 }), M.std('#c9a96a', .95)], 0, -.6, 0); w.add(bloque);
  const N = 70; const hm = new THREE.MeshPhysicalMaterial({ color: col('#f6f1e4'), roughness: .35, clearcoat: .5, emissive: col('#7fc8ff'), emissiveIntensity: .0, envMap: ENV, envMapIntensity: .8 }); const hv = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 14, 10), hm, N); const mo = new THREE.Object3D(); let s = 9; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < N; i++) { const a = r() * 6.28, rr = Math.sqrt(r()); mo.position.set(Math.cos(a) * rr * .85, -.6 - .22 + Math.sin(a) * rr * .62, .72 + r() * .05 - .02); mo.updateMatrix(); hv.setMatrixAt(i, mo.matrix); } w.add(hv);
  const sol = new THREE.Group(); sol.position.set(-1.7, 2.3, -.5); w.add(sol); const sm = mesh(new THREE.SphereGeometry(.42, 24, 18), new THREE.MeshStandardMaterial({ color: col('#ffd23f'), emissive: col('#ffb300'), emissiveIntensity: 1 })); sol.add(sm); const gs = glow('#ffd36e', 3, .5); sol.add(gs); const rayos = []; for (let i = 0; i < 10; i++) { const rr_ = mesh(new THREE.BoxGeometry(.06, .3, .04), M.neon('#ffd36e')); const a = i / 10 * 6.28; rr_.position.set(Math.cos(a) * .7, Math.sin(a) * .7, 0); rr_.rotation.z = a - Math.PI / 2; sol.add(rr_); rayos.push(rr_); }
  const ondas = []; for (let i = 0; i < 4; i++) { const o_ = mesh(new THREE.TorusGeometry(.5, .02, 6, 30, Math.PI), new THREE.MeshBasicMaterial({ color: col('#ff8a3d'), transparent: true, opacity: 0, toneMapped: false })); w.add(o_); ondas.push(o_); }
  const term = termometro3D(); term.scale.setScalar(.7); term.position.set(1.85, .9, .2); w.add(term);
  const tF = textoPlano('ARENA FRÍA', { alto: .3, fondo: '#7fc8ff' }), tC = textoPlano('ARENA CALIENTE', { alto: .3, fondo: '#ff8a3d' }); [tF, tC].forEach(x => { x.position.set(.25, 1.35, .75); w.add(x); });
  const mF = textoPlano('MÁS MACHOS', { alto: .32, fondo: '#2f80ed', color: '#ffffff' }), mH = textoPlano('MÁS HEMBRAS', { alto: .32, fondo: '#ff5fa2', color: '#ffffff' }); [mF, mH].forEach(x => { x.position.set(-1.15, .45, .82); w.add(x); });
  const cF = col('#7fc8ff'), cH = col('#ff6fae'), cb = new THREE.Color();
  w.userData.tick = t => { const k = fija != null ? fija : ease(win(t, t0, t0 + dur)); term.userData.nivel(lerp(.2, .95, k)); sm.material.emissiveIntensity = .5 + k; gs.material.opacity = .25 + .5 * k; sol.scale.setScalar(.75 + .35 * k); sol.rotation.z = t * .4; rayos.forEach((rr_, i) => rr_.scale.y = .6 + k * (1 + .3 * Math.sin(t * 6 + i)));
    cb.copy(cF).lerp(cH, k); hm.emissive.copy(cb); hm.emissiveIntensity = .9; hm.color.copy(cb).lerp(col('#ffffff'), .12);
    ondas.forEach((o_, i) => { const ph = (t * .6 + i / 4) % 1; o_.position.set(-.2, .95 + ph * 1.1, .6); o_.scale.setScalar(.6 + ph * .5); o_.material.opacity = k * .55 * (1 - ph); });
    tF.material.opacity = 1 - clamp(k * 2); tC.material.opacity = clamp(k * 2 - 1); tF.visible = tF.material.opacity > .01; tC.visible = tC.material.opacity > .01; mF.visible = k < .5; mH.visible = k >= .5; const pulse = 1 + .05 * Math.sin(t * 6); mF.scale.setScalar(pulse); mH.scale.setScalar(pulse * back(clamp((k - .5) * 4))); };
  return w; }
function _playaNoche(w, o = {}) { const cielo = mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#050a1c'); gr.addColorStop(.7, '#16234a'); gr.addColorStop(1, '#2a3a6a'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 5.2, -9); w.add(cielo);
  for (let i = 0; i < 60; i++) { const st = glow('#ffffff', .05 + (i % 3) * .04, .8); st.position.set(((i * 67) % 240) / 10 - 12, 3 + ((i * 41) % 70) / 10, -8.8); w.add(st); }
  const luna = mesh(new THREE.CircleGeometry(.75, 40), M.neon('#fff3c8'), 3.2, 5.6, -8.7); w.add(luna); const gl = glow('#fff3c8', 5, .45); gl.position.set(3.2, 5.6, -8.6); w.add(gl);
  const mar = mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ color: col('#0d2f55'), roughness: .25, metalness: .2, envMap: ENV, envMapIntensity: .6 }), 0, -.02, -6.5); mar.rotation.x = -Math.PI / 2; w.add(mar);
  const refl = mesh(new THREE.PlaneGeometry(1.4, 12), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, W_, 0); gr.addColorStop(0, 'rgba(255,243,200,0)'); gr.addColorStop(.5, 'rgba(255,243,200,.75)'); gr.addColorStop(1, 'rgba(255,243,200,0)'); c.fillStyle = gr; for (let y = 0; y < H_; y += 6) c.fillRect(0, y, W_, 3); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 2.4, .01, -6); refl.rotation.x = -Math.PI / 2; refl.rotation.z = -.18; w.add(refl);
  const olas = []; for (let i = 0; i < 4; i++) { const ol = mesh(new THREE.BoxGeometry(14, .03, .1), new THREE.MeshBasicMaterial({ color: col('#dff3ff'), transparent: true, opacity: .5 }), 0, .03, 0); w.add(ol); olas.push(ol); }
  const arena = mesh(new THREE.PlaneGeometry(30, 10), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, W_, H_) => { c.fillStyle = '#b39a6a'; c.fillRect(0, 0, W_, H_); let s = 4; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280; for (let i = 0; i < 1800; i++) { c.fillStyle = r() < .5 ? 'rgba(70,50,25,.25)' : 'rgba(255,240,200,.2)'; c.fillRect(r() * W_, r() * H_, 2, 2); } }), roughness: .95 }), 0, .02, 3); arena.rotation.x = -Math.PI / 2; w.add(arena);
  const luz = new THREE.DirectionalLight(col('#cfdcff'), 1.4); luz.position.set(3, 6, -4); w.add(luz);
  return t => { _ocultaPiso(w); olas.forEach((ol, i) => { const ph = (t * .25 + i / 4) % 1; ol.position.z = lerp(-3.5, -1.95, ph); ol.material.opacity = .55 * Math.sin(ph * Math.PI); }); refl.material.opacity = .8 + .2 * Math.sin(t * 3); }; }
// tortuguitas: nacen del nido en la arena y corren al mar guiadas por el reflejo de la luna (bajan por la pendiente)
export function tortuguitas(p = {}) { const w = new THREE.Group(); const tk = _playaNoche(w); const t0 = p.sale ?? .4; const nido = new THREE.Group(); nido.position.set(-1.6, 0, 2.2); w.add(nido); const mont = mesh(new THREE.SphereGeometry(.9, 24, 12, 0, 6.28, 0, Math.PI / 2), M.std('#a38a5c', .95)); mont.scale.y = .35; nido.add(mont); const hueco = mesh(new THREE.CircleGeometry(.4, 24), M.std('#4a3a22', 1), 0, .3, 0); hueco.rotation.x = -Math.PI / 2; nido.add(hueco);
  const N = p.n || 9; const cr = Array.from({ length: N }, (_, i) => { const c = tortugaModel({ cria: true }); c.scale.setScalar(.27); w.add(c); return { c, ts: t0 + i * .28, dx: Math.sin(i * 2.1) * .9, v: .55 + (i % 3) * .08 }; });
  const dst = new THREE.Vector3(2.4, 0, -2.2);
  w.userData.tick = t => { tk(t); cr.forEach(({ c, ts, dx, v }, i) => { const a = t - ts; if (a < 0) { c.visible = false; return; } c.visible = true; const sal = clamp(a / .35); const L = 6.2; const k = clamp((a - .35) * v / L * 1.6); const x0 = -1.6 + Math.sin(i) * .25, z0 = 2.2; const x1 = dst.x + dx * .8, z1 = dst.z;
    c.position.set(lerp(x0, x1, k), (sal < 1 ? .25 + Math.sin(sal * Math.PI) * .25 : .07) - (k > .92 ? (k - .92) * 2 : 0), lerp(z0, z1, k)); c.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); c.userData.pose(t + i, { camina: 1 }); c.visible = k < .99; }); };
  return w; }
// tortugaPlaya: la hembra sale del mar a la playa donde nació (camino punteado que se dibuja), cava con las aletas de atrás y pone huevos
export function tortugaPlaya(p = {}) { const w = new THREE.Group(); const tk = _playaNoche(w); const tt = tortugaModel(p); tt.scale.setScalar(.75); w.add(tt); const tp = p.pone ?? 2.2;
  const pts = []; for (let i = 0; i < 26; i++) { const k = i / 25; pts.push(new THREE.Vector3(lerp(3.4, -.4, k), .05, lerp(-2.6, 1.6, k) + Math.sin(k * 3) * .4)); } const dots = pts.map(v => { const d = mesh(new THREE.SphereGeometry(.05, 8, 6), M.neon(PAL.acento), v.x, v.y, v.z); w.add(d); return d; });
  const huevos = []; for (let i = 0; i < 8; i++) { const h = mesh(new THREE.SphereGeometry(.09, 12, 10), M.std('#f6f1e4', .4)); w.add(h); huevos.push(h); } const hoyo = mesh(new THREE.CircleGeometry(.38, 24), M.std('#3f3120', 1), -1.15, .03, 1.85); hoyo.rotation.x = -Math.PI / 2; w.add(hoyo);
  w.userData.tick = t => { tk(t); const k = ease(clamp(t / (tp - .2))); const i_ = Math.min(25, Math.floor(k * 25)); const v = pts[i_]; tt.position.set(v.x, .14, v.z); const nx = pts[Math.min(25, i_ + 1)], pv = pts[Math.max(0, i_ - 1)]; tt.rotation.y = Math.atan2(-(nx.z - pv.z), nx.x - pv.x) || tt.rotation.y; dots.forEach((d, j) => d.scale.setScalar(j <= i_ + 1 ? 1 + .3 * Math.sin(t * 6 + j) : .001));
    const cv = t > tp ? 1 : 0; tt.userData.pose(t, { camina: k < 1 ? 1 : 0, cava: cv }); hoyo.scale.setScalar(.001 + eout(win(t, tp, tp + .8)));
    const back_ = new THREE.Vector3(-.95 * .75, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), tt.rotation.y).add(tt.position); hoyo.position.set(back_.x, .03, back_.z);
    huevos.forEach((h, j) => { const a = t - (tp + .6 + j * .22); h.visible = a > 0; h.position.set(back_.x + Math.sin(j * 2) * .12, Math.max(.06, .45 - a * a * 6), back_.z + Math.cos(j * 2) * .1); }); };
  return w; }
function _pilaHuevos(caliente) { const w = new THREE.Group(); const disco = mesh(new THREE.CylinderGeometry(1.2, 1.3, .3, 32), M.std('#d9b878', .95), 0, -.15, 0); w.add(disco); const c = caliente ? '#ff6fae' : '#7fc8ff';
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = Math.sqrt(i / 14) * .75; const h = mesh(new THREE.SphereGeometry(.2, 14, 10), new THREE.MeshPhysicalMaterial({ color: col(c).lerp(col('#ffffff'), .55), emissive: col(c), emissiveIntensity: .45, roughness: .35, clearcoat: .5 }), Math.cos(a) * r, .15 + (i > 9 ? .3 : 0), Math.sin(a) * r); w.add(h); }
  const ic = caliente ? mesh(new THREE.SphereGeometry(.3, 20, 14), new THREE.MeshStandardMaterial({ color: col('#ffd23f'), emissive: col('#ffb300'), emissiveIntensity: 1 }), 0, 1.5, 0) : mesh(new THREE.OctahedronGeometry(.3, 0), new THREE.MeshStandardMaterial({ color: col('#bfe8ff'), emissive: col('#7fc8ff'), emissiveIntensity: .8 }), 0, 1.5, 0); w.add(ic); const g_ = glow(caliente ? '#ffb300' : '#7fc8ff', 1.8, .5); g_.position.y = 1.5; w.add(g_);
  w.userData.tick = t => { ic.rotation.y = t * 1.2; ic.position.y = 1.5 + Math.sin(t * 2) * .08; }; return w; }

// ---------------- (2026-12-13) ARMADILLO 3D (decimoctavo animal) ----------------
function texArmadillo(tres = false) { return canvasTex(512, 512, (c, w, h) => { const base = tres ? '#b59a62' : '#8f7d6a', osc = tres ? '#6e5a34' : '#4e4236'; c.fillStyle = base; c.fillRect(0, 0, w, h);
  const z0 = tres ? .4 : .32, z1 = tres ? .6 : .68; // v: 0 = cola (atrás), 1 = cabeza (adelante)
  for (let y = 0; y < h; y += 16) { const v = 1 - y / h; if (v > z0 && v < z1) continue; for (let x = ((y / 16) % 2) * 9; x < w; x += 18) { c.fillStyle = osc; c.beginPath(); c.ellipse(x, y, 8, 6.5, 0, 0, 7); c.fill(); c.fillStyle = base; c.beginPath(); c.ellipse(x, y - 1, 6, 4.5, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,215,.22)'; c.fillRect(x - 3, y - 4, 4, 2); } }
  const nb = tres ? 3 : 9; for (let b = 0; b < nb; b++) { const v0 = z0 + (z1 - z0) * b / nb, v1 = z0 + (z1 - z0) * (b + 1) / nb; const y0 = (1 - v1) * h, y1 = (1 - v0) * h; const gr = c.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, osc); gr.addColorStop(.25, base); gr.addColorStop(.8, base); gr.addColorStop(1, osc); c.fillStyle = gr; c.fillRect(0, y0, w, y1 - y0); c.fillStyle = 'rgba(40,30,20,.35)'; for (let x = 0; x < w; x += 12) c.fillRect(x, y0 + 3, 2, (y1 - y0) - 6); } }); }
// mira a +x. o = {tres (armadillo de tres bandas, más corto y amarillento), cria}. userData.pose(t, {camina 0-1, olfatea 0-1, infla 0-1})
export function armadilloModel(o = {}) { const g = new THREE.Group(); const u = g.userData; const cuerpo = new THREE.Group(); g.add(cuerpo); const tres = !!o.tres;
  const conchaM = new THREE.MeshPhysicalMaterial({ map: texArmadillo(tres), roughness: .45, clearcoat: .35, clearcoatRoughness: .5, envMap: ENV, envMapIntensity: .7 });
  const perfil = tres ? [[-.85, .02], [-.8, .35], [-.6, .6], [-.2, .72], [.2, .72], [.6, .6], [.8, .35], [.86, .02]] : [[-1.05, .02], [-1.0, .38], [-.8, .62], [-.4, .72], [0, .74], [.4, .72], [.8, .6], [1.0, .38], [1.06, .02]];
  const conG = latheX(perfil, 40); const con = mesh(conG, conchaM); con.scale.set(1, .9, .95); con.position.y = .55; cuerpo.add(con);
  const L0 = tres ? -.85 : -1.05, L1 = -L0; const z0 = tres ? .4 : .32, z1 = tres ? .6 : .68; const nb = tres ? 3 : 9; const anillos = [];
  for (let b = 0; b <= nb; b++) { const v = z0 + (z1 - z0) * b / nb; const x = lerp(L0, L1, v); const rr = .72 * (1 - Math.pow(x / (L1 * 1.05), 4) * .5); const an = mesh(new THREE.TorusGeometry(rr, .028, 6, 40, Math.PI), M.std(tres ? '#5e4b2a' : '#3e342b', .5)); an.rotation.y = Math.PI / 2; an.scale.set(.95, .9, 1); an.position.set(x, .55, 0); cuerpo.add(an); anillos.push(an); }
  const panza = mesh(new THREE.SphereGeometry(1, 28, 14), M.std('#d9b6a0', .8)); panza.scale.set(L1 * .92, .32, .6); panza.position.y = .42; cuerpo.add(panza);
  const cab = new THREE.Group(); cab.position.set(L1 + .02, .62, 0); cuerpo.add(cab); const crane = mesh(latheX([[0, .26], [.18, .25], [.4, .18], [.62, .1], [.72, .06], [.74, .001]], 24), new THREE.MeshStandardMaterial({ map: texArmadillo(tres), roughness: .5, envMap: ENV, envMapIntensity: .6 })); crane.scale.set(1, .85, 1); cab.add(crane);
  const nariz = mesh(new THREE.SphereGeometry(.07, 12, 8), M.std('#3b2a25', .35), .73, 0, 0); cab.add(nariz);
  const ojoM = new THREE.MeshPhysicalMaterial({ color: col('#0b0907'), roughness: .1, clearcoat: 1, envMap: ENV }); [-1, 1].forEach(s => { cab.add(mesh(new THREE.SphereGeometry(.04, 10, 8), ojoM, .2, .1, s * .19)); });
  const orejas = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(.05, .17, s * .12); cab.add(pv); const sh = new THREE.Shape(); sh.moveTo(-.06, 0); sh.bezierCurveTo(-.09, .14, -.03, .3, 0, .32); sh.bezierCurveTo(.03, .3, .09, .14, .06, 0); const e = mesh(new THREE.ShapeGeometry(sh, 10), new THREE.MeshStandardMaterial({ color: col('#b48e7a'), roughness: .7, side: THREE.DoubleSide })); e.rotation.y = s * .5; pv.add(e); pv.rotation.x = s * .35; return pv; });
  const cola = mesh(latheX([[0, .14], [.4, .1], [.9, .06], [1.3, .025], [1.42, .001]], 16), new THREE.MeshStandardMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { c.fillStyle = tres ? '#b59a62' : '#8f7d6a'; c.fillRect(0, 0, W_, H_); c.fillStyle = 'rgba(40,30,20,.5)'; for (let y = 0; y < H_; y += 14) c.fillRect(0, y, W_, 4); }), roughness: .5 }));
  const colaP = new THREE.Group(); colaP.position.set(L0 + .05, .45, 0); colaP.rotation.y = Math.PI; colaP.rotation.z = .35; colaP.add(cola); cuerpo.add(colaP); if (tres) cola.scale.setScalar(.35);
  const patas = []; [[.55, 1], [.55, -1], [-.55, 1], [-.55, -1]].forEach(([x, s], i) => { const pv = new THREE.Group(); pv.position.set(x * (tres ? .8 : 1), .32, s * .42); cuerpo.add(pv); pv.add(mesh(new THREE.CylinderGeometry(.09, .1, .32, 10), M.std('#8a6a58', .7), 0, -.16, 0)); for (let k = -1; k <= 1; k++) { const un = mesh(new THREE.ConeGeometry(.025, .13, 6), M.std('#e9dcc6', .4), .08, -.3, k * .05); un.rotation.z = -Math.PI / 2 - .3; pv.add(un); } patas.push({ pv, i }); });
  u.cab = cab; u.pose = (t, q = {}) => { const ca = q.camina ?? 0, ol = q.olfatea ?? 0, inf = q.infla ?? 0;
    patas.forEach(({ pv, i }) => { pv.rotation.z = Math.sin(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * .5 * ca; });
    cuerpo.position.y = Math.abs(Math.sin(t * 9)) * .03 * ca; cab.rotation.z = -.25 + Math.sin(t * 7) * .12 * ol - .1 * ol; cab.rotation.y = Math.sin(t * 2.3) * .2 * ol; orejas.forEach((e, j) => e.rotation.z = Math.sin(t * 3 + j) * .1);
    colaP.rotation.y = Math.PI + Math.sin(t * 4.5) * .12 * ca; con.scale.set(1, .9 * (1 + .14 * inf), .95 * (1 + .18 * inf)); panza.scale.set(L1 * .92, .32 * (1 + .5 * inf), .6 * (1 + .3 * inf)); };
  u.pose(0, {}); return g; }
export function armadilloSolo(p = {}) { const w = new THREE.Group(); const a = armadilloModel(p); const S = p.escalaArma || 1.25; a.scale.setScalar(S); a.position.y = (p.alzar || 0) - .3; a.rotation.y = p.mira ?? -.55; w.add(a); const gl = glow('#ffd9a8', 3.5, .2); gl.position.set(0, (p.alzar || 0) + .4, -.8); w.add(gl);
  w.userData.tick = t => { a.userData.pose(t, { camina: p.camina ? 1 : 0, olfatea: 1 }); a.rotation.y = (p.mira ?? -.55) + Math.sin(t * .7) * .12; }; return w; }
// armadilloCuatro: la mamá y sus 4 crías idénticas que aparecen una por una con su número
export function armadilloCuatro(p = {}) { const w = new THREE.Group(); const t0 = p.aparecen ?? .5; const ma = armadilloModel({}); ma.scale.setScalar(1.0); ma.position.set(-.2, .2, -1.2); ma.rotation.y = -.35; w.add(ma);
  const bebes = [0, 1, 2, 3].map(i => { const b = armadilloModel({}); b.scale.setScalar(.42); b.position.set(-1.4 + i * .93, -.55, 1.0); b.rotation.y = -.5; w.add(b); const an = mesh(new THREE.TorusGeometry(.55, .025, 6, 40), M.neon(PAL.acento)); an.rotation.x = Math.PI / 2; an.position.set(b.position.x + .05, -.53, 1.0); w.add(an); const tn = textoPlano(String(i + 1), { alto: .32, fondo: PAL.acento }); tn.position.set(b.position.x, .45, 1.1); w.add(tn); return { b, an, tn, ts: t0 + i * .35 }; });
  w.userData.tick = t => { _ocultaPiso(w); ma.userData.pose(t, { olfatea: .6 }); bebes.forEach(({ b, an, tn, ts }, i) => { const k = back(win(t, ts, ts + .4)); b.scale.setScalar(.42 * k + .0001); an.scale.setScalar(k + .0001); tn.scale.setScalar(k + .0001); b.userData.pose(t + i * .01, { olfatea: .8 }); an.material.opacity = 1; }); };
  return w; }
// huevoCuatro: un solo óvulo (célula con núcleo) se divide en 2, luego en 4, y cada célula se vuelve una cría idéntica
export function huevoCuatro(p = {}) { const w = new THREE.Group(); const t0 = p.divide ?? .6; const cm = new THREE.MeshPhysicalMaterial({ color: col('#ffd9e6'), roughness: .15, transmission: .5, transparent: true, opacity: .75, clearcoat: 1, emissive: col('#ff9fc0'), emissiveIntensity: .25, envMap: ENV, envMapIntensity: 1.2, depthWrite: false });
  const cel = [0, 1, 2, 3].map(i => { const g = new THREE.Group(); w.add(g); const m = mesh(new THREE.SphereGeometry(.7, 32, 24), cm); m.castShadow = false; g.add(m); const nu = mesh(new THREE.SphereGeometry(.2, 16, 12), M.std('#c2185b', .4, 0, '#7a0f3a')); g.add(nu); const b = armadilloModel({}); b.scale.setScalar(.38); b.position.y = -.25; b.rotation.y = -.5; g.add(b); return { g, m, nu, b }; });
  const gl = glow('#ff9fc0', 4, .3); w.add(gl); const fl = glow('#ffffff', 3, 0); w.add(fl);
  const pos4 = [[-1.15, .9], [1.15, .9], [-1.15, -1.1], [1.15, -1.1]];
  w.userData.tick = t => { _ocultaPiso(w); const k1 = ease(win(t, t0, t0 + .7)), k2 = ease(win(t, t0 + 1.1, t0 + 1.8)), k3 = ease(win(t, t0 + 2.2, t0 + 2.7));
    cel.forEach(({ g, m, nu, b }, i) => { const sx = i % 2 ? 1 : -1, sy = i < 2 ? 1 : -1; const x = lerp(0, sx * .9, k1) * (1 - k2) + pos4[i][0] * k2, y = lerp(0, -.1, k1) * (1 - k2) + pos4[i][1] * k2 * .9; g.position.set(x, y, 0);
      const sc_ = lerp(1, .78, k1) * lerp(1, .8, k2); m.scale.setScalar(sc_ * (1 + .03 * Math.sin(t * 3 + i))); nu.scale.setScalar(sc_ * (1 - k3)); b.scale.setScalar(.38 * back(k3) + .0001); b.userData.pose(t + i * .01, { olfatea: .7 }); m.material.opacity = .75 - .4 * k3;
      g.visible = k1 > 0 || i === 0; if (k1 <= 0) g.position.set(0, 0, 0); });
    fl.material.opacity = Math.max(Math.sin(clamp((t - t0) / .4) * Math.PI), Math.sin(clamp((t - t0 - 1.1) / .4) * Math.PI)) * .7; };
  return w; }
// armadilloRio: bajo el agua de un río: camina por el fondo aguantando la respiración (anillo que se llena hasta 6 MIN) o 'flota' inflándose en la superficie
export function armadilloRio(p = {}) { const w = new THREE.Group(); const modo = p.modo || 'camina'; const fondo = mesh(new THREE.PlaneGeometry(22, 18), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (c, W_, H_) => { const gr = c.createLinearGradient(0, 0, 0, H_); gr.addColorStop(0, '#b8e0c8'); gr.addColorStop(.18, '#4f9a86'); gr.addColorStop(.6, '#1f5a50'); gr.addColorStop(1, '#0a221e'); c.fillStyle = gr; c.fillRect(0, 0, W_, H_); }), toneMapped: false, fog: false }), 0, 1, -5); w.add(fondo);
  const lecho = mesh(new THREE.PlaneGeometry(22, 8), M.std('#6d6248', .95), 0, -1.6, -1); lecho.rotation.x = -Math.PI / 2; w.add(lecho); for (let i = 0; i < 16; i++) w.add(mesh(new THREE.DodecahedronGeometry(.12 + (i % 4) * .06, 0), M.std(['#8a8070', '#5f5a52', '#a39a85'][i % 3], .9), -5 + i * .7, -1.55, -2.2 + (i % 3) * 1.1));
  const sup = mesh(new THREE.PlaneGeometry(22, 8), new THREE.MeshBasicMaterial({ color: col('#dff8ef'), transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false }), 0, 2.6, -1); sup.rotation.x = Math.PI / 2; w.add(sup);
  const a = armadilloModel({}); a.scale.setScalar(.95); w.add(a); const bub = []; for (let i = 0; i < 10; i++) { const b = mesh(new THREE.SphereGeometry(.05 + (i % 3) * .03, 10, 8), new THREE.MeshPhysicalMaterial({ color: col('#e8fff8'), transparent: true, opacity: .45, roughness: 0, clearcoat: 1 })); w.add(b); bub.push(b); }
  let anillo = null; if (modo === 'camina' && p.anillo !== false) { anillo = []; for (let i = 0; i < 60; i++) { const ang = i / 60 * Math.PI * 2; const d = mesh(new THREE.SphereGeometry(.04, 8, 6), M.neon(PAL.acento), 1.25 + Math.sin(ang) * .55, 2.1 + Math.cos(ang) * .55, .5); w.add(d); anillo.push(d); } const tx = textoPlano(p.texto || '6 MIN', { alto: .28, fondo: PAL.acento }); tx.position.set(1.25, 2.1, .55); w.add(tx); anillo.tx = tx; }
  w.userData.tick = t => { _ocultaPiso(w); if (modo === 'camina') { const x = lerp(-2.4, 1.0, clamp(t / 4.5)); a.position.set(x, -1.6, 0); a.rotation.set(0, -.25, 0); a.userData.pose(t, { camina: 1, olfatea: .5 }); } else { const k = ease(win(t, .2, 1.4)); a.position.set(lerp(-1.6, .6, clamp(t / 4)), lerp(-1.2, 2.05, k) + Math.sin(t * 2) * .05, 0); a.rotation.set(Math.sin(t * 2) * .05, -.35, 0); a.userData.pose(t, { camina: 1, infla: k }); }
    const nz = new THREE.Vector3(); a.userData.cab.getWorldPosition(nz); bub.forEach((b, i) => { const ph = (t * .7 + i / 10) % 1; b.position.set(nz.x + .25 + Math.sin(i * 3 + t * 2) * .1, nz.y + ph * 3, nz.z + Math.cos(i) * .1); b.visible = modo === 'camina' || ph < .2; });
    sup.material.opacity = .16 + .05 * Math.sin(t * 2); if (anillo) { const n = Math.floor(clamp((t - .4) / 3.2) * 60); anillo.forEach((d, i) => d.scale.setScalar(i < n ? 1 : .35)); anillo.tx.scale.setScalar(.8 + .2 * back(clamp((t - .4) / .5))); } };
  return w; }
// armadilloBola: el de TRES BANDAS se enrolla en una bola perfecta (el de nueve bandas no puede)
export function armadilloBola(p = {}) { const w = new THREE.Group(); const a = armadilloModel({ tres: true }); a.scale.setScalar(p.escalaArma || 1.15); a.position.y = (p.alzar || 0) - .3; w.add(a); const te = p.enrolla ?? 1.2;
  const bola = new THREE.Group(); w.add(bola); const bm = new THREE.MeshPhysicalMaterial({ map: texArmadillo(true), roughness: .45, clearcoat: .35, envMap: ENV, envMapIntensity: .7 }); const bs = mesh(new THREE.SphereGeometry(.72, 36, 24), bm); bola.add(bs); [-1, 1].forEach(s => { const cap = mesh(new THREE.SphereGeometry(.4, 20, 12, 0, 6.28, 0, .9), M.std('#8e7442', .5)); cap.position.set(0, 0, s * .52); cap.rotation.x = s * Math.PI / 2; bola.add(cap); });
  w.userData.tick = t => { const k = ease(win(t, te, te + .6)); const sA = (p.escalaArma || 1.15) * (1 - k); a.scale.setScalar(sA + .0001); a.rotation.set(0, (p.mira ?? -.5), k * 1.5); a.userData.pose(t, { olfatea: 1 - k });
    const sb = (p.escalaArma || 1.15) * back(clamp((k - .3) / .7)); bola.scale.setScalar(sb + .0001); bola.position.set(lerp(0, .4, clamp((t - te - .6) / 1.5)), (p.alzar || 0) + .45 * (p.escalaArma || 1.15) * .9, 0); bola.rotation.z = -clamp((t - te - .6) / 1.5) * 2.2; bola.rotation.y = .4; };
  return w; }
// armadilloNoBola: el de nueve bandas intenta enrollarse y no puede (se queda medio doblado y vuelve)
export function armadilloNoBola(p = {}) { const w = new THREE.Group(); const a = armadilloModel({}); a.scale.setScalar(p.escalaArma || .9); a.position.y = (p.alzar || 0) - .3; w.add(a);
  w.userData.tick = t => { const k = Math.sin(clamp((t - .8) / 1.4) * Math.PI); a.rotation.set(0, p.mira ?? -.5, k * .35); a.userData.pose(t, { olfatea: 1 - k }); a.userData.cab.rotation.z = -.25 - k * .6; }; return w; }
// armadilloSalta: se asusta y salta derecho hacia arriba (~1 m) con "!" y polvo
export function armadilloSalta(p = {}) { const w = new THREE.Group(); const a = armadilloModel({}); a.scale.setScalar(p.escalaArma || 1.1); w.add(a); const ts = p.salta ?? 1.0; const ex = textoPlano('!', { alto: .6, fondo: '#ff3b3b', color: '#ffffff' }); w.add(ex); const pol = []; for (let i = 0; i < 12; i++) { const d = glow('#d9c3a0', .5, 0); w.add(d); pol.push(d); }
  w.userData.tick = t => { const a_ = t - ts; const y = a_ > 0 && a_ < .7 ? Math.sin(a_ / .7 * Math.PI) * 1.6 : 0; a.position.set(0, -.6 + y, 0); a.rotation.set(0, p.mira ?? -.5, 0); a.userData.pose(t, { olfatea: a_ < 0 ? 1 : 0, camina: a_ > .9 ? 1 : 0 }); ex.position.set(.2, 1.4 + y, .3); ex.scale.setScalar(a_ > 0 ? back(clamp(a_ / .25)) * (1 + .1 * Math.sin(t * 20)) : .0001);
    pol.forEach((d, i) => { const k = clamp((a_ - .65) / .6); const ang = i / 12 * 6.28; d.position.set(Math.cos(ang) * (.5 + k * 1.3), -.55 + k * .2, Math.sin(ang) * (.4 + k * .8)); d.material.opacity = k > 0 && k < 1 ? .5 * (1 - k) : 0; }); };
  return w; }
Object.assign(OBJETOS, { tortuga: p => tortugaSola(p), tortugaSola: p => tortugaSola(p), tortugaNada: p => tortugaNada(p), nidoCorte: p => nidoCorte(p), tortuguitas: p => tortuguitas(p), tortugaPlaya: p => tortugaPlaya(p),
  huevosFrio: () => _pilaHuevos(false), huevosCaliente: () => _pilaHuevos(true), tortuguita: p => { const w = new THREE.Group(); const c = tortugaModel({ cria: true }); c.scale.setScalar(p.escalaTortuga || .7); c.position.y = p.alzar || 0; c.rotation.y = -.6; w.add(c); w.userData.tick = t => c.userData.pose(t, { camina: 1 }); return w; },
  armadillo: p => armadilloSolo(p), armadilloSolo: p => armadilloSolo(p), armadilloCuatro: p => armadilloCuatro(p), huevoCuatro: p => huevoCuatro(p), armadilloRio: p => armadilloRio(p), armadilloFlota: p => armadilloRio({ ...p, modo: 'flota' }), armadilloBola: p => armadilloBola(p), armadilloNoBola: p => armadilloNoBola(p), armadilloSalta: p => armadilloSalta(p) });
Object.assign(API, { tortugaModel, tortugaSola, tortugaNada, nidoCorte, tortuguitas, tortugaPlaya, armadilloModel, armadilloSolo, armadilloCuatro, huevoCuatro, armadilloRio, armadilloBola, armadilloNoBola, armadilloSalta, texCaparazon, texArmadillo });
const _sfxAnim1213 = (st, d, p) => { const o = p.objeto || p.heroe || p.a || p.b; const e = []; if (['tortuguitas', 'tortugaPlaya'].includes(o)) e.push({ t: st + .05, tipo: 'olas', d: d - .1 }); if (['tortugaNada', 'armadilloRio', 'armadilloFlota'].includes(o)) e.push({ t: st + .1, tipo: 'burbujas', d: d - .2 }); if (o === 'nidoCorte') e.push({ t: st + (p.sube ?? .8), tipo: 'whoosh' }); if (['armadillo', 'armadilloSolo', 'armadilloCuatro'].includes(o) || p.objeto === 'armadilloSolo') e.push({ t: st + .2, tipo: 'olfateo', d: Math.min(1.6, d - .4) }); if (o === 'armadilloSalta') e.push({ t: st + (p.salta ?? 1), tipo: 'salto' }, { t: st + (p.salta ?? 1) + .7, tipo: 'golpe' }); if (o === 'armadilloBola') e.push({ t: st + (p.enrolla ?? 1.2), tipo: 'whoosh' }, { t: st + (p.enrolla ?? 1.2) + .6, tipo: 'pop' }); if (o === 'huevoCuatro') e.push({ t: st + (p.divide ?? .6), tipo: 'pop' }, { t: st + (p.divide ?? .6) + 1.1, tipo: 'pop' }, { t: st + (p.divide ?? .6) + 2.2, tipo: 'moneda' }); if (o === 'armadilloCuatro') [0, 1, 2, 3].forEach(i => e.push({ t: st + (p.aparecen ?? .5) + i * .35, tipo: 'pop' })); return e; };
['dato', 'gancho', 'comentario', 'sello', 'quiz', 'persona', 'pedestal', 'versus', 'contador', 'botones'].forEach(n => { const prev = SFX[n]; SFX[n] = (st, d, p) => [...(prev ? prev(st, d, p) : []), ..._sfxAnim1213(st, d, p)]; });

// ---------------- (2026-12-13) plantilla VIDEOJUEGO (formato "mi novio en modo videojuego": niveles, bloque ?, power-up, jefe final y cofre) ----------------
function texBloque(tipo) { return canvasTex(128, 128, (c, w, h) => { if (tipo === 'pasto') { c.fillStyle = '#8b5a2b'; c.fillRect(0, 0, w, h); c.fillStyle = '#6e4420'; for (let i = 0; i < 26; i++) c.fillRect((i * 37) % 120, (i * 53) % 120, 10, 10); c.fillStyle = '#4caf50'; c.fillRect(0, 0, w, 30); c.fillStyle = '#7ed957'; c.fillRect(0, 0, w, 10); for (let x = 0; x < w; x += 16) c.fillRect(x, 28, 8, 8); }
  else if (tipo === 'ladrillo') { c.fillStyle = '#b5532c'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9a27a'; for (let y = 0; y < h; y += 32) { c.fillRect(0, y, w, 4); for (let x = (y / 32 % 2) * 32; x < w; x += 64) c.fillRect(x, y, 4, 32); } }
  else if (tipo === 'pregunta') { c.fillStyle = '#f5b82e'; c.fillRect(0, 0, w, h); c.fillStyle = '#c47a10'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h); c.fillStyle = '#7a4a08'; [[14, 14], [106, 14], [14, 106], [106, 106]].forEach(([x, y]) => c.fillRect(x, y, 8, 8)); c.fillStyle = '#ffffff'; c.font = '900 84px P'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 68); }
  else { c.fillStyle = '#8a6a3a'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a4e28'; c.fillRect(6, 6, w - 12, h - 12); } }); }
function _mundoJuego(sc, o = {}) { const g = new THREE.Group(); sc.add(g);
  const cielo = mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ map: canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, o.noche ? '#1a1446' : '#3aa8ff'); gr.addColorStop(.7, o.noche ? '#4b2d7a' : '#9fdcff'); gr.addColorStop(1, o.noche ? '#7a4a8a' : '#d9f3ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const nub = (x, y, s) => { c.fillStyle = 'rgba(255,255,255,.95)'; [[0, 8, 10, 6], [3, 4, 6, 4], [8, 6, 5, 5]].forEach(([a, b, ww, hh]) => c.fillRect(x + a * s, y + b * s, ww * s, hh * s)); }; nub(20, 60, 6); nub(150, 140, 5); nub(60, 240, 4); c.fillStyle = o.noche ? '#2e5a3a' : '#3f9d4a'; for (let x = 0; x < w; x += 8) { const hh = 60 + Math.round(30 * Math.sin(x * .03) + 18 * Math.sin(x * .09)); c.fillRect(x, h - hh, 8, hh); } c.fillStyle = o.noche ? '#24482e' : '#2f7d3a'; for (let x = 0; x < w; x += 8) { const hh = 26 + Math.round(14 * Math.sin(x * .05 + 1)); c.fillRect(x, h - hh, 8, hh); } }), toneMapped: false, fog: false }), 0, 7, -14); g.add(cielo);
  const pasto = texBloque('pasto'), tierra = texBloque('tierra'); const matL = new THREE.MeshStandardMaterial({ map: pasto, roughness: .8 }), matT = new THREE.MeshStandardMaterial({ map: canvasTex(32, 32, (c, w, h) => { c.fillStyle = '#7ed957'; c.fillRect(0, 0, w, h); c.fillStyle = '#5fbf3f'; c.fillRect(0, 0, 16, 16); c.fillRect(16, 16, 16, 16); }), roughness: .8 }), matB = new THREE.MeshStandardMaterial({ color: col('#5a3a1a') });
  [pasto, matT.map].forEach(t => { t.magFilter = THREE.NearestFilter; });
  const N = 17 * 3; const suelo = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [matL, matL, matT, matB, matL, matL], N); const mo = new THREE.Object3D(); let k = 0; for (let x = -8; x <= 8; x++) for (let z = -1; z <= 1; z++) { mo.position.set(x, -.5, z); mo.updateMatrix(); suelo.setMatrixAt(k++, mo.matrix); } suelo.receiveShadow = true; g.add(suelo);
  const sub = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: tierra, roughness: .9 }), 17 * 3); k = 0; for (let x = -8; x <= 8; x++) for (let z = -1; z <= 1; z++) { mo.position.set(x, -1.5, z); mo.updateMatrix(); sub.setMatrixAt(k++, mo.matrix); } g.add(sub);
  const arbus = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(); b.position.set(-7 + i * 3.4, 0, -3.5); g.add(b); [[0, .5, .7], [.6, .4, .5], [-.6, .35, .5]].forEach(([x, y, r]) => b.add(mesh(new THREE.SphereGeometry(r, 10, 8), M.std('#3fae4a', .8), x, y, 0))); arbus.push(b); }
  const sol = glow(o.noche ? '#fff3c8' : '#fff6b0', 3.5, .9); sol.position.set(4.5, 9, -13); g.add(sol);
  return g; }
function _monedas(sc, n, f) { const arr = []; const geo = new THREE.CylinderGeometry(.28, .28, .07, 24); geo.rotateX(Math.PI / 2); const mm = new THREE.MeshStandardMaterial({ color: col('#ffd23f'), metalness: .9, roughness: .25, emissive: col('#b8860b'), emissiveIntensity: .35, envMap: ENV, envMapIntensity: 1.3 }); for (let i = 0; i < n; i++) { const m = mesh(geo, mm); const [x, y, z] = f(i); m.position.set(x, y, z); m.userData.p0 = [x, y, z]; m.add(mesh(new THREE.BoxGeometry(.08, .3, .02), M.std('#fff2a8', .3, .5), 0, 0, .04)); sc.add(m); arr.push(m); } return arr; }
function _hudJuego(cp, p) { const css = 'position:absolute;font-weight:900;color:#fff;text-shadow:4px 4px 0 #000,-2px -2px 0 #000,2px -2px 0 #000,-2px 2px 0 #000;letter-spacing:2px'; const h = el('div', '', cp); h.style.cssText = 'position:absolute;left:0;top:34px;width:1080px;height:100px';
  const iz = el('div', '', h, ''); iz.style.cssText = css + ';left:54px;top:0;font-size:40px;line-height:1.1'; const ce = el('div', '', h, ''); ce.style.cssText = css + ';left:540px;top:0;transform:translateX(-50%);font-size:40px;text-align:center;line-height:1.1'; const de = el('div', '', h, ''); de.style.cssText = css + ';right:54px;top:0;font-size:40px;text-align:right;line-height:1.1';
  const jug = (p.jugador || 'MI NOVIO').toUpperCase(); let barra = null; if (p.barra) { const b = el('div', '', cp); b.style.cssText = 'position:absolute;left:540px;top:' + (p.barraY || 1770) + 'px;transform:translateX(-50%);display:flex;align-items:center;gap:18px'; const lb = el('div', '', b, p.barra.texto || 'FRESCURA'); lb.style.cssText = css + ';position:static;font-size:42px'; const cont = el('div', '', b); cont.style.cssText = 'display:flex;gap:6px;padding:8px;background:#000;border:5px solid #fff;border-radius:8px'; const segs = Array.from({ length: 10 }, () => { const s = el('div', '', cont); s.style.cssText = 'width:34px;height:40px;background:#333'; return s; }); barra = { b, segs }; }
  return { set(t, d, puntos, monedas, extra = {}) { iz.innerHTML = jug + '<br>' + String(Math.round(puntos)).padStart(6, '0'); ce.innerHTML = 'NIVEL<br>' + (extra.nivel || p.nivel || '1-1'); de.innerHTML = '<span style="color:#ffd23f">●</span>×' + String(monedas).padStart(2, '0') + '<br><span style="color:#ff4d6d">' + '♥'.repeat(extra.vidas ?? p.vidas ?? 3) + '</span>';
    if (barra) { const k = lerp(p.barra.desde ?? .2, p.barra.hasta ?? 1, extra.kb ?? 0); const n = Math.round(k * 10); barra.segs.forEach((s, i) => { s.style.background = i < n ? (k < .4 ? '#ff4d4d' : k < .7 ? '#ffd23f' : '#3ee66b') : '#333'; }); barra.b.style.opacity = clamp(t / .3); } } }; }
function _flotante(cp, txt) { const e = el('div', '', cp, txt); e.style.cssText = 'position:absolute;white-space:nowrap;font-weight:900;font-size:54px;color:#fff;text-shadow:4px 4px 0 #000,-2px -2px 0 #000;opacity:0;transform:translate(-50%,-50%)'; return e; }
def('videojuego', (p) => {
  const E = estudio({ bg: '#9fdcff', fogNear: 30, fogFar: 60 }); const sc = E.sc, cam = E.cam; const cp = capa(); E.piso.visible = false; E.motas.visible = false; const modo = p.modo || 'nivel';
  _mundoJuego(sc, { noche: modo === 'jefe' }); const hl = new THREE.HemisphereLight(col('#ffffff'), col('#5a8a3a'), 1.2); sc.add(hl); const dl = new THREE.DirectionalLight(col('#fff4e0'), 1.6); dl.position.set(4, 10, 6); sc.add(dl);
  const hud = _hudJuego(cp, p); const chis = chispasN(sc, 24); const cof = confeti(sc, 50); const st = p.sticker ? sticker(cp, p.sticker, { y: p.stickerY || 1580, rot: -5 }) : null; const tit = p.titulo ? el('div', 'mapaTit', cp, p.titulo) : null; const fl = _flotante(cp, p.flotante || '+100');
  let upd = () => {}; const p0 = p.puntos ?? 0;
  if (modo === 'nivel') {
    const tg = p.golpe ?? .45; const bloques = new THREE.Group(); bloques.position.set(.6, 3.0, 0); sc.add(bloques); const lad = new THREE.MeshStandardMaterial({ map: texBloque('ladrillo'), roughness: .7 }), pre = new THREE.MeshStandardMaterial({ map: texBloque('pregunta'), roughness: .5, emissive: col('#ffb300'), emissiveIntensity: .25 }), usado = new THREE.MeshStandardMaterial({ map: texBloque('usado'), roughness: .8 });
    [lad.map, pre.map, usado.map].forEach(t => t.magFilter = THREE.NearestFilter); [-2, -1, 1, 2].forEach(x => bloques.add(mesh(new THREE.BoxGeometry(1, 1, 1), lad, x, 0, 0))); const bq = mesh(new THREE.BoxGeometry(1, 1, 1), pre, 0, 0, 0); bloques.add(bq);
    const jug = persona(p.persona || { tono: 2, peinado: 'corto', barba: true, ropa: '#e63946', pelo: '#2a1a10' }); jug.scale.setScalar(.62); sc.add(jug);
    const item = crearHeroe(p.item || 'frasco', { ...p, escalaHeroe: p.escalaItem || .5 }); const itG = new THREE.Group(); itG.add(item.obj); item.obj.position.set(0, 0, 0); if (p.item === 'frasco' || !p.item) item.obj.scale.setScalar(p.escalaItem || .42); sc.add(itG); itG.visible = false; const gIt = glow(PAL.acento2 || '#ffd36e', 2.2, 0); itG.add(gIt);
    const mons = _monedas(sc, 5, i => [-4.6 + i * .8, 1.3 + Math.sin(i / 4 * Math.PI) * .7, 0]);
    upd = (t, d) => { const tj = d * tg; const kx = clamp(t / tj); const x = lerp(-4.8, .6, eout(kx)); const a_ = t - tj + .25; const salto = a_ > 0 && a_ < .75 ? Math.sin(a_ / .75 * Math.PI) * 1.75 : 0; jug.position.set(x, salto, .2); jug.rotation.y = kx < 1 ? .9 : .25;
      animPersona(jug, t, { accion: a_ > 0 ? 'celebrar' : 'hablar', k: a_ > 0 ? 1 : 0 }); jug.userData.cuerpo.position.y += kx < 1 ? Math.abs(Math.sin(t * 12)) * .12 : 0;
      let cnt = p.monedas ?? 7, pts = p0; mons.forEach((m, i) => { const got = jug.position.x > m.userData.p0[0] - .2; const tg_ = got ? (m.userData.tg ??= t) : null; m.rotation.y = t * 4 + i; if (got) { const k = (t - tg_) / .35; m.position.y = m.userData.p0[1] + k * 1.2; m.scale.setScalar(Math.max(.001, 1 - k)); cnt++; pts += 50; } });
      const kb = win(t, tj + .1, tj + .25); bq.position.y = Math.sin(kb * Math.PI) * .3; bq.material = kb > 0 ? usado : pre; const ki = eout(win(t, tj + .15, tj + .9)); itG.visible = ki > 0; itG.position.set(.6, 3.0 + ki * .95, .1); itG.rotation.y = (1 - ki) * 6.28 + Math.sin(t * 2) * .2; gIt.material.opacity = ki * .6; item.anim(t, d); if (ki > 0) pts += 100 * ki;
      animChispas(chis, tj + .15, t, .6, 3.6, .3); const pr = proyectar(itG, cam, [-2.3, -.1, 0]); fl.style.left = pr[0] + 'px'; fl.style.top = (pr[1] - 40 * ki) + 'px'; fl.style.opacity = ki > 0 ? Math.min(1, ki * 3) * (1 - win(t, tj + 1.8, tj + 2.3)) : 0;
      const kc = ease(win(t, 0, d)); cam.position.set(lerp(-2.6, .4, kc), lerp(3.0, 3.2, kc), lerp(11.5, 10.2, kc)); cam.lookAt(lerp(-2.2, .4, kc), 2.3, 0);
      hud.set(t, d, pts, cnt, { kb: win(t, tj + .2, tj + 1.0) }); if (st) st.set(win(t, p.stickerT ?? tj + .7, (p.stickerT ?? tj + .7) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); };
  } else if (modo === 'jefe') {
    const tg = p.golpe ?? .35; const jefe = crearHeroe(p.jefe || 'nube', p); const jG = new THREE.Group(); jG.add(jefe.obj); jG.position.set(1.6, .4, -.4); jG.scale.setScalar(p.escalaJefe || 1.5); sc.add(jG);
    const ojosJ = new THREE.Group(); [-1, 1].forEach(s => { ojosJ.add(mesh(new THREE.SphereGeometry(.16, 12, 10), M.neon('#ffffff'), s * .32, 0, 0)); ojosJ.add(mesh(new THREE.SphereGeometry(.08, 10, 8), M.neon('#111111'), s * .32 - .04, 0, .12)); const ce = mesh(new THREE.BoxGeometry(.36, .07, .05), M.neon('#111111'), s * .32, .22, .1); ce.rotation.z = s * -.45; ojosJ.add(ce); }); ojosJ.position.set(1.6, 2.9, .8); sc.add(ojosJ); if (p.ojosJefe === false) ojosJ.visible = false;
    const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.55); fr.position.set(-1.4, 0, .6); fr.rotation.y = .5; sc.add(fr);
    const balas = [0, 1, 2].map(() => { const b = glow(PAL.acento, 1.8, 0); sc.add(b); return b; });
    const vidaL = textoPlano(p.nombreJefe || 'JEFE FINAL: MAL OLOR', { alto: .3, fondo: '#111111', color: '#ffffff' }); vidaL.position.set(1.6, 5.0, 0); sc.add(vidaL); const marco = mesh(new THREE.BoxGeometry(3.2, .32, .05), M.neon('#ffffff'), 1.6, 4.55, 0); sc.add(marco); const vida = mesh(new THREE.BoxGeometry(3.05, .22, .06), M.neon('#ff3b3b'), 1.6, 4.55, .02); vida.geometry.translate(1.525, 0, 0); vida.position.x = 1.6 - 1.525; sc.add(vida);
    upd = (t, d) => { const t0 = d * tg; let hp = 1; balas.forEach((b, i) => { const a_ = t - (t0 + i * .45); const k = clamp(a_ / .35); b.position.set(lerp(-1.0, 1.5, k), lerp(1.4, 1.9, k) + Math.sin(k * Math.PI) * .6, .5); b.material.opacity = a_ > 0 && k < 1 ? .95 : 0; if (k >= 1) hp -= 1 / 3; });
      hp = Math.max(0, hp); vida.scale.x = Math.max(.001, hp); const tf = t0 + 2 * .45 + .35; const kf = ease(win(t, tf, tf + .5)); const hit = balas.some((b, i) => { const a_ = t - (t0 + i * .45) - .35; return a_ > 0 && a_ < .15; });
      jG.position.x = 1.6 + (hit ? Math.sin(t * 90) * .12 : 0); jG.scale.setScalar((p.escalaJefe || 1.5) * (1 - kf) + .0001); jG.rotation.z = kf * 3; ojosJ.scale.setScalar(1 - kf + .0001); ojosJ.position.y = 2.9 * (1 - kf) + Math.sin(t * 3) * .08; jefe.anim(t, d);
      animChispas(chis, tf, t, 1.6, 1.8, -.2); animFrasco(fr, t, { expr: kf > 0 ? 'feliz' : 'guiño', brazosArriba: kf > 0, saluda: false }); fr.position.y = kf > 0 ? Math.abs(Math.sin((t - tf) * 7)) * .4 * (1 - win(t, tf + 1, tf + 1.5)) : 0;
      vidaL.material.opacity = 1 - kf; marco.material.opacity = 1; [vidaL, marco, vida].forEach(m => m.visible = kf < .99);
      const kc = ease(win(t, 0, d)); cam.position.set(lerp(-.6, .2, kc) + (hit ? Math.sin(t * 70) * .05 : 0), lerp(2.6, 2.9, kc), lerp(11, 9.8, kc)); cam.lookAt(0, 2.2, 0);
      hud.set(t, d, p0 + (1 - hp) * 900 + kf * 600, p.monedas ?? 12, { kb: 1 - hp, nivel: p.nivel || 'JEFE' }); if (st) st.set(win(t, p.stickerT ?? tf + .3, (p.stickerT ?? tf + .3) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); };
  } else { // COFRE: cierre de promo "nivel completado": cofre del tesoro que se abre con luz y sale el frasco entre monedas
    const ta = p.abre ?? .3; const cofre = new THREE.Group(); cofre.position.set(0, 0, .6); sc.add(cofre); const mad = new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#8b4f24'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a3a18'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 5); }), roughness: .7 }); const oro = M.oro();
    cofre.add(mesh(rbox(2.2, 1.1, 1.4, .06), mad, 0, .55, 0)); [-1, 1].forEach(s => cofre.add(mesh(new THREE.BoxGeometry(.14, 1.14, 1.44), oro, s * .9, .55, 0))); cofre.add(mesh(new THREE.BoxGeometry(2.24, .14, 1.44), oro, 0, 1.08, 0)); const cerr = mesh(rbox(.32, .4, .1, .04), oro, 0, .9, .74); cofre.add(cerr);
    const tapa = new THREE.Group(); tapa.position.set(0, 1.1, -.7); cofre.add(tapa); const tg = new THREE.CylinderGeometry(.7, .7, 2.2, 24, 1, false, 0, Math.PI); tg.rotateZ(Math.PI / 2); const tp = mesh(tg, mad, 0, 0, .7); tp.scale.set(1, .7, 1); tapa.add(tp); [-1, 1].forEach(s => { const b = mesh(new THREE.TorusGeometry(.7, .07, 6, 24, Math.PI), oro, s * .9, 0, .7); b.rotation.y = Math.PI / 2; b.scale.set(1, .7, 1); tapa.add(b); });
    const rayos = []; for (let i = 0; i < 7; i++) { const r = mesh(new THREE.ConeGeometry(.35, 4.5, 4, 1, true), new THREE.MeshBasicMaterial({ color: col('#fff3b0'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); r.geometry.translate(0, -2.25, 0); r.rotation.z = Math.PI + (i - 3) * .28; r.position.set(0, 1.2, .6); sc.add(r); rayos.push(r); } const gLuz = glow('#fff3b0', 5, 0); gLuz.position.set(0, 1.6, .7); sc.add(gLuz);
    const fr = frasco({ aroma: p.aroma }); fr.scale.setScalar(.5); sc.add(fr); fr.visible = false; const mons = _monedas(sc, 10, i => [0, 1, .6]); mons.forEach((m, i) => { m.userData.v = [Math.cos(i * 2.4) * (1.2 + (i % 3) * .5), 4 + (i % 4) * .8, Math.sin(i * 2.4) * .6 + .4]; m.visible = false; });
    const ban = el('div', '', cp, '¡NIVEL<br>COMPLETADO!'); ban.style.cssText = 'position:absolute;left:540px;top:560px;transform:translate(-50%,0);font-weight:900;font-size:96px;line-height:1;text-align:center;color:#ffd23f;text-shadow:6px 6px 0 #000,-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000;opacity:0'; const est = el('div', '', cp, '<span>★</span><span>★</span><span>★</span>'); est.style.cssText = 'position:absolute;left:540px;top:790px;transform:translateX(-50%);display:flex;gap:28px;font-size:110px;color:#ffd23f;text-shadow:5px 5px 0 #000'; const ests = [...est.children];
    upd = (t, d) => { const t0 = d * ta; const ka = back(win(t, t0, t0 + .45)); tapa.rotation.x = -ka * 1.9; cofre.position.y = t < t0 ? Math.abs(Math.sin(t * 18)) * .05 * win(t, t0 - .6, t0) : 0; rayos.forEach((r, i) => { r.material.opacity = clamp(ka) * (.22 + .08 * Math.sin(t * 5 + i)); r.rotation.z = Math.PI + (i - 3) * .28 + Math.sin(t * .8) * .05; }); gLuz.material.opacity = clamp(ka) * .8;
      const kf = win(t, t0 + .25, t0 + .9); fr.visible = kf > 0; fr.position.set(0, lerp(.9, .05, eout(kf)) + Math.sin(kf * Math.PI) * 2.2, lerp(.6, 2.3, eout(kf))); fr.rotation.y = (1 - eout(kf)) * 6.28; animFrasco(fr, t, { expr: 'feliz', saluda: kf >= 1, brazosArriba: kf > 0 && kf < 1 }); animChispas(chis, t0 + .3, t, 0, 2.2, 1.2); animConfeti(cof, t0 + .5, t, 0, .8, 7);
      mons.forEach((m, i) => { const a_ = t - t0 - .1 - i * .04; m.visible = a_ > 0; if (a_ > 0) { const [vx, vy, vz] = m.userData.v; const tt = Math.min(a_, 1.4); m.position.set(vx * tt, Math.max(.2, 1 + vy * tt - 6 * tt * tt), .6 + vz * tt); m.rotation.y = t * 6 + i; } });
      const kb = win(t, t0 + .5, t0 + .8); ban.style.opacity = kb; ban.style.transform = `translate(-50%,0) scale(${.5 + .5 * back(kb)})`; ests.forEach((s, i) => { const k = win(t, t0 + .8 + i * .2, t0 + 1.0 + i * .2); s.style.opacity = k; s.style.transform = `scale(${k > 0 ? 2 - back(k) : 0})`; s.style.display = 'inline-block'; });
      const kc = ease(win(t, 0, d)); cam.position.set(lerp(1.2, 0, kc), lerp(3.4, 2.6, kc), lerp(10.5, 8.6, kc)); cam.lookAt(0, 1.5, .6);
      hud.set(t, d, p0 + ka * 1000 + mons.filter(m => m.visible).length * 50, (p.monedas ?? 20) + mons.filter(m => m.visible).length, { kb: 1, nivel: p.nivel || '3-3' }); if (st) st.set(win(t, p.stickerT ?? t0 + 1.4, (p.stickerT ?? t0 + 1.4) + .3)); if (tit) tit.style.opacity = win(t, .1, .4); };
  }
  return { sc, cam, cp, upd(t, d) { E.tick(t); upd(t, d); } };
});
SFX.videojuego = (st, d, p) => { const m = p.modo || 'nivel'; const e = []; if (m === 'nivel') { const tj = d * (p.golpe ?? .45); [.12, .3, .48, .62, .78].forEach(f => e.push({ t: st + tj * f + .05, tipo: 'moneda' })); e.push({ t: st + tj - .25, tipo: 'salto' }, { t: st + tj + .1, tipo: 'golpe' }, { t: st + tj + .2, tipo: 'powerup' }); }
  if (m === 'jefe') { const t0 = d * (p.golpe ?? .35); [0, 1, 2].forEach(i => e.push({ t: st + t0 + i * .45, tipo: 'whoosh' }, { t: st + t0 + i * .45 + .35, tipo: 'golpe' })); e.push({ t: st + t0 + 1.25, tipo: 'pop' }, { t: st + t0 + 1.4, tipo: 'nivel' }); }
  if (m === 'cofre') { const t0 = d * (p.abre ?? .3); e.push({ t: st + Math.max(0, t0 - .6), tipo: 'teclas', d: .55 }, { t: st + t0, tipo: 'whoosh' }, { t: st + t0 + .1, tipo: 'moneda' }, { t: st + t0 + .3, tipo: 'moneda' }, { t: st + t0 + .5, tipo: 'nivel' }); }
  if (p.sticker) e.push({ t: st + (p.stickerT ?? d * .7) + .15, tipo: 'golpe' }); return e; };
Object.assign(API, { texBloque, _mundoJuego });
