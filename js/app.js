/* Mahjong Setup: the table picture on top, the steps below in one of two views:
   the timeline (every step down a line; the selected one opens to its instruction) or step by step (one at a time,
   with Back and Next). Either way, selecting a step plays its animation. The picture is one table throughout:
   moving on a step carries on from where the last animation ended. */

const KEY = 'mahjong-setup:v3';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Running as the iPhone app (Capacitor, ios/): the page is the same, but it's marked .native (style.css: no text
   selection or long-press menu, no developer settings) and taps get a light haptic. On the website none of this runs. */
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (NATIVE) document.documentElement.classList.add('native');
// the app's own plugins, called straight through Capacitor's bridge (this page has no build step, so there's no registerPlugin from @capacitor/core:
// it was always missing here, and the taps' haptics with it)
const nativeCall = (plugin, method, options = {}) => window.Capacitor.nativePromise(plugin, method, options);
const HAPTICS = NATIVE && window.Capacitor.nativePromise ? { impact: (o) => nativeCall('Haptics', 'impact', o) } : null;
// light: opening a step, a choice, a tick of the dice total, play or replay · firm: Get started, Start the next hand
const haptic = (firm = false) => { if (HAPTICS) HAPTICS.impact({ style: firm ? 'MEDIUM' : 'LIGHT' }).catch(() => {}); };
const HAPTIC_ACTS = { hand: false, pick: false, next: false, prev: false, total: false, winner: false, newHand: true };

/* ═════════ state ═════════ */
// hand: which hand of the game this is; prev: who won the last one (so the steps can say who deals now)
// dealerSeat: where the dealer sits, seen from the phone holder (0 them, 1 on their right, 2 opposite, 3 on their left)
const START_DICE = window.START_DICE || [3, 5, 2];   // (the roll a game starts with; the preview can try another: preview/index.html)
const state = { step: 0, view: 0, dice: [...START_DICE], winner: null, hand: 1, prev: null, dealerSeat: 0, begun: false };   // begun: a setup is under way (Get started or a step tapped)
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(state, { begun: !!saved.begun, step: saved.step || 0, view: 0, dice: saved.dice || state.dice, winner: null, hand: saved.hand || 1, prev: saved.prev ?? null, dealerSeat: saved.dealerSeat || 0 });
} catch (e) { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...state, at: Date.now() })); } catch (e) { /* storage blocked: progress just isn't kept */ } tellPhone(); };
// The iPhone app's Live Activity (the lock screen and Dynamic Island: ios/App/App/LivePhone.swift) is told where the setup has
// got to. On the website there's no one to tell.
const PHONE = NATIVE && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.live;
const tellPhone = () => { if (PHONE && !starting()) PHONE.postMessage({ begun: true, step: ALL_STEPS.findIndex(s => s.tl === STEPS[state.step].tl), flowers: !window.NO_FLOWERS, dice: [...state.dice], dealer: state.dealerSeat, hand: state.hand, winner: state.winner, prev: state.prev }); };
// Picking up where you left off: opened again within RESUME_MS of the last move in a setup (the app closed, the page
// reloaded), it goes straight back to that step, same hand, dealer and dice; any later, the starting screen as usual
const RESUME_MS = 3 * 60 * 60 * 1000;
const resuming = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); return !!(s && s.begun && s.at && Date.now() - s.at < RESUME_MS); } catch (e) { return false; } })();

const total = () => state.dice[0] + state.dice[1] + state.dice[2];
const diceFor = t => { const a = Math.min(6, t - 2), b = Math.min(6, t - a - 1); return [a, b, t - a - b]; };
const breakSeat = () => (total() - 1) % 4;
let last = STEPS.length - 1;   // (one fewer without flowers: js/flowers.js)
const WINNERS = [['you', 'Dealer'], ['other', 'Someone else'], ['draw', 'No one']];

// shut: the open step was tapped again and closed (the picture stays on it); any other move opens a step again
// handOpen: from the second hand on, the row above the steps (New dealer / Same dealer) was tapped open, which closes
// the open step (the picture stays on it); tapping it again, or any step, closes it
let shut = false, handOpen = false;
const actions = {
  hand() { handOpen = !handOpen; shut = handOpen; },
  pick(i) { shut = i === state.step && !shut; state.step = i; },
  view(v) { state.view = v; },   // (the switch is hidden for now, so this isn't reachable)
  next() { if (state.step < last) state.step++; else actions.newHand(); },
  // the next hand: back to building the wall, remembering how this one ended. The phone stays with the same person
  // all game, so the picture is always drawn from their seat, and the dealer moves round it.
  newHand() {
    if (!state.winner) return;   // nothing picked under “Who won?” yet
    // someone other than the dealer won: the deal passes to the player on the dealer's right
    if (state.winner === 'other') state.dealerSeat = (state.dealerSeat + 1) % 4;
    state.prev = state.winner; state.hand = (state.hand || 1) + 1; state.winner = null; state.step = 0;   // (who wins the new hand isn't known yet)
  },
  prev() { if (state.step > 0) state.step--; },
  // the dice total, 3 to 18; the picture throws three dice that add up to it
  total(d) { state.dice = diceFor(Math.min(18, Math.max(3, total() + d))); },
  winner(k) { state.winner = WINNERS[k][0]; },
};
/* Starting the next hand, in the step list: the list goes back to the top as every step closes, then the new hand's
   note (who deals) and the first step open together. opening: 1 while all the steps are closed (and the last hand's
   note, if any, goes), 0 the rest of the time. */
