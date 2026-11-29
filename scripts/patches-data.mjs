// Collects MLBB patch notes for both servers into content/patches/source/<server>-<version>.json.
// Source: Kazuki Official patch notes (https://kazukiofficial.com/patch-notes, used with the owner's permission).
// Its public pages carry each patch as structured data inside the Next.js page payload: version, date, server
// (original = live server, advanced = test server), sections and per-entry change type (buff, nerf, adjust, new,
// rework, fix), the linked hero, item, spell or emblem and the "before >> after" lines. The list page carries the
// whole timeline (every patch with its counts and heroes), so a normal run costs one request when nothing is new.
// Usage: node scripts/patches-data.mjs [--all] [--force] [--only <slug>]
//   default: reads the timeline, fetches patches that are missing here or were changed at the source, plus the
//            newest patch of each server (the source fills them in during the first days).
//   --all:   fetches every patch in the timeline (first import, about 6 minutes at one request per 2.5 s).
// Failures keep the previous files: the build always works from what is committed.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(root, 'content/patches/source');
const INDEX = path.join(root, 'content/patches/index.json');
const BASE = 'https://kazukiofficial.com/patch-notes';
const UA = 'BoostMLBB-site/1.0 (+https://boostmlbb.ru; patch notes section, polite crawler)';
const args = process.argv.slice(2);
const all = args.includes('--all');
const force = args.includes('--force');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? args[onlyAt + 1] : '';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const PAUSE = 2500;

async function page(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return await response.text();
    } catch (error) {
      if (attempt >= tries) throw error;
      await sleep(4000 * attempt);
    }
  }
}

// The App Router page streams its data as self.__next_f.push([1, "<chunk>"]) calls; joined, they form the payload.
function payload(html) {
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map(match => JSON.parse(`"${match[1]}"`));
  if (!chunks.length) throw new Error('No page payload: the source layout changed');
  return chunks.join('');
}

// Long strings travel as separate text rows ("1a:T1b4d,<text>", the length in UTF-8 bytes) and the JSON points at
// them as "$1a". Collect those rows so the references can be replaced by their text.
// A text row is not followed by a newline, so the stream is read row by row the way React reads it.
function textRows(text) {
  const rows = {};
  const buffer = Buffer.from(text, 'utf8');
  let pos = 0;
  while (pos < buffer.length) {
    const colon = buffer.indexOf(0x3a, pos);
    if (colon < 0) break;
    const id = buffer.subarray(pos, colon).toString('latin1');
    if (!/^[0-9a-f]{1,6}$/.test(id)) {
      // Not at a row start (unexpected layout): skip to the next line and try again.
      const next = buffer.indexOf(0x0a, pos);
      if (next < 0) break;
      pos = next + 1;
      continue;
    }
    if (buffer[colon + 1] === 0x54) { // "T"
      const comma = buffer.indexOf(0x2c, colon);
      const length = parseInt(buffer.subarray(colon + 2, comma).toString('latin1'), 16);
      rows[id] = buffer.subarray(comma + 1, comma + 1 + length).toString('utf8');
      pos = comma + 1 + length;
    } else {
      const next = buffer.indexOf(0x0a, colon);
      if (next < 0) break;
      pos = next + 1;
    }
  }
  return rows;
}

function resolve(value, rows) {
  if (typeof value === 'string') {
    if (value.startsWith('$$')) return value.slice(1);
    const ref = /^\$([0-9a-f]{1,4})$/.exec(value);
    return ref && ref[1] in rows ? rows[ref[1]] : value;
  }
  if (Array.isArray(value)) return value.map(item => resolve(item, rows));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolve(item, rows)]));
  return value;
}

function objectAfter(text, marker) {
  const start = text.indexOf(marker);
  if (start < 0) return null;
  // Walk the JSON object that starts at the marker, respecting strings, and parse exactly that slice.
  let depth = 0, inString = false, escape = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  return null;
}

const server = type => (type === 'advanced' ? 'test' : 'live');
const fileId = entry => `${server(entry.serverType)}-${entry.version.toLowerCase()}`;
const day = value => (value ? String(value).slice(0, 10) : null);

function normalize(note, extra) {
  const sections = (note.sections || []).filter(section => section.isVisible !== false).sort((a, b) => a.sortOrder - b.sortOrder).map(section => ({
    key: section.key,
    title: section.title,
    kind: section.kind,
    entries: (section.entries || []).filter(entry => entry.isVisible !== false).sort((a, b) => a.sortOrder - b.sortOrder).map(entry => ({
      id: entry.id,
      title: entry.title,
      type: entry.changeType || null,
      summary: entry.summary || null,
      body: entry.body || '',
      link: entry.linkedEntity ? { type: entry.linkedEntity.type, slug: entry.linkedEntity.slug || null, name: entry.linkedEntity.name || null } : null,
      image: entry.metadata?.media?.imageUrl || null
    }))
  }));
  const skills = {};
  for (const section of sections) for (const entry of section.entries) {
    const slug = entry.link?.type === 'hero' && entry.link.slug;
    if (slug && extra.skills?.[slug]) skills[slug] = Object.fromEntries(Object.entries(extra.skills[slug]).map(([key, value]) => [key, value?.name || null]));
  }
  return {
    server: server(note.serverType),
    version: note.version,
    slug: note.slug,
    title: note.title,
    summary: note.summary || '',
    released: day(note.releasedAt),
    sourceUpdated: note.updatedAt || null,
    sections,
    skills
  };
}

