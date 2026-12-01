// Screenshots of the site at each breakpoint, for reviewing layouts side by side (the Breakpoints page in Claude).
// Opens the site in headless Chrome at each screen size, in a fresh private window each time, and saves two pictures
// per size: the starting screen once its tiles have landed and turned over, and step 2 (Roll the dice) open after its
// animation, scrolled as the site leaves it (the open step brought up under the picture). Also writes sizes.json listing what was captured.
//
// Run:  node scripts/capture-breakpoints.mjs [out folder] [site url]
//   (defaults: ./breakpoints and https://ceciliayang.com/mahjong-setup/; use http://localhost:3100/ for local changes)
// Needs Google Chrome in /Applications and Node 22 or later (for its built-in WebSocket). Not part of the site or app.
//
// What it can't show: the iPhone's notch, home bar and Safari's own bars (headless Chrome has no safe areas), so
// those parts of the phone layouts are only checked on a real phone or in the iOS Simulator.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = process.argv[2] || 'breakpoints';
const SITE = process.argv[3] || 'https://ceciliayang.com/mahjong-setup/';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;

// [slug, name, group, width, height, pixel ratio, touch]
const SIZES = [
  ['iphone-se', 'iPhone SE', 'Phone upright', 375, 667, 2, true],
  ['iphone-17', 'iPhone 17', 'Phone upright', 402, 874, 2, true],
  ['iphone-17-pro-max', 'iPhone 17 Pro Max', 'Phone upright', 440, 956, 2, true],
  ['iphone-se-side', 'iPhone SE', 'Phone sideways', 667, 375, 2, true],
  ['iphone-17-side', 'iPhone 17', 'Phone sideways', 874, 402, 2, true],
  ['iphone-17-pro-max-side', 'iPhone 17 Pro Max', 'Phone sideways', 956, 440, 2, true],
  ['ipad-mini', 'iPad mini', 'iPad upright', 744, 1133, 2, true],
  ['ipad-air-11', 'iPad Air 11-inch', 'iPad upright', 820, 1180, 2, true],
  ['ipad-pro-13', 'iPad Pro 13-inch', 'iPad upright', 1032, 1376, 2, true],
  ['ipad-mini-side', 'iPad mini', 'iPad sideways', 1133, 744, 2, true],
  ['ipad-air-11-side', 'iPad Air 11-inch', 'iPad sideways', 1180, 820, 2, true],
  ['ipad-pro-13-side', 'iPad Pro 13-inch', 'iPad sideways', 1376, 1032, 2, true],
  ['laptop-13', 'Laptop, 13-inch', 'Desktop', 1280, 800, 2, false],
  ['laptop-15', 'Laptop, 15-inch', 'Desktop', 1440, 900, 2, false],
  ['desktop', 'Desktop monitor', 'Desktop', 1920, 1080, 1, false],
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT, { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), 'mj-bp-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    // the browser's own debugging connection
    let info;
    for (let i = 0; i < 50 && !info; i++) { try { info = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(200); } }
    if (!info) throw new Error('Chrome did not start');
    ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const waiting = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { const { res, rej } = waiting.get(m.id); waiting.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); } };
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const n = ++id; waiting.set(n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

    const shoot = async ([slug, name, group, w, h, dpr, touch]) => {
      const { browserContextId } = await send('Target.createBrowserContext');   // (a private window: nothing remembered from the last size)
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId);
      await s('Page.enable'); await s('Runtime.enable');
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: touch });
      if (touch) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      const run = expr => s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      const snap = async file => { const { data } = await s('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); writeFileSync(join(OUT, file), Buffer.from(data, 'base64')); };
      await s('Page.navigate', { url: SITE });
      // the starting screen: the tiles spill in, then turn over (about 6s in all)
      await sleep(9000);
      await snap(`${slug}-start.jpg`);
      // Get started, then step 2 open and its animation played through
      await run(`document.getElementById('go').click()`);
      await sleep(3000);
      await run(`act('pick', 1)`);
      // (until the picture has played through: the play control turns to Replay; at most 25s)
      for (let t = 0; t < 50; t++) { await sleep(500); const { result } = await run(`document.getElementById('pp').getAttribute('aria-label')`); if (t > 4 && result.value === 'Play again') break; }
      await sleep(1200);   // (and the site's own scroll, bringing the open step up under the picture, as a person sees it)
      await snap(`${slug}-step.jpg`);
      await send('Target.closeTarget', { targetId });
      await send('Target.disposeBrowserContext', { browserContextId });
      console.log(`  ${name} (${w} × ${h})`);
      return { slug, name, group, w, h };
    };
    // a few at a time
    const done = [];
    for (let i = 0; i < SIZES.length; i += 5) done.push(...await Promise.all(SIZES.slice(i, i + 5).map(shoot)));
    writeFileSync(join(OUT, 'sizes.json'), JSON.stringify({ site: SITE, captured: new Date().toISOString(), sizes: done }, null, 1));
    console.log(`Saved ${done.length * 2} screenshots in ${OUT}/`);
  } finally {
    try { ws && ws.close(); } catch {}
    chrome.kill();
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}
main().catch(e => { console.error(e.message); process.exit(1); });
