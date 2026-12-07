/* Mahjong Setup link preview, looping: the tiles lie scattered face up, turn over, are mixed, become the four walls
   (each player builds the wall in front of them, 18 stacks, 2 high), then spill back out face up. One set of tiles,
   seen through several cameras (the options). Same tiles as the 3D preview: milky resin (material.js), faces from tiles.js.
   index.html shows the options side by side (?t=<seconds> freezes the loop, ?only=a shows one); export.html renders
   the one in use. Re-render: node scripts/export-og.mjs */
/* global faceSvg */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PICK, tileMaterial, artMaterial, shadowOf } from '../../js/material.js';

const TW = 0.3, TL = 0.45, TT = 0.235, N = 144, COLS = 7, ROWS = 6, FS = 4, LOOP = 10.4;
const W = 1200, H = 630, BG = '#f4f2ec';
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (s) => s < .5 ? 4 * s * s * s : 1 - (-2 * s + 2) ** 3 / 2;
const easeOut = (s) => 1 - (1 - s) ** 3;

/* ── which tile is which: four of each of the 34, one of each flower and season ── */
const kinds = []; for (let k = 0; k < 34; k++) kinds.push(k, k, k, k); for (let k = 34; k < 42; k++) kinds.push(k);
for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }

/* ── the heap: face up, every tile clear of the others (checked as rectangles, turned) ── */
function overlaps(a, b, m = 0.025) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 0.6) return false;
  const ax = (t) => [[Math.cos(t.yaw), -Math.sin(t.yaw)], [Math.sin(t.yaw), Math.cos(t.yaw)]];
  const A = ax(a), B = ax(b), r = (t, X, n) => (TW / 2 + m) * Math.abs(X[0][0] * n[0] + X[0][1] * n[1]) + (TL / 2 + m) * Math.abs(X[1][0] * n[0] + X[1][1] * n[1]);
  for (const n of [...A, ...B]) if (Math.abs(dx * n[0] + dz * n[1]) > r(a, A, n) + r(b, B, n)) return false;
  return true;
}
const scat = [];
{ let rx = 3.3, rz = 2.7;
  while (scat.length < N) {
    let placed = false;
    for (let k = 0; k < 600 && !placed; k++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()), p = { x: Math.cos(a) * d * rx, z: Math.sin(a) * d * rz, yaw: (rnd() - .5) * Math.PI * 2 };
      if (!scat.some((q) => overlaps(p, q))) { scat.push(p); placed = true; }
    }
    if (!placed) { rx *= 1.02; rz *= 1.02; }
  } }

/* ── the walls: a pinwheel square, each wall's end against the next one's side ── */
const SP = TW + 0.004, HALF = 18 * SP / 2, R = HALF + TL / 2 + 0.03, D = TL / 2 + 0.03;
const slots = [];
for (let s = 0; s < 4; s++) for (let k = 0; k < 18; k++) for (let l = 0; l < 2; l++) {
  const x = -HALF + D + SP / 2 + k * SP, z = R, f = s * Math.PI / 2;   // (south wall first: the one in front of you)
  slots.push({ s, k, l, x: x * Math.cos(f) + z * Math.sin(f), z: -x * Math.sin(f) + z * Math.cos(f), y: TT / 2 + l * TT, yaw: f });
}
/* which tile goes where: the heap, turned as it's mixed, and the walls both sorted round the middle, matched in order,
   so each tile goes to the wall it's nearest */
const MIX = 0.7;
const ang = (x, z) => Math.atan2(z, x);
const byAngle = [...scat.keys()].sort((a, b) => ang(...turned(scat[a], MIX)) - ang(...turned(scat[b], MIX)));
const slotOrder = [...slots.keys()].sort((a, b) => ang(slots[a].x, slots[a].z) - ang(slots[b].x, slots[b].z) || slots[a].l - slots[b].l);
const goal = new Array(N); byAngle.forEach((t, i) => { goal[t] = slots[slotOrder[i]]; });
// stacks: the lower of the two lands first
for (let s = 0; s < 4; s++) for (let k = 0; k < 18; k++) {
  const two = [...goal.keys()].filter((t) => goal[t].s === s && goal[t].k === k);
  const lo = two.sort((a, b) => scat[a].x - scat[b].x);
  goal[lo[0]] = slots.find((q) => q.s === s && q.k === k && q.l === 0); goal[lo[1]] = slots.find((q) => q.s === s && q.k === k && q.l === 1);
}
function turned(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p.x * c - p.z * s, p.x * s + p.z * c]; }
const flipDelay = scat.map((p) => (p.x + 4.5) / 9 * .9 + rnd() * .12), backDelay = scat.map(() => rnd() * .18);

