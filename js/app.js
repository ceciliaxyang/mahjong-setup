/* Mahjong Setup: the table picture on top, the steps below in one of two views:
   the timeline (every step down a line; the selected one opens to its instruction) or step by step (one at a time,
   with Back and Next). Either way, selecting a step plays its animation. The picture is one table throughout:
   moving on a step carries on from where the last animation ended. */

const KEY = 'mahjong-setup:v3';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═════════ state ═════════ */
const state = { step: 0, view: 0, dice: [3, 5, 2], winner: 'you' };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(state, { step: saved.step || 0, view: saved.view || 0, dice: saved.dice || state.dice, winner: saved.winner || 'you' });
} catch (e) { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked: progress just isn't kept */ } };

const total = () => state.dice[0] + state.dice[1] + state.dice[2];
const breakSeat = () => (total() - 1) % 4;
const last = STEPS.length - 1;
const WINNERS = [['you', 'The dealer'], ['other', 'Another player'], ['draw', 'Nobody']];

const actions = {
  pick(i) { state.step = i; },
  view(v) { state.view = v; },
  next() { state.step = state.step < last ? state.step + 1 : 0; },   // after the next hand, build the wall again
  prev() { if (state.step > 0) state.step--; },
  die(k) { state.dice[k] = state.dice[k] % 6 + 1; },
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
    player = new ANIM.Player(table, svg, tl, state.dice, () => {},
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
  const { step, view } = state, st = STEPS[step];

  $('#tab-tl').setAttribute('aria-selected', view === 0);
  $('#tab-st').setAttribute('aria-selected', view === 1);
  $('#timeline').hidden = view !== 0;
  $('#detail').hidden = view !== 1;

  // timeline: titles only, except the selected step. The rows are built once and then only updated,
  // so the selected one can open (and the last one close) smoothly
  const tl = $('#timeline');
  if (!tl.firstChild) tl.innerHTML = `<ol class="tl">${STEPS.map((s, i) => `
    <li class="vrow"><button class="pick" data-act="pick" data-arg="${i}"><span class="dot">${i + 1}</span><b>${s.t}</b></button>
      <div class="full"><div></div></div></li>`).join('')}</ol>`;
  tl.querySelectorAll('.vrow').forEach((row, i) => {
    const on = i === step, full = row.querySelector('.full');
    row.classList.toggle('on', on);
    if (on) { row.setAttribute('aria-current', 'step'); full.firstChild.innerHTML = `<p>${STEPS[i].text}</p>${extra(i)}`; }
    else row.removeAttribute('aria-current');
    full.inert = !on;
  });
  // keep the open step in view once it has opened
  if (view === 0) setTimeout(() => tl.querySelector('.vrow.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 320);

  // step by step
  $('#detail').innerHTML = `
    <div class="d-top"><span>Step ${step + 1} of ${STEPS.length}</span></div>
    <h2>${st.t}</h2>
    <div class="say"><p>${st.text}</p>${extra(step)}</div>
    <div class="nav">
      <button class="btn light" data-act="prev" ${step === 0 ? 'disabled' : ''}>Back</button>
      <button class="btn" data-act="next">${step === last ? 'Next hand' : 'Next step'}</button>
    </div>`;
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  act(el.dataset.act, el.dataset.arg === undefined ? undefined : +el.dataset.arg);
});
document.addEventListener('keydown', e => {
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); act('next'); }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowUp') && state.step > 0) { e.preventDefault(); act('prev'); }
});

render();
// first visit: the wall gets built; coming back part-way: show where things stand
picture(state.step, state.step === 0 ? 'fade' : 'hold');
