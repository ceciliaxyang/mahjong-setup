/* The whole of Mahjong Setup in 3D (Three.js + Rapier), laid over the real page.
   The page's own table (js/table.js) still works out every picture, and still draws the words on it: names, counts,
   captions. Its tiles and dice are hidden, and 144 solid tiles stand in for them: after each picture is drawn, every
   tile finds where it now belongs (want) and is carried there, in the drawing's own time (sync). A tile dealt from the
   wall is the same tile that lands in a hand.
   The starting screen (spilled from overhead, turned over, mixed) and the dice are real physics; the steps are choreographed.
   If 3D can't load, takes too long, or stops, the drawn page plays as it always does (toDrawing). ?fps shows the frame rate; ?slow acts like a slow connection. */
/* global NATIVE, HAPTICS, total, STEPS, save, render, picture, nudge, fading:writable, KEY, haptic, player, controls, ANIM, playFlowers, table, svg, MIXES, SPREAD, state, REDUCED, faceSvg, intro, TABLE */

import { motion } from '../js/motion.js?v=1';
// the picture's pause, play and replay (js/playback.js): pausing holds the 3D picture where it is (film.hold)
import { film } from '../js/playback.js?v=1';
// tile sounds (js/sound.js): a clack as tiles land, turn over or are set down, as the dice knock about, a rattle as they're mixed
import { tile, rub, die, setSoundEnabled, setSoundFiles, soundState, trySession } from '../js/sound.js?v=10';
const Q = new URLSearchParams(location.search);
const S = 0.03;                              // the drawing's units → the scene's (a tile is 10 × 15 of the drawing's)
const TW = 0.3, TL = 0.45, TT = 0.235, C = 170;
const visual = document.querySelector('.visual'), root = document.documentElement;
const inStart = () => document.querySelector('.app').classList.contains('start');

/* ── the steps' timing (js/anim.js), changed a little ── */
function retime(name, change) { const of = ANIM.TIMELINES[name]; ANIM.TIMELINES[name] = (...a) => { const t = of(...a); change(t, t.flatMap((m) => m.frames)); return t; }; }
// the dice are thrown almost as soon as their step opens (it waited 1.3s)
retime('roll', (t, frames) => { frames[0].ms = 350; });
// the deal's arrows are gone before the last tiles are dealt: none for a wall it only reaches at the end
if (!REDUCED) retime('deal', (t, frames) => { for (const f of frames) { f.o.arrowTo = 18; f.o.noArrow = f.o.hands.reduce((a, n) => a + n, 0) >= 48; } });
// the flower starts coming down as the flower tile is lifted, almost as soon as the step opens; the swap waits until it has landed (FALL)
retime('flowers', (t, frames) => { frames.forEach((f, k) => { f.o = { ...f.o, flowers: k > 0, noArrow: true }; }); [300, 1400, 1200].forEach((ms, k) => { frames[k].ms = ms; }); });

/* ── the players' red fades in and out. (The page draws a label afresh each time it changes, so the new drawing starts in
   the old one's colours; the ring round whoever's turn it is fades in with it, and is left behind to fade out) ── */
const FADE = 380, lit = new WeakMap();   // (each label: the colours it's going between, since when, and when its ring started)
function fadeLabel(label, old) {
  const dot = (n) => n.querySelector('circle:not(.pulse)'), a = dot(old), b = dot(label); if (!a || !b) return;
  const now = performance.now(), was = lit.get(label) || {}, col = (c) => [c.getAttribute('fill').replace(/^rgba\(223.*/, 'var(--bg)'), c.nextElementSibling.getAttribute('fill')];   // (only an outline when it isn't their turn: index.html)
  const is = { ...was, to: col(b) };
  if (is.to[0] !== col(a)[0]) { is.from = col(a); is.t = now; }
  if (is.from && now - is.t < FADE) [b, b.nextElementSibling].forEach((n, i) => { n.animate({ fill: [is.from[i], is.to[i]], ...(i ? {} : { stroke: [is.from, is.to].map(([f]) => f === 'var(--bg)' ? 'rgba(207, 203, 193, .35)' : f) }) }, { duration: FADE, easing: 'ease-in-out' }).currentTime = now - is.t; });
  const ring = old.querySelector('.pulse'), next = label.querySelector('.pulse');
  if (next && !ring) { is.ring = now; next.animate({ fillOpacity: [0, 1] }, { duration: FADE }); }
  if (ring && !next) {
    const g = label.cloneNode(false); g.removeAttribute('data-k'); g.append(ring); ring.style.animationDelay = `${(is.ring || now) - now}ms`;
    const layer = table.fixed.cloneNode(false); layer.append(g); table.fixed.before(layer);
    layer.animate({ opacity: [1, 0] }, { duration: FADE, fill: 'forwards' }); setTimeout(() => layer.remove(), FADE);
  }
  lit.set(label, is);
}
new MutationObserver((list) => {
  for (const m of list) {
    const label = m.target.closest && m.target.closest('[data-k^="seat:"]'); if (!label || !m.removedNodes.length) continue;
    const old = document.createElementNS('http://www.w3.org/2000/svg', 'g'); old.append(...m.removedNodes); fadeLabel(label, old);
  }
}).observe(table.fixed, { childList: true, subtree: true });

/* ── the iPhone app: roll the dice again by tapping the table or shaking the phone, and tip it to slide the starting screen's
   tiles. (Not the website: it would have to ask for permission. ?motion: there too, to try it out.) On the website, tapping the
   dice once they've landed rolls them again; nothing says so ── */
const APP = NATIVE || Q.has('motion');
let rollDice = null, landed = null, counting = null;   // (landed: where the dice lie on the screen, once they've come to rest)
const rolling = () => !inStart() && STEPS[state.step].tl === 'roll';
motion.wanted = () => APP && !document.hidden && (inStart() || rolling());
const knock = (hard) => { tick(Math.min(.7, .2 + hard / 14)); if (HAPTICS) HAPTICS.impact({ style: hard > 9 ? 'HEAVY' : hard > 5.5 ? 'MEDIUM' : 'LIGHT' }).catch(() => {}); };   // (felt and heard as things bump)
/* Sound (Settings): on to start with, in the app and on the website; on an iPhone or iPad it follows the silent switch
   (js/sound.js plays it as "ambient" sound). A choice made with the switch is kept. tick: one clack; when many land at once (a whole row), a quick little run of up
   to three rather than a pile of them on top of each other */
const SOUND = 'mahjong-setup:sound';
let soundOn = (() => { try { const v = localStorage.getItem(SOUND); return v === null || v === '1'; } catch (e) { return true; } })();
setSoundFiles('preview/sfx/'); setSoundEnabled(soundOn);
if (Q.has('sound')) {   // (?sound: a readout of what the sound is doing, for checking it on a phone)
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:8px;bottom:8px;z-index:99;padding:6px 10px;border-radius:10px;background:#222d;color:#fff;font:600 12px/1.4 system-ui' }));
  const line = box.appendChild(document.createElement('div'));
  for (const [label, run] of [['Test sound', () => tile(.8)], ['ambient', () => trySession('ambient')], ['auto', () => trySession('auto')], ['playback', () => trySession('playback')]]) {
    const b = box.appendChild(Object.assign(document.createElement('button'), { textContent: label, style: 'margin:6px 6px 0 0;padding:6px 10px;border-radius:8px;border:0;font:600 13px system-ui' }));
    b.addEventListener('click', (e) => { e.stopPropagation(); run(); setTimeout(() => tile(.8), 50); });
  }
  setInterval(() => { const s = soundState(); line.textContent = `switch ${soundOn ? 'on' : 'off'} · audio ${s.ctx} · ${s.session} · ${s.loaded}/10 files · ${s.played} played`; }, 400);
}
let ticked = 0, burst = 0;
function tick(vol) { if (!soundOn) return; const n = performance.now(); if (n - ticked > 70) { ticked = n; burst = 0; } if (burst > 2) return; const v = vol * (1 - burst * .2); if (burst) setTimeout(() => tile(v), burst * 30); else tile(v); burst++; }
const flatDice = () => svg.querySelector('[data-k="sum"]') ? [...svg.querySelectorAll('[data-k="d0"], [data-k="d1"], [data-k="d2"]')].map((d) => { const r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }) : [];
function onDice(e) {
  const D = landed ? landed() : flatDice(); if (!D.length) return false;
  const pad = Math.max(24, D[0][2] * .75), X = D.map((d) => d[0]), Y = D.map((d) => d[1]);   // (anywhere on the three of them, or just beside: they're small on a phone)
  return e.clientX > Math.min(...X) - pad && e.clientX < Math.max(...X) + pad && e.clientY > Math.min(...Y) - pad && e.clientY < Math.max(...Y) + pad;
}
visual.addEventListener('click', (e) => {
  if (!rolling() || e.target.closest('button, .setting, .here')) return;
  const b = svg.getBoundingClientRect();
  if (APP ? e.clientX < b.left + b.width * .12 || e.clientX > b.right - b.width * .12 || e.clientY < b.top + b.height * .1 || e.clientY > b.bottom - b.height * .12 : !onDice(e)) return;
  haptic();
  if (rollDice && (APP || !REDUCED)) return rollDice();
  const was = total(); state.dice = [0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6)); save(); render(); countTo(was); picture(state.step, 'glide');
});
document.addEventListener('click', (e) => { if (e.target.closest('[data-act="total"]')) clearInterval(counting); }, true);
if (APP) {
  // the hint, small, under the total on the table
  const place = table.place; table.place = function (markup, ...a) {
    return place.call(this, markup.replace(/(<g data-k="sum"[\s\S]*?<\/text>)/, (g) => `${g}<text class="reroll" x="0" y="17" text-anchor="middle">${Math.min(screen.width, screen.height) < 700 ? 'Tap or shake' : 'Tap'} to reroll</text>`), ...a); };
}
// the number in the card counts up or down to the new roll
function countTo(from) {
  clearInterval(counting);
  const to = total(), put = (n) => { const o = document.querySelector('.vrow.on .stepper output'); if (o) { o.setAttribute('aria-live', n === to ? 'polite' : 'off'); o.textContent = n; } };
  if (from === to) return;
  let n = from; put(n);
  counting = setInterval(() => { n += Math.sign(to - from); put(n); if (n === to) clearInterval(counting); }, Math.min(110, 700 / Math.abs(to - from)));
}

/* ── hold the drawn heap: still, face down, out of sight ── */
function holdDrawing() {
  flipping.forEach(clearTimeout); flipping = [];
  if (flipper) flipper.stop(); flipper = null;
  svg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  svg.classList.remove('faceup'); svg.classList.add('snap');
  table.render(1, 1, state.dice, { seed: MIXES[0], layers: true, up: false, spread: SPREAD });
  svg.getBoundingClientRect();
  flipped = true;   // (nothing for Get started to wait for)
  setTimeout(() => svg.classList.remove('snap'), 50);
}

/* Safari on an iPhone cuts the page off in a straight line under the clock, unless it's scrolled. So there's a little more
   picture above the top, and the starting screen opens scrolled just past it. Gone once the table's in view. (3D or drawn) */
const page = document.scrollingElement, LEAD = 72;
let lead = 0;
function leadIn() {
  if (!inStart() || !(/iPhone/.test(navigator.userAgent) || Q.has('lead')) || root.classList.contains('native') || navigator.standalone || innerWidth > innerHeight) return;
  lead = LEAD; history.scrollRestoration = 'manual';
  const y = page.scrollTop, toTop = window.scrollToTop; let timer = 0, held = false;
  visual.style.marginTop = `${LEAD}px`; page.scrollTop = y + LEAD;
  page.scrollTo = (o) => Element.prototype.scrollTo.call(page, { ...o, top: Math.max(lead, o.top) });   // (the page's own "back to the top" stops there)
  window.scrollToTop = (el, ms) => { if (lead && el === page) page.scrollTo({ top: 0, behavior: 'smooth' }); else toTop(el, ms); };
  const back = () => { clearTimeout(timer); if (lead) timer = setTimeout(() => { if (lead && !held && page.scrollTop < lead - 1) page.scrollTo({ top: 0, behavior: 'smooth' }); }, 140); };
  addEventListener('scroll', back, { passive: true });
  addEventListener('touchstart', () => { held = true; }, { passive: true });
  for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { held = false; back(); }, { passive: true });
}
function leadOut() {
  if (!lead) return;
  const y = page.scrollTop; lead = 0; delete page.scrollTo;
  visual.style.marginTop = ''; page.scrollTop = Math.max(0, y - LEAD);
}
leadIn();
/* turned on its side while still on the starting screen: that screen doesn't scroll sideways, so the page goes back to
   its top (the bit of extra picture above it, and wherever it had been scrolled to upright, would leave it cut off) */
addEventListener('resize', () => {
  if (!inStart() || root.classList.contains('native') || innerWidth <= innerHeight) return;
  leadOut(); if (page.scrollTop) page.scrollTop = 0;
});