/* ── the timeline: where tile i is at time t ── */
const UP = new THREE.Vector3(0, 1, 0), LONG = new THREE.Vector3(0, 0, 1);
const qYaw = (y) => new THREE.Quaternion().setFromAxisAngle(UP, y);
const qDown = (y) => qYaw(y).multiply(new THREE.Quaternion().setFromAxisAngle(LONG, Math.PI));
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
export const PHASES = [[0, 'heap'], [1.0, 'turn'], [2.5, 'mix'], [3.5, 'build'], [7.3, 'spill'], [9.4, 'heap']];
function move(t, t0, dur, a, b, lift) {   // a, b: [x, y, z, quaternion]
  const s = ease(clamp((t - t0) / dur));
  P.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + lift * Math.sin(Math.PI * s), a[2] + (b[2] - a[2]) * s);
  Q.slerpQuaternions(a[3], b[3], s);
}
function pose(i, t) {
  const p = scat[i], g = goal[i];
  const up = [p.x, TT / 2, p.z, qYaw(p.yaw)];
  if (t < 2.5) { move(t, 1.0 + flipDelay[i], .55, up, [p.x, TT / 2, p.z, qDown(p.yaw)], .32); return; }
  const m = MIX * ease(clamp((t - 2.5) / 1.0)), [mx, mz] = turned(p, m), mixed = [mx, TT / 2, mz, qDown(p.yaw - m)];
  const t0 = 3.5 + g.k * .1 + g.l * .07;
  if (t < 7.2) { move(t, Math.max(3.5, t0 + (g.s % 2) * .03), .68, mixed, [g.x, g.y, g.z, qDown(g.yaw)], .55 + g.l * .15); return; }
  // spill: the walls pushed back out into the heap, face up again (the top tile of each stack goes first)
  move(t, 7.3 + (17 - g.k) / 17 * .45 + (1 - g.l) * .06 + backDelay[i], .95, [g.x, g.y, g.z, qDown(g.yaw)], up, .4 + g.l * .1);
}