let opening = 0, openTimers = [], resumed = resuming;   // resumed: just picked up where you left off, so the open step's simply there, not scrolled to
// A scroll to the top driven frame by frame (eased, about half a second): the browser's own smooth scroll stops short
// when the list gets shorter under it, as it does while a card closes
let scrolling = 0;
// what the steps scroll in: the page itself on a phone (so Safari can tuck its bars away), or the step list on desktop
// (style.css: phones)
const scroller = () => getComputedStyle($('#timeline')).overflowY === 'auto' ? $('#timeline') : document.scrollingElement;
function scrollToTop(el, ms = 480) {
  cancelAnimationFrame(scrolling);
  const from = el.scrollTop, t0 = performance.now();
  if (from <= 0) return;
  const ease = p => 1 - (1 - p) ** 3;
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    el.scrollTop = Math.min(from * (1 - ease(p)), el.scrollHeight - el.clientHeight);
    if (p < 1) scrolling = requestAnimationFrame(step);
  };
  scrolling = requestAnimationFrame(step);
}
/* From one step to the next, in one movement: as the last card closes and the new one opens, the list scrolls along with them, so
   the new card goes straight from where it was tapped to where it ends up. Where that is, is measured on a copy of the list as it
   will be (a copy doesn't animate). y0: where the row was */
const GLIDE = 420, curve = (x) => {   // (the cards' own easing, so they move as one: style.css --ease)
  let t = x; for (let i = 0; i < 6; i++) { const u = 1 - t, f = 3 * u * u * t * .2 + 3 * u * t * t * .2 + t * t * t - x, d = 3 * u * u * .2 + 3 * t * t * .8; if (d < 1e-5) break; t -= f / d; }
  const u = 1 - t; return 3 * u * u * t * .8 + 3 * u * t * t + t * t * t;
};
let gliding = false;
function glide(row, y0) {
  const tl = $('#timeline'), list = row.parentNode, sc = scroller(), page = sc !== tl, copy = list.cloneNode(true);
  copy.inert = true; copy.style.cssText = `position:absolute;left:0;top:0;width:${list.offsetWidth}px;margin:0;visibility:hidden`;
  list.after(copy); const at = copy.children[[...list.children].indexOf(row)].offsetTop, grows = copy.offsetHeight - list.offsetHeight; copy.remove();
  const v = $('.visual').getBoundingClientRect(), t = tl.getBoundingClientRect(), base = !page ? t.top : v.right > t.left + 1 ? v.bottom : 0;
  let top = list.getBoundingClientRect().top - base + sc.scrollTop, most = sc.scrollHeight - sc.clientHeight + grows;
  if (!page) {   // (a list shorter than its space has nothing to scroll; on desktop it sits in the middle)
    const cs = getComputedStyle(tl), m = parseFloat(getComputedStyle(list).marginTop) || 0;
    const all = Math.max(...[...tl.children].map((e) => e.getBoundingClientRect().bottom)) - t.top + tl.scrollTop + parseFloat(cs.paddingBottom) - 2 * m + grows;
    most = all - tl.clientHeight; if (DESKTOP.matches) top += Math.max(0, -most) / 2 - m;
  }
  const to = state.step === 0 ? 0 : Math.max(0, Math.min(top + at - 32, most)), y1 = base + top + at - to, t0 = performance.now();
  cancelAnimationFrame(scrolling); gliding = true;
  const frame = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / GLIDE));
    sc.scrollTop += row.getBoundingClientRect().top - (y0 + (y1 - y0) * curve(p));
    if (p < 1) scrolling = requestAnimationFrame(frame); else gliding = false;
  };
  frame(t0);
}
// (scrolled by hand meanwhile: it's yours)
for (const e of ['wheel', 'touchmove']) addEventListener(e, () => { if (gliding) { cancelAnimationFrame(scrolling); gliding = false; } }, { passive: true });
function act(name, arg) {
  if (name === 'pick') learntTaps();
  if (starting()) { if (name === 'pick') begin(arg); return; }   // (the starting screen's steps: style.css)
  if (name in HAPTIC_ACTS && !(name === 'newHand' && !state.winner)) haptic(HAPTIC_ACTS[name]);   // (not for Start the next hand while it's off)
  openTimers.forEach(clearTimeout); openTimers = []; opening = 0; cancelAnimationFrame(scrolling);
  const before = { step: state.step, dice: total(), winner: state.winner };
  if (name === 'newHand') {
    shut = false; handOpen = false;
    if (!state.winner) return;   // (the button stays off until someone's picked under “Who won?”)
    opening = 1;
    scrollToTop(scroller());   // straight back to the top, the last card closing as it goes
    actions.newHand(); save(); render();
    reshuffle();
    openTimers = [setTimeout(() => { opening = 0; render(); }, 550)];   // then the new hand's note and the first step open together
    return;
  }
  if (name !== 'pick' && name !== 'hand') shut = false;
  if (name !== 'hand') handOpen = false;
  actions[name](arg); save(); render();
  if (state.step !== before.step) picture(state.step);
  else if (total() !== before.dice || state.winner !== before.winner) picture(state.step, 'redo');
}

/* ═════════ the picture ═════════
   Only one animation ever runs (more than one at a time is too much for the Claude iPhone app).
   Next step, back, or any jump: the tiles glide from the last picture into that step's start, then it plays.
   ('hold': fade to the last picture instead, without playing.) */
