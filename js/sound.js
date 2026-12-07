// Tile sounds, made with the Web Audio API (no audio files), shared with Mahjong Coach (its js/sound.js): a clack is
// a very short burst of filtered noise (the knock) plus a quick high ping (the tile's ring), a little different each time.

let ctx = null;
let enabled = false;   // (until table3d.js applies the Sound switch, which starts on)

// On a website the audio can only be started by a tap (unlock). The iPhone app lets it start at once (Capacitor allows
// sound without a tap), so the landing screen's tiles are heard there from the start.
const APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
export function setSoundEnabled(on, tapped = false) { enabled = on; if (on && (ctx || APP || tapped)) unlock(); }   // (tapped: turned on by a tap, which may start it)   // (turned on with a tap: that tap lets sound play at once)

// In the iPhone app, pressing a volume button means "I want to hear it" (like Instagram): its native side calls
// volumePressed (ios/App/App/SceneDelegate.swift), and from then on the sound plays as "playback", which the
// silent switch doesn't mute, until the switch is flipped to silent again: then it's quiet ("ambient") once more
// (ringerSilenced, also called from SceneDelegate.swift). (The website is never told: it stays "ambient".)
let session = "ambient";
function useSession(type) {
  if (session === type) return false;
  session = type;
  try { if (navigator.audioSession) navigator.audioSession.type = session; } catch { /* (older iOS) */ }
  if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});   // (a change of session can pause the audio)
  return true;
}
window.volumePressed = () => useSession("playback");
window.ringerSilenced = () => useSession("ambient");

// Phones only let a page start sound during a tap, and the first clack plays later (mid-animation). So the
// audio is switched on at the first tap anywhere, with a silent blip. On iPhone it plays as "ambient" sound: quiet
// when the phone's ring/silent switch is on silent, and mixed in with any music rather than stopping it. The
// in-game Sound switch turns it off altogether.
// (An iPhone keeps audio that was started before any tap muted for good, so it's only started here, from a tap.)
let swapping = false;
function unlock() {
  if (!enabled) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = session;
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.fresh = swapping;
      // stopped by the phone (a call, Siri, another app's sound, a change of session): the next tap starts it again
      // (and once it's playing, it may be replaced again later)
      ctx.onstatechange = function () { if (this.state === "running") this.fresh = false; else if (this === ctx && this.state !== "closed") listen(); };
    }
    if (ctx.state !== "running") {
      const was = ctx;
      was.resume().catch(() => {});
      // In the app, audio that won't start again is replaced with new audio (the recordings already loaded are kept:
      // they work in any). (Not on a website: there, new audio is only allowed during a tap, and this is just after one.)
      // (Once per tap: the new audio isn't replaced in turn.)
      if (APP && !was.fresh) setTimeout(() => { if (ctx === was && was.state !== "running" && enabled) { try { was.close(); } catch { /* */ } ctx = null; swapping = true; unlock(); swapping = false; } }, 500);
    }
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = b; src.connect(ctx.destination); src.start(0);
    loadAll();
  } catch { /* no audio on this device */ }
  if (ctx && ctx.state === "running") ["touchend", "click", "keydown"].forEach((e) => removeEventListener(e, unlock, true));
}
const listen = () => ["touchend", "click", "keydown"].forEach((e) => addEventListener(e, unlock, true));
listen();
// back from the background (or a call): the phone may have stopped the audio, so the next tap starts it again
document.addEventListener("visibilitychange", () => { if (!document.hidden && ctx && ctx.state !== "running") listen(); });

function audio() {
  if (!enabled || !ctx) return null;   // (not until the first tap)
  try {
    if (ctx.state !== "running") ctx.resume().catch(() => {});   // (suspended, or interrupted by a call or the phone sleeping)
    return ctx;
  } catch { return null; }
}

let noise = null;
function noiseBuffer(a) {
  if (noise) return noise;
  noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.05), a.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  return noise;
}

/* One tile knocking another. `at` = seconds from now, `vol` 0–1. */
export function clack(at = 0, vol = 0.5) {
  const a = audio();
  if (!a) return;
  played++;
  const t = a.currentTime + at;
  const out = a.createGain();
  out.gain.value = vol * 0.35;
  out.connect(a.destination);

  const knock = a.createBufferSource();
  knock.buffer = noiseBuffer(a);
  knock.playbackRate.value = 0.8 + Math.random() * 0.5;
  const band = a.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 2200 + Math.random() * 1600;
  band.Q.value = 3;
  knock.connect(band).connect(out);
  knock.start(t);

  const ping = a.createOscillator();
  ping.type = "triangle";
  ping.frequency.value = 2600 + Math.random() * 1400;
  const pg = a.createGain();
  pg.gain.setValueAtTime(0.25, t);
  pg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  ping.connect(pg).connect(out);
  ping.start(t);
  ping.stop(t + 0.05);
}

/* The rattle of many tiles being mixed: `count` clacks spread over `seconds`, louder in the middle. */
export function shuffleRattle(seconds = 1, count = 40) {
  for (let i = 0; i < count; i++) {
    const p = Math.random();
    clack(p * seconds, 0.25 + Math.sin(p * Math.PI) * 0.45 * Math.random());
  }
}

