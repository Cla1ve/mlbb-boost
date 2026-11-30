// Full hero stories for the "Story" tab: content/hero-lore/en.json (English text by paragraph).
// The site shows only the Russian translation (content/hero-lore/ru.json, same paragraphs) and, until it exists,
// the short official Russian story from the in-game data. No page links out to the story's source.
// Source: Kazuki Official story pages (https://kazukiofficial.com/stories/<hero>, used with the owner's permission),
// which carry MOONTON's official lore as structured paragraphs in the Next.js page payload.
// Usage: node scripts/hero-lore.mjs [--force] [--only <slug>]   (by default reads only heroes that have no story yet)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'content/hero-lore/en.json');
const BASE = 'https://kazukiofficial.com/stories';
const UA = 'BoostMLBB-site/1.0 (+https://boostmlbb.ru; hero stories, polite crawler)';
const ALIAS = { change: 'chang-e' };
const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? args[onlyAt + 1] : '';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function payload(html) {
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map(match => JSON.parse(`"${match[1]}"`));
  return chunks.join('');
}
// Long strings travel as separate text rows ("1a:T<byte length>,<text>") referenced as "$1a" (see patches-data.mjs).
function textRows(text) {
  const rows = {};
  const buffer = Buffer.from(text, 'utf8');
  let pos = 0;
  while (pos < buffer.length) {
    const colon = buffer.indexOf(0x3a, pos);
    if (colon < 0) break;
    const id = buffer.subarray(pos, colon).toString('latin1');
    if (!/^[0-9a-f]{1,6}$/.test(id)) { const next = buffer.indexOf(0x0a, pos); if (next < 0) break; pos = next + 1; continue; }
    if (buffer[colon + 1] === 0x54) {
      const comma = buffer.indexOf(0x2c, colon);
      const length = parseInt(buffer.subarray(colon + 2, comma).toString('latin1'), 16);
      rows[id] = buffer.subarray(comma + 1, comma + 1 + length).toString('utf8');
      pos = comma + 1 + length;
    } else { const next = buffer.indexOf(0x0a, colon); if (next < 0) break; pos = next + 1; }
  }
  return rows;
}
const resolveText = (value, rows) => { const ref = /^\$([0-9a-f]{1,6})$/.exec(String(value)); return ref && ref[1] in rows ? rows[ref[1]] : String(value).startsWith('$$') ? String(value).slice(1) : String(value); };
function decodeAt(text, start) {
  let depth = 0, inString = false, escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) { if (escape) escape = false; else if (ch === '\\') escape = true; else if (ch === '"') inString = false; continue; }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') depth++;
    else if ((ch === '}' || ch === ']') && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  return null;
}

async function story(slug) {
  const response = await fetch(`${BASE}/${ALIAS[slug] || slug}`, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = payload(await response.text());
  const at = text.indexOf('"body":[{"text"');
  if (at < 0) return null;
  const body = decodeAt(text, at + 7);
  const head = text.lastIndexOf('"quote":', at);
  const quote = head > 0 ? JSON.parse(`"${(/^"quote":"((?:[^"\\]|\\.)*)"/.exec(text.slice(head)) || [])[1] || ''}"`) : '';
  const rows = textRows(text);
  const paragraphs = tidy(dedupe((body || []).filter(part => part.type === 'paragraph').map(part => resolveText(part.text || '', rows)).flatMap(part => part.split(/\n{2,}/)).map(part => part.replace(/[​-‏﻿]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)));
  return paragraphs.length ? { quote: quote.replace(/[​-‏﻿]/g, '').trim(), paragraphs } : null;
}

// Source slips: a sentence broken over several paragraphs ("...the immortal deity" + "within his body..."), doubled
// quotes (""word""), one quote mark opening the first paragraph and closing the last, a missing space after a full stop.
export function tidy(paragraphs) {
  const out = [];
  for (const text of paragraphs) {
    const previous = out[out.length - 1];
    const broken = previous && !/[.!?…"'»”)\]:—-]$/.test(previous) && (/^[a-z]/.test(text) || /\b(at|of|the|to|a|an|and|with|from|in|on|for|by|his|her|their)$/i.test(previous));
    if (broken) out[out.length - 1] = `${previous} ${text}`;
    else out.push(text);
  }
  const fixed = out.map(text => text.replace(/""/g, '"').replace(/([a-z][.!?])([A-Z])/g, '$1 $2').replace(/([a-z])- ([a-z])/g, '$1-$2'));
  const quotes = fixed.join('').split('"').length - 1;
  if (fixed.length > 1 && quotes % 2 === 0 && fixed[0].startsWith('"') && fixed[fixed.length - 1].endsWith('"') && (fixed[0].split('"').length - 1) % 2 === 1) {
    fixed[0] = fixed[0].slice(1);
    fixed[fixed.length - 1] = fixed[fixed.length - 1].slice(0, -1);
  }
  return fixed;
}

// Some stories carry an earlier draft followed by the final text (Angela, Martis): a long paragraph whose words are
// almost all repeated in the next few paragraphs is that draft and is dropped. Short refrains stay.
export function dedupe(paragraphs) {
  const words = text => text.toLowerCase().match(/[a-z0-9']+/g) || [];
  return paragraphs.filter((text, index) => {
    if (text.length < 200) return true;
    const later = paragraphs.slice(index + 1, index + 4).join(' ');
    if (later.length < text.length * 0.9) return true;
    const pool = new Set(words(later));
    const own = words(text);
    return own.filter(word => pool.has(word)).length / own.length < 0.85;
  });
}

async function main() {
  await mkdir(path.dirname(OUT), { recursive: true });
  const previous = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{"stories":{}}'));
  const heroes = JSON.parse(await readFile(path.join(root, 'content/heroes.json'), 'utf8')).heroes;
  const stories = { ...previous.stories };
  let read = 0, failed = 0;
  for (const hero of heroes) {
    if (only && hero.slug !== only) continue;
    if (!force && !only && stories[hero.slug]) continue;
    try {
      await sleep(2500);
      const found = await story(hero.slug);
      if (found) { stories[hero.slug] = found; read++; }
    } catch (error) {
      failed++;
      console.warn(`  ${hero.slug}: ${error.message}`);
    }
  }
  const out = { source: BASE, stories: Object.fromEntries(Object.entries(stories).sort(([a], [b]) => a.localeCompare(b))) };
  const text = JSON.stringify(out, null, 1) + '\n';
  if (text !== JSON.stringify(previous, null, 1) + '\n') await writeFile(OUT, text);
  console.log(`hero-lore: ${read} stories read, ${failed} failed, ${Object.keys(stories).length} in total.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
