/* Playing without the flower tiles (Settings): 136 tiles, so the walls are 17 long, and no flowers to swap.
   Loaded between the steps (content.js) and the app (app.js), so the app starts with the right steps. Kept on this device. */
const FLOWERS_KEY = 'mahjong-setup:flowers', ALL_STEPS = [...STEPS];
window.NO_FLOWERS = (() => { try { return localStorage.getItem(FLOWERS_KEY) === 'off'; } catch (e) { return false; } })();
function setSteps() {
  const short = (s) => ({ ...s, s: s.s.replace('18', '17'), text: s.text.replace('18 tiles long', '17 tiles long') });
  STEPS.splice(0, STEPS.length, ...(window.NO_FLOWERS ? ALL_STEPS.filter((s) => s.tl !== 'flowers').map(short) : ALL_STEPS));
}
if (window.NO_FLOWERS) setSteps();
// changed in Settings: the step list is written again, and the open step's picture plays with the right tiles
function playFlowers(on) {
  if (on !== window.NO_FLOWERS) return;
  const open = STEPS[state.step].tl;
  window.NO_FLOWERS = !on;
  try { localStorage.setItem(FLOWERS_KEY, on ? 'on' : 'off'); } catch (e) { /* (not kept) */ }
  setSteps(); last = STEPS.length - 1;
  const i = STEPS.findIndex((s) => s.tl === open);
  state.step = i < 0 ? STEPS.findIndex((s) => s.tl === 'start') : i;   // (on Swap flowers, which is gone: on to the one after it)
  document.querySelector('#timeline .tl')?.remove(); document.querySelector('#dev-open')?.remove();
  save(); render();
  if (!starting()) picture(state.step, 'glide');
}