const $ = s => document.querySelector(s);
const svg = $('#table');
// developer settings (below), read before anything is drawn: the timeline by default (cards as an option), and the
// tiles in translucent stone (the earlier flat look, 'current', as an option). The layout lab (cards.html) picks the
// tiles with its own switch instead (window.LAB_TILES).
const DEV_KEY = 'mahjong-setup-dev';
const dev = (() => { const d = { steps: 'timeline', tiles: 'stone' }; try { return { ...d, ...JSON.parse(localStorage.getItem(DEV_KEY)) }; } catch (e) { return d; } })();
TABLE.setMaterial(window.LAB_TILES || dev.tiles);   // ('current': no material, the tiles as Mahjong Coach draws them)
const table = new TABLE.TableView(svg);
// natural motion: moves timed by distance, a small stagger, a lift and a settle, beats paced like a person (table.js glide, anim.js beat)
// the players' labels grow with the picture, their names up to 16px at most (--ls scales them back past that; --lf,
// the names' size, for Replay to match: style.css)
// On desktop the steps' table also leaves room under it for the wall's caption (table.js: "18 across × 2 high"), which
// hangs about 6 to 33 of the table's 368 units below it, growing with it: at least 36px between it and the bottom (--cb)
const DESKTOP = matchMedia('(min-width: 860px) and (min-height: 521px) and (orientation: landscape)');   // (not a big phone on its side: style.css)
function captionRoom() {
  const v = $('.visual').getBoundingClientRect();
  if (!DESKTOP.matches || !v.height) return;
  let cb = 64;
  for (let n = 0; n < 4; n++) { const k = Math.min(v.width - 136, v.height - 72 - cb, 760) / 368; cb = Math.max(64, Math.ceil(36 + 28 * k)); }
  $('.visual').style.setProperty('--cb', cb + 'px');
}
function sizeLabels() {
  captionRoom();
  const b = svg.getBoundingClientRect(), natural = 14 * Math.min(b.width, b.height) / 368;
  if (!natural) return;
  const f = Math.min(natural, 16);
  svg.style.setProperty('--ls', (f / natural).toFixed(4));
  $('.visual').style.setProperty('--lf', f.toFixed(2) + 'px');
}
new ResizeObserver(sizeLabels).observe(svg); addEventListener('resize', sizeLabels); sizeLabels();
table.natural = 'walls'; svg.classList.add('nat');   // ('walls': building the wall too, row by row and wall by wall: table.js wallHint)
let player = null, shown = null, fading = null;

function picture(i, how) {
  if (afterFlip || flipper) settleFlip();
  sizeLabels();
  document.querySelectorAll('#timeline .vrow.wave').forEach(r => r.classList.remove('wave'));   // (the up-next wave waits for this picture to end: nudge)
  stopPulse(); stopReshuffle();
  table.dealer = state.dealerSeat; table.laterHand = state.hand > 1;   // from the second hand on, the seats are known from the start
  table.noFlowers = !!window.NO_FLOWERS;   // (js/flowers.js)
  clearTimeout(fading); fading = null;
  if (player) player.pause();
  if (!how) how = shown === null ? 'fade' : 'glide';   // any step, in order or not: the tiles glide from the last picture into this step's start, then it plays
  if (how === 'redo') how = STEPS[i].dice ? 'end' : 'glide';   // new dice just change the faces; a new winner replays
  if (REDUCED) how = 'hold';
  shown = i;
  const heap = how === 'heap'; if (heap) how = 'glide';   // (a new hand: the wall is built from the mixed heap as it lies)
  const tl = ANIM.TIMELINES[STEPS[i].tl](state.dice, { winner: state.winner, heap });
  const start = () => {
    player = new ANIM.Player(table, svg, tl, state.dice, () => {},
      { start: how === 'fade' ? 'snap' : how === 'hold' ? 'end' : how, snap: how === 'hold', loop: false, onEnd: () => { controls(); nudge(); } });
    if (how === 'glide' || how === 'fade') player.play();
    controls();
  };
  if (how !== 'fade' && how !== 'hold') return start();
  svg.classList.add('fade');
  fading = setTimeout(() => { fading = null; start(); svg.getBoundingClientRect(); svg.classList.remove('fade'); }, 200);
}

