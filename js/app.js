/* Mahjong Setup: the table picture on top, the step summary below.
   Tapping a step slides the bottom half over to that step's instruction, and the picture plays its animation.
   The picture is one table throughout: moving on a step carries on from where the last animation ended. */

const KEY = 'mahjong-setup:v2';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═════════ state ═════════ */
const state = { step: 0, done: new Set(), open: false, dice: [3, 5, 2], winner: 'you' };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(state, { step: saved.step, done: new Set(saved.done), dice: saved.dice, winner: saved.winner || 'you' });
} catch (e) { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ step: state.step, done: [...state.done], dice: state.dice, winner: state.winner })); } catch (e) { /* storage blocked: progress just isn't kept */ } };

const total = () => state.dice[0] + state.dice[1] + state.dice[2];
const breakSeat = () => (total() - 1) % 4;
const last = STEPS.length - 1;
const firstOpenStep = () => { const n = STEPS.findIndex((_, j) => !state.done.has(j)); return n < 0 ? last : n; };
const WINNERS = [['you', 'The dealer'], ['other', 'Another player'], ['draw', 'Nobody']];

const actions = {
  open(i) { state.step = i; state.open = true; },
  close() { state.open = false; },
  next() {
    state.done.add(state.step);
    if (state.step < last) state.step++;
    else { state.step = 0; state.done.clear(); }   // the next hand starts with building the wall again
  },
  prev() { if (state.step > 0) state.step--; },
  toggle(i) {
    if (state.done.has(i)) return state.done.delete(i);
    state.done.add(i);
    if (i === state.step) state.step = firstOpenStep();
  },
  die(k) { state.dice[k] = state.dice[k] % 6 + 1; },
  winner(k) { state.winner = WINNERS[k][0]; },
  reset() { state.step = 0; state.done.clear(); state.open = false; },
};
function act(name, arg) {
  const before = { step: state.step, dice: total(), winner: state.winner };
  actions[name](arg); save(); render();
  if (state.step !== before.step) picture(state.step);
  else if (total() !== before.dice || state.winner !== before.winner) picture(state.step, 'redo');
}

/* ═════════ the picture ═════════
   Only one animation ever runs (more than one at a time is too much for the Claude iPhone app).
   Next step: glide on from the last picture and play. One step back: glide back to that step's last picture and hold.
   Any longer jump, or replaying: a quick fade, then play from the start ('hold': fade to the last picture instead). */
const $ = s => document.querySelector(s);
const svg = $('#table');
const table = new TABLE.TableView(svg);
let player = null, shown = null, fading = null;

function picture(i, how) {
  clearTimeout(fading); fading = null;
  if (player) player.pause();
  if (!how) how = shown === null ? 'fade' : i === shown + 1 ? 'glide' : i === shown - 1 ? 'end' : 'fade';
  if (how === 'redo') how = STEPS[i].dice ? 'end' : 'glide';   // new dice just change the faces; a new winner replays
  if (REDUCED) how = 'hold';
  shown = i;
  const tl = ANIM.TIMELINES[STEPS[i].tl](state.dice, { winner: state.winner });
  const start = () => {
    player = new ANIM.Player(table, svg, tl, state.dice, (m, mo) => { $('#cap').textContent = mo.cap; },
      { start: how === 'fade' ? 'snap' : how === 'hold' ? 'end' : how, snap: how === 'hold', loop: false, onEnd: controls });
    if (how === 'glide' || how === 'fade') player.play();
    controls();
  };
  if (how !== 'fade' && how !== 'hold') return start();
  svg.classList.add('fade');
  fading = setTimeout(() => { fading = null; start(); svg.getBoundingClientRect(); svg.classList.remove('fade'); }, 200);
}

