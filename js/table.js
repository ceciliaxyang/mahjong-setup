/* The top-down table picture. It shows the table for any step and sub-step.
   Tiles use Mahjong Coach's treatment: jade-green backs with a darker edge and a light rim along the top,
   ivory faces with a grey edge, and the real tile faces (js/tiles.js).
   You sit at the bottom as East. Walls have 18 stacks; index 0 is that player's leftmost stack, and going
   clockwise round the table means a lower index. */

const TABLE = (() => {
  const W = 11, LO = 71, HI = 269, C = 170, NS = 'http://www.w3.org/2000/svg';
  const D = 2.4;                                                // a tile's 3D edge, drawn below its face
  const OUT = [[0, 12], [12, 0], [0, -12], [-12, 0]];           // walls sit back while being built
  const TO_RIGHT_END = [[4, 0], [0, -4], [-4, 0], [0, 4]];      // the split nudges the back of the wall
  const MY_HAND = [0, 1, 2, 10, 11, 12, 13, 21, 22, 22, 27, 31, 31, 33];   // a sample hand, face up in front of you
  const FLOWERS = [[34, 39], [], [], []];                    // only you (the dealer) have flowers, to keep it simple
  const DISCARD = 30;

  // Tiles are 2:3, like Mahjong Coach's. In a wall they lie face down with the short side along the wall, so from
  // above each stack is a narrow rectangle running toward the middle of the table.
  const LONG = 15;                                                // a tile's long side (its short side is W - 1 = 10)
  function stackRect(seat, i) {                                 // the whole footprint of one stack, edge included
    if (seat === 0) return [LO + i * W, 271, W - 1, LONG + D];    // bottom: East
    if (seat === 1) return [271, HI - (i + 1) * W, LONG, W];      // right: South
    if (seat === 2) return [HI - (i + 1) * W, 69 - LONG - D, W - 1, LONG + D];   // top: West
    return [69 - LONG, LO + i * W, LONG, W];                      // left: North
  }
  const text = (x, y, t, a = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${a}>${t}</text>`;

  // a face-down tile (or stack) seen from above and a little in front: jade face, dark edge, light top rim
  const back = (x, y, w, h, extra = '') =>
    `<g ${extra}><rect x="${x}" y="${y + D * .5}" width="${w}" height="${h - D * .5}" rx="1.8" fill="#053628"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D * .5}" rx="1.8" fill="#08493a"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D}" rx="1.8" fill="url(#jade)"/>` +
    `<rect x="${x + 1}" y="${y + .5}" width="${w - 2}" height=".8" rx=".4" fill="rgba(150,235,200,.45)"/></g>`;
  // a face-up tile: ivory face with the real art, grey edge
  const face = (x, y, w, h, k, extra = '') =>
    `<g ${extra}><rect x="${x}" y="${y + D * .5}" width="${w}" height="${h - D * .5}" rx="${w * .16}" fill="#c2c2ba"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D * .5}" rx="${w * .16}" fill="#dcdcd6"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h - D}" rx="${w * .16}" fill="url(#ivory)" stroke="rgba(0,0,0,.06)" stroke-width=".5"/>` +
    `<svg x="${x + w * .06}" y="${y + (h - D) * .08}" width="${w * .88}" height="${(h - D) * .84}" viewBox="0 0 60 80">${faceBody(k)}</svg></g>`;
  // Hong Kong dice: ivory, with the 1 and 4 in red
  const PIPS = { 1: [[.5, .5]], 2: [[.28, .28], [.72, .72]], 3: [[.25, .25], [.5, .5], [.75, .75]],
    4: [[.28, .28], [.72, .28], [.28, .72], [.72, .72]], 5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]],
    6: [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]] };
  function die(x, y, s, n, rot = 0, cls = '') {
    let o = `<g class="${cls}" transform="rotate(${rot} ${x + s / 2} ${y + s / 2})">` + `<rect x="${x}" y="${y + 3}" width="${s}" height="${s}" rx="${s * .22}" fill="#c2c2ba"/>` +
            `<rect x="${x}" y="${y + 2}" width="${s}" height="${s}" rx="${s * .22}" fill="#dcdcd6"/>` +
            `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * .22}" fill="url(#ivory)" stroke="rgba(0,0,0,.08)" stroke-width=".6"/>`;
    if (n === '?') return o + text(x + s / 2, y + s * .68, '?', `font-size="${s * .5}" font-weight="600" fill="var(--muted)"`) + '</g>';
    const red = n === 1 || n === 4;
    PIPS[n].forEach(([px, py]) => o += `<circle cx="${x + px * s}" cy="${y + py * s}" r="${s * (n === 1 ? .15 : .085)}" fill="${red ? '#c8141c' : '#111'}"/>`);
    return o + '</g>';
  }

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

    // step, sub: where you are. dice: the three dice.
    // o (optional) draws the moments in between, for animations:
    //   seed: another shuffle layout · tumble: dice mid-roll (shown tilted) · land: dice just landed
    //   count: how far the count round the table has got · lit: how many stacks counted from the right
    //   stacks, hands, label: how many stacks have been dealt, each hand's size, and the words in the middle
    render(step, sub, dice, o = {}) {
      const total = dice[0] + dice[1] + dice[2], bs = (total - 1) % 4, bi = 18 - total;

      // step 8: the next hand. sub 0: the dealer won and deals again · 1: the deal passes to the dealer's right
      // · 2: every seat name moves round one, so the player on the right is the new East
      if (step === 8) {
        this.walls.forEach(w => { w.style.opacity = 0; });
        const pos = [[C, 262], [262, C], [C, 78], [78, C]], lbl = [[C, 304], [306, C], [C, 36], [34, C]];
        const ZH = ['東', '南', '西', '北'], dealerAt = sub === 0 ? 0 : 1;
        let g = '';
        if (sub === 1) g += `<path d="M ${C + 30} ${262 - 4} Q ${262 - 4} ${262 - 4} ${262 - 4} ${C + 30}" fill="none" stroke="var(--red)" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
          <path d="M ${262 - 12} ${C + 40} l 8 -10 l 8 10" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
        pos.forEach(([x, y], p) => {
          const wind = sub === 2 ? (p + 3) % 4 : p, isDealer = p === dealerAt && sub !== 1, ring = sub === 1 && p === 1;
          g += `<g class="${sub === 2 ? 'pop' : ''}"><circle cx="${x}" cy="${y}" r="22" fill="${isDealer ? 'var(--red)' : '#fff'}" stroke="${isDealer || ring || (sub === 1 && p === 0) ? 'var(--red)' : 'var(--line)'}" stroke-width="${ring ? 2.5 : 1.5}"/>` +
            `<text x="${x}" y="${y + 7}" text-anchor="middle" font-family="${SERIF}" font-size="20" font-weight="700" fill="${isDealer ? '#fff' : 'var(--text)'}">${ZH[wind]}</text></g>`;
          const [lx, ly] = lbl[p], rot = p === 1 ? `transform="rotate(-90 ${lx} ${ly})"` : p === 3 ? `transform="rotate(90 ${lx} ${ly})"` : '';
          g += text(lx, ly + 4, SEATS[wind].toUpperCase() + (p === 0 && sub === 0 ? ' · YOU' : ''), `${rot} font-size="11" font-weight="600" letter-spacing=".04em" fill="${isDealer ? 'var(--red)' : 'var(--muted)'}"`);
        });
        g += text(C, C + 5, ['You deal again', 'Pass the phone', 'New East deals'][sub], 'font-size="14" font-weight="600" fill="var(--text)"');
        this.over.innerHTML = g;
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
          o += `<circle cx="${x}" cy="${y}" r="15" fill="${east ? 'var(--red)' : '#fff'}" stroke="${east ? 'var(--red)' : 'var(--line)'}" stroke-width="1.5"/>`;
          if (east) o += `<text x="${x}" y="${y + 5}" text-anchor="middle" font-family="${SERIF}" font-size="15" font-weight="700" fill="#fff">東</text>`;
        });
        if (sub === 3) o += text(C, 288, 'DEALER', 'font-size="11" font-weight="600" letter-spacing=".04em" fill="var(--red)"');
      } else {
        [[C, 330], [328, C], [C, 16], [12, C]].forEach(([x, y], s) => {
          const rot = s === 1 ? `transform="rotate(-90 ${x} ${y})"` : s === 3 ? `transform="rotate(90 ${x} ${y})"` : '';
          const hot = s === 0 || (((step === 4 && sub === 2) || step === 5) && s === bs);
          o += text(x, y + 4, s === 0 && step >= 4 ? 'EAST · YOU' : SEATS[s].toUpperCase(), `${rot} font-size="11" font-weight="600" letter-spacing=".04em" fill="${hot ? 'var(--red)' : 'var(--muted)'}"`);
        });
      }
      if (step === 0 && sub === 2) {   // counter-clockwise arrow
        o += `<path d="M ${C + 46} ${C + 30} A 56 56 0 1 0 ${C + 30} ${C + 46}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 4"/>
              <path d="M ${C + 38} ${C + 25} l 9 6 l 3 -10" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
        o += text(C, C + 4, 'counter-clockwise', 'font-size="11" fill="var(--muted)"');
      }
      // dice in the middle
      if (step === 0 && sub === 1) [0, 1, 2].forEach(k => o += die(C - 46 + k * 33, C - 16, 26, '?'));
      if (step === 4 && sub === 0) {
        dice.forEach((d, k) => o += die(C - 46 + k * 33, C - 16 + (opt.tumble ? ((k * 7 + d * 5) % 9) - 4 : 0), 26, d,
          opt.tumble ? ((d * 47 + k * 61) % 70) - 35 : 0, opt.land ? 'pop' : ''));
        if (!opt.tumble) o += text(C, C + 34, `= ${total}`, `font-size="14" font-weight="600" fill="var(--text)" class="${opt.land ? 'pop' : ''}"`);
      }
      // shuffle: face down in the middle, neat then mixed
      if (step === 1) {
        for (let n = 0; n < 48; n++) {
          const neat = sub === 0;
          const sd = opt.seed || 0;
          const x = neat ? C - 52 + (n % 8) * 13 : 96 + ((n * 53 + sd * 37) % 140), y = neat ? C - 54 + Math.floor(n / 8) * 18 : 96 + ((n * 37 + sd * 59) % 136);
          o += back(x, y, 10, 15 + D, neat ? '' : `transform="rotate(${(n * 29 + sd * 41) % 90} ${x + 5} ${y + 8})"`);
        }
      }
      // piles of 36 before building
      if (step === 2 && sub === 0) {
        [[C, 262], [262, C], [C, 78], [78, C]].forEach(([cx, cy]) => {
          for (let n = 0; n < 12; n++) o += back(cx - 27 + (n % 6) * 9, cy - 14 + Math.floor(n / 6) * 15, 8, 12 + D);
          o += text(cx, cy + 26, '36', 'font-size="11" font-weight="600" fill="var(--muted)"');
        });
      }
      if (step === 2 && sub === 2) o += text(C, C + 4, '18 stacks × 2', 'font-size="14" font-weight="600" fill="var(--text)"');
      // counting round the table
      if (step === 4 && sub >= 1) {
        const pos = [[C, 252], [234, C + 4], [C, 96], [106, C + 4]], counts = [[], [], [], []];
        for (let n = 1; n <= (opt.count ?? total); n++) counts[(n - 1) % 4].push(n);
        counts.forEach((c, s) => o += text(pos[s][0], pos[s][1], c.join(' · '), `font-size="12" font-weight="${s === bs ? 700 : 500}" fill="${s === bs ? 'var(--red)' : 'var(--muted)'}"`));
      }
      // the count on the broken wall
      if (step === 5 && sub === 0) {
        const [x, y, w, h] = stackRect(bs, bi), [x2, y2, w2, h2] = stackRect(bs, 17);
        const mx = (Math.min(x, x2) + Math.max(x + w, x2 + w2)) / 2, my = (Math.min(y, y2) + Math.max(y + h, y2 + h2)) / 2;
        const inX = [0, -30, 0, 30][bs], inY = [-22, 0, 26, 0][bs];
        o += text(mx + inX, my + inY + 4, opt.lit ?? total, 'font-size="15" font-weight="700" fill="var(--red)"');
      }
      // hands: yours face up in front of you, the others' standing (you see their backs)
      if (step >= 6) {
        const n = opt.hands ?? (step === 6 ? [[4, 0, 0, 0], [12, 12, 12, 12], [14, 13, 13, 13]][sub] : [14, 13, 13, 13]);
        n.forEach((cnt, s) => {
          const fl = step === 7 ? FLOWERS[s] : [], flc = step === 7 && sub === 0 ? 'class="pop"' : '';
          if (s === 0) {
            const tw = 12, all = cnt + fl.length;
            const x0 = C - (all * (tw + 1) + (fl.length ? 5 : 0)) / 2;
            MY_HAND.slice(0, cnt).forEach((k, j) => o += face(x0 + j * (tw + 1), 293, tw, 18 + D, k));
            fl.forEach((k, j) => o += face(x0 + (cnt + j) * (tw + 1) + 5, 293, tw, 18 + D, k, flc));
            return;
          }
          for (let k = 0; k < cnt; k++) {
            const off = (k - (cnt - 1) / 2) * 9;
            if (s === 1) o += back(292, C - off - 4, 12, 8 + D * .5);
            if (s === 2) o += back(C - off - 4, 34, 8, 12 + D);
            if (s === 3) o += back(37, C + off - 4, 12, 8 + D * .5);
          }
          fl.forEach((k, j) => {                                   // flowers set face up beside the hand
            const off = ((cnt - 1) / 2 + 1.6 + j) * 9;
            if (s === 2) o += face(C - off - 5, 31, 10, 15 + D, k, flc);
            if (s === 1) o += face(292, C - off - 6, 10, 15 + D, k, flc);
            if (s === 3) o += face(37, C + off - 6, 10, 15 + D, k, flc);
          });
        });
        if (step === 6) o += text(C, C + 4, opt.hands ? (opt.label || '') : ['You: 4', 'Everyone: 12', 'You 14 · others 13'][sub], 'font-size="13" font-weight="600" fill="var(--text)"');
      }
      if (step === 7 && sub === 2) o += face(C - 9, C - 14, 18, 27, DISCARD, 'class="slide"') + text(C, C + 30, 'You discard', 'font-size="12" font-weight="500" fill="var(--muted)"');
      this.over.innerHTML = o;
    }
  }
  // the pips alone, for the dice buttons in the steps
  const diePips = n => `<svg viewBox="0 0 100 100" aria-hidden="true">${PIPS[n].map(([px, py]) =>
    `<circle cx="${px * 100}" cy="${py * 100}" r="${n === 1 ? 15 : 8.5}" fill="${n === 1 || n === 4 ? '#c8141c' : '#111'}"/>`).join('')}</svg>`;
  return { TableView, diePips };
})();
