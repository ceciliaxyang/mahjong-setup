/* A scrubber instead of play, pause and replay: in the iPhone and iPad app, and on preview/index.html (table3d.js loads it). Drag it and the picture follows, forwards or back;
   let go and it plays on from there. In 3D every tile's, die's and petal's place is worked out ahead (film.bake: table3d.js) */
/* global ANIM, player:writable, controls, haptic, nudge, picture, shown */
export const film = { bake: null, to: null, on: null, hold: false };   // (hold: paused with the button, so nothing in 3D moves on by itself)
const visual = document.querySelector('.visual'), root = document.documentElement, P = ANIM.Player.prototype;

/* where the playing picture has got to */
for (const [k, f] of Object.entries({
  show() { this.at = performance.now(); this.had = 0; }, pause() { if (this.playing) this.had = (this.had || 0) + performance.now() - (this.at || performance.now()); }, play() { this.at = performance.now(); },
})) { const was = P[k]; P[k] = function (...a) { f.call(this); return was.apply(this, a); }; }
// its frames end to end: when each starts, and the whole length (the last one is only held a moment)
function reel(p) {
  if (p.reel) return p.reel;
  const F = []; let t = 0;
  p.timeline.forEach((m, mi) => m.frames.forEach((fr, fi) => { const [a, b] = [p.m, p.f]; p.m = mi; p.f = fi; const ms = p.beat(); p.m = a; p.f = b; F.push({ m: mi, f: fi, fr, t, ms }); t += ms; }));
  const end = F[F.length - 1]; end.ms = Math.min(end.ms, 1500);
  return (p.reel = { F, end: end.t + end.ms, marks: F.filter((x) => x.f === 0).map((x) => x.t) });
}
const where = (p) => { p.had = p.had || 0; p.at = p.at || performance.now();   // (already playing when this came)
  const R = reel(p), x = R.F.find((y) => y.m === p.m && y.f === p.f), gone = p.had + (p.playing ? performance.now() - p.at : 0); return p.atEnd() && !p.playing && !p.cut ? R.end : x.t + Math.min(x.ms, gone); };

/* ── the bar: two controls side by side. The line is always there and only scrubs; the round button only plays, pauses or starts again ── */
const here = document.querySelector('#here');
const box = Object.assign(document.createElement('div'), { className: 'scrub', innerHTML: '<div class="sc-line"><div class="sc-track"><b></b></div><input type="range" min="0" max="1000" step="1" value="0" aria-label="Where in the animation"></div><button type="button" class="sc-pp"></button>' });
here.append(box); root.classList.add('scrubs');
const input = box.querySelector('input'), bar = box.querySelector('b'), pp = box.querySelector('.sc-pp');
const ICON = { pause: '<svg viewBox="0 0 8 11"><path d="M7.5 0V10.5H4.5V0H7.5ZM3 0V10.5H0V0H3Z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 10 11"><path d="M.9.1 9.6 5.2 .9 10.4Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/></svg>',
  replay: '<svg viewBox="0 0 11 11"><path d="M1.5 0V1.577A5.25 5.25 0 1 1 .054 6.002H1.575A3.75 3.75 0 1 0 2.25 3H4.5V4.5H1.5A1.5 1.5 0 0 1 .004 3.113L0 3V0H1.5Z" fill="currentColor"/></svg>' };
let held = false, on = false, face = '';
const done = (p) => p.atEnd() && !p.playing && where(p) >= reel(p).end - 5;
// (the line's only touched when where it's got to has moved by a whole step of it: writing to the page every frame
//  made the 3D view, which measures the page as it draws, work the layout out again each time)
let shownAt = -1;
function paint() {
  requestAnimationFrame(paint);
  const p = player; if (!p || document.hidden || here.classList.contains('still')) return;
  const R = reel(p), t = held ? +input.value / 1000 * R.end : where(p), v = Math.round(t / R.end * 1000);
  if (v !== shownAt) { shownAt = v; if (!held) input.value = v; bar.style.transform = `scaleX(${(v / 1000).toFixed(3)})`; }
  const f = p.playing || (held && on) ? 'pause' : done(p) && !held ? 'replay' : 'play';
  if (f !== face) { face = f; pp.innerHTML = ICON[f]; pp.setAttribute('aria-label', { pause: 'Pause', play: 'Play', replay: 'Play again' }[f]); }
}
paint();
function go(v) {
  const p = player, R = reel(p), t = Math.min(R.end - 1, Math.max(0, v) / 1000 * R.end), x = [...R.F].reverse().find((y) => y.t <= t);
  if (!held) { held = true; on = p.playing || done(p); root.classList.add('scrubbing'); p.pause(); p.cut = true; }
  if (film.bake && film.on !== p) film.bake(p, R);
  if (film.to && film.on === p) film.to(t, x); else if (x.m !== p.m || x.f !== p.f) p.show(x.m, x.f);
  p.m = x.m; p.f = x.f; p.had = t - x.t; p.at = performance.now(); p.left = x.ms - p.had;
}
function carryOn(p) { film.hold = false; if (film.wake) film.wake(); p.cut = false; if (film.on === p && film.go) film.go(); const left = p.left, had = p.had; if (left) { p.left = 0; p.beat = function () { delete this.beat; return Math.max(30, left); }; } p.play(); p.had = had; }
// let go: it plays on if it was playing (or had finished), and otherwise stays just where you left it
function letGo() {
  if (!held) return; held = false; setTimeout(() => root.classList.remove('scrubbing'), 60);
  const p = player;
  if (+input.value >= 998) { p.cut = false; p.had = 1e6; if (film.on === p && film.go) film.go(); } else if (on) carryOn(p);
  controls();
}
input.addEventListener('input', () => go(+input.value));
input.addEventListener('change', letGo);
// the button: a tap plays, pauses or starts again
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { if (held) letGo(); }, 0));   // (a drag that ends off the line)
pp.addEventListener('click', () => {
  haptic(); const p = player; if (!p) return;
  if (p.playing) { p.pause(); film.hold = true; } else if (done(p)) { film.hold = false; return picture(shown, 'fade'); } else carryOn(p);   // (play again: the step's picture starts over, as the old button did. Nothing's worked out ahead until the line's dragged)
  controls();
});
