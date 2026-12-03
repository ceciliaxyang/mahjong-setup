/* TEST: flowers whose petals unfurl, layer by layer (preview/flowers.html). Soft and matte, like real petals: deeper at the
   heart, paler at the edge, finely veined, and lit through from behind. Each is about 1 across from its middle to a petal's tip.
   A layer: n petals, L long, W half as wide · open: how far it has folded down at the base once open (0 flat, 90 straight up)
   · curl: how much it lifts again towards the tip · cup: its sides raised · frill: a wavy edge · y, r: where it starts */
const P = (n, L, W, open, curl, o = {}) => ({ n, L, W, open, curl, cup: .25, frill: 0, y: 0, r: .06, ...o });
export const FLOWERS = {
  plum: { name: 'Plum blossom', shape: 'round', notch: .1, deep: '#7c1020', mid: '#c02a31', edge: '#ea8a80', heart: { stamens: 16, long: .34, gold: '#e9b949' },
    layers: [P(5, .92, .45, 10, 26, { cup: .3 }), P(5, .66, .35, 34, 30, { cup: .38, y: .05 })] },
  camellia: { name: 'Camellia', shape: 'round', notch: .04, deep: '#690a17', mid: '#b01d26', edge: '#dd5a53', heart: null,
    layers: [P(6, .96, .42, 5, 16, { cup: .2 }), P(6, .82, .38, 16, 20, { cup: .24, y: .05 }), P(6, .66, .33, 29, 26, { cup: .3, y: .09 }), P(5, .5, .27, 46, 34, { cup: .4, y: .12 }), P(4, .34, .2, 66, 46, { cup: .6, y: .14, r: .03 })] },
  peony: { name: 'Peony', shape: 'round', notch: .03, deep: '#86102c', mid: '#c32a47', edge: '#f3a9ac', heart: { stamens: 12, long: .2, gold: '#e9b949' },
    layers: [P(7, .98, .4, 2, 34, { cup: .34, frill: .03 }), P(7, .86, .38, 20, 40, { cup: .4, frill: .035, y: .05 }), P(6, .72, .34, 38, 44, { cup: .46, frill: .04, y: .09 }), P(6, .56, .28, 56, 46, { cup: .5, frill: .04, y: .12 }), P(5, .4, .22, 74, 40, { cup: .6, frill: .035, y: .14, r: .05 })] },
  lotus: { name: 'Lotus', shape: 'point', notch: 0, deep: '#f3c9bd', mid: '#e0605f', edge: '#b51f36', heart: { stamens: 18, long: .2, gold: '#edc14e', pod: '#b9b55a' },
    layers: [P(8, 1, .25, 4, 34, { cup: .55 }), P(8, .9, .24, 26, 36, { cup: .6, y: .04 }), P(7, .74, .21, 48, 34, { cup: .65, y: .07 })] },
  mum: { name: 'Chrysanthemum', shape: 'strap', notch: 0, deep: '#8c1a14', mid: '#cf4426', edge: '#f0a04b', heart: null,
    layers: [P(18, 1, .085, -2, 30, { cup: .5 }), P(17, .88, .08, 14, 42, { cup: .5, y: .04 }), P(15, .73, .075, 32, 54, { cup: .55, y: .07 }), P(12, .56, .07, 50, 62, { cup: .6, y: .1 }), P(9, .38, .06, 68, 64, { cup: .6, y: .12, r: .03 })] },
};

const D2R = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, clamp = (x) => Math.min(1, Math.max(0, x)), soft = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const WIDE = {   // how wide a petal is, v of the way along it
  round: (v) => v < .62 ? .16 + .84 * Math.pow(Math.sin(v / .62 * Math.PI / 2), 1.15) : Math.sqrt(Math.max(0, 1 - Math.pow((v - .62) / .38, 2))),
  point: (v) => Math.pow(Math.sin(Math.PI * Math.pow(v * .99 + .005, 1.05)), .85) * (1 - .25 * v),
  strap: (v) => Math.min(1, Math.sqrt(v * 5 + .1)) * Math.pow(Math.max(0, 1 - Math.pow(v, 5)), .5),
};

export function petalMaterial(THREE) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .6 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 leaf;\nvarying vec2 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = leaf;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float x = vLeaf.x * (9.0 - 4.0 * vLeaf.y), w = fwidth(x), vein = pow(1.0 - abs(fract(x) * 2.0 - 1.0), 5.0) * (1.0 - smoothstep(0.12, 0.45, w));   // (fine veins, fanning out; gone when too small to see)
          diffuseColor.rgb *= 1.0 - 0.15 * vein * smoothstep(1.0, 0.55, vLeaf.y); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float d = dot(normal, directionalLights[0].direction), through = max(0.0, -d) * 0.55 + max(0.0, (d + 0.5) / 1.5) * 0.5 - max(0.0, d) * 0.5;   // (petals are thin: light comes through them)
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * max(0.0, through) * RECIPROCAL_PI; }
        #endif`);
  };
  return m;
}

