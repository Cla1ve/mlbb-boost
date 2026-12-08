// English pages show every price in US dollars (owner's rule, 08.12.2026).
// Runs after the build over en/**/*.html and replaces each rouble amount ("6,250 ₽", "18,000&nbsp;₽", "120<i>₽</i>")
// with dollars at the fixed rate from content/currency.json, so a rebuild gives the same files.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { rubPerUsd } = JSON.parse(await readFile(path.join(root, 'content/currency.json'), 'utf8'));
const NUM = String.raw`(\d{1,3}(?:[,   ]\d{3})+|\d+)`;
const GAP = String.raw`(?:\s|&nbsp;|&#160;| | )*`;
const RE = new RegExp(NUM + GAP + String.raw`(?:<i>₽</i>|₽)`, 'g');

export function usd(rub) {
  const value = rub / rubPerUsd;
  return '$' + (value >= 100 ? Math.round(value).toLocaleString('en-US') : value.toFixed(2));
}
export const toUsd = html => html.replace(RE, (match, num) => usd(Number(num.replace(/[^\d]/g, ''))));

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else if (entry.name.endsWith('.html')) yield full;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(root, 'scripts/en-usd.mjs')) {
  let changed = 0;
  for await (const file of walk(path.join(root, 'en'))) {
    const html = await readFile(file, 'utf8');
    if (!html.includes('₽')) continue;
    const next = toUsd(html);
    if (next !== html) { await writeFile(file, next); changed++; }
  }
  console.log(`en-usd: ${changed} English pages switched to dollars`);
}
