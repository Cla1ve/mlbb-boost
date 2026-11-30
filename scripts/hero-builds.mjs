// Full hero builds for the "Build" tab of the hero profiles: content/hero-builds.json.
// Source: MLBBHub build pages (https://mlbbhub.com/builds/<hero>, used with the owner's permission). Each page carries
//  - builds: complete loadouts (six items in buying order, emblem with three talents, battle spell, total cost, the patch
//    they were made for; "curated" ones are reviewed by the site for the current patch, "community" ones are players');
//  - pro builds: what professional players bought in MPL games (player, team, KDA, event, date, items, emblem, talents).
// The page is a Next.js App Router page: its data travels in self.__next_f.push chunks (see scripts/patches-data.mjs).
// Usage: node scripts/hero-builds.mjs [--force] [--only <slug>]   (skips when the data is younger than 3 days)
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'content/hero-builds.json');
const BASE = 'https://mlbbhub.com';
const UA = 'BoostMLBB-site/1.0 (+https://boostmlbb.ru; hero builds, polite crawler)';
const PAUSE = 2500;
const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? args[onlyAt + 1] : '';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const norm = text => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');

async function page(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return await response.text();
    } catch (error) {
      if (attempt >= tries) throw error;
      await sleep(5000 * attempt);
    }
  }
}

function payload(html) {
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map(match => JSON.parse(`"${match[1]}"`));
  if (!chunks.length) throw new Error('No page payload: the source layout changed');
  return chunks.join('');
}