/* One flower: a group to place, and open(t), t from 0 (a closed bud) to 1 (fully open) */
export function makeFlower(THREE, kind, material = petalMaterial(THREE)) {
  const F = FLOWERS[kind], NU = F.shape === 'strap' ? 4 : 12, NV = F.shape === 'strap' ? 12 : 16, at = (j) => 1 - Math.pow(1 - j / NV, 1.7),   // (closer together towards the tip, so it's round)
     petals = [], rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(kind.length * 977 + 13);
  F.layers.forEach((l, k) => { for (let i = 0; i < l.n; i++) petals.push({ l, k, a: (i + (k % 2) * .5 + k * .13) / l.n * Math.PI * 2 + (rnd() - .5) * .1, tilt: (rnd() - .5) * 7, long: 1 + (rnd() - .5) * .07, ph: rnd() * 6, tone: 1 + (rnd() - .5) * .1 }); });
  const per = (NU + 1) * (NV + 1), n = petals.length * per, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), leaf = new Float32Array(n * 2), idx = [];
  const C = ['deep', 'mid', 'edge'].map((c) => new THREE.Color(F[c])), c = new THREE.Color();
  petals.forEach((p, q) => {
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const o = q * per + j * (NU + 1) + i, v = at(j), u = i / NU * 2 - 1, rim = Math.max(soft((v - .72) / .28), soft((Math.abs(u) - .72) / .28) * .7 * soft(v * 2));
      c.copy(C[0]).lerp(C[1], soft(v * 1.5)).lerp(C[2], rim * .8);
      const shade = mix(F.shape === 'point' ? .82 : .5, 1, soft(v * 1.9 + .06)) * p.tone * (1 - p.k * .02);   // (darker where the layers tuck into each other)
      col.set([c.r * shade, c.g * shade, c.b * shade], o * 3); leaf.set([u, v], o * 2);
      if (i < NU && j < NV) idx.push(o, o + NU + 1, o + 1, o + 1, o + NU + 1, o + NU + 2);
    }
  });
  const geo = new THREE.BufferGeometry(); geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('leaf', new THREE.BufferAttribute(leaf, 2));
  const group = new THREE.Group(), mesh = new THREE.Mesh(geo, material); mesh.castShadow = true; mesh.frustumCulled = false; group.add(mesh);
  // the heart: threads with gold tips (and a lotus's seed pod)
  const heart = new THREE.Group(); group.add(heart);
  if (F.heart) {
    const gold = new THREE.MeshStandardMaterial({ color: F.heart.gold, roughness: .9 }), tip = new THREE.SphereGeometry(.034, 8, 6), thread = new THREE.CylinderGeometry(.007, .01, 1, 5); thread.translate(0, .5, 0);
    const pale = new THREE.MeshStandardMaterial({ color: '#f3d9a2', roughness: .95 });
    for (let i = 0; i < F.heart.stamens; i++) {
      const s = new THREE.Group(), long = F.heart.long * (.75 + rnd() * .4), t = new THREE.Mesh(thread, pale), b = new THREE.Mesh(tip, gold); t.scale.y = long; b.position.y = long; b.scale.y = .8; s.add(t, b);
      s.rotation.set(0, i * 2.4, 0); s.userData.lean = .25 + (i / F.heart.stamens) * .75; heart.add(s);
    }
    if (F.heart.pod) { const pod = new THREE.Mesh(new THREE.CylinderGeometry(.16, .09, .17, 20), new THREE.MeshStandardMaterial({ color: F.heart.pod, roughness: .95 })); pod.position.y = .1; heart.add(pod); }
  }
  const last = F.layers.length - 1;
  function open(t) {
    petals.forEach((p, q) => {
      const l = p.l, go = clamp((t - (last ? p.k / last : 0) * .5 - (p.ph / 6) * .05) / .45), e = soft(go), over = 0;   // (the outer petals fold down first, then each layer in turn, no two petals quite together)
      const base = mix(93 - p.k * 2, l.open + p.tilt, e) * D2R, curl = mix(34, l.curl, e) * D2R, long = l.L * p.long * mix(.62, 1, soft(Math.max(go, t * .7))), cup = mix(1.15, l.cup, e), wide = l.W * mix(.62, 1, e), a = p.a - (1 - e) * .9;
      const ca = Math.cos(a), sa = Math.sin(a); let x = l.r, y = l.y;
      for (let j = 0; j <= NV; j++) {
        const v = at(j), ang = base + curl * (v - .25), w = wide * WIDE[F.shape](v); if (j) { const d = long * (v - at(j - 1)); x += Math.cos(ang) * d; y += Math.sin(ang) * d; }
        for (let i = 0; i <= NU; i++) {
          const u = i / NU * 2 - 1, up = cup * u * u * w + l.frill * Math.sin(u * 5.2 + p.ph) * v * v * e, back = F.notch * Math.exp(-u * u * 9) * soft((v - .8) / .2) * soft((v - .8) / .2) * long * .9;
          const r = x - Math.sin(ang) * up - Math.cos(ang) * back, h = Math.max(.012, y + Math.cos(ang) * up - Math.sin(ang) * back + .012), s = u * w, o = (q * per + j * (NU + 1) + i) * 3;
          pos[o] = ca * r - sa * s; pos[o + 1] = h; pos[o + 2] = sa * r + ca * s;
        }
      }
    });
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    const h = soft((t - .55) / .4); heart.visible = h > 0; heart.scale.setScalar(Math.max(.001, h));
    for (const s of heart.children) if (s.userData.lean) { s.rotation.set(0, s.rotation.y, 0); s.rotation.order = 'YXZ'; s.rotation.x = s.userData.lean * h; }
  }
  open(0);
  return { group, open };
}
