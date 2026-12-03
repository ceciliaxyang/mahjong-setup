/* TEST: trying out what the 3D tiles are made of (preview/tiles.html). Nothing here touches the 3D test page */
/* global faceSvg */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LOOKS, tileMaterial, artMaterial } from './material.js?v=8';

const TW = 0.3, TL = 0.45, TT = 0.235, $ = (s) => document.querySelector(s), REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COLS = 7, ROWS = 12, FS = 4;
async function faceSheet() {
  await Promise.race([document.fonts.load("700 42px 'LXGW WenKai TC'", '一二三四五六七八九萬東南西北中發梅蘭菊竹春夏秋冬'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = COLS * 60 * FS; c.height = ROWS * 80 * FS;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await Promise.all([...Array(84).keys()].map(async (k) => {
    const el = new DOMParser().parseFromString(faceSvg(k % 42, k >= 42).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml').documentElement;
    const ox = (k % COLS) * 60 * FS, oy = Math.floor(k / COLS) * 80 * FS;
    // the characters are drawn by the canvas, which can use the page's fonts (an svg drawn as a picture can't)
    const texts = [...el.querySelectorAll('text')].map((t) => {
      const a = (n, d) => t.getAttribute(n) || d;
      const r = { x: +a('x', 0), y: +a('y', 0), size: +a('font-size', 12), weight: a('font-weight', 400), fam: a('font-family', 'serif').replace(/-apple-system,?/g, ''), fill: a('fill', '#111'), anchor: a('text-anchor', 'start'), s: t.textContent };
      t.remove(); return r;
    });
    el.setAttribute('width', 60 * FS); el.setAttribute('height', 80 * FS);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    URL.revokeObjectURL(url);
    g.drawImage(img, ox, oy);
    for (const t of texts) {
      g.font = `${t.weight} ${t.size * FS}px ${t.fam}`; g.fillStyle = t.fill;
      g.textAlign = t.anchor === 'middle' ? 'center' : t.anchor === 'end' ? 'right' : 'left';
      g.fillText(t.s, ox + t.x * FS, oy + t.y * FS);
    }
  }));
  return c;
}

const sheet = await faceSheet();
const stage = $('#stage'), canvas = $('#tiles');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
// (the same light as the 3D test page)
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;
scene.add(new THREE.HemisphereLight('#ffffff', '#b5b0a4', 1.35));
const sun = new THREE.DirectionalLight('#ffffff', 2.1), SUN = new THREE.Vector3(-3.2, 9, 0.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShadowMaterial({ color: '#3a3020', opacity: 0.2, depthWrite: false }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

/* ── two things to look at: tiles close up, and a table's worth ── */
const FAR = 30, UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), tiles = [];
const add = (x, y, z, yaw, o = {}) => {
  const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
  if (o.lean) q.multiply(new THREE.Quaternion().setFromAxisAngle(X, o.lean));
  if (o.down) q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.PI));
  tiles.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)), kind: o.kind ?? 0, small: o.small });
};
{ // close up: face up, face down, and some standing
  const T = [[-.78, -.5, .25, 31], [-.2, -.62, -.5, 0, 1], [.42, -.52, .18, 12], [.98, -.6, -.3, 22, 1], [-1.02, .12, -.35, 20, 1], [-.42, .06, .12, 33], [.2, .1, -.22, 4], [.82, .08, .5, 35], [-.72, .74, .55, 8], [-.1, .7, -.12, 17, 1], [.5, .74, .3, 27], [1.1, .68, -.1, 2]];
  for (const [x, z, yaw, kind, down] of T) add(x, TT / 2, z, yaw, { kind, down });
  [32, 9, 24].forEach((kind, i) => add(-.36 + i * .34, TL / 2, -1.2, 0, { kind, lean: Math.PI / 2 }));
}
{ // on the table: two walls and a hand
  for (let i = 0; i < 15; i++) for (let y = 0; y < 2; y++) { add(FAR + (i - 7) * .3, TT / 2 + y * (TT + .002), -1.35, 0, { down: 1 }); if (i < 8) add(FAR - 2.4, TT / 2 + y * (TT + .002), -.9 + i * .3, Math.PI / 2, { down: 1 }); }
  [0, 1, 2, 9, 11, 13, 15, 21, 23, 25, 27, 31, 31].forEach((kind, i) => { const L = 1.2; add(FAR + (i - 6) * .31, TL / 2 * Math.sin(L) + TT / 2 * Math.cos(L), 1.35, 0, { kind, lean: L, small: 1 }); });
  for (let i = 0; i < 13; i++) add(FAR + (i - 6) * .31, TL / 2, -2.05, Math.PI, { lean: Math.PI / 2, small: 1 });
  [[-.7, .1, .2, 18], [.1, -.2, -.3, 5], [.8, .3, .1, 33], [-.1, .55, .4, 14]].forEach(([x, z, yaw, kind]) => add(FAR + x, TT / 2, z, yaw, { kind, small: 1 }));
}
const N = tiles.length, stuff = tileMaterial(THREE, { TW, TT, TL, sun: SUN });
const bodies = new THREE.InstancedMesh(new RoundedBoxGeometry(TW, TT, TL, 4, 0.024), stuff.mat, N);
bodies.castShadow = true; bodies.frustumCulled = false; scene.add(bodies);
const tex = new THREE.CanvasTexture(sheet); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TW * 0.86 * 4 / 3); faceGeo.rotateX(-Math.PI / 2); faceGeo.translate(0, TT / 2 + 0.0012, 0);
const cellOf = (k) => [k % COLS, ROWS - 1 - Math.floor(k / COLS)];
faceGeo.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(tiles.flatMap((t) => cellOf(t.kind + (t.small ? 42 : 0)))), 2));
const faces = new THREE.InstancedMesh(faceGeo, artMaterial(THREE, { tex, COLS, ROWS, U: stuff.U }), N); faces.frustumCulled = false; faces.renderOrder = 2; scene.add(faces);
tiles.forEach((t, i) => { bodies.setMatrixAt(i, t.m); faces.setMatrixAt(i, t.m); });

