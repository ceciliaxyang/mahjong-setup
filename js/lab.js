/* The step-layout lab (cards.html): a switcher at the bottom of the screen between ways of laying out the steps.
   Kept on this device. Cards: the app as it is · Timeline: the developer setting's timeline · Up next: the timeline
   with no Next step button, the step after the open one raised and labelled instead · Eyebrow: the same, the label
   alone · Show next: a "Show next step" pill on the next step instead (css/cards.css). */
(() => {
  const KEY = 'mahjong-setup-lab', app = document.querySelector('.app');
  const LAYOUTS = [['cards', 'Cards'], ['timeline', 'Timeline'], ['upnext', 'Up next'], ['eyebrow', 'Eyebrow'], ['cta', 'Show next']];
  let pick = localStorage.getItem(KEY);
  if (!LAYOUTS.some(([k]) => k === pick)) pick = 'cards';
  const bar = document.createElement('div');
  bar.className = 'lab'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Step layout');
  bar.innerHTML = LAYOUTS.map(([k, l]) => `<button data-layout="${k}">${l}</button>`).join('');
  app.appendChild(bar);
  const apply = () => {
    app.classList.toggle('cards', pick === 'cards');
    app.classList.toggle('upnext', pick === 'upnext');
    app.classList.toggle('eyebrow', pick === 'eyebrow');
    app.classList.toggle('cta', pick === 'cta');
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === pick));
  };
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pick = b.dataset.layout; localStorage.setItem(KEY, pick); apply();
  });
  apply();
})();