// the picture's play, pause and replay icons are Figma's (Setup / Play button); replay is a word with its icon
const ICONS = {
  pause: '<svg viewBox="0 0 8 11"><path d="M7.5 0V10.5H4.5V0H7.5ZM3 0V10.5H0V0H3Z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 10 11"><path d="M1.128.102C.955.002.753-.026.559.025.399.067.257.161.156.292.055.424 0 .585 0 .75v9.195c0 .132.035.261.101.375.066.114.161.209.276.274.114.066.244.1.376.1.132 0 .261-.035.375-.101l7.881-4.598c.113-.066.206-.161.271-.274.065-.114.1-.242.1-.373 0-.131-.034-.26-.099-.373-.065-.114-.159-.208-.272-.275L1.128.102Z" fill="currentColor"/></svg>',
  list: '<svg viewBox="-2 -2 16 16" aria-hidden="true"><path fill="currentColor" d="M11.25 8.81C11.66 8.81 12 9.15 12 9.56V11.25C12 11.66 11.66 12 11.25 12H.75C.34 12 0 11.66 0 11.25V9.56C0 9.15.34 8.81.75 8.81H11.25ZM1.13 10.88H10.88V9.94H1.13V10.88ZM11.25 3.94C11.66 3.94 12 4.27 12 4.69V7.31C12 7.73 11.66 8.06 11.25 8.06H.75C.34 8.06 0 7.73 0 7.31V4.69C0 4.27.34 3.94.75 3.94H11.25ZM1.13 6.94H10.88V5.06H1.13V6.94ZM11.25 0C11.66 0 12 .34 12 .75V2.44C12 2.85 11.66 3.19 11.25 3.19H.75C.34 3.19 0 2.85 0 2.44V.75C0 .34.34 0 .75 0H11.25ZM1.13 2.06H10.88V1.13H1.13V2.06Z"/></svg>',   // Figma's All steps icon (12px, in the 16px space)
  step: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2" width="11" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="5" y="5" width="6" height="1.6" rx=".8" fill="currentColor"/><rect x="5" y="8.2" width="4" height="1.6" rx=".8" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 11 11"><path d="M1.5 0V1.577A5.25 5.25 0 1 1 .054 6.002H1.575A3.75 3.75 0 1 0 2.25 3H4.5V4.5H1.5A1.5 1.5 0 0 1 .004 3.113L0 3V0H1.5Z" fill="currentColor"/></svg><span>Replay</span>',
};
// the grey "Up next" over the title of the step after the open one is always there; once the step's picture has played
// through, it and the title under it undulate together, each letter rising and settling a moment after the one before
// (style.css: .vrow.wave), to draw the eye on to the next step. letters: each one its own piece (spaces left as they are,
// so a title can still wrap)
const letters = t => [...t].map((c, k) => c === ' ' ? ' ' : `<i style="--k: ${k}">${c}</i>`).join('');
const UP_NEXT = letters('Up next').replace(' ', '&nbsp;');
function nudge() {
  const row = $('#timeline .vrow.on + .vrow');
  if (row) row.classList.add('wave');
  // the first time, on step 1: if nothing's been tapped a few seconds later, the next step's title pulses until one is
  if (row && state.step === 0 && !knowsTaps) pulsing = setTimeout(() => row.classList.add('tap'), 8000);
}
const TAPS_KEY = 'mahjong-setup:taps';
let pulsing = null, knowsTaps = (() => { try { return !/[?&]pulse\b/.test(location.search) && !!localStorage.getItem(TAPS_KEY); }   /* (?pulse: as if it were the first time) */
  catch (e) { return false; } })();
const stopPulse = () => { clearTimeout(pulsing); document.querySelectorAll('#timeline .vrow.tap').forEach(r => r.classList.remove('tap')); };
function learntTaps() {   // (they've tapped a step: never shown again on this device)
  stopPulse(); if (knowsTaps) return;
  knowsTaps = true; try { localStorage.setItem(TAPS_KEY, '1'); } catch (e) { /* (not kept: until the page closes) */ }
}
function controls() {
  const b = $('#pp'), kind = !player ? 'play' : player.playing ? 'pause' : player.atEnd() ? 'replay' : 'play';
  b.innerHTML = ICONS[kind];
  b.classList.toggle('word', kind === 'replay');
  b.setAttribute('aria-label', { pause: 'Pause', play: 'Play', replay: 'Play again' }[kind]);
  // a picture that doesn't move (Next hand, until another player's picked as the winner: then the seat names go round,
  // worth watching again): no play, pause or replay, the control fades out; it fades back in for any picture that does
  // (style.css: .here.still)
  // (also while the tiles finish flipping, after Get started: it fades in as step 1's picture starts)
  const still = !!afterFlip || (!!player && player.timeline.reduce((n, m) => n + m.frames.length, 0) <= 1);
  $('#here').classList.toggle('still', still);
  b.tabIndex = still ? -1 : 0; b.setAttribute('aria-hidden', String(still));
}
$('#pp').addEventListener('click', () => {
  if (!player) return;
  haptic();
  if (player.playing) player.pause();
  else if (player.atEnd()) return picture(shown, 'fade');
  else player.play();
  controls();
});

/* ═════════ live bits under some steps ═════════ */
function extra(i) {
  const lands = breakSeat() === 0 ? 'the dealer' : SEATS[breakSeat()];
  const tl = STEPS[i].tl;
  if (tl === 'roll')
    return `<div class="choose"><span class="clbl">Your total (optional)</span><div class="stepper">
      <button data-act="total" data-arg="-1" aria-label="Lower" ${total() === 3 ? 'disabled' : ''}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6h9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button><output aria-live="polite">${total()}</output>
      <button data-act="total" data-arg="1" aria-label="Higher" ${total() === 18 ? 'disabled' : ''}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6h9M6 1.5v9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div></div>`;
  // the roll as three little dice (a loose heap, tipped a little), then where the count lands, the seat in red
  if (tl === 'wall') return `<div class="roll"><span class="mini-dice" aria-hidden="true">${state.dice.map(d => `<span class="die sm">${TABLE.diePips(d)}</span>`).join('')}</span>
    <span class="roll-t">${total()} lands on <span class="seat">${lands}</span></span></div>`;
  if (tl === 'next')
    return `<div class="choose who"><span class="clbl">Who won? This impacts who the next dealer is.</span><div class="chips">${WINNERS.map(([k, l], j) =>
      `<button class="chip ${k === state.winner ? 'on' : ''}" data-act="winner" data-arg="${j}" aria-pressed="${k === state.winner}">${l}</button>`).join('')}</div></div>`;
  return '';
}

