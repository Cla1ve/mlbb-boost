// Teams of M8 for the /m8/<team>.html pages: roster, team facts, achievements and the heroes the team drafted on its
// way to M8 (the games of its qualifier). Source: Liquipedia Mobile Legends, the public MediaWiki API with an identified
// client and the documented pace (one request per 2.6 s, no "parse" action). Facts only: no texts are copied.
//
// Writes content/esports/teams.json and caches qualifier games in content/esports/qualifiers/<id>.json (a finished
// qualifier is read once, a running one at most once a day).
// Usage: node scripts/esports-teams.mjs [--force] [--if-stale]   (--if-stale: skip when the file is under 3 days old)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { templates, parseMatch } from './m8-data.mjs';

const root = path.resolve(import.meta.dirname, '..');
const API = 'https://liquipedia.net/mobilelegends/api.php';
const AGENT = 'mlbb-meta-research/1.0 (tournament draft statistics; low request rate; non-commercial)';
const OUT = path.join(root, 'content/esports/teams.json');
const QUAL_DIR = path.join(root, 'content/esports/qualifiers');
const args = process.argv.slice(2);
const flag = name => args.includes(name);

let last = 0;
async function call(params) {
  const wait = last + 2600 - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  for (let attempt = 1; attempt <= 3; attempt++) {
    last = Date.now();
    const response = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`, { headers: { 'user-agent': AGENT, 'accept-encoding': 'gzip' }, signal: AbortSignal.timeout(45000) });
    if (response.status === 429 || response.status >= 500) { await new Promise(resolve => setTimeout(resolve, 30000 * attempt)); continue; }
    if (!response.ok) throw new Error(`Liquipedia ${response.status}`);
    const json = await response.json();
    if (json.error) throw new Error(`Liquipedia error: ${json.error.code}`);
    return json;
  }
  throw new Error('Liquipedia is rate limiting this client; try again later');
}
const readJson = (file, fallback = null) => readFile(file, 'utf8').then(JSON.parse).catch(() => fallback);
const strip = text => String(text).replace(/<!--[\s\S]*?-->/g, '');
export const teamSlug = name => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = html => String(html).replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#32;/g, ' ').replace(/&colon;/g, ':').replace(/\s+/g, ' ').trim();

// Roster table of {{ActiveSquadAuto}}: country from the flag file (ru_hd.png), nickname, real name, position, join date.
export function parseRoster(html) {
  const head = (String(html).match(/<tr class="table2__row--head[^"]*">([\s\S]*?)<\/tr>/) || [])[1] || '';
  const columns = [...head.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(match => plain(match[1]).toLowerCase());
  const at = (name, fallback) => { const index = columns.findIndex(column => column.startsWith(name)); return index < 0 ? fallback : index; };
  const ID = at('id', 0), NAME = at('name', 1), POSITION = at('position', 2), JOINED = at('join', 3);
  const rows = String(html).split('<tr class="table2__row--body"').slice(1);
  return rows.map(row => {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
    if (cells.length < 2) return null;
    const idCell = cells[ID] || '';
    const flag = (idCell.match(/\[\[File:([a-z]{2})(?:-[a-z]+)?_hd\.png/i) || [])[1] || '';
    const links = [...idCell.matchAll(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g)].filter(match => !/^File:/i.test(match[1]));
    const link = links.at(-1);
    const nick = link ? (link[2] || link[1]).trim() : plain(idCell);
    return { nick, page: link ? link[1].trim() : nick, country: flag.toUpperCase(), name: plain(cells[NAME] || ''), position: plain(cells[POSITION] || ''), joined: (plain(cells[JOINED] || '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0], ...(/fa-crown/.test(row) ? { captain: true } : {}) };
  }).filter(player => player && player.nick);
}

// Rosters a tournament page lists for its teams ({{Opponent|team|players={{Persons|{{Person|Nick|role=exp}}…}}}}): the
// fallback for a team without its own Liquipedia page.
const ROLE_POSITION = { exp: 'EXP Lane', jgl: 'Jungler', mid: 'Middle', gold: 'Gold Lane', roam: 'Roamer', flex: 'Flex', coach: 'Coach', analyst: 'Analyst' };
export function tournamentRosters(text) {
  const out = {};
  for (const opponent of templates(strip(text), 'Opponent')) {
    if (!opponent.named.players) continue;
    const key = (opponent.list[0] || '').trim().toLowerCase();
    if (!key) continue;
    out[key] = templates(opponent.named.players, 'Person').filter(person => person.named.status !== 'former' && person.named.type !== 'staff' && (person.list[0] || '').trim())
      .map(person => ({ nick: person.list[0].trim(), page: person.list[0].trim(), country: String(person.named.flag || '').toUpperCase().slice(0, 2), name: '', position: ROLE_POSITION[person.named.role] || '', joined: '', ...(person.named.status === 'sub' ? { sub: true } : {}) }));
  }
  return out;
}

// Achievements table: date, place, tier, tournament, result, prize.
export function parseAchievements(html) {
  return String(html).split('<tr class="table2__row--body').slice(1).map(row => {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
    if (cells.length < 6) return null;
    const date = (plain(cells[0]).match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
    const place = plain(cells[1]);
    const tier = plain(cells[2]).replace(/-Tier.*/, '');
    const tournament = plain(cells[4]);
    const result = plain(cells[5]).replace(/\s*:\s*/, ':');
    const prize = plain(cells.at(-1));
    return date && tournament ? { date, place, tier, tournament, result: /^\d+:\d+$/.test(result) ? result : '', prize: /^\$[\d,]+$/.test(prize) ? prize : '' } : null;
  }).filter(Boolean);
}

const INFO_KEYS = ['location', 'location2', 'region', 'created', 'website', 'telegram', 'youtube', 'vk', 'twitter', 'instagram', 'facebook', 'tiktok'];
export function parseInfobox(text) {
  const info = templates(strip(text), 'Infobox team')[0]?.named || {};
  const out = {};
  for (const key of INFO_KEYS) if (info[key]) out[key] = plain(info[key]);
  // "{{Org}}: 2015-12-06<br>{{ML}}: 2024-03-07": the MLBB date when there is one.
  if (info.created) out.created = ((info.created.match(/\{\{ML\}\}\s*:\s*(\d{4}-\d{2}-\d{2})/) || info.created.match(/(\d{4}-\d{2}-\d{2})/) || [])[1]) || '';
  return out;
}

// Qualifier games with both teams named: the match list of every stage page of the tournament.
async function qualifierGames(route, todayIso) {
  const id = route.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const file = path.join(QUAL_DIR, `${id}.json`);
  const cached = await readJson(file);
  const fresh = cached && cached.rosters && (cached.finished || cached.fetchedAt.slice(0, 10) === todayIso);
  if (cached && fresh && !flag('--force')) return cached;
  const page = route.replace(/_/g, ' ');
  const { query: { prefixsearch } } = await call({ action: 'query', list: 'prefixsearch', pssearch: `${page}/`, pslimit: '30' });
  const titles = [page, ...prefixsearch.map(entry => entry.title)].filter((title, index, all) => all.indexOf(title) === index && !/statistics|results|prize|teams|rosters|qualifier\/|broadcast/i.test(title.slice(page.length)));
  const matches = [];
  let end = '', rosters = {};
  for (let from = 0; from < titles.length; from += 8) {
    const { query } = await call({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.slice(from, from + 8).join('|'), redirects: '1' });
    for (const entry of query.pages) {
      const text = strip(entry.revisions?.[0].slots.main.content || '');
      if (entry.title === page) { end = (templates(text, 'Infobox league')[0]?.named.edate || '').trim(); rosters = tournamentRosters(text); }
      for (const match of templates(text, 'Match')) {
        const parsed = parseMatch(`{{Match|${Object.entries(match.named).map(([key, value]) => `${key}=${value}`).join('|')}}}`);
        if (parsed?.a && parsed?.b && parsed.games?.length) matches.push({ a: parsed.a, b: parsed.b, day: parsed.day, winner: parsed.winner, games: parsed.games.map(game => ({ w: game.w, picks: game.picks })) });
      }
    }
  }
  const entry = { route, fetchedAt: new Date().toISOString(), finished: Boolean(end && end < todayIso), end, rosters, matches };
  await writeFile(file, JSON.stringify(entry) + '\n');
  return entry;
}

// One request expands the canonical page name of every template key ("srg.og" -> "Selangor Red Giants").
async function canonicalNames(keys) {
  if (!keys.length) return {};
  const text = keys.map((key, i) => `${i}@@A@@{{TeamPage|${key}}}@@Z@@`).join('\n');
  const { expandtemplates } = await call({ action: 'expandtemplates', prop: 'wikitext', text });
  const out = {};
  for (const line of expandtemplates.wikitext.split('@@Z@@')) {
    const [index, name] = line.trim().split('@@A@@');
    if (keys[Number(index)] && name && !/error|<|\{/.test(name)) out[keys[Number(index)]] = name.trim();
  }
  return out;
}

async function main() {
  const previous = await readJson(OUT);
  if (flag('--if-stale') && previous && (Date.now() - Date.parse(previous.updated)) / 864e5 < 3) { console.log(`esports-teams: data from ${previous.updated.slice(0, 10)} is fresh, skipped`); return; }
  await mkdir(QUAL_DIR, { recursive: true });
  const todayIso = new Date().toISOString().slice(0, 10);
  const m8 = JSON.parse(await readFile(path.join(root, 'content/m8.json'), 'utf8'));
  const entries = [...m8.participants.swiss.map(entry => ({ ...entry, start: 'swiss' })), ...m8.participants.wildcard.map(entry => ({ ...entry, start: 'wildcard' }))].filter(entry => entry.name);
  const keyOf = name => name.toLowerCase();
  const teams = {};
  for (const entry of entries) {
    const key = keyOf(entry.name);
    const info = m8.teams[key] || { name: entry.name };
    teams[key] = { name: info.name, short: info.short || '', logo: info.logo || '', slug: teamSlug(info.name), start: entry.start, route: entry.route, place: entry.place };
  }
  const keys = Object.keys(teams);

  // 1. Team pages: the infobox.
  for (let from = 0; from < keys.length; from += 8) {
    const titles = keys.slice(from, from + 8).map(key => teams[key].name);
    const { query } = await call({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: titles.join('|'), redirects: '1' });
    const redirects = Object.fromEntries((query.redirects || []).map(item => [item.to, item.from]));
    const normalized = Object.fromEntries((query.normalized || []).map(item => [item.to, item.from]));
    for (const page of query.pages) {
      const asked = redirects[page.title] || page.title;
      const original = normalized[asked] || asked;
      const key = keys.find(k => teams[k].name === original || teams[k].name === page.title);
      if (!key || !page.revisions) continue;
      teams[key].page = page.title;
      Object.assign(teams[key], parseInfobox(page.revisions[0].slots.main.content));
    }
  }
  // 2. Roster and achievements: two auto tables expanded in the context of the team page.
  for (const key of keys) {
    const team = teams[key];
    if (!team.page) continue;
    try {
      const { expandtemplates } = await call({ action: 'expandtemplates', prop: 'wikitext', title: team.page, text: '{{ActiveSquadAuto}}\n@@SPLIT@@\n{{Team achievements table}}' });
      const [squad, achievements] = expandtemplates.wikitext.split('@@SPLIT@@');
      team.roster = parseRoster(squad);
      team.achievements = parseAchievements(achievements).slice(0, 20);
    } catch (error) { console.warn(`esports-teams: ${team.name} roster skipped (${error.message})`); }
  }
  // 3. The heroes each team drafted in its qualifier (picks are listed by position: EXP, Jungle, Mid, Gold, Roam).
  const routes = [...new Set(entries.map(entry => entry.route).filter(Boolean))];
  const qualifiers = {};
  for (const route of routes) {
    try { qualifiers[route] = await qualifierGames(route, todayIso); } catch (error) { console.warn(`esports-teams: ${route} skipped (${error.message})`); }
  }
  const unknown = [...new Set(Object.values(qualifiers).flatMap(q => q.matches.flatMap(m => [m.a, m.b])).filter(k => k && !teams[k]))];
  const canon = await canonicalNames(unknown);
  const lookup = k => teams[k] ? k : canon[k] ? keyOf(canon[k]) : k;
  for (const key of keys) {
    const team = teams[key];
    const q = qualifiers[team.route];
    if (!q) continue;
    const games = [];
    for (const match of q.matches) {
      const side = lookup(match.a) === key ? 0 : lookup(match.b) === key ? 1 : -1;
      if (side < 0) continue;
      for (const game of match.games) if (game.picks[side]?.length === 5) games.push({ picks: game.picks[side], win: game.w === side + 1 });
    }
    // No roster of its own (Aurevia Team has no Liquipedia page): the roster the qualifier page lists.
    if (!team.roster?.length) {
      const listed = Object.entries(q.rosters || {}).find(([name]) => lookup(name) === key);
      if (listed) { team.roster = listed[1]; team.rosterFrom = team.route; }
    }
    team.qualifier = { games: games.length, wins: games.filter(game => game.win).length, picks: games.map(game => game.picks), won: games.map(game => game.win ? 1 : 0) };
  }
  const output = { updated: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), source: 'Liquipedia Mobile Legends (CC BY-SA)', teams };
  if (previous && Object.keys(previous.teams || {}).length > keys.length) throw new Error('esports-teams: fewer teams than before, keeping the previous file');
  await writeFile(OUT, JSON.stringify(output, null, 1) + '\n');
  console.log(`esports-teams: ${keys.length} teams, ${keys.filter(k => teams[k].roster?.length).length} rosters, ${keys.filter(k => teams[k].qualifier?.games).length} with qualifier games`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
