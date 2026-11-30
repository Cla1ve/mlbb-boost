// Professional-scene draft statistics for the tier list (internal calculation, not shown as such in the UI).
//
// Source: Liquipedia Mobile Legends (CC BY-SA), public MediaWiki API with an identifying User-Agent, gzip and the
// documented rate limit for cheap queries (one request per 2 s; this script never uses the 30 s "parse" action).
//
// What it does
// 1. Finds tournaments of tier S, A and B ({{TournamentsList}}) with a prize pool of $10,000 or more that ended in the
//    last 30 days. If too few games qualify, the prize threshold steps down (10k, 5k, 2.5k, 1k).
// 2. Reads the wikitext of every stage page of those tournaments, one batched request per tournament, and extracts every
//    played game: date, ten picks, ten bans, winner. The window is made of games, not tournaments: only games played in the
//    last 30 days count.
// 3. Caches every tournament in content/pro-meta/<id>.json. A finished tournament never changes, so it is fetched once;
//    a running one (or one that ended in the last two days) is fetched again at most once a day.
// 4. Writes content/pro-meta.json: per hero, the weighted share of games in which the hero was drafted (picked or banned).
//    Game weight = tier of the tournament x recency (half-life 12 days).
//
// Usage: node scripts/pro-meta.mjs [--discover] [--force]
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const API = 'https://liquipedia.net/mobilelegends/api.php';
const AGENT = 'mlbb-meta-research/1.0 (tournament draft statistics; low request rate; non-commercial)';
const CACHE_DIR = path.join(root, 'content/pro-meta');
const OUT = path.join(root, 'content/pro-meta.json');
const args = process.argv.slice(2);
const flag = name => args.includes(name);

export const PRIZE_STEPS = [10000, 5000, 2500, 1000];
// The window follows the balance patches of the live server (see main): the current patch, plus the previous one at half
// weight when the current patch has too few games. Within it a game loses half its weight every 20 days.
export const WINDOW_DAYS = 30;
export const WINDOW_STEPS = [30, 45, 60];
const TARGET_GAMES = 300;                                // below this many games on the current patch, the previous patch joins
const MIN_GAMES = 150;                                   // below this (at 60 days) the prize threshold steps down
const TIER_WEIGHT = { 1: 1, 2: 0.7, 3: 0.45 };           // S, A, B
const HALF_LIFE_DAYS = 20;
export const LANE_DAYS = 60;                             // horizon for the lanes heroes are played in
export const LANES = ['exp', 'jungle', 'mid', 'gold', 'roam'];
const SKIP_PAGE = /statistics|qualif|results|prize|teams|rosters/i;
const EXCLUDE = /women|academy|collegiate|showmatch/i;
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

let lastCall = 0;
async function call(params) {
  const wait = lastCall + 2500 - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    lastCall = Date.now();
    const response = await fetch(url, { headers: { 'user-agent': AGENT, 'accept-encoding': 'gzip' } });
    if (response.status === 429 || response.status >= 500) { await new Promise(resolve => setTimeout(resolve, 60000 * attempt)); continue; }
    if (!response.ok) throw new Error(`Liquipedia ${response.status} for ${params.action}`);
    const json = await response.json();
    if (json.error) throw new Error(`Liquipedia error: ${json.error.code}`);
    return json;
  }
  throw new Error('Liquipedia is rate limiting this client; try again later');
}

// "Aug 04–09, 2026", "Jul 01 – Aug 01, 2026", "Dec 29, 2025 – Jan 04, 2026"
export function parseRange(text) {
  const clean = text.replace(/&nbsp;| /g, ' ').replace(/<[^>]+>/g, '').trim();
  const year = Number((clean.match(/(20\d\d)\s*$/) || [])[1]);
  const [left, right] = clean.split(/\s*[–—-]\s*/);
  if (!year || !left) return null;
  const startMonth = MONTHS[left.trim().slice(0, 3).toLowerCase()];
  const startDay = Number((left.match(/\b(\d{1,2})\b/) || [])[1]);
  const startYear = Number((left.match(/(20\d\d)/) || [])[1]) || year;
  let endMonth = startMonth, endDay = startDay, endYear = year;
  if (right) {
    const monthName = right.trim().slice(0, 3).toLowerCase();
    if (MONTHS[monthName] !== undefined) endMonth = MONTHS[monthName];
    endDay = Number((right.match(/\b(\d{1,2})\b/) || [])[1]) || endDay;
    endYear = Number((right.match(/(20\d\d)/) || [])[1]) || year;
  }
  const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
  return { start: iso(startYear, startMonth, startDay), end: iso(endYear, endMonth, endDay) };
}