/* ── Settings: the gear and its card. Whether you play with flowers, and, when there's 3D, how you see the table ── */
const settings = (() => {
  const box = document.querySelector('.setting');   // (the gear's in the page itself, so it's there from the start and never goes: only its card's added)
  box.insertAdjacentHTML('beforeend',
    `<div class="set-menu" id="set-menu" role="group" aria-label="Settings" hidden>
      <div class="set-view" hidden><b id="set-view">Perspective</b><div class="seg" role="radiogroup" aria-labelledby="set-view"><button type="button" role="radio" data-above="0" aria-label="Tilted" title="Tilted"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.1 3.5h7.8c.75 0 1.38.54 1.5 1.27l1.35 8.5c.14.9-.55 1.73-1.48 1.73H6.73c-.93 0-1.62-.83-1.48-1.73l1.35-8.5c.12-.73.75-1.27 1.5-1.27zM5.22 13.6v5.2c0 .94.76 1.7 1.7 1.7h10.16c.94 0 1.7-.76 1.7-1.7v-5.2"/><ellipse cx="12" cy="9.2" rx="2.3" ry="1.75"/></svg></button><button type="button" role="radio" data-above="1" aria-label="Bird’s eye" title="Bird’s eye"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.6" y="3" width="12.8" height="18" rx="2.2"/><circle cx="12" cy="12" r="2.4"/></svg></button></div></div>
      <button type="button" class="set-flowers" role="switch"><b>Play with flowers</b><i class="switch" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.09 6.61A3.95 3.95 0 0 1 15.91 6.61A3.95 3.95 0 0 1 18.33 14.06A3.95 3.95 0 0 1 12 18.66A3.95 3.95 0 0 1 5.67 14.06A3.95 3.95 0 0 1 8.09 6.61Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><g fill="#fff"><path d="M12 12L12 8.6M12 12L15.23 10.95M12 12L14 14.75M12 12L10 14.75M12 12L8.77 10.95" stroke="#fff" stroke-width=".9" stroke-linecap="round"/><circle cx="12" cy="8.3" r="1.1"/><circle cx="15.52" cy="10.86" r="1.1"/><circle cx="14.17" cy="14.99" r="1.1"/><circle cx="9.83" cy="14.99" r="1.1"/><circle cx="8.48" cy="10.86" r="1.1"/></g></svg></i></button>
      <button type="button" class="set-flowers set-sound" role="switch"><b>Sound</b><i class="switch" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5h2.6L11.4 6v12l-3.8-3.5H5z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path class="snd-on" d="M14.6 9.2a4 4 0 0 1 0 5.6M16.9 7a7.2 7.2 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="snd-off" d="M14.5 9.5l5 5M19.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></i></button>
      ${NATIVE ? '<a class="set-priv" href="https://ceciliayang.com/mahjong-setup/privacy/" target="_blank">Privacy</a>' : ''}<button type="button" class="set-over">Start over</button></div>`);   // (Apple asks for it in the app)
  const gear = box.querySelector('.gear'), menu = box.querySelector('.set-menu'), view = box.querySelector('.set-view'), flowers = box.querySelector('.set-flowers');
  const me = { view, above: null }, open = (on) => { menu.hidden = !on; gear.setAttribute('aria-expanded', String(on)); };
  const lit = () => flowers.setAttribute('aria-checked', String(!window.NO_FLOWERS));
  const sound = box.querySelector('.set-sound'), heard = () => sound.setAttribute('aria-checked', String(soundOn));
  heard(); sound.addEventListener('click', () => { soundOn = !soundOn; setSoundEnabled(soundOn, true); try { localStorage.setItem(SOUND, soundOn ? '1' : '0'); } catch (e) { /* (not kept) */ } heard(); haptic(); tick(.45); });
  lit(); gear.addEventListener('click', () => open(menu.hidden));
  // Privacy, in the app: the page comes up over the app (Safari's in-app view, @capacitor/browser), and Done brings you back, rather than leaving for Safari. Its bars are the app's beige (--beige)
  const priv = box.querySelector('.set-priv');
  if (priv && window.Capacitor && window.Capacitor.nativePromise) priv.addEventListener('click', (e) => { e.preventDefault(); haptic(); open(false); nativeCall('Browser', 'open', { url: priv.href, toolbarColor: '#f4f2ec' }).catch(() => window.open(priv.href, '_blank')); });
  flowers.addEventListener('click', () => { document.querySelector('.app').classList.remove('arrive');   /* (the steps, written again, don't make their entrance again) */ playFlowers(!!window.NO_FLOWERS); lit(); });
  // back to the starting screen, with nothing picked up from this setup (app.js: resuming)
  box.querySelector('.set-over').addEventListener('click', () => {
    haptic(true); open(false);
    Promise.all([...document.querySelector('.app').children].filter((c) => c !== box).map((c) => c.animate({ opacity: [1, 0] }, { duration: REDUCED ? 0 : 260, easing: 'ease-in', fill: 'forwards' }).finished)).then(() => {
      try { localStorage.removeItem(KEY); } catch (e) { /* (nothing kept) */ }
      history.scrollRestoration = 'manual'; page.scrollTop = 0;
      // a fresh visit, not a reload: Safari offers to "Reduce Protections" after every reload, so the page is opened anew
      // (the address with ?fresh, taken off again as it loads: index.html) rather than reloaded
      const u = new URL(location.href); u.searchParams.set('fresh', Date.now()); location.replace(u.href);
    });
  });
  view.addEventListener('click', (e) => { const b = e.target.closest('[data-above]'); if (b && me.above) me.above(b.dataset.above === '1'); });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !box.contains(e.target)) open(false); });
  document.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') { open(false); gear.focus(); }
    else if (/^Arrow/.test(e.key) && view.contains(e.target) && me.above) { e.preventDefault(); e.stopPropagation(); me.above(null); view.querySelector('[tabindex="0"]').focus(); }
  }, true);
  return me;
})();

let scene3 = null, later = 0, fromStart = false;
// the starting screen waits a moment for 3D, with the drawn tiles out of sight. If it isn't here in time they come in instead,
// and stay: 3D joins in once a step has played (calm). The same if this very script came late and they're already coming in
const WAIT = 2000, since = () => performance.now() - (window.OPENED || 0);
if (inStart() && since() < 500) { root.classList.add('gl3'); holdDrawing(); }
function drawnStart() { root.classList.remove('gl3'); flipped = false; SPILL.after = 0; intro(); }
let arrived = false;   // (3D's all downloaded, and only getting ready: worth waiting a little longer for)
const late = () => { if (scene3 || !root.classList.contains('gl3')) return; if (inStart()) drawnStart(); else { root.classList.remove('gl3'); letPlay(); } };
setTimeout(() => { if (arrived) setTimeout(late, 2500); else late(); }, WAIT - since());
const begin2d = window.begin, picture2d = window.picture;
// opened straight on a step (picking up where you left off): it waits for 3D the same way, out of sight, and then plays
let held = !inStart() && since() < 500;
if (held) {
  root.classList.add('gl3'); svg.style.opacity = 0;
  if (!REDUCED) { picture2d(state.step, 'glide'); svg.classList.remove('fade'); player.pause(); }
}
function letPlay() {
  if (!held) return;
  held = false; svg.style.opacity = '';
  for (const el of [svg, document.querySelector('#gl3d')]) if (el) el.animate({ opacity: [0, 1] }, 300);
  if (!REDUCED) { player.play(); controls(); }
}
// from the starting screen into step 1: the wall is built straight from where the tiles lie, once the view has drawn back
window.picture = (i, how) => {
  clearTimeout(later);
  const first = fromStart && i === 0 && scene3; fromStart = false;
  if (!first || REDUCED) return picture2d(i, how);
  later = setTimeout(() => picture2d(0, 'heap'), 1700);
};
window.begin = (i) => { if (scene3) scene3.leaveStart(); else { root.classList.remove('gl3'); setTimeout(() => { if (!scene3) leadOut(); }, 1200); } fromStart = true; begin2d(i); };   // (3D not here yet: the drawn tiles, until it is)

/* back to the drawn tiles, whatever 3D was doing. The drawing has kept up all along, so a step carries on where it is */
let tries = 0, run = 0, drawn = null;
// (the picture now showing, whoever draws it)
{ const render = table.render; table.render = function (...a) { drawn = a; return render.apply(this, a); }; }
const undo = [];   // (what 3D has changed on the page, to put back)
function toDrawing() {
  run++; scene3 = null;
  for (const f of undo.splice(0).reverse()) try { f(); } catch (e) { console.error(e); }
  if (inStart() && root.classList.contains('gl3')) drawnStart(); else root.classList.remove('gl3');
  letPlay();
}
// a step whose picture has finished playing: 3D can take over without anything jumping
const calm = (mine) => new Promise((ok) => { const look = () => {
  if (mine !== run) return;
  const still = !inStart() && !afterFlip && !document.hidden && (document.querySelector('#pp').classList.contains('word') || document.querySelector('#here').classList.contains('still'));
  if (still) ok(); else setTimeout(look, 300);
}; look(); });
function go3d() {
  const mine = ++run; tries++;
  start(mine).catch((e) => { console.error(e); if (mine === run) toDrawing(); });
  return mine;
}
// an iPhone can take 3D away to save memory: the drawn tiles take over, and 3D is tried again (twice at most)
function lost() {
  toDrawing();
  if (tries < 3) setTimeout(go3d, 1500);
}
go3d();

/* ── the faces: every kind of tile on one sheet, art on pure white (it's multiplied onto the tile, so only ink shows).
   The top half is for the starting screen's big tiles; the bottom half, for the steps' small ones, has no corner numbers ── */