/* ═════════ render ═════════ */
// a step's words and its inputs; on the next hand, who won comes first
const say = (i, again = false) => STEPS[i].winner
  ? `${extra(i)}${state.winner ? `<p class="after aside">${STEPS[i].byWinner[state.winner]}</p>` : ''}` +   // (nothing under the choice until someone's picked)
    (again ? `<button class="next-step again" data-act="newHand"${state.winner ? '' : ' disabled'}>Start the next hand</button>` : '')
  : `<p>${stepText(i)}</p>${STEPS[i].note ? `<p class="aside"><b>Note:</b> ${STEPS[i].note}</p>` : ''}${extra(i)}` +
    (again ? '<button class="next-step" data-act="next">Next step</button>' : '');   // in the step list: on to the next step
// a step's words, as they read in this hand (after the first, some steps already know who deals)
function stepText(i) {
  const st = STEPS[i];
  return state.hand > 1 && st.later ? st.later[state.prev === 'other' ? 'new' : 'same'] : st.text;
}
// from the second hand on: which hand it is, and who's dealing after the last one
// as in Figma's Setup / Hand note: the dealer's 東 in a red ring, then which hand and who deals (a second, grey line when it's someone new)
const DEALER_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.25" fill="none" stroke="var(--red)" stroke-width="1.5"/><text x="12" y="16" text-anchor="middle" font-family="PingFang TC, PingFang SC, Hiragino Sans, Microsoft JhengHei, Noto Sans CJK TC, LXGW WenKai TC, sans-serif" font-size="11" font-weight="500" fill="var(--red)">東</text></svg>';   // the dealer's 東, outlined (a filled red circle is a lit player at the table)
const handNote = () => state.hand > 1 ? `<div class="hand-note${state.prev === 'other' ? ' new' : ''}">${DEALER_ICON}<p><b>Hand ${state.hand} — ${state.prev === 'other'
  ? 'New dealer</b><br>Whoever sat on the last dealer’s right is now East' : 'Same dealer</b>'}</p></div>` : '';

// in the timeline, from the second hand on: a row above the steps, like them but with the dealer's 東 for its number,
// "Hand 2" over it (as Up next) and who deals; the line runs on from it to the first step. Tapped, it opens like a step
// to say what that means
const handRow = () => {
  const who = state.prev === 'other' ? 'New dealer' : 'Same dealer';
  const more = { other: 'The player who sat on the last dealer’s right is now the dealer, and East for this hand.',
    you: 'The dealer won the last hand, so they deal again and stay East.',
    draw: 'No one won the last hand, so the dealer deals again and stays East.' }[state.prev] || '';
  return { who, more };
};
// still on the starting screen (no step open yet)
const starting = () => $('.app').classList.contains('start');
function render() {
  const { step, view } = state, st = STEPS[step];

  // the floating toggle: all steps or one at a time, the current one filled
  document.querySelectorAll('#fab button').forEach((b, v) => {
    if (!b.firstChild) b.innerHTML = v === 0 ? ICONS.list : ICONS.step;
    b.setAttribute('aria-pressed', v === view);
  });
  $('.panel').classList.toggle('stepview', view === 1);
  $('#timeline').hidden = view !== 0 && !starting();   // (the starting screen shows the steps on a phone: style.css)
  $('#detail').hidden = view !== 1;

  // timeline: titles only, except the selected step. The rows are built once and then only updated,
  // so the selected one can open (and the last one close) smoothly
  const tl = $('#timeline');
  if (!tl.querySelector('.tl')) tl.insertAdjacentHTML('beforeend', `<ol class="tl"><li class="vrow hrow" hidden><div class="hwrap"><div>
      <button class="pick" data-act="hand"><span class="dot">${DEALER_ICON}</span><b><span class="eb"></span><span class="ttl"></span></b></button>
      <div class="full"><div><p></p></div></div></div></div></li>${STEPS.map((s, i) => `
    <li class="vrow"><button class="pick" data-act="pick" data-arg="${i}" aria-label="${i + 1}. ${s.t}"><span class="dot">${i + 1}</span><b><span class="up" aria-hidden="true">${UP_NEXT}</span><span class="ttl">${letters(s.t)}</span></b></button>
      <div class="full"><div></div></div></li>`).join('')}</ol><button class="dev-link" id="dev-open" aria-label="Developer settings" tabindex="-1"></button>`);
  // the hand's row opens and closes in (see opening): while every step is closed it keeps the last hand's words as it goes
  const hr = tl.querySelector('.hrow');
  if (opening !== 1) {
    const { who, more } = handRow();
    hr.hidden = state.hand <= 1;
    hr.querySelector('.eb').textContent = `Hand ${state.hand}`;
    hr.querySelector('.ttl').textContent = who;
    hr.querySelector('.full p').textContent = more;
    hr.querySelector('.pick').setAttribute('aria-label', `Hand ${state.hand}: ${who}`);
  }
  hr.classList.toggle('shown', opening !== 1 && state.hand > 1);
  const hOn = handOpen && !opening;
  hr.classList.toggle('on', hOn); hr.querySelector('.full').inert = !hOn;
  hr.querySelector('.pick').setAttribute('aria-expanded', String(hOn));
  const was = tl.querySelector('.vrow:not(.hrow).on'), next = tl.querySelectorAll('.vrow:not(.hrow)')[step], y0 = next.getBoundingClientRect().top;   // (before anything moves: glide)
  tl.querySelectorAll('.vrow:not(.hrow)').forEach((row, i) => {
    const on = !starting() && !opening && !shut && i === step, full = row.querySelector('.full');
    row.classList.toggle('on', on);
    if (on) { row.setAttribute('aria-current', 'step'); full.firstChild.innerHTML = say(i, true); }
    else {
      row.removeAttribute('aria-current');
      // a closed step still holds its words (folded away, unseen), so search engines read every step, not just the open one
      if (!full.firstChild.firstChild) full.firstChild.innerHTML = say(i);
    }
    full.inert = !on;
  });
  if (view === 0 && was && was !== next && next.classList.contains('on') && !REDUCED && !resumed) glide(next, y0);
  // and once it has finished opening, check it's at the top of the list: measured as it settles, so a card that's still growing isn't taken for its final size
  // (scrolled by hand, up and down only: scrollIntoView could also push the panel sideways on iPhone)
  if (view === 0) {
    const row = tl.querySelector('.vrow.on');
    const show = () => {
      if (!row || !row.classList.contains('on')) return;
      if (gliding) { setTimeout(show, 120); return; }
      // the first step (as a new hand starts): right back to the top of the list, the hand note above it included
      const sc = scroller(), page = sc !== tl;
      if (state.step === 0) { if (sc.scrollTop > 0) sc.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      // the open step up at the top of the list, just under its faded top edge (32 deep), or as far as the list goes
      // (the page scrolling: just under the picture when it's on top, or the top of the screen when it's beside)
      const v = $('.visual').getBoundingClientRect(), t = tl.getBoundingClientRect();
      const base = !page ? t.top : v.right > t.left + 1 ? v.bottom : 0;
      const top = row.getBoundingClientRect().top - base + sc.scrollTop;
      // (a short screen: once who won is picked, far enough for Start the next hand to show whole)
      const go = state.winner && row.querySelector('.next-step.again');
      const low = go ? go.getBoundingClientRect().bottom + 16 - (page ? innerHeight : Math.min(t.bottom, innerHeight)) + sc.scrollTop : 0;
      const to = Math.max(0, Math.min(Math.max(top - 32, low), sc.scrollHeight - sc.clientHeight));
      if (Math.abs(to - sc.scrollTop) > 1) sc.scrollTo({ top: to, behavior: resumed ? 'instant' : 'smooth' });
      // (only when it has moved sideways: setting it at all would stop the smooth scroll above)
      if ($('.panel').scrollLeft) $('.panel').scrollLeft = 0;
      if (tl.scrollLeft) tl.scrollLeft = 0;
    };
    turned = show;
    // watch the cards while one opens and the last one closes (a card closing above it moves it up): each time any of
    // them changes size, check again once they've all held still a moment
    if (row) {
      let t = 0;
      const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(show, 80); });
      tl.querySelectorAll('.vrow').forEach(r => ro.observe(r)); ro.observe(tl);   // (the list too: it's shorter once the notch's room arrives)
      setTimeout(() => ro.disconnect(), 2500);
      t = setTimeout(show, 80);
    }
  }

  // step by step
  $('#detail').innerHTML = `
    ${handNote()}<div class="d-top"><span>Step ${step + 1} of ${STEPS.length}</span></div>
    <h2>${st.t}</h2>
    <div class="say">${say(step)}</div>
    <div class="nav">
      <button class="btn light" data-act="prev" ${step === 0 ? 'disabled' : ''}>Back</button>
      <button class="btn" data-act="next">${step === last ? 'Start the next hand' : 'Next step'}</button>
    </div>`;
}