const ICONS = {
  pause: '<svg viewBox="0 0 12 12"><rect x="2" y="1.5" width="2.8" height="9" rx=".8" fill="currentColor"/><rect x="7.2" y="1.5" width="2.8" height="9" rx=".8" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 12 12"><path d="M2.5 1.2v9.6L10.6 6z" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 12 12"><path d="M2.2 6a3.8 3.8 0 1 0 1.2-2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M2.6.9v2.8h2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function controls() {
  const b = $('#pp'), kind = !player ? 'play' : player.playing ? 'pause' : player.atEnd() ? 'replay' : 'play';
  b.innerHTML = ICONS[kind];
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
  const whose = breakSeat() === 0 ? 'The dealer’s' : SEATS[breakSeat()] + '’s';
  const tl = STEPS[i].tl;
  if (tl === 'roll')
    return `<div class="dice">${state.dice.map((d, k) => `<button class="die" data-act="die" data-arg="${k}" aria-label="Die ${k + 1}: ${d}. Tap to change">${TABLE.diePips(d)}</button>`).join('')}</div>
            <p class="hint">Tap the dice to match the roll: ${total()}</p>`;
  if (tl === 'wall') return `<div class="callout"><div class="k">${total()} on the dice</div><div class="v">Lands on ${lands}</div></div>`;
  if (tl === 'split') return `<div class="callout"><div class="k">${total()} on the dice</div><div class="v">${whose} wall, ${total()} stacks from the right</div></div>`;
  if (tl === 'next')
    return `<div class="choose"><span class="clbl">Who won?</span><div class="chips">${WINNERS.map(([k, l], j) =>
      `<button class="chip ${k === state.winner ? 'on' : ''}" data-act="winner" data-arg="${j}" aria-pressed="${k === state.winner}">${l}</button>`).join('')}</div></div>`;
  return '';
}

/* ═════════ render ═════════ */
function render() {
  const { step, done, open } = state, st = STEPS[step];

  // where the dealer is, over the picture
  $('#here .n').textContent = step + 1;
  $('#here .t').textContent = st.t;

  // summary
  $('#summary').innerHTML = `
    <header class="sum-head">
      <div><h1>Mahjong setup</h1><p>${done.size === STEPS.length ? 'All set. Enjoy the game!' : `${done.size} of ${STEPS.length} done`}</p></div>
      ${done.size || step ? '<button class="reset" data-act="reset">Start over</button>' : ''}
    </header>
    <ol class="steps">${STEPS.map((s, i) => `
      <li class="row ${done.has(i) ? 'done' : ''} ${i === step ? 'cur' : ''}">
        <button class="open" data-act="open" data-arg="${i}">
          <span class="num">${i + 1}</span>
          <span class="rt"><b>${s.t}</b><span>${s.s}</span></span>
        </button>
        <button class="check" data-act="toggle" data-arg="${i}" role="checkbox" aria-checked="${done.has(i)}" aria-label="${s.t} done"></button>
      </li>`).join('')}
    </ol>`;

  // detail: one instruction per step
  $('#detail').innerHTML = `
    <div class="d-top"><button class="back" data-act="close">‹ All steps</button><span>Step ${step + 1} of ${STEPS.length}</span></div>
    <h2>${st.t}</h2>
    <div class="say"><p>${st.text}</p>${extra(step)}</div>
    <div class="nav">
      <button class="btn light" data-act="prev" ${step === 0 ? 'disabled' : ''}>Back</button>
      <button class="btn" data-act="next">${step === last ? 'Next hand' : 'Next step'}</button>
    </div>`;

  $('#slider').classList.toggle('show-detail', open);
  $('.panel').scrollLeft = 0;   // focus moves must never scroll the panes sideways
  $('#summary').inert = open;
  $('#detail').inert = !open;
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  act(el.dataset.act, el.dataset.arg === undefined ? undefined : +el.dataset.arg);
});
document.addEventListener('keydown', e => {
  if (!state.open || e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowRight') act('next');
  if (e.key === 'ArrowLeft' && state.step > 0) act('prev');
  if (e.key === 'Escape') act('close');
});

render();
// first visit: the wall gets built; coming back part-way: show where things stand
picture(state.step, state.step === 0 && !state.done.size ? 'fade' : 'hold');
