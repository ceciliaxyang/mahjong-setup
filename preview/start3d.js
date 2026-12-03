/* TEST: the starting screen's heap in 3D (Three.js + Rapier), laid over the real page.
   The tiles lie exactly where the drawn ones do (table.pieces), seen by a camera set so the tops of the tiles land on
   the drawing's own coordinates. So Get started can write where each tile has got to back into the drawing, swap to
   it, and carry on into the steps as usual. If 3D can't load, the drawn starting screen plays instead.
   ?fps shows the frame rate. */
/* global table, svg, MIXES, SPREAD, state, REDUCED, faceSvg, intro */

const Q = new URLSearchParams(location.search);
const S = 0.03;                              // drawing units → metres-ish (a tile is 10 × 15 units)
const TW = 0.3, TL = 0.45, TT = 0.235, C = 170;
const visual = document.querySelector('.visual');

/* ── hold the drawn heap: still, face down, out of sight ── */
function holdDrawing() {
  flipping.forEach(clearTimeout); flipping = [];
  if (flipper) flipper.stop(); flipper = null;
  svg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  svg.classList.remove('faceup'); svg.classList.add('snap');
  table.render(1, 1, state.dice, { seed: MIXES[0], layers: true, up: false, spread: SPREAD });
  svg.getBoundingClientRect();
  svg.style.visibility = 'hidden';
  flipped = true;   // (nothing for Get started to wait for)
}
const showDrawing = () => { svg.style.visibility = ''; svg.classList.remove('snap'); };

if (document.querySelector('.app').classList.contains('start')) {
  holdDrawing();
  const begin2d = window.begin;
  let gone = false, finish = null;
  // Get started, or a step: the 3D tiles settle face down, hand over to the drawing, and the step starts
  window.begin = async (i) => {
    if (gone) return; gone = true;
    if (finish) await finish();
    showDrawing();
    begin2d(i);
  };
  start().then((f) => { finish = f; }).catch((e) => {
    console.error(e);
    if (gone) return;
    document.querySelector('#gl3d')?.remove();
    showDrawing(); flipped = false; intro();
  });
}