async function discover(today) {
  const found = new Map();
  const years = today.getUTCMonth() < 2 ? [today.getUTCFullYear(), today.getUTCFullYear() - 1] : [today.getUTCFullYear()];
  for (const year of years) {
    for (const tier of [1, 2, 3]) {
      const { expandtemplates } = await call({ action: 'expandtemplates', prop: 'wikitext', text: `{{TournamentsList|tier=${tier}|tiertype=none|year=${year}}}` });
      for (const row of expandtemplates.wikitext.split('<tr class="table2__row--body">').slice(1)) {
        const link = row.match(/column__tournament"[^>]*>\[\[([^\]|]+)\|([^\]]+)\]\]/);
        const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
        const plain = cell => cell.replace(/<[^>]+>/g, '');
        const dateCell = cells.find(cell => /\b(20\d\d)\b/.test(plain(cell)) && /[A-Za-z]{3}\s+\d/.test(plain(cell)) && !/\[\[/.test(cell));
        const prizeCell = cells.find(cell => /^\s*\$[\d,]+/.test(plain(cell)));
        if (!link || !dateCell) continue;
        const range = parseRange(dateCell);
        const prize = prizeCell ? Number(plain(prizeCell).replace(/[^\d]/g, '')) : 0;
        if (!range || prize < PRIZE_STEPS.at(-1)) continue;
        const page = link[1].replace(/_/g, ' ');
        found.set(page, { page, name: link[2], tier, prize, ...range });
      }
    }
  }
  return [...found.values()].filter(item => !EXCLUDE.test(item.name)).sort((a, b) => b.end.localeCompare(a.end));
}

// "November 4, 2026 - 14:30 {{Abbr/ICT}}" -> "2026-11-04"; some leagues (MPL PH, SG, KH) write "2026-09-18 - 13:00".
export function parseMatchDate(text) {
  const iso = String(text).match(/\b(20\d\d)-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const match = String(text).match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(20\d\d)/);
  if (!match) return null;
  const month = MONTH_NAMES.indexOf(match[1].toLowerCase());
  return month < 0 ? null : new Date(Date.UTC(Number(match[3]), month, Number(match[2]))).toISOString().slice(0, 10);
}

// Every {{Map ...}} with ten picks and ten bans, dated by the closest |date= above it.
export function parseGames(wikitext) {
  const games = [];
  let date = null;
  const scan = /\|\s*date\s*=\s*([^\n|]*)|\{\{Map([\s\S]*?)\}\}/g;
  for (const match of wikitext.matchAll(scan)) {
    if (match[1] !== undefined) { date = parseMatchDate(match[1]) || date; continue; }
    const body = match[2];
    const field = key => (body.match(new RegExp(`\\|\\s*${key}\\s*=\\s*([^\\n|]*)`)) || [])[1]?.trim().toLowerCase() || '';
    const picks = [], bans = [];
    for (const team of [1, 2]) for (let i = 1; i <= 5; i++) { picks.push(field(`t${team}h${i}`)); bans.push(field(`t${team}b${i}`)); }
    if (!date || picks.some(name => !name) || bans.some(name => !name)) continue;
    games.push({ d: date, p: picks, b: bans, w: Number(field('winner')) || 0 });
  }
  return games;
}

const clean = name => { const key = String(name).toLowerCase().replace(/[^a-z0-9]/g, ''); return key && key !== 'none' ? key : ''; };
const slugify = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
async function readJson(file, fallback = null) { try { return JSON.parse(await readFile(file, 'utf8')); } catch { return fallback; } }
const idOf = page => page.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const daysBetween = (a, b) => (new Date(a) - new Date(b)) / 864e5;

export function patchRange(text) {
  const head = String(text).split(/\n==[^=]/)[0];
  const field = name => (head.match(new RegExp(`\\|\\s*${name}\\s*=\\s*([^\\n|}]*)`)) || [])[1] || '';
  const version = value => (String(value).match(/(\d+\.\d+\.\d+[a-z]?)/) || [])[1] || '';
  return { patch: version(field('patch')), epatch: version(field('epatch')) };
}

async function loadGames(item, today, todayIso) {
  const id = idOf(item.page);
  const file = path.join(CACHE_DIR, `${id}.json`);
  const cached = await readJson(file);
  const running = item.end >= todayIso || daysBetween(todayIso, item.end) <= 2;
  const known = cached && 'patch' in cached;
  if (cached && (flag('--recompute') || (known && !flag('--force') && !(running && cached.fetchedAt.slice(0, 10) !== todayIso)))) return cached;
  const { query: { prefixsearch } } = await call({ action: 'query', list: 'prefixsearch', pssearch: `${item.page}/`, pslimit: '30' });
  const titles = [item.page, ...prefixsearch.map(entry => entry.title)].filter((title, index, all) => all.indexOf(title) === index && !SKIP_PAGE.test(title.slice(item.page.length)));
  const games = [];
  let patch = '', epatch = '';
  for (let from = 0; from < titles.length; from += 8) {
    const { query: { pages } } = await call({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.slice(from, from + 8).join('|') });
    for (const page of pages) {
      if (!page.revisions) continue;
      const text = page.revisions[0].slots.main.content;
      // The infobox says on which game versions the tournament was played ("|patch=2.2.16 |epatch=2.2.23").
      if (page.title === item.page) { ({ patch, epatch } = patchRange(text)); }
      games.push(...parseGames(text));
    }
  }
  const entry = { id, page: item.page, name: item.name, tier: item.tier, prize: item.prize, start: item.start, end: item.end, patch, epatch, fetchedAt: today.toISOString(), games };
  await writeFile(file, JSON.stringify(entry) + '\n');
  return entry;
}

async function main() {
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  await mkdir(CACHE_DIR, { recursive: true });
  const previous = await readJson(OUT, null);
  // Patches of the live server, newest first; "majors" are the balance patches (2.2.23), hotfixes (2.2.16a) belong to theirs.
  const patchIndex = await readJson(path.join(root, 'content/patches/index.json'), { patches: [] });
  const livePatches = patchIndex.patches.filter(patch => patch.server !== 'test' && patch.released <= todayIso).sort((a, b) => b.released.localeCompare(a.released));
  const majors = livePatches.filter(patch => /^\d+\.\d+\.\d+$/.test(patch.version));
  const current = majors[0] || null;
  // Once a day, and at once when a new patch is out (a running tournament changes every day, and so does the window).
  if (!flag('--force') && !flag('--discover') && !flag('--recompute') && previous && previous.updated.slice(0, 10) === todayIso && previous.patch?.current === (current?.version || null)) {
    console.log(`pro-meta: already updated today for patch ${current?.version}, skipped`);
    return;
  }
  const widest = new Date(today.getTime() - WINDOW_STEPS.at(-1) * 864e5).toISOString().slice(0, 10);
  const candidates = (await discover(today)).filter(item => item.start <= todayIso && item.end >= widest);
  console.log(`pro-meta: ${candidates.length} tournaments ended since ${widest}`);
  if (flag('--discover')) { for (const item of candidates) console.log(`  T${item.tier} ${item.start}..${item.end}  $${item.prize}  ${item.name}`); return; }

  // The window follows the live server's balance patches, not a fixed number of days. Every game gets a patch: by its date,
  // corrected by the tournament's own range from Liquipedia (a league that kept the old client after a release stays on the
  // old patch). The current patch counts in full, every patch back at half the weight of the next one, and older patches
  // join only while the window has fewer than TARGET_GAMES games (60 days at most). On the day of a new patch there are no
  // games on it yet, so the window is the previous patch at the same relative weights: the tier list does not jump, and
  // the new patch takes over as its games come in.
  const majorOf = version => majors.find(patch => patch.version === String(version).replace(/[a-z]$/i, '')) || null;
  const byDate = day => majors.find(patch => patch.released <= day) || majors.at(-1) || null;
  const patchOfGame = (game, item) => {
    let patch = byDate(game.d);
    const end = item.epatch ? majorOf(item.epatch) : null, start = item.patch ? majorOf(item.patch) : null;
    if (patch && end && end.released < patch.released) patch = end;
    if (patch && start && start.released > patch.released) patch = start;
    return patch;
  };
  const stepsBack = patch => Math.max(0, majors.indexOf(patch));
  let chosen = [], prizeUsed = PRIZE_STEPS[0], windowGames = [], cutoff = widest, patchesUsed = 1;
  for (const step of PRIZE_STEPS) {
    const pool = [];
    const picked = new Map();
    for (const item of candidates.filter(candidate => candidate.prize >= step)) {
      const entry = await loadGames(item, today, todayIso);
      for (const game of entry.games) {
        if (game.d < widest || game.d > todayIso) continue;
        const patch = patchOfGame(game, entry);
        pool.push({ ...game, tier: item.tier, patch: patch?.version || null, back: patch ? stepsBack(patch) : majors.length, item });
      }
    }
    for (patchesUsed = 1; patchesUsed <= Math.max(1, majors.length); patchesUsed++) {
      windowGames = pool.filter(game => game.back < patchesUsed);
      if (windowGames.length >= TARGET_GAMES) break;
    }
    patchesUsed = Math.min(patchesUsed, Math.max(1, majors.length));
    for (const game of windowGames) picked.set(game.item.name, { ...game.item, games: (picked.get(game.item.name)?.games || 0) + 1 });
    chosen = [...picked.values()];
    prizeUsed = step;
    cutoff = windowGames.map(game => game.d).sort()[0] || widest;
    console.log(`  prize >= $${step}: ${windowGames.length} games from ${chosen.length} tournaments, patches ${majors.slice(0, patchesUsed).map(patch => patch.version).join(', ')}`);
    if (windowGames.length >= MIN_GAMES) break;
  }
  const patchStart = current?.released || widest;
  const heroesFile = await readJson(path.join(root, 'content/heroes.json'));
  const bySlug = Object.fromEntries(heroesFile.heroes.flatMap(hero => [[slugify(hero.en), hero.slug], [slugify(hero.slug), hero.slug]]));
  // Liquipedia often writes short forms (esme, paqu, obsi): exact name, a few fixed aliases, then a unique prefix.
  const aliases = { changee: 'change', popol: 'popol-and-kupa', popolkupa: 'popol-and-kupa', xb: 'x-borg', yz: 'yu-zhong', yss: 'yi-sun-shin', zx: 'zhuxin', val: 'valir', lapu: 'lapu-lapu', pove: 'phoveus', ls: 'lesley' };
  const keys = Object.keys(bySlug);
  const slugOf = name => {
    const key = slugify(name);
    if (!key || key === 'none') return null;
    if (bySlug[key]) return bySlug[key];
    if (aliases[key]) return aliases[key];
    const matches = new Set(keys.filter(candidate => key.length >= 3 && candidate.startsWith(key)).map(candidate => bySlug[candidate]));
    return matches.size === 1 ? [...matches][0] : null;
  };

  const heroes = Object.fromEntries(heroesFile.heroes.map(hero => [hero.slug, { presence: 0, pick: 0, ban: 0, win: null, games: 0, picks: 0, wins: 0 }]));
  const unknown = new Set();
  // Heroes whose balance changed in each live patch: the hero sections of the patch notes (buff, nerf, adjustment, rework,
  // new hero). Brawl-only tweaks (Zhuxin "DMG +16% >> +20%" in 2.2.23) and items or battlefield changes do not count.
  const touched = [];
  for (const patch of livePatches) {
    const source = await readJson(path.join(root, 'content/patches/source', `live-${patch.version}.json`));
    const slugs = new Set();
    for (const section of source?.sections || []) {
      const label = `${section.id || ''} ${section.title || ''}`;
      if (/brawl/i.test(label) || !/hero/i.test(label)) continue;
      for (const entry of section.entries || section.items || []) {
        if (entry.link?.type !== 'hero' || !['buff', 'nerf', 'adjust', 'rework', 'new'].includes(entry.type)) continue;
        const slug = slugOf(entry.link.name || entry.title || '');
        if (slug) slugs.add(slug);
      }
    }
    touched.push({ released: patch.released, version: patch.version, slugs });
  }
  const changedAfter = new Map();
  const changedSince = day => {
    if (!changedAfter.has(day)) changedAfter.set(day, new Set(touched.filter(patch => patch.released > day).flatMap(patch => [...patch.slugs])));
    return changedAfter.get(day);
  };
  // A hero's share has its own denominator: games before a change of that hero weigh half.
  let total = 0;
  const discount = {};
  for (const game of windowGames) {
    const age = Math.max(0, daysBetween(todayIso, game.d));
    const base = (TIER_WEIGHT[game.tier] ?? 0.4) * 0.5 ** (age / HALF_LIFE_DAYS) * 0.5 ** game.back;
    total += base;
    const changed = changedSince(majors.find(patch => patch.version === game.patch)?.released || game.d);
    for (const slug of changed) discount[slug] = (discount[slug] || 0) + base / 2;
    const heroWeight = slug => changed.has(slug) ? base / 2 : base;
    // A hero counts once per game: picked, or else banned (both teams may ban the same hero).
    const picked = new Map();
    game.p.forEach((name, index) => { const slug = slugOf(name); if (slug) picked.set(slug, index < 5 ? 1 : 2); else if (clean(name)) unknown.add(name); });
    const banned = new Set();
    for (const name of game.b) { const slug = slugOf(name); if (slug && !picked.has(slug)) banned.add(slug); else if (!slug && clean(name)) unknown.add(name); }
    for (const [slug, side] of picked) {
      const hero = heroes[slug];
      const weight = heroWeight(slug);
      hero.pick += weight; hero.presence += weight; hero.picks++; hero.games++;
      if (game.w && game.w === side) hero.wins++;
    }
    for (const slug of banned) { const weight = heroWeight(slug); heroes[slug].ban += weight; heroes[slug].presence += weight; heroes[slug].games++; }
  }
  for (const [slug, hero] of Object.entries(heroes)) {
    const denominator = total - (discount[slug] || 0);
    const pct = value => denominator > 0 ? Math.round(value / denominator * 10000) / 100 : 0;
    hero.presence = pct(hero.presence); hero.pick = pct(hero.pick); hero.ban = pct(hero.ban);
    hero.win = hero.picks >= 5 ? Math.round(hero.wins / hero.picks * 10000) / 100 : null;
    delete hero.wins;
  }
  if (unknown.size) console.warn(`pro-meta: unmatched hero names: ${[...unknown].join(', ')}`);
  // Lanes: Liquipedia lists the five picks of a team by position (EXP, Jungle, Mid, Gold, Roam); checked 30.11.2026, 82-91%
  // of picks of every tournament sit in the hero's usual slot. A longer horizon (every cached game of the last 60 days)
  // keeps flex picks (Freya in the gold lane, Masha roaming) from flickering with a few games.
  const laneCutoff = new Date(today.getTime() - LANE_DAYS * 864e5).toISOString().slice(0, 10);
  const seen = new Set();
  let laneGames = 0;
  for (const file of (await readdir(CACHE_DIR)).filter(name => name.endsWith('.json'))) {
    const entry = await readJson(path.join(CACHE_DIR, file));
    for (const game of entry?.games || []) {
      const key = game.d + game.p.join(',');
      if (game.d < laneCutoff || game.d > todayIso || seen.has(key)) continue;
      seen.add(key);
      laneGames++;
      game.p.forEach((name, index) => {
        const slug = slugOf(name);
        if (!slug) return;
        const lanes = heroes[slug].lanes ||= {};
        lanes[LANES[index % 5]] = (lanes[LANES[index % 5]] || 0) + 1;
      });
    }
  }
  const unused = Object.values(heroes).filter(hero => hero.presence === 0).length;
  const output = {
    updated: today.toISOString(), source: 'Liquipedia Mobile Legends (CC BY-SA)', windowDays: Math.round(daysBetween(todayIso, cutoff)), windowStart: cutoff, halfLifeDays: HALF_LIFE_DAYS, patch: { current: current?.version || null, since: patchStart, used: majors.slice(0, patchesUsed).map(patch => patch.version), games: Object.fromEntries(majors.slice(0, patchesUsed).map(patch => [patch.version, windowGames.filter(game => game.patch === patch.version).length])) }, minPrize: prizeUsed,
    games: windowGames.length, laneDays: LANE_DAYS, laneGames, tournaments: chosen.map(item => ({ name: item.name, tier: item.tier, prize: item.prize, end: item.end, games: item.games })), unused, heroes
  };
  await writeFile(OUT, JSON.stringify(output, null, 1) + '\n');
  console.log(`pro-meta: ${windowGames.length} games from ${chosen.length} tournaments since ${cutoff}, ${unused} heroes never drafted`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
