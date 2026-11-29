/* The step-layout lab (cards.html): a switcher at the bottom of the screen between ways of laying out the steps.
   Kept on this device. Cards: the app as it is · Timeline: the app's timeline (a grey Up next over the next step) · Up next:
   the same, the next step also raised on a frosted card · Show next: a "Show next step" pill on the next step instead
   (css/cards.css). */
(() => {
  const KEY = 'mahjong-setup-lab', app = document.querySelector('.app');
  const LAYOUTS = [['cards', 'Cards'], ['timeline', 'Timeline'], ['upnext', 'Up next'], ['cta', 'Show next']];
  let pick = localStorage.getItem(KEY);
  if (pick === 'eyebrow') pick = 'timeline';   // (the old Eyebrow layout is the timeline now)
  if (!LAYOUTS.some(([k]) => k === pick)) pick = 'cards';
  const bar = document.createElement('div');
  bar.className = 'lab'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Step layout');
  bar.innerHTML = LAYOUTS.map(([k, l]) => `<button data-layout="${k}">${l}</button>`).join('');
  app.appendChild(bar);
  const apply = () => {
    app.classList.toggle('cards', pick === 'cards');
    app.classList.toggle('upnext', pick === 'upnext');
    app.classList.toggle('cta', pick === 'cta');
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === pick));
  };
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pick = b.dataset.layout; localStorage.setItem(KEY, pick); apply();
  });
  apply();

  // a second switch: how things move (natural motion is a trial: table.js glide, anim.js beat)
  const MKEY = 'mahjong-setup-lab-motion', svg = document.getElementById('table');
  let natural = localStorage.getItem(MKEY) === 'natural';
  const motion = document.createElement('div');
  motion.className = 'lab lab-motion'; motion.setAttribute('role', 'group'); motion.setAttribute('aria-label', 'Motion');
  motion.innerHTML = '<span>Motion</span><button data-m="current">Current</button><button data-m="natural">Natural</button>';
  app.appendChild(motion);
  const applyMotion = () => {
    table.natural = natural; svg.classList.toggle('nat', natural);
    motion.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.m === 'natural') === natural));
  };
  motion.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    natural = b.dataset.m === 'natural'; localStorage.setItem(MKEY, natural ? 'natural' : 'current'); applyMotion();
    if (typeof shown === 'number' && shown !== null) picture(shown, 'fade');   // play this step again, the new way
  });
  applyMotion();
})();
