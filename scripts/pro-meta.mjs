// Professional-scene draft statistics for the tier list (internal calculation, not shown as such in the UI).
//
// Source: Liquipedia Mobile Legends (CC BY-SA), public MediaWiki API with an identifying User-Agent, gzip and the
// documented rate limit for cheap queries (one request per 2 s; this script never uses the 30 s "parse" action).
//
// Two live balance patches, up to 90 days. The M8 schedule feed already has per-map drafts.
// --cached rebuilds from committed data alone (including newly completed M8 maps).
// Usage: node scripts/pro-meta.mjs [--discover] [--force] [--cached]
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
// The window follows the balance patches of the live server (see main): the current patch, with the previous one as a prior.
export const WINDOW_DAYS = 30;
const MIN_GAMES = 150;                                   // below this (both patches) the prize threshold steps down
const TIER_WEIGHT = { 1: 1, 2: 0.7, 3: 0.45 };           // S, A, B
// Freshness inside a patch: a game loses half its weight every 21 days, so the late weeks of a patch count more than its
// first days, but one fresh tournament does not outweigh the rest.
const HALF_LIFE_DAYS = 21;
// The previous patch as a prior: worth PRIOR_GAMES games of the current one (PRIOR_CHANGED for a hero changed in the
// current patch: its old games say little), and PRIOR_WIN picks for the win rate (PRIOR_WIN_CHANGED if changed).
// Calibrated 01.12.2026 with the owner: 115 effective games on 2.2.23 -> the current patch is 59% of a share (85% for a
// changed hero); M8 with ~300 games -> 79%.
const PRIOR_GAMES = 80, PRIOR_CHANGED = 20, PRIOR_WIN = 20, PRIOR_WIN_CHANGED = 5;
// One tournament carries at most a third of a patch's weight (late November: ML Masters Series had 28 of the last 32 games).
const TOURNAMENT_CAP = 1 / 3;
// The previous patch is read back to its start, 90 days at most.
const MAX_DAYS = 90;
// The aimed-ban share of a hero leans on the overall share as if it had this many bans more.
const AIM_PRIOR = 30;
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

export function tournamentYears(today) {
  const y = today.getUTCFullYear(), m = today.getUTCMonth();
  return [y, ...(m < 3 ? [y - 1] : []), ...(m >= 9 ? [y + 1] : [])];
}

export function balancePatches(patches) {
  return patches.filter(p => /^\d+\.\d+\.\d+$|^S\d+\b/i.test(p.version));
}

export function priors(patch) {
  // A new season changes the map and economy even for untouched heroes.
  return /^S\d+\b/i.test(patch?.version) || patch?.stats?.heroes >= 35
    ? { base: 15, changed: 8 } : { base: PRIOR_GAMES, changed: PRIOR_CHANGED };
}

export function m8Drafts(event) {
  const games = [], seen = new Set();
  const rounds = [...event.wildcard.groups, ...event.wildcard.bracket.rounds, ...event.swiss.rounds, ...event.knockout.rounds];
  for (const round of rounds) for (const match of round.matches || []) {
    const d = match.day || match.at?.slice(0, 10);
    if (!d || !match.id) continue;
    for (const [i, map] of (match.games || []).entries()) {
      const key = `${match.id}:${i}`;
      const full = sides => sides?.length === 2 && sides.every(side => side.length === 5 && side.every(name => typeof name === 'string' && name.trim()));
      if (seen.has(key) || ![1, 2].includes(map.w) || !full(map.picks) || !full(map.bans)) continue;
      seen.add(key);
      games.push({ d, a: match.a, z: match.b, w: map.w, p: map.picks.flat(), b: map.bans.flat() });
    }
  }
  return { page: event.event, name: event.event, start: event.start, end: event.end, prize: event.prize, tier: 1, games };
}

