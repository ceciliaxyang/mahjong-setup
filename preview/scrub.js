/* The picture's controls on preview/index.html (table3d.js loads it): pause while it plays; paused, play with replay on its left (on its right with the controls on the left, a phone on its side);
   finished, the button itself turns to replay. Pausing holds the 3D picture just where it is (film.hold: table3d.js), and play carries on from there.
   (The name's from when this was a scrubber: film.bake and film.to are still in table3d.js, unused here) */
/* global player, controls, haptic, picture, shown */
export const film = { bake: null, to: null, on: null, hold: false, rest: false };
const root = document.documentElement, here = document.querySelector('#here');
const ICON = { pause: '<svg viewBox="0 0 8 11"><path d="M7.5 0V10.5H4.5V0H7.5ZM3 0V10.5H0V0H3Z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 10 11"><path d="M.9.1 9.6 5.2 .9 10.4Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round"/></svg>',
  replay: '<svg viewBox="0 0 11 11"><path d="M1.5 0V1.577A5.25 5.25 0 1 1 .054 6.002H1.575A3.75 3.75 0 1 0 2.25 3H4.5V4.5H1.5A1.5 1.5 0 0 1 .004 3.113L0 3V0H1.5Z" fill="currentColor"/></svg>' };
const box = Object.assign(document.createElement('div'), { className: 'scrub' });
const again = Object.assign(document.createElement('button'), { type: 'button', className: 'sc-again off', innerHTML: ICON.replay });
// (the button holds all three icons, one over another; the one showing is .on, and they cross over as it changes: style)
const pp = Object.assign(document.createElement('button'), { type: 'button', className: 'sc-pp', innerHTML: ['pause', 'play', 'replay'].map((k) => `<i class="ic-${k}${k === 'pause' ? ' on' : ''}">${ICON[k]}</i>`).join('') });
pp.dataset.f = 'pause'; pp.setAttribute('aria-label', 'Pause');   // (pause from the start: the picture plays as soon as it's ready)
again.setAttribute('aria-label', 'Play again');
box.append(again, pp); here.append(box); root.classList.add('scrubs');

// which: 'playing', 'paused' (by the button, or not started yet), or 'end' (it's played through)
// (on the last frame, it's finished once the 3D picture has come to rest: the timeline holds that frame a while longer, up to 2.4 s)
let last = null;
function which(p) {
  if (p.playing && p.atEnd()) { if (!last || last.p !== p) last = { p, t: performance.now() }; if (film.rest && performance.now() - last.t > 250) return 'end'; } else last = null;
  return p.playing ? 'playing' : p.atEnd() && !film.hold ? 'end' : 'paused';
}
let was = '';
// the button's icon: the old one goes as the new one comes (style). Replay leaving spins on the way it points, a rewind
function icon(f) {
  if (pp.dataset.f === f) return;
  const from = pp.dataset.f; pp.dataset.f = f;
  for (const i of pp.children) { const k = i.className.split(' ')[0].slice(3); i.classList.toggle('on', k === f); i.classList.toggle('rewind', k === 'replay' && from === 'replay'); }
  pp.setAttribute('aria-label', { pause: 'Pause', play: 'Play', replay: 'Play again' }[f]);
}
const setPause = () => icon('pause');
// a button that's not wanted shrinks and fades away (style: .off), and can't be reached meanwhile
function set(b, on) { b.classList.toggle('off', !on); b.inert = !on; b.setAttribute('aria-hidden', String(!on)); }
let starting = 0;
function show() {
  requestAnimationFrame(show);
  const p = player; if (!p) return;
  if (p === starting) return;   // (the old picture, about to be replaced: keep showing pause)
  starting = 0;
  const w = which(p); if (w === was) return; was = w;
  set(again, w === 'paused');   // (finished, the button itself is replay: no second one)
  const f = { playing: 'pause', paused: 'play', end: 'replay' }[w];
  icon(f);
}
show();

pp.addEventListener('click', () => {
  const p = player; if (!p) return; haptic();
  if (which(p) === 'end') { film.hold = false; was = 'playing'; set(again, false); starting = p; setPause(); return picture(shown, 'fade'); }   // (finished, even while the timeline still holds its last picture: from the top, and the button's pause again)
  if (p.playing) { p.pause(); film.hold = true; }   // (held: nothing in 3D moves on by itself)
  else { film.hold = false; if (film.wake) film.wake(); p.play(); }
  controls();
});
again.addEventListener('click', () => {   // (the step's picture starts over, as the old Replay did)
  if (!player) return; haptic(); film.hold = false; starting = player; was = 'playing'; set(again, false); setPause(); picture(shown, 'fade');
});
