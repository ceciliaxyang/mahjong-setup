// Re-renders the link preview (design/og/export.html) in headless Chrome: writes og-heap.jpg and og-loop.mp4 into the
// site's top folder. Run from anywhere:  node scripts/export-og.mjs   (--stills skips the video)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SAVES = new Set(['og-heap.jpg', 'og-loop.mp4']), PORT = 3131, DEBUG = 9344;
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the site's files, plus PUT /__save/<name> for the two preview files
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'PUT' && path.startsWith('/__save/')) {
    const name = path.slice(8);
    if (!SAVES.has(name)) { res.writeHead(403).end(); return; }
    const parts = []; req.on('data', (c) => parts.push(c));
    req.on('end', () => { writeFileSync(join(ROOT, name), Buffer.concat(parts)); console.log(`saved ${name}`); res.end('ok'); });
    return;
  }
  const file = join(ROOT, normalize(path));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const profile = mkdtempSync(join(tmpdir(), 'mj-og-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--no-first-run', '--enable-gpu', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' });
let ws, last = '';
try {
  let info; for (let i = 0; i < 50 && !info; i++) { try { info = await (await fetch(`http://127.0.0.1:${DEBUG}/json/version`)).json(); } catch { await sleep(200); } }
  ws = new WebSocket(info.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') console.log(JSON.stringify(m.params).slice(0, 300)); if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.j(new Error(m.error.message)) : w.r(m.result); } };
  const send = (method, params = {}, sessionId) => new Promise((r, j) => { const n = ++id; wait.set(n, { r, j }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sessionId);
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/design/og/export.html${process.argv.includes('--stills') ? '?stills' : ''}` }, sessionId);
  for (let i = 0; i < 600; i++) {
    await sleep(1000);
    const { result } = await send('Runtime.evaluate', { expression: "document.getElementById('log')?.textContent", returnByValue: true }, sessionId);
    if (result.value !== last) { last = result.value; console.log(last); }
    if (last === 'done' || (last || '').startsWith('failed')) break;
  }
} finally { try { ws && ws.close(); } catch {} chrome.kill(); server.close(); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
process.exit(last === 'done' ? 0 : 1);