// the list fades out at its top only once it has been scrolled
document.querySelectorAll('.pane').forEach(p => p.addEventListener('scroll', () => p.classList.toggle('scrolled', p.scrollTop > 2), { passive: true }));
addEventListener('scroll', () => document.documentElement.classList.toggle('scrolled', scrollY > 2), { passive: true });   // (the page, on a phone)
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  act(el.dataset.act, el.dataset.arg === undefined ? undefined : +el.dataset.arg);
});
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea') || $('.app').classList.contains('start')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); act('next'); }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && state.step > 0) { e.preventDefault(); act('prev'); }
});

/* ═════════ the next hand ═════════
   The same tiles, not a new picture: everything on the table slides into a loose heap in the middle, face down (the
   tiles from the hands and discards among them), hands mix it as on the starting screen (js/shuffle.js), and the
   wall gets built from it. */
let reshuffling = [];
// the heap as loose as the first step's: any looser and its edge runs under the walls as they're built from it
const REMIX_SPREAD = 1;
function reshuffle() {
  if (REDUCED) return picture(0);
  stopReshuffle(); clearTimeout(fading); fading = null;
  if (player) player.pause();
  player = null; shown = 0;
  table.dealer = state.dealerSeat; table.laterHand = true;
  table.render(1, 1, state.dice, { seed: MIXES[0], layers: true, spread: REMIX_SPREAD, gather: true });
  controls();
  reshuffling = [
    setTimeout(() => {
      svg.classList.add('pushing');
      const { E, T } = TABLE.parts;
      mixing = pushShuffle(table.pieces(MIXES[0], REMIX_SPREAD), (p, at) => table.movePiece(p, at), [E[0] * T, E[1] * T], 10);
    }, 700),
    // then the mixing stops where it is and the wall gets built straight from there
    setTimeout(() => picture(0, 'heap'), 4700),
  ];
}
function stopReshuffle() {
  if (!reshuffling.length) return;
  reshuffling.forEach(clearTimeout); reshuffling = [];
  if (mixing) mixing.stop(); mixing = null;
  svg.classList.remove('pushing');
}

/* ═════════ the starting screen ═════════
   The tiles lie face up in a heap, flip face down, and then hands keep mixing them, pushing groups of tiles about
   without any ever sliding over another, as in Mahjong Coach (js/shuffle.js). Get started: the last mix is the first step's heap, the picture shrinks back to its place with the
   tiles in it, the steps come up underneath, and the wall gets built. */
