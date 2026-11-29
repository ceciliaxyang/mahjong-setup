/* Mahjong Setup: the table picture on top, the steps below in one of two views:
   the timeline (every step down a line; the selected one opens to its instruction) or step by step (one at a time,
   with Back and Next). Either way, selecting a step plays its animation. The picture is one table throughout:
   moving on a step carries on from where the last animation ended. */

const KEY = 'mahjong-setup:v3';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═════════ state ═════════ */
// hand: which hand of the game this is; prev: who won the last one (so the steps can say who deals now)
// dealerSeat: where the dealer sits, seen from the phone holder (0 them, 1 on their right, 2 opposite, 3 on their left)
const state = { step: 0, view: 0, dice: [3, 5, 2], winner: 'you', hand: 1, prev: null, dealerSeat: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(state, { step: saved.step || 0, view: saved.view || 0, dice: saved.dice || state.dice, winner: saved.winner || 'you', hand: saved.hand || 1, prev: saved.prev ?? null, dealerSeat: saved.dealerSeat || 0 });
} catch (e) { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked: progress just isn't kept */ } };

const total = () => state.dice[0] + state.dice[1] + state.dice[2];
const diceFor = t => { const a = Math.min(6, t - 2), b = Math.min(6, t - a - 1); return [a, b, t - a - b]; };
const breakSeat = () => (total() - 1) % 4;
const last = STEPS.length - 1;
const WINNERS = [['you', 'Dealer'], ['other', 'Someone else'], ['draw', 'No one']];

const actions = {
  pick(i) { state.step = i; },
  view(v) { state.view = v; },
  next() { if (state.step < last) state.step++; else actions.newHand(); },
  // the next hand: back to building the wall, remembering how this one ended. The phone stays with the same person
  // all game, so the picture is always drawn from their seat, and the dealer moves round it.
  newHand() {
    // someone other than the dealer won: the deal passes to the player on the dealer's right
    if (state.winner === 'other') state.dealerSeat = (state.dealerSeat + 1) % 4;
    state.prev = state.winner; state.hand = (state.hand || 1) + 1; state.winner = 'you'; state.step = 0;
  },
  prev() { if (state.step > 0) state.step--; },
  // the dice total, 3 to 18; the picture throws three dice that add up to it
  total(d) { state.dice = diceFor(Math.min(18, Math.max(3, total() + d))); },
  winner(k) { state.winner = WINNERS[k][0]; },
};
function act(name, arg) {
  const before = { step: state.step, dice: total(), winner: state.winner };
  actions[name](arg); save(); render();
  if (state.step !== before.step) picture(state.step);
  else if (total() !== before.dice || state.winner !== before.winner) picture(state.step, 'redo');
}

/* ═════════ the picture ═════════
   Only one animation ever runs (more than one at a time is too much for the Claude iPhone app).
   Next step: glide on from the last picture and play. Back, or any jump: a quick fade, then that step plays from its start.
   ('hold': fade to the last picture instead, without playing.) */
const $ = s => document.querySelector(s);
const svg = $('#table');
const table = new TABLE.TableView(svg);
let player = null, shown = null, fading = null;

function picture(i, how) {
  table.dealer = state.dealerSeat; table.laterHand = state.hand > 1;   // from the second hand on, the seats are known from the start
  clearTimeout(fading); fading = null;
  if (player) player.pause();
  if (!how) how = shown === null ? 'fade' : i === shown + 1 ? 'glide' : 'fade';   // going back plays that step again from its start
  if (how === 'redo') how = STEPS[i].dice ? 'end' : 'glide';   // new dice just change the faces; a new winner replays
  if (REDUCED) how = 'hold';
  shown = i;
  const tl = ANIM.TIMELINES[STEPS[i].tl](state.dice, { winner: state.winner });
  const start = () => {
    player = new ANIM.Player(table, svg, tl, state.dice, () => {},
      { start: how === 'fade' ? 'snap' : how === 'hold' ? 'end' : how, snap: how === 'hold', loop: false, onEnd: controls });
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
  list: '<svg viewBox="0 0 16 16" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3.5" r="1.6"/><circle cx="3" cy="8" r="1.6"/><circle cx="3" cy="12.5" r="1.6"/><rect x="6.5" y="2.7" width="8" height="1.6" rx=".8"/><rect x="6.5" y="7.2" width="8" height="1.6" rx=".8"/><rect x="6.5" y="11.7" width="8" height="1.6" rx=".8"/></g></svg>',
  step: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2" width="11" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="5" y="5" width="6" height="1.6" rx=".8" fill="currentColor"/><rect x="5" y="8.2" width="4" height="1.6" rx=".8" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 11 11"><path d="M1.5 0V1.577A5.25 5.25 0 1 1 .054 6.002H1.575A3.75 3.75 0 1 0 2.25 3H4.5V4.5H1.5A1.5 1.5 0 0 1 .004 3.113L0 3V0H1.5Z" fill="currentColor"/></svg><span>Replay</span>',
};
function controls() {
  const b = $('#pp'), kind = !player ? 'play' : player.playing ? 'pause' : player.atEnd() ? 'replay' : 'play';
  b.innerHTML = ICONS[kind];
  b.classList.toggle('word', kind === 'replay');
  b.setAttribute('aria-label', { pause: 'Pause', play: 'Play', replay: 'Play again' }[kind]);
}
$('#pp').addEventListener('click', () => {
  if (!player) return;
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
      <button data-act="total" data-arg="-1" aria-label="Lower" ${total() === 3 ? 'disabled' : ''}>−</button><output aria-live="polite">${total()}</output>
      <button data-act="total" data-arg="1" aria-label="Higher" ${total() === 18 ? 'disabled' : ''}>+</button></div></div>`;
  // the roll as three little dice (a loose heap, tipped a little), then where the count lands, the seat in red
  if (tl === 'wall') return `<div class="roll"><span class="mini-dice" aria-hidden="true">${state.dice.map(d => `<span class="die sm">${TABLE.diePips(d)}</span>`).join('')}</span>
    <span class="roll-t">${total()} lands on <span class="seat">${lands}</span></span></div>`;
  if (tl === 'next')
    return `<div class="choose who"><span class="clbl">Who won?</span><div class="chips">${WINNERS.map(([k, l], j) =>
      `<button class="chip ${k === state.winner ? 'on' : ''}" data-act="winner" data-arg="${j}" aria-pressed="${k === state.winner}">${l}</button>`).join('')}</div></div>`;
  return '';
}

/* ═════════ render ═════════ */
// a step's words and its inputs; on the next hand, who won comes first
const say = (i, again = false) => STEPS[i].winner
  ? `${extra(i)}<p class="after">${STEPS[i].byWinner?.[state.winner] ?? STEPS[i].text}</p>` +
    (again ? '<button class="btn again" data-act="newHand">Start the next hand</button>' : '')
  : `<p>${stepText(i)}</p>${STEPS[i].note ? `<p class="aside"><b>Note:</b> ${STEPS[i].note}</p>` : ''}${extra(i)}` +
    (again ? '<button class="next-step" data-act="next">Next step</button>' : '');   // in the step list: on to the next step
// a step's words, as they read in this hand (after the first, some steps already know who deals)
function stepText(i) {
  const st = STEPS[i];
  return state.hand > 1 && st.later ? st.later[state.prev === 'other' ? 'new' : 'same'] : st.text;
}
// from the second hand on: which hand it is, and who's dealing after the last one
// as in Figma's Setup / Hand note: the dealer icon, then which hand and who deals (a second, grey line when it's someone new)
const DEALER_ICON = '<svg viewBox="-1.5 -.5 24 24" aria-hidden="true"><path fill="currentColor" d="M9 0C12.31 0 15 2.69 15 6C15 8.5 13.47 10.65 11.29 11.55L11.29 9.87C12.61 9.09 13.5 7.65 13.5 6C13.5 3.51 11.49 1.5 9 1.5C6.51 1.5 4.5 3.51 4.5 6C4.5 7.68 5.42 9.15 6.79 9.92L6.79 12.32C3.79 13.21 1.59 15.87 1.5 19.02L1.5 19.22V22.5H0V19.22C0 15.5 2.41 12.32 5.79 11.07C4.11 10.01 3 8.13 3 6C3 2.69 5.69 0 9 0ZM18.75 11.31V15.32C18.75 16.49 18.15 17.53 17.25 17.91L17.25 20.27L21 20.29L21 21.79L17.25 21.77L17.25 21.79H15.75L15.75 21.77L12 21.75L12 20.25L15.75 20.27L15.75 17.91C14.89 17.55 14.3 16.58 14.25 15.47L14.25 15.32V11.31H18.75ZM9 20.25C9.41 20.25 9.75 20.59 9.75 21C9.75 21.41 9.41 21.75 9 21.75C8.59 21.75 8.25 21.41 8.25 21C8.25 20.59 8.59 20.25 9 20.25ZM9 17.25C9.41 17.25 9.75 17.59 9.75 18C9.75 18.41 9.41 18.75 9 18.75C8.59 18.75 8.25 18.41 8.25 18C8.25 17.59 8.59 17.25 9 17.25ZM17.25 12.81H15.75V15.32C15.75 15.96 16.05 16.43 16.37 16.54L16.44 16.55L16.5 16.56C16.84 16.56 17.2 16.1 17.25 15.45L17.25 15.32V12.81ZM11.25 13.5V16.5L9 15.37L6.75 16.5V13.5L9 14.62L11.25 13.5Z"/></svg>';
const handNote = () => state.hand > 1 ? `<div class="hand-note${state.prev === 'other' ? ' new' : ''}">${DEALER_ICON}<p><b>Hand ${state.hand} — ${state.prev === 'other'
  ? 'New dealer</b><br>The player who sat on the last dealer’s right is now East' : 'Same dealer</b>'}</p></div>` : '';

function render() {
  const { step, view } = state, st = STEPS[step];

  // the floating toggle: all steps or one at a time, the current one filled
  document.querySelectorAll('#fab button').forEach((b, v) => {
    if (!b.firstChild) b.innerHTML = v === 0 ? ICONS.list : ICONS.step;
    b.setAttribute('aria-pressed', v === view);
  });
  $('.panel').classList.toggle('stepview', view === 1);
  $('#timeline').hidden = view !== 0;
  $('#detail').hidden = view !== 1;

  // timeline: titles only, except the selected step. The rows are built once and then only updated,
  // so the selected one can open (and the last one close) smoothly
  const tl = $('#timeline');
  if (!tl.firstChild) tl.innerHTML = `<div class="note-slot"></div><ol class="tl">${STEPS.map((s, i) => `
    <li class="vrow"><button class="pick" data-act="pick" data-arg="${i}"><span class="dot">${i + 1}</span><b>${s.t}</b></button>
      <div class="full"><div></div></div></li>`).join('')}</ol>`;
  tl.querySelector('.note-slot').innerHTML = handNote();
  tl.querySelectorAll('.vrow').forEach((row, i) => {
    const on = i === step, full = row.querySelector('.full');
    row.classList.toggle('on', on);
    if (on) { row.setAttribute('aria-current', 'step'); full.firstChild.innerHTML = say(i, true); }
    else row.removeAttribute('aria-current');
    full.inert = !on;
  });
  // keep the whole open step in view (Next step included, clear of the floating view switch) once it has finished
  // opening: measured as it settles, so a card that's still growing isn't taken for its final size
  // (scrolled by hand, up and down only: scrollIntoView could also push the panel sideways on iPhone)
  if (view === 0) {
    const row = tl.querySelector('.vrow.on');
    const show = () => {   // (it only scrolls when it needs to)
      if (!row || !row.classList.contains('on')) return;
      // the first step (as a new hand starts): right back to the top of the list, the hand note above it included
      if (state.step === 0) { if (tl.scrollTop > 0) tl.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const top = row.getBoundingClientRect().top - tl.getBoundingClientRect().top + tl.scrollTop, bottom = top + row.offsetHeight + 88;   // 88: room for the floating switch
      // (its top kept below the list's faded top edge, 32 deep)
      if (top < tl.scrollTop + 32 && tl.scrollTop > 0) tl.scrollTo({ top: Math.max(0, top - 32), behavior: 'smooth' });
      else if (bottom > tl.scrollTop + tl.clientHeight) tl.scrollTo({ top: Math.min(top - 32, bottom - tl.clientHeight), behavior: 'smooth' });
      // (only when it has moved sideways: setting it at all would stop the smooth scroll above)
      if ($('.panel').scrollLeft) $('.panel').scrollLeft = 0;
      if (tl.scrollLeft) tl.scrollLeft = 0;
    };
    // watch the card while it opens: each time it grows, check again once it has held still a moment
    if (row) {
      let t = 0;
      const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(show, 80); });
      ro.observe(row);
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
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  act(el.dataset.act, el.dataset.arg === undefined ? undefined : +el.dataset.arg);
});
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea') || $('.app').classList.contains('start')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); act('next'); }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && state.step > 0) { e.preventDefault(); act('prev'); }
});

/* ═════════ the starting screen ═════════
   The tiles lie face up in a heap, flip face down, and then hands keep mixing them, pushing groups of tiles about
   without any ever sliding over another, as in Mahjong Coach (js/shuffle.js). Get started: the last mix is the first step's heap, the picture shrinks back to its place with the
   tiles in it, the steps come up underneath, and the wall gets built. */
const MIXES = [3, 11, 5, 13, 9, 7];   // 7: the heap the first step starts from
// the starting heap a little looser than the first step's, so the hands have room to push tiles about (packed as
// tight, most pushes jam, and working them out takes too long on a phone)
const SPREAD = 1.15;
let mixing = null, flipping = [];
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
  svg.classList.add('fade'); mix(true, !REDUCED);
  requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.remove('fade')));
  if (REDUCED) return;
  flipping = [
    setTimeout(() => { svg.classList.add('flipping'); svg.classList.remove('faceup'); }, 1400),
    // then hands mix them, pushing groups of tiles about without any ever sliding over another (js/shuffle.js)
    setTimeout(() => {
      svg.classList.remove('flipping'); svg.classList.add('pushing');
      const { E, T } = TABLE.parts, pieces = table.pieces(MIXES[0], SPREAD);
      mixing = pushShuffle(pieces, (p, at) => table.movePiece(p, at), [E[0] * T, E[1] * T], 10);
    }, 3600),
  ];
}
$('#go').addEventListener('click', () => {
  flipping.forEach(clearTimeout); if (mixing) mixing.stop(); mixing = null;
  svg.classList.remove('faceup', 'flipping', 'pushing');
  state.step = 0; state.view = 0; save(); render();
  $('.app').classList.remove('start');
  picture(0, 'glide');   // the tiles glide into the first step's heap as the picture settles, then the wall gets built
  $('#timeline').scrollTop = 0;
});

render();
intro();
