// The tile styles (design/tile-materials.json) into each Mahjong project, so both draw tiles from the same values.
//   node scripts/sync-materials.mjs            writes js/tile-materials.js (Mahjong Setup) and Mahjong Coach's
//                                              css/tile-materials.css
//   node scripts/sync-materials.mjs --check    changes nothing; says which copy is out of date (and exits 1 if any)
//   --coach <folder>                           Mahjong Coach's folder (default: ~/Desktop/portfolio/mahjong-coach)
// Never edit the two generated files by hand: change the JSON, then run this.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const ci = args.indexOf('--coach');
const COACH = ci >= 0 ? args[ci + 1] : join(homedir(), 'Desktop/portfolio/mahjong-coach');

const SRC = 'design/tile-materials.json';
const data = JSON.parse(readFileSync(join(ROOT, SRC), 'utf8'));
const NOTE = `generated from mahjong-setup/${SRC} by scripts/sync-materials.mjs: edit that file, not this one`;

// Mahjong Setup: the styles as a script the drawing (js/table.js) reads before it draws anything
const setupJs = `/* Tile and dice styles, ${NOTE}. */\nconst TILE_MATERIALS = ${JSON.stringify(data, null, 1)};\n`;

// Mahjong Coach: CSS variables, one block per style (the default on :root as well); a page picks a style with
// data-tile-material="<key>" on any element. Lists become -1, -2 … (top first); an ombre also comes as a ready
// gradient (--tm-sides-ombre-gradient, ivory face first); an empty value (null) becomes transparent.
const flat = (obj, pre, out) => {
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'name' || k === 'about') continue;
    const name = `${pre}-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}`;
    if (v === null) out.push([name, 'transparent']);
    else if (k === 'ombre') out.push([`${name}-gradient`, `linear-gradient(${v.map(([at, c]) => `${c} ${+(at * 100).toFixed(1)}%`).join(', ')})`]);
    else if (Array.isArray(v)) v.forEach((x, i) => out.push([`${name}-${i + 1}`, String(x)]));
    else if (typeof v === 'object') flat(v, name, out);
    else out.push([name, String(v)]);
  }
  return out;
};
// A tile's side seen straight from above (Coach's view: only the side facing down shows) as BANDS flat colours, top
// (next to the face) first: --tm-up-1 … for a face-up tile, --tm-down-1 … for a face-down one. Worked out the way
// Mahjong Setup's drawing does it (js/table.js refine and faceShades): the ombre through the thickness, darkened
// toward the table, plus the face's own shade for a face pointing down. A banded style (classic) gives its flat
// layers: the white body for two thirds of the thickness, then the green back.
const BANDS = 10;
const hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const profile = (stops, v) => { for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [v0, c0] = stops[i - 1], [v1, c1] = stops[i]; return hexMix(c0, c1, (v - v0) / (v1 - v0)); } return stops[stops.length - 1][1]; };
const rgbOf = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (m) { const [r, g, b] = m[1].split(',').map(Number); return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''); } return c; };
function bands(m, down) {
  const s = m.sides, out = [];
  for (let j = 0; j < BANDS; j++) {
    const f = (j + .5) / BANDS;   // how far down the side, from the face (0) to the table (1)
    if (s.style === 'ombre') {
      const at = down ? 1 - f : f;   // face down: its green back is next to what we see as its top
      let c = hexMix(profile(s.ombre, at), s.shadeToward, s.shadeAmount[0] + s.shadeAmount[1] * f);
      c = hexMix(c, rgbOf(s.faceShade.color), s.faceShade.base + s.faceShade.pointingDown);
      out.push(c);
    } else out.push(down ? (f < 1 / 3 ? s.greenFaceDown : s.white) : (f < 2 / 3 ? s.white : s.greenFaceUp));
  }
  return out;
}
const block = (sel, m) => `${sel} {\n${[...flat(m, '--tm', []),
  ...bands(m, false).map((c, i) => [`--tm-up-${i + 1}`, c]), ...bands(m, true).map((c, i) => [`--tm-down-${i + 1}`, c])]
  .map(([n, v]) => `  ${n}: ${v};`).join('\n')}\n}`;
const coachCss = `/* Tile and dice styles, ${NOTE}.\n   Styles: ${Object.entries(data.materials).map(([k, m]) => `${k} (${m.name})`).join(', ')}. Default: ${data.default}. */\n` +
  [block(`:root, [data-tile-material="${data.default}"]`, data.materials[data.default]),
   ...Object.entries(data.materials).filter(([k]) => k !== data.default).map(([k, m]) => block(`[data-tile-material="${k}"]`, m))].join('\n\n') + '\n';

const targets = [
  ['Mahjong Setup', join(ROOT, 'js/tile-materials.js'), setupJs],
  ['Mahjong Coach', join(COACH, 'css/tile-materials.css'), coachCss],
];
let stale = 0;
for (const [who, file, text] of targets) {
  if (!existsSync(dirname(file))) { console.log(`  ${who}: folder not found (${dirname(file)}), skipped`); continue; }
  const now = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (now === text) { console.log(`  ${who}: up to date`); continue; }
  if (CHECK) { stale++; console.log(`  ${who}: out of date (${file})`); continue; }
  writeFileSync(file, text); console.log(`  ${who}: written (${file})`);
}
if (CHECK && stale) process.exit(1);
