/* TEST: a scrubber instead of play, pause and replay (preview/index.html). Drag it and the picture follows, forwards or back;
   let go and it plays on from there. In 3D every tile's, die's and petal's place is worked out ahead (film.bake: table3d.js) */
/* global ANIM, player:writable, controls, haptic, nudge */
export const film = { bake: null, to: null, on: null };
const visual = document.querySelector('.visual'), root = document.documentElement, P = ANIM.Player.prototype;

/* where the playing picture has got to */
for (const [k, f] of Object.entries({
  show() { this.at = performance.now(); this.had = 0; }, pause() { if (this.playing) this.had += performance.now() - this.at; }, play() { this.at = performance.now(); },
})) { const was = P[k]; P[k] = function (...a) { f.call(this); return was.apply(this, a); }; }
// its frames end to end: when each starts, and the whole length (the last one is only held a moment)
function reel(p) {
  if (p.reel) return p.reel;
  const F = []; let t = 0;
  p.timeline.forEach((m, mi) => m.frames.forEach((fr, fi) => { const [a, b] = [p.m, p.f]; p.m = mi; p.f = fi; const ms = p.beat(); p.m = a; p.f = b; F.push({ m: mi, f: fi, fr, t, ms }); t += ms; }));
  const end = F[F.length - 1]; end.ms = Math.min(end.ms, 1500);
  return (p.reel = { F, end: end.t + end.ms, marks: F.filter((x) => x.f === 0).map((x) => x.t) });
}
const where = (p) => { const R = reel(p), x = R.F.find((y) => y.m === p.m && y.f === p.f), gone = p.had + (p.playing ? performance.now() - p.at : 0); return p.atEnd() && !p.playing && !p.cut ? R.end : x.t + Math.min(x.ms, gone); };

/* ── the bar ── */
const box = Object.assign(document.createElement('div'), { className: 'scrub', innerHTML: '<button type="button" class="sc-pp"></button><div class="sc-line"><div class="sc-track"></div><input type="range" min="0" max="1000" step="1" value="0" aria-label="Where in the animation"></div>' });
visual.append(box);
const input = box.querySelector('input'), track = box.querySelector('.sc-track'), pp = box.querySelector('.sc-pp');
const ICON = { pause: '<svg viewBox="0 0 8 11"><path d="M7.5 0V10.5H4.5V0H7.5ZM3 0V10.5H0V0H3Z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 10 11"><path d="M.9.1 9.6 5.2 .9 10.4Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/></svg>' };
let held = false, drawnFor = null, face = '';
function paint() {
  requestAnimationFrame(paint);
  const p = player, still = !p || document.querySelector('#here').classList.contains('still') || document.querySelector('.app').classList.contains('start');
  box.classList.toggle('still', still); if (still) return;
  const R = reel(p);
  if (drawnFor !== p) { drawnFor = p; track.innerHTML = R.marks.map((t, i) => `<i style="flex: ${(R.marks[i + 1] ?? R.end) - t}"><b></b></i>`).join(''); }
  const t = held ? +input.value / 1000 * R.end : where(p);
  if (!held) input.value = t / R.end * 1000;
  track.querySelectorAll('i').forEach((el, i) => { const a = R.marks[i], b = R.marks[i + 1] ?? R.end; el.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, (t - a) / (b - a))).toFixed(4)})`; });
  box.style.setProperty('--at', (t / R.end).toFixed(4));
  const f = p.playing ? 'pause' : 'play'; if (f !== face) { face = f; pp.innerHTML = ICON[f]; pp.setAttribute('aria-label', f === 'pause' ? 'Pause' : 'Play'); }
}
paint();
function go(v) {
  const p = player, R = reel(p), t = Math.min(R.end - 1, v / 1000 * R.end), x = [...R.F].reverse().find((y) => y.t <= t);
  if (!held) { held = true; root.classList.add('scrubbing'); p.pause(); p.cut = true; }
  if (film.bake && film.on !== p) film.bake(p, R);
  if (film.to && film.on === p) film.to(t, x); else if (x.m !== p.m || x.f !== p.f) p.show(x.m, x.f);
  p.m = x.m; p.f = x.f; p.had = t - x.t; p.at = performance.now();
}
function letGo(play = true) {
  if (!held) return; held = false; setTimeout(() => root.classList.remove('scrubbing'), 60);
  const p = player, R = reel(p), x = R.F.find((y) => y.m === p.m && y.f === p.f), had = p.had;
  if (film.on === p && film.go) film.go();
  if (+input.value >= 998) { p.cut = false; p.pause(); controls(); return; }
  if (!play) { controls(); return; }
  p.cut = false;
  p.beat = function () { delete this.beat; return Math.max(30, x.ms - had); };   // (what's left of this frame)
  p.play(); p.had = had; controls();
}
input.addEventListener('input', () => go(+input.value));
input.addEventListener('change', () => letGo());
for (const e of ['pointerup', 'pointercancel', 'touchend']) addEventListener(e, () => setTimeout(() => letGo(), 0));
pp.addEventListener('click', () => { haptic(); const p = player; if (!p) return; if (p.playing) p.pause(); else if (where(p) >= reel(p).end - 5) { go(0); letGo(); } else { p.play(); } controls(); });

/* ── which style (kept in the link) ── */
const KINDS = [['line', '1. Line'], ['button', '2. Button and line'], ['parts', '3. Parts']];
const nav = Object.assign(document.createElement('nav'), { className: 'sc-nav', innerHTML: KINDS.map(([k, n]) => `<button type="button" role="radio" data-k="${k}">${n}</button>`).join('') });
nav.setAttribute('role', 'radiogroup'); nav.setAttribute('aria-label', 'Scrubber style'); document.body.append(nav);
const choose = (k) => { root.dataset.scrub = k; for (const b of nav.children) b.setAttribute('aria-checked', String(b.dataset.k === k)); };
nav.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.k); });
choose((KINDS.find(([k]) => location.search.includes(k)) || KINDS[0])[0]);