/* ── Real recordings (T-STUDIO's mahjong sound pack: commercial use allowed, the files themselves not to be passed on) ──
   tile(): one tile set down. die(): one knock of a die, cut from recordings of real dice. rub(): one clack of the tiles being mixed, cut from a recording of real mixing, so the
   mixing can be played as fast or as slow as the tiles on screen are moving (each call is one clack). */
let base = "sfx/";
export function setSoundFiles(path) { base = path; }
const TILES = ["mahjong_tile_1", "mahjong_tile_2", "mahjong_tile_3", "mahjong_tile_4"], MIX = "shuffle_the_mahjong_tiles", DICE = ["roll_two_dice_1", "roll_two_dice_2", "roll_two_dice_3"],
  FEW = ["place_mahjong_tiles_A_few_tiles_1", "place_mahjong_tiles_A_few_tiles_2"];
const bufs = {}, asked = {};
function loadAll() {
  const a = audio(); if (!a) return;
  for (const name of [...TILES, MIX, ...DICE, ...FEW]) {
    if (asked[name]) continue;
    asked[name] = true;
    fetch(base + name + ".mp3").then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => a.decodeAudioData(b, ok, no))).then((buf) => {
      const d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.02) i++;
      buf.lead = Math.max(0, i / buf.sampleRate - 0.005);   // (its quiet start, skipped)
      if (name === MIX || DICE.includes(name) || FEW.includes(name)) buf.clacks = clacksIn(buf);
      bufs[name] = buf;
    }).catch(() => { asked[name] = false; });
  }
}
// where each clack starts in a recording: a sudden jump in loudness (5 ms at a time)
function clacksIn(buf) {
  const d = buf.getChannelData(0), hop = Math.floor(buf.sampleRate * 0.005), env = [], on = [];
  for (let i = 0; i + hop <= d.length; i += hop) { let m = 0; for (let j = i; j < i + hop; j++) { const x = Math.abs(d[j]); if (x > m) m = x; } env.push(m); }
  for (let k = 2, last = -9; k < env.length; k++) if (env[k] > 0.04 && env[k] > (env[k - 1] + env[k - 2]) * 0.8 && k - last >= 5) { on.push(k * hop / buf.sampleRate); last = k; }
  return on.map((t, i) => [Math.max(0, t - 0.003), Math.min(0.16, (on[i + 1] || buf.duration) - t + 0.06)]);   // (from, how long)
}
let played = 0;
function play(buf, from, len, vol, rate = 1) {
  const a = audio(); if (!a || !buf) return;
  played++;
  const t = a.currentTime + 0.005, s = a.createBufferSource(), g = a.createGain();
  s.buffer = buf; s.playbackRate.value = rate;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.002);
  if (len) { g.gain.setValueAtTime(vol, t + Math.max(0.004, len - 0.03)); g.gain.linearRampToValueAtTime(0, t + len); }
  s.connect(g).connect(a.destination); s.start(t, from, len ? len + 0.01 : undefined);
}
/* A tile set down. Never quite the same twice: one of the four single-tile recordings or one of the clacks cut from
   the recordings of a few tiles being put down, not the one just played, each a little higher or
   lower and louder or softer */
let lastTile = "";
export function tile(vol = 0.5) {
  const pool = [];
  for (const n of TILES) if (bufs[n]) pool.push([n, bufs[n], bufs[n].lead, 0]);
  for (const n of FEW) if (bufs[n]) bufs[n].clacks.forEach(([from, len], i) => pool.push([n + i, bufs[n], from, len]));
  if (!pool.length) return clack(0, vol);   // (until the recordings have loaded)
  let pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick[0] === lastTile && pool.length > 1) pick = pool[(pool.indexOf(pick) + 1) % pool.length];
  lastTile = pick[0];
  play(pick[1], pick[2], pick[3], vol * (0.85 + Math.random() * 0.3), 0.9 + Math.random() * 0.2);
}
export function rub(vol = 0.5) {
  const buf = bufs[MIX]; if (!buf || !buf.clacks.length) return;
  const [from, len] = buf.clacks[Math.floor(Math.random() * buf.clacks.length)];
  play(buf, from, len, vol, 0.95 + Math.random() * 0.1);
}
export function die(vol = 0.5) {
  const buf = bufs[DICE[Math.floor(Math.random() * DICE.length)]];
  if (!buf || !buf.clacks.length) return tile(vol * 0.7);
  const [from, len] = buf.clacks[Math.floor(Math.random() * buf.clacks.length)];
  play(buf, from, len, vol, 0.95 + Math.random() * 0.1);
}

// what the sound is doing, for checking on a phone (the preview's ?sound readout)
export const soundState = () => ({ on: enabled, ctx: ctx ? ctx.state : "none", session: navigator.audioSession ? navigator.audioSession.type : "n/a", loaded: Object.keys(bufs).length, played });
// (the preview's ?sound readout can try other kinds of audio session, to find what a phone needs)
export function trySession(type) { session = type; try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* (n/a) */ } unlock(); }
