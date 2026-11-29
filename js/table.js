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
  const OUT = [[0, 12], [12, 0], [0, -12], [-12, 0]];           // walls sit back while being built
  // At the split, the long piece slides back toward its own left end, which runs free past the corner (the right
  // end touches the next wall, so nothing can slide that way without overlapping it)
  const TO_LEFT_END = [[-4, 0], [0, 4], [4, 0], [0, -4]];
  const HAND = [0, 1, 2, 10, 11, 12, 13, 21, 22, 22, 27, 31, 31, 33];   // a sample hand, face up in front of the dealer
  const FLOWERS = [34, 39];                                      // only the dealer has flowers, to keep it simple
  // play: whose turns are shown after the dealer's discard, what each discards, and where (in front of each player)
  const TURNS = [1, 2, 3], PLAYED = [8, 19, 29];
  const DISCARD_AT = [[C, C + 44], [C + 44, C], [C, C - 44], [C - 44, C]];

  // Tiles are 2:3, like Mahjong Coach's. In a wall they lie face down with the short side along the wall, so from
  // above each stack is a narrow rectangle running toward the middle of the table.
  const LONG = 15;                                              // a tile's long side (its short side is W - 1 = 10)
  // The walls meet in a pinwheel (a # shape), as at a real table. The inside of the square is IN to IN2; each wall
  // is 18 stacks long (198): one end touches the next wall's inside edge, the other runs past the corner.
  const IN = 87, IN2 = 253, LEN = 18 * W;
  // Seen from a little in front, each stack shows its top face and, below it, the sides of its two tiles
  // (a green back and an ivory body each, T thick), so you can see the wall is 2 high.
  const T = 4.6, G = 1.7;                                      // a tile's thickness, and its green back's share
  function stackRect(seat, i) {                                 // one stack's top face: x, y, width, height
    if (seat === 0) return [IN2 - LEN + i * W, IN2, W - 1, LONG];                    // bottom: East
    if (seat === 1) return [IN2, IN + LEN - (i + 1) * W, LONG, W - 1];               // right: South
    if (seat === 2) return [IN + LEN - (i + 1) * W, IN - LONG - 2 * T, W - 1, LONG]; // top: West
    return [IN - LONG, IN2 - LEN + i * W, LONG, W - 1];                              // left: North
  }
  // a stack: top face, then the side of the top tile (l2) and of the bottom tile (l1). A single tile ("single")
  // drops its face by one tile and hides l2. Laid flat (before the walls exist) the sides fold away.
  const side = (x, y, w, cls) => `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="${G + .2}" fill="#0b5a43"/>` +
    `<rect x="${x}" y="${y + G}" width="${w}" height="${T - G}" rx=".6" fill="#e9e8e0" stroke="rgba(0,0,0,.08)" stroke-width=".4"/></g>`;
  // The side walls run toward the dealer, so from the dealer's seat you also see each one's inner face (the long side
  // facing the middle), leaning in: lean is +1 for the left wall (its inner face on the right), -1 for the right
  // wall. The face shows the two tiles' layers (green back, ivory body, twice) as stripes along the wall, and the
  // near end's sides lean the same way.
  const LEAN = 9;   // how far the base of a 2-high stack sits toward the middle of the table, past its top
  function inner(x, y, h, lean) {
    const dx = lean * LEAN, dy = 2 * T;
    const bands = [[0, G, '#0b5a43', 'in2'], [G, T, '#e9e8e0', 'in2'], [T, T + G, '#0b5a43', 'in1'], [T + G, 2 * T, '#e9e8e0', 'in1']];
    return '<g class="in">' + bands.map(([a, b, fill, cls]) => {
      const f0 = a / dy, f1 = b / dy, P = (f, yy) => `${(x + f * dx).toFixed(2)},${(yy + f * dy).toFixed(2)}`;
      return `<polygon class="${cls}" points="${P(f0, y)} ${P(f0, y + h)} ${P(f1, y + h)} ${P(f1, y)}" fill="${fill}"${fill === '#e9e8e0' ? ' stroke="rgba(0,0,0,.06)" stroke-width=".3"' : ''}/>`;
    }).join('') + '</g>';
  }
  const stack = (x, y, w, h, extra = '', lean = 0) => `<g ${extra}>` + (lean ? inner(lean > 0 ? x + w : x, y, h, lean) : '') +
    // the sides hang below the top (leaning with the wall, on the side walls)
    `<g${lean ? ` transform="matrix(1 0 ${(lean * LEAN / (2 * T)).toFixed(4)} 1 ${(-lean * LEAN / (2 * T) * (y + h)).toFixed(3)} 0)"` : ''}>${side(x, y + h + T, w, 'l1')}${side(x, y + h, w, 'l2')}</g>` +
    `<g class="fc"><rect class="face" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.8" fill="url(#jade)"/>` +
    `<rect x="${x + 1}" y="${y + .5}" width="${w - 2}" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/></g></g>`;
  // one loose tile of the top layer (drawn around 0, 0): a face and one tile's side
  const tile = (w, h, covered = false) => `<g class="stk single-tile${covered ? ' covered' : ''}">${side(-w / 2, h / 2, w, 'l1')}<g class="fc"><rect class="face" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.8" fill="url(#jade)"/>` +
    `<rect x="${-w / 2 + 1}" y="${-h / 2 + .5}" width="${w - 2}" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/></g></g>`;
  const centre = (s, i) => { const [x, y, w, h] = stackRect(s, i); return [x + w / 2, y + h / 2]; };
  const text = (x, y, t, a = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${a}>${t}</text>`;

  // where each stack sits before the walls exist: g is 0–71 (seat * 18 + index)
  function loose(step, sub, o, s, i) {
    const g = s * 18 + i, turn = s % 2 ? 90 : 0;               // side walls' stacks turn to match the others
    if (step === 0 || (step === 1 && sub === 0)) {             // a neat block in the middle
      const col = g % 9, row = Math.floor(g / 9);
      return [C + (col - 4) * 13, C + (row - 3.5) * 19, turn];
    }
    if (step === 1) {                                           // mixed up, a different jumble for each seed
      const sd = o.seed || 0;
      return [C + ((g * 53 + sd * 37) % 150) - 75, C + ((g * 37 + sd * 59) % 150) - 75, ((g * 29 + sd * 41) % 180) - 90 + turn];
    }
    // each player's 36 tiles (18 stacks), gathered in front of them in two rows of nine
    const u = (i % 9 - 4) * 12, v = (Math.floor(i / 9) - .5) * 19;
    return [[C + u, 232 + v], [232 + v, C - u], [C - u, 108 - v], [108 - v, C + u]][s].concat(0);
  }

  // Every tile is drawn the same way as the wall: its top, then below it (toward the dealer, who's looking from the
  // bottom of the table) its edge, as thick as a tile — a green back and an ivory body. Face down, the green is on
  // top; face up, it's underneath. A tile's thickness goes with its size (the wall's tiles: 10 wide, T thick).
  const edge = (x, y, w, t, faceUp) => {
    // the ivory body: a shade darker under a face-up tile, so its side reads apart from the ivory top
    const g = t * G / T, ivory = (yy, hh) => `<rect x="${x}" y="${yy}" width="${w}" height="${hh}" rx=".6" fill="${faceUp ? '#d9d8ce' : '#e9e8e0'}" stroke="rgba(0,0,0,.08)" stroke-width=".4"/>`;
    return faceUp ? ivory(y, t - g + .3) + `<rect x="${x}" y="${y + t - g}" width="${w}" height="${g}" rx=".6" fill="#0b5a43"/>`
                  : `<rect x="${x}" y="${y}" width="${w}" height="${g + .3}" fill="#0b5a43"/>` + ivory(y + g, t - g);
  };
  const thick = (w, h) => T * Math.min(w, h) / 10;
  // a tile standing up in another player's hand, drawn around (0, 0). lean 0: West's, its back toward you;
  // 1: North's (back leaning right, toward the middle); -1: South's (leaning left)
  const STAND = 11, TT = 3;                                   // how tall it stands, and how thick it is
  function standing(lean) {
    const ivory = 'fill="#e9e8e0" stroke="rgba(0,0,0,.1)" stroke-width=".4"', green = 'fill="#0b5a43"';
    if (!lean) return `<rect x="-4" y="${-TT - 3}" width="8" height="${TT}" rx=".8" ${ivory}/>` +
      `<rect x="-4" y="${-4.2}" width="8" height="1.2" ${green}/>` +
      `<rect x="-4" y="-3" width="8" height="${STAND}" rx="1.4" fill="url(#jade)"/><rect x="-3" y="-2.5" width="6" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/>`;
    const dx = lean * STAND * LEAN / (2 * T), e = lean * TT / 2;   // the back runs from the top's inner edge, down and inward
    return `<polygon points="${e},-4 ${e},4 ${e + dx},${4 + STAND} ${e + dx},${-4 + STAND}" fill="url(#jade)"/>` +
      `<rect x="${-TT / 2}" y="-4" width="${TT}" height="8" rx=".8" ${ivory}/>` +
      `<rect x="${lean > 0 ? TT / 2 - 1.2 : -TT / 2}" y="-4" width="1.2" height="8" ${green}/>`;
  }
  // a face-down tile: jade top with a light rim, its edge below
  const back = (x, y, w, h, extra = '') =>
    `<g ${extra}>${edge(x, y + h - 1, w, thick(w, h) + 1, false)}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.8" fill="url(#jade)"/>` +
    `<rect x="${x + 1}" y="${y + .5}" width="${w - 2}" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/></g>`;
  // a face-up tile: ivory top with the real art, its edge below. turn: which way the art faces (0 = toward the
  // dealer; 90 / -90 / 180 for tiles lying in front of the other players), so only the art turns, never the edge
  const face = (x, y, w, h, k, turn = 0) => {
    const side = Math.abs(turn) === 90, aw = side ? h : w, ah = side ? w : h;   // the art's own width and height
    return `<g>${edge(x, y + h - 1, w, thick(w, h) + 1, true)}` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * .16}" fill="url(#ivory)" stroke="rgba(0,0,0,.06)" stroke-width=".5"/>` +
      `<g transform="translate(${x + w / 2} ${y + h / 2}) rotate(${turn})"><svg x="${-aw * .44}" y="${-ah * .42}" width="${aw * .88}" height="${ah * .84}" viewBox="0 0 60 80">${faceBody(k)}</svg></g></g>`;
  };
  // Hong Kong dice: ivory, with the 1 and 4 in red. Drawn around (0, 0).
  const PIPS = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.25, .25], [.5, .5], [.75, .75]],
    4: [[.28, .28], [.72, .28], [.28, .72], [.72, .72]], 5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]],
    6: [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]] };
  function die(n, s = 26) {
    const x = -s / 2, y = -s / 2;
    let o = `<rect x="${x}" y="${y + 3}" width="${s}" height="${s}" rx="${s * .22}" fill="#c2c2ba"/>` +
            `<rect x="${x}" y="${y + 2}" width="${s}" height="${s}" rx="${s * .22}" fill="#dcdcd6"/>` +
            `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * .22}" fill="url(#ivory)" stroke="rgba(0,0,0,.08)" stroke-width=".6"/>`;
    if (n === '?') return o + text(0, s * .18, '?', `font-size="${s * .5}" font-weight="600" fill="var(--muted)"`);
    PIPS[n].forEach(([px, py]) => o += `<circle cx="${x + px * s}" cy="${y + py * s}" r="${s * (n === 1 ? .15 : .085)}" fill="${n === 1 || n === 4 ? '#c8141c' : '#111'}"/>`);
    return o;
  }
  // one keyed piece at (x, y), optionally turned (r, degrees) and scaled (sc); from: [x, y] it flies in from
  const tf = (x, y, r = 0, sc = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${sc})`;
  // path: a list of [x, y, r, sc] it travels through on arrival (a one-off motion, like a dice throw)
  // fade: also fade in while flying in · exit: [x, y] it drifts to as it fades out
  const K = (key, x, y, inner, { r = 0, sc = 1, cls = '', from = null, path = null, fade = false, exit = null } = {}) =>
    `<g data-k="${key}" style="transform: ${tf(x, y, r, sc)}"${from ? ` data-from="${tf(from[0], from[1], from[2] || 0, from[3] || 1)}"` : ''}` +
    `${fade ? ' data-fade="1"' : ''}${exit ? ` data-exit="${tf(exit[0], exit[1])}"` : ''}` +
    `${path ? ` data-path="${path.map(p => tf(...p)).join('|')}"` : ''}><g class="${cls}">${inner}</g></g>`;
  // seat labels sit outside the walls, turned to face their side of the table
  const SEAT_AT = [[C, 330], [328, C], [C, 16], [12, C]], SEAT_ROT = [0, -90, 0, 90];
  const seatLabel = (s, words, hot) => K(`seat${s}:${words}:${hot}`, SEAT_AT[s][0], SEAT_AT[s][1],
    text(0, 4, words, `font-size="11" font-weight="600" letter-spacing=".04em" fill="${hot ? 'var(--red)' : 'var(--muted)'}"`), { r: SEAT_ROT[s] });
  const midLabel = (words, y = C + 4, size = 14) => words ? K(`mid:${words}`, C, y, text(0, 0, words, `font-size="${size}" font-weight="600" fill="var(--text)"`)) : '';

  class TableView {
    constructor(svg) {
      svg.setAttribute('viewBox', '0 0 340 340');
      svg.innerHTML = `<defs>
          <linearGradient id="jade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#127a5b"/><stop offset="1" stop-color="#0d6649"/></linearGradient>
          <linearGradient id="jadeLite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb89c"/><stop offset="1" stop-color="#5aa58a"/></linearGradient>
          <linearGradient id="ivory" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f3f3f0"/></linearGradient>
        </defs><g class="walls"></g><g class="over"></g>`;
      this.svg = svg;
      this.over = svg.querySelector('.over');
      this.walls = []; this.stacks = [];
      const walls = svg.querySelector('.walls');
      // the four walls go in from the back of the table forward (West, then the side walls, then the dealer's own),
      // so a nearer wall always covers the edge of one behind it
      const groups = [0, 1, 2, 3].map(() => document.createElementNS(NS, 'g'));
      [2, 1, 3, 0].forEach(s => walls.appendChild(groups[s]));
      for (let s = 0; s < 4; s++) {
        const wg = groups[s];
        wg.setAttribute('class', 'wall'); this.walls.push(wg);
        // draw each wall from the back of the table forward, so every stack's edge sits over the one behind it
        const order = [...Array(18).keys()];
        if (s === 1) order.reverse();
        const els = [];
        for (const i of order) {
          const [x, y, w, h] = stackRect(s, i);
          // (where a side wall runs past a corner, its stacks beside the other wall's end have their inner face up
          // against it, so there's none to see: the top of the left wall beside West's, and the stacks of the right
          // wall beside the end of the dealer's)
          const lean = s === 3 ? (y + h > IN ? 1 : 0) : s === 1 ? (y + h > IN2 && y < IN2 + LONG ? 0 : -1) : 0;
          // side walls' stacks lean, so a single tile's top drops along the lean (see .lean-r / .lean-l in the CSS)
          wg.insertAdjacentHTML('beforeend', stack(x, y, w, h, `class="stk${s === 3 ? ' lean-r' : s === 1 ? ' lean-l' : ''}"`, lean));
          els[i] = wg.lastElementChild;
        }
        this.stacks.push(els);
      }
    }

    /* Swap in the new pieces: keep and move the ones whose key is still there; new ones fly in from where they
       came from (data-from) or fade in; old ones fade out. */
    place(markup) {
      const tmp = document.createElementNS(NS, 'g');
      tmp.innerHTML = markup;
      const old = new Map(), added = [];
      [...this.over.children].forEach(e => old.set(e.dataset.k, e));
      [...tmp.children].forEach(n => {
        const k = n.dataset.k, e = old.get(k);
        if (e) {
          old.delete(k);
          delete e.dataset.leaving; e.style.opacity = '';
          e.style.transform = n.style.transform;
          if (e.innerHTML !== n.innerHTML) e.innerHTML = n.innerHTML;
        } else {
          const to = n.style.transform;
          if (n.dataset.path) {           // travels its path once, ending where it rests
            this.over.appendChild(n);
            const steps = n.dataset.path.split('|'), offs = [0, .38, .55, .72, .86];
            n.animate([...steps.map((t, j) => ({ transform: t, offset: offs[j] })), { transform: to, offset: 1 }],
              { duration: 1150, easing: 'cubic-bezier(.3, .7, .4, 1)' });
            return;
          }
          if (n.dataset.from) { n.style.transform = n.dataset.from; if (n.dataset.fade) n.style.opacity = '0'; } else n.style.opacity = '0';
          this.over.appendChild(n);
          added.push([n, to]);
        }
      });
      // let the browser see the new pieces where they start before sending them on (a layout read does it)
      if (added.length) { this.over.getBoundingClientRect(); added.forEach(([n, to]) => { n.style.opacity = ''; n.style.transform = to; }); }
      old.forEach(e => {
        if (e.dataset.leaving) return;
        e.dataset.leaving = '1'; e.style.opacity = '0';
        if (e.dataset.exit) e.style.transform = e.dataset.exit;
        setTimeout(() => { if (e.dataset.leaving) e.remove(); }, 450);
      });
    }

    // step, sub: where you are. dice: the three dice.
    // o (optional) draws the moments in between, for animations:
    //   seed: another shuffle layout · tumble, t: dice mid-roll, frame t · land: dice just landed
    //   layers: show the two layers of each wall separately (the bottom row, then the top layer placed on it)
    //   count: how far the count round the table has got · lit: how many stacks counted from the right
    //   stacks, hands, label: how many stacks have been dealt, each hand's size, and the words in the middle
    render(step, sub, dice, o = {}) {
      // the next hand keeps the table as play left it; only the seat names (and who deals) change
      if (step === 8) { o = { ...o, play: 6, nextHand: sub }; step = 7; sub = 2; }
      const total = dice[0] + dice[1] + dice[2], bs = (total - 1) % 4, bi = 18 - total;
      // seen straight down while the tiles are loose; tipped toward you (sides showing) once the rows are built
      this.svg.classList.toggle('flat', step <= 1 || (step === 2 && sub === 0));

      // stacks dealt so far, counted clockwise from the split; seq[n] is the n-th stack taken
      const seq = [];
      for (let n = 0, s = bs, i = bi - 1; n < 32; n++, i--) { if (i < 0) { s = (s + 3) % 4; i = 17; } seq.push([s, i]); }
      // tiles dealt so far (53 in all: 14 + 13 × 3): every two empties a stack, and an odd one leaves half a stack
      const hands = o.hands ?? (step === 6 ? [[4, 0, 0, 0], [12, 12, 12, 12], [14, 13, 13, 13]][sub] : [14, 13, 13, 13]);
      // once play starts, each turn draws one more tile from the same place, carrying on clockwise
      const draws = step === 7 && sub === 2 ? Math.ceil((o.play || 0) / 2) : 0;
      const tilesOut = (step < 6 ? 0 : hands.reduce((a, b) => a + b, 0)) + draws;
      const full = Math.floor(tilesOut / 2), half = tilesOut % 2 ? seq[full].join(':') : null;
      const dealt = new Set(seq.slice(0, full).map(([s, i]) => s + ':' + i));

      // the walls (and, before they exist, the loose tiles)
      const look = [[], [], [], []];   // each stack's opacity, offset and height, to work out which edges show
      for (let s = 0; s < 4; s++) {
        const building = step === 2 && sub >= 1;
        const [ox, oy] = building ? OUT[s] : [0, 0];
        this.walls[s].style.opacity = 1;
        this.walls[s].style.transform = `translate(${ox}px, ${oy}px)`;
        for (let i = 0; i < 18; i++) {
          let lite = step === 2 && sub === 1 && !o.layers, counted = false, op = step === 0 ? 0 : 1, shift = [0, 0], r = 0;
          if (step <= 1 || (step === 2 && sub === 0)) {
            const [lx, ly, lr] = loose(step, sub, o, s, i), [cx, cy] = centre(s, i);
            shift = [lx - cx, ly - cy]; r = lr;
          }
          if ((step === 4 && sub === 2) || step === 5) op = s === bs ? 1 : .3;
          if (step >= 5 && s === bs && i >= bi) { if (step === 5 && sub === 0) counted = i >= 18 - (o.lit ?? total); else lite = true; }
          if (((step === 5 && sub === 1) || step >= 6) && s === bs && i < bi) shift = TO_LEFT_END[s];
          if (dealt.has(s + ':' + i)) op = .08;
          // replacements come from the end of the wall: the stack just right of the split
          if (step === 7 && sub >= 1 && s === bs && i === bi) op = .08;
          const g = this.stacks[s][i], top = g.querySelector('.face');
          g.classList.toggle('single', (!!o.layers && step === 2 && sub === 1) || half === s + ':' + i);
          top.style.fill = lite ? 'url(#jadeLite)' : 'url(#jade)';
          top.style.stroke = counted ? 'var(--red)' : 'none';
          top.style.strokeWidth = counted ? '1.4' : '0';
          g.style.opacity = op;
          g.classList.toggle('gone', op < .1);   // taken: just a faint outline of where it stood
          g.style.transform = `translate(${shift[0]}px, ${shift[1]}px) rotate(${r}deg)`;
          look[s][i] = { op, shift: shift.join(','), single: g.classList.contains('single') };
        }
      }
      // In the side walls the stacks run toward you, one in front of the next, so a stack's edge is hidden by the
      // stack in front of it (otherwise it peeks out between them as stripes). It shows only where nothing stands in
      // front: at the near end, or once that stack has been taken or moved apart at the split.
      const walled = step >= 3 || (step === 2 && sub >= 1);
      [1, 3].forEach(s => {
        for (let i = 0; i < 18; i++) {
          const ni = s === 1 ? i - 1 : i + 1, me = look[s][i], nb = look[s][ni];
          const hidden = walled && !!nb && !nb.single && nb.shift === me.shift && nb.op >= me.op;
          this.stacks[s][i].classList.toggle('covered', hidden);
        }
      });

      const opt = o; o = '';

      // the top layer of each wall, as its own tiles: loose in the scattered group until it's placed on its row
      if (opt.layers && step >= 1 && step <= 3) {
        // back of the table first, and each side wall from its far end, so nearer tiles cover the edges behind them
        for (const s of [2, 1, 3, 0]) for (let n = 0; n < 18; n++) {
          const i = s === 1 ? 17 - n : n;
          const [, , w, h] = stackRect(s, i), [cx, cy] = centre(s, i);
          let x, y, r = 0, placed = false;
          if (step === 1 || (step === 2 && sub <= 1)) [x, y, r] = loose(1, 1, { seed: (opt.seed || 0) + 3 }, s, i);
          else { const [ox, oy] = step === 2 ? OUT[s] : [0, 0]; x = cx + ox; y = cy + oy; placed = true; }
          // on a side wall, a placed tile's edge shows only at the near end
          const covered = placed && s % 2 === 1 && i !== (s === 1 ? 0 : 17);
          o += K(`top${s}-${i}`, x, y, tile(w, h, covered), { r });
        }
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
        // · 2: every seat name moves round one, so they're the new East and dealer
        const nh = opt.nextHand;
        SEAT_AT.forEach((_, s) => {
          const wind = nh === 2 ? (s + 3) % 4 : s, dealer = wind === 0;
          o += seatLabel(s, dealer ? 'EAST · DEALER' : SEATS[wind].toUpperCase(), nh === 1 ? s === 1 : dealer);
        });
      } else if (step >= 4) {                                  // no compass labels while the walls are built
        // during play, whoever's turn it is lights up
        const turn = step === 7 && sub === 2 && opt.play !== undefined ? TURNS[Math.max(0, Math.ceil(opt.play / 2) - 1)] : null;
        SEAT_AT.forEach((_, s) => {
          const hot = turn !== null ? s === turn : s === 0 || (((step === 4 && sub === 2) || step === 5) && s === bs);
          const dealer = s === 0 && step >= 4;
          o += seatLabel(s, dealer ? 'EAST · DEALER' : SEATS[s].toUpperCase(), hot && (s !== 0 || dealer || turn !== null));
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
      if (step === 4 && sub === 0 && !opt.pick) {
        const throwing = !!opt.tumble;
        dice.forEach((d, k) => {
          const x = C - 33 + k * 33, y = C - 3, spin = [1, -1, 1][k];
          // in the hand → high in the air → first bounce → up a little → second bounce → (rests at x, y)
          const path = [[C - 14 + k * 14, 236, spin * -340 - k * 40, 1.5], [x + [-10, 6, 14][k], y + 34, spin * -130, 1.05],
            [x + [-3, 1, 5][k], y + 18, spin * -70, 1.22], [x + [4, -3, -5][k], y + 6, spin * -22, 1], [x + [2, -1, -2][k], y + 2, spin * -8, 1.07]];
          o += K(`d${k}`, x, y, `<ellipse cx="2" cy="16" rx="13" ry="3.5" fill="rgba(0,0,0,.12)"/>` + die(d), throwing ? { path } : {});
        });
        if (!throwing) o += K('sum', C, C + 34, text(0, 0, `= ${total}`, 'font-size="14" font-weight="600" fill="var(--text)"'));
      }
      if (step === 2 && sub === 0) [[C, 270], [270, C], [C, 70], [70, C]].forEach(([x, y], s) => o += K(`pl${s}`, x, y, text(0, 4, '36', 'font-size="11" font-weight="600" fill="var(--muted)"')));
      if (step === 2 && sub === 2) o += midLabel('18 stacks × 2');
      // counting round the table, from the dealer: each player's number shows the latest count to reach them
      if (step === 4 && sub >= 1) {
        const pos = [[C, 230], [230, C + 6], [C, 116], [110, C + 6]], last = [0, 0, 0, 0];
        const upTo = opt.count ?? total, at = (upTo - 1) % 4, done = upTo === total;
        for (let n = 1; n <= upTo; n++) last[(n - 1) % 4] = n;
        last.forEach((n, s) => {
          if (!n) return;
          const now = s === at, col = done && s === bs ? 'var(--red)' : now ? 'var(--text)' : 'var(--faint)';
          const [x, y] = pos[s];
          o += K(`c${s}:${n}`, x, y, text(0, 0, n, `font-size="16" font-weight="700" fill="${col}"`), { from: [x, y + 12], fade: true, exit: [x, y - 12] });
        });
      }
      // counting stacks from the right end of the broken wall: the number travels along with the count
      if (step === 5 && sub === 0) {
        const lit = opt.lit ?? total, [cx, cy] = centre(bs, 18 - lit);   // (lit stacks are outlined in red, above)
        const [ix, iy] = [[0, -22], [-26, 0], [0, 24], [26, 0]][bs];
        o += K('lit', cx + ix, cy + iy, `<circle r="10" fill="var(--red)"/>` + text(0, 4, lit, 'font-size="11" font-weight="700" fill="#fff"'));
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
        const tw = 11, th = 16.5, row = 297 + th / 2;   // below the side walls' near ends, edges and all
        // the others' tiles stand up facing them, backs to the middle of the table: from the dealer's seat you see
        // each one's thin top (ivory face side, green back side) and its green back. West's backs face you; North's
        // and South's lean toward the middle, like the inner faces of their walls.
        const HANDBACK = [null, standing(-1), standing(0), standing(1)];
        n.forEach((cnt, s) => {
          if (s === 0) {
            // step 7: two tiles are flowers (set aside at the right), replaced from the back of the wall; then the
            // dealer's last tile goes out as the discard
            const flowering = step === 7, discarding = step === 7 && sub === 2;
            const inRow = flowering ? (sub >= 1 ? 14 - (discarding ? 1 : 0) : 12) : cnt;
            const x0 = C - ((inRow + (flowering ? 2 : 0)) * (tw + 1) + (flowering ? 6 : 0)) / 2 + tw / 2;
            for (let j = 0; j < Math.min(cnt, flowering ? 12 : cnt); j++) o += K(`h0-${j}`, x0 + j * (tw + 1), row, face(-tw / 2, -th / 2, tw, th, HAND[j]), { from: fromStack(0, j) });
            if (flowering) {
              const tail = centre(bs, bi);
              FLOWERS.forEach((k, f) => o += K(`h0-${12 + f}`, x0 + (inRow + f) * (tw + 1) + 6, row, face(-tw / 2, -th / 2, tw, th, k)));
              if (sub >= 1) [12, 13].forEach((j, f) => {
                o += discarding && j === 13 ? K(`rep${f}`, ...DISCARD_AT[0], face(-tw / 2, -th / 2, tw, th, HAND[j]), { sc: 1.4 })
                  : K(`rep${f}`, x0 + j * (tw + 1), row, face(-tw / 2, -th / 2, tw, th, HAND[j]), { from: tail });
              });
            }
            return;
          }
          for (let k = 0; k < cnt; k++) {
            const off = (k - (cnt - 1) / 2) * 9, from = fromStack(s, k);
            if (s === 1) o += K(`h1-${k}`, 298, C - off, HANDBACK[1], { from });
            if (s === 2) o += K(`h2-${k}`, C - off, 40, HANDBACK[2], { from });
            if (s === 3) o += K(`h3-${k}`, 43, C + off, HANDBACK[3], { from });
          }
        });
        // play: after the dealer's discard, South, West and North each draw the next tile from the wall (it joins the
        // end of their hand), then discard one face up in front of them. opt.play counts the moves: 1 South draws,
        // 2 South discards, 3 West draws, and so on.
        if (step === 7 && sub === 2 && opt.play !== undefined) {
          TURNS.forEach((s, t) => {
            const drewAt = 2 * t + 1, end = [null, [298, C - 68], [C - 68, 40], [43, C + 68]][s];
            const [ws, wi] = seq[Math.floor((53 + t) / 2)];
            if (opt.play === drewAt) o += K(`dr${s}`, ...end, HANDBACK[s], { from: centre(ws, wi) });
            if (opt.play > drewAt) o += K(`dc${s}`, ...DISCARD_AT[s], s % 2 ? face(-th / 2, -tw / 2, th, tw, PLAYED[t], [0, -90, 180, 90][s]) : face(-tw / 2, -th / 2, tw, th, PLAYED[t], 180), { sc: 1.4, from: end });
          });
        }
        // during the deal, each player's total sits beside their hand
        if (step === 6) [[C + 104, 303], [298, C - 76], [C + 76, 40], [43, C + 76]].forEach(([x, y], s) => {
          if (n[s]) o += K(`n${s}`, x, y, `<circle r="10" fill="var(--text)"/>` + text(0, 4, n[s], 'font-size="11" font-weight="700" fill="#fff"'));
        });
      }
      // where to take tiles from, outlined in red with an arrow along the wall the way the taking goes: while dealing
      // and in play, the next stack (carrying on clockwise); while swapping flowers, the end of the wall just right
      // of the split (replacements work back from there, the other way)
      const mark = (ms, mi, rev) => {
        const [cx, cy] = centre(ms, mi);
        const g = this.stacks[ms][mi].querySelector('.face');
        g.style.stroke = 'var(--red)'; g.style.strokeWidth = '1.6';
        // the arrow sits just inside the stack, pointing the way the taking goes
        const inward = [[0, -1], [-1, 0], [0, 1], [1, 0]][ms], cw = [[-1, 0], [0, 1], [1, 0], [0, -1]][ms];
        const dir = rev ? [-cw[0], -cw[1]] : cw;
        const ax = cx + inward[0] * 16, ay = cy + inward[1] * 16, a = Math.atan2(dir[1], dir[0]) * 180 / Math.PI;
        o += K('drawdir', ax, ay, `<path d="M -7 0 H 6 M 2 -4 L 6 0 L 2 4" fill="none" stroke="var(--red)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`, { r: a });
      };
      if (step === 6 && tilesOut < 53) mark(...seq[full], false);   // dealing: the next stack to take
      if (opt.draw) mark(...seq[full], false);   // play: the tile left on the half-taken stack, or the next one
      if (opt.flowers) mark(bs, sub === 0 ? bi : bi + 1, true);
      this.place(o);
    }
  }
  // the pips alone, for the dice buttons in the steps
  const diePips = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS[n].map(([px, py]) =>
    `<circle cx="${px * 100}" cy="${py * 100}" r="${n === 1 ? 15 : 8.5}" fill="${n === 1 || n === 4 ? '#c8141c' : '#111'}"/>`).join('')}</svg>`;
  return { TableView, diePips };
})();