const MIXES = [3, 11, 5, 13, 9, 7];   // 7: the heap the first step starts from
// the starting heap a little looser than the first step's, so the hands have room to push tiles about (packed as
// tight, most pushes jam, and working them out takes too long on a phone)
const SPREAD = 1.15;
let mixing = null, flipping = [], flipper = null;
// flipped: every tile has turned face down · afterFlip: Get started was tapped before that, so step 1's picture waits
// for the flip to finish (it carries on, or starts on time, as the screen changes to the steps)
let flipped = false, afterFlip = null;
// any other picture (another step tapped meanwhile): no more waiting, the tiles just go face down
function settleFlip() {
  afterFlip = null;
  if (flipper) { flipper.stop(); flipper = null; }
  flipping.forEach(clearTimeout); flipping = [];
  svg.classList.remove('faceup');
}
/* The tiles spill in from the top: each slides the same way and distance into its spot, fading in as it comes, setting
   off at its own moment (at random, leaning a little to further down the screen first), and no two ever overlap on the way
   (table.spillDelays). The same ease for every tile keeps that true. */
const SPILL = { dir: [0, 1], D: 140, span: 150, jitter: 600, gap: 25, over: 1300, ms: 650, after: 600 };   // after: once the words are in (style.css). (mostly random: only a slight lean to the bottom first)
function spill(pieces) {
  // the moments from spillDelays bunch up (most tiles within a few tenths of a second, all landing at once):
  // spread them out evenly over SPILL.over in the same order (ties kept together, so still no overlaps), a little
  // further apart at first, as when tiles start to tumble out
  const raw = table.spillDelays(pieces, SPILL), uniq = [...new Set(raw)].sort((a, b) => a - b), rank = new Map(uniq.map((v, j) => [v, j]));
  const del = raw.map(v => SPILL.over * Math.pow(rank.get(v) / Math.max(1, uniq.length - 1), .8)), L = Math.hypot(...SPILL.dir), [ux, uy] = SPILL.dir.map(v => v / L * SPILL.D);
  pieces.forEach((p, i) => {
    const to = p.el.style.transform, at = (dx, dy) => `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) ${to}`;
    p.el.animate([
      { transform: at(-ux, -uy), opacity: 0, offset: 0, easing: 'cubic-bezier(.33, 1, .68, 1)' },
      { opacity: 1, offset: .3 },
      { transform: at(0, 0), opacity: 1, offset: 1 },
    ], { duration: SPILL.ms, delay: SPILL.after + del[i], fill: 'backwards' });
  });
}
function intro() {
  table.dealer = state.dealerSeat; table.laterHand = false;
  let k = 0;
  const mix = (snap, up = false) => {
    if (snap) svg.classList.add('snap');
    table.render(1, 1, state.dice, { seed: MIXES[k % (MIXES.length - 1)], layers: true, up, spread: SPREAD });
    if (snap) { svg.getBoundingClientRect(); requestAnimationFrame(() => svg.classList.remove('snap')); }
  };
  // the tiles start face up, then flip face down one after another, and then the mixing starts
  if (!REDUCED) svg.classList.add('faceup');
  mix(true, !REDUCED);   // (the page opens blank, the words slide up from the bottom, then the tiles spill in from the top: style.css, .arrive)
  if (!REDUCED) spill(table.pieces(MIXES[0], SPREAD));
  // (.arrive comes off once the words have slid in, the last to arrive; or straight away with reduced motion)
  if (REDUCED) $('.app').classList.remove('arrive');
  else $('#go').addEventListener('animationend', () => $('.app').classList.remove('arrive'), { once: true });   // (Get started is the last in)
  if (REDUCED) return;
  flipping = [
    // each tile turns over as a block would, one after another (table.flipTiles)
    setTimeout(() => { flipper = table.flipTiles(MIXES[0], SPREAD, () => { flipper = null; flipped = true; if (afterFlip) afterFlip(); }); }, 2600),   // (once they've all spilled in)
    // then hands mix them, pushing groups of tiles about without any ever sliding over another (js/shuffle.js)
    setTimeout(() => {
      flipper = null; svg.classList.remove('faceup'); svg.classList.add('pushing');
      const { E, T } = TABLE.parts, pieces = table.pieces(MIXES[0], SPREAD);
      mixing = pushShuffle(pieces, (p, at) => table.movePiece(p, at), [E[0] * T, E[1] * T], 10);
    }, 4800),
  ];
}
// The screen stays on during a setup (hands are full of tiles): on the website, a wake lock once a setup begins, taken
// again whenever the page comes back into view (the browser lets it go when it's hidden). The iPhone app keeps the
// screen on by itself while it's open (ios/App/App/SceneDelegate.swift)
let wake = null;
function stayAwake() {
  if (NATIVE || !navigator.wakeLock || wake || document.visibilityState !== 'visible') return;
  navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { wake = null; }); }, () => {});
}
document.addEventListener('visibilitychange', () => { if (!starting()) stayAwake(); });
// Get started, or a step tapped on the starting screen (a phone: the steps are under the words there): the tiles
// stop mixing and glide into that step's picture, which then plays
$('#go').addEventListener('click', () => begin(0));
// where the starting screen's words go: over the steps on a phone held upright and on desktop, over the tiles on a phone held sideways
// the screen turned, or its window made upright or wide: the steps are laid out again, so the open one's brought back into view
var turned;
for (const m of [DESKTOP, matchMedia('(orientation: portrait)')]) m.addEventListener('change', () => setTimeout(() => { if (turned && !starting()) turned(); }, 350));
const LEAD = matchMedia('(orientation: portrait), (min-width: 860px) and (min-height: 521px)');
const placeCopy = () => (LEAD.matches ? $('#lead') : $('#intro')).appendChild($('.copy'));
placeCopy(); LEAD.addEventListener('change', placeCopy);
function begin(first) {
  haptic(true);
  // still face up (the flip not done): let it finish, and only then the tiles move on into step 1 (afterFlip)
  const waitFlip = !REDUCED && !flipped;
  if (waitFlip) clearTimeout(flipping[1]);   // (no mixing)
  else { flipping.forEach(clearTimeout); if (flipper) flipper.stop(); flipper = null; }
  if (mixing) mixing.stop(); mixing = null;
  svg.classList.remove('pushing'); if (!waitFlip) svg.classList.remove('faceup'); $('.app').classList.remove('arrive');
  // always a fresh game: hand 1, with you (the bottom of the picture) as East and the dealer, and a roll of 10
  Object.assign(state, { begun: true, step: first, view: 0, hand: 1, prev: null, winner: null, dealerSeat: 0, dice: [...START_DICE] }); table.dealer = 0; table.laterHand = false;   // (the dice back to the first roll: 3, 5, 2, a total of 10)
  shut = false; save(); render();
  $('.app').classList.remove('start');
  // the tiles glide into the first step's heap as the picture settles, then the wall gets built
  if (waitFlip) {
    afterFlip = () => { afterFlip = null; flipping = []; svg.classList.remove('faceup'); picture(first, 'glide'); };
    controls();   // (no play control until then)
    // (and if the flip never gets to finish, say the page was in the background, step 1 goes on regardless)
    setTimeout(() => { if (afterFlip) { const go = afterFlip; if (flipper) flipper.stop(); flipper = null; go(); } }, 4000);
  }
  else picture(first, 'glide');
  render();   // (now off the starting screen: the step opens)
  tellPhone();
  stayAwake();
  scrollToTop(scroller());
}

