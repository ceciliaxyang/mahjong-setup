/* Mahjong Setup: the table picture on top, the step summary below.
   Tapping a step slides the bottom half over to its detailed sub-steps. */

const LETTERS = 'abcdefgh';
const KEY = 'mahjong-setup:v1';

/* ═════════ state ═════════ */
const state = { step: 0, sub: 0, done: new Set(), open: false, dice: [3, 5, 2] };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) Object.assign(state, { step: saved.step, sub: saved.sub, done: new Set(saved.done), dice: saved.dice });
} catch (e) { /* start fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ step: state.step, sub: state.sub, done: [...state.done], dice: state.dice })); } catch (e) { /* storage blocked: progress just isn't kept */ } };

const total = () => state.dice[0] + state.dice[1] + state.dice[2];
const breakSeat = () => (total() - 1) % 4;
const subCount = i => STEPS[i].subs.length;
const atStart = () => state.step === 0 && state.sub === 0;
const atEnd = () => state.step === STEPS.length - 1 && state.sub === subCount(state.step) - 1;
const firstOpenStep = () => { const n = STEPS.findIndex((_, j) => !state.done.has(j)); return n < 0 ? STEPS.length - 1 : n; };

const actions = {
  open(i) { if (i !== state.step) { state.step = i; state.sub = 0; } state.open = true; },
  close() { state.open = false; },
  sub(k) { state.sub = k; },
  next() {
    if (state.sub < subCount(state.step) - 1) state.sub++;
    else {
      state.done.add(state.step);
      if (state.step < STEPS.length - 1) { state.step++; state.sub = 0; } else state.open = false;
    }
  },
  prev() {
    if (state.sub > 0) state.sub--;
    else if (state.step > 0) { state.step--; state.sub = subCount(state.step) - 1; }
  },
  toggle(i) {
    if (state.done.has(i)) return state.done.delete(i);
    state.done.add(i);
    if (i === state.step) { state.step = firstOpenStep(); state.sub = 0; }
  },
  die(k) { state.dice[k] = state.dice[k] % 6 + 1; },
  reset() { state.step = 0; state.sub = 0; state.done.clear(); state.open = false; },
};
function act(name, arg) { actions[name](arg); save(); render(); }

/* ═════════ live bits under some sub-steps ═════════ */
function extra(step, sub) {
  const whose = breakSeat() === 0 ? 'The dealer’s own' : SEATS[breakSeat()] + '’s';
  if (step === 4 && sub === 0)
    return `<div class="dice">${state.dice.map((d, k) => `<button class="die" data-act="die" data-arg="${k}" aria-label="Die ${k + 1}: ${d}. Tap to change">${TABLE.diePips(d)}</button>`).join('')}</div>
            <p class="hint">Tap the dice to match the roll</p>`;
  if (step === 4) return `<div class="callout"><div class="k">${total()} on the dice</div><div class="v">Lands on ${breakSeat() === 0 ? 'the dealer' : SEATS[breakSeat()]}</div></div>`;
  if (step === 5) return `<div class="callout"><div class="k">${total()} on the dice</div><div class="v">${whose} wall, ${total()} stacks from the right</div></div>`;
  return '';
}

/* ═════════ render ═════════ */
const $ = s => document.querySelector(s);
const table = new TABLE.TableView($('#table'));

function render() {
  const { step, sub, done, open } = state, st = STEPS[step];

  // where you are, over the picture
  $('#here').innerHTML = `<span class="n">${step + 1}</span><span class="t">${st.t}</span>` +
    (st.subs.length > 1 ? `<span class="of">${sub + 1} of ${st.subs.length}</span>` : '');
  table.render(step, sub, state.dice);

  // summary
  $('#summary').innerHTML = `
    <header class="sum-head">
      <div><h1>Mahjong setup</h1><p>${done.size === STEPS.length ? 'All set. Enjoy the game!' : `${done.size} of ${STEPS.length} done`}</p></div>
      ${done.size || step || sub ? '<button class="reset" data-act="reset">Start over</button>' : ''}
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

  // detail
  $('#detail').innerHTML = `
    <div class="d-top"><button class="back" data-act="close">‹ All steps</button><span>Step ${step + 1} of ${STEPS.length}</span></div>
    <h2>${st.t}</h2>
    ${st.note ? `<p class="note">${st.note}</p>` : ''}
    <ol class="subs">${st.subs.map((t, k) => `
      <li class="${k < sub ? 'past' : k === sub ? 'cur' : ''}" ${k === sub ? 'aria-current="step"' : ''}>
        <button class="l" data-act="sub" data-arg="${k}" aria-label="Go to ${LETTERS[k]}">${LETTERS[k]}</button>
        <div class="body"><p data-act="sub" data-arg="${k}">${t}</p>${k === sub ? extra(step, k) : ''}</div>
      </li>`).join('')}
    </ol>
    <div class="nav">
      <button class="btn light" data-act="prev" ${atStart() ? 'disabled' : ''}>Back</button>
      <button class="btn" data-act="next">${atEnd() ? 'Start playing' : sub === st.subs.length - 1 ? 'Next step' : 'Next'}</button>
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
  if (e.key === 'ArrowLeft' && !atStart()) act('prev');
  if (e.key === 'Escape') act('close');
});

render();
