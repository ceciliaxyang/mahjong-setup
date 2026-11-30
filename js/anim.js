/* Animations for each setup step, as timelines of moments.
   A moment is one thing that happens, with a caption; its frames are the table pictures it plays through
   (s: [old step, sub-step] for TableView.render, o: its in-between options, ms: how long the frame holds).
   Each timeline takes the dice so the counting and breaking match the roll. */

const ANIM = (() => {
  const total = d => d[0] + d[1] + d[2];
  // a move in play (Start playing): p is the move; -p, the moment before it, when the next player's turn comes up
  const up = p => p < 0 ? { draw: true, play: -p - 1, up: true } : { draw: true, play: p };
  const seat = d => SEATS[(total(d) - 1) % 4];
  // made-up dice for the tumble, before they land
  const TUMBLE = [[2, 6, 4], [5, 1, 3], [6, 3, 1], [1, 4, 6], [4, 2, 5], [3, 6, 2]];

  const TIMELINES = {
    // the tiles start face down in one scattered group; each player lines up a row, puts a second layer on top,
    // and the four walls push together
    // heap (a new hand): the tiles have just been mixed on the table, so the wall is built straight from where they lie,
    // with no settling into the first step's heap first
    build: (d, { heap = false } = {}) => [
      ...(heap ? [] : [{ cap: 'All the tiles start face down in a scattered group', frames: [{ s: [1, 1], o: { seed: 7, layers: true }, ms: 1800 }] }]),
      { cap: 'Each player lines up a row of 18 in front of them', frames: [{ s: [2, 1], o: { seed: 7, layers: true, keep: heap }, ms: 1400 }] },   // (a little quicker on to the second layer: was 1.8s)
      { cap: 'Another 18 go on top of each row', frames: [{ s: [2, 2], o: { seed: 7, layers: true }, ms: 1800 }] },
      { cap: 'Push the four walls into a square', frames: [{ s: [3, 0], o: { seed: 7, layers: true }, ms: 2200 }] },
    ],
    // pick the dealer, then the throw: the faces flicker while the dice fly (the motion itself is one CSS animation)
    roll: d => [
      { cap: 'The dealer (East) rolls three dice', frames: [
        // a pause first, to take in the winds; then East lights up as the dice fly
        { s: [4, 0], o: { wait: true }, ms: 1300 },
        ...[...TUMBLE, ...TUMBLE.slice(0, 2)].map(t => ({ s: [4, 0], dice: t, o: { tumble: true }, ms: 115 }))] },
      { cap: `Add them up: ${total(d)}`, frames: [{ s: [4, 0], o: { tumble: true }, ms: 300 }, { s: [4, 0], o: { added: true }, ms: 2200 }] },   // (added: the total fades and slides up in)
    ],
    wall: d => [
      { cap: 'Count round the table, starting with the dealer',
        frames: Array.from({ length: total(d) }, (_, k) => ({ s: [4, 1], o: { count: k + 1 }, ms: 450 })) },
      { cap: `${total(d)} lands on ${seat(d) === 'East' ? 'the dealer: break their own wall' : seat(d) + ': break their wall'}`, frames: [{ s: [4, 2], ms: 2200 }] },
    ],
    split: d => [
      { cap: `${seat(d) === 'East' ? 'The dealer’s' : seat(d) + '’s'} wall`, frames: [{ s: [4, 2], ms: 1000 }] },
      { cap: `Count ${total(d)} stacks from the right end of ${seat(d)}’s wall`,
        frames: Array.from({ length: total(d) }, (_, k) => ({ s: [5, 0], o: { lit: k + 1 }, ms: 320 })) },
      { cap: 'Split the wall there', frames: [{ s: [5, 1], ms: 2000 }] },
    ],
    deal: d => {
      // turns go East, South, West, North; each takes 2 stacks (4 tiles), 3 times round, until everyone has 12
      const hands = [0, 0, 0, 0], frames = [], last = [];
      const at = () => ({ hands: [...hands] });
      // a pause before the first take: the table zooms back out, the arrow shows which way the deal goes, then it starts
      frames.push({ s: [6, 0], o: at(), ms: 1100 });
      for (let r = 0; r < 3; r++) for (let p = 0; p < 4; p++) { hands[p] += 4; frames.push({ s: [6, 0], o: at(), ms: 800 }); }   // (a little slower than it was: 600)
      frames[frames.length - 1].ms = 1500;
      [0, 1, 2, 3, 0].forEach((p, k) => { hands[p] += 1; last.push({ s: [6, 0], o: at(), ms: k === 4 ? 2400 : 800 }); });
      return [{ cap: 'Starting with the dealer, each player takes 2 stacks at a time, until everyone has 12', frames },
              { cap: 'One more tile each, and the dealer takes 2: the dealer has 14, everyone else 13', frames: last }];
    },
    flowers: d => [
      { cap: 'Everyone has their tiles', frames: [{ s: [6, 2], ms: 1200 }] },
      { cap: 'Put any flowers face up', frames: [{ s: [7, 0], ms: 1400 }] },
      { cap: 'Replacements come from the end of the wall, right before the split', frames: [{ s: [7, 0], o: { flowers: true }, ms: 1800 }] },
      { cap: 'Take one for each flower; the next would come from the stack after it', frames: [{ s: [7, 1], o: { flowers: true }, ms: 1200 },   // (the replacement lands, then the flower shrinks soon after)
        { s: [7, 1], o: { flowers: true, settled: true }, ms: 1400 }] },   // then the flower shrinks back into the row
    ],
    // who won decides it: the dealer or nobody → the dealer deals again; anyone else → the deal passes to the dealer's right
    next: (d, { winner = null } = {}) => !winner
      // nothing picked under “Who won?” yet: the hand as it ended, nobody lit up
      ? [{ cap: 'Who won?', frames: [{ s: [8, 0], o: { undecided: true }, ms: 2600 }] }]
      : winner !== 'other'
      ? [{ cap: winner === 'you' ? 'The dealer won, so they deal again' : 'Nobody won, so the dealer deals again', frames: [{ s: [8, 0], ms: 2600 }] }]
      : [{ cap: 'Another player won, so the deal passes to the player on the dealer’s right', frames: [{ s: [8, 1], ms: 2400 }] },
         { cap: 'They’re the new East, and every seat name moves round one', frames: [{ s: [8, 2], ms: 2600 }] }],
    // the dealer discards, then South, West and North each draw the next tile from the wall and discard
    start: d => [
      { cap: 'Ready to play', frames: [{ s: [7, 1], o: { settled: true }, ms: 1200 }] },
      { cap: 'The dealer discards first', frames: [{ s: [7, 2], ms: 1200 }] },
      { cap: 'Turns go counter-clockwise. Each player draws the next tile from the wall, here', frames: [{ s: [7, 2], o: { draw: true, play: 0 }, ms: 1000 }] },
      // each player's name turns red first (up: it's their turn), then a moment later they draw
      { cap: 'South draws, then discards', frames: [-1, 1, 2].map(p => ({ s: [7, 2], o: up(p), ms: p < 0 ? 800 : p === 2 ? 900 : 1000 })) },
      // (the last discard holds a while; the draw arrow fades out partway through it: done)
      { cap: 'Then West, then North: the wall is drawn clockwise', frames: [...[-3, 3, 4, -5, 5, 6].map(p => ({ s: [7, 2], o: up(p), ms: p < 0 ? 800 : p === 6 ? 1500 : p === 4 ? 900 : 1000 })),
        { s: [7, 2], o: { ...up(6), done: true }, ms: 1100 }] },
    ],
  };

  /* Plays a timeline in a TableView. onMoment(index, moment) is called as each moment starts.
     opt.start: 'snap' jumps to the first picture (the storyboard), 'glide' moves there from whatever the table shows
     (the app, carrying on from the step before), 'end' glides straight to the last picture and holds (opt.snap: jumps there).
     opt.loop: start over at the end (the storyboard) or stop and call opt.onEnd (the app). */
  class Player {
    constructor(view, svg, timeline, dice, onMoment, opt = {}) {
      Object.assign(this, { view, svg, timeline, dice, onMoment, m: 0, f: 0, playing: false, timer: null,
                            loop: opt.loop !== false, onEnd: opt.onEnd || (() => {}) });
      const start = opt.start || 'snap';
      if (start === 'end') this.show(timeline.length - 1, timeline[timeline.length - 1].frames.length - 1, !!opt.snap);
      else this.show(0, 0, start === 'snap');
    }
    frame() { return this.timeline[this.m].frames[this.f]; }
    atEnd() { return this.m === this.timeline.length - 1 && this.f === this.timeline[this.m].frames.length - 1; }
    show(m, f, snap = false) {
      this.m = m; this.f = f;
      const fr = this.frame();
      if (snap) { this.svg.classList.add('snap'); if (m === 0 && f === 0) this.view.over.innerHTML = ''; }
      this.view.render(fr.s[0], fr.s[1], fr.dice || this.dice, fr.o || {});
      if (snap) { this.svg.getBoundingClientRect(); requestAnimationFrame(() => this.svg.classList.remove('snap')); }
      if (f === 0 || snap || this.atEnd()) this.onMoment(m, this.timeline[m]);
    }
    tick() {
      clearTimeout(this.timer);
      if (!this.playing) return;
      this.timer = setTimeout(() => {
        let { m, f } = this;
        if (f + 1 < this.timeline[m].frames.length) f++;
        else if (m + 1 < this.timeline.length) { m++; f = 0; }
        else if (this.loop) { this.timer = setTimeout(() => { this.show(0, 0, true); this.tick(); }, 900); return; }
        else { this.playing = false; this.onEnd(); return; }
        this.show(m, f);
        this.tick();
      }, this.beat());
    }
    /* How long this frame holds. Natural motion (a trial, view.natural): a run of the same beat (counting round the table,
       counting stacks, the deal) goes the way a person does it, a little slow to start, quicker once going, back to
       an easy pace for the last one, and never exactly even (the same small give each time: from where it is). */
    beat() {
      const ms = this.pace(), fr = this.frame();
      // (the lab's hands: a frame where a player takes or moves tiles holds long enough to follow the hand doing it,
      // in, across and back: table.js REACH + CARRY, and a moment)
      return this.view.reach && fr.o && (fr.o.hands || fr.o.play !== undefined) ? Math.max(Math.round(ms * 1.8), 1300) : ms;
    }
    pace() {
      const fr = this.frame(), frames = this.timeline[this.m].frames, n = frames.length;
      if (!this.view.natural || n < 4 || (fr.o && fr.o.tumble) || this.f === n - 1) return fr.ms;
      const u = this.f / (n - 2), shape = this.f === 0 ? 1.3 : 1.12 - .3 * Math.sin(Math.min(1, u) * Math.PI * .5) + (u > .85 ? .12 : 0);
      const give = 1 + (((Math.sin((this.m + 1) * 12.9898 + this.f * 78.233) * 43758.5453) % 1 + 1) % 1 - .5) * .14;
      return Math.round(fr.ms * shape * give);
    }
    play() { this.playing = true; this.tick(); }
    pause() { this.playing = false; clearTimeout(this.timer); }
    jump(m) { this.pause(); this.show(m, this.timeline[m].frames.length - 1, true); }
    restart() { this.show(0, 0, true); this.play(); }
  }

  return { TIMELINES, Player };
})();