/* ── the faces, drawn once onto one sheet ── */
async function faceSheet() {
  await Promise.race([document.fonts.load("700 42px 'LXGW WenKai TC'", '一二三四五六七八九萬東南西北中發梅蘭菊竹春夏秋冬'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = COLS * 60 * FS; c.height = ROWS * 80 * FS;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await Promise.all([...Array(42).keys()].map(async (k) => {
    const el = new DOMParser().parseFromString(faceSvg(k, true).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml').documentElement;
    const ox = (k % COLS) * 60 * FS, oy = Math.floor(k / COLS) * 80 * FS;
    const texts = [...el.querySelectorAll('text')].map((t) => {
      const a = (n, d) => t.getAttribute(n) || d;
      const r = { x: +a('x', 0), y: +a('y', 0), size: +a('font-size', 12), weight: a('font-weight', 400), fam: a('font-family', 'serif'), fill: a('fill', '#111'), anchor: a('text-anchor', 'start'), s: t.textContent };
      t.remove(); return r;
    });
    el.setAttribute('width', 60 * FS); el.setAttribute('height', 80 * FS);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' }));
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); URL.revokeObjectURL(url);
    g.drawImage(img, ox, oy);
    for (const t of texts) {
      g.font = `${t.weight} ${t.size * FS}px ${t.fam}`; g.fillStyle = t.fill;
      g.textAlign = t.anchor === 'middle' ? 'center' : t.anchor === 'end' ? 'right' : 'left';
      g.fillText(t.s, ox + t.x * FS, oy + t.y * FS);
    }
  }));
  return c;
}
const imageFrom = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ── the scene ── */
export async function makeScene() {
  const [sheet, room] = await Promise.all([faceSheet(), imageFrom(new URL('../../js/lib/room.png', import.meta.url).href)]);
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.setClearColor(BG, 1); renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  {   // the soft room the tiles reflect (from the 3D preview)
    const c = Object.assign(document.createElement('canvas'), { width: room.width, height: room.height }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room, 0, 0);
    const from = g.getImageData(0, 0, c.width, c.height).data, half = Uint16Array.from({ length: 256 }, (_, v) => THREE.DataUtils.toHalfFloat((2 ** (v / 255 * 9.8162) - 1) / 16)), to = new Uint16Array(from.length), one = THREE.DataUtils.toHalfFloat(1);
    for (let i = 0; i < from.length; i++) to[i] = i % 4 === 3 ? one : half[from[i]];
    const t = new THREE.DataTexture(to, c.width, c.height, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; scene.environment = t;
  }
  scene.environmentIntensity = 0.38;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b5b0a4', 1.35));
  const sun = new THREE.DirectionalLight('#ffffff', 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 3; sun.shadow.blurSamples = 10; sun.shadow.bias = -0.0004;
  sun.position.set(-3.4, 9, 1.8); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 24 }); sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ ...shadowOf(THREE, PICK), depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const stuff = tileMaterial(THREE, { TW, TT, TL, sun: new THREE.Vector3(0, 1, 0) }); stuff.set(PICK);
  const bodyGeo = new RoundedBoxGeometry(TW, TT, TL, 3, 0.022); bodyGeo.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
  const bodies = new THREE.InstancedMesh(bodyGeo, stuff.mat, N); bodies.castShadow = true; bodies.frustumCulled = false; scene.add(bodies);
  const tex = new THREE.CanvasTexture(sheet); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TW * 0.86 * 4 / 3); faceGeo.rotateX(-Math.PI / 2); faceGeo.translate(0, TT / 2 + 0.0012, 0);
  faceGeo.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(kinds.flatMap((k) => [k % COLS, ROWS - 1 - Math.floor(k / COLS)])), 2));
  const faces = new THREE.InstancedMesh(faceGeo, artMaterial(THREE, { tex, COLS, ROWS, U: stuff.U }), N); faces.frustumCulled = false; faces.renderOrder = 2; scene.add(faces);
  // a soft dark patch right under each tile, so it sits on the table (shrinks as the tile lifts)
  const patch = document.createElement('canvas'); patch.width = patch.height = 96;
  { const g = patch.getContext('2d'), im = g.createImageData(96, 96);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const u = Math.abs((x + .5) / 48 - 1), v = Math.abs((y + .5) / 48 - 1), d = (u ** 5 + v ** 5) ** .2, t = Math.min(1, Math.max(0, (d - .72) / .28));
      im.data.set([255, 255, 255, 150 * (1 - t * t * (3 - 2 * t))], (y * 96 + x) * 4);
    }
    g.putImageData(im, 0, 0); }
  const contactGeo = new THREE.PlaneGeometry(TW * 1.24, TL * 1.18); contactGeo.rotateX(-Math.PI / 2);
  const contacts = new THREE.InstancedMesh(contactGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(patch), color: '#2a2216', transparent: true, depthWrite: false, toneMapped: false }), N);
  contacts.frustumCulled = false; contacts.renderOrder = -1; scene.add(contacts);

  const M = new THREE.Matrix4(), S1 = new THREE.Vector3(1, 1, 1), C = new THREE.Vector3(), CQ = new THREE.Quaternion(), CS = new THREE.Vector3();
  function at(t) {
    t = ((t % LOOP) + LOOP) % LOOP;
    for (let i = 0; i < N; i++) {
      pose(i, t); M.compose(P, Q, S1); bodies.setMatrixAt(i, M); faces.setMatrixAt(i, M);
      const k = clamp(1 - (P.y - TT / 2) / .5); C.set(P.x, 0.001, P.z); CS.setScalar(k);
      CQ.setFromAxisAngle(UP, new THREE.Euler().setFromQuaternion(Q, 'YXZ').y); M.compose(C, CQ, CS); contacts.setMatrixAt(i, M);
    }
    bodies.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = contacts.instanceMatrix.needsUpdate = true;
  }
  await renderer.compileAsync(scene, new THREE.PerspectiveCamera());
  return { renderer, scene, canvas, at, LOOP, W, H };
}

/* ── the cameras: one for each option ── */
export function camera({ pos, look, fov = 30, shift = 0, orbit = 0 }, t) {
  const c = new THREE.PerspectiveCamera(fov, W / H, .5, 80);
  let [x, y, z] = pos;
  if (orbit) { const a = orbit * (t % LOOP) / LOOP * Math.PI * 2, r = Math.hypot(x, z), a0 = Math.atan2(x, z); x = r * Math.sin(a0 + a); z = r * Math.cos(a0 + a); }
  c.position.set(x, y, z); c.lookAt(...look);
  if (shift) { c.filmGauge = 35; c.filmOffset = shift; }
  c.updateProjectionMatrix();
  return c;
}
