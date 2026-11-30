/* The step-layout lab (cards.html): switches at the bottom of the screen, kept on this device. Steps: Cards (the steps
   as cards) or Timeline (the app's timeline, a grey Up next over the next step) · Hands · Tiles: the tiles' material. */
(() => {
  const KEY = 'mahjong-setup-lab', app = document.querySelector('.app');
  const LAYOUTS = [['cards', 'Cards'], ['timeline', 'Timeline']];
  let pick = localStorage.getItem(KEY);
  if (pick === 'eyebrow') pick = 'timeline';   // (the old Eyebrow layout is the timeline now)
  if (!LAYOUTS.some(([k]) => k === pick)) pick = 'cards';
  const bar = document.createElement('div');
  bar.className = 'lab'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Step layout');
  bar.innerHTML = LAYOUTS.map(([k, l]) => `<button data-layout="${k}">${l}</button>`).join('');
  app.appendChild(bar);
  const apply = () => {
    app.classList.toggle('cards', pick === 'cards');
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === pick));
  };
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    pick = b.dataset.layout; localStorage.setItem(KEY, pick); apply();
  });
  apply();

  const svg = document.getElementById('table');

  // a second: hands (table.js reachFor), a player's hand reaching in for the tiles they take, dealing and in play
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

  // a third: the tiles' material (table.js setMaterial): as they are, translucent stone, or jade resin, which also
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
