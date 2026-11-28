/* The top-down table picture. It shows the table for any step and sub-step.
   Tiles use Mahjong Coach's treatment: jade-green backs with a darker edge and a light rim along the top,
   ivory faces with a grey edge, and the real tile faces (js/tiles.js).
   The dealer (East) sits at the bottom. Walls have 18 stacks; index 0 is that player's leftmost stack, and going
   clockwise round the table means a lower index.

   Moving smoothly: the walls are drawn once and only their styles change, so they glide. Everything else (dice,
   loose tiles, hands, labels) is drawn fresh each time, but every piece carries a key: a piece with the same key as
   one already showing moves to its new place, a new piece fades in, and a piece that's gone fades out. */

const TABLE = (() => {
  const W = 11, LO = 71, HI = 269, C = 170, NS = 'http://www.w3.org/2000/svg';
  const D = 2.4;                                                // a tile's 3D edge, drawn below its face
  const OUT = [[0, 12], [12, 0], [0, -12], [-12, 0]];           // walls sit back while being built
  const TO_RIGHT_END = [[4, 0], [0, -4], [-4, 0], [0, 4]];      // the split nudges the back of the wall
  const HAND = [0, 1, 2, 10, 11, 12, 13, 21, 22, 22, 27, 31, 31, 33];   // a sample hand, face up in front of the dealer
  const FLOWERS = [[34, 39], [], [], []];                       // only the dealer has flowers, to keep it simple

  // Tiles are 2:3, like Mahjong Coach's. In a wall they lie face down with the short side along the wall, so from
  // above each stack is a narrow rectangle running toward the middle of the table.
  const LONG = 15;                                              // a tile's long side (its short side is W - 1 = 10)
  // Pushed together, the walls make a pinwheel (a # shape), as at a real table: each wall runs past the corner on
  // its builder's left and stops short on their right, where the next wall's end crosses in front of it.
  // The inside of the square is IN to IN2. Each wall is 18 stacks long (198): one end touches the next wall's
  // inside edge, and the other runs right across the corner and about a tile's length past it.
  const IN = 87, IN2 = 253, LEN = 18 * W;
  function stackRect(seat, i) {                                 // the whole footprint of one stack, edge included
    if (seat === 0) return [IN2 - LEN + i * W, IN2, W - 1, LONG + D];             // bottom: East, overhangs on the left
    if (seat === 1) return [IN2, IN + LEN - (i + 1) * W, LONG, W];                // right: South, overhangs at the bottom
    if (seat === 2) return [IN + LEN - (i + 1) * W, IN - LONG - D, W - 1, LONG + D]; // top: West, overhangs on the right
    return [IN - LONG, IN2 - LEN + i * W, LONG, W];                               // left: North, overhangs at the top
  }
  const text = (x, y, t, a = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${a}>${t}</text>`;

  // a face-down tile (or stack) seen from above and a little in front: jade face, dark edge, light top rim
  const back = (x, y, w, h, extra = '') =>
    `<g ${extra}><rect x="${x}" y="${y + D * .5}" width="${w}" height="${h - D * .5}" rx="1.8" fill="#053628"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D * .5}" rx="1.8" fill="#08493a"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D}" rx="1.8" fill="url(#jade)"/>` +
    `<rect x="${x + 1}" y="${y + .5}" width="${w - 2}" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/></g>`;
  // a face-up tile: ivory face with the real art, grey edge
  const face = (x, y, w, h, k) =>
    `<g><rect x="${x}" y="${y + D * .5}" width="${w}" height="${h - D * .5}" rx="${w * .16}" fill="#c2c2ba"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D * .5}" rx="${w * .16}" fill="#dcdcd6"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D}" rx="${w * .16}" fill="url(#ivory)" stroke="rgba(0,0,0,.06)" stroke-width=".5"/>` +
    `<svg x="${x + w * .06}" y="${y + (h - D) * .08}" width="${w * .88}" height="${(h - D) * .84}" viewBox="0 0 60 80">${faceBody(k)}</svg></g>`;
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
  // one keyed piece, placed at (x, y), optionally turned (r, degrees) and scaled (sc); cls goes on the inside
  const K = (key, x, y, inner, { r = 0, sc = 1, cls = '' } = {}) =>
    `<g data-k="${key}" style="transform: translate(${x}px, ${y}px) rotate(${r}deg) scale(${sc})"><g class="${cls}">${inner}</g></g>`;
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
      this.over = svg.querySelector('.over');
      this.walls = []; this.stacks = [];
      const walls = svg.querySelector('.walls');
      for (let s = 0; s < 4; s++) {
        const wg = document.createElementNS(NS, 'g');
        wg.setAttribute('class', 'wall'); walls.appendChild(wg); this.walls.push(wg);
        // draw each wall from the back of the table forward, so every stack's edge sits over the one behind it
        const order = [...Array(18).keys()];
        if (s === 1) order.reverse();
        const els = [];
        for (const i of order) {
          const [x, y, w, h] = stackRect(s, i);
          wg.insertAdjacentHTML('beforeend', back(x, y, w, h, 'class="stk"'));
          els[i] = wg.lastElementChild;
        }
        this.stacks.push(els);
      }
    }

    /* Swap in the new pieces: keep and move the ones whose key is still there, fade in new ones, fade out old ones. */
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
          n.style.opacity = '0';
          this.over.appendChild(n);
          added.push(n);
        }
      });
      // let the browser see the new pieces at 0 before fading them in (a layout read does it without waiting a frame)
      if (added.length) { this.over.getBoundingClientRect(); added.forEach(n => { n.style.opacity = ''; }); }
      old.forEach(e => {
        if (e.dataset.leaving) return;
        e.dataset.leaving = '1'; e.style.opacity = '0';
        setTimeout(() => { if (e.dataset.leaving) e.remove(); }, 450);
      });
    }

    // step, sub: where you are. dice: the three dice.
    // o (optional) draws the moments in between, for animations:
    //   seed: another shuffle layout · tumble: dice mid-roll (shown tilted) · land: dice just landed
    //   count: how far the count round the table has got · lit: how many stacks counted from the right
    //   stacks, hands, label: how many stacks have been dealt, each hand's size, and the words in the middle
    render(step, sub, dice, o = {}) {
      const total = dice[0] + dice[1] + dice[2], bs = (total - 1) % 4, bi = 18 - total;

      // step 8: the next hand. sub 0: the dealer won (or nobody did) and deals again · 1: the deal passes to the
      // dealer's right · 2: every seat name moves round one, so the player on the right is the new East
      if (step === 8) {
        this.walls.forEach(w => { w.style.opacity = 0; });
        const pos = [[C, 262], [262, C], [C, 78], [78, C]], lbl = [[C, 304], [306, C], [C, 36], [34, C]];
        const ZH = ['東', '南', '西', '北'], dealerAt = sub === 0 ? 0 : 1;
        let g = '';
        if (sub === 1) g += K('arrow', 0, 0, `<path d="M ${C + 30} ${262 - 4} Q ${262 - 4} ${262 - 4} ${262 - 4} ${C + 30}" fill="none" stroke="var(--red)" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
          <path d="M ${262 - 12} ${C + 40} l 8 -10 l 8 10" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
        pos.forEach(([x, y], p) => {
          const wind = sub === 2 ? (p + 3) % 4 : p, isDealer = p === dealerAt && sub !== 1, ring = sub === 1 && p === 1;
          g += K(`chair${p}`, x, y, `<circle r="22" fill="${isDealer ? 'var(--red)' : '#fff'}" stroke="${isDealer || ring || (sub === 1 && p === 0) ? 'var(--red)' : 'var(--line)'}" stroke-width="${ring ? 2.5 : 1.5}"/>` +
            `<text y="7" text-anchor="middle" font-family="${SERIF}" font-size="20" font-weight="700" fill="${isDealer ? '#fff' : 'var(--text)'}">${ZH[wind]}</text>`);
          const words = SEATS[wind].toUpperCase() + (isDealer ? ' · DEALER' : '');
          g += K(`nl${p}:${words}`, lbl[p][0], lbl[p][1], text(0, 4, words, `font-size="11" font-weight="600" letter-spacing=".04em" fill="${isDealer ? 'var(--red)' : 'var(--muted)'}"`), { r: SEAT_ROT[p] });
        });
        g += midLabel(['Dealer deals again', 'Pass the phone', 'New East deals'][sub], C + 5);
        this.place(g);
        return;
      }

      // stacks dealt so far, counted clockwise from the split
      const dealtN = o.stacks ?? (step === 6 ? [2, 24, 27][sub] : step === 7 ? 27 : 0);
      const dealt = new Set();
      for (let n = 0, s = bs, i = bi - 1; n < dealtN; n++, i--) { if (i < 0) { s = (s + 3) % 4; i = 17; } dealt.add(s + ':' + i); }

      for (let s = 0; s < 4; s++) {
        const wallOn = step >= 3 || (step === 2 && sub >= 1);
        const [ox, oy] = step === 2 ? OUT[s] : [0, 0];
        this.walls[s].style.opacity = wallOn ? 1 : 0;
        this.walls[s].style.transform = `translate(${ox}px, ${oy}px)`;
        for (let i = 0; i < 18; i++) {
          let lite = step === 2 && sub === 1, counted = false, op = 1, shift = [0, 0];
          if ((step === 4 && sub === 2) || step === 5) op = s === bs ? 1 : .3;
          if (step >= 5 && s === bs && i >= bi) { if (step === 5 && sub === 0) counted = i >= 18 - (o.lit ?? total); else lite = true; }
          if (((step === 5 && sub === 1) || step >= 6) && s === bs && i >= bi) shift = TO_RIGHT_END[s];
          if (dealt.has(s + ':' + i)) op = .1;
          if (step === 7 && sub >= 1 && s === bs && i === 17) op = .1;    // a replacement taken from the back
          const g = this.stacks[s][i], top = g.children[2];
          top.style.fill = lite ? 'url(#jadeLite)' : 'url(#jade)';
          top.style.stroke = counted ? 'var(--red)' : 'none';
          top.style.strokeWidth = counted ? '1.4' : '0';
          g.style.opacity = op;
          g.style.transform = `translate(${shift[0]}px, ${shift[1] - (counted ? 1.5 : 0)}px)`;
        }
      }

      const opt = o; o = '';
      // seats
      if (step === 0 && (sub < 2 || sub === 3)) {               // sub 3: a dealer picked without dice (simple mode)
        [[C, 312], [312, C], [C, 28], [28, C]].forEach(([x, y], s) => {
          const east = (sub === 1 || sub === 3) && s === 0;
          o += K(`chair${s}:${east}`, x, y, `<circle r="15" fill="${east ? 'var(--red)' : '#fff'}" stroke="${east ? 'var(--red)' : 'var(--line)'}" stroke-width="1.5"/>` +
            (east ? `<text y="5" text-anchor="middle" font-family="${SERIF}" font-size="15" font-weight="700" fill="#fff">東</text>` : ''));
        });
        if (sub === 3) o += K('dealer', C, 288, text(0, 0, 'DEALER', 'font-size="11" font-weight="600" letter-spacing=".04em" fill="var(--red)"'));
      } else {
        SEAT_AT.forEach((_, s) => {
          const hot = s === 0 || (((step === 4 && sub === 2) || step === 5) && s === bs);
          o += seatLabel(s, s === 0 ? 'EAST · DEALER' : SEATS[s].toUpperCase(), hot);
        });
      }
      if (step === 0 && sub === 2) {   // counter-clockwise arrow
        o += K('ccw', 0, 0, `<path d="M ${C + 46} ${C + 30} A 56 56 0 1 0 ${C + 30} ${C + 46}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 4"/>
              <path d="M ${C + 38} ${C + 25} l 9 6 l 3 -10" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`);
        o += midLabel('counter-clockwise', C + 4, 11);
      }
      // dice in the middle: while tumbling they drift and turn, then settle in a row
      if (step === 0 && sub === 1) [0, 1, 2].forEach(k => o += K(`d${k}`, C - 33 + k * 33, C - 3, die('?')));
      if (step === 4 && sub === 0) {
        dice.forEach((d, k) => o += K(`d${k}`, C - 33 + k * 33 + (opt.tumble ? ((d * 13 + k * 7) % 15) - 7 : 0),
          C - 3 + (opt.tumble ? ((k * 7 + d * 5) % 17) - 8 : 0), die(d), { r: opt.tumble ? ((d * 47 + k * 61) % 140) - 70 : 0 }));
        if (!opt.tumble) o += K('sum', C, C + 34, text(0, 0, `= ${total}`, 'font-size="14" font-weight="600" fill="var(--text)"'));
      }
      // shuffle: the same 48 tiles slide from a neat block into a jumble and keep moving
      if (step === 1) {
        const sd = opt.seed || 0;
        for (let n = 0; n < 48; n++) {
          const neat = sub === 0;
          const x = neat ? C - 47 + (n % 8) * 13 : 101 + ((n * 53 + sd * 37) % 140), y = neat ? C - 45 + Math.floor(n / 8) * 18 : 105 + ((n * 37 + sd * 59) % 136);
          o += K(`t${n}`, x, y, back(-5, -(15 + D) / 2, 10, 15 + D), { r: neat ? 0 : ((n * 29 + sd * 41) % 180) - 90 });
        }
      }
      // piles of 36 before building
      if (step === 2 && sub === 0) {
        [[C, 262], [262, C], [C, 78], [78, C]].forEach(([cx, cy], p) => {
          for (let n = 0; n < 12; n++) o += K(`p${p}-${n}`, cx - 23 + (n % 6) * 9, cy - 8 + Math.floor(n / 6) * 15, back(-4, -(12 + D) / 2, 8, 12 + D));
          o += K(`pl${p}`, cx, cy + 26, text(0, 0, '36', 'font-size="11" font-weight="600" fill="var(--muted)"'));
        });
      }
      if (step === 2 && sub === 2) o += midLabel('18 stacks × 2');
      // counting round the table, from the dealer
      if (step === 4 && sub >= 1) {
        const pos = [[C, 252], [234, C + 4], [C, 96], [106, C + 4]], counts = [[], [], [], []];
        for (let n = 1; n <= (opt.count ?? total); n++) counts[(n - 1) % 4].push(n);
        counts.forEach((c, s) => { if (c.length) o += K(`c${s}`, pos[s][0], pos[s][1], text(0, 0, c.join(' · '), `font-size="12" font-weight="${s === bs ? 700 : 500}" fill="${s === bs ? 'var(--red)' : 'var(--muted)'}"`)); });
      }
      // the count on the broken wall
      if (step === 5 && sub === 0) {
        const [x, y, w, h] = stackRect(bs, bi), [x2, y2, w2, h2] = stackRect(bs, 17);
        const mx = (Math.min(x, x2) + Math.max(x + w, x2 + w2)) / 2, my = (Math.min(y, y2) + Math.max(y + h, y2 + h2)) / 2;
        const inX = [0, -30, 0, 30][bs], inY = [-22, 0, 26, 0][bs];
        o += K('lit', mx + inX, my + inY + 4, text(0, 0, opt.lit ?? total, 'font-size="15" font-weight="700" fill="var(--red)"'));
      }
      // hands: the dealer's face up at the bottom, the others' standing (seen from behind)
      if (step >= 6) {
        const n = opt.hands ?? (step === 6 ? [[4, 0, 0, 0], [12, 12, 12, 12], [14, 13, 13, 13]][sub] : [14, 13, 13, 13]);
        const discarding = step === 7 && sub === 2;
        n.forEach((cnt, s) => {
          const fl = step === 7 ? FLOWERS[s] : [], flc = step === 7 && sub === 0 ? 'pop' : '';
          if (s === 0) {
            const tw = 12, th = 18 + D, inHand = discarding ? cnt - 1 : cnt, all = inHand + fl.length;
            const x0 = C - (all * (tw + 1) + (fl.length ? 5 : 0)) / 2 + tw / 2;
            HAND.slice(0, cnt).forEach((k, j) => {
              // the discard is the dealer's last tile: it slides out of the hand into the middle and grows
              o += j === inHand ? K(`h0-${j}`, C, C - 2, face(-tw / 2, -th / 2, tw, th, k), { sc: 1.5 })
                : K(`h0-${j}`, x0 + j * (tw + 1), 293 + th / 2, face(-tw / 2, -th / 2, tw, th, k));
            });
            fl.forEach((k, j) => o += K(`f0-${j}`, x0 + (inHand + j) * (tw + 1) + 5, 293 + th / 2, face(-tw / 2, -th / 2, tw, th, k), { cls: flc }));
            return;
          }
          for (let k = 0; k < cnt; k++) {
            const off = (k - (cnt - 1) / 2) * 9;
            if (s === 1) o += K(`h1-${k}`, 298, C - off, back(-6, -(8 + D * .5) / 2, 12, 8 + D * .5));
            if (s === 2) o += K(`h2-${k}`, C - off, 40, back(-4, -(12 + D) / 2, 8, 12 + D));
            if (s === 3) o += K(`h3-${k}`, 43, C + off, back(-6, -(8 + D * .5) / 2, 12, 8 + D * .5));
          }
        });
        if (step === 6) o += midLabel(opt.hands ? (opt.label || '') : ['Dealer: 4', 'Everyone: 12', 'Dealer 14 · others 13'][sub], C + 4, 13);
        if (discarding) o += K('disc', C, C + 30, text(0, 0, 'Dealer discards', 'font-size="12" font-weight="500" fill="var(--muted)"'));
      }
      this.place(o);
    }
  }
  // the pips alone, for the dice buttons in the steps
  const diePips = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS[n].map(([px, py]) =>
    `<circle cx="${px * 100}" cy="${py * 100}" r="${n === 1 ? 15 : 8.5}" fill="${n === 1 || n === 4 ? '#c8141c' : '#111'}"/>`).join('')}</svg>`;
  return { TableView, diePips };
})();