async function main() {
  await mkdir(DIR, { recursive: true });
  const listHtml = await page(BASE);
  const listData = payload(listHtml);
  // The list page holds the timeline inside the props of the first patch it shows.
  const props = objectAfter(listData, '{"note":');
  const timeline = props?.timeline;
  if (!Array.isArray(timeline) || timeline.length < 20) throw new Error(`Timeline looks wrong (${timeline?.length ?? 'none'} patches); nothing changed`);
  const previous = JSON.parse(await readFile(INDEX, 'utf8').catch(() => '{"patches":[]}'));
  const known = new Map(previous.patches.map(entry => [entry.slug, entry]));
  const have = new Set((await readdir(DIR)).map(name => name.replace(/\.json$/, '')));

  const index = timeline.map(entry => ({
    id: fileId(entry),
    slug: entry.slug,
    server: server(entry.serverType),
    version: entry.version,
    released: day(entry.releasedAt),
    stats: entry.stats || {},
    heroes: entry.heroes || []
  })).sort((a, b) => (b.released || '').localeCompare(a.released || '') || b.version.localeCompare(a.version));

  const newest = new Set(['live', 'test'].map(kind => index.find(entry => entry.server === kind)?.slug).filter(Boolean));
  const todo = index.filter(entry => {
    if (only) return entry.slug === only || entry.id === only;
    if (all || force) return true;
    if (!have.has(entry.id)) return true;
    if (newest.has(entry.slug)) return true;
    const old = known.get(entry.slug);
    return !old || JSON.stringify(old.stats) !== JSON.stringify(entry.stats) || old.released !== entry.released;
  });
  console.log(`Timeline: ${index.length} patches (${index.filter(e => e.server === 'live').length} live, ${index.filter(e => e.server === 'test').length} test). To fetch: ${todo.length}.`);

  let changed = 0, failed = 0;
  for (const entry of todo) {
    await sleep(PAUSE);
    try {
      const html = await page(`${BASE}/${entry.slug}`);
      const data = payload(html);
      const props = objectAfter(data, '{"note":');
      if (!props?.note?.version || props.note.version !== entry.version) throw new Error('patch object missing or for another version');
      const record = normalize(resolve(props.note, textRows(data)), props);
      const unresolved = record.sections.flatMap(section => section.entries).filter(item => /^\$[0-9a-f]{1,4}$/.test(item.body));
      if (unresolved.length) throw new Error(`${unresolved.length} texts were not resolved`);
      if (!record.sections.length) throw new Error('no sections');
      const file = path.join(DIR, `${entry.id}.json`);
      const before = await readFile(file, 'utf8').catch(() => '');
      const text = JSON.stringify(record, null, 1) + '\n';
      if (before !== text) { await writeFile(file, text); changed++; console.log(`  ${entry.id}: ${record.sections.reduce((n, s) => n + s.entries.length, 0)} entries`); }
    } catch (error) {
      failed++;
      console.warn(`  ${entry.id}: ${error.message}`);
    }
  }
  await newcomerPortraits();
  const indexText = JSON.stringify({ source: BASE, checked: new Date().toISOString().slice(0, 10), patches: index }, null, 1) + '\n';
  const oldIndexText = await readFile(INDEX, 'utf8').catch(() => '');
  // The checked date alone is not a change worth a commit.
  if (oldIndexText.replace(/"checked": "[^"]*"/, '') !== indexText.replace(/"checked": "[^"]*"/, '')) await writeFile(INDEX, indexText);
  console.log(`Done: ${changed} patch files written, ${failed} failed.`);
  if (failed && failed === todo.length && todo.length) process.exitCode = 1;
}

// A hero that is only on the test server has no portrait on the site yet: take the one from the patch note and make
// a square icon (96 px, like images/heroes/) and a card (240x390, like images/heroes/art/).
async function newcomerPortraits() {
  const known = new Set(JSON.parse(await readFile(path.join(root, 'content/heroes.json'), 'utf8')).heroes.map(hero => hero.slug));
  const outDir = path.join(root, 'images/patches/heroes');
  const wanted = new Map();
  for (const name of await readdir(DIR)) {
    const record = JSON.parse(await readFile(path.join(DIR, name), 'utf8'));
    for (const section of record.sections) for (const entry of section.entries) {
      const slug = entry.link?.type === 'hero' && entry.link.slug;
      if (slug && !known.has(slug) && slug !== 'chang-e' && entry.image) wanted.set(slug, entry.image);
    }
  }
  if (!wanted.size) return;
  const { default: sharp } = await import('sharp');
  await mkdir(outDir, { recursive: true });
  for (const [slug, url] of wanted) {
    const icon = path.join(outDir, `${slug}.webp`);
    if (await readFile(icon).then(() => true, () => false)) continue;
    try {
      await sleep(PAUSE);
      const response = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error(String(response.status));
      const buffer = Buffer.from(await response.arrayBuffer());
      const meta = await sharp(buffer).metadata();
      const side = Math.min(meta.width, Math.round(meta.height * 0.62));
      await sharp(buffer).extract({ left: Math.round((meta.width - side) / 2), top: Math.round(meta.height * 0.06), width: side, height: side }).resize(96, 96).webp({ quality: 82 }).toFile(icon);
      // Twice the shown size (240x390) so the portrait stays sharp on dense screens.
      await sharp(buffer).resize(480, 780, { fit: 'cover', position: 'top' }).webp({ quality: 80 }).toFile(path.join(outDir, `${slug}-art.webp`));
      console.log(`  portrait for ${slug}`);
    } catch (error) { console.warn(`  portrait for ${slug}: ${error.message}`); }
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
