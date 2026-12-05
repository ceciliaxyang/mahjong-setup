/* A scrubber instead of play, pause and replay: in the iPhone and iPad app, and on preview/index.html (table3d.js loads it). Drag it and the picture follows, forwards or back;
   let go and it plays on from there. In 3D every tile's, die's and petal's place is worked out ahead (film.bake: table3d.js) */
/* global ANIM, player:writable, controls, haptic, nudge */
export const film = { bake: null, to: null, on: null };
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

/* ── the bar. The button only plays, pauses or starts again; the line beside it opens some other way. Two ways to try (preview only):
   the short line (as it opens): a short line is always there; touch it and it grows to its full length to drag along;
   ?hold: no line until the button's held a moment, then it slides out and the same finger can carry on along it.
   Either way it goes back in a moment after you've finished ── */
const HOLD = /[?&]hold\b/.test(location.search);
const here = document.querySelector('#here');
const box = Object.assign(document.createElement('div'), { className: 'scrub', innerHTML: '<div class="sc-line"><div class="sc-track"><b></b></div><input type="range" min="0" max="1000" step="1" value="0" aria-label="Where in the animation"></div><button type="button" class="sc-pp"></button>' });
here.append(box); root.classList.add('scrubs', HOLD ? 'sc-hold' : 'sc-mini');
const input = box.querySelector('input'), bar = box.querySelector('b'), pp = box.querySelector('.sc-pp'), line = box.querySelector('.sc-line');
const ICON = { pause: '<svg viewBox="0 0 8 11"><path d="M7.5 0V10.5H4.5V0H7.5ZM3 0V10.5H0V0H3Z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 10 11"><path d="M.9.1 9.6 5.2 .9 10.4Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/></svg>',
  replay: '<svg viewBox="0 0 11 11"><path d="M1.5 0V1.577A5.25 5.25 0 1 1 .054 6.002H1.575A3.75 3.75 0 1 0 2.25 3H4.5V4.5H1.5A1.5 1.5 0 0 1 .004 3.113L0 3V0H1.5Z" fill="currentColor"/></svg>' };
let held = false, on = false, face = '', shutting = 0, over = false;
const done = (p) => p.atEnd() && !p.playing && where(p) >= reel(p).end - 5;
let arming = 0;
function open() { clearTimeout(shutting); if (!box.classList.contains('open')) { box.classList.add('open'); clearTimeout(arming); arming = setTimeout(() => box.classList.add('live'), 350); } }   // (live: a moment after it's opened, so the tap that opened it doesn't also move the picture)
function shut(ms = 2200) { clearTimeout(shutting); shutting = setTimeout(() => { if (held || over || document.activeElement === input && input.matches(':focus-visible')) return shut(); box.classList.remove('open', 'live'); clearTimeout(arming); }, ms); }
if (!HOLD) {   // (the short line: pointed at or touched, it opens; the button never opens it)
  line.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { over = true; open(); } });
  box.addEventListener('pointerleave', () => { over = false; shut(700); });
  line.addEventListener('pointerdown', () => { if (!box.classList.contains('open')) haptic(); open(); });
  line.addEventListener('click', () => { open(); shut(); });   // (a click of its own, so a tap near it counts as on it and isn't taken by the button)
}
input.addEventListener('focusin', () => { open(); shut(); });
addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) { over = false; shut(0); } });
function paint() {
  requestAnimationFrame(paint);
  const p = player; if (!p || here.classList.contains('still')) return;
  const R = reel(p), t = held ? +input.value / 1000 * R.end : where(p);
  if (!held) input.value = t / R.end * 1000;
  bar.style.transform = `scaleX(${(t / R.end).toFixed(4)})`;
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
function carryOn(p) { p.cut = false; if (film.on === p && film.go) film.go(); const left = p.left, had = p.had; if (left) { p.left = 0; p.beat = function () { delete this.beat; return Math.max(30, left); }; } p.play(); p.had = had; }
// let go: it plays on if it was playing (or had finished), and otherwise stays just where you left it
function letGo() {
  if (!held) return; held = false; setTimeout(() => root.classList.remove('scrubbing'), 60); shut();
  const p = player;
  if (+input.value >= 998) { p.cut = false; p.had = 1e6; if (film.on === p && film.go) film.go(); } else if (on) carryOn(p);
  controls();
}
input.addEventListener('input', () => go(+input.value));
input.addEventListener('change', letGo);
// the button: a tap plays, pauses or starts again. With ?hold, held still a moment it opens the line, and sliding on from there scrubs
let press = null;
pp.addEventListener('pointerdown', (e) => {
  press = { x: e.clientX, v: +input.value, slid: false, held: false }; pp.setPointerCapture(e.pointerId);
  if (HOLD) { const me = press; me.timer = setTimeout(() => { if (press !== me || me.slid) return; me.held = true; me.x = null; haptic(true); open(); }, 380); }
});
pp.addEventListener('pointermove', (e) => {
  if (!press) return;
  if (!press.held) { if (Math.abs(e.clientX - press.x) > 10) { clearTimeout(press.timer); press.slid = true; } return; }   // (moved before it was held: not a hold, and not a tap)
  if (press.x === null) press.x = e.clientX;   // (from where the finger is once the line's out)
  if (!press.going && Math.abs(e.clientX - press.x) < 4) return; press.going = true;
  const dir = getComputedStyle(box).flexDirection === 'row-reverse' ? 1 : -1;   // (the line's on the button's left, unless it's on its right)
  const v = Math.min(1000, Math.max(0, press.v - dir * (e.clientX - press.x) / Math.max(96, line.offsetWidth) * 1000)); input.value = v; go(v);
});
for (const e of ['pointerup', 'pointercancel']) { pp.addEventListener(e, (ev) => { if (pp.hasPointerCapture(ev.pointerId)) pp.releasePointerCapture(ev.pointerId); if (press) { clearTimeout(press.timer); if (press.going) letGo(); else if (press.held) shut(); } setTimeout(() => { press = null; }, 0); }); addEventListener(e, () => setTimeout(() => { if (held && !press) letGo(); }, 0)); }
pp.addEventListener('click', () => {
  if (press && (press.slid || press.held)) return;
  haptic(); const p = player; if (!p) return; shut();
  if (p.playing) p.pause(); else if (done(p)) { input.value = 0; go(0); on = true; letGo(); } else carryOn(p);
  controls();
});
