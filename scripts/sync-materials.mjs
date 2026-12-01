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
const block = (sel, m) => `${sel} {\n${flat(m, '--tm', []).map(([n, v]) => `  ${n}: ${v};`).join('\n')}\n}`;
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
