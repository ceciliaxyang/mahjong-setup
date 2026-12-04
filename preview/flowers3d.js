/* TEST: flowers to choose from (preview/flowers.html). Nothing here touches the 3D test page */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PICK, tileMaterial, shadowOf } from '../js/material.js?v=10';
import { FLOWERS, makeFlower, petalMaterial } from '../js/bloom.js?v=6';

const $ = (s) => document.querySelector(s), REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = $('#stage'), canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;
scene.add(new THREE.HemisphereLight('#ffffff', '#b5b0a4', 1.35));
const sun = new THREE.DirectionalLight('#ffffff', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.blurSamples = 10; sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ ...shadowOf(THREE, PICK), depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

/* each flower twice: big, and at its real size at the end of a wall */
const R = .3, kinds = Object.keys(FLOWERS), petals = petalMaterial(THREE), FAR = 60;
const spots = kinds.map((kind, i) => {
  const big = makeFlower(THREE, kind, petals), small = makeFlower(THREE, kind, petals), label = Object.assign(document.createElement('button'), { type: 'button', textContent: FLOWERS[kind].name });
  small.group.scale.setScalar(R); scene.add(big.group, small.group); stage.append(label);
  const s = { kind, big, small, label, t: 0, wait: i * .12 }; label.addEventListener('click', () => again(s)); return s;
});
const TW = 0.3, TL = 0.45, TT = 0.235, stuff = tileMaterial(THREE, { TW, TT, TL, sun: new THREE.Vector3(-3.6, 9, 3) }); stuff.set(PICK);
const WALL = 7, walls = new THREE.InstancedMesh(new RoundedBoxGeometry(TW, TT, TL, 3, 0.022), stuff.mat, kinds.length * WALL * 2); walls.castShadow = true; walls.frustumCulled = false; scene.add(walls);

const camera = new THREE.PerspectiveCamera(26, 1, .1, 200); let far = false, size = '', grid = [];
function layout() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  const now = [w, h, far].join(); if (now === size) return; size = now;
  renderer.setSize(w, h, false);
  const cols = w < 640 ? 2 : 3, rows = Math.ceil(kinds.length / cols), unit = w < 640 ? 46 : 62, gx = far ? w / cols / unit : 2.65, gz = far ? (h - 70) / rows / unit / .83 : 3.1, cx = far ? FAR : 0;   // (far: a tile as many pixels wide as it is in the steps)
  grid = spots.map((s, i) => { const r = Math.floor(i / cols), inRow = r === rows - 1 ? kinds.length - r * cols : cols; return [cx + (i % cols - (inRow - 1) / 2) * gx, (r - (rows - 1) / 2) * gz]; });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)), one = new THREE.Vector3(1, 1, 1);
  spots.forEach((s, i) => {
    const [x, z] = grid[i]; s.big.group.position.set(far ? 999 : x, 0, z); s.small.group.position.set(far ? x : 999, 0, z + .56);
    for (let k = 0; k < WALL; k++) for (let y = 0; y < 2; y++) walls.setMatrixAt((i * WALL + k) * 2 + y, M.compose(new THREE.Vector3(far ? x : 999, TT / 2 + y * (TT + .002), z + .05 - k * .3), q, one));
  });
  walls.instanceMatrix.needsUpdate = true;
  const a = w / h, t = Math.tan(13 * Math.PI / 180), W = cols * gx, H = rows * gz * .86 + (cols === 2 ? 1.5 : .5), D = far ? h / unit / 2 / t : Math.max(W / 2 / (t * a), H / 2 / t), pitch = far ? .82 : .98;
  camera.aspect = a; camera.updateProjectionMatrix(); camera.position.set(cx, Math.sin(pitch) * D, Math.cos(pitch) * D + .15); camera.lookAt(cx, 0, cols === 2 && !far ? .4 : .15); camera.updateMatrixWorld();
  sun.target.position.set(cx, 0, 0); sun.position.set(cx - 3.6, 9, 3); const r = Math.max(W, rows * gz) / 2 + .8; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .5, far: 26 }); sun.shadow.camera.updateProjectionMatrix();
  const v = new THREE.Vector3(); spots.forEach((s, i) => { v.set(grid[i][0], 0, grid[i][1] + (far ? 1.15 : 1.3)).project(camera); s.label.style.translate = `${((v.x + 1) / 2 * w).toFixed(1)}px ${((1 - v.y) / 2 * h).toFixed(1)}px`; });
}
const LONG = 2;
let raf = 0, last = 0;
function frame(now) {
  const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; layout(); let busy = false;
  for (const s of spots) if (s.wait > 0) { s.wait -= dt; busy = true; } else if (s.t < 1) { s.t = Math.min(1, s.t + dt / LONG); (far ? s.small : s.big).open(s.t); busy = true; }
  renderer.render(scene, camera); raf = busy ? requestAnimationFrame(frame) : 0; if (!busy) last = 0;
}
const go = () => { if (!raf) raf = requestAnimationFrame(frame); };
function again(s, wait = 0) { s.t = REDUCED ? .999 : 0; s.wait = wait; (far ? s.small : s.big).open(s.t); go(); }
new ResizeObserver(go).observe(stage);
// tap a flower (or its name) to see it open again
canvas.addEventListener('click', (e) => { const b = canvas.getBoundingClientRect(), v = new THREE.Vector3(); let best = null, bd = 1e9; spots.forEach((s, i) => { v.set(grid[i][0], 0, grid[i][1]).project(camera); const d = Math.hypot((v.x + 1) / 2 * b.width - e.clientX + b.left, (1 - v.y) / 2 * b.height - e.clientY + b.top); if (d < bd) { bd = d; best = s; } }); again(best); });
$('#again').addEventListener('click', () => spots.forEach((s, i) => again(s, i * .12)));
for (const b of document.querySelectorAll('[data-far]')) b.addEventListener('click', () => { far = b.dataset.far === '1'; document.querySelectorAll('[data-far]').forEach((o) => o.setAttribute('aria-checked', String(o === b))); spots.forEach((s, i) => again(s, i * .12)); });
if (REDUCED) spots.forEach((s) => again(s));
go();
if (new URLSearchParams(location.search).has('debug')) window.__f = { renderer, show(t, f) { far = !!f; spots.forEach((s) => { s.t = 1; s.wait = 0; (far ? s.small : s.big).open(t); }); layout(); renderer.render(scene, camera); } };