/* ── the camera: drag to look round ── */
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60), turn = { yaw: 0, pitch: 0.95, sway: 0 };
let far = false, held = null, asked = 0;
function draw() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  const a = w / h, cx = far ? FAR - .12 : .04, cz = far ? -.25 : -.2, wide = far ? 5.9 : 2.55, tall = far ? 4.4 : 2.9, t = Math.tan(15 * Math.PI / 180);
  const D = Math.max(wide / 2 / (t * a), tall / 2 / t) * (far ? 1.02 : 1.06), yaw = turn.yaw + turn.sway;
  camera.aspect = a; camera.updateProjectionMatrix();
  camera.position.set(cx + Math.sin(yaw) * Math.cos(turn.pitch) * D, Math.sin(turn.pitch) * D, cz + Math.cos(yaw) * Math.cos(turn.pitch) * D); camera.lookAt(cx, 0.1, cz);
  sun.target.position.set(cx, 0, cz); sun.position.copy(SUN).add(sun.target.position);
  const r = far ? 4 : 2.1; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 18 }); sun.shadow.camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
const ask = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; draw(); }); };
canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY, turn.yaw, turn.pitch]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!held) return; turn.yaw = Math.max(-1.3, Math.min(1.3, held[2] - (e.clientX - held[0]) * .008)); turn.pitch = Math.max(.3, Math.min(1.5, held[3] + (e.clientY - held[1]) * .006)); ask(); });
for (const e of ['pointerup', 'pointercancel']) canvas.addEventListener(e, () => { held = null; });
new ResizeObserver(ask).observe(stage);
// a slow sway, so you can see into them as they turn
if (!REDUCED) (function sway(now = 0) { requestAnimationFrame(sway); if (held || document.hidden) return; turn.sway = Math.sin(now / 1900) * .16; draw(); })();

/* ── the controls. The look is kept in the link, so a link shows the same tiles ── */
const DIALS = ['trans', 'texture', 'shine', 'carve', 'warm'];
let pick = 'resin', set = {};
const chips = $('#looks');
chips.innerHTML = Object.entries(LOOKS).map(([k, l]) => `<button type="button" role="radio" data-look="${k}">${l.name}</button>`).join('');
function show() {
  const look = { ...LOOKS[pick], ...set }; stuff.set(look);
  floor.material.opacity = .2 - look.trans * .07; floor.material.color.set('#3a3020').lerp(new THREE.Color(look.deep), look.trans * .5 * (1 - look.warm) * 1.2);
  for (const b of chips.children) { const on = b.dataset.look === pick; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
  for (const d of DIALS) { const i = $(`#${d}`); i.value = Math.round(look[d] * 100); i.style.setProperty('--v', `${i.value}%`); }
  history.replaceState(null, '', `${location.pathname}${location.search}#${[pick, ...DIALS.map((d) => Math.round(look[d] * 100))].join('-')}`);
  ask();
}
chips.addEventListener('click', (e) => { const b = e.target.closest('[data-look]'); if (!b) return; pick = b.dataset.look; set = {}; show(); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
chips.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const all = [...chips.children], n = all[(all.findIndex((b) => b.dataset.look === pick) + d + all.length) % all.length]; n.click(); n.focus(); });
for (const d of DIALS) $(`#${d}`).addEventListener('input', (e) => { set[d] = e.target.value / 100; show(); });
for (const b of document.querySelectorAll('[data-far]')) b.addEventListener('click', () => { far = b.dataset.far === '1'; turn.yaw = 0; turn.pitch = far ? .82 : .95; document.querySelectorAll('[data-far]').forEach((o) => o.setAttribute('aria-checked', String(o === b))); ask(); });
{ const [k, ...v] = location.hash.slice(1).split('-'); if (LOOKS[k]) { pick = k; if (v.length >= 4) DIALS.forEach((d, i) => { const n = i in v ? +v[i] : -1; if (n >= 0 && n <= 100) set[d] = n / 100; }); } }
show();
if (new URLSearchParams(location.search).has('debug')) window.__m = { draw, show, turn, LOOKS, go(k, f) { pick = k; set = {}; far = !!f; turn.yaw = 0; turn.sway = 0; turn.pitch = far ? .82 : .95; show(); draw(); }, set(o) { Object.assign(set, o); show(); draw(); }, renderer };
