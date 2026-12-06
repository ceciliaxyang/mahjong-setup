/* The top-down table picture. It shows the table for any step and sub-step, and moves smoothly between them.
   Tiles use Mahjong Coach's colours: jade-green backs with a light rim along the top, ivory faces with the real
   tile art (js/tiles.js). Every tile shows its edge the same way, below it, as seen from the dealer's seat.
   The dealer (East) sits at the bottom. Walls have 18 stacks; index 0 is that player's leftmost stack, and going
   clockwise round the table means a lower index.

   How it moves, so it reads as one continuous scene rather than a slideshow:
   - The 72 stacks are the same objects from start to finish. They sit in a block, get mixed, gather into each
     player's pile, line up into rows and push together into the walls, gliding from place to place.
   - Dealt tiles fly from the wall stack they came from into the hand; replacements fly from the back of the wall.
   - Everything else (dice, the counting marker, the dealer's token, labels) carries a key: a piece with the same
     key as one already showing glides to its new place, a new one fades in (or flies in from where it came from),
     and one that's gone fades out. */

const TABLE = (() => {
  const W = 11, C = 170, NS = 'http://www.w3.org/2000/svg';
  const OUT = [[0, 28], [28, 0], [0, -28], [-28, 0]];           // walls sit back while being built (clear of the pile)
  // At the split, the long piece slides back toward its own left end, which runs free past the corner (the right
  // end touches the next wall, so nothing can slide that way without overlapping it)
  const TO_LEFT_END = [[-10, 0], [0, 10], [10, 0], [0, -10]];   // a clear gap at the split
  const HAND = [0, 1, 2, 10, 11, 12, 13, 21, 22, 22, 27, 31, 31, 33];   // a sample hand, face up in front of the dealer
  const FLOWERS = [34];                                          // the example: only the dealer draws a flower, just the one
  // play: whose turns are shown after the dealer's discard, what each discards, and where (in front of each player)
  const TURNS = [1, 2, 3], PLAYED = [8, 19, 29];
  const DISCARD_AT = [[C, C + 44], [C + 44, C], [C, C - 44], [C - 44, C]];

  // Tiles are 2:3, like Mahjong Coach's. In a wall they lie face down with the short side along the wall, so from
  // above each stack is a narrow rectangle running toward the middle of the table.
  const ZOOM = 1.3;                                             // how much bigger the table is drawn before the deal (render)
  const LONG = 15;                                              // a tile's long side (its short side is W - 1 = 10)
  // The walls meet in a pinwheel (a # shape), as at a real table. The inside of the square is IN to IN2; each wall
  // is 18 stacks long (198): one end touches the next wall's inside edge, the other runs past the corner.
  const IN = 87, IN2 = 253, LEN = 18 * W;
  // Seen from a little in front, each stack shows its top face and, below it, the sides of its two tiles
  // (a green back and an ivory body each, T thick), so you can see the wall is 2 high.
  const T = 4.6, G = T / 3;                                    // a tile's thickness, and its green back's share (1/3; the white body the other 2/3)
  function stackRect(seat, i) {                                 // one stack's top face: x, y, width, height
    if (seat === 0) return [IN2 - LEN + i * W, IN2, W - 1, LONG];                    // bottom: East
    if (seat === 1) return [IN2, IN + LEN - (i + 1) * W, LONG, W - 1];               // right: South
    if (seat === 2) return [IN + LEN - (i + 1) * W, IN - LONG - 2 * T, W - 1, LONG]; // top: West
    return [IN - LONG, IN2 - LEN + i * W, LONG, W - 1];                              // left: North
  }
  /* THE PROJECTION. Every solid thing on the table (wall stacks, loose tiles, hands, discards, dice) is a block, drawn
     the same way, as if from one seat: its top face where it lies, and its height running from the top toward its
     base along E (down the page and a little to the right). So every block shows the faces that look that way, its
     near side and its right-hand side, and only those, however it's turned. */
  const E = [.5, 1];
  const turnVec = ([x, y], deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return [x * c - y * n, x * n + y * c]; };
  const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];   // clockwise on the page
  const pt = (q, e, z) => `${(q[0] + e[0] * z).toFixed(2)},${(q[1] + e[1] * z).toFixed(2)}`;
  const RR = 1.8;                                               // how round a tile's corners are
  // A block's body: its rounded top outline swept down along E, as one rounded shape, so its sides meet its top
  // exactly and every corner, top and bottom, is round. bands are its layers down from the top, [from, to, colours,
  // class], each drawn as the sweep from one depth to the next (deepest first, so the nearer layers sit over it).
  // r: how far the piece will be turned, so its height still runs along E on the page.
  function hull(ps) {                                           // convex hull, clockwise on the page
    const p = ps.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
    const out = lo.slice(0, -1).concat(up.slice(0, -1));
    // make it run clockwise on the page (y down): a positive shoelace sum
    const area = out.reduce((a, q, i) => { const nq = out[(i + 1) % out.length]; return a + q[0] * nq[1] - nq[0] * q[1]; }, 0);
    return area > 0 ? out : out.reverse();
  }
  function roundHull(centres, rr) {                             // the hull of circles of radius rr at these centres
    const h = hull(centres), n = h.length, f = v => v.toFixed(2);
    if (n < 2) return '';
    const N = h.map((a, i) => { const b = h[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    let d = `M${f(h[0][0] + rr * N[n - 1][0])},${f(h[0][1] + rr * N[n - 1][1])}`;
    for (let i = 0; i < n; i++) {
      const a = h[i], b = h[(i + 1) % n], nn = N[i], nx = N[(i + 1) % n];
      d += `A${rr},${rr} 0 0 1 ${f(a[0] + rr * nn[0])},${f(a[1] + rr * nn[1])}L${f(b[0] + rr * nn[0])},${f(b[1] + rr * nn[1])}`;
    }
    return d + 'Z';
  }
  /* Tile materials (setMaterial): the app uses translucent stone; the earlier look stays in developer settings as
     Current, and the layout lab also tries jade resin. Off (Current), the tiles are as Mahjong Coach draws
     them. On, each tile's sides are one ombre through its thickness (refine): the ivory melting into the green as in
     resin or translucent stone, shaded a little darker toward the table. The tops get a softer, glossier sheen (see
     the defs, set by render). */
  // (every colour here comes from the shared style file, design/tile-materials.json, via js/tile-materials.js: change
  // it there and run scripts/sync-materials.mjs, so Mahjong Coach and any other Mahjong project draw the same tiles)
  const TM = TILE_MATERIALS.materials, CL = TM.classic;
  const MATERIALS = Object.fromEntries(Object.entries(TM).filter(([, m]) => m.sides.style === 'ombre').map(([k, m]) => [k, {
    prof: m.sides.ombre, shade: m.sides.shadeToward, shadeAmount: m.sides.shadeAmount, faceShade: m.sides.faceShade,
    wallShade: m.sides.wallShade, lit: m.lit, faded: m.faded, shadow: m.shadow,
    die: { body: m.die.body, near: m.die.near, right: m.die.right },
    jade: m.back.jade, gleam: m.back.gleam.opacity, ivory: m.face.ivory, gloss: m.face.gloss,
    small: m.back.small && { jade: m.back.small.jade, gleam: m.back.small.gleamOpacity } }]));
  let MAT = null, MAT_NAME = '', FINE = false;   // FINE: the starting screen's close-up (render)
  const hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  // which part of a tile a band is: its green back, its ivory body, or the thin rim at the bottom (shadows and the
  // faded or lit walls' colours stay as they are)
  const kindOf = col => col === WHITE_SIDE ? 'w' : col === GREEN_DOWN || col === GREEN_UP ? 'g' : col === RIM_DOWN ? 'rd' : col === RIM_UP ? 'ru' : null;
  // (no hard edges, as in the icons: the rim at the bottom of the sides takes the colour of the band above it, so the
  // shading runs straight down to the table; the shadow is a smooth falloff in several faint layers, not two steps)
  const isShadow = col => /^rgba\(0,0,0/.test(col[0]);
  // a material's colour through a tile's thickness: v 0 at its ivory surface, 1 at the outside of its green back
  const profile = (stops, v) => { for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [v0, c0] = stops[i - 1], [v1, c1] = stops[i]; return hexMix(c0, c1, (v - v0) / (v1 - v0)); } return stops[stops.length - 1][1]; };
  // Each tile in the bands (a green band and an ivory one, and the rim under the last) becomes one ombre through its
  // whole thickness, in thin slices: the ivory melting into the green across a wide band, as in the icons, a little
  // darker toward the table (the sides face away from the light)
  function refine(bands) {
    const out = [], tiles = [];
    let shade = null, total = 0;
    for (const [z0, z1, col, cls] of bands) {
      const k = kindOf(col);
      if (isShadow(col)) { if (!shade) shade = [z0, cls]; continue; }
      total = Math.max(total, z1);
      const last = tiles[tiles.length - 1];
      if (k === 'w' || k === 'g') {
        if (last && last.kinds.length < 2 && !last.kinds.includes(k)) { last.kinds.push(k); last.ze = z1; }
        else tiles.push({ zs: z0, ze: z1, kinds: [k], cls });
      } else if ((k === 'rd' || k === 'ru') && last) last.ze = z1;   // (the rim: part of the tile's ombre, no line of its own)
      else out.push([z0, z1, col, cls]);                             // (faded and lit walls keep their own colours)
    }
    // (the starting screen's big tiles: 12, each well under a pixel at that size, so they melt into one gradient;
    // the small loose tiles in the steps: 4, which at their size still read as a smooth ombre; the walls use real
    // gradients instead: wallSides)
    const N = FINE ? 12 : 4;
    for (const t of tiles) {
      // (each side face then shaded by which way it points: body, faces. Pushed first so it's drawn after the slices)
      out.push([t.zs, t.ze, ['', 'faces'], t.cls]);
      const down = t.kinds[0] === 'g';   // face down: its green back on top
      for (let j = 0; j < N; j++) {
        const f = (j + .5) / N, z = t.zs + (t.ze - t.zs) * f;
        const c = hexMix(profile(MAT.prof, down ? 1 - f : f), MAT.shade, MAT.shadeAmount[0] + MAT.shadeAmount[1] * z / (total || 1));
        out.push([t.zs + (t.ze - t.zs) * j / N, t.zs + (t.ze - t.zs) * (j + 1) / N, [c], t.cls]);
      }
    }
    // (the shadow reaches out past the tile's bottom edge, as the old two layers did)
    // (a soft shadow, faked with layers: softShadow)
    if (shade) { const [z0, cls] = shade; out.push([total - 1, total + .6, ['rgba(40,30,20,.055)', 'soft'], cls]); }   // (from the tile's base, where it meets the table, reaching only a little past it: no gap, so it sits on the table)
    return out;
  }
  // stroke: an outline round each layer (the dice keep one; tiles, as in Mahjong Coach, have none)
  // a soft shadow without a blur (a blur has to be redrawn every frame a tile moves), kept simple: a darker layer
  // hugging the tile's base, and a fainter one a little wider and further out
  // (the rule: the shadow, where it meets the tile, is always a little darker than the tile's darkest side, so the
  // tile never looks lighter than its own shadow)
  const softShadow = (cs, z0, z1, rr, col, cls) =>
    `<path${cls ? ` class="${cls}"` : ''} d="${roundHull(cs(z0 + .8).concat(cs(z1 + 1.6)), rr + .3)}" fill="${MAT.shadow.far}"/>` +
    `<path${cls ? ` class="${cls}"` : ''} d="${roundHull(cs(z0).concat(cs(z1 + .5)), rr)}" fill="${MAT.shadow.near}"/>`;   // (both start under the tile and reach out only down and to the right, the way the light throws them: no halo round its other sides)
  /* A material's side faces, each its own shade (they'd otherwise be the same colour all round). The light comes from
     the top left of the page, so a face pointing right is clearly darker and one pointing down a little darker. Each
     straight side the tile shows (those facing along E, turned with the tile), from depth z0 to z1, gets a see-through
     dark wash for the way it points on the page. */
  function faceShades(x, y, w, h, rr, e, r, z0, z1, cls) {
    const sides = [[[x + w, y + rr], [x + w, y + h - rr], [1, 0]], [[x + rr, y + h], [x + w - rr, y + h], [0, 1]],
      [[x, y + rr], [x, y + h - rr], [-1, 0]], [[x + rr, y], [x + w - rr, y], [0, -1]]];
    const at = ([a, b], z) => `${(a + e[0] * z).toFixed(2)},${(b + e[1] * z).toFixed(2)}`;
    return sides.filter(([, , n]) => n[0] * e[0] + n[1] * e[1] > .01).map(([p1, p2, n]) => {
      const ns = turnVec(n, r), fs = MAT.faceShade, dark = fs.base + fs.pointingRight * Math.max(0, ns[0]) + fs.pointingDown * Math.max(0, ns[1]);   // (gentle: a shade, not a shadow)
      return `<polygon${cls ? ` class="${cls}"` : ''} points="${at(p1, z0)} ${at(p2, z0)} ${at(p2, z1)} ${at(p1, z1)}" fill="rgba(20,32,26,${dark.toFixed(3)})"/>`;
    }).join('');
  }
  function body(x, y, w, h, rr, bands, r = 0, stroke = null) {
    if (MAT && !stroke) bands = refine(bands);
    const e = turnVec(E, -r), cs = z => [[x + rr, y + rr], [x + w - rr, y + rr], [x + w - rr, y + h - rr], [x + rr, y + h - rr]].map(([a, b]) => [a + e[0] * z, b + e[1] * z]);
    return bands.slice().reverse().map(([z0, z1, col, cls]) => col[1] === 'soft' ? softShadow(cs, z0, z1, rr, col[0], cls) :
      col[1] === 'faces' ? faceShades(x, y, w, h, rr, e, r, z0, z1, cls) :
      `<path${cls ? ` class="${cls}"` : ''} d="${roundHull(cs(z0).concat(cs(z1)), rr)}" fill="${col[0]}"${stroke ? ` stroke="${stroke}" stroke-width=".3"` : ''}/>`).join('');
  }
  /* The tiles' sides, as Mahjong Coach draws them: no outline; a face-up tile shows its white body (2/3 of its
     thickness) then its green back layer (1/3) with a thin dark rim at the bottom, a face-down one its green back
     on top then the white body, with a light grey rim. Under every tile a soft shadow (two faint layers, a little
     past its bottom edge: like Coach's blurred one, without the cost of blurring 144 tiles). */
  const WHITE_SIDE = [CL.sides.white], GREEN_UP = [CL.sides.greenFaceUp], RIM_UP = [CL.sides.rimFaceUp], GREEN_DOWN = [CL.sides.greenFaceDown], RIM_DOWN = [CL.sides.rimFaceDown];
  const RIM = .4, shadow = (z, cls = '') => [[RIM + z * .5, z + RIM + 1.4, [CL.shadow.near], cls], [RIM + z * .5, z + RIM + 2.8, [CL.shadow.far], cls]];
  // the layers of a 2-high stack, face down (green back, ivory body, twice: t2 is the top tile, t1 the bottom one)
  const STACK2 = [[0, G, GREEN_DOWN, 't2'], [G, T, WHITE_SIDE, 't2'], [T, T + G, GREEN_DOWN, 't1'], [T + G, 2 * T, WHITE_SIDE, 't1'], [2 * T, 2 * T + RIM, RIM_DOWN, 't1'], ...shadow(2 * T, 't1')];
  // a faded wall (not the one being broken) in solid pale colours: see-through stacks would show each other's
  // hidden sides
  // a face-up tile (the starting screen, before the tiles flip): its ivory body on top, its green back underneath
  const STACK1_UP = [[T, 2 * T - G, WHITE_SIDE, 't1'], [2 * T - G, 2 * T, GREEN_UP, 't1'], [2 * T, 2 * T + RIM, RIM_UP, 't1'], ...shadow(2 * T, 't1')];
  const PALE_GREEN = [CL.faded.sideGreen], PALE_IVORY = [CL.faded.sideIvory];
  // a lit stack (the ones counted when breaking the wall, and a row while it's laid): its green sides lightened with its top (#jadeLite)
  const LITE_GREEN = [CL.lit.sideGreen];
  const STACK2_LITE = [[0, G, LITE_GREEN, 't2'], [G, T, WHITE_SIDE, 't2'], [T, T + G, LITE_GREEN, 't1'], [T + G, 2 * T, WHITE_SIDE, 't1'], [2 * T, 2 * T + RIM, RIM_DOWN, 't1'], ...shadow(2 * T, 't1')];
  const STACK2_PALE = [[0, G, PALE_GREEN, 't2'], [G, T, PALE_IVORY, 't2'], [T, T + G, PALE_GREEN, 't1'], [T + G, 2 * T, PALE_IVORY, 't1'], [2 * T, 2 * T + RIM, [CL.faded.rim], 't1']];
  const thick = (w, h) => T * Math.min(w, h) / 10;              // a tile's thickness goes with its size
  const down1 = t => [[0, t * G / T, GREEN_DOWN, ''], [t * G / T, t, WHITE_SIDE, ''], [t, t + RIM, RIM_DOWN, ''], ...shadow(t)];          // one tile, face down
  const up1 = t => [[0, t - t * G / T, WHITE_SIDE, ''], [t - t * G / T, t, GREEN_UP, ''], [t, t + RIM, RIM_UP, ''], ...shadow(t)]; // one tile, face up
  // a green back's top: the jade, a soft sheen fading down from its top edge, and a faint catch of light along that edge
  const jadeTop = (x, y, w, h, cls = '') => `<rect class="face${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${RR}" fill="url(#jade)"/>` +
    `<rect x="${x + .5}" y="${y + .5}" width="${w - 1}" height="${(h * .42).toFixed(2)}" rx="${RR - .5}" fill="url(#gleam)"/>` +
    (MAT ? '' : `<rect x="${x + 1.4}" y="${y + .35}" width="${w - 2.8}" height=".35" rx=".18" fill="${CL.back.edgeCatch}"/>`);   // (no catch of light along the edge with a material: no lines)
  // a wall stack: its sides (filled in by render, which knows how the stack is turned) and its top. A single tile
  // ("single") hides the top tile's layers and its top drops one tile along E.
  const stack = (x, y, w, h, extra = '') => `<g ${extra}><g class="sd"></g><g class="fc">${jadeTop(x, y, w, h)}</g></g>`;
  // one loose tile of the top layer, drawn around (0, 0); once it sits on its stack only its top shows (the stack
  // underneath draws the sides)
  const tile = (w, h, r = 0, topOnly = false, up = null) => `<g class="stk single-tile"${up === null ? '' : ` style="--d: ${flipDelay(up)}s"`}>` +
    `${topOnly ? '' : body(-w / 2, -h / 2, w, h, RR, down1(T), r)}${topOnly || up === null ? '' : `<g class="up">${body(-w / 2, -h / 2, w, h, RR, up1(T), r)}</g>`}` +
    `<g class="fc">${jadeTop(-w / 2, -h / 2, w, h)}${up === null ? '' : upTop(-w / 2, -h / 2, w, h, KINDS[up])}</g></g>`;
  /* The starting screen shows the tiles face up first, then they flip face down. KINDS: a whole set (4 of each of
     the 34 tiles and the 8 flowers), mixed up, one for each of the 144 tiles (0–71 the stacks' bottom tiles, 72–143
     the top layer). upTop: a tile's face-up top, laid over its green back until it flips (its art turned to run
     along the tile). Each tile flips a moment after the one before, in a random order, over a second and a half. */
  const KINDS = (() => {
    const a = []; for (let k = 0; k < 34; k++) a.push(k, k, k, k); for (let k = 34; k < 42; k++) a.push(k);
    const rnd = rng(42); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  const FLIP_ORDER = (() => {                                   // each tile's own turn to flip, in a random order
    const a = [...Array(144).keys()], rnd = rng(9);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  const flipDelay = n => (FLIP_ORDER[n] / 143 * 1.5).toFixed(2);   // spread over 1.5s
  // a face-up tile's top, as Mahjong Coach draws it: white fading to porcelain, with a faint hairline just inside its
  // edge (Coach's inset 1px at 5% black: about a 36th of a tile's width)
  const ivoryTop = (x, y, w, h) => { const hw = Math.min(w, h) / 36 / 2;
    // (a material: no hairline, a smooth face with a sheen across it from the top left)
    if (MAT) return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${RR}" fill="url(#ivory)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${RR}" fill="url(#gloss)"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${RR}" fill="url(#ivory)"/>` +
      `<rect x="${(x + hw).toFixed(2)}" y="${(y + hw).toFixed(2)}" width="${(w - 2 * hw).toFixed(2)}" height="${(h - 2 * hw).toFixed(2)}" rx="${(RR - hw).toFixed(2)}" fill="none" stroke="${CL.face.hairline}" stroke-width="${(2 * hw).toFixed(2)}"/>`; };
  const upTop = (x, y, w, h, k) => {
    const turn = w > h ? -90 : 0, aw = turn ? h : w, ah = turn ? w : h;
    return `<g class="up">${ivoryTop(x, y, w, h)}` +
      `<g transform="translate(${x + w / 2} ${y + h / 2}) rotate(${turn})"><svg x="${-aw * .44}" y="${-ah * .42}" width="${aw * .88}" height="${ah * .84}" viewBox="0 0 60 80">${faceBody(k)}</svg></g></g>`;
  };
  /* One frame of a tile turning over (TableView.flipTiles). The tile is a block 2hw × 2hh × T: p, q across its face,
     σ up through it (+T/2 its face, -T/2 its green back). It turns about its long axis by th, so σ and the short
     axis trade places, and its middle sits as high as it must to clear the table. Every point maps to the page by
     one affine map (B its footprint's middle, height up the page along -E), so its faces are drawn with a matrix
     and its sides as the hull of its outline at two heights, the far end first, as body() does. */
  const FLIP_TURN = .8;                                          // the share of the time spent turning; then the bounce
  function flipFrame(j, u) {
    const { p, dir } = j, hw = p.hw, hh = p.hh;
    let th = Math.PI, hop = 0, v = 1;
    if (u < FLIP_TURN) { v = u / FLIP_TURN; th = Math.PI * (.35 * v * v * (3 - 2 * v) + .65 * v * v); }   // slow to tip, fast to fall
    else { const b = (u - FLIP_TURN) / (1 - FLIP_TURN); hop = .7 * Math.sin(Math.PI * b) * (1 - b); }
    const lift = 1.4 * Math.sin(Math.PI * v) * (u < FLIP_TURN ? 1 : 0);   // the hand lifts it a little more as it turns
    const r = (p.rot + j.yaw * Math.sin(Math.PI * Math.min(v, 1)) * (u < FLIP_TURN ? 1 : 0)) * Math.PI / 180;
    const P = [Math.cos(r), Math.sin(r)], Q = [-Math.sin(r), Math.cos(r)];
    const aboutQ = hw <= hh, A = aboutQ ? P : Q, ha = aboutQ ? hw : hh;
    const c = Math.cos(dir * th), sn = Math.sin(dir * th);
    const H = ha * Math.abs(sn) + T / 2 * Math.abs(c) + lift + hop;   // the middle's height
    const Ua = [A[0] * c - E[0] * sn, A[1] * c - E[1] * sn], Us = [-A[0] * sn - E[0] * c, -A[1] * sn - E[1] * c];
    const Up = aboutQ ? Ua : P, Uq = aboutQ ? Q : Ua;
    const drift = dir * ha * .25 * Math.sin(th);                       // it moves a little toward the side it falls to
    const O = [p.x + E[0] * T - E[0] * H + A[0] * drift, p.y + E[1] * T - E[1] * H + A[1] * drift];
    const at = (a, b, z) => [O[0] + Up[0] * a + Uq[0] * b + Us[0] * z, O[1] + Up[1] * a + Uq[1] * b + Us[1] * z];
    const rr = Math.min(RR, hw, hh), outline = (z, f = at) => {
      const pts = [];
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let k = 0; k <= 3; k++) {
        const a = k / 3 * Math.PI / 2; pts.push(f(sx * (hw - rr + rr * Math.cos(a)), sy * (hh - rr + rr * Math.sin(a)), z));
      }
      return pts;
    };
    const path = pts => 'M' + hull(pts).map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join('L') + 'Z';
    const band = (z0, z1, col, f = at) => `<path d="${path(outline(z0, f).concat(outline(z1, f)))}" fill="${col}"/>`;
    // the shadow, on the table under it (as shadow() draws it under a tile at rest), fainter the higher it is
    const ground = (a, b, z) => { const q = at(a, b, z); return [q[0] + E[0] * (H + z), q[1] + E[1] * (H + z)]; };
    const fp = outline(T / 2, ground).concat(outline(-T / 2, ground)), k = Math.max(.35, 1 - (H - T / 2) / 6);
    const shift = (pts, d) => pts.map(q => [q[0] + E[0] * d, q[1] + E[1] * d]);
    let o = `<path d="${path(shift(fp, -1.9).concat(shift(fp, 4.2)))}" fill="rgba(0,0,0,${(.035 * k).toFixed(3)})"/>` +
      `<path d="${path(shift(fp, -1.9).concat(shift(fp, 1.8)))}" fill="rgba(0,0,0,${(.06 * k).toFixed(3)})"/>`;
    const faceUp = Up[0] * Uq[1] - Up[1] * Uq[0] > 0, lo = -T / 2, g = lo + G;
    const m = (X, Y, z) => { const q = at(0, 0, z); return `matrix(${X[0].toFixed(4)} ${X[1].toFixed(4)} ${Y[0].toFixed(4)} ${Y[1].toFixed(4)} ${q[0].toFixed(2)} ${q[1].toFixed(2)})`; };
    if (faceUp) {
      o += band(lo - RIM, lo, RIM_UP[0]) + band(lo, g, GREEN_UP[0]) + band(g, T / 2, WHITE_SIDE[0]);
      o += `<g transform="${m(Up, Uq, T / 2)}">${upTop(-hw, -hh, 2 * hw, 2 * hh, KINDS[p.n])}</g>`;
    } else {
      const neg = X => [-X[0], -X[1]];
      o += band(T / 2, T / 2 + RIM, RIM_DOWN[0]) + band(g, T / 2, WHITE_SIDE[0]) + band(lo, g, GREEN_DOWN[0]);
      o += `<g transform="${aboutQ ? m(neg(Up), Uq, lo) : m(Up, neg(Uq), lo)}">${jadeTop(-hw, -hh, 2 * hw, 2 * hh)}</g>`;
    }
    return o;
  }
  // back of the table first: blocks whose rows overlap go left to right, otherwise top to bottom of the page
  const behind = (a, b) => {
    const [ax, ay, , ah] = stackRect(...a), [bx, by, , bh] = stackRect(...b);
    const overlap = Math.min(ay + ah, by + bh) - Math.max(ay, by);
    return overlap > 2 ? ax - bx : ay - by;
  };
  const WALL_ORDER = [];
  for (let s = 0; s < 4; s++) for (let i = 0; i < 18; i++) WALL_ORDER.push([s, i]);
  WALL_ORDER.sort(behind);
  const centre = (s, i) => { const [x, y, w, h] = stackRect(s, i); return [x + w / 2, y + h / 2]; };
  const text = (x, y, t, a = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${a}>${t}</text>`;
  // the counts on the table (round the table, along the wall, the dice total, each player's pile), as Figma's
  // Setup / Number: Instrument Serif Regular at 14px on a phone (the picture is drawn at 0.856px a unit)
  const NUM = 'font-family="&apos;Instrument Serif&apos;, &apos;EB Garamond&apos;, serif" font-size="16.4" font-weight="400"';

  /* The pile of face-down tiles, mixed up: a round heap at random angles, every tile in a spot of its own, edges and
     all, so no two overlap. It grows from the middle out: each tile goes in the free spot nearest the middle out of
     many random tries. Worked out once per seed (the same heap every time).
     As at a real table, each player builds their first row from the outside of the heap on their side (the 72 tiles
     furthest out, split by side), and the second layer from what's left in the middle, which is why the heap shrinks
     as the first rows go out. pile(sd) gives { bottom: spot of each stack's tile, top: spot of each top-layer tile },
     indexed seat * 18 + index, each [x, y, turn]. */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // what a tile covers on the page when lying at (x, y) turned by deg: its top and its sweep down along E
  function footprint(x, y, deg) {
    const pts = [[-5.5, -8], [5.5, -8], [5.5, 8], [-5.5, 8]].map(q => { const [u, v] = turnVec(q, deg); return [x + u, y + v]; });
    return hull(pts.concat(pts.map(([u, v]) => [u + E[0] * T, v + E[1] * T])));
  }
  function apart(A, B) {                                        // separating-axis test for two convex outlines
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0];
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const q of A) { const d = q[0] * nx + q[1] * ny; amin = Math.min(amin, d); amax = Math.max(amax, d); }
      for (const q of B) { const d = q[0] * nx + q[1] * ny; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
      if (amax < bmin || bmax < amin) return true;
    }
    return false;
  }
  const piles = new Map();
  function pile(sd) {
    if (piles.has(sd)) return piles.get(sd);
    const rand = rng(sd * 7919 + 144), spots = [], outl = [];
    let reach = 10;
    while (spots.length < 144) {
      let best = null;
      for (let t = 0; t < 250; t++) {
        const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * (reach + 14), deg = rand() * 180 - 90;
        if (best && d >= best.d) continue;
        const x = C + Math.cos(a) * d, y = C + Math.sin(a) * d, fp = footprint(x, y, deg);
        if (spots.every(([sx, sy], i) => Math.abs(sx - x) > 24 || Math.abs(sy - y) > 26 || apart(outl[i], fp))) best = { x, y, deg, d, fp };
      }
      if (!best) { reach += 2; continue; }
      spots.push([best.x, best.y, best.deg]); outl.push(best.fp); reach = Math.max(reach, best.d);
    }
    // outermost half for the first rows, the middle for the second layer; each split by side of the table, then
    // ordered along that player's wall, so tiles go to the nearest places
    const dist = q => Math.hypot(q[0] - C, q[1] - C), byDist = spots.slice().sort((a, b) => dist(b) - dist(a));
    const share = group => {
      const out = new Array(72), ang = q => (Math.atan2(q[1] - C, q[0] - C) * 180 / Math.PI + 135 + 360) % 360;
      const sorted = group.slice().sort((a, b) => ang(a) - ang(b));
      // angles from the top-left corner, going clockwise on the page: West's side, South's, East's (the dealer), North's
      [2, 1, 0, 3].forEach((seat, n) => {
        const mine = sorted.slice(n * 18, n * 18 + 18);
        const along = [q => q[0], q => -q[1], q => -q[0], q => q[1]][seat];   // order of the stacks along that wall
        mine.sort((a, b) => along(a) - along(b)).forEach((q, i) => out[seat * 18 + i] = q);
      });
      return out;
    };
    const res = { bottom: share(byDist.slice(0, 72)), top: share(byDist.slice(72)) };
    piles.set(sd, res);
    return res;
  }
  // where each stack sits before the walls exist: g is 0–71 (seat * 18 + index)
  function loose(step, sub, o, s, i) {
    const g = s * 18 + i, turn = s % 2 ? 90 : 0;               // side walls' stacks turn to match the others
    if (step === 0 || (step === 1 && sub === 0)) {             // a neat block in the middle
      const col = g % 9, row = Math.floor(g / 9);
      return [C + (col - 4) * 13, C + (row - 3.5) * 19, turn];
    }
    if (step === 1) {                                           // mixed up: the bottom layer's spots in the whole pile
      const [x, y, r] = pile(o.seed || 0).bottom[g], k = o.spread || 1;   // spread: the starting screen's looser heap
      return [C + (x - C) * k, C + (y - C) * k, r + turn];
    }
    // each player's 36 tiles (18 stacks), gathered in front of them in two rows of nine
    const u = (i % 9 - 4) * 12, v = (Math.floor(i / 9) - .5) * 19;
    return [[C + u, 232 + v], [232 + v, C - u], [C - u, 108 - v], [108 - v, C + u]][s].concat(0);
  }

  // a tile lying face down, drawn around (0, 0): green top with a light rim, its sides below like any block
  const lying = (w, h) => body(-w / 2, -h / 2, w, h, RR, down1(thick(w, h))) + jadeTop(-w / 2, -h / 2, w, h);
  // a face-up tile: its sides (ivory body, green back underneath), then its ivory top with the real art. turn: which
  // way the art faces (0 toward the dealer; 90 / -90 / 180 for tiles in front of the other players)
  // (small tiles: no corner number, which wouldn't read at this size; the starting screen's big tiles keep it: upTop)
  const face = (x, y, w, h, k, turn = 0) => {
    const sideways = Math.abs(turn) === 90, aw = sideways ? h : w, ah = sideways ? w : h;   // the art's own width and height
    return `<g data-art="${k}" data-turn="${turn}" data-w="${w}" data-h="${h}">${body(x, y, w, h, RR, up1(thick(w, h)))}` +
      `${ivoryTop(x, y, w, h)}` +
      `<g transform="translate(${x + w / 2} ${y + h / 2}) rotate(${turn})"><svg x="${-aw * .44}" y="${-ah * .42}" width="${aw * .88}" height="${ah * .84}" viewBox="0 0 60 80">${faceBody(k, true)}</svg></g></g>`;
  };
  // Hong Kong dice: ivory cubes, with the 1 and 4 in red. Drawn around (0, 0), the same way as everything else.
  const PIPS = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.25, .25], [.5, .5], [.75, .75]],
    4: [[.28, .28], [.72, .28], [.28, .72], [.72, .72]], 5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]],
    6: [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]] };
  /* A die: an ivory cube with rounded edges, drawn like every other block. Its top shows the number rolled; its two
     visible sides show their own numbers (opposite faces add up to 7), squashed onto the sides. The sides are shaded
     (the right-hand one darker), the top has a soft sheen and a light rim, and the pips are cut in: dark in the middle,
     lighter at the edge. */
  const PIP = (n, cls) => `url(#${n === 1 || n === 4 ? 'pipRed' : 'pipDark'})`;
  function pipsAt(n, size, r) {                                 // pips for face n on a size × size square at 0, 0
    return PIPS[n].map(([px, py]) => `<circle cx="${(px * size).toFixed(2)}" cy="${(py * size).toFixed(2)}" r="${(size * (n === 1 ? .15 : .085) * r).toFixed(2)}" fill="${PIP(n)}"/>`).join('');
  }
  function die(n, s = 18) {
    const x = -s / 2, y = -s / 2, H = s * .5, rr = s * .2, ex = E[0] * H, ey = E[1] * H;
    if (n === '?') n = 1;
    const near = [2, 3, 1, 5, 4, 6].find(v => v !== n && v !== 7 - n), right = [3, 1, 2, 6, 4, 5].find(v => v !== n && v !== 7 - n && v !== near && v !== 7 - near);
    // the body, then each visible side face (a sheared square, inset to sit inside the rounded edges) with its pips
    // (a material: the die follows the tiles' rules: no outlines, a soft shadow at its base down and to the right,
    // darker than its darkest face, faces shaded by the light (tint: dieNear, dieRight) and a sheen on top)
    const cs = z => [[x + rr, y + rr], [x + s - rr, y + rr], [x + s - rr, y + s - rr], [x + rr, y + s - rr]].map(([a, b]) => [a + E[0] * z, b + E[1] * z]);
    let o = MAT ? softShadow(cs, H - 1, H + .4, rr, '', '') + body(x, y, s, s, rr, [[0, H, [MAT.die.body], '']], 0)
      : body(x, y, s, s, rr, [[0, H, [CL.die.body], '']], 0, CL.die.outline);
    const face = (ox, oy, ux, uy, k, fill) => `<g transform="matrix(${ux[0]} ${ux[1]} ${uy[0] / s} ${uy[1] / s} ${ox} ${oy})">` +
      `<rect x="${rr * .6}" y="0" width="${s - rr * 1.2}" height="${s}" fill="${fill}"/>${pipsAt(k, s, .8)}</g>`;
    // near face: across the bottom edge, down along E · right face: down the right edge, along E
    o += face(x, y + s, [1, 0], [ex, ey], near, 'url(#dieNear)');
    o += `<g transform="matrix(0 1 ${ex / s} ${ey / s} ${x + s} ${y})"><rect x="${rr * .6}" y="0" width="${s - rr * 1.2}" height="${s}" fill="url(#dieRight)"/>${pipsAt(right, s, .8)}</g>`;
    o += MAT ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${rr}" fill="url(#dieTop)"/>` +
         `<g transform="translate(${x} ${y})">${pipsAt(n, s, 1)}</g><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${rr}" fill="url(#gloss)"/>`
      : `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${rr}" fill="url(#dieTop)" stroke="${CL.die.topLine}" stroke-width=".4"/>` +
         `<rect x="${x + .8}" y="${y + .6}" width="${s - 1.6}" height="${s - 1.6}" rx="${rr - .6}" fill="none" stroke="${CL.die.innerRing}" stroke-width=".7"/>` +
         `<g transform="translate(${x} ${y})">${pipsAt(n, s, 1)}</g>`;
    return o;
  }
  /* Natural motion (a trial, switched on from the layout lab: view.natural). Pieces still move to the same places, but
     not as one machine: a short move is quick and a long one takes longer, each piece sets off a moment apart (the same
     moment every time: from its key), a tile lifts a touch as it travels and settles as it lands. Off, the CSS
     transitions move everything at once, as before. */
  const TF = /translate\(([-\d.]+)px, ([-\d.]+)px\)(?: rotate\(([-\d.]+)deg\))?(?: scale\(([-\d.]+)\))?/;
  const parseTf = t => { const m = TF.exec(t || ''); return m && { x: +m[1], y: +m[2], r: +(m[3] || 0), s: +(m[4] || 1) }; };
  const tfOf = ({ x, y, r, s }) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`;
  const seedOf = key => { let h = 2166136261; for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
  // a player label moving to another seat (the deal passing on: Next hand) goes round the table, not across it: along
  // the oval through the four seats, the short way round (so a name passing to the dealer's right goes counter-clockwise)
  const ORBIT = { x: C, y: 160, rx: 192.2, ry: 184.6 };
  function orbit(el, to) {
    const a = parseTf(el.style.transform), b = parseTf(to);
    if (!a || !b) { el.style.transform = to; return; }
    const ang = p => Math.atan2((p.y - ORBIT.y) / ORBIT.ry, (p.x - ORBIT.x) / ORBIT.rx);
    const on = t => ({ x: ORBIT.x + ORBIT.rx * Math.cos(t), y: ORBIT.y + ORBIT.ry * Math.sin(t) });
    const t0 = ang(a); let d = ang(b) - t0;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    // (the seats aren't exactly on the oval: the gap at each end is shared out along the way)
    const ea = { x: a.x - on(t0).x, y: a.y - on(t0).y }, p1 = on(t0 + d), eb = { x: b.x - p1.x, y: b.y - p1.y };
    const N = 12, frames = [];
    for (let j = 0; j <= N; j++) {
      const f = j / N, p = on(t0 + d * f);
      frames.push({ transform: tfOf({ x: p.x + ea.x * (1 - f) + eb.x * f, y: p.y + ea.y * (1 - f) + eb.y * f, r: b.r, s: a.s + (b.s - a.s) * f }) });
    }
    if (el._nat) { el._nat.cancel(); el._nat = null; }
    el.style.transition = 'none'; el.style.transform = to;
    const run = el.animate(frames, { duration: 1500, easing: 'cubic-bezier(.45, 0, .25, 1)' });
    run.finished.then(() => { el.style.transition = ''; }, () => { el.style.transition = ''; });
  }
  // hint (optional): { delay, dur, lift } in place of the ones worked out from the move (see wallHint)
  function glide(view, el, to, key, hint = null) {
    const quiet = view.svg.classList.contains('snap') || view.svg.classList.contains('pushing');
    if (!view.natural || quiet) { if (el._nat) { el._nat.cancel(); el._nat = null; } el.style.transform = to; return; }
    const from = el.style.transform;
    el.style.transform = to;
    if (!from || from === to) return;
    const a = parseTf(from), b = parseTf(to);
    if (!a || !b) return;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < .5 && Math.abs(b.r - a.r) < .5 && Math.abs(b.s - a.s) < .01) return;
    if (el._nat) el._nat.cancel();
    const dur = hint?.dur ?? Math.min(820, 300 + d * 1.7), delay = hint?.delay ?? seedOf(key) * Math.min(110, 30 + d * .6);
    const lift = hint?.lift ?? (d > 14 ? 1.035 : 1), over = Math.min(1.6, d * .025), ux = d ? dx / d : 0, uy = d ? dy / d : 0;
    // A tile that's picked up and put down somewhere (dealt, drawn, discarded: a move with no hint) goes in a gentle arc,
    // as a hand carries it, bowing toward the middle of the table by about a seventh of the way. Straight: short moves,
    // anything that slides along the table (the walls laid and pushed in: wallHint; the gather into a heap: view.straight,
    // so nothing passes over anything), and the players' names.
    const nx = -uy, ny = ux, side = Math.sign((C - (a.x + b.x) / 2) * nx + (C - (a.y + b.y) / 2) * ny) || 1;
    const bow = !hint && !view.straight && d > 24 && !/^seat/.test(key) ? Math.min(40, d * .14) * side : 0;
    // points along the curve (a quadratic through its apex: the control point twice as far out), lifting to the middle
    const at = t => { const q = 2 * t * (1 - t) * 2 * bow; return { x: a.x + dx * t + nx * q, y: a.y + dy * t + ny * q, r: a.r + (b.r - a.r) * Math.min(1, t * 1.2), s: a.s + (b.s - a.s) * t + (lift - 1) * 4 * t * (1 - t) * (a.s + b.s) / 2 }; };
    el._nat = el.animate([
      ...(bow ? [0, .25, .5, .75].map(t => ({ transform: tfOf(at(t)), offset: t * .86 }))
        : [{ transform: tfOf(a), offset: 0 }, { transform: tfOf(at(.5)), offset: .45, easing: 'cubic-bezier(.2, .5, .35, 1)' }]),
      { transform: tfOf({ ...b, x: b.x + ux * over, y: b.y + uy * over }), offset: bow ? .9 : .82, easing: 'cubic-bezier(.3, 0, .4, 1)' },
      { transform: tfOf(b), offset: 1 },
    ], { duration: dur, delay, easing: 'cubic-bezier(.45, 0, .25, 1)', fill: 'backwards' });
    el._nat.onfinish = () => { el._nat = null; };
  }
  /* Natural + walls (view.natural === 'walls', on in the app; still to be tuned): building the wall the way people do. Each player lays their
     row one stack after another along it (and the top layer after, the same way), all four at once give or take a
     moment; pushing the walls in, each wall slides as one piece, a moment apart from the others, with no lift. */
  function wallHint(view, step, s, i) {
    if (view.natural !== 'walls') return null;
    const seat = seedOf('seat' + s) * 90;
    if (step === 2) return { delay: seat + i * 32 + seedOf(`w${s}-${i}`) * 14, dur: 520, lift: 1.03 };
    if (step === 3) return { delay: seat, dur: 640, lift: 1 };
    return null;
  }
  // one keyed piece at (x, y), optionally turned (r, degrees) and scaled (sc); from: [x, y] it flies in from
  const tf = (x, y, r = 0, sc = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${sc})`;
  // path: a list of [x, y, r, sc] it travels through on arrival (a one-off motion, like a dice throw)
  // fade: also fade in while flying in · exit: [x, y] it drifts to as it fades out · lift: floating over the table (style.css: .float)
  // Before the deal the tiles are drawn bigger (TableView.render: the table zoomed in, ZOOM); the numbers and captions
  // on it are scaled back by TXT so the words stay the same size, and the players' names sit outside the zoom
  let TXT = 1;
  const TXT_KEY = /^(sum|pl\d|cap:|c\d:|lit:)/;
  const K = (key, x, y, inner, { r = 0, sc = TXT_KEY.test(key) ? TXT : 1, cls = '', from = null, path = null, fade = false, exit = null, lift = false } = {}) =>
    `<g data-k="${key}"${lift ? ' class="float"' : ''} style="transform: ${tf(x, y, r, sc)}"${from ? ` data-from="${tf(from[0], from[1], from[2] || 0, from[3] || sc)}"` : ''}` +
    `${fade ? ' data-fade="1"' : ''}${exit ? ` data-exit="${tf(exit[0], exit[1], 0, sc)}"` : ''}` +
    `${path ? ` data-path="${path.map(p => tf(...p)).join('|')}"` : ''}><g class="${cls}">${inner}</g></g>`;
  /* Player labels, as in Figma (step 2): a small circle with the seat's wind, and the name under it in small grey
     words (a 32px circle, 8px over the name). The dealer (or whoever's lit up: the wall being broken, whose turn it is) has a red circle with the wind in
     white. Sizes are Figma's pixels in the picture's units (the 368-unit table is 315px wide on a phone: ×1.17). At
     the sides, East · Dealer goes on two lines to fit. SEAT_AT: the middle of each circle. */
  // (out at the edges of the picture, as in Figma: past the table's own margin, so the svg lets them show)
  // (East · Dealer 7 lower than Figma's frame 2, and your hand row 7 higher, for room between them)
  const SEAT_AT = [[C, 344.6], [362.2, C - 13.4], [C, -24.5], [-22.2, C - 13.4]], SEAT_ROT = [0, 0, 0, 0];
  // (the same place whether or not hands are on the table: at the edges they're clear of them)
  const seatAt = (s, hands) => SEAT_AT[s];
  // count: during the deal, how many tiles the player ends up with, in red in their label (as in Figma's step 5): after
  // the name at the top and bottom, on a line of its own under it at the sides
  // The labels grow with the picture (on a phone their names are 12px), but never past 18px: on a big screen they're
  // scaled back by --ls, which app.js sets from the picture's size (style.css: .lbl)
  // busy: it's this player's turn in play: a red ring pulses out from their circle, round and round (style.css)
  // the winds in the labels: the iPhone's own Chinese font, as they've always looked, named outright so it's never left
  // to chance, and the bundled tile font after it, so they show even where that's missing (it has 東南西北)
  const CJK = `'PingFang TC','PingFang SC','Hiragino Sans','Microsoft JhengHei','Noto Sans CJK TC','LXGW WenKai TC',sans-serif`;
  const seatLabel = (s, wind, dealer, hot, [x, y] = SEAT_AT[s], count = 0, busy = false) => {
    const words = dealer ? 'East · Dealer' : SEATS[wind];
    const lines = s % 2 && dealer ? ['East ·', 'Dealer'] : [words];   // at the sides, on two lines, the interpunct after the wind
    const name = `font-size="14" font-weight="500" letter-spacing="-.002em" fill="#222"`;   // 12px, as in Figma's Setup / Player label
    const tiles = count ? `${count} tiles` : '';
    const red = `${NUM} fill="var(--red)"`;   // the tile counts, like the other counts on the table (Setup / Number)
    // (window.STEADY_RING, the preview's for now: every name has room for the pulse's widest ring, unseen, so the names' layer
    // is the same size whether or not someone's ring is pulsing. In Safari it was nudged a pixel or two as a ring came and went)
    const inner = (window.STEADY_RING ? `<circle r="33" fill="rgba(0,0,0,.002)" style="stroke:none;pointer-events:none"/>` : '') + (busy ? `<circle class="pulse" r="18.7" fill="var(--red)"/>` : '') + `<circle r="18.7" fill="${hot ? 'var(--red)' : 'rgba(223, 220, 214, .4)'}"/>` +
      text(0, 4.1, WINDS[wind], `font-family="${CJK}" font-size="11.7" font-weight="500" fill="${hot ? '#fff' : '#222'}"`) +
      lines.map((l, j) => `<text x="0" y="${39.2 + j * 14}" text-anchor="middle" ${name}>${l}${tiles && !(s % 2) && j === lines.length - 1 ? ` <tspan ${red}>${tiles}</tspan>` : ''}</text>`).join('') +
      (tiles && s % 2 ? `<text x="0" y="${39.2 + lines.length * 14 + 3.5}" text-anchor="middle" ${red}>${tiles}</text>` : '');
    // (keyed by seat and name only, so lighting up is redrawn in place: one red label at a time, no crossfade)
    // (keyed by the wind's name, not the seat: when the deal passes on (Next hand), each name travels round the table,
    // counter-clockwise, to the player it now belongs to: orbit)
    return K(`seat:${words}`, x, y, inner, { r: SEAT_ROT[s], cls: 'lbl' });
  };
  // Figma's Setup / Flower marker (24 × 24): five red petals round a white middle
  const FLOWER = [[12, 7.37], [16.4, 10.58], [14.73, 15.74], [9.27, 15.74], [7.59, 10.58]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.94" fill="#c8302c"/>`).join('') +
    '<circle cx="12" cy="12" r="2.74" fill="#fff"/>';
  const midLabel = (words, y = C + 4, size = 14) => words ? K(`mid:${words}`, C, y, text(0, 0, words, `font-size="${size}" font-weight="600" fill="var(--text)"`)) : '';

  /* The lab's hands (cards.html, view.reach): a drawing of a player's hand and wrist, reaching in from their side of
     the table for the tiles they take, carrying them where they go and drawing back: dealing (each take of 4 from the
     wall), and in play drawing from the wall and discarding. One even line all the way round, like a drawn symbol:
     up the outside of the wrist, over each finger and down into the gap after it, round the thumb and back down the
     other side of the wrist. Pointing up, palm down (fingers at the top, the thumb at the left); the point it holds by
     is the origin. The line is a ribbon: a centreline, smoothed, drawn as a thin filled shape. */
  function smooth(pts) {   // (Catmull-Rom through the points)
    const P = [pts[0], ...pts, pts[pts.length - 1]], c = [];
    for (let k = 1; k < P.length - 2; k++) for (let t = 0; t < 1; t += 1 / 6) {   // (Catmull-Rom through the points)
      const [p0, p1, p2, p3] = [P[k - 1], P[k], P[k + 1], P[k + 2]], t2 = t * t, t3 = t2 * t;
      c.push([0, 1].map(d => .5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
    c.push(pts[pts.length - 1]);
    return c;
  }
  function ribbon(pts, w, a = .18, b = .3) {
    const c = smooth(pts);
    const L = [], R = [], n = c.length - 1;
    c.forEach((q, k) => {
      const u = k / n, e = Math.min(1, u / a, (1 - u) / b), half = w / 2 * Math.sin(Math.PI / 2 * e) + .04;   // (it swells in and tapers off)
      const [px, py] = c[Math.max(0, k - 1)], [nx, ny] = c[Math.min(n, k + 1)], dx = nx - px, dy = ny - py, l = Math.hypot(dx, dy) || 1;
      L.push([q[0] - dy / l * half, q[1] + dx / l * half]); R.push([q[0] + dy / l * half, q[1] - dx / l * half]);
    });
    return 'M' + [...L, ...R.reverse()].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';
  }
  // A finger from its axis (knuckle to tip, through its joints): its two sides, slimming toward the tip, a little
  // fuller at each joint, rounding off to an oval tip. side(u0, u1, ±1) is one side's points; tip(u0) runs up one side,
  // round the tip and back down the other to u1 (contours left open at the bottom, as drawn).
  function finger(axis, w0) {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const u = k / 40, f = u * (axis.length - 1), i = Math.min(axis.length - 2, Math.floor(f)), t = f - i;
      const [a, b] = [axis[i], axis[i + 1]], q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [-d[1] / l, d[0] / l];
      const joint = .07 * (Math.exp(-(((u - .42) / .06) ** 2)) + Math.exp(-(((u - .7) / .05) ** 2)));
      const tipU = .86, hw = (w0 * (1 - .28 * u) + joint) * (u > tipU ? Math.sqrt(Math.max(0, 1 - ((u - tipU) / (1 - tipU)) ** 2)) : 1);
      pts.push({ q, n, hw, d: [d[0] / l, d[1] / l] });
    }
    const at = (u, s) => { const p = pts[Math.round(u * 40)]; return [p.q[0] + p.n[0] * p.hw * s, p.q[1] + p.n[1] * p.hw * s]; };
    const side = (u0, u1, s) => { const o = []; for (let k = Math.round(u0 * 40); k <= Math.round(u1 * 40); k += 2) o.push(at(k / 40, s)); return o; };
    const end = pts[40], tipPt = [end.q[0] + end.d[0] * .3, end.q[1] + end.d[1] * .3];
    return { at, outline: (uL, uR) => [...side(uL, .96, 1), tipPt, ...side(uR, .96, -1).reverse()], pts };
  }
  const FINGERS = [   // index, middle, ring, little: knuckle to tip, relaxed and close together, the middle longest
    finger([[-6.6, 1.5], [-7.6, -7.5], [-8.6, -14], [-9.6, -20.5]], 2.05),
    finger([[-1.6, -.5], [-1.9, -10.5], [-2.3, -18], [-2.8, -26]], 2.15),
    finger([[3.6, .5], [4, -8.8], [4.4, -15.6], [4.6, -22.6]], 2.05),
    finger([[8.6, 3], [9.4, -3.8], [10, -9], [10.5, -14.6]], 1.75),
  ];
  const THUMB = finger([[-9.6, 22], [-12.6, 14.4], [-15.2, 8.2], [-16.8, 2.6]], 2.45);
  // the whole outline, from the bottom of the wrist on the little finger's side round to the other
  const gap = (p, q) => [(p[0] + q[0]) / 2, Math.max(p[1], q[1]) + 1.3];   // down into the gap between two fingers
  const HAND_OUTLINE = (() => {
    const F = [...FINGERS].reverse().map(f => f.outline(0, 0)), o = [[10.2, 46], [10.5, 38], [11.3, 29], [12.1, 20], [12, 12], [11.1, 6.2]];
    F.forEach((f, k) => { if (k) o.push(gap(o[o.length - 1], f[0])); o.push(...f); });
    return [...o, [-9.1, 6], [-10.4, 9.4], ...THUMB.outline(.42, 0), [-11.2, 28], [-10.6, 37], [-10.4, 46]];
  })();
  const HAND_D = ribbon(HAND_OUTLINE, .8, .006, .006);
  // inside the line, a see-through fill (closed straight across the wrist), so the hand reads as one shape over the tiles
  const HAND_IN = 'M' + smooth(HAND_OUTLINE).map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';
  const HAND_SVG = `<g transform="scale(1.6) translate(0 13)"><path class="in" d="${HAND_IN}"/><path class="halo" d="${HAND_D}"/><path d="${HAND_D}"/></g>`;
  const SHOULDER = [[C, 600], [600, C], [C, -260], [-260, C]];   // where each player's arm comes from, well off the table
  const REACH = 480, CARRY = 650, BACK = 420;                    // ms: in to the tiles, carrying them, drawing back
  function reachFor(view, added) {
    const bySeat = new Map();
    for (const [n, to] of added) {
      const k = n.dataset.k, m = /^(?:h(\d)-\d+|d[rcd](\d)|(rep)\d+)$/.exec(k);
      if (!m || !n.dataset.from) continue;
      const seat = +(m[1] ?? m[2] ?? 0), a = parseTf(n.dataset.from), b = parseTf(to);
      if (!a || !b) continue;
      if (!bySeat.has(seat)) bySeat.set(seat, []);
      bySeat.get(seat).push({ k, a, b });
    }
    const hints = new Map();
    bySeat.forEach((moves, seat) => {
      if (moves.length > 4) return;   // (a whole hand at once, when a step is opened out of order: no hand for that)
      const avg = (f) => moves.reduce((t, m) => [t[0] + m[f].x / moves.length, t[1] + m[f].y / moves.length], [0, 0]);
      const A = avg('a'), B = avg('b'), S = SHOULDER[seat];
      const away = (P, d) => { const v = [S[0] - P[0], S[1] - P[1]], l = Math.hypot(...v); return [P[0] + v[0] / l * d, P[1] + v[1] / l * d]; };
      const at = (P, extra = '') => `translate(${P[0].toFixed(1)}px, ${P[1].toFixed(1)}px) rotate(${(Math.atan2(S[1] - P[1], S[0] - P[0]) * 180 / Math.PI - 90).toFixed(1)}deg)${extra}`;
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'hand'); g.innerHTML = HAND_SVG;
      view.reachG.appendChild(g);
      const total = REACH + CARRY + BACK, P0 = away(A, 90), P3 = away(B, 90);
      g.animate([
        { transform: at(P0), opacity: 0, offset: 0, easing: 'cubic-bezier(.25, .6, .35, 1)' },
        { transform: at(A), opacity: 1, offset: REACH / total * .85, easing: 'ease-out' },
        { transform: at(A, ' scale(.97)'), opacity: 1, offset: REACH / total, easing: 'cubic-bezier(.45, 0, .25, 1)' },   // (it closes on them)
        { transform: at(B, ' scale(.97)'), opacity: 1, offset: (REACH + CARRY) / total, easing: 'cubic-bezier(.4, 0, .7, .4)' },
        { transform: at(P3), opacity: 0, offset: 1 },
      ], { duration: total, fill: 'both' }).onfinish = () => g.remove();
      moves.forEach((m, i) => {
        hints.set(m.k, { delay: REACH + i * 18, dur: CARRY - i * 18, lift: 1.02 });
        if (!view.natural) { const n = added.find(([e]) => e.dataset.k === m.k)[0]; n.style.transitionDelay = `${REACH}ms`; setTimeout(() => n.style.transitionDelay = '', REACH + 50); }
      });
    });
    return hints;
  }

  class TableView {
    constructor(svg) {
      svg.setAttribute('viewBox', '-14 -14 368 368');   // a margin round the table for each player's total under their name
      svg.innerHTML = `<defs>
          <linearGradient id="jade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.back.jade[0]}"/><stop offset="1" stop-color="${CL.back.jade[1]}"/></linearGradient>
          <radialGradient id="dieTop" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${CL.die.top[0]}"/><stop offset=".7" stop-color="${CL.die.top[1]}"/><stop offset="1" stop-color="${CL.die.top[2]}"/></radialGradient>
          <linearGradient id="dieNear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.die.near[0]}"/><stop offset="1" stop-color="${CL.die.near[1]}"/></linearGradient>
          <linearGradient id="dieRight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.die.right[0]}"/><stop offset="1" stop-color="${CL.die.right[1]}"/></linearGradient>
          <radialGradient id="pipDark" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${CL.pips.dark[0]}"/><stop offset=".75" stop-color="${CL.pips.dark[1]}"/><stop offset="1" stop-color="${CL.pips.dark[2]}"/></radialGradient>
          <radialGradient id="pipRed" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="${CL.pips.red[0]}"/><stop offset=".75" stop-color="${CL.pips.red[1]}"/><stop offset="1" stop-color="${CL.pips.red[2]}"/></radialGradient>
          <linearGradient id="jadePale" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.faded.top[0]}"/><stop offset="1" stop-color="${CL.faded.top[1]}"/></linearGradient>
          <linearGradient id="jadeLite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.lit.top[0]}"/><stop offset="1" stop-color="${CL.lit.top[1]}"/></linearGradient>
          <!-- the deal arrow's line, dark grey (--muted): its tail fades out, the head end solid (in the arrow's own units, so it turns with it) -->
          <linearGradient id="dealTail" gradientUnits="userSpaceOnUse" x1="-16" y1="0" x2="4" y2="0"><stop offset="0" stop-color="#6a6a6a" stop-opacity="0"/><stop offset="1" stop-color="#6a6a6a"/></linearGradient>
          <linearGradient id="gleam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.back.gleam.color}" stop-opacity="${CL.back.gleam.opacity[0]}"/><stop offset=".35" stop-color="${CL.back.gleam.color}" stop-opacity="${CL.back.gleam.opacity[1]}"/><stop offset="1" stop-color="${CL.back.gleam.color}" stop-opacity="0"/></linearGradient>
          <linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CL.face.ivory[0]}"/><stop offset="1" stop-color="${CL.face.ivory[1]}"/></linearGradient>
          <!-- a material's sheen across a face-up top (setMaterial) -->
          <linearGradient id="gloss" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".001" stop-color="#fff" stop-opacity=".5"/><stop offset=".34" stop-color="#fff" stop-opacity=".12"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
        </defs><g class="zoom"><g class="walls"></g><g class="over"></g><g class="reach"></g></g><g class="over fixed"></g>`;
      this.svg = svg;
      // .zoom: the table, zoomed in before the deal (render) · .fixed: the players' names, which stay put at the edges
      this.zoomG = svg.querySelector('.zoom');
      this.over = svg.querySelector('.zoom > .over');
      this.fixed = svg.querySelector('.fixed');
      this.reachG = svg.querySelector('.reach');
      this.stacks = [[], [], [], []];
      const walls = svg.querySelector('.walls');
      // All 72 stacks, drawn from the back of the table forward so a nearer block always covers the sides of one
      // behind it: by how far down the page each sits, and side by side (overlapping rows), left to right.
      WALL_ORDER.forEach(([s, i]) => {
        const [x, y, w, h] = stackRect(s, i);
        walls.insertAdjacentHTML('beforeend', stack(x, y, w, h, 'class="stk"'));
        const g = walls.lastElementChild;
        // it turns about the middle of its top (not of its whole outline, which takes in its sides)
        g.style.transformBox = 'view-box'; g.style.transformOrigin = `${x + w / 2}px ${y + h / 2}px`;
        this.stacks[s][i] = g;
      });
    }

    /* Swap in the new pieces: keep and move the ones whose key is still there; new ones fly in from where they
       came from (data-from) or fade in; old ones fade out. */
    /* gather (a new hand): the tiles in the hands, the discards and the tiles drawn don't fade out; each loose tile of
       the new heap starts where one of them was, so they slide into the heap (the stacks slide there from the walls) */
    place(markup, gather = false) {
      const tmp = document.createElementNS(NS, 'g');
      tmp.innerHTML = markup;
      const old = new Map(), added = [];
      [...this.over.children, ...this.fixed.children].forEach(e => old.set(e.dataset.k, e));
      const home = k => /^seat/.test(k) ? this.fixed : this.over;
      const was = gather ? [...old.values()].filter(e => !e.dataset.leaving && /^(h\d|dc|dr)/.test(e.dataset.k) && getComputedStyle(e).opacity !== '0') : [];
      [...tmp.children].forEach(n => {
        const k = n.dataset.k, e = old.get(k);
        if (e) {
          old.delete(k);
          delete e.dataset.leaving; e.style.opacity = '';
          const moved = e.style.transform !== n.style.transform;
          const orbiting = moved && /^seat:/.test(k) && !this.svg.classList.contains('snap');
          if (orbiting) orbit(e, n.style.transform);
          else glide(this, e, n.style.transform, k, this.hint?.(k));
          e.classList.toggle('float', n.classList.contains('float'));   // (its shadow eases out and back with it)
          // a top-layer tile going onto its row is drawn as its top alone once there (the stack under it draws the sides),
          // but keeps its own sides while it travels, so it doesn't fly as a flat shape: the new drawing waits until it lands
          // (and as it turns on the way, its sides are drawn again to follow, so they always run down the page, as with
          // every other block: drawn once, they'd turn with it and stick out the wrong way)
          clearTimeout(e._swap); cancelAnimationFrame(e._turning);
          if (e.innerHTML !== n.innerHTML) {
            const html = n.innerHTML, swap = () => { cancelAnimationFrame(e._turning); e.innerHTML = html; };
            const m = /^top(\d)-(\d+)$/.exec(k);
            if (moved && m && !/<path/.test(html.split('class="fc"')[0])) {
              e._nextHtml = html;
              const [, , w, h] = stackRect(+m[1], +m[2]);
              let drawn = null;
              const follow = () => {
                if (e._nextHtml !== html) return;
                const M = new DOMMatrix(getComputedStyle(e).transform), ang = Math.atan2(M.b, M.a) * 180 / Math.PI;
                if (drawn === null || Math.abs(ang - drawn) > 1.5) { e.firstElementChild.innerHTML = tile(w, h, ang); drawn = ang; }
                e._turning = requestAnimationFrame(follow);
              };
              follow();
              if (e._nat) e._nat.finished.then(() => { if (e._nextHtml === html) swap(); }, () => {});
              else e._swap = setTimeout(swap, 650);
            } else if (orbiting) { e._nextHtml = null; e._swap = setTimeout(swap, 700); }   // (a name going round changes its look halfway: one line at the top and bottom, two at the sides)
            else { e._nextHtml = null; swap(); }
          }
        } else {
          const to = n.style.transform;
          if (n.dataset.path) {           // travels its path once, ending where it rests
            home(k).appendChild(n);
            const steps = n.dataset.path.split('|'), offs = [0, .38, .55, .72, .86];
            n.animate([...steps.map((t, j) => ({ transform: t, offset: offs[j] })), { transform: to, offset: 1 }],
              { duration: 1150, easing: 'cubic-bezier(.3, .7, .4, 1)' });
            return;
          }
          const from = /^top/.test(k) && was.length ? was.shift() : null;
          if (from) { n.style.transform = from.style.transform; old.delete(from.dataset.k); from.remove(); }
          else if (n.dataset.from) { n.style.transform = n.dataset.from; if (n.dataset.fade) n.style.opacity = '0'; } else n.style.opacity = '0';
          home(k).appendChild(n);
          added.push([n, to]);
        }
      });
      // let the browser see the new pieces where they start before sending them on (a layout read does it)
      // (the lab's hands: a hand reaches in for the tiles first, so they wait for it, then move with it)
      const carry = this.reach && added.length ? reachFor(this, added) : null;
      if (added.length) { this.over.getBoundingClientRect(); added.forEach(([n, to]) => { n.style.opacity = ''; glide(this, n, to, n.dataset.k, carry?.get(n.dataset.k) ?? this.hint?.(n.dataset.k)); }); }
      old.forEach(e => {
        if (e.dataset.leaving) return;
        e.dataset.leaving = '1'; e.style.opacity = '0';
        if (e.dataset.exit) glide(this, e, e.dataset.exit, e.dataset.k);
        setTimeout(() => { if (e.dataset.leaving) e.remove(); }, 450);
      });
    }

    // step, sub: where you are. dice: the three dice.
    // o (optional) draws the moments in between, for animations:
    //   seed: another shuffle layout · tumble, t: dice mid-roll, frame t · land: dice just landed
    //   spread: the mixed-up heap that much looser (the starting screen: room for the hands to push tiles about)
    //   layers: show the two layers of each wall separately (the bottom row, then the top layer placed on it)
    //   gather: a new hand: the hands' and discards' tiles slide into the heap (see place)
    //   up: the loose tiles face up (the starting screen; the svg's faceup class shows them, and taking it off flips them)
    //   count: how far the count round the table has got · lit: how many stacks counted from the right
    //   stacks, hands, label: how many stacks have been dealt, each hand's size, and the words in the middle
    /* The start screen's push-shuffle (js/shuffle.js) moves the loose tiles itself, frame by frame. pieces(seed): every
       loose tile of that heap (as render drew it: step 1, layers) as { x, y, rot, hw, hh }, x, y the middle of its
       face, hw × hh its half size before turning. movePiece(p): draws a piece where it now is. A tile's sides follow
       how it's turned, so they're redrawn once it has turned a couple of degrees. */
    pieces(seed, spread = 1) {
      const out = [], o = { seed, spread };
      for (const [s, i] of WALL_ORDER) {
        const [x, y, w, h] = stackRect(s, i), [lx, ly, r] = loose(1, 1, o, s, i);
        out.push({ kind: 'stack', n: s * 18 + i, el: this.stacks[s][i], x: lx, y: ly, rot: r, hw: w / 2, hh: h / 2, rect: [x, y, w, h], drawn: r });
      }
      for (const [s, i] of WALL_ORDER) {
        const [, , w, h] = stackRect(s, i);
        let [x, y, r] = pile(seed).top[s * 18 + i]; if (s % 2) r += 90;
        x = C + (x - C) * spread; y = C + (y - C) * spread;
        out.push({ kind: 'top', n: 72 + s * 18 + i, el: this.over.querySelector(`[data-k="top${s}-${i}"]`), x, y, rot: r, hw: w / 2, hh: h / 2, rect: [0, 0, w, h], drawn: r });
      }
      return out.filter(p => p.el && !(this.noFlowers && p.n % 18 === 0));   // (without flowers, the first stack of each wall isn't there)
    }
    /* The starting screen's spill (app.js): each tile slides the same distance (D) the same way (dir) over the same time,
       each setting off at its own moment, and no two ever overlap on the way. Two tiles can only meet if one is behind
       the other along the way they slide; for each such pair this works out which may not lag the other (or, if
       either lagging would meet, that they go together), then starts each tile at a moment of its own (further down
       the screen first, give or take a random bit), held back only as far as those pairs need.
       Gives each piece's delay in ms (pieces as from pieces()). */
    // gap: a tile held back for another sets off a little after it (gap ms, give or take), not at the same moment, so
    // the hold-backs don't send tiles off in lockstep; tiles that must go together (each would meet the other) still do
    spillDelays(pieces, { dir, D, span, jitter, gap = 0 }) {
      const n = pieces.length, L = Math.hypot(...dir), u = [dir[0] / L, dir[1] / L];
      const fp = (p, s = 0) => {   // what the tile covers, slid back s along the way
        const pts = [[-p.hw, -p.hh], [p.hw, -p.hh], [p.hw, p.hh], [-p.hw, p.hh]].map(q => { const [a, b] = turnVec(q, p.rot); return [p.x + a - u[0] * s, p.y + b - u[1] * s]; });
        return pts.concat(pts.map(([a, b]) => [a + E[0] * T, b + E[1] * T]));
      };
      const swept = (p, s0, s1) => hull(fp(p, s0).concat(fp(p, s1)));   // everywhere it passes between two points on the way
      const at = pieces.map(p => hull(fp(p))), first = [...Array(n)].map(() => []);   // first[i]: tiles that must set off no later than i
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = pieces[i], b = pieces[j];
        if (Math.abs(a.x - b.x) > 40 || Math.abs(a.y - b.y) > D + 40) continue;
        if (!apart(at[i], swept(b, .01, D))) first[i].push(j);    // j still further back than i would meet it: j mustn't lag i
        if (!apart(at[i], swept(b, -D, -.01))) first[j].push(i);  // and the other way round
      }
      const along = pieces.map(p => p.x * u[0] + p.y * u[1]), lo = Math.min(...along), hi = Math.max(...along), rand = rng(11);
      const del = along.map(v => (hi - v) / (hi - lo || 1) * span + rand() * jitter);
      const settle = g => {
        const d = [...del], extra = pieces.map(() => g * (.5 + rand()));
        for (let changed = true, pass = 0; changed; pass++) {
          if (pass > 400) return null;   // (the gaps chase each other round a loop: do without them)
          changed = false;
          for (let i = 0; i < n; i++) for (const l of first[i]) {
            const want = d[l] + (first[l].includes(i) ? 0 : extra[i]);
            if (want > d[i] + .01) { d[i] = want; changed = true; }
          }
        }
        return d;
      };
      return (gap && settle(gap)) || settle(0);
    }
    movePiece(p, at = p) {   // at: where it's drawn, if not exactly where it is ({ x, y, rot })
      const [x0, y0, w, h] = p.rect, turned = Math.abs(at.rot - p.drawn) > 2;
      if (p.kind === 'stack') {
        const [cx, cy] = [x0 + w / 2, y0 + h / 2];
        p.el.style.transform = `translate(${(at.x - cx - E[0] * T).toFixed(2)}px, ${(at.y - cy - E[1] * T).toFixed(2)}px) rotate(${at.rot.toFixed(2)}deg)`;
        if (turned) {
          const e = turnVec(E, -at.rot);
          p.el.querySelector('.fc').style.transform = `translate(${(e[0] * T).toFixed(2)}px, ${(e[1] * T).toFixed(2)}px)`;
          p.el.querySelector('.sd').innerHTML = body(x0, y0, w, h, RR, STACK2, at.rot);
          p.el.dataset.r = `${at.rot}|false|false`; p.drawn = at.rot;
        }
      } else {
        p.el.style.transform = `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) rotate(${at.rot.toFixed(2)}deg) scale(1)`;
        if (turned) { p.el.firstChild.innerHTML = tile(w, h, at.rot); p.drawn = at.rot; }
      }
    }

    /* The starting screen's flip: each loose tile turns over as a solid block would at a real table. Lifted at one
       edge, it rolls over its long side, rising only as far as it must to clear the table (so its white and green side
       goes by), tips up slowly and then falls, landing with a little bounce, each one toward a side of its own and
       a little skewed on the way. Its shadow stays on the table, narrowing and fading as the tile lifts. Each tile,
       while it turns, is drawn frame by frame in a layer of its own over the heap (its block worked out in 3D and
       seen as everything else is, along E), then put back face down. seed, spread: as pieces(). */
    flipTiles(seed, spread = 1, onDone = null) {   // (onDone: once every tile is face down)
      const ps = this.pieces(seed, spread), layer = document.createElementNS(NS, 'g');
      layer.setAttribute('class', 'flips'); this.svg.appendChild(layer);
      const rnd = rng(77), DUR = 620, SPAN = 1500;
      const jobs = ps.map(p => ({ p, start: FLIP_ORDER[p.n] / 143 * SPAN, dir: rnd() < .5 ? -1 : 1, yaw: (rnd() - .5) * 16, state: 0 }));
      const t0 = performance.now(); let raf = 0;
      const frame = now => {
        const t = now - t0; let out = '', left = 0;
        for (const j of jobs) {
          if (j.state === 2) continue;
          const u = (t - j.start) / DUR;
          if (u < 0) { left++; continue; }
          if (u >= 1) { j.state = 2; j.p.el.classList.add('down'); j.p.el.style.visibility = ''; continue; }
          if (j.state === 0) { j.state = 1; j.p.el.style.visibility = 'hidden'; }
          left++; out += flipFrame(j, u);
        }
        layer.innerHTML = out;
        if (left) raf = requestAnimationFrame(frame); else { layer.remove(); if (onDone) onDone(); }
      };
      raf = requestAnimationFrame(frame);
      return { stop: () => { cancelAnimationFrame(raf); layer.remove(); jobs.forEach(j => { j.p.el.style.visibility = ''; }); } };
    }

    /* A wall stack's sides with a material, in the steps: no slices. A stack never turns, so it shows two side faces,
       its bottom and its right. For each of its two tiles, the bottom face is the tile's outline swept along E and
       filled with an up-and-down gradient (on that shape a point's depth is just how far down it is), and the right
       face a strip filled with a left-to-right one: the same ombre as the slices, smooth, in four shapes a stack. Then
       a simple two-layer shadow. The gradients are made once for each size of stack and material (defs). */
    wallSides(x, y, w, h, tone = '') {
      const rr = RR, total = 2 * T + RIM, defs = this.svg.querySelector('defs');
      const at = z => [[x + rr, y + rr], [x + w - rr, y + rr], [x + w - rr, y + h - rr], [x + rr, y + h - rr]].map(([a, b]) => [a + E[0] * z, b + E[1] * z]);
      const hullOf = (za, zb) => roundHull(at(za).concat(at(zb)), rr);
      // a tile's colour at depth z (f: how far through the tile, from its green back on top to its ivory)
      // (tone: a lit stack, the ones being counted, is the same stone lightened; a faded wall, not the one being
      // broken, is washed most of the way into the table, with no shadow)
      const col = (f, z) => { const c = hexMix(profile(MAT.prof, 1 - f), MAT.shade, MAT.shadeAmount[0] + MAT.shadeAmount[1] * z / total);
        return tone === 'lite' ? hexMix(c, MAT.lit.mix, MAT.lit.amount) : tone === 'pale' ? hexMix(c, MAT.faded.mix, MAT.faded.amount) : c; };
      const grad = (layer, za, zb, down) => {
        const id = `wg-${MAT_NAME}${tone}-${w}x${h}-${layer}-${down ? 'v' : 'h'}`;
        if (!this.svg.getElementById(id)) {
          const H = h + (zb - za) * E[1], S = 8, stops = [];
          for (let i = 0; i <= S; i++) {
            const f = i / S, off = down ? (h + f * (zb - za) * E[1]) / H : f;
            stops.push(`<stop offset="${off.toFixed(4)}" stop-color="${col(f, za + f * (zb - za))}"/>`);
          }
          if (down) stops.unshift(`<stop offset="0" stop-color="${col(0, za)}"/>`);
          defs.insertAdjacentHTML('beforeend', `<linearGradient id="${id}" x1="0" y1="0" x2="${down ? 0 : 1}" y2="${down ? 1 : 0}">${stops.join('')}</linearGradient>`);
        }
        return `url(#${id})`;
      };
      let o = '';
      // the shadow: soft, from the stack's base (softShadow)
      if (tone !== 'pale') o += softShadow(at, total - 1, total + .6, rr, 'rgba(40,30,20,.055)', 't1');
      // the bottom tile, then the top one (t2: hidden while the stack is one high)
      for (const [layer, za, zb] of [['t1', T, total], ['t2', 0, T]]) {
        const [p1, p2] = [[x + w + E[0] * za, y + rr + E[1] * za], [x + w + E[0] * zb, y + rr + E[1] * zb]];
        const right = `M${p1[0].toFixed(2)},${p1[1].toFixed(2)}L${p2[0].toFixed(2)},${p2[1].toFixed(2)}L${p2[0].toFixed(2)},${(p2[1] + h - 2 * rr).toFixed(2)}L${p1[0].toFixed(2)},${(p1[1] + h - 2 * rr).toFixed(2)}Z`;
        // (the faces their own shades, as faceShades: the bottom a little darker, the right clearly)
        const k = tone === 'pale' ? MAT.faded.faceShadeScale : 1;   // (a faded wall: its faces' shades faded with it)
        o += `<path class="${layer}" d="${hullOf(za, zb)}" fill="${grad(layer, za, zb, true)}"/><path class="${layer}" d="${hullOf(za, zb)}" fill="rgba(20,32,26,${MAT.wallShade.bottom * k})"/>` +
          `<path class="${layer}" d="${right}" fill="${grad(layer, za, zb, false)}"/><path class="${layer}" d="${right}" fill="rgba(20,32,26,${MAT.wallShade.right * k})"/>`;
      }
      return o;
    }
    // the tops' gradients for the material in use (or the defaults)
    tint() {
      const key = MAT_NAME + (FINE ? '' : '-small');
      if (this._mat === key) return; this._mat = key;
      const set = (id, cols) => { const st = this.svg.querySelectorAll(`#${id} stop`); cols.forEach((c, i) => st[i] && st[i].setAttribute('stop-color', c)); };
      const gl = this.svg.querySelectorAll('#gleam stop');
      const top = MAT && !FINE && MAT.small ? MAT.small : MAT;   // (the steps' smaller tiles may have gentler tops)
      if (MAT) { set('jade', top.jade); set('ivory', MAT.ivory); gl[0].setAttribute('stop-opacity', top.gleam[0]); gl[1].setAttribute('stop-opacity', top.gleam[1]);
        const g = this.svg.querySelectorAll('#gloss stop'); g[1].setAttribute('stop-opacity', MAT.gloss); g[2].setAttribute('stop-opacity', MAT.gloss * .25); }
      else { set('jade', CL.back.jade); set('ivory', CL.face.ivory); gl[0].setAttribute('stop-opacity', CL.back.gleam.opacity[0]); gl[1].setAttribute('stop-opacity', CL.back.gleam.opacity[1]); }
      // the dice's side faces: the material's (the right face clearly darker than the near one), or as they were
      set('dieNear', (MAT || CL).die.near); set('dieRight', (MAT || CL).die.right);
    }
    render(step, sub, dice, o = {}) {
      FINE = !!o.spread;   // (the starting screen: its heap is drawn close up)
      this.tint();
      // Before the deal (steps up to breaking the wall) there's nothing between the walls and the players' names, so
      // the table is zoomed in: the tiles bigger. It eases back out as the deal starts and the hands need the room.
      // (Not on the starting screen, which frames the heap its own way. From the second hand on, the names show while
      // the wall is built, close to the rows and the caption under them, so it zooms in only once the dice are rolled.)
      const z = step <= 5 && !o.spread && !(this.laterHand && step <= 3) ? ZOOM : 1;
      TXT = 1 / z;
      this.zoomG.style.transform = `scale(${z})`;
      // how far the walls sit back while being built: clear of the loose heap they're built from (in every hand: from
      // the second on the heap is the one the hands have just mixed, as big as the first one's), and clear of the
      // players' names, which show during the build from the second hand on
      const BACK = OUT;
      // the next hand keeps the table as play left it; only the seat names (and who deals) change
      if (step === 8) { o = { ...o, play: 6, nextHand: o.undecided ? undefined : sub }; step = 7; sub = 2; }   // (undecided: who won isn't picked yet)
      // Seats on the page are fixed (0 is the bottom: whoever holds the phone, 1 right, 2 top, 3 left). The dealer
      // sits at D (this.dealer), and everything that starts from the dealer (the dice, the count, the deal, turns)
      // starts there; "relative" seats count round from the dealer: 0 the dealer, 1 on their right, and so on.
      const D = this.dealer || 0, phys = rel => (rel + D) % 4;
      // Playing without flowers (noFlowers) there are 8 fewer tiles: each wall is 17 stacks long, the stack at its free
      // left end (index 0) left out. LO: the first stack there is
      const LO = this.noFlowers ? 1 : 0, LONGEST = 18 - LO;
      // cs: the wall the count lands on · bs, bi: the stack just right of the split (on that wall, unless a count of 18
      // runs past a 17-long wall: then it carries on round the corner, on to the next one)
      const total = dice[0] + dice[1] + dice[2], cs = phys((total - 1) % 4), round = total > LONGEST, bs = round ? (cs + 3) % 4 : cs, bi = round ? 18 + LONGEST - total : 18 - total;
      const counted = (s, i, n) => s === cs ? 18 - i <= n : round && s === bs && LONGEST + 18 - i <= n;   // (one of the first n stacks from the right end)
      // seen straight down while the tiles are loose; tipped toward you (sides showing) once the rows are built
      this.svg.classList.toggle('flat', step <= 1 || (step === 2 && sub === 0));

      // stacks dealt so far, counted clockwise from the split; seq[n] is the n-th stack taken
      const seq = [];
      for (let n = 0, s = bs, i = bi - 1; n < 32; n++, i--) { if (i < LO) { s = (s + 3) % 4; i = 17; } seq.push([s, i]); }
      // tiles dealt so far (53 in all: 14 + 13 × 3): every two empties a stack, and an odd one leaves half a stack
      const hands = o.hands ?? (step === 6 ? [[4, 0, 0, 0], [12, 12, 12, 12], [14, 13, 13, 13]][sub] : [14, 13, 13, 13]);
      // once play starts, each turn draws one more tile from the same place, carrying on clockwise
      const draws = step === 7 && sub === 2 ? Math.ceil((o.play || 0) / 2) : 0;
      const tilesOut = (step < 6 ? 0 : hands.reduce((a, b) => a + b, 0)) + draws;
      const full = Math.floor(tilesOut / 2), half = tilesOut % 2 ? seq[full].join(':') : null;
      const dealt = new Set(seq.slice(0, full).map(([s, i]) => s + ':' + i));

      // the walls (and, before they exist, the loose tiles)
      const loosePhase = step <= 1 || (step === 2 && sub === 0);
      for (let s = 0; s < 4; s++) {
        const [ox, oy] = step === 2 && sub >= 1 ? BACK[s] : [0, 0];   // walls sit back while being built
        for (let i = 0; i < 18; i++) {
          let lite = step === 2 && sub === 1 && !o.layers, op = step === 0 ? 0 : 1, shift = [ox, oy], r = 0;
          if (loosePhase) {
            const [lx, ly, lr] = loose(step, sub, o, s, i), [cx, cy] = centre(s, i);
            // (a loose tile is one high, so its top drops a tile's thickness along E: start it that much back, so its
            // top lands on its own spot in the pile)
            shift = [lx - cx - E[0] * T, ly - cy - E[1] * T]; r = lr;
          }
          const pale = ((step === 4 && sub === 2) || step === 5) && s !== cs && !(step === 5 && round && s === bs);   // only the wall to break stays strong
          // the short piece right of the split: each stack turns the lighter green as it's counted, and stays so while the
          // wall breaks (only in that step)
          if (step === 5 && counted(s, i, sub > 0 ? total : Math.min(total, o.lit ?? total))) lite = true;
          if (((step === 5 && sub === 1) || step >= 6) && s === bs && i < bi) shift = TO_LEFT_END[s];
          if (dealt.has(s + ':' + i) || i < LO) op = 0;   // taken: gone from the wall, no ghost
          // replacements come from the end of the wall: the stack just right of the split
          // (one flower: one replacement, the top tile of that stack, so it's left one high)
          const replaced = step === 7 && sub >= 1 && s === bs && i === bi && !this.noFlowers;
          const g = this.stacks[s][i], top = g.querySelector('.face');
          // one tile high: loose in the middle, a first row with its second layer still to come, or a half-taken stack
          const single = replaced || loosePhase || (!!o.layers && step === 2 && sub === 1) || half === s + ':' + i;
          // the second layer going on (Build the wall): a stack stays one high until its top tile has landed on it
          // (it flies in as its own piece, below), then turns two high at once: landed
          const waits = !single && !!o.layers && step === 2 && sub === 2 && g.classList.contains('single');
          g._waitTop = waits ? `top${s}-${i}` : null;
          if (!waits) g.classList.toggle('single', single);
          // its sides follow how it's turned, so its height always runs along E on the page
          const faceUp = !!o.up && loosePhase;
          if (g.dataset.r !== `${r}|${pale}|${faceUp}|${lite && !pale}|${MAT_NAME}|${MAT && FINE}`) {
            const [x, y, w, h] = stackRect(s, i);
            g.querySelector('.sd').innerHTML = (MAT && !FINE && !r ? this.wallSides(x, y, w, h, pale ? 'pale' : lite ? 'lite' : '')   // (a material, in the steps: gradients, not slices, lit or faded too)
              : body(x, y, w, h, RR, pale ? STACK2_PALE : lite ? STACK2_LITE : MAT && FINE ? STACK2.filter(b => b[3] !== 't2') : STACK2, r)) +   // (the starting screen's tiles are all single: no top layer to draw)
              (faceUp ? `<g class="up">${body(x, y, w, h, RR, STACK1_UP, r)}</g>` : '');   // face up: its sides the other way round
            g.dataset.r = `${r}|${pale}|${faceUp}|${lite && !pale}|${MAT_NAME}|${MAT && FINE}`;
          }
          // face up on the starting screen, until the tiles flip
          const fc = g.querySelector('.fc'), upG = fc.querySelector('.up');
          if (faceUp) { if (!upG) { fc.insertAdjacentHTML('beforeend', upTop(...stackRect(s, i), KINDS[s * 18 + i])); g.style.setProperty('--d', flipDelay(s * 18 + i) + 's'); } }
          else if (upG) upG.remove();
          const e = turnVec(E, -r);
          if (!waits) g.querySelector('.fc').style.transform = single ? `translate(${(e[0] * T).toFixed(2)}px, ${(e[1] * T).toFixed(2)}px)` : '';
          top.style.fill = pale ? 'url(#jadePale)' : lite ? 'url(#jadeLite)' : 'url(#jade)';
          g.style.opacity = op;
          g.classList.toggle('gone', op < .1);
          glide(this, g, `translate(${shift[0]}px, ${shift[1]}px) rotate(${r}deg)`, `s${s}-${i}`, wallHint(this, step, s, i));
        }
      }

      const opt = o; o = '';
      this.straight = !!opt.spread || step <= 1;   // (the loose heap, gathering, mixing or settling: it slides, so no arcs: glide)

      // the top layer of each wall, as its own tiles: loose in the scattered group until it's placed on its row
      if (opt.layers && step >= 1 && step <= 3) {
        // in the same back-to-front order as the walls
        // From the second hand on the walls sit back only half as far while they're built (clear of the players' names), so
        // the tiles at the edge of what's left of the pile would run under them: those are pulled in to lie on top of the
        // pile instead (a tile higher, drawn last), as a real heap piles up. Its spot is kept, so it still moves on from there.
        const crowd = this.laterHand && step === 2 && sub <= 1, EDGE = [IN + BACK[3][0] + 3, IN2 + BACK[1][0] - 3], later = [];   // (inside the walls' inner edges, with a little gap)
        for (const [s, i] of WALL_ORDER) {
          if (i < LO) continue;
          const [, , w, h] = stackRect(s, i), [cx, cy] = centre(s, i);
          let x, y, r = 0, placed = false;
          // the top layer: the rest of the full pile, then (once the first layer has gone to the walls) a smaller pile
          // the top layer stays in the middle of the heap until it goes onto the rows
          if (step === 1 || (step === 2 && sub <= 1)) {
            [x, y, r] = pile(opt.seed || 0).top[s * 18 + i];
            if (step === 1 && opt.spread) { x = C + (x - C) * opt.spread; y = C + (y - C) * opt.spread; }
            // keep: they stay where they lie (a new hand: the wall is built straight from where the mixing left them)
            const was = opt.keep && parseTf(this.over.querySelector(`[data-k="top${s}-${i}"]`)?.style.transform);
            if (was) { x = was.x; y = was.y; r = was.r - (s % 2 ? 90 : 0); }
            if (crowd) {
              const inside = (k, deg) => footprint(C + (x - C) * k, C + (y - C) * k, deg).every(([u, v]) => u > EDGE[0] && u < EDGE[1] && v > EDGE[0] && v < EDGE[1]);
              let k = 1;
              while (!inside(k, r) && k > .6) k -= .02;
              if (k < 1) {
                const [, , w2, h2] = stackRect(s, i);
                later.push([y, () => K(`top${s}-${i}`, C + (x - C) * k - E[0] * T, C + (y - C) * k - E[1] * T, tile(w2, h2, r + (s % 2 ? 90 : 0), false, null), { r: r + (s % 2 ? 90 : 0) })]);
                continue;
              }
            }
          }
          else { const [ox, oy] = step === 2 ? BACK[s] : [0, 0]; x = cx + ox; y = cy + oy; placed = true; }
          if (!placed && s % 2) r += 90;   // side walls' tiles turn to match the others
          // once on its stack, only its top: the stack underneath (now 2 high) draws the sides
          o += K(`top${s}-${i}`, x, y, tile(w, h, r, placed, opt.up && !placed ? 72 + s * 18 + i : null), { r });
        }
        later.sort((a, b) => a[0] - b[0]).forEach(([, draw]) => o += draw());   // the ones on top, back to front
      }

      // seats
      if (step === 0 && (sub < 2 || sub === 3)) {               // sub 3: a dealer picked without dice (simple mode)
        [[C, 312], [312, C], [C, 28], [28, C]].forEach(([x, y], s) => {
          o += K(`chair${s}`, x, y, `<circle r="15" fill="#fff" stroke="var(--line)" stroke-width="1.5"/>`);
        });
        if (sub === 1 || sub === 3) o += K('token', C, 312, `<circle r="15" fill="var(--red)"/><text y="5" text-anchor="middle" font-family="${SERIF}" font-size="15" font-weight="700" fill="#fff">東</text>`, { cls: 'pop' });
        if (sub === 3) o += K('dealer', C, 288, text(0, 0, 'DEALER', 'font-size="11" font-weight="600" letter-spacing=".04em" fill="var(--red)"'));
      } else if (opt.nextHand !== undefined) {
        // next hand. 0: the dealer won (or nobody did) and deals again · 1: the player on the dealer's right lights up
        // · 2: every seat name moves round one, so they're the new East and dealer (lit up once it's arrived: arrived)
        const nh = opt.nextHand, next = nh === 2 ? phys(1) : D, right = phys(1);
        SEAT_AT.forEach((_, s) => {
          const wind = (s - next + 4) % 4, dealer = wind === 0;
          // who deals next lights up: the dealer, when they won or nobody did (they deal again); when someone else won,
          // the player on the dealer's right
          o += seatLabel(s, wind, dealer, nh === 0 || (nh === 2 && opt.arrived) ? dealer : nh === 1 && s === right, seatAt(s, true));
        });
      } else if (step >= 4 || (this.laterHand && step >= 1)) {   // no seat names while the walls are built, until the dealer is known (from the second hand on)
        // during play, whoever's turn it is lights up
        // (the dealer first, while they make the first discard; then each player as they draw and discard)
        const turn = step === 7 && sub === 2 ? (opt.up ? phys(TURNS[opt.play / 2])   // (up: the next player's turn has come, before they draw)
          : opt.play ? phys(TURNS[Math.ceil(opt.play / 2) - 1]) : D) : null;
        // dealing: whoever took the latest tiles (seats counted from the dealer): 4 tiles each for three rounds, then
        // one each, then the dealer's extra one
        const dealt = step === 6 ? hands.reduce((a, b) => a + b, 0) : 0;
        const taker = !dealt ? null : dealt <= 48 ? Math.floor((dealt - 1) / 4) % 4 : dealt <= 52 ? dealt - 49 : 0;
        SEAT_AT.forEach((_, s) => {
          const wind = (s - D + 4) % 4, dealer = wind === 0;
          // who's lit (one at a time): rolling the dice, the dealer; finding and breaking the wall, the wall's player
          // (once the count lands there); dealing, whoever is taking tiles; swapping flowers, nobody; in play, whoever's
          // turn it is; otherwise the dealer
          const hot = turn !== null ? s === turn : step === 4 ? (sub === 0 ? dealer && !opt.wait : sub === 2 && s === cs) : step === 5 ? s === cs : step === 6 ? taker !== null && s === phys(taker) : step === 7 ? false : dealer;
          o += seatLabel(s, wind, dealer, hot, seatAt(s, step >= 6), step === 6 ? (dealer ? 14 : 13) : 0, turn !== null && s === turn && opt.play !== 6);   // the hand each ends with, from the start; in play, the pulse round whoever's turn it is, until the last discard (so it doesn't go on forever)
        });
      }
      if (step === 0 && sub === 2) {   // counter-clockwise arrow
        o += K('ccw', 0, 0, `<path d="M ${C + 46} ${C + 30} A 56 56 0 1 0 ${C + 30} ${C + 46}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 4"/>
              <path d="M ${C + 38} ${C + 25} l 9 6 l 3 -10" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
        o += midLabel('counter-clockwise', C + 4, 11);
      }
      // dice. A throw (opt.tumble) starts in the dealer's hand at the bottom of the table: each die flies up, spins,
      // bounces twice (it grows while it's in the air) and lands in a row, its face flickering until it settles.
      if (step === 0 && sub === 1) [0, 1, 2].forEach(k => o += K(`d${k}`, C - 33 + k * 33, C - 3, die('?')));
      if (step === 4 && sub === 0 && opt.pick) o += K('token', C, 226, `<circle r="15" fill="var(--red)"/><text y="5" text-anchor="middle" font-family="${SERIF}" font-size="15" font-weight="700" fill="#fff">東</text>`, { cls: 'pop' });
      if (step === 4 && sub === 0 && !opt.pick && !opt.wait) {   // (wait: before the throw, no dice yet)
        const throwing = !!opt.tumble;
        dice.forEach((d, k) => {
          const x = C - 33 + k * 33, y = C - 3, spin = [1, -1, 1][k];
          // in the hand → high in the air → first bounce → up a little → second bounce → (rests at x, y)
          // (written for a dealer at the bottom, then turned round to wherever the dealer sits)
          const from = (dx, dy) => { const [u, v] = turnVec([dx, dy], -90 * D); return [x + u, y + v]; };
          const path = [[...from(C - 14 + k * 14 - x, 236 - y), spin * -340 - k * 40, 1.5], [...from([-10, 6, 14][k], 34), spin * -130, 1.05],
            [...from([-3, 1, 5][k], 18), spin * -70, 1.22], [...from([4, -3, -5][k], 6), spin * -22, 1], [...from([2, -1, -2][k], 2), spin * -8, 1.07]];
          o += K(`d${k}`, x, y, die(d), throwing ? { path } : {});
        });
        // the total under the dice; just after the throw (opt.added) it fades and slides up in (style.css: .tick)
        if (!throwing) o += K('sum', C, C + 34, text(0, 0, `${total}`, `${NUM} fill="var(--text)"`), { cls: opt.added ? 'tick' : '' });
      }
      if (step === 2 && sub === 0) [[C, 270], [270, C], [C, 70], [70, C]].forEach(([x, y], s) => o += K(`pl${s}`, x, y, text(0, 5, '36', `${NUM} fill="var(--text)"`)));
      // building the wall: a caption in Instrument Serif under the bottom wall, as in Figma's step 1: "18 across" once
      // the first layer is down (nothing while the tiles are still a pile), then "× 2 high" comes in beside it with
      // the second layer (the two halves are separate
      // so the first slides over as the second fades in). It keeps one spot, below the walls as they're built.
      // (not on the starting screen or the next hand's reshuffle, which draw the loose pile this way too: spread)
      // (the first hand only: from the second on the names show round the table, and East · Dealer is where it would go)
      if ((step === 2 && sub >= 1 || step === 3 && sub === 0) && !opt.spread && !this.laterHand) {
        const both = step === 3 || sub >= 2, y = 297 + BACK[0][1];   // (under the bottom wall where it sits back while it's built, and it stays there as the walls push in)
        const serif = 'font-family="Instrument Serif, EB Garamond, serif" font-size="16.4" letter-spacing="-.23" fill="#222"';
        const A = 46.7 * TXT, B = 45.3 * TXT, GAP = 2.3 * TXT, left = C - (A + (both ? GAP + B : 0)) / 2;
        o += K('cap:across', left + A / 2, y, `<text x="0" y="5" text-anchor="middle" ${serif}>${LONGEST} across</text>`);
        if (both) o += K('cap:layers', left + A + GAP + B / 2, y, `<text x="0" y="5" text-anchor="middle" ${serif}>× 2 high</text>`);
      }
      // counting round the table, from the dealer: each player's number shows the latest count to reach them
      if (step === 4 && sub >= 1) {
        const pos = [[C, 230], [230, C + 6], [C, 116], [110, C + 6]], last = [0, 0, 0, 0];
        const upTo = opt.count ?? total, at = (upTo - 1) % 4, done = upTo === total;
        for (let n = 1; n <= upTo; n++) last[(n - 1) % 4] = n;
        last.forEach((n, rel) => {
          if (!n) return;
          const s = phys(rel), now = rel === at, col = done && s === cs ? 'var(--red)' : now ? 'var(--text)' : 'var(--faint)';
          const [x, y] = pos[s];
          o += K(`c${s}:${n}`, x, y, text(0, 0, n, `${NUM} fill="${col}"`), { from: [x, y + 12], fade: true, exit: [x, y - 12] });
        });
      }
      // counting stacks from the right end of the broken wall: the number travels along with the count
      if (step === 5 && sub <= 1) {   // (the last number stays while the wall splits, and fades out on to the deal)
        const lit = opt.lit ?? total, over = lit > LONGEST, ls = over ? bs : cs, [cx, cy] = centre(ls, over ? 18 + LONGEST - lit : 18 - lit);   // (counted stacks turn the lighter green, above)
        const [ix, iy] = [[0, -19], [-15, 0], [0, 28], [21, 0]][ls];   // (just clear of the stack and the sides it shows, which run down and right)
        // a plain number, like the counts round the table (Find the wall), ticking over as the count goes along: dark
        // while counting, red once it reaches the dice total, where the wall breaks
        o += K(`lit:${lit}:${ls}`, cx + ix, cy + iy, text(0, 5, lit, `${NUM} fill="${lit >= total ? 'var(--red)' : 'var(--text)'}"`), { fade: true, from: [cx + ix, cy + iy + 8], exit: [cx + ix, cy + iy - 8] });
      }
      // hands: tiles fly from the wall stack they were taken from; the dealer's are face up, the others' stand
      if (step >= 6) {
        const n = hands;
        // which stack the j-th tile in seat s's hand came from: 2 stacks a turn, East, South, West, North, 3 rounds,
        // then one tile each (two stacks shared) and East's extra from the next
        const fromStack = (s, j) => {
          const m = j < 12 ? 2 * (4 * Math.floor(j / 4) + s) + Math.floor((j % 4) / 2) : j === 12 ? 24 + (s >= 2 ? 1 : 0) : 26;
          const [ws, wi] = seq[Math.min(m, 26)], [x, y] = centre(ws, wi);
          return [x, y];
        };
        const tw = W - 1, th = LONG, row = 281 + th / 2;   // every tile is the wall's size; the row sits below the side walls' near ends, clear of the label under it
        // the others' tiles lie face down in a row in front of them, lengthwise like their wall. Each hand fills from
        // the back of the table forward, so every tile covers the sides of the one behind it.
        const HANDBACK = [null, lying(th, tw), lying(tw, th), lying(th, tw)];
        // the bottom player's hand lies face up (they're holding the phone); the others' face down
        const VIEW_END = [C - 100, row], END = [VIEW_END, [298, C + 80], [C + 80, 40], [43, C + 80]];   // just past the end of each hand
        const discarding = step === 7 && sub === 2;
        n.forEach((cnt, rel) => {
          const s = phys(rel);
          if (s === 0) {
            // step 7: the last tile of their full hand (14 for the dealer, 13 otherwise) is a flower, set aside at the
            // right and replaced from the end of the wall; then, if they're the dealer, their last tile goes out as the
            // first discard
            const NF = this.noFlowers ? 0 : FLOWERS.length, fullHand = rel === 0 ? 14 : 13, keep = fullHand - NF, flowering = step === 7, dealerDiscards = discarding && rel === 0;
            const inRow = flowering ? (sub >= 1 ? fullHand - (dealerDiscards ? 1 : 0) : keep) : cnt;
            const x0 = C - ((inRow + (flowering ? NF : 0)) * (tw + 1) + (flowering && NF ? 6 : 0)) / 2 + tw / 2;
            // (so they're already in hand when the flowers step sets them aside, at the right of the row)
            // while swapping flowers, the flower set aside shows bigger, so it's easy to see (back to its size after)
            const big = flowering && sub < 2 && !opt.settled ? 2.3 : 1;
            // while it's big it floats: tipped a little and lifted, with a softer shadow further off (style.css: .float), as if held
            // up over the tiles; back down, it goes straight back to its place in the row
            for (let j = 0; j < cnt; j++) {
              if (!NF && dealerDiscards && j === fullHand - 1) {   // (no flower to swap: the dealer's last tile itself is their first discard)
                o += K('rep0', ...DISCARD_AT[0], face(-tw / 2, -th / 2, tw, th, HAND[j]), { from: [x0 + j * (tw + 1), row] });
                continue;
              }
              const flower = j >= keep, at = flowering && flower ? x0 + (inRow + j - keep) * (tw + 1) + 6 + (big > 1 ? 8 : 0) : x0 + j * (tw + 1);
              const float = flowering && flower && big > 1;
              o += K(`h0-${j}`, at, row - (float ? 9 : 0), face(-tw / 2, -th / 2, tw, th, flower ? FLOWERS[j - keep] : HAND[j]), { from: fromStack(rel, j), sc: flowering && flower ? big : 1, r: float ? -9 : 0, lift: float });
            }
            if (flowering && sub >= 1 && NF) FLOWERS.forEach((_, f) => {
              const j = keep + f;
              o += dealerDiscards && f === NF - 1 ? K(`rep${f}`, ...DISCARD_AT[0], face(-tw / 2, -th / 2, tw, th, HAND[13]))
                : K(`rep${f}`, x0 + j * (tw + 1), row, face(-tw / 2, -th / 2, tw, th, HAND[j]), { from: centre(bs, bi) });
            });
            return;
          }
          // the dealer, when they're not the bottom player, discards first from the end of their hand
          const shown = discarding && rel === 0 ? cnt - 1 : cnt;
          for (let k = 0; k < shown; k++) {
            const off = (k - (cnt - 1) / 2) * W, from = fromStack(rel, k);
            if (s === 1) o += K(`h1-${k}`, 298, C + off, HANDBACK[1], { from });
            if (s === 2) o += K(`h2-${k}`, C + off, 40, HANDBACK[2], { from });
            if (s === 3) o += K(`h3-${k}`, 43, C + off, HANDBACK[3], { from });
          }
          if (discarding && rel === 0) o += K(`dd${s}`, ...DISCARD_AT[s], s % 2 ? face(-th / 2, -tw / 2, th, tw, 33, [0, -90, 180, 90][s]) : face(-tw / 2, -th / 2, tw, th, 33, 180), { from: END[s] });
        });
        // play: after the dealer's discard, the next three players round (on the dealer's right first) each draw the
        // next tile from the wall (it joins the end of their hand), then discard one face up in front of them.
        // opt.play counts the moves: 1 the first draws, 2 they discard, 3 the next draws, and so on.
        if (step === 7 && sub === 2 && opt.play !== undefined) {
          TURNS.forEach((rel, t) => {
            const s = phys(rel), drewAt = 2 * t + 1, end = END[s];
            const [ws, wi] = seq[Math.floor((53 + t) / 2)];
            if (opt.play === drewAt) o += K(`dr${s}`, ...end, s === 0 ? face(-tw / 2, -th / 2, tw, th, PLAYED[t]) : HANDBACK[s], { from: centre(ws, wi) });
            if (opt.play > drewAt) o += K(`dc${s}`, ...DISCARD_AT[s], s % 2 ? face(-th / 2, -tw / 2, th, tw, PLAYED[t], [0, -90, 180, 90][s]) : face(-tw / 2, -th / 2, tw, th, PLAYED[t], s ? 180 : 0), { from: end });
          });
        }
      }
      // dealing: an arrow flashes beside the wall the deal is taking from, pointing the way it goes, as the deal
      // starts and again each time it moves on to the next wall (keyed by the wall, so each one flashes once; it ends
      // hidden: style.css). Only one at a time: once the deal moves on, the last wall's arrow fades out (place) and the
      // new one waits for it to go (.after); the first one waits a moment, so it comes in after the step does (.late)
      const dirArrow = (key, ws, cls) => {
        // a thin black arrow beside the middle of the wall, on the inside of the square (clear of the wall's tops and its sides, which
        // run down the page along E): past half the wall's depth, its sides' reach that way, and a little gap
        const at = 8, [cx, cy] = centre(ws, 8.5), [dx, dy] = [[-1, 0], [0, 1], [1, 0], [0, -1]][ws], inward = [[0, -1], [-1, 0], [0, 1], [1, 0]][ws];
        const [, , sw, sh] = stackRect(ws, at), depth = ws % 2 ? sw : sh;
        const off = depth / 2 + Math.max(0, E[0] * inward[0] + E[1] * inward[1]) * 2 * T + 10;
        return K(`${key}${ws}`, cx + inward[0] * off, cy + inward[1] * off,
          `<path pathLength="1" d="M -16 0 H 15.5 M 12 -2.6 L 15.5 0 L 12 2.6" fill="none" stroke="url(#dealTail)" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>`,
          { r: Math.atan2(dy, dx) * 180 / Math.PI, cls });   // (it draws itself on and drifts the way the deal goes: style.css)
      };
      if (step === 6 && !opt.noArrow) {   // (arrowTo: no new arrow once that many stacks are gone)
        const reached = [...new Set(seq.slice(0, Math.min(full, opt.arrowTo ?? 26) + 1).map(([w]) => w))];
        const ws = reached[reached.length - 1];
        o += dirArrow('dealdir', ws, ws === reached[0] ? 'deal-arrow late' : 'deal-arrow after');
      }
      // where flowers are replaced from: Figma's flower marker by the end of the wall, just past the split, which stays
      // put for the rest of the hand (no outlines or arrows on the wall, as in Figma's steps 6 and 7)
      if ((opt.flowers || (step === 7 && sub >= 1)) && !this.noFlowers) {
        const [cx, cy] = centre(bs, bi), cw = [[-1, 0], [0, 1], [1, 0], [0, -1]][bs];
        const k = (T + G) / 2, side = bs % 2 ? [E[0] * k, 0] : [0, E[1] * k];   // centred on the wall's green as it looks (its top and the green of its sides, which show down and to the right), across the wall
        o += K('flowerspot', cx + cw[0] * 17.3 + side[0], cy + cw[1] * 17.3 + side[1], `<g transform="translate(-12 -12)">${FLOWER}</g>`, { cls: 'bloom' });   // it blooms in (style.css)
      }
      this.hint = k => { const m = /^top(\d)-(\d+)$/.exec(k); return m ? wallHint(this, step, +m[1], +m[2]) : null; };   // (the top layer goes on the way the rows did)
      this.place(o, !!opt.gather);
      this.stacks.flat().forEach(g => { if (g._waitTop) landed(this, g); });
    }
  }
  // a stack waiting for its top tile (Build the wall's second layer): once that tile is down, the stack is two high, with
  // no fade or slide (the tile has just covered it)
  function landed(view, g) {
    const key = g._waitTop, tile = view.over.querySelector(`[data-k="${key}"]`);
    const done = () => {
      if (g._waitTop !== key) return;   // (the picture's moved on since)
      g._waitTop = null;
      g.classList.add('now'); g.classList.remove('single'); g.querySelector('.fc').style.transform = '';
      g.getBoundingClientRect(); requestAnimationFrame(() => g.classList.remove('now'));
    };
    if (tile && tile._nat) tile._nat.finished.then(done, done);
    else setTimeout(done, 650);
  }
  // the pips alone, for the dice buttons in the steps
  const diePips = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS[n].map(([px, py]) =>
    `<circle cx="${px * 100}" cy="${py * 100}" r="${n === 1 ? 15 : 8.5}" fill="${n === 1 || n === 4 ? '#c8141c' : '#111'}"/>`).join('')}</svg>`;
  // the drawing pieces, for exporting the design (e.g. to Figma)
  const parts = { body, jadeTop, face, die, lying, faceBody, STACK2, STACK2_PALE, up1, down1, thick, E, T, G, W, LONG, RR, C, stackRect, PIPS };
  // the tiles' material: null (as Mahjong Coach draws them), 'stone' or 'resin' (the layout lab)
  const setMaterial = name => { MAT = MATERIALS[name] || null; MAT_NAME = MAT ? name : ''; };
  return { TableView, diePips, parts, setMaterial };
})();
