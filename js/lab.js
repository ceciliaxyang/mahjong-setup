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

  // a second switch: how things move (Natural + walls is the app's: table.js glide, wallHint)
  const MKEY = 'mahjong-setup-lab-motion', svg = document.getElementById('table');
  const MOTIONS = { current: false, natural: true, walls: 'walls' };
  let mode = localStorage.getItem(MKEY); if (!(mode in MOTIONS)) mode = 'walls';   // (the app's)
  const motion = document.createElement('div');
  motion.className = 'lab lab-motion'; motion.setAttribute('role', 'group'); motion.setAttribute('aria-label', 'Motion');
  motion.innerHTML = '<span>Motion</span><button data-m="current">Current</button><button data-m="natural">Natural</button><button data-m="walls">Natural + walls</button>';
  app.appendChild(motion);
  const applyMotion = () => {
    table.natural = MOTIONS[mode]; svg.classList.toggle('nat', !!MOTIONS[mode]);
    motion.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
  };
  motion.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    mode = b.dataset.m; localStorage.setItem(MKEY, mode); applyMotion();
    if (typeof shown === 'number' && shown !== null) picture(shown, 'fade');   // play this step again, the new way
  });
  applyMotion();

  // a third: hands (table.js reachFor), a player's hand reaching in for the tiles they take, dealing and in play
  const HKEY = 'mahjong-setup-lab-hands';
  let hands = localStorage.getItem(HKEY) === 'on';   // (off unless switched on: paused, the drawings weren't working)
  const hbar = document.createElement('div');
  hbar.className = 'lab lab-hands'; hbar.setAttribute('role', 'group'); hbar.setAttribute('aria-label', 'Hands');
  hbar.innerHTML = '<span>Hands</span><button data-h="off">Off</button><button data-h="on">On</button>';
  app.appendChild(hbar);
  const applyHands = () => {
    table.reach = hands;
    hbar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.h === 'on') === hands));
  };
  hbar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    hands = b.dataset.h === 'on'; localStorage.setItem(HKEY, hands ? 'on' : 'off'); applyHands();
    if (typeof shown === 'number' && shown !== null) picture(shown, 'fade');
  });
  applyHands();

  // a fourth: the tiles' material (table.js setMaterial): as they are, translucent stone, or jade resin, which also
  // turns the page the blush of its app icon
  const TKEY = 'mahjong-setup-lab-material', MATS = { current: null, stone: 'stone', resin: 'resin' };
  let mat = localStorage.getItem(TKEY); if (!(mat in MATS)) mat = 'current';
  const tbar = document.createElement('div');
  tbar.className = 'lab lab-material'; tbar.setAttribute('role', 'group'); tbar.setAttribute('aria-label', 'Tiles');
  tbar.innerHTML = '<span>Tiles</span><button data-t="current">Current</button><button data-t="stone">Translucent stone</button><button data-t="resin">Jade resin</button>';
  app.appendChild(tbar);
  const applyMat = () => {
    TABLE.setMaterial(MATS[mat]);
    const root = document.documentElement.style;
    if (mat === 'resin') { root.setProperty('--beige', '#f3ece6'); root.setProperty('--bg', '#f3ece6'); }
    else { root.removeProperty('--beige'); root.removeProperty('--bg'); }
    tbar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === mat));
  };
  tbar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    mat = b.dataset.t; localStorage.setItem(TKEY, mat); applyMat();
    if (typeof shown === 'number' && shown !== null) picture(shown, 'fade');
    else if (typeof intro === 'function' && document.querySelector('.app.start')) location.reload();   // (the starting screen: drawn once, so start it again)
  });
  applyMat();
})();