export const tournamentRows = text => text.split(/<tr\b[^>]*class="[^"]*\btable2__row--body\b[^"]*"[^>]*>/i).slice(1);
async function discover(today) {
  const found = new Map();
  const years = tournamentYears(today);
  for (const year of years) {
    for (const tier of [1, 2, 3]) {
      const { expandtemplates } = await call({ action: 'expandtemplates', prop: 'wikitext', text: `{{TournamentsList|tier=${tier}|tiertype=none|year=${year}}}` });
      for (const row of tournamentRows(expandtemplates.wikitext)) {
        const link = row.match(/column__tournament"[^>]*>\[\[([^\]|]+)\|([^\]]+)\]\]/);
        const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
        const plain = cell => cell.replace(/<[^>]+>/g, '');
        const dateCell = cells.find(cell => /\b(20\d\d)\b/.test(plain(cell)) && /[A-Za-z]{3}\s+\d/.test(plain(cell)) && !/\[\[/.test(cell));
        const prizeCell = cells.find(cell => /^\s*\$[\d,]+/.test(plain(cell)));
        if (!link || !dateCell) continue;
        const range = parseRange(dateCell);
        const prize = prizeCell ? Number(plain(prizeCell).match(/\$([\d,]+)/)[1].replace(/,/g, '')) : 0;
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
  // The two teams of the match ({{Match |opponent1={{TeamOpponent|team spirit}} …}}) come before its maps.
  const teams = { 1: '', 2: '' };
  const scan = /\|\s*date\s*=\s*([^\n|]*)|\|\s*opponent([12])\s*=\s*\{\{\s*TeamOpponent\s*\|\s*([^|}\n]*)|\{\{Map([\s\S]*?)\}\}/g;
  for (const match of wikitext.matchAll(scan)) {
    if (match[1] !== undefined) { date = parseMatchDate(match[1]) || date; continue; }
    if (match[2] !== undefined) { teams[match[2]] = match[3].trim().toLowerCase(); continue; }
    const body = match[4];
    const field = key => (body.match(new RegExp(`\\|\\s*${key}\\s*=\\s*([^\\n|]*)`)) || [])[1]?.trim().toLowerCase() || '';
    const picks = [], bans = [];
    for (const team of [1, 2]) for (let i = 1; i <= 5; i++) { picks.push(field(`t${team}h${i}`)); bans.push(field(`t${team}b${i}`)); }
    if (!date || picks.some(name => !name) || bans.some(name => !name)) continue;
    games.push({ d: date, p: picks, b: bans, w: Number(field('winner')) || 0, a: teams[1], z: teams[2] });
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
  // Format 2: games carry both teams (for the aimed-ban measure); older cache files are read once more.
  const known = cached && cached.format === 2;
  if (cached && cached.prize !== item.prize) {
    cached.prize = item.prize;
    await writeFile(file, JSON.stringify(cached) + '\n');
  }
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
  const entry = { id, page: item.page, name: item.name, tier: item.tier, prize: item.prize, start: item.start, end: item.end, patch, epatch, format: 2, fetchedAt: today.toISOString(), games };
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
  const majors = balancePatches(livePatches);
  const current = majors[0];
  if (!current) throw new Error('No live balance patch, keeping previous tournament data');
  // Once a day, and at once when a new patch is out (a running tournament changes every day, and so does the window).
  if (!flag('--cached') && !flag('--force') && !flag('--discover') && !flag('--recompute') && previous && previous.refreshed === todayIso && previous.patch?.current === (current?.version || null)) {
    console.log(`pro-meta: already updated today for patch ${current?.version}, skipped`);
    return;
  }
  const prior = priors(current);
  const earlier = majors[1] || null;
  const limit = new Date(today.getTime() - MAX_DAYS * 864e5).toISOString().slice(0, 10);
  const widest = earlier && earlier.released > limit ? earlier.released : limit;
  const m8 = m8Drafts(await readJson(path.join(root, 'content/m8.json')));
  const readCache = async () => Promise.all((await readdir(CACHE_DIR)).filter(f => f.endsWith('.json')).sort().map(f => readJson(path.join(CACHE_DIR, f))));
  const cached = flag('--cached') ? await readCache() : null;
  const isM8 = item => /^m8 world championship(?:\/|$)/i.test(item.page.replace(/_/g, ' '));
  const sources = cached || await discover(today);
  const candidates = [...sources.filter(item => !isM8(item)), m8]
    .filter(item => item.start <= todayIso && item.end >= widest)
    .sort((a, b) => b.end.localeCompare(a.end) || a.page.localeCompare(b.page));
  console.log(`pro-meta: ${candidates.length} tournaments ended since ${widest}`);
  if (flag('--discover')) { for (const item of candidates) console.log(`  T${item.tier} ${item.start}..${item.end}  $${item.prize}  ${item.name}`); return; }
  const majorOf = version => majors.find(patch => patch.version === String(version).replace(/[a-z]$/i, '')) || null;
  const byDate = day => majors.find(patch => patch.released <= day) || majors.at(-1) || null;
  const patchOfGame = (game, item) => {
    let patch = byDate(game.d);
    const end = item.epatch ? majorOf(item.epatch) : null, start = item.patch ? majorOf(item.patch) : null;
    if (patch && end && end.released < patch.released) patch = end;
    if (patch && start && start.released > patch.released) patch = start;
    return patch;
  };
  let chosen = [], prizeUsed = PRIZE_STEPS[0], curGames = [], prevGames = [];
  for (const step of PRIZE_STEPS) {
    curGames = []; prevGames = [];
    const picked = new Map();
    for (const item of candidates.filter(candidate => candidate.prize >= step)) {
      const entry = item.games ? item : await loadGames(item, today, todayIso);
      for (const game of entry.games) {
        if (![1, 2].includes(game.w) || game.d < widest || game.d > todayIso) continue;
        const patch = patchOfGame(game, entry);
        const target = patch === current ? curGames : patch === earlier ? prevGames : null;
        if (!target) continue;
        target.push({ ...game, tier: item.tier, t: item.name });
        picked.set(item.name, { ...item, games: (picked.get(item.name)?.games || 0) + 1 });
      }
    }
    chosen = [...picked.values()];
    prizeUsed = step;
    console.log(`  prize >= $${step}: patch ${current?.version} ${curGames.length} games, previous ${earlier?.version || '-'} ${prevGames.length} games, ${chosen.length} tournaments`);
    if (curGames.length + prevGames.length >= MIN_GAMES) break;
  }
  const windowGames = [...curGames, ...prevGames];
  if (!windowGames.length) throw new Error('Empty tournament window, retaining previous statistics');
  const cutoff = windowGames.map(game => game.d).sort()[0] || widest;
  const patchStart = current?.released || widest;
  const heroesFile = await readJson(path.join(root, 'content/heroes.json'));
  const bySlug = Object.fromEntries(heroesFile.heroes.flatMap(hero => [[slugify(hero.en), hero.slug], [slugify(hero.slug), hero.slug]]));
  // Liquipedia often writes short forms (esme, paqu, obsi): exact name, a few fixed aliases, then a unique prefix.
  const aliases = { changee: 'change', popol: 'popol-and-kupa', popolkupa: 'popol-and-kupa', xb: 'x-borg', yz: 'yu-zhong', yss: 'yi-sun-shin', zx: 'zhuxin', val: 'valir', lapu: 'lapu-lapu', pove: 'phoveus', ls: 'lesley', matilda: 'mathilda' };
  const keys = Object.keys(bySlug);
  const slugOf = name => {
    const key = slugify(name);
    if (!key || key === 'none') return null;
    if (bySlug[key]) return bySlug[key];
    if (aliases[key]) return aliases[key];
    const matches = new Set(keys.filter(candidate => key.length >= 3 && candidate.startsWith(key)).map(candidate => bySlug[candidate]));
    return matches.size === 1 ? [...matches][0] : null;
  };
  // Heroes whose balance changed in the current patch: the hero sections of its notes (buff, nerf, adjustment, rework,
  // new hero). Brawl-only tweaks (Zhuxin "DMG +16% >> +20%" in 2.2.23) and items or battlefield changes do not count.
  const changedNow = new Set();
  if (current) {
    const source = await readJson(path.join(root, 'content/patches/source', `${current.id || `live-${current.version.toLowerCase()}`}.json`));
    for (const section of source?.sections || []) {
      const label = `${section.id || ''} ${section.title || ''}`;
      if (/brawl/i.test(label) || !/hero/i.test(label)) continue;
      for (const entry of section.entries || section.items || []) {
        if (entry.link?.type !== 'hero' || !['buff', 'nerf', 'adjust', 'rework', 'new'].includes(entry.type)) continue;
        const slug = slugOf(entry.link.name || entry.title || '');
        if (slug) changedNow.add(slug);
      }
    }
    // A hotfix of the current patch (2.2.23a) changes heroes too.
    for (const patch of livePatches.filter(item => item.released >= current.released && item.version !== current.version)) {
      const source = await readJson(path.join(root, 'content/patches/source', `${patch.id || `live-${patch.version.toLowerCase()}`}.json`));
      for (const section of source?.sections || []) for (const entry of section.entries || section.items || []) {
        if (entry.link?.type === 'hero' && !/brawl/i.test(`${section.id || ''} ${section.title || ''}`)) { const slug = slugOf(entry.link.name || ''); if (slug) changedNow.add(slug); }
      }
    }
  }
  const unknown = new Set();
  // One patch: shares with tournament level and freshness, one tournament at most TOURNAMENT_CAP of the weight.
  const estimate = games => {
    const rows = games.map(game => ({ game, w: (TIER_WEIGHT[game.tier] ?? 0.4) * 0.5 ** (Math.max(0, daysBetween(todayIso, game.d)) / HALF_LIFE_DAYS) }));
    const sum = rows.reduce((total, row) => total + row.w, 0);
    const byTournament = {};
    for (const row of rows) byTournament[row.game.t] = (byTournament[row.game.t] || 0) + row.w;
    if (Object.keys(byTournament).length > 3) for (const row of rows) { const share = byTournament[row.game.t]; if (share > sum * TOURNAMENT_CAP) row.w *= sum * TOURNAMENT_CAP / share; }
    const out = {};
    let W = 0, W2 = 0;
    for (const { game, w } of rows) {
      W += w; W2 += w * w;
      // A hero counts once per game: picked, or else banned (both teams may ban the same hero).
      const picked = new Map();
      game.p.forEach((name, index) => { const slug = slugOf(name); if (slug) picked.set(slug, index < 5 ? 1 : 2); else if (clean(name)) unknown.add(name); });
      const banned = new Set();
      for (const name of game.b) { const slug = slugOf(name); if (slug && !picked.has(slug)) banned.add(slug); else if (!slug && clean(name)) unknown.add(name); }
      const row = slug => out[slug] ||= { pick: 0, ban: 0, picks: 0, games: 0, winW: 0, pickW: 0, pickW2: 0 };
      for (const [slug, side] of picked) {
        const hero = row(slug);
        hero.pick += w; hero.picks++; hero.games++; hero.pickW += w; hero.pickW2 += w * w;
        if (game.w && game.w === side) hero.winW += w;
      }
      for (const slug of banned) { const hero = row(slug); hero.ban += w; hero.games++; }
    }
    return { W, n: W2 > 0 ? W * W / W2 : 0, heroes: out };
  };
  const cur = estimate(curGames), prev = estimate(prevGames);
  // Aimed bans. A team may ban what one opponent plays well (a signature hero) rather than a strong hero. For every ban of
  // the window: does the opponent play that hero (2+ picks in the same tournament), against how often that would happen by
  // chance (the share of the other teams of the tournament that play it)? The excess is the part of a hero's bans aimed at
  // players; that part does not count as the hero's strength. Measured 01.12.2026 on 11,807 bans of eight leagues: 12% of all
  // bans, almost all on niche heroes (Arlott 72% of bans against his players, 19% by chance), none on the meta ones
  // (Esmeralda 79% / 75%). A hero with few bans leans on the overall share (AIM_PRIOR bans).
  const aim = (() => {
    const byTournament = {};
    for (const game of windowGames) if (game.a && game.z) (byTournament[game.t] ||= []).push(game);
    const rows = {};
    let n = 0, obs = 0, exp = 0;
    for (const games of Object.values(byTournament)) {
      const pool = {};
      for (const game of games) [game.a, game.z].forEach((team, side) => { for (const name of game.p.slice(side * 5, side * 5 + 5)) { const slug = slugOf(name); if (slug) { (pool[team] ||= {})[slug] = (pool[team][slug] || 0) + 1; } } });
      const teams = Object.keys(pool);
      for (const game of games) {
        [[game.a, game.z, 0], [game.z, game.a, 1]].forEach(([by, vs, side]) => {
          for (const name of game.b.slice(side * 5, side * 5 + 5)) {
            const slug = slugOf(name);
            if (!slug) continue;
            const others = teams.filter(team => team !== by);
            if (!others.length) continue;
            const user = (pool[vs]?.[slug] || 0) >= 2 ? 1 : 0;
            const chance = others.filter(team => (pool[team]?.[slug] || 0) >= 2).length / others.length;
            const row = rows[slug] ||= { n: 0, obs: 0, exp: 0 };
            row.n++; row.obs += user; row.exp += chance; n++; obs += user; exp += chance;
          }
        });
      }
    }
    const overall = n ? Math.max(0, (obs - exp) / n) : 0;
    const out = Object.fromEntries(Object.entries(rows).map(([slug, row]) => [slug, Math.round((Math.max(0, row.obs - row.exp) + AIM_PRIOR * overall) / (row.n + AIM_PRIOR) * 100) / 100]));
    return { out, overall: Math.round(overall * 1000) / 1000, bans: n };
  })();
  const heroes = {};
  const pct = (value, total) => total > 0 ? value / total * 100 : 0;
  for (const hero of heroesFile.heroes) {
    const changed = changedNow.has(hero.slug);
    const k = Math.min(prev.n, changed ? prior.changed : prior.base);
    const N = cur.n;
    const c = cur.heroes[hero.slug] || {}, b = prev.heroes[hero.slug] || {};
    const blend = (x, y) => N + k > 0 ? (N * x + k * y) / (N + k) : 0;
    const pick = blend(pct(c.pick || 0, cur.W), pct(b.pick || 0, prev.W)), ban = blend(pct(c.ban || 0, cur.W), pct(b.ban || 0, prev.W));
    // Win rate: the current patch's picks plus at most PRIOR_WIN picks' worth of the previous patch (fewer if changed).
    const nc = c.pickW2 > 0 ? c.pickW * c.pickW / c.pickW2 : 0, np = b.pickW2 > 0 ? b.pickW * b.pickW / b.pickW2 : 0;
    const wc = c.pickW > 0 ? c.winW / c.pickW * 100 : 0, wp = b.pickW > 0 ? b.winW / b.pickW * 100 : 0;
    const kp = Math.min(np, changed ? PRIOR_WIN_CHANGED : PRIOR_WIN);
    const picks = (c.picks || 0) + (b.picks || 0);
    heroes[hero.slug] = {
      presence: Math.round((pick + ban) * 100) / 100, pick: Math.round(pick * 100) / 100, ban: Math.round(ban * 100) / 100,
      win: picks >= 5 && nc + kp > 0 ? Math.round((nc * wc + kp * wp) / (nc + kp) * 100) / 100 : null,
      games: (c.games || 0) + (b.games || 0), picks, winPicks: Math.round((nc + kp) * 10) / 10,
      aim: aim.out[hero.slug] ?? aim.overall,
      ...(changed ? { changed: current.version } : {})
    };
  }
  if (unknown.size) console.warn(`pro-meta: unmatched hero names: ${[...unknown].join(', ')}`);
  // Lanes: Liquipedia lists the five picks of a team by position (EXP, Jungle, Mid, Gold, Roam); checked 30.11.2026, 82-91%
  // of picks of every tournament sit in the hero's usual slot. A longer horizon (every cached game of the last 60 days)
  // keeps flex picks (Freya in the gold lane, Masha roaming) from flickering with a few games.
  const laneCutoff = new Date(today.getTime() - LANE_DAYS * 864e5).toISOString().slice(0, 10);
  const seen = new Set();
  let laneGames = 0;
  const laneSources = cached || await readCache();
  for (const entry of [...laneSources.filter(item => !isM8(item)), m8]) {
    for (const game of entry?.games || []) {
      const key = game.d + game.p.join(',');
      if (![1, 2].includes(game.w) || game.d < laneCutoff || game.d > todayIso || seen.has(key)) continue;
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
    updated: today.toISOString(), refreshed: flag('--cached') ? previous?.refreshed : todayIso, source: 'Liquipedia Mobile Legends (CC BY-SA)', windowDays: Math.round(daysBetween(todayIso, cutoff)), windowStart: cutoff, halfLifeDays: HALF_LIFE_DAYS, patch: { current: current?.version || null, since: patchStart, previous: earlier?.version || null, games: { current: curGames.length, previous: prevGames.length }, effective: { current: Math.round(cur.n), previous: Math.round(prev.n) }, prior, currentWeight: cur.n ? Math.round(cur.n / (cur.n + Math.min(prev.n, prior.base)) * 100) : 0, changed: [...changedNow] }, aimedBans: { overall: aim.overall, bans: aim.bans }, minPrize: prizeUsed,
    games: windowGames.length, laneDays: LANE_DAYS, laneGames, tournaments: chosen.map(item => ({ name: item.name, tier: item.tier, prize: item.prize, end: item.end, games: item.games })), unused, heroes
  };
  if (flag('--cached') && previous && JSON.stringify({ ...output, updated: previous.updated }) === JSON.stringify(previous)) return;
  await writeFile(OUT, JSON.stringify(output, null, 1) + '\n');
  console.log(`pro-meta: ${windowGames.length} games from ${chosen.length} tournaments since ${cutoff}, ${unused} heroes never drafted`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