// Flight rows "id:<json>" (one per line; text rows are not used here) so that "$Lxx" references can be followed.
function rows(text) {
  const map = {};
  for (const line of text.split('\n')) {
    const match = /^([0-9a-f]{1,4}):([[{].*)$/.exec(line);
    if (!match) continue;
    try { map[match[1]] = JSON.parse(match[2]); } catch {}
  }
  return map;
}

function decodeAt(text, start) {
  // Parse exactly one JSON value starting at `start`, respecting strings.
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

const slugOf = src => (/\/images\/[a-z]+\/([a-z0-9-]+)\.(?:png|webp|jpg)/.exec(src) || [])[1] || null;

function proBuilds(text, map) {
  const out = [];
  const seen = new Set();
  for (const match of text.matchAll(/\["\$","div","(\/mpl\/([a-z]+)\/match\/[^"]+)"/g)) {
    if (seen.has(match[1])) continue;
    seen.add(match[1]);
    const node = decodeAt(text, match.index);
    if (!node) continue;
    const strings = [], items = [], talents = [];
    let emblem = null;
    const walk = (value, depth = 0) => {
      if (depth > 40 || value == null) return;
      if (typeof value === 'string') {
        const ref = /^\$L([0-9a-f]+)$/.exec(value);
        if (ref && map[ref[1]]) return walk(map[ref[1]], depth + 1);
        if (!value.startsWith('$') && value.trim()) strings.push(value.trim());
        return;
      }
      if (Array.isArray(value)) {
        // A React element ["$", type, key, props]: only its props matter (the type and key are not text).
        if (value[0] === '$' && typeof value[1] === 'string' && value.length === 4) {
          if (value[1] === 'img' && value[3]?.src) {
          const src = value[3].src;
            if (src.includes('/images/items/')) items.push(slugOf(src));
            else if (src.includes('/images/emblems/')) emblem = slugOf(src);
            else if (src.includes('/images/talents/')) talents.push(slugOf(src));
            return;
          }
          return walk(value[3], depth + 1);
        }
        for (const item of value) walk(item, depth + 1);
        return;
      }
      if (typeof value === 'object') { if ('children' in value) walk(value.children, depth + 1); }
    };
    walk(node);
    // strings: player, team, KDA value, "KDA", hero name, "build — ", event line
    const kdaAt = strings.findIndex(s => s === 'KDA');
    const event = strings.find(s => /·/.test(s) && /\d{4}$/.test(s)) || '';
    const dateText = (/(\d{1,2} [A-Z][a-z]{2} \d{4})$/.exec(event) || [])[1] || '';
    const date = dateText ? new Date(`${dateText} 12:00 UTC`).toISOString().slice(0, 10) : null;
    out.push({
      region: match[2],
      player: strings[0] || '',
      team: strings[1] || '',
      kda: kdaAt > 0 ? Number(strings[kdaAt - 1]) : null,
      event: event.replace(/\s*·\s*\d{1,2} [A-Z][a-z]{2} \d{4}$/, ''),
      date,
      items: items.filter(Boolean),
      emblem,
      talents: talents.filter(Boolean)
    });
  }
  return out;
}

function builds(text) {
  const out = [];
  const seen = new Set();
  for (const match of text.matchAll(/\{"buildId":"([^"]+)"/g)) {
    if (seen.has(match[1])) continue;
    seen.add(match[1]);
    const build = decodeAt(text, match.index);
    if (!build?.items?.length) continue;
    out.push({
      id: build.buildId,
      title: build.title || '',
      lane: build.roleContext || null,
      source: build.sourceType || null,
      official: typeof build.author === 'object' ? Boolean(build.author?.isOfficial) : null,
      cost: build.totalCost || null,
      items: build.items.map(item => item.slug),
      core: build.coreItems || [],
      emblem: build.emblem?.slug || null,
      talents: (build.emblem?.talents || []).map(talent => talent.slug),
      spell: build.spell?.slug || null,
      patch: build.patch || null,
      stale: Boolean(build.stalePatch),
      published: String(build.publishedAt || '').slice(0, 10) || null
    });
  }
  return out;
}

async function main() {
  const previous = JSON.parse(await readFile(OUT, 'utf8').catch(() => 'null'));
  if (!force && !only && previous?.updated && Date.now() - Date.parse(previous.updated) < 3 * 864e5) {
    console.log(`hero-builds: data from ${previous.updated} is fresh, skipped`);
    return;
  }
  const heroes = JSON.parse(await readFile(path.join(root, 'content/heroes.json'), 'utf8')).heroes;
  const sitemap = await page(`${BASE}/builds/sitemap.xml`);
  const theirs = [...sitemap.matchAll(/<loc>https:\/\/mlbbhub\.com\/builds\/([a-z0-9-]+)<\/loc>/g)].map(match => match[1]);
  const theirBySlug = new Map(theirs.map(slug => [norm(slug), slug]));
  const result = { updated: new Date().toISOString().slice(0, 10), source: `${BASE}/builds`, heroes: { ...(previous?.heroes || {}) } };
  let done = 0, failed = 0;
  for (const hero of heroes) {
    if (only && hero.slug !== only) continue;
    const slug = theirBySlug.get(norm(hero.slug)) || theirBySlug.get(norm(hero.en)) || (hero.slug === 'change' ? 'chang-e' : null);
    if (!slug) { console.warn(`  ${hero.slug}: not in the source`); continue; }
    try {
      await sleep(PAUSE);
      const text = payload(await page(`${BASE}/builds/${slug}`));
      const record = { builds: builds(text), pros: proBuilds(text, rows(text)) };
      if (!record.builds.length && !record.pros.length) throw new Error('no builds found');
      result.heroes[hero.slug] = record;
      done++;
    } catch (error) {
      failed++;
      console.warn(`  ${hero.slug}: ${error.message}`);
    }
  }
  if (!done) { process.exitCode = 1; console.error('No hero read; the previous file stays.'); return; }
  if (failed > heroes.length / 3 && !only) { process.exitCode = 1; console.error(`${failed} heroes failed; the previous file stays.`); return; }
  result.heroes = Object.fromEntries(Object.entries(result.heroes).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUT, JSON.stringify(result, null, 1) + '\n');
  console.log(`hero-builds: ${done} heroes read, ${failed} failed.`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
