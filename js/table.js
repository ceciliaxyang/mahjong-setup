/* The top-down table picture. It shows the table for any step and sub-step.
   You sit at the bottom as East. Walls have 18 stacks; index 0 is that player's
   leftmost stack, and going clockwise round the table means a lower index. */

const TABLE = (() => {
  const W = 11, LO = 71, HI = 269, C = 170, NS = 'http://www.w3.org/2000/svg';
  const OUT = [[0, 12], [12, 0], [0, -12], [-12, 0]];           // walls sit back while being built
  const TO_RIGHT_END = [[4, 0], [0, -4], [-4, 0], [0, 4]];      // the split nudges the back of the wall

  function stackRect(seat, i) {
    if (seat === 0) return [LO + i * W, 271, W - 1, 11];          // bottom: East
    if (seat === 1) return [271, HI - (i + 1) * W, 11, W - 1];    // right: South
    if (seat === 2) return [HI - (i + 1) * W, 58, W - 1, 11];     // top: West
    return [58, LO + i * W, 11, W - 1];                            // left: North
  }
  const text = (x, y, t, a = '') => `<text x="${x}" y="${y}" text-anchor="middle" ${a}>${t}</text>`;

  class TableView {
    constructor(svg) {
      svg.setAttribute('viewBox', '0 0 340 340');
      svg.innerHTML = '<g class="walls"></g><g class="over"></g>';
      this.over = svg.querySelector('.over');
      this.walls = []; this.stacks = [];
      const walls = svg.querySelector('.walls');
      for (let s = 0; s < 4; s++) {
        const wg = document.createElementNS(NS, 'g');
        wg.setAttribute('class', 'wall'); walls.appendChild(wg); this.walls.push(wg); this.stacks.push([]);
        for (let i = 0; i < 18; i++) {
          const [x, y, w, h] = stackRect(s, i), r = document.createElementNS(NS, 'rect');
          Object.entries({ x, y, width: w, height: h, rx: 2, class: 'stk' }).forEach(([k, v]) => r.setAttribute(k, v));
          wg.appendChild(r); this.stacks[s].push(r);
        }
      }
    }

    // step, sub: where you are. dice: the three dice.
    render(step, sub, dice) {
      const total = dice[0] + dice[1] + dice[2], bs = (total - 1) % 4, bi = 18 - total;

      // stacks dealt so far, counted clockwise from the split
      const dealtN = step === 6 ? [2, 24, 27][sub] : step === 7 ? 27 : 0;
      const dealt = new Set();
      for (let n = 0, s = bs, i = bi - 1; n < dealtN; n++, i--) { if (i < 0) { s = (s + 3) % 4; i = 17; } dealt.add(s + ':' + i); }

      for (let s = 0; s < 4; s++) {
        const wallOn = step >= 3 || (step === 2 && sub >= 1);
        const [ox, oy] = step === 2 ? OUT[s] : [0, 0];
        this.walls[s].style.opacity = wallOn ? 1 : 0;
        this.walls[s].style.transform = `translate(${ox}px, ${oy}px)`;
        for (let i = 0; i < 18; i++) {
          let fill = (step === 2 && sub === 1) ? 'var(--back-mid)' : 'var(--back)', op = 1, shift = [0, 0];
          if ((step === 4 && sub === 2) || step === 5) op = s === bs ? 1 : .25;
          if (step >= 5 && s === bs && i >= bi) fill = step === 5 && sub === 0 ? 'var(--red)' : 'var(--back-mid)';
          if (((step === 5 && sub === 1) || step >= 6) && s === bs && i >= bi) shift = TO_RIGHT_END[s];
          if (dealt.has(s + ':' + i)) op = .1;
          if (step === 7 && sub >= 1 && s === bs && i === 17) op = .1;    // a replacement taken from the back
          const r = this.stacks[s][i];
          r.style.fill = fill; r.style.opacity = op; r.style.transform = `translate(${shift[0]}px, ${shift[1]}px)`;
        }
      }

      let o = '';
      // seats
      // step 0, sub 3: a dealer picked without dice (simple mode)
      if (step === 0 && (sub < 2 || sub === 3)) {
        [[C, 312], [312, C], [C, 28], [28, C]].forEach(([x, y], s) => {
          const east = (sub === 1 || sub === 3) && s === 0;
          o += `<circle cx="${x}" cy="${y}" r="15" fill="${east ? 'var(--red)' : '#fff'}" stroke="${east ? 'var(--red)' : 'var(--line)'}" stroke-width="1.5"/>`;
          if (east) o += text(x, y + 4, 'E', 'font-size="12" font-weight="700" fill="#fff"');
        });
        if (sub === 3) o += text(C, 288, 'DEALER', 'font-size="11" font-weight="700" letter-spacing=".06em" fill="var(--red)"');
      } else {
        [[C, 330], [328, C], [C, 16], [12, C]].forEach(([x, y], s) => {
          const rot = s === 1 ? `transform="rotate(-90 ${x} ${y})"` : s === 3 ? `transform="rotate(90 ${x} ${y})"` : '';
          const hot = s === 0 || (((step === 4 && sub === 2) || step === 5) && s === bs);
          o += text(x, y + 4, s === 0 && step >= 4 ? 'EAST · YOU' : SEATS[s].toUpperCase(), `${rot} font-size="11" font-weight="700" letter-spacing=".06em" fill="${hot ? 'var(--red)' : 'var(--muted)'}"`);
        });
      }
      if (step === 0 && sub === 2) {   // counter-clockwise arrow
        o += `<path d="M ${C + 46} ${C + 30} A 56 56 0 1 0 ${C + 30} ${C + 46}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 4"/>
              <path d="M ${C + 38} ${C + 25} l 9 6 l 3 -10" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
        o += text(C, C + 4, 'counter-clockwise', 'font-size="11" fill="var(--muted)"');
      }
      // dice in the middle
      const diceSVG = vals => vals.map((d, k) =>
        `<rect x="${C - 47 + k * 33}" y="${C - 14}" width="28" height="28" rx="6" fill="#fff" stroke="var(--line)" stroke-width="1.5"/>` +
        text(C - 33 + k * 33, C + 6, d, 'font-size="15" font-weight="700" fill="var(--text)"')).join('');
      if (step === 0 && sub === 1) o += diceSVG(['?', '?', '?']);
      if (step === 4 && sub === 0) o += diceSVG(dice) + text(C, C + 38, `= ${total}`, 'font-size="14" font-weight="700" fill="var(--text)"');
      // shuffle
      if (step === 1) {
        for (let n = 0; n < 48; n++) {
          const neat = sub === 0;
          const x = neat ? C - 52 + (n % 8) * 13 : 96 + ((n * 53) % 140), y = neat ? C - 38 + Math.floor(n / 8) * 13 : 96 + ((n * 37) % 140);
          const r = neat ? 0 : (n * 29) % 90;
          o += `<rect x="${x}" y="${y}" width="10" height="11" rx="2" fill="var(--back)" transform="rotate(${r} ${x + 5} ${y + 6})"/>`;
        }
      }
      // piles of 36 before building
      if (step === 2 && sub === 0) {
        [[C, 262], [262, C], [C, 78], [78, C]].forEach(([cx, cy]) => {
          for (let n = 0; n < 12; n++) o += `<rect x="${cx - 26 + (n % 6) * 9}" y="${cy - 9 + Math.floor(n / 6) * 10}" width="8" height="9" rx="1.5" fill="var(--back)"/>`;
          o += text(cx, cy + 26, '36', 'font-size="11" font-weight="700" fill="var(--muted)"');
        });
      }
      if (step === 2 && sub === 2) o += text(C, C + 4, '18 stacks × 2', 'font-size="14" font-weight="700" fill="var(--text)"');
      // counting round the table
      if (step === 4 && sub >= 1) {
        const pos = [[C, 252], [234, C + 4], [C, 96], [106, C + 4]], counts = [[], [], [], []];
        for (let n = 1; n <= total; n++) counts[(n - 1) % 4].push(n);
        counts.forEach((c, s) => o += text(pos[s][0], pos[s][1], c.join(' · '), `font-size="12" font-weight="${s === bs ? 700 : 500}" fill="${s === bs ? 'var(--red)' : 'var(--muted)'}"`));
      }
      // the count on the broken wall
      if (step === 5 && sub === 0) {
        const [x, y, w, h] = stackRect(bs, bi), [x2, y2, w2, h2] = stackRect(bs, 17);
        const mx = (Math.min(x, x2) + Math.max(x + w, x2 + w2)) / 2, my = (Math.min(y, y2) + Math.max(y + h, y2 + h2)) / 2;
        const inX = [0, -30, 0, 30][bs], inY = [-22, 0, 26, 0][bs];
        o += text(mx + inX, my + inY + 4, total, 'font-size="15" font-weight="700" fill="var(--red)"');
      }
      // hands
      if (step >= 6) {
        const n = step === 6 ? [[4, 0, 0, 0], [12, 12, 12, 12], [14, 13, 13, 13]][sub] : [14, 13, 13, 13];
        const flowers = step === 7 ? [2, 0, 1, 0] : [0, 0, 0, 0];
        const tile = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${f ? 'var(--red)' : '#fff'}" stroke="${f ? 'var(--red)' : '#9d9d95'}"/>`;
        n.forEach((cnt, s) => {
          for (let k = 0; k < cnt + flowers[s]; k++) {
            const isF = k >= cnt, off = (k - (cnt - 1) / 2) * 9 + (isF ? 6 : 0);
            if (s === 0) o += tile(C + off - 4, 290, 8, 11, isF);
            if (s === 1) o += tile(290, C - off - 4, 11, 8, isF);
            if (s === 2) o += tile(C - off - 4, 39, 8, 11, isF);
            if (s === 3) o += tile(39, C + off - 4, 11, 8, isF);
          }
        });
        if (step === 6) o += text(C, C + 4, ['You: 4', 'Everyone: 12', 'You 14 · others 13'][sub], 'font-size="13" font-weight="700" fill="var(--text)"');
      }
      if (step === 7 && sub === 2) o += `<rect x="${C - 6}" y="${C - 8}" width="12" height="16" rx="2" fill="#fff" stroke="#9d9d95"/>` + text(C, C + 30, 'You discard', 'font-size="12" font-weight="600" fill="var(--muted)"');
      this.over.innerHTML = o;
    }
  }
  return { TableView };
})();