/* ═════════ developer settings ═════════
   Kept on this device, apart from the game: how the steps are shown, as the timeline (the default) or as cards.
   Opened by tapping three times, quickly, in the empty space under the last step (an invisible strip the width of
   the list). */
const applyDev = () => $('.app').classList.toggle('cards', dev.steps === 'cards');
applyDev();
// (hidden: an invisible spot under the last step, tapped three times within a second and a half)
// (each tap counted once, from the touch itself on a phone (touchend), or the click elsewhere; a click that just
// follows a touch is the same tap)
let devTaps = [], lastTouch = 0;
const devTap = e => {
  if (NATIVE || !e.target.closest('#dev-open')) return;   // (not in the app)
  const now = Date.now();
  if (e.type === 'touchend') { lastTouch = now; e.preventDefault(); } else if (now - lastTouch < 700) return;
  devTaps = devTaps.filter(t => now - t < 1500).concat(now);
  if (devTaps.length < 3) return;
  devTaps = [];
  const d = $('#dev');
  d.querySelectorAll('input').forEach(i => { i.checked = dev[i.name] === i.value; });
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
};
document.addEventListener('touchend', devTap, { passive: false });
document.addEventListener('click', devTap);
// (new tiles: the page starts again, from the starting screen, so everything is drawn the new way)
$('#dev').addEventListener('change', e => {
  if (!(e.target.name in dev)) return;
  dev[e.target.name] = e.target.value;
  try { localStorage.setItem(DEV_KEY, JSON.stringify(dev)); } catch (err) { /* storage blocked: it lasts until the page closes */ }
  if (e.target.name === 'tiles') location.reload(); else applyDev();
});

if (resuming) {
  // straight back to the step: no starting screen
  // (opened straight on the step, without gliding there from the starting screen's layout: style.css .instant)
  const app = $('.app'); app.classList.add('instant'); app.classList.remove('start', 'arrive');
  render(); app.getBoundingClientRect();
  setTimeout(() => app.classList.remove('instant'), 100);   // (a timer, not a frame: frames wait while a page is hidden)
  picture(state.step); stayAwake();
  setTimeout(() => { resumed = false; }, 2500); addEventListener('pointerdown', () => { resumed = false; }, { once: true, capture: true });
} else { render(); intro(); }
// (the iPhone app: a button tapped on the lock screen while the app was away, so the page goes to that step too)
if (PHONE) {
  window.fromPhone = (s) => {
    if (starting()) return false;
    const i = STEPS.findIndex(x => x.tl === ALL_STEPS[s.step].tl);
    if (i < 0 || (i === state.step && s.hand === state.hand && (s.winner || null) === state.winner && String(s.dice) === String(state.dice))) return true;
    Object.assign(state, { step: i, dice: s.dice, hand: s.hand, dealerSeat: s.dealer, winner: s.winner || null, prev: s.prev || null });
    openTimers.forEach(clearTimeout); openTimers = []; opening = 0; shut = false; handOpen = false;
    save(); render(); picture(i);
    return true;
  };
  PHONE.postMessage(resuming ? { ask: true } : { begun: false });
}
// Safari draws text in an svg in the fallback font if the web font arrives after it, and doesn't redraw it when the
// font comes in: once Instrument Serif (the counts and the caption on the table) has loaded, every bit of the table's
// text is laid out again (style.css: a property that changes nothing visible, so it has to be redone)
document.fonts.load('400 16px "Instrument Serif"').then(() => svg.classList.add('fonts-in'), () => {});