/* ── the faces: every kind of tile on one sheet, art on pure white (it's multiplied onto the tile, so only ink shows) ── */
const COLS = 7, ROWS = 6, FS = 4;
async function faceSheet() {
  await Promise.race([document.fonts.load("700 42px 'LXGW WenKai TC'", '一二三四五六七八九萬東南西北中發梅蘭菊竹春夏秋冬'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = COLS * 60 * FS; c.height = ROWS * 80 * FS;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await Promise.all([...Array(42).keys()].map(async (k) => {
    const el = new DOMParser().parseFromString(faceSvg(k).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml').documentElement;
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

async function start() {
  const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { default: RAPIER }, sheet] = await Promise.all([
    import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/environments/RoomEnvironment.js'), import('rapier'), faceSheet()]);
  await RAPIER.init();

  /* ── the picture ── */
  const canvas = document.createElement('canvas'); canvas.id = 'gl3d'; canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;pointer-events:none;max-width:none;transition:opacity .22s ease';
  svg.after(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });   // see-through: the page's own beige is the table
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b5b0a4', 1.35));
  const sun = new THREE.DirectionalLight('#ffffff', 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const table3 = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#3a3020', opacity: 0.2, depthWrite: false }));
  table3.rotation.x = -Math.PI / 2; table3.receiveShadow = true; scene.add(table3);

  /* the camera looks straight down, so the tiles' tops keep the drawing's shapes and places; it stands off towards the
     bottom right, so their sides show below and to the right, as in the drawing (but with real perspective) */
  const camera = new THREE.PerspectiveCamera(); camera.rotation.x = -Math.PI / 2;
  function layout() {
    const v = visual.getBoundingClientRect(), wide = innerWidth >= 860 && innerHeight > 520;
    const left = -v.left, w = wide ? v.right + 40 : innerWidth, h = v.height + (wide ? 0 : 150);
    Object.assign(canvas.style, { left: `${left}px`, top: '0px', width: `${w}px`, height: `${h}px` });
    renderer.setSize(w, h, false);
    const m = svg.getScreenCTM(), toX = (px) => ((px - m.e) / m.a - C) * S, toZ = (py) => ((py - m.f) / m.d - C) * S;
    const x0 = toX(0), x1 = toX(w), z0 = toZ(v.top), z1 = toZ(v.top + h), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const H = Math.max(x1 - x0, z1 - z0) * 1.5, ex = cx + H * 0.22, ez = cz + H * 0.5, n = H * 0.2, f = n / H;
    camera.position.set(ex, H + TT, ez); camera.near = n; camera.far = H * 2;
    camera.projectionMatrix.makePerspective((x0 - ex) * f, (x1 - ex) * f, (ez - z0) * f, (ez - z1) * f, n, H * 2);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const r = Math.hypot(x1 - x0, z1 - z0) / 2 + 0.6, sc = sun.shadow.camera;
    sun.target.position.set(cx, 0, cz); sun.position.set(cx - 2.6, 9, cz - 3.4);
    Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 24 }); sc.updateProjectionMatrix();
    return { top: z0 };
  }
  let view = layout();

  /* ── the tiles ── resin: milky white face, a band of brighter green, a deep green back (Mahjong Coach's 3D test) */
  const ps = table.pieces(MIXES[0], SPREAD), N = ps.length;
  const mat = new THREE.MeshPhysicalMaterial({ color: '#f4f6f1', roughness: 0.5, specularIntensity: 0.3, clearcoat: 0.08, clearcoatRoughness: 0.3 });
  {
    const v3 = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float tt = (vY + ${(TT / 2).toFixed(4)}) / ${TT.toFixed(4)};
          float white = smoothstep(0.50, 0.58, tt), lit = smoothstep(0.34, 0.44, tt);
          diffuseColor.rgb = mix(mix(${v3('#0a5a3c')}, ${v3('#2b9c6a')}, lit), diffuseColor.rgb, white);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += ${v3('#3fbb86')} * lit * (1.0 - white) * 0.16;`);
    };
  }
  const bodies3 = new THREE.InstancedMesh(new RoundedBoxGeometry(TW, TT, TL, 3, 0.022), mat, N);
  bodies3.castShadow = true;   // (shadows fall on the table only: on the tiles' own sides they came out speckled)
  bodies3.frustumCulled = false; scene.add(bodies3);
  // the art, multiplied onto the face (white leaves the tile as it is)
  const tex = new THREE.CanvasTexture(sheet); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TW * 0.86 * 4 / 3); faceGeo.rotateX(-Math.PI / 2); faceGeo.translate(0, TT / 2 + 0.0012, 0);
  const kinds = []; for (let k = 0; k < 34; k++) kinds.push(k, k, k, k); for (let k = 34; k < 42; k++) kinds.push(k);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  faceGeo.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(ps.flatMap((_, i) => [kinds[i] % COLS, ROWS - 1 - Math.floor(kinds[i] / COLS)])), 2));
  const faceMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, blending: THREE.MultiplyBlending, depthWrite: false });
  faceMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + cell) / vec2(${COLS}.0, ${ROWS}.0);`);
  };
  const faces3 = new THREE.InstancedMesh(faceGeo, faceMat, N); faces3.frustumCulled = false; faces3.renderOrder = 2; scene.add(faces3);
  // a soft dark patch right under each tile, so it sits on the table (fades as it lifts)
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

  /* ── the physics ── */
  const G = 62, STEP = 1 / 90;
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }); world.timestep = STEP;
  world.createCollider(RAPIER.ColliderDesc.cuboid(40, 1, 40).setTranslation(0, -1, 0).setFriction(0.7));
  const yaw = (p) => -(p.rot + (p.hw > p.hh ? 90 : 0)) * Math.PI / 180;
  const UP = new THREE.Vector3(0, 1, 0), LONG = new THREE.Vector3(0, 0, 1);
  const tiles = ps.map((p, i) => {
    const slot = new THREE.Vector3((p.x - C) * S, TT / 2, (p.y - C) * S), q = new THREE.Quaternion().setFromAxisAngle(UP, yaw(p));
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(slot.x, -5, slot.z).setRotation(q).setCcdEnabled(true));
    const col = world.createCollider(RAPIER.ColliderDesc.cuboid(TW / 2, TT / 2, TL / 2).setFriction(0.35).setRestitution(0.08), body);
    col.setEnabled(false);
    return { i, p, slot, q, body, col, pos: slot.clone(), rot: q.clone(), shown: false, down: false, anim: null };
  });
  const flat = (t) => t.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LONG, Math.PI));   // lying face down in its slot

  // thrown in from the top: every tile on the same arc, so they can't meet on the way; they land, skid and settle
  const FLY = 0.32, H0 = 1.1, VZ = 2.6, VY = G * FLY / 2 - H0 / FLY, SKID = 0.12;
  function throwIn(t) {
    t.shown = true; t.col.setEnabled(true);
    t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    t.body.setTranslation({ x: t.slot.x, y: TT / 2 + H0, z: t.slot.z - VZ * FLY - SKID }, true);
    t.body.setLinvel({ x: 0, y: VY, z: VZ }, true);
    t.body.setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1 + rnd() * .1, 0, (rnd() - .5) * .12)).multiply(t.q), true);
    t.body.setAngvel({ x: .1 + rnd() * .3, y: (rnd() - .5) * 1.4, z: (rnd() - .5) * .3 }, true);
  }
  // turned over: lifted a little, rolled about its long side, set down face down in its place
  function turnOver(t, ms, hop) {
    const p = t.body.translation(), r = t.body.rotation();
    t.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    const from = new THREE.Quaternion(r.x, r.y, r.z, r.w), to = flat(t);
    t.anim = { t: 0, ms, hop, from: new THREE.Vector3(p.x, p.y, p.z), q0: from, dq: from.clone().invert().multiply(to), half: t.down ? 0 : Math.PI, to };
    t.shown = true; t.down = true;
  }
  const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3();
  function stepAnim(t, dt) {
    const a = t.anim; a.t = Math.min(a.ms, a.t + dt * 1000);
    const k = a.t / a.ms, e = smooth(k);
    if (a.half) {   // from how it lies now to lying straight, while rolling half a turn (so it never takes the short way round)
      tmpQ.copy(a.q0).slerp(t.q, e).multiply(new THREE.Quaternion().setFromAxisAngle(LONG, a.half * e));
    } else tmpQ.copy(a.q0).slerp(a.to, e);
    tmpV.copy(a.from).lerp(t.slot, e); tmpV.y += a.hop * 4 * k * (1 - k);
    t.body.setNextKinematicTranslation(tmpV); t.body.setNextKinematicRotation(tmpQ);
    if (k >= 1) t.anim = null;
  }

  /* hands mixing: each presses on a few neighbouring tiles and shoves them a short way, turning them a little; tiles in
     the way are pushed along. Every tile stays flat on the table, so none can climb over another. */
  let pushes = [], nextPush = 0;
  const X = tiles.map((t) => t.slot.x), Z = tiles.map((t) => t.slot.z), R = (a) => (Math.max(...a) - Math.min(...a)) / 2, M = (a) => (Math.max(...a) + Math.min(...a)) / 2;
  const heap = { x: M(X), z: M(Z), rx: R(X) + TL * .6, rz: R(Z) + TL * .6 };
  function startMixing() {
    for (const t of tiles) {
      t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      t.body.setTranslation(t.slot, true); t.body.setRotation(flat(t), true);
      t.body.setEnabledTranslations(true, false, true, true); t.body.setEnabledRotations(false, true, false, true);
      t.body.setLinearDamping(7); t.body.setAngularDamping(7); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      t.col.setFriction(0.15);
    }
    // a rim just past the heap's edge, so it keeps its size
    for (let a = 0; a < 40; a++) {
      const th = a / 40 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 1, 0.1).setFriction(0).setTranslation(heap.x + c * (heap.rx + .1), 0, heap.z + s * (heap.rz + .1))
        .setRotation(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(c / heap.rx, s / heap.rz))));
    }
    nextPush = time;
  }
  function newPush() {
    // somewhere you can see
    const seen = tiles.filter((t) => t.pos.z > view.top - .3 && Math.abs(t.pos.x - camera.position.x) < 6);
    const t = seen[Math.floor(Math.random() * seen.length)]; if (!t) return;
    if (pushes.some((p) => Math.hypot(p.x - t.pos.x, p.z - t.pos.z) < 1.4)) return;
    const inx = (heap.x - t.pos.x) / heap.rx, inz = (heap.z - t.pos.z) / heap.rz, edge = Math.hypot(inx, inz);
    const a = Math.random() * Math.PI * 2 , b = Math.max(0, edge - .55) * 3;
    let dx = Math.cos(a) + inx * b, dz = Math.sin(a) + inz * b; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const group = tiles.filter((o) => Math.hypot(o.pos.x - t.pos.x, o.pos.z - t.pos.z) < .62);
    pushes.push({ x: t.pos.x, z: t.pos.z, dx, dz, group, t: 0, dur: .9 + Math.random() * .5, v: .75 + Math.random() * .4, w: (Math.random() - .5) * 1.1 });
  }
  function stepPushes(dt) {
    if (time > nextPush) { if (pushes.length < 3) newPush(); nextPush = time + .35 + Math.random() * .5; }
    for (const p of pushes) {
      p.t += dt; const s = Math.sin(Math.min(1, p.t / p.dur) * Math.PI) ** 2, v = p.v * s;
      p.x += p.dx * v * dt; p.z += p.dz * v * dt;
      for (const t of p.group) {
        const q = t.body.translation(), rx = q.x - p.x, rz = q.z - p.z;
        t.body.setLinvel({ x: p.dx * v + p.w * s * rz, y: 0, z: p.dz * v - p.w * s * rx }, true);
        t.body.setAngvel({ x: 0, y: p.w * s, z: 0 }, true);
      }
    }
    pushes = pushes.filter((p) => p.t < p.dur);
  }

  /* ── the run of it ── */
  const order = [...tiles].sort((a, b) => (b.slot.z + rnd() * 5) - (a.slot.z + rnd() * 5));   // the furthest down the screen first, loosely
  order.forEach((t, j) => { t.at = .15 + Math.pow(j / N, .85) * 1.35; t.turn = 2.75 + rnd() * 1.15; });
  const MIX = 4.75;
  let time = 0, phase = 'throw', last = 0, acc = 0, raf = 0, ending = null;
  function sim(dt) {
    time += dt;
    if (phase === 'throw') for (const t of tiles) {
      if (!t.shown && time >= t.at) throwIn(t);
      else if (t.shown && !t.down && time >= t.turn) turnOver(t, 520, .3);
    }
    if (phase === 'throw' && time >= MIX && tiles.every((t) => t.down && !t.anim)) { phase = 'mix'; startMixing(); }
    for (const t of tiles) if (t.anim) stepAnim(t, dt);
    if (phase === 'mix') stepPushes(dt);
    world.step();
  }
  const M4 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3(), ax = new THREE.Vector3();
  function place() {
    for (const t of tiles) {
      const p = t.body.translation(), q = t.body.rotation();
      t.pos.set(p.x, p.y, p.z); t.rot.set(q.x, q.y, q.z, q.w);
      M4.compose(t.pos, t.rot, t.shown ? ONE : sc.set(0, 0, 0));
      bodies3.setMatrixAt(t.i, M4); faces3.setMatrixAt(t.i, M4);
      ax.copy(LONG).applyQuaternion(t.rot);
      const k = t.shown ? Math.max(0, 1 - (p.y - TT / 2) / .16) : 0;   // (shrinks away under the tile as it lifts)
      tmpQ.setFromAxisAngle(UP, Math.atan2(ax.x, ax.z));
      M4.compose(tmpV.set(p.x, .002, p.z), tmpQ, sc.set(k, 1, k)); contacts.setMatrixAt(t.i, M4);
    }
    bodies3.instanceMatrix.needsUpdate = faces3.instanceMatrix.needsUpdate = contacts.instanceMatrix.needsUpdate = true;
  }
  const fps = Q.has('fps') && document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;top:60px;left:8px;z-index:99;padding:4px 8px;border-radius:10px;background:#222c;color:#fff;font:600 12px system-ui' }));
  const marks = [];
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, last ? (now - last) / 1000 : STEP); last = now;
    const t0 = performance.now();
    for (acc += dt; acc >= STEP; acc -= STEP) sim(STEP);
    if (ending && tiles.every((t) => !t.anim)) { const f = ending; ending = null; f(); }
    place();
    if (canvas.getBoundingClientRect().bottom > 0) renderer.render(scene, camera);   // (scrolled away: nothing to draw)
    if (fps) { marks.push([now, performance.now() - t0]); while (now - marks[0][0] > 1000) marks.shift(); fps.textContent = `${marks.length} fps · ${(marks.reduce((a, m) => a + m[1], 0) / marks.length).toFixed(1)} ms`; }
  }
  const relay = () => { if (raf) { view = layout(); place(); renderer.render(scene, camera); } };
  const ro = new ResizeObserver(relay); ro.observe(svg); addEventListener('resize', relay);
  if (REDUCED) { tiles.forEach((t) => { t.shown = t.down = true; t.body.setTranslation(t.slot); t.body.setRotation(flat(t)); }); place(); renderer.render(scene, camera); }
  else raf = requestAnimationFrame(frame);
  if (Q.has('debug')) window.__3d = { tiles, world, sim, place, get phase() { return phase; }, get time() { return time; }, renderer, scene, camera, TT };

  /* ── Get started: any tile not yet face down turns over now; then the drawing takes over exactly where they lie ── */
  return async () => {
    if (!REDUCED && phase !== 'mix') {
      phase = 'end';
      for (const t of tiles) {
        if (!t.shown) { t.body.setTranslation(t.slot, true); t.body.setRotation(flat(t), true); t.shown = t.down = true; t.col.setEnabled(true); }
        else if (!t.down) turnOver(t, 380 + rnd() * 200, .3);
      }
      await new Promise((r) => { ending = r; setTimeout(r, 1200); });
    }
    phase = 'end'; pushes = [];
    svg.classList.add('pushing');
    for (const [i, p] of table.pieces(MIXES[0], SPREAD).entries()) {
      const t = tiles[i]; ax.copy(LONG).applyQuaternion(t.rot);
      let rot = -Math.atan2(ax.x, ax.z) * 180 / Math.PI - (p.hw > p.hh ? 90 : 0);
      rot += Math.round((p.rot - rot) / 180) * 180;   // (a tile looks the same turned half round: the nearest of the two)
      p.x = t.pos.x / S + C; p.y = t.pos.z / S + C; p.rot = rot;
      table.movePiece(p);
    }
    svg.style.visibility = ''; canvas.style.opacity = 0;
    await new Promise((r) => setTimeout(r, 230));
    cancelAnimationFrame(raf); raf = 0; ro.disconnect(); removeEventListener('resize', relay);
    canvas.remove(); renderer.dispose(); renderer.forceContextLoss(); world.free();
  };
}