const COLS = 7, ROWS = 12, FS = 4;
function imageFrom(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
async function faceSheet() {
  await Promise.race([document.fonts.load("700 42px 'LXGW WenKai TC'", '一二三四五六七八九萬東南西北中發梅蘭菊竹春夏秋冬'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = COLS * 60 * FS; c.height = ROWS * 80 * FS;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  await Promise.all([...Array(84).keys()].map(async (k) => {
    const el = new DOMParser().parseFromString(faceSvg(k % 42, k >= 42).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), 'image/svg+xml').documentElement;
    const ox = (k % COLS) * 60 * FS, oy = Math.floor(k / COLS) * 80 * FS;
    // the characters are drawn by the canvas, which can use the page's fonts (an svg drawn as a picture can't)
    const texts = [...el.querySelectorAll('text')].map((t) => {
      const a = (n, d) => t.getAttribute(n) || d;
      const r = { x: +a('x', 0), y: +a('y', 0), size: +a('font-size', 12), weight: a('font-weight', 400), fam: a('font-family', 'serif').replace(/-apple-system,?/g, ''), fill: a('fill', '#111'), anchor: a('text-anchor', 'start'), s: t.textContent };
      t.remove(); return r;
    });
    el.setAttribute('width', 60 * FS); el.setAttribute('height', 80 * FS);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(el)], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    URL.revokeObjectURL(url);
    g.drawImage(img, ox, oy);
    for (const t of texts) {
      g.font = `${t.weight} ${t.size * FS}px ${t.fam}`; g.fillStyle = t.fill;
      g.textAlign = t.anchor === 'middle' ? 'center' : t.anchor === 'end' ? 'right' : 'left';
      g.fillText(t.s, ox + t.x * FS, oy + t.y * FS);
    }
  }));
  return c;
}

async function start(mine) {
  if (Q.has('slow')) await new Promise(() => {});   // (to see what a slow connection gets: 3D never arrives)
  // the physics, the tiles' faces and the picture are all got ready side by side
  const physics = import('rapier').then(async ({ default: R }) => { await R.init(); return R; }), faces = faceSheet();
  Promise.all([physics, import('three'), import('../js/material.js?v=10')]).then(() => { arrived = true; }, () => {});
  for (const p of [physics, faces]) p.catch(() => {});   // (a failure's dealt with where they're waited for)
  const [THREE, { RoundedBoxGeometry }, { PICK, tileMaterial, artMaterial, shadowOf }, { makeFlower }, room] = await Promise.all([
    import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('../js/material.js?v=10'), import('../js/bloom.js?v=6'), imageFrom('js/lib/room.png'),
    new Promise((ok) => setTimeout(ok, inStart() ? 760 - since() : 0))]);   // (the words come in first: they'd stutter while the graphics chip is busy)
  if (!root.classList.contains('gl3')) await calm(mine);   // (the drawn tiles are out: not until there's a quiet moment)
  if (mine !== run) return;
  let gone = false;

  /* ── the picture ── */
  const canvas = document.createElement('canvas'); canvas.id = 'gl3d'; canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;pointer-events:none;max-width:none';
  svg.before(canvas);
  undo.push(() => { gone = true; canvas.remove(); });
  canvas.addEventListener('webglcontextlost', () => { if (!gone) lost(); });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });   // see-through: the page's own beige is the table
  undo.push(() => renderer.dispose());
  // sharp, but never more than a few million dots to draw; and less sharp if this device can't keep up (pace)
  let fine = 1;
  const sharpness = (w, h) => Math.max(Math.min(devicePixelRatio, 1.4), Math.min(devicePixelRatio, 2, Math.sqrt(2.6e6 / (w * h))) * fine);
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  {   // a soft room to reflect, worked out beforehand (js/lib/README.md)
    const c = Object.assign(document.createElement('canvas'), { width: room.width, height: room.height }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(room, 0, 0);
    const from = g.getImageData(0, 0, c.width, c.height).data, half = Uint16Array.from({ length: 256 }, (_, v) => THREE.DataUtils.toHalfFloat((2 ** (v / 255 * 9.8162) - 1) / 16)), to = new Uint16Array(from.length), one = THREE.DataUtils.toHalfFloat(1);
    for (let i = 0; i < from.length; i++) to[i] = i % 4 === 3 ? one : half[from[i]];
    const t = new THREE.DataTexture(to, c.width, c.height, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; scene.environment = t;
  }
  scene.environmentIntensity = 0.38;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b5b0a4', 1.35));
  const sun = new THREE.DirectionalLight('#ffffff', 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 2.6; sun.shadow.blurSamples = 8; sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const table3 = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ ...shadowOf(THREE, PICK), depthWrite: false }));
  table3.rotation.x = -Math.PI / 2; table3.receiveShadow = true; scene.add(table3);

  /* The camera has two places, and drops from one to the other (seat: 0 to 1).
     Above: it looks straight down, so the tiles' tops keep the drawing's shapes and places; it stands off towards the
     bottom right, so their sides show below and to the right, as in the drawing.
     Your seat: it looks across the table from your side, far enough back to take in everyone's tiles.
     Either way the middle of the table is pinned to a spot on the screen, and everything's drawn round that. */
  const camera = new THREE.PerspectiveCamera(), ANCHOR = new THREE.Vector3(0, TT, 0), DOWN = Math.PI / 2, SEAT = { pitch: 0.82, far: 13.5 };
  let size = '', shape = '', zoom = 1, seat = 0, drop = null, view = { x0: 0, x1: 0, z0: 0, z1: 0 };
  let opening = inStart(), near = opening ? 1 : 0;   // (the starting screen, until the view's come down to the table: closer in, and the picture fills the screen so no tile is cut off)
  function opened() { opening = false; near = lean = 0; tipping = null; leadOut(); }
  const VIEW = 'mahjong-setup:view';
  let fromAbove = false;   // (the view picked in Settings, for once past the starting screen; kept on this device)
  try { fromAbove = localStorage.getItem(VIEW) === 'above'; } catch (e) { /* (not kept) */ }
  const home = () => fromAbove ? 0 : 1;
  // the starting screen in the tilted view (lean: 0 to 1): tipped about the edge of the heap nearest the words, which stays put, and closer in (the tiles further off look smaller)
  const TIP = 0.86, pivot = new THREE.Vector3(); let lean = opening && !fromAbove ? 1 : 0, tipping = null;
  const v3a = new THREE.Vector3(), v3b = new THREE.Vector3(), box = { w: 0, h: 0, top: 0, k0: 1, cx: 0, cy: 0 };
  const aim = (pos, pitch) => { camera.position.copy(pos); camera.rotation.set(-pitch, 0, 0); camera.updateMatrixWorld(true); };
  const tangent = (p) => { v3a.copy(p).applyMatrix4(camera.matrixWorldInverse); return [v3a.x / -v3a.z, v3a.y / -v3a.z, -v3a.z]; };
  const mixN = (a, b, t) => a + (b - a) * t;
  function layout() {
    const v = visual.getBoundingClientRect(), wide = innerWidth >= 860 && innerHeight > 520 && innerWidth > innerHeight;
    const left = -Math.round(v.left), w = Math.round(wide ? v.right + 40 : innerWidth), h = Math.round(v.height + (wide ? 0 : 150));
    const tall = opening ? Math.max(h, innerHeight) : h, broad = opening ? Math.max(w, innerWidth) : w;
    if (size !== (size = [left, broad, tall, lead, fine].join())) {
      Object.assign(canvas.style, { left: `${left}px`, top: `${-lead}px`, width: `${broad}px`, height: `${tall + lead}px` });
      renderer.setPixelRatio(sharpness(broad, tall + lead)); renderer.setSize(broad, tall + lead, false);
    }
    const b = svg.getBoundingClientRect(), m = /matrix\(([^,]+)/.exec(getComputedStyle(table.zoomG).transform);
    zoom = m ? +m[1] : 1;
    const k0 = Math.min(b.width, b.height) / 368;
    let k = k0 * zoom / S, mx = b.left + b.width / 2, my = b.top + b.height / 2 - v.top;
    if (near && k) {   // closer in, from the edge of the heap nearest the words
      const q = 1 + .32 * near, side = innerWidth > innerHeight, X = side ? mx + 4.9 * k : mx, Y = side ? my : my + 4.9 * k;
      k *= q; mx = X + (mx - X) * q; my = Y + (my - Y) * q;
    }
    const now = [k, mx, my, w, h, broad, tall, lead, seat, lean].map((n) => n.toFixed(4)).join();
    if (shape === now || !k) return false;
    shape = now;
    Object.assign(box, { w: broad, h: tall + lead, top: v.top - lead, k0, cx: mx, cy: my + v.top });
    // above: how the drawing lies on the screen
    const x0 = -mx / k, x1 = (w - mx) / k, z0 = -my / k, z1 = (h - my) / k, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = Math.max(x1 - x0, z1 - z0) * 1.5;
    const above = new THREE.Vector3(cx + H * 0.22, H + TT, cz + H * 0.5);
    let pos = above, pitch = DOWN, f = k * H, ax = mx, ay = my;
    if (lean > 0) {
      const edge = 4.9 * near, side = innerWidth > innerHeight; pivot.set(side ? edge : 0, TT, side ? 0 : edge);   // (the middle of the table, once the view's drawn back)
      pos.lerp(v3b.set(cx, TT + H * Math.sin(TIP), pivot.z + H * Math.cos(TIP)), lean); pitch = mixN(DOWN, TIP, lean); aim(pos, pitch);
      const P = tangent(pivot), O = tangent(ANCHOR);
      f = k * P[2] * (1 + (side ? .25 : .30) * lean * near); ax = mx + (pivot.x - (side ? .4 * lean * near : 0)) * k + f * (O[0] - P[0]); ay = my + pivot.z * k - f * (O[1] - P[1]);
    }
    if (seat > 0) {
      // your seat: as big as fits between the players' names
      const low = new THREE.Vector3(0, SEAT.far * Math.sin(SEAT.pitch), SEAT.far * Math.cos(SEAT.pitch)), R = zoom > 1 ? mixN(4.15, 3.85, (zoom - 1) / 0.3) : 4.15;
      aim(low, SEAT.pitch);
      const A = tangent(ANCHOR), see = (p) => tangent(v3b.set(...p)), fit = (R) => {
        const P = [[-R, 0, R], [R, 0, R], [-R, .4, -R], [R, .4, -R]].map(see), us = P.map((p) => p[0]), vs = P.map((p) => p[1]), U = [Math.min(...us), Math.max(...us)], V = [Math.min(...vs), Math.max(...vs)];
        const fs = Math.min(Math.min(v.width - 20, b.width * 1.17) / (U[1] - U[0]), b.height * 0.84 / (V[1] - V[0]));
        return [fs, mx - fs * ((U[0] + U[1]) / 2 - A[0]), my + fs * ((V[0] + V[1]) / 2 - A[1])];
      };
      const [fs, sx, sy] = fit(R);
      // (where the players' names go by: the table as it lies once the deal starts, so they stay put from step to step)
      const [f1, x1s, y1s] = fit(4.15), onY = (p) => y1s - f1 * (see(p)[1] - A[1]) + v.top;
      box.far = onY([0, .45, -4]); box.near = onY([0, 0, 4]); box.side = x1s + f1 * (see([-4.1, .45, 1.2])[0] - A[0]);
      pos = above.lerp(low, seat); pitch = mixN(pitch, SEAT.pitch, seat); f = Math.exp(mixN(Math.log(f), Math.log(fs), seat)); ax = mixN(ax, sx, seat); ay = mixN(ay, sy, seat);
    }
    aim(pos, pitch);
    const A = tangent(ANCHOR), n = 1;
    camera.projectionMatrix.makePerspective((A[0] - ax / f) * n, (A[0] + (broad - ax) / f) * n, (A[1] + (ay + lead) / f) * n, (A[1] - (tall - ay) / f) * n, n, 60);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    view = { x0, x1, z0: z0 - lead / k, z1 };
    if (lean > 0) {   // (tipped, more of the table shows further off)
      for (const px of [0, w]) {
        v3a.set((px - ax) / f + A[0], A[1] + (ay + lead) / f, -1).transformDirection(camera.matrixWorld);
        const d = Math.min(60, v3a.y < -.05 ? -pos.y / v3a.y : 60); view.x0 = Math.min(view.x0, pos.x + v3a.x * d); view.x1 = Math.max(view.x1, pos.x + v3a.x * d); view.z0 = Math.max(-5.4, Math.min(view.z0, pos.z + v3a.z * d));
      }
      view.x0 = Math.max(view.x0, Math.min(x0, -5.4)); view.x1 = Math.min(view.x1, Math.max(x1, 5.4));
    }
    const lx = lean > 0 ? (view.x0 + view.x1) / 2 : cx, lz = lean > 0 ? (view.z0 + view.z1) / 2 : cz;
    const r = Math.min(8, (lean > 0 ? Math.hypot(view.x1 - view.x0, view.z1 - view.z0) : Math.hypot(x1 - x0, z1 - z0)) / 2 + 0.6), sc = sun.shadow.camera;
    const tx = r < 8 ? lx : 0, tz = r < 8 ? lz : 0, low = Math.max(seat, lean);
    // (the light comes round to your side as you sit down, so the tiles facing you aren't in shade)
    sun.target.position.set(tx, 0, tz); sun.position.set(tx - mixN(3.2, 3.6, low), 9, tz + mixN(0.6, 3, low));   // (never opposite you: it'd glare off the tiles' backs)
    Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 24 }); sc.updateProjectionMatrix();
    return true;
  }
  undo.push(() => { if (!inStart()) leadOut(); });
  layout();

  /* the words on the table (drawn by the page, flat) go where their spot on the table now appears; the players' names
     stay round the edge, close to the table */
  const onScreen = (x, y, z) => { v3a.set(x, y, z).project(camera); return [(v3a.x + 1) / 2 * box.w, (1 - v3a.y) / 2 * box.h + box.top]; };
  // (on a phone West's name stays put from step to step, unless the table's much smaller than its space)
  function words() {
    const flatWest = box.cy + (-24.5 - C) * box.k0;
    if (!seat && !words.moved) return;
    words.moved = seat > 0;
    const { far, near } = box, U = box.k0, side = (far + near) / 2 - 24 * U;   // (the side players' names: halfway down the table, over any tiles there)
    const more = innerWidth < 860 || innerWidth <= innerHeight ? 9 : 0;   // (on a phone, a little more room between West's name and tiles)
    const west = flatWest - more / 2 * U, top = west + Math.max(0, far - (more ? 62 + more : 52) * U - west), low = Math.min(box.cy + (344.6 - C) * U, near + 34 * U);
    const out = Math.min(box.cx - 33, Math.max(192.2 * U, box.cx - box.side + 18));   // (clear of their tiles where there's room)
    for (const layer of [table.over, table.fixed]) for (const el of layer.children) {
      if (/^(top|h\d-|dc\d|dd\d|dr\d|rep\d|d\d$)/.test(el.dataset.k || '')) continue;
      const arrow = /^dealdir/.test(el.dataset.k);
      if (!seat) { el.style.translate = ''; if (arrow) el.style.removeProperty('--lay'); el.style.removeProperty('--nudge'); continue; }
      const M = new DOMMatrix(getComputedStyle(el).transform), x = M.e, y = M.f;
      if (arrow) {   // (the deal's arrow lies flat on the table: how the table round it looks from here, as a matrix. Kept on the arrow's holder: on the arrow itself it would look changed at the next picture, and start over)
        const at = (dx, dz) => onScreen((x + dx - C) * S, TT, (y + dz - C) * S), k = 8 * U * zoom, [x0, y0] = at(-4, 0), [x1, y1] = at(4, 0), [x2, y2] = at(0, -4), [x3, y3] = at(0, 4);
        const J = new DOMMatrix([(x1 - x0) / k, (y1 - y0) / k, (x3 - x2) / k, (y3 - y2) / k, 0, 0]), turn = new DOMMatrix([M.a, M.b, M.c, M.d, 0, 0]), L = turn.inverse().multiply(J).multiply(turn);
        el.style.setProperty('--lay', `matrix(${[L.a, L.b, L.c, L.d].map((n) => n.toFixed(4)).join()}, 0, 0)`);
      }
      let X, Y;
      if (layer === table.fixed) {
        const t = (y - 160) / 184.6; X = box.cx + (x - C) / 192.2 * out;   // (the side names clear of their players' tiles)
        Y = t < 0 ? mixN(side, top, Math.min(1, Math.max(0, (-t - .07) / .93))) : mixN(side, low, Math.min(1, t));
        X = mixN(box.cx + (x - C) * U, X, seat); Y = mixN(box.cy + (y - C) * U, Y, seat);
      } else if (/^cap:/.test(el.dataset.k)) {   // (the caption's two halves keep together)
        [X, Y] = onScreen(0, TT, (y - C) * S); X += (x - C) * U * zoom;
      } else [X, Y] = onScreen((x - C) * S, TT, (y - C) * S);
      if (/^lit:\d+:2/.test(el.dataset.k)) Y = Math.max(Y, onScreen((x - C) * S, 0, -2.625)[1] + 12 * U * zoom * seat);   // (the far wall's count: below the front of its tiles, which you see from here)
      const u = U * (layer === table.fixed ? 1 : zoom);
      // (the caption's words take it, not their holder: "18 across" slides over for "× 2 high", and Chrome drops a holder's own translate while it slides)
      if (/^cap:/.test(el.dataset.k)) { el.style.setProperty('--nudge', `${(((X - box.cx) / u + C - x) / M.a).toFixed(2)}px ${(((Y - box.cy) / u + C - y) / M.a).toFixed(2)}px`); continue; }
      el.style.translate = `${((X - box.cx) / u + C - x).toFixed(2)}px ${((Y - box.cy) / u + C - y).toFixed(2)}px`;
    }
  }

  /* ── the tiles ── milky resin (js/material.js: what they're made of, picked on preview/tiles.html) */
  // (all 144, from where they lie in the starting screen's heap. Opened in the middle of a step, they're placed by the picture)
  const ps = inStart() ? table.pieces(MIXES[0], SPREAD) : Array.from({ length: 144 }, (_, i) => ({ kind: i < 72 ? 'stack' : 'top', n: i, x: 170, y: 170, rot: 0, hw: 5, hh: 7.5 })), N = ps.length;
  const stuff = tileMaterial(THREE, { TW, TT, TL, sun: new THREE.Vector3(0, 1, 0) }), mat = stuff.mat; stuff.set(PICK);
  const bodyGeo = new RoundedBoxGeometry(TW, TT, TL, 3, 0.022), tones = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  bodyGeo.setAttribute('tone', tones);
  const bodies3 = new THREE.InstancedMesh(bodyGeo, mat, N);
  bodies3.castShadow = true;   // (shadows fall on the table only: on the tiles' own sides they came out speckled)
  // (a tile high up has no shadow yet: it grows in as the tile comes down)
  bodies3.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  bodies3.customDepthMaterial.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(1.2, 2.4, instanceMatrix[3].y);'); };
  bodies3.frustumCulled = false; scene.add(bodies3);
  // the art, multiplied onto the face (white leaves the tile as it is)
  const tex = new THREE.CanvasTexture(document.createElement('canvas')); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const faceGeo = new THREE.PlaneGeometry(TW * 0.86, TW * 0.86 * 4 / 3); faceGeo.rotateX(-Math.PI / 2); faceGeo.translate(0, TT / 2 + 0.0012, 0);
  const kinds = []; for (let k = 0; k < 34; k++) kinds.push(k, k, k, k); for (let k = 34; k < 42; k++) kinds.push(k);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  faceGeo.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(ps.flatMap((_, i) => [kinds[i] % COLS, ROWS - 1 - Math.floor(kinds[i] / COLS)])), 2));
  const faceMat = artMaterial(THREE, { tex, COLS, ROWS, U: stuff.U });
  const cells = faceGeo.getAttribute('cell');
  const setKind = (i, k) => { cells.setXY(i, k % COLS, ROWS - 1 - Math.floor(k / COLS)); cells.needsUpdate = true; };
  const faces3 = new THREE.InstancedMesh(faceGeo, faceMat, N); faces3.frustumCulled = false; faces3.renderOrder = 2; scene.add(faces3);
  // a soft dark patch right under each tile, so it sits on the table (fades as it lifts)
  const patch = document.createElement('canvas'); patch.width = patch.height = 96;
  { const g = patch.getContext('2d'), im = g.createImageData(96, 96);
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      const u = Math.abs((x + .5) / 48 - 1), v = Math.abs((y + .5) / 48 - 1), d = (u ** 5 + v ** 5) ** .2, t = Math.min(1, Math.max(0, (d - .72) / .28));
      im.data.set([255, 255, 255, 150 * (1 - t * t * (3 - 2 * t))], (y * 96 + x) * 4);
    }
    g.putImageData(im, 0, 0); }
  const contactGeo = new THREE.PlaneGeometry(TW * 1.24, TL * 1.18); contactGeo.rotateX(-Math.PI / 2);
  const contacts = new THREE.InstancedMesh(contactGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(patch), color: '#2a2216', transparent: true, depthWrite: false, toneMapped: false }), N);
  contacts.frustumCulled = false; contacts.renderOrder = -1; scene.add(contacts);

  // (the tiles' material takes the graphics chip a while to get ready: done while the rest arrives)
  const [RAPIER, sheet] = await Promise.all([physics, faces, renderer.compileAsync(scene, camera)]);
  if (!root.classList.contains('gl3')) { await calm(mine); opening = false; near = lean = 0; }   // (the drawn tiles came out meanwhile)
  if (mine !== run) return;
  tex.image = sheet; tex.needsUpdate = true; layout();

  /* ── the physics ── */
  const G = 62, STEP = 1 / 90;
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }); world.timestep = STEP;
  world.createCollider(RAPIER.ColliderDesc.cuboid(40, 1, 40).setTranslation(0, -1, 0).setFriction(0.7));
  const yaw = (p) => -(p.rot + (p.hw > p.hh ? 90 : 0)) * Math.PI / 180;
  const UP = new THREE.Vector3(0, 1, 0), LONG = new THREE.Vector3(0, 0, 1);
  const tiles = ps.map((p, i) => {
    const slot = new THREE.Vector3((p.x - C) * S, TT / 2, (p.y - C) * S), q = new THREE.Quaternion().setFromAxisAngle(UP, yaw(p));
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(slot.x, -5, slot.z).setRotation(q).setCcdEnabled(true));
    const col = world.createCollider(RAPIER.ColliderDesc.cuboid(TW / 2, TT / 2, TL / 2).setFriction(0.35).setRestitution(0.08), body);
    col.setEnabled(false);
    return { key: `${p.kind === 'stack' ? 'b' : 't'}${Math.floor((p.n % 72) / 18)}-${p.n % 18}`, i, p, slot, size: 1, tone: 0, toneTo: 0, goal: null, fly: null, q, body, col, pos: slot.clone(), rot: q.clone(), shown: false, down: false, anim: null };
  });
  const flat = (t) => t.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LONG, Math.PI));   // lying face down in its slot

  /* spilled from directly over the table, for real: each tile is let go high up over its own spot, turning a little, and the
     rest is physics. They're heavy: they hit on an edge, tip over, skid and knock into each other, but hardly bounce. You see
     the table at a slant, so they come in past the top of the screen, large, and get smaller as they fall away from you */
  const DROP = 52, TOP = 0.88;
  function letGo(t) {
    t.shown = true; t.col.setEnabled(true);
    if (t.at < -1) { t.body.setTranslation(t.slot, true); return; }   // (out of sight: already lying there)
    t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    let high = TT / 2 + TOP * camera.position.y;
    if (lean > .5) { const top = high; for (high = 1.5; high < top && onScreen(t.slot.x, high, t.slot.z)[1] > box.top - 130; high += .25); }   // (from just past the top of the screen)
    t.body.setTranslation({ x: t.slot.x, y: high, z: t.slot.z }, true);
    t.body.setRotation(tmpQ.setFromEuler(tmpE.set((rnd() - .5) * .9, 0, (rnd() - .5) * .9)).multiply(rnd() < .28 ? flat(t) : t.q), true);   // (about a quarter of them the other way up)
    t.body.setGravityScale(DROP / G, true); t.body.setAngularDamping(.6);
    t.body.setLinvel({ x: (rnd() - .5) * .5, y: -4, z: (rnd() - .5) * .5 }, true);
    t.body.setAngvel({ x: (rnd() - .5) * 4, y: (rnd() - .5) * 5, z: (rnd() - .5) * 4 }, true);
  }
  // once it's hit the table its weight keeps it there: it can tip over and skid a little, but not spring back up
  function thud(t) {
    const p = t.body.translation(); if (p.y > .5 || time < (t.tipped || 0)) return;
    const v = t.body.linvel(); if (!t.hit && v.y < -2) return;
    if (!t.hit) { t.hit = true; t.body.setAngularDamping(3); t.body.setLinearDamping(2.5); tick(.3 + Math.min(.3, -v.y / 30)); }
    if (v.y > .15) t.body.setLinvel({ x: v.x * .8, y: .15, z: v.z * .8 }, true);
  }
  // one left standing on its side or end doesn't stay there (real tiles have rounded edges): it topples the way it's leaning
  function topple(t) {
    const p = t.body.translation(), r = t.body.rotation(), w = t.body.angvel();
    if (p.y > .4 || t.tips > 4 || time < (t.tipped || 0) || Math.hypot(w.x, w.y, w.z) > 2) return;
    tmpV.copy(UP).applyQuaternion(tmpQ.set(r.x, r.y, r.z, r.w)); if (Math.abs(tmpV.y) > .8) return;
    t.tips = (t.tips || 0) + 1; t.tipped = time + .12;
    const way = tmpV.y < -.05 ? -1 : 1, n = Math.hypot(tmpV.x, tmpV.z) || 1;
    const wx = -tmpV.z / n * 8.6 * way, wz = tmpV.x / n * 8.6 * way, b = TT / 2 / 8.6;   // (it rolls over its lower edge, so its middle goes with it)
    t.body.setAngvel({ x: wx, y: 0, z: wz }, true);
    t.body.setLinvel({ x: -wz * p.y, y: 8.6 * 8.6 * b, z: wx * p.y }, true);
  }
  /* once they've come to rest: each tile's place is now wherever it landed, with any that lie on one another drawn apart */
  function takePlaces() {
    const L = tiles.map((t) => { const p = t.body.translation(), r = t.body.rotation();
      t.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      tmpQ.set(r.x, r.y, r.z, r.w); t.faceUp = tmpV.copy(UP).applyQuaternion(tmpQ).y > -.2; tmpV.copy(LONG).applyQuaternion(tmpQ);
      return { x: p.x / S, y: p.z / S, yaw: Math.atan2(tmpV.x, tmpV.z) * 180 / Math.PI }; });
    apart(L, [-1e4, 1e4, -1e4, 1e4], 200);
    tiles.forEach((t, i) => { t.slot.set(L[i].x * S, TT / 2, L[i].y * S); t.q.setFromAxisAngle(UP, L[i].yaw * Math.PI / 180); });
    // neighbours turn at different heights, so they're clear of each other; one lying on another goes first, and higher
    const at = new Map(tiles.map((t) => [t, { ...t.body.translation() }])), level = new Map();
    const by = (t, o) => Math.hypot(at.get(o).x - at.get(t).x, at.get(o).z - at.get(t).z), on = (t, o) => by(t, o) < .5 && at.get(t).y - at.get(o).y > .04;
    const low = [...tiles].sort((a, b) => at.get(a).y - at.get(b).y);
    for (const t of low) {
      const done = [...level.keys()], near = new Set(done.filter((o) => Math.min(by(t, o), Math.hypot(o.slot.x - t.slot.x, o.slot.z - t.slot.z)) < .58).map((o) => level.get(o)));
      let n = Math.max(0, ...done.filter((o) => on(t, o)).map((o) => level.get(o) + 1)); while (near.has(n)) n++;
      const room = tiles.every((o) => o === t || Math.min(by(t, o), Math.hypot(o.slot.x - t.slot.x, o.slot.z - t.slot.z)) > .58);
      level.set(t, n); t.hop = room ? .1 : .3 + n * .34;   // (they're heavy: lifted no higher than it takes to turn, or to clear the ones beside it)
    }
    // (and together, so one isn't on its way down as the one beside it comes up)
    for (let n = 0; n < 6; n++) for (const t of tiles) for (const o of tiles) if (t.turn > o.turn && !on(o, t) && !on(t, o) && Math.min(by(t, o), Math.hypot(o.slot.x - t.slot.x, o.slot.z - t.slot.z)) < .58) o.turn = t.turn;
    for (const t of low.reverse()) for (const o of tiles) if (o !== t && on(t, o)) o.turn = Math.max(o.turn, t.turn + .16);
  }
  // turned over: lifted a little, rolled about its long side, set down face down in its place (one that landed face down
  // only straightens up, if it has to)
  function turnOver(t, ms, hop) {
    const p = t.body.translation(), r = t.body.rotation(), from = new THREE.Vector3(p.x, p.y, p.z), q0 = new THREE.Quaternion(r.x, r.y, r.z, r.w), to = flat(t);
    t.down = true;
    const there = from.distanceTo(t.slot) < .004 && Math.abs(q0.dot(to)) > .9998;
    if (!t.faceUp && there) return;
    t.anim = { t: 0, ms, hop: t.faceUp || from.y > TT / 2 + .02 ? hop : 0, from, q0, half: t.faceUp ? Math.PI : 0, to: t.faceUp ? t.q.clone() : to };
  }
  const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10), tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpV = new THREE.Vector3();
  function stepAnim(t, dt) {
    const a = t.anim; a.t = Math.min(a.ms, a.t + dt * 1000);
    const k = Math.pow(a.t / a.ms, 1.25), r = Math.min(1, Math.max(0, (k - .14) / .74)), e = r * r * (3 - 2 * r), u = Math.min(1, k / .2);   // (one move: always turning, and always on its way up or down)
    tmpQ.copy(a.q0).slerp(a.to, e).multiply(tmpQ2.setFromAxisAngle(LONG, a.half * e));
    tmpV.copy(a.from).lerp(t.slot, e); tmpV.y += a.hop * 4 * k * (1 - k) * u * u * (3 - 2 * u);
    t.body.setNextKinematicTranslation(tmpV); t.body.setNextKinematicRotation(tmpQ);
    if (a.t >= a.ms) { t.anim = null; tick(.22); }   // (set down)
  }

  /* hands mixing: palms pressed on the tiles where you can see them, sweeping round in wide circles, the way people do. The
     tiles under a palm go with it, the ones in the way are pushed along. Every tile stays flat on the table, so none can
     climb over another. */
  let hands = [];
  const X = tiles.map((t) => t.slot.x), Z = tiles.map((t) => t.slot.z), R = (a) => (Math.max(...a) - Math.min(...a)) / 2, M = (a) => (Math.max(...a) + Math.min(...a)) / 2;
  const heap = { x: M(X), z: M(Z), rx: R(X) + TL * .6, rz: R(Z) + TL * .6 };
  // a rim just past the heap's edge, so it keeps its size and no tile bounces or slides away from the rest
  for (let a = 0; a < 40; a++) {
    const th = a / 40 * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 3, 0.1).setFriction(0).setTranslation(heap.x + c * (heap.rx + .1), 0, heap.z + s * (heap.rz + .1))
      .setRotation(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(c / heap.rx, s / heap.rz))));
  }
  function startMixing() {
    for (const t of tiles) {
      t.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      t.body.setTranslation(t.slot, true); t.body.setRotation(flat(t), true);
      t.body.setEnabledTranslations(true, false, true, true); t.body.setEnabledRotations(false, true, false, true);
      t.body.setLinearDamping(10); t.body.setAngularDamping(10); t.body.setLinvel({ x: 0, y: 0, z: 0 }, true); t.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      t.col.setFriction(0.15);
    }
  }
  function sweep(h) {   // (a hand comes down: how long it goes round for, how far, how wide)
    const x0 = Math.max(view.x0, heap.x - heap.rx), x1 = Math.min(view.x1, heap.x + heap.rx), z0 = Math.max(view.z0, heap.z - heap.rz), z1 = Math.min(view.z1, heap.z + heap.rz);
    const w = x1 - x0, d = z1 - z0;
    Object.assign(h, { t: 0, dur: 3 + Math.random() * .8, turns: 1 + Math.random() * .3, palm: Math.min(1.5, Math.max(.8, Math.min(w, d) * .36)), r: Math.min(w, d) * (.17 + Math.random() * .05),
      cx: x0 + w * (h.at[0] + (Math.random() - .5) * .3), cz: z0 + d * (h.at[1] + (Math.random() - .5) * .4) });
  }
  // the phone's tipped: the tiles you can see slide that way, as on a tray: the screen's edges are its sides, and the words its near side
  let tipped = 0, tray = null, bumped = 0;
  const ground = (px, py) => { v3a.set(px / box.w * 2 - 1, 1 - (py - box.top) / box.h * 2, .5).unproject(camera).sub(camera.position); const d = (TT - camera.position.y) / Math.min(-.02, v3a.y); return [camera.position.x + v3a.x * d, camera.position.z + v3a.z * d]; };
  function makeTray() {
    const side = innerWidth > innerHeight, [ex, ey] = onScreen(side ? 4.9 : 0, TT, side ? 0 : 4.9), r = side ? Math.min(innerWidth, ex) : innerWidth, low = side ? innerHeight : ey, top = visual.getBoundingClientRect().top;
    const P = [[0, top], [r, top], [r, low], [0, low]].map(([x, y]) => ground(x, y));
    const sides = P.map(([x, z], i) => { const [x2, z2] = P[(i + 1) % 4], l = Math.hypot(x2 - x, z2 - z) || 1; return [x, z, -(z2 - z) / l, (x2 - x) / l]; });   // (a point on it, and the way in)
    tray = { sides, in: tiles.filter((t) => { const p = t.body.translation(); return sides.every(([x, z, nx, nz]) => (p.x - x) * nx + (p.z - z) * nz > -.05); }) };
  }
  function slide(dt) {
    const { x, y } = motion.tip, s = Math.hypot(x, y), going = motion.on && s > .7; tipped -= dt;
    if (going && tipped <= 0 && !tipping) makeTray();
    if (going) tipped = 1.6;
    if (tipped <= 0 || !tray) return;
    const k = going ? (s - .7) / s * 13 * dt : 0;
    for (const t of tray.in) {
      const v = t.body.linvel(), w = t.body.angvel(), p = t.body.translation(), own = .8 + (t.i % 7) * .06;   // (no two quite alike)
      let vx = v.x + x * k * own, vz = v.z - y * k * own;
      for (const [ax, az, nx, nz] of tray.sides) {
        const gap = (p.x - ax) * nx + (p.z - az) * nz - .17; if (gap > 0) continue;
        const into = vx * nx + vz * nz; if (into < -1.4 && time - bumped > .07) { bumped = time; knock(-into); } if (into < 0) { vx -= nx * into * 1.3; vz -= nz * into * 1.3; }
        const back = Math.min(2.5, -gap * 12) * Math.min(1, dt * 30); vx += nx * back; vz += nz * back;
      }
      t.body.setLinvel({ x: vx, y: 0, z: vz }, true); if (going) t.body.setAngvel({ x: 0, y: w.y + ((t.i % 5) - 2) * s * .5 * dt, z: 0 }, true);
    }
  }
  function stepHands(dt) {
    if (!hands.length) {   // a pair, going round opposite ways, as your own two hands do
      hands = [{ at: [.27, .52], dir: 1, a: 2.4 }, { at: [.73, .6], dir: -1, a: .9 }]; hands.forEach(sweep); hands[1].t = -.25;
    }
    // tiles on the move drift towards where there's room, so they spread out again instead of bunching up
    for (const t of tiles) {
      const v = t.body.linvel(), q = t.body.translation(), ox = (q.x - heap.x) / heap.rx, oz = (q.z - heap.z) / heap.rz, out = Math.hypot(ox, oz);
      if (out > 1 && !t.lost) { t.lost = true; t.col.setEnabled(false); }   // (got out somehow: it slides back in)
      if (t.lost) { if (out > .94) { t.body.setLinvel({ x: -ox / out * 3, y: 0, z: -oz / out * 3 }, true); continue; } t.lost = false; t.col.setEnabled(true); }
      if (Math.hypot(v.x, v.z) < .25) continue;
      let x = 0, z = 0;
      for (const o of tiles) { if (o === t) continue; const dx = q.x - o.pos.x, dz = q.z - o.pos.z, d2 = dx * dx + dz * dz; if (d2 < .81 && d2 > .001) { const d = Math.sqrt(d2), f = (1 - d / .9) / d; x += dx * f; z += dz * f; } }
      const ex = (q.x - heap.x) / heap.rx, ez = (q.z - heap.z) / heap.rz, edge = Math.max(0, Math.hypot(ex, ez) - .85) * 8;
      t.body.setLinvel({ x: v.x + (x - ex * edge) * 7 * dt, y: 0, z: v.z + (z - ez * edge) * 7 * dt }, true);
    }
    if (tipped > 0) return;   // (you're moving them yourself)
    for (const h of hands) {
      h.t += dt; if (h.t > h.dur + .12) sweep(h);
      const k = h.t / h.dur; if (k <= 0 || k >= 1) continue;
      const press = Math.min(1, Math.sin(k * Math.PI) * 2.2), w = h.dir * h.turns * Math.PI * 2 / h.dur * 1.25 * press;
      h.a += w * dt;
      const c = Math.cos(h.a), n = Math.sin(h.a), x = h.cx + c * h.r, z = h.cz + n * h.r, vx = -n * h.r * w, vz = c * h.r * w;
      for (const t of tiles) {
        const q = t.body.translation(), dx = q.x - x, dz = q.z - z, far = Math.hypot(dx, dz) / h.palm; if (far > 1) continue;
        const hold = press * Math.min(1, (1 - far) * 2.5) * Math.min(1, dt * 12), v = t.body.linvel(), g = t.body.angvel(), spin = ((t.i % 5) - 2) * .35 - w * .25;
        t.body.setLinvel({ x: v.x + (vx - v.x) * hold, y: 0, z: v.z + (vz - v.z) * hold }, true);
        t.body.setAngvel({ x: 0, y: g.y + (spin - g.y) * hold, z: 0 }, true);
      }
    }
  }

  /* ── the run of it ── */
  // spilled, then turned over a patch at a time, each patch just behind the last, then mixed
  const TURN = 2.2, GROUPS = 5, LAG = 0.08, FLIP_MS = 600;
  {
    const coming = [];
    for (const t of tiles) {
      t.at = -9;
      if (t.slot.x > view.x0 - .5 && t.slot.x < view.x1 + .5 && t.slot.z > view.z0 - .5 && t.slot.z < view.z1 + .5) coming.push([rnd() * 3 - t.slot.z, t]);
    }
    // one after another, loosely from the front to the back (so they don't pass in front of ones already down)
    coming.sort((a, b) => a[0] - b[0]).forEach(([, t], i) => { t.at = .02 + i / coming.length * .95 + rnd() * .04; });
  }
  {
    // the patches: about as many tiles as two hands would take, in no special order
    const mid = [];
    for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) mid.push([heap.x + (c + (r & 1) / 2) * 1.75 + (rnd() - .5) * .5, heap.z + r * 1.55 + (rnd() - .5) * .5, (c + 3 + (r + 3) * 2) % GROUPS]);
    for (const t of tiles) {
      const d = mid.map(([x, z]) => Math.hypot(t.slot.x - x, t.slot.z - z));
      t.turn = TURN + mid[d.indexOf(Math.min(...d))][2] * LAG + rnd() * .02;
    }
  }
  const MIX = TURN + GROUPS * LAG + FLIP_MS / 1000;
  let placed3 = false, time = 0, phase = 'throw', acc = 0, raf = 0;
  function sim(dt) {
    time += dt;
    if (phase === 'throw' && !placed3 && time >= TURN) { placed3 = true; takePlaces(); }
    if (phase === 'throw') for (const t of tiles) {
      if (!t.shown && time >= t.at) letGo(t);
      if (!placed3 && t.shown && t.at > -1) { thud(t); topple(t); }
      if (!t.down && time >= t.turn) turnOver(t, FLIP_MS, t.hop);
    }
    if (phase === 'throw' && time >= MIX && tiles.every((t) => t.down && !t.anim)) { phase = 'mix'; startMixing(); }
    for (const t of tiles) if (t.anim) stepAnim(t, dt);
    if (phase === 'mix') { slide(dt); stepHands(dt); }
    world.step();
  }

  /* ═════════ the steps ═════════ */
  const { E, T, stackRect } = TABLE.parts;
  const NUMS = '([-\\d.e+]+)', TF = new RegExp(`translate\\(${NUMS}px, ${NUMS}px\\)(?: rotate\\(${NUMS}deg\\))?(?: scale\\(${NUMS}\\))?`);
  const parse = (t) => { const m = TF.exec(t || ''); return m ? { x: +m[1], y: +m[2], r: +(m[3] || 0), s: +(m[4] || 1) } : { x: 0, y: 0, r: 0, s: 1 }; };
  const proto = { render: table.render, movePiece: table.movePiece };
  let last = drawn || [1, 1, state.dice, {}], mode = inStart() ? 'start' : 'steps';

  // loose tiles lying flat, kept in the space inside where the walls are first lined up (BOX: left, right, top, bottom) and
  // nudged apart until none touches another
  const BOX = [62, 282, 55, 285];
  function apart(L, box = BOX, tries = 120) {
    const GAP = 0.5;
    for (let n = 0; n < tries; n++) {
      let moved = false;
      for (const p of L) { const a = p.yaw * Math.PI / 180; p.ux = Math.cos(a); p.uy = -Math.sin(a); }   // (across the tile; along it is (-uy, ux))
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const p = L[i], q = L[j], dx = q.x - p.x, dy = q.y - p.y; if (dx * dx + dy * dy > 360) continue;
        let least = 1e9, nx = 0, ny = 0;
        for (let k = 0; k < 4; k++) {   // (across and along each of the two)
          const t = k < 2 ? p : q, x = k % 2 ? -t.uy : t.ux, y = k % 2 ? t.ux : t.uy, d = dx * x + dy * y;
          const o = 5 * (Math.abs(p.ux * x + p.uy * y) + Math.abs(q.ux * x + q.uy * y)) + 7.5 * (Math.abs(p.ux * y - p.uy * x) + Math.abs(q.ux * y - q.uy * x)) + GAP - Math.abs(d);
          if (o < least) { least = o; nx = d < 0 ? -x : x; ny = d < 0 ? -y : y; if (o <= 0.02) break; }
        }
        if (least <= 0.02) continue;
        p.x -= nx * least / 2; p.y -= ny * least / 2; q.x += nx * least / 2; q.y += ny * least / 2; moved = true;
      }
      for (const p of L) {
        const ex = 5 * Math.abs(p.ux) + 7.5 * Math.abs(p.uy), ey = 5 * Math.abs(p.uy) + 7.5 * Math.abs(p.ux);
        const x = Math.min(box[1] - ex, Math.max(box[0] + ex, p.x)), y = Math.min(box[3] - ey, Math.max(box[2] + ey, p.y));
        if (Math.abs(x - p.x) + Math.abs(y - p.y) > 0.02) { p.x = x; p.y = y; moved = true; }
      }
      if (!moved) break;
    }
  }

  // where every tile belongs in the picture the drawing has just been given: name → place
  function want() {
    const W = new Map(), [step, sub] = last, tops = new Map(), rest = [];
    for (const el of table.over.children) {
      if (el.dataset.leaving) continue;
      const k = el.dataset.k || '', m = /^top(\d)-(\d+)$/.exec(k);
      if (m) tops.set(`t${m[1]}-${m[2]}`, el);
      else if (/^(h\d-\d+|dc\d|dd\d|dr\d|rep\d)$/.test(k)) rest.push([k, el]);
    }
    const placed = step >= 3 || (step === 2 && sub === 2);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 18; i++) {
      const g = table.stacks[s][i], [x, y, w, h] = stackRect(s, i), a = parse(g.style.transform), turn = s % 2 ? 90 : 0;
      const top = tops.get(`t${s}-${i}`), [, pale, , lite] = (g.dataset.r || '').split('|'), tone = pale === 'true' ? -1 : lite === 'true' ? 1 : 0;
      if (g.style.opacity === '' || +g.style.opacity > 0.1) {
        const at = { x: x + w / 2 + a.x + E[0] * T, y: y + h / 2 + a.y + E[1] * T, yaw: -(a.r + turn), tone, el: g };
        W.set(`b${s}-${i}`, { ...at, z: 0 });
        if (!top && !g.classList.contains('single')) W.set(`t${s}-${i}`, { ...at, z: 1 });
      }
      if (top) {
        const b = parse(top.style.transform), o = placed ? T : 0;
        W.set(`t${s}-${i}`, { x: b.x + E[0] * o, y: b.y + E[1] * o, yaw: -(b.r + turn), z: placed ? 1 : 0, tone, el: top, loose: !placed });
      }
    }
    // the first rows: the tiles still loose make room for them
    if (!table.laterHand && step === 2 && sub === 1) apart([...W.values()].filter((g) => g.loose));
    // a heap with no room to spare (from the second hand on): tiles pulled in lie on top of the ones there
    if (table.laterHand && step === 2 && sub <= 1) {
      const L = [...W.values()].filter((p) => p.loose);
      L.forEach((p, i) => { if (L.some((q, j) => j < i && !q.z && Math.hypot(p.x - q.x, p.y - q.y) < 10)) p.z = 1; });
    }
    for (const [k, el] of rest) {
      const a = parse(el.style.transform), art = el.querySelector('[data-art]'), side = /^\D+([13])/.test(k) && !/^rep/.test(k);
      // hands stand on the table, each facing its player; a flower set aside lies face up (held up to you while it's shown)
      const hand = /^h(\d)-/.exec(k) || /^dr(\d)/.exec(k), flower = art && +art.dataset.art >= 34;
      const stand = flower ? (a.s > 1.2 || step < 7 ? 0 : null) : hand ? +hand[1] : /^rep/.test(k) && a.y > 260 ? 0 : null;
      W.set(k, { x: a.x, y: a.y, z: 0, size: a.s, stand, up: !!art, kind: art ? +art.dataset.art : null, tone: 0, el,
        yaw: art ? -(a.r + +art.dataset.turn) : -(a.r + (side ? 90 : 0)), from: el.dataset.from ? parse(el.dataset.from) : null });
    }
    return W;
  }

  const HALF = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI), FLIP = new THREE.Quaternion().setFromAxisAngle(LONG, Math.PI);
  // how a tile in a hand stands: facing its player, yours leaning back a little so they're easy to read. From above yours
  // lie flat, face up (only their edges would show); everyone else's still stand
  function pose(g, to, q) {
    const big = g.size > 1.2, lean = g.stand && !big ? Math.PI / 2 : fromAbove ? 0 : big ? 0.7 : 1.2;
    q.setFromAxisAngle(UP, [0, 1, 2, -1][g.stand] * Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean));
    to.y = (TL / 2 * Math.sin(lean) + TT / 2 * Math.abs(Math.cos(lean))) * (g.size || 1) + 0.002 + (big && fromAbove ? 0.7 : 0);
  }
  // send a tile to its place, in the time the drawing gives that move
  function send(t, g, now) {
    const to = new THREE.Vector3((g.x - C) * S, TT / 2 + g.z * (TT + 0.002) + (g.size > 1.2 ? 0.7 : 0), (g.y - C) * S);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, g.yaw * Math.PI / 180);
    t.hand = null;
    if (g.stand !== null && g.stand !== undefined) { t.hand = g; pose(g, to, q); } else if (!g.up) { q.multiply(FLIP); if (Math.abs(q.dot(t.rot)) < Math.abs(q.clone().multiply(HALF).dot(t.rot))) q.multiply(HALF); }   // (a back looks the same either way round: the nearer)
    t.toneTo = g.tone; t.up = !!g.up;
    if (g.kind !== null && g.kind !== undefined) setKind(t.i, g.kind + 42);
    const size = g.size || 1, d = Math.hypot(to.x - t.pos.x, to.z - t.pos.z) / S, turned = Math.abs(q.dot(t.rot));
    if (now) { t.fly = null; t.pos.copy(to); t.rot.copy(q); t.size = size; return; }
    if (d < 0.3 && Math.abs(to.y - t.pos.y) < 0.01 && turned > 0.9999 && Math.abs(size - t.size) < 0.01) { t.fly = null; t.pos.copy(to); t.rot.copy(q); return; }
    // already on its way there (the next picture came before it landed): it finishes the one flight, steered if its spot
    // has moved a little, rather than hopping again
    const f = t.fly;
    if (f && Math.abs(f.s1 - size) < 0.01 && Math.abs(f.p1.y - to.y) < 0.05 && Math.hypot(f.p1.x - to.x, f.p1.z - to.z) < 24 * S
      && (Math.abs(f.q1.dot(q)) > 0.999 || (!t.hand && !g.up && Math.abs(f.q1.clone().multiply(HALF).dot(q)) > 0.999))) {
      const e = f.t > 0 ? Math.min(0.99, along(f, f.t / f.dur)) : 0, part = e / (1 - e);
      f.p0.x -= (to.x - f.p1.x) * part; f.p0.z -= (to.z - f.p1.z) * part; f.p1.copy(to);   // (what's left of the flight takes up the difference)
      return;
    }
    const tm = g.el && g.el._nat && g.el._nat.effect ? g.el._nat.effect.getTiming() : null;
    const dur = tm ? +tm.duration : Math.min(820, 320 + d * 1.7), delay = tm ? +tm.delay : ((t.i * 37) % 100) * 1.2;
    // slid along the table (the walls pushed in, the split, a nudge along a row), or picked up and carried
    const slides = last[0] === 3 || (d < 24 && Math.abs(to.y - t.pos.y) < 0.05 && turned > 0.995);
    const hop = slides ? 0 : last[0] === 2 ? 0.45 + (t.key.split('-')[1] % 3) * 0.38   // (into the rows: neighbours at different heights, clear of each other)
      : Math.min(0.95, 0.3 + d * 0.0035) + ((t.i * 53) % 10) * 0.012 + (turned < 0.5 ? 0.12 : 0);
    t.fly = { t: -delay, dur: Math.max(120, dur), p0: t.pos.clone(), q0: t.rot.clone(), s0: t.size, p1: to, q1: q, s1: size, hop };
  }
  function sync(now = false) {
    if (mode !== 'steps') return;
    const W = want(), free = [], have = new Set();
    for (const t of tiles) { if (W.has(t.key) && !have.has(t.key)) have.add(t.key); else free.push(t); }
    // a place nobody has yet (a tile dealt, drawn or thrown away) goes to the tile that's just lost its own, nearest where it comes from
    for (const [k, g] of W) {
      if (have.has(k)) continue;
      const o = g.from || g, ox = (o.x - C) * S, oz = (o.y - C) * S;
      let best = -1, bd = Infinity;
      free.forEach((t, i) => { const d = Math.hypot(t.pos.x - ox, t.pos.z - oz) - t.pos.y * 0.2; if (d < bd) { bd = d; best = i; } });   // (the upper tile of a stack first)
      if (best < 0) continue;
      free.splice(best, 1)[0].key = k;
    }
    const gone = new Set(free);
    for (const t of tiles) {
      if (!gone.has(t)) { t.shown = true; t.away = false; send(t, W.get(t.key), now); continue; }
      // (not in this game: the flowers, when playing without them. They shrink away, and grow back if they're wanted)
      if (now || !t.shown) { t.fly = null; t.shown = false; t.size = 0.001; }
      else if (!t.away) { t.away = true; t.fly = { t: -(t.i % 8) * 20, dur: 260, p0: t.pos.clone(), q0: t.rot.clone(), s0: t.size, p1: t.pos.clone(), q1: t.rot.clone(), s1: 0.001, hop: 0 }; }
    }
    throwDice(); words(); wake();
  }
  // the players' names can lie over tiles, so each has a copy of itself behind it, in the page's colour and a little thicker
  // (its own layer: Safari edges a word letter by letter, each letter's edge covering the one before)
  const place2d = table.place;
  undo.push(() => {
    Object.assign(table, proto, { place: place2d });
    for (const layer of [table.over, table.fixed]) for (const el of layer.children) { el.style.translate = ''; el.style.removeProperty('--lay'); }
    svg.querySelectorAll('.edge').forEach((el) => el.remove());
  });
  table.place = function (markup, ...a) {
    return place2d.call(this, markup.replace(/<g data-k="seat:[\s\S]*?<\/g><\/g>/g, (g) => g.replace('<circle', g.match(/<text[\s\S]*?<\/text>/g).slice(1).map((t) => t.replace('<text', '<text class="edge"')).join('') + '<circle')), ...a);
  };
  table.render = function (...a) { film.hold = film.rest = false; proto.render.apply(this, a); last = a; sync(); };   // (a new picture: nothing's held any more)
  let pushedAt = -1e9;
  // the next hand's mixing (js/shuffle.js) moves the loose tiles itself: the 3D ones go where it says
  table.movePiece = function (p, at = p) {
    p.drawn = at.rot;   // (its drawn sides aren't seen: no need to redraw them)
    proto.movePiece.call(this, p, at);
    if (mode !== 'steps') return;
    pushedAt = performance.now();   // (the next hand's mixing: heard in rubbing() below)
    const t = tiles.find((o) => o.key === `${p.kind === 'stack' ? 'b' : 't'}${Math.floor((p.n % 72) / 18)}-${p.n % 18}`); if (!t) return;
    send(t, { x: at.x, y: at.y, z: 0, yaw: -(at.rot + (p.hw > p.hh ? 90 : 0)), tone: 0 }, true); wake();
  };

  /* ── the dice: a real throw from the dealer's seat, worked out ahead and played back. A cube looks the same turned a
     quarter, so each die's numbers are turned to show the roll once it lands ── */
  const DS = 0.5, AX6 = { 1: [1, 0, 0], 6: [-1, 0, 0], 2: [0, 1, 0], 5: [0, -1, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
  const dieGeo = new RoundedBoxGeometry(DS, DS, DS, 4, 0.07);
  const dieMats = [1, 6, 2, 5, 3, 4].map((n) => { const x = new THREE.CanvasTexture(dieFace(n)); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4;
    return new THREE.MeshPhysicalMaterial({ map: x, roughness: 0.4, specularIntensity: 0.4 }); });
  const dice3 = [0, 1, 2].map(() => { const m = new THREE.Mesh(dieGeo, dieMats); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  const rolls = new Map();
  function roll(D) {
    if (rolls.has(D)) return rolls.get(D);
    let best = null;
    for (let tryN = 0; tryN < 30; tryN++) {
      const w = new RAPIER.World({ x: 0, y: -G, z: 0 }); w.timestep = 1 / 120;
      w.createCollider(RAPIER.ColliderDesc.cuboid(20, 1, 20).setTranslation(0, -1, 0).setFriction(0.8).setRestitution(0.3));
      const a = D * Math.PI / 2, put = (x, z) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];   // (turned round to the dealer's seat)
      const bs = [0, 1, 2].map((k) => {
        const [x, z] = put((k - 1) * 0.62 + (Math.random() - .5) * 0.1, 3.5 + Math.random() * 0.3), [vx, vz] = put((1 - k) * 0.5 + (Math.random() - .5) * 1.2, -5.2 - Math.random() * 1.6);
        const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 1.3 + k * 0.12, z).setLinvel(vx, 3 + Math.random() * 1.5, vz)
          .setAngvel({ x: -8 - Math.random() * 10, y: (Math.random() - .5) * 10, z: (Math.random() - .5) * 14 }).setRotation(new THREE.Quaternion().random()).setCcdEnabled(true));
        w.createCollider(RAPIER.ColliderDesc.roundCuboid(DS / 2 - .05, DS / 2 - .05, DS / 2 - .05, .05).setFriction(0.6).setRestitution(0.28), b);
        return b;
      });
      const rec = [], hits = [], was = bs.map((b) => { const v = b.linvel(); return Math.hypot(v.x, v.y, v.z); }), tap = [-9, -9, -9]; let still = 0;   // (from their speed as they leave the hand: no knock as they're thrown)
      for (let n = 0; n < 260 && still < 6; n++) {
        w.step();
        rec.push(bs.map((b) => { const p = b.translation(), q = b.rotation(); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w]; }));
        bs.forEach((b, k) => { const v = b.linvel(), sp = Math.hypot(v.x, v.y, v.z), d = Math.abs(sp - was[k]); was[k] = sp; if (d > 1.2 && n - tap[k] > 5) { tap[k] = n; hits.push([n, d]); } });   // (each knock, to be heard as it's played back)
        still = bs.every((b) => { const v = b.linvel(), r = b.angvel(); return Math.hypot(v.x, v.y, v.z) < .06 && Math.hypot(r.x, r.y, r.z) < .12; }) ? still + 1 : 0;
      }
      w.free();
      const end = rec[rec.length - 1];
      // the whole throw is moved along so the dice end up in the middle, just above their total; they should lie flat and
      // fairly close together
      const mx = (end[0][0] + end[1][0] + end[2][0]) / 3, mz = (end[0][2] + end[1][2] + end[2][2]) / 3 + 0.3;
      for (const r of rec) for (const p of r) { p[0] -= mx; p[2] -= mz; }
      const off = end.reduce((m, p) => m + Math.max(0, Math.abs(p[0]) - 1.2) + Math.max(0, Math.abs(p[2] + 0.3) - 0.55) + (Math.abs(p[1] - DS / 2) > .03 ? 9 : 0), 0) + (still < 6 ? 9 : 0);
      if (!best || off < best.off) best = { off, rec, hits };
      if (!off) break;
    }
    // how each die lies at the end: which number its own cube has on top
    best.top = best.rec[best.rec.length - 1].map((p) => { const q = new THREE.Quaternion(p[3], p[4], p[5], p[6]); let n = 1, m = -2;
      for (const k in AX6) { const y = new THREE.Vector3(...AX6[k]).applyQuaternion(q).y; if (y > m) { m = y; n = +k; } } return n; });
    rolls.set(D, best); return best;
  }
  let throwing = null;   // { t, dur, r }
  function throwDice() {
    const [step, sub, , o] = last, on = step === 4 && sub === 0 && !o.wait && !o.pick;
    if (cup) { if (step === 4 && sub === 0) return; emptyCup(); }   // (being shaken, for real)
    if (!on) { if (throwing) throwing.off = true; if (step === 3 || (step === 4 && o.wait)) setTimeout(() => roll(table.dealer || 0), step === 3 ? 1400 : 30); return; }   // (the throw's worked out ahead, once the walls are built, so it isn't waited for)
    if (o.tumble) { if (!throwing || throwing.off) { throwing = { t: 0, dur: 1180, r: roll(table.dealer || 0) }; rolls.delete(table.dealer || 0); } }
    else if (!throwing || throwing.off) throwing = { t: 1e4, dur: 1180, r: roll(table.dealer || 0) };
    throwing.dice = [...state.dice];
  }
  /* shaken: the dice are loose in the space between the walls and go wherever the phone throws them. The numbers they come to
     rest on are the roll */
  let cup = null;
  const rollOpen = () => mode === 'steps' && STEPS[state.step].tl === 'roll';
  function shake(kick) {
    if (!rollOpen()) return;
    if (!cup) {
      const w = new RAPIER.World({ x: 0, y: -G, z: 0 }); w.timestep = 1 / 120;
      const wall = (x, y, z, a, b, c) => w.createCollider(RAPIER.ColliderDesc.cuboid(a, b, c).setTranslation(x, y, z).setFriction(.5).setRestitution(.4));
      wall(0, -1, 0, 9, 1, 9); wall(0, 5.2, 0, 9, 1, 9); for (const s of [-1, 1]) { wall(s * 3, 2, 0, 1, 4, 9); wall(0, 2, s * 2.8 - .1, 9, 4, 1); }
      const there = throwing && !throwing.off && throwing.s > 0;
      const dice = dice3.map((m, k) => {
        const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...(there ? [Math.max(-1.6, Math.min(1.6, m.position.x)), Math.max(DS / 2, m.position.y), Math.max(-1.5, Math.min(1.3, m.position.z))] : [(k - 1) * .7, 1.2, .6])).setRotation(there ? m.quaternion : new THREE.Quaternion().random()).setCcdEnabled(true).setAngularDamping(.4));
        w.createCollider(RAPIER.ColliderDesc.roundCuboid(DS / 2 - .05, DS / 2 - .05, DS / 2 - .05, .05).setFriction(.6).setRestitution(.32), b);
        return b;
      });
      cup = { w, dice, time: 0, acc: 0, still: 0, quiet: 0, s: there ? 1 : 0, was: dice.map(() => 0), tap: 0 }; throwing = null;
      clearTimeout(fading); fading = null; svg.classList.remove('fade'); if (player) player.pause();
      table.render(4, 0, state.dice, { tumble: true }); controls();   // (no total while they're in the air)
    }
    cup.quiet = 0;
    if (kick) cup.dice.forEach((b, k) => { const p = b.translation();
      b.setLinvel({ x: -p.x * 2 + (Math.random() - .5) * 5, y: 10 + Math.random() * 4, z: -p.z * 2 - 1 + (Math.random() - .5) * 5 }, true);
      b.setAngvel({ x: (Math.random() - .5) * 34, y: (Math.random() - .5) * 20, z: (Math.random() - .5) * 34 }, true); });
    wake();
  }
  function emptyCup() { cup.w.free(); cup = null; dice3.forEach((m) => { m.visible = false; }); }
  const upOf = (q) => { let n = 1, m = -2; for (const k in AX6) { const y = tmpV.set(...AX6[k]).applyQuaternion(q).y; if (y > m) { m = y; n = +k; } } return [n, m]; };
  function stepCup(ms) {
    const u = cup; u.time += ms / 1000; u.quiet += ms / 1000; u.s = Math.min(1, u.s + ms / 120);
    const fresh = motion.on && performance.now() - motion.last < 250, f = motion.push, hard = fresh && motion.jolt > 3.5 ? Math.min(1, 34 / motion.jolt) : 0;
    if (hard && motion.jolt > 6) u.quiet = 0;
    for (u.acc += Math.min(.05, ms / 1000); u.acc >= 1 / 120; u.acc -= 1 / 120) {
      if (hard) u.dice.forEach((b, k) => {
        const v = b.linvel(), a = b.angvel(), d = 1 / 120, own = .85 + k * .15, lim = (n) => Math.max(-15, Math.min(15, n));
        b.setLinvel({ x: lim(v.x + f.x * hard * 11 * own * d), y: lim(v.y + (f.z * 7 + Math.hypot(f.x, f.y) * 3) * hard * d), z: lim(v.z - f.y * hard * 11 * own * d) }, true);
        b.setAngvel({ x: a.x - f.y * hard * 14 * own * d, y: a.y + (k - 1) * motion.jolt * hard * 2 * d, z: a.z - f.x * hard * 14 * own * d }, true);
      });
      u.w.step();
    }
    let busy = false;
    u.dice.forEach((b, k) => {
      const p = b.translation(), q = b.rotation(), v = b.linvel(), a = b.angvel(), m = dice3[k], sp = Math.hypot(v.x, v.y, v.z);
      m.position.set(p.x, p.y, p.z); m.quaternion.set(q.x, q.y, q.z, q.w); m.visible = true; m.scale.setScalar(Math.max(.001, u.s));
      if (Math.abs(sp - u.was[k]) > 3.2 && u.time - u.tap > .045) { u.tap = u.time; const h = Math.abs(sp - u.was[k]); if (soundOn) die(Math.min(.9, .25 + h / 12)); if (HAPTICS) HAPTICS.impact({ style: h > 9 ? 'HEAVY' : h > 5.5 ? 'MEDIUM' : 'LIGHT' }).catch(() => {}); }   // (felt and heard as they knock about: real dice)
      u.was[k] = sp; if (sp > .09 || Math.hypot(a.x, a.y, a.z) > .2) busy = true;
    });
    u.still = busy ? 0 : u.still + ms / 1000;
    if (u.quiet < .35 || (u.still < .12 && u.quiet < 4)) return;
    // one left leaning on another, or lying on it: knocked over
    const leaning = u.dice.find((b) => upOf(tmpQ.copy(b.rotation()))[1] < .985 || b.translation().y > DS / 2 + .06);
    if (leaning && u.quiet < 4) { leaning.applyImpulse({ x: (Math.random() - .5) * .5, y: .55, z: (Math.random() - .5) * .5 }, true); leaning.setAngvel({ x: (Math.random() - .5) * 16, y: 0, z: (Math.random() - .5) * 16 }, true); u.still = 0; return; }
    settleCup();
  }
  // at rest: they're the roll. They slide together over their total
  function settleCup() {
    const from = cup.dice.map((b) => { const p = b.translation(), q = new THREE.Quaternion().copy(b.rotation()), [n] = upOf(q); return { p: new THREE.Vector3(p.x, p.y, p.z), q, n }; });
    const order = [0, 1, 2].sort((a, b) => from[a].p.x - from[b].p.x), mid = (from[0].p.z + from[1].p.z + from[2].p.z) / 3;
    const to = from.map((d, k) => { const flat = new THREE.Vector3(...AX6[d.n]).applyQuaternion(d.q);
      return { p: new THREE.Vector3((order.indexOf(k) - 1) * .78, DS / 2, -.35 + Math.max(-.16, Math.min(.16, d.p.z - mid))), q: new THREE.Quaternion().setFromUnitVectors(flat, new THREE.Vector3(0, 1, 0)).multiply(d.q) }; });
    const rec = Array.from({ length: 25 }, (_, i) => { const e = i / 24, k = e * e * (3 - 2 * e); return from.map((d, n) => { const p = d.p.clone().lerp(to[n].p, k), q = d.q.clone().slerp(to[n].q, k); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w]; }); });
    const got = from.map((d) => d.n); cup.w.free(); cup = null;
    throwing = { t: 0, dur: 420, s: 1, r: { rec, top: got }, dice: got };
    const was = total(); state.dice = [...got]; save(); render(); countTo(was); picture(state.step, 'redo'); haptic(true); setTimeout(nudge, 900); wake();
  }
  motion.shaken = () => shake(false); rollDice = () => shake(true);
  landed = () => { if (cup || !throwing || throwing.off || throwing.t < throwing.dur) return [];
    const r = canvas.getBoundingClientRect(), at = (x, y, z) => { v3a.set(x, y, z).project(camera); return [r.left + (v3a.x + 1) / 2 * r.width, r.top + (1 - v3a.y) / 2 * r.height]; };
    return dice3.map(({ position: p }) => { const [x, y] = at(p.x, p.y, p.z); return [x, y, Math.abs(at(p.x + DS, p.y, p.z)[0] - x)]; }); };
  undo.push(() => { motion.shaken = rollDice = landed = null; if (cup) { cup.w.free(); cup = null; } });
  function moveDice(ms) {
    if (cup) { stepCup(ms); return true; }
    const w = throwing; if (!w) return false;
    w.t += w.t < w.dur ? Math.min(ms, 50) : ms;
    const rec = w.r.rec, f = Math.min(1, w.t / w.dur) * (rec.length - 1), i = Math.floor(f), j = Math.min(i + 1, rec.length - 1), u = f - i;
    if (w.r.hits && w.t < w.dur && soundOn) { w.heard = w.heard || 0; while (w.heard < w.r.hits.length && w.r.hits[w.heard][0] <= f) { const [n, d] = w.r.hits[w.heard++]; if (f - n < 18) die(Math.min(.9, .2 + d / 10)); } }   // (one already well past isn't played late)   // (heard as they land and knock about)
    w.s = Math.max(0, Math.min(1, (w.s ?? 0) + (w.off ? -ms / 180 : ms / 120)));
    dice3.forEach((m, k) => {
      const a = rec[i][k], b = rec[j][k];
      m.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u);
      m.quaternion.set(a[3], a[4], a[5], a[6]).slerp(tmpQ.set(b[3], b[4], b[5], b[6]), u)
        .multiply(tmpQ.setFromUnitVectors(tmpV.set(...AX6[w.dice[k]]), new THREE.Vector3(...AX6[w.r.top[k]])));
      m.visible = w.s > 0; m.scale.setScalar(Math.max(0.001, w.s));
    });
    if (w.off && !w.s) throwing = null;
    return w.t < w.dur || w.s < 1 || !!w.off;
  }

  /* ── the flower marking where flowers are replaced from: a plum blossom (js/bloom.js). It comes down from above the
     screen the way blossoms fall, swaying, tipping into each sway and turning, and opens on the way down; it lands where
     the drawing's flat flower is ── */
  const bloom = makeFlower(THREE, 'plum'), BIG = 0.33; bloom.group.visible = false; bloom.group.rotation.order = 'XZY'; scene.add(bloom.group);   // (it turns about its own stalk, then tips)
  const FALL = 2300, BLOOM = 1700; let fell = 0, here = 0, sky = 0, spot = null, began = false;   // (how long it's been falling, how much it's there, how high it starts; the drawing's flower, and whether Swap flowers is just opening)
  function moveFlower(ms) {
    const el = [...table.over.children].find((e) => e.dataset.k === 'flowerspot' && !e.dataset.leaving);
    if (!el && !here) return false;
    const was = fell + here, g = bloom.group, first = last[0] === 7 && last[1] === 0;
    if (el && first && (el !== spot || !began)) here = 0;   // (the step opened again, or replayed: it falls again)
    spot = el; began = first;
    if (el) {
      const a = parse(el.style.transform), x = (a.x - C) * S, z = (a.y - C) * S;
      if (!here) {   // (from just out of sight, if that's not too near the camera)
        fell = 0; const top = Math.min(6.8, camera.position.y * .66);
        for (sky = 2.5; sky < top && onScreen(x, sky, z)[1] > box.top - 60; sky += .2);
      }
      fell = REDUCED ? FALL : Math.min(FALL, fell + ms);
      const up = 1 - fell / FALL, t = fell / 1000, sway = Math.min(1, up * 2.2), h = sky * Math.pow(up, 1.12);
      const lean = Math.min(.6, Math.asin(Math.min(1, h / BIG))) * sway;   // (never so far that a petal goes through the table)
      const zz = z + Math.cos(t * 3.7) * .22 * sway, near = tangent(g.position.set(x, h, zz))[2] / tangent(tmpV.set(x, 0, z))[2], mid = camera.position.x;
      g.position.x = mid + (x - mid) * near + Math.sin(t * 4.6) * .2 * sway;   // (straight down as you see it: higher up it's nearer the camera, where things spread out from the middle)
      g.rotation.set(Math.sin(t * 3.7 + .6) * lean * .6, up * up * Math.PI * 4, -Math.cos(t * 4.6) * lean);
      bloom.open(Math.min(1, fell / BLOOM));
    }
    here = el ? Math.min(1, here + (REDUCED ? 1 : ms / 200)) : Math.max(0, here - (REDUCED ? 1 : ms / 220));
    g.visible = here > 0; g.scale.setScalar(Math.max(0.001, here) * BIG);
    return fell + here !== was;
  }

  /* ── the two views: from your seat, or straight down. Picked in Settings ── */
  function moveView(ms) {
    if (tipping) { tipping.t += ms; const k = Math.min(1, tipping.t / 1000); lean = mixN(tipping.from, tipping.to, smooth(k)); if (k >= 1) tipping = null; if (!drop) return true; }
    if (!drop) return false;
    drop.t += ms;
    const k = Math.min(1, Math.max(0, drop.t / drop.ms));
    seat = mixN(drop.from, drop.to, smooth(k)); if (near) near = 1 - smooth(Math.min(1, (drop.t + 350) / 900));
    if (k >= 1) { drop = null; if (opening) opened(); }
    return true;
  }
  settings.view.hidden = false; undo.push(() => { settings.view.hidden = true; settings.above = null; });
  const views = [...settings.view.querySelectorAll('[data-above]')];
  const marked = () => views.forEach((b) => { const on = (b.dataset.above === '1') === fromAbove; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  marked(); settings.above = (to) => setView(to === null ? !fromAbove : to);
  function setView(above) {
    if (above === fromAbove) return;
    fromAbove = above; marked();
    try { localStorage.setItem(VIEW, above ? 'above' : 'tilted'); } catch (e) { /* (not kept) */ }
    if (mode === 'start') { if (REDUCED) lean = home(); else tipping = { t: 0, from: lean, to: home() }; wake(); return; }
    const to = home();
    if (opening) opened();
    if (REDUCED) { seat = to; drop = null; } else drop = { t: 0, ms: 900, from: seat, to };
    for (const t of tiles) if (t.hand) {   // (the hands lie down or stand up on the way)
      const p1 = t.fly ? t.fly.p1 : t.pos.clone(), q1 = new THREE.Quaternion(); pose(t.hand, p1, q1);
      if (t.fly) t.fly.q1 = q1;
      else if (REDUCED) { t.pos.copy(p1); t.rot.copy(q1); }
      else t.fly = { t: -150, dur: 600, p0: t.pos.clone(), q0: t.rot.clone(), s0: t.size, p1, q1, s1: t.size, hop: 0 };
    }
    wake();
  }

  /* ── pause (js/playback.js): held, nothing moves on by itself; played on, it starts drawing again ── */
  film.wake = wake;
  undo.push(() => { film.wake = null; film.hold = film.rest = false; });

  /* ── drawing: only while something moves ── */
  const ease = (k) => k < .5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2;
  // how far along its way: one that's picked up lifts first, and is over its place before it comes down, so it can't cut
  // into the tiles on either side
  const along = (f, k) => ease(f.hop ? Math.min(1, Math.max(0, (k - .1) / .72)) : Math.min(1, k));
  function moveTiles(ms) {
    let busy = false;
    for (const t of tiles) {
      if (t.tone !== t.toneTo) { const d = t.toneTo - t.tone, s = ms / 350; t.tone = Math.abs(d) <= s ? t.toneTo : t.tone + Math.sign(d) * s; busy = true; }
      const f = t.fly; if (!f) continue;
      busy = true; f.t += ms; if (f.t <= 0) continue;
      const k = Math.min(1, f.t / f.dur), k2 = f.path ? Math.min(1, k / f.turn) : k, e = along(f, k2), up = Math.sin(Math.PI * k2) ** 0.75;   // (a gathered tile turns over first, if it has to)
      t.pos.copy(f.p0).lerp(f.p1, e);
      if (f.path) {
        const P = f.path, n = ease(k) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(n)), at = (c) => (mixN(P[i][c], P[i + 1][c], n - i) - C) * S, from = (c) => (P[0][c] - C) * S;
        t.pos.x = at(0) + (f.p0.x - from(0)) * (1 - e); t.pos.z = at(1) + (f.p0.z - from(1)) * (1 - e);
      }
      t.pos.y = Math.max(t.pos.y, f.hop ? TT / 2 : 0) + f.hop * up;
      t.rot.copy(f.q0).slerp(f.q1, e);
      t.size = f.s0 + (f.s1 - f.s0) * e;
      if (k >= 1) { t.pos.copy(f.p1); t.rot.copy(f.q1); t.size = f.s1; t.fly = null; if (t.away) t.shown = false; else if (t.shown && f.dur > 200) tick(.25); }   // (heard as it's set down)
    }
    return busy;
  }
  const M4 = new THREE.Matrix4(), sc = new THREE.Vector3(), ax = new THREE.Vector3();
  function place() {
    stuff.U.uSun.value.copy(sun.position).sub(sun.target.position).normalize();   // (the light moves as the view does)
    for (const t of tiles) {
      if (mode === 'start') { const p = t.body.translation(), q = t.body.rotation(); t.pos.set(p.x, p.y, p.z); t.rot.set(q.x, q.y, q.z, q.w); }
      M4.compose(t.pos, t.rot, t.shown ? sc.setScalar(t.size) : sc.setScalar(0));
      bodies3.setMatrixAt(t.i, M4); faces3.setMatrixAt(t.i, M4); tones.setX(t.i, t.tone);
      ax.copy(LONG).applyQuaternion(t.rot);
      const flatness = Math.abs(1 - 2 * (t.rot.x * t.rot.x + t.rot.z * t.rot.z));
      const k = t.shown && flatness > .9 ? Math.max(0, 1 - (t.pos.y - TT / 2) / .16) : 0;   // (shrinks away under the tile as it lifts)
      tmpQ.setFromAxisAngle(UP, Math.atan2(ax.x, ax.z));
      M4.compose(tmpV.set(t.pos.x, .002, t.pos.z), tmpQ, sc.set(k, 1, k)); contacts.setMatrixAt(t.i, M4);
    }
    tones.needsUpdate = bodies3.instanceMatrix.needsUpdate = faces3.instanceMatrix.needsUpdate = contacts.instanceMatrix.needsUpdate = true;
  }
  /* the mixing, heard as it's seen: while hands are mixing (the starting screen's, or the next hand's), each tile on the
     move adds to the chance of a clack by how fast it's going, so the clacks come as fast as the tiles are moving, and louder the faster */
  const RUB = { move: .3, rate: 1.5, most: 10, loud: .25 }; let rubbed = 0;
  if (Q.has('debug')) window.__rub = Object.assign(RUB, { seen: [] });
  function rubbing(dt) {
    const mixing = (mode === 'start' && phase === 'mix') || performance.now() - pushedAt < 400;
    let n = 0, sp = 0;
    for (const t of tiles) {
      if (t.px !== undefined && t.shown && dt > 0) { const v = Math.hypot(t.pos.x - t.px, t.pos.z - t.pz) / dt; if (v > RUB.move) { n++; sp += v; } }
      t.px = t.pos.x; t.pz = t.pos.z;
    }
    if (RUB.seen && mixing) RUB.seen.push([n, n ? sp / n : 0]);
    if (!mixing || !soundOn || !n) return;
    rubbed += Math.min(RUB.most, sp * RUB.rate) * dt;   // (about 5 a second as the hands go round, a third as fast as the recording; never more than 10)
    if (rubbed >= 1) { rubbed = Math.min(1, rubbed - 1); rub(Math.min(.8, .2 + sp / n * RUB.loud)); }
  }
  const fps = Q.has('fps') && document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;top:60px;left:8px;z-index:99;padding:4px 8px;border-radius:10px;background:#222c;color:#fff;font:600 12px system-ui' }));
  const marks = [];
  let idle = 0;
  function frame(now) {
    if (gone) return;
    try { draw(now); } catch (e) { console.error(e); if (!gone) toDrawing(); }
  }
  function draw(now) {
    const real = last3 ? Math.min(1, (now - last3) / 1000) : STEP, dt = Math.min(.05, real); last3 = now;   // (the steps keep to the clock, so they stay with their words even if frames drop)
    const t0 = performance.now();
    const moving = moveView(real * 1000);
    let busy = layout() || moving;
    if (mode === 'start') { if (!REDUCED) { for (acc += dt; acc >= STEP; acc -= STEP) sim(STEP); busy = true; } }
    else if (!film.hold) { busy = moveTiles(real * 1000) || busy; busy = moveDice(real * 1000) || busy; busy = moveFlower(real * 1000) || busy; }   // (hold: paused, everything stays just where it is)
    place(); rubbing(real); words();
    if (canvas.getBoundingClientRect().bottom > 0) renderer.render(scene, camera);   // (scrolled away: nothing to draw)
    if (fps) { marks.push([now, performance.now() - t0]); while (now - marks[0][0] > 1000) marks.shift(); fps.textContent = `${marks.length} fps · ${(marks.reduce((a, m) => a + m[1], 0) / marks.length).toFixed(1)} ms`; }
    pace(real, busy); film.rest = !busy;   // (rest: nothing's moving: the controls can show it's finished without waiting out the last frame's hold)
    // at rest: carry on a moment (the view may still be gliding), then stop until the next picture
    idle = busy ? 0 : idle + dt;
    if (idle < 1.1) raf = requestAnimationFrame(frame); else {
      if (fine < 1) { fine = 1; layout(); place(); renderer.render(scene, camera); }
      raf = 0; last3 = 0; if (fps) fps.textContent = 'at rest'; }
  }
  // frames coming slower than about 36 a second, for a while: fewer dots while things move (and sharp again at rest)
  let slow = 0, coarse = 1;
  function pace(real, busy) {
    if (!busy || real > .25 || document.hidden) return;
    slow = Math.max(0, slow + (real > .028 ? 1 : -1));
    if (slow > 24 && fine === 1) { slow = 0; fine = coarse = .7; }
  }
  let last3 = 0;
  function wake() { idle = 0; if (!raf && !gone) { last3 = 0; fine = coarse; raf = requestAnimationFrame(frame); } }
  const sizes = new ResizeObserver(wake); sizes.observe(svg); addEventListener('resize', wake);
  undo.push(() => { sizes.disconnect(); removeEventListener('resize', wake); cancelAnimationFrame(raf); if (mode === 'start') world.free(); });

  /* ── leaving the starting screen: the tiles stay exactly as they are (some maybe still in the air), and the drawing is
     told where each one lies, so the first step carries on from there ── */
  scene3 = { leaveStart() {
    if (mode !== 'start') return;
    place();
    for (const t of tiles) if (!t.shown) { t.shown = true; t.pos.copy(t.slot).add(tmpV.set(0, 2.2, -1.5)); t.rot.copy(flat(t)); }
    const thrown = phase === 'throw'; mode = 'steps'; 
    if (REDUCED) { seat = home(); opened(); } else drop = { t: -350, ms: 1900, from: 0, to: home() };   // (the view draws back first, then down to your seat)
    svg.classList.add('pushing');
    // (the heap's drawn in a little as the view draws back, leaving room round it for the walls. Any still being thrown in
    // or turned over go to the place they were bound for)
    const at = tiles.map((t) => { const o = thrown ? t.slot : t.pos; ax.copy(LONG).applyQuaternion(thrown ? t.q : t.rot); return { x: o.x / S + C, y: o.z / S + C, yaw: Math.atan2(ax.x, ax.z) * 180 / Math.PI }; });
    // (bit by bit, the tiles pushing each other along)
    const path = tiles.map((t) => [[at[t.i].x, at[t.i].y]]), STEPS = 24;
    {
      const xs = at.map((p) => p.x), ys = at.map((p) => p.y), wide = [Math.min(...xs) - 9, Math.max(...xs) + 9, Math.min(...ys) - 9, Math.max(...ys) + 9].map((n, i) => i % 2 ? Math.max(n, BOX[i]) : Math.min(n, BOX[i]));
      for (let n = 1, was = wide; n <= STEPS; n++) {   // (gathered towards the middle, so it stays a round heap)
        const b = BOX.map((to, i) => mixN(wide[i], to, n / STEPS)), in1 = (v, i) => b[i] + (v - was[i]) * (b[i + 1] - b[i]) / (was[i + 1] - was[i]);
        for (const p of at) { p.x = in1(p.x, 0); p.y = in1(p.y, 2); }
        apart(at, b, n < STEPS ? 8 : 60); was = b; at.forEach((p, i) => path[i].push([p.x, p.y]));
      }
    }
    for (const [i, p] of table.pieces(MIXES[0], SPREAD).entries()) {
      const t = tiles[i]; ax.copy(LONG).applyQuaternion(thrown ? t.q : t.rot);
      let rot = -Math.atan2(ax.x, ax.z) * 180 / Math.PI - (p.hw > p.hh ? 90 : 0);
      rot += Math.round((p.rot - rot) / 180) * 180;
      p.x = at[i].x; p.y = at[i].y; p.rot = p.drawn = rot;
      proto.movePiece.call(table, p);
    }
    for (const t of tiles) {
      const up = !t.down; t.down = true;
      send(t, { ...at[t.i], z: 0, tone: 0 }); if (!t.fly) continue;
      Object.assign(t.fly, { t: -100, dur: 1400, hop: up ? 0.45 + (t.i % 3) * 0.38 : 0, path: path[t.i], turn: thrown ? 0.45 : 1 });   // (still face up: turned over on the way)
    }
    setTimeout(() => { world.free(); roll(0); }, 1500);
    wake();
  } };
  if (mode === 'start' && REDUCED) for (const t of tiles) { t.shown = t.down = true; t.body.setTranslation(t.slot); t.body.setRotation(flat(t)); }
  if (mode === 'steps') {   // (a step was opened before 3D was ready: it takes over where the drawing is, then comes down to your seat)
    if (REDUCED || held) seat = home(); else drop = { t: -200, ms: 1200, from: 0, to: home() };
    for (const t of tiles) t.shown = true; sync(true);
  }
  // the fall begins just as the first tile's about to come into view
  if (mode === 'start' && !REDUCED) for (let n = 0; n < 50; n++) {
    sim(STEP);
    if (tiles.some((t) => { if (t.at < -1 || !t.shown) return false; const p = t.body.translation(), [x, y] = onScreen(p.x, p.y, p.z); return p.y < camera.position.y - .5 && y > -90 && y < innerHeight && x > -60 && x < innerWidth + 60; })) break;
  }
  root.classList.add('gl3');
  letPlay(); wake();
  if (Q.has('debug')) window.__3d = { tiles, sim, place, want, moveTiles, moveDice, layout, get last() { return last; }, get phase() { return phase; }, get view() { return view; }, get mode() { return mode; }, get time() { return time; }, get throwing() { return throwing; }, renderer, scene, camera, TT, dice3,
    get seat() { return seat; }, set seat(v) { seat = v; drop = null; }, run(ms) { for (let m = 0; m < ms; m += 16) { if (mode === 'start') { sim(1 / 60); } else { moveView(16); moveTiles(16); moveDice(16); moveFlower(16); } } layout(); place(); words(); renderer.render(scene, camera); } };
}

/* A die's face: one big red pip for 1, red for 4, black for the rest, as on Chinese dice. */
function dieFace(n) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#fbf9f4'; g.fillRect(0, 0, 256, 256);
  const P = { 1: [[128, 128]], 2: [[72, 72], [184, 184]], 3: [[64, 64], [128, 128], [192, 192]], 4: [[76, 76], [180, 76], [76, 180], [180, 180]],
    5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]], 6: [[76, 60], [180, 60], [76, 128], [180, 128], [76, 196], [180, 196]] }[n];
  g.fillStyle = n === 1 || n === 4 ? '#c8141c' : '#141414';
  for (const [x, y] of P) { g.beginPath(); g.arc(x, y, n === 1 ? 42 : 24, 0, Math.PI * 2); g.fill(); }
  return c;
}
