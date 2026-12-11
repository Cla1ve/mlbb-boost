// Builds per-hero pages and the /heroes/ hub as landing "guides" from content/heroes.json
// (official MOONTON hero statistics). Imported by site-build.mjs.
import { rankingGuides, LIST_DEFS, listUrl, members } from './hero-lists.mjs';
import { textHash } from './heroes-play.mjs';
const BOT_PRICE = '/order.html?type=hero';
// Date of the last content change on hero pages.
const UPDATED = '2026-11-23';
const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const RANK_ROWS = [['epic', 'Epic', 'Эпик', 'Epic'], ['legend', 'Legend', 'Легенда', 'Legend'], ['mythic', 'Mythic', 'Мифик', 'Mythic'], ['honor', 'Mythical_Honor', 'Честь', 'Honor'], ['glory', 'Mythical_Glory', 'Слава', 'Glory']];

// Official role and lane names (mobilelegends.com/hero, RU and EN versions).
const ROLE = {
  Tank: { ru: 'танк', plural: 'танки', gen: 'танков', en: 'tank', enPlural: 'tanks' },
  Fighter: { ru: 'боец', plural: 'бойцы', gen: 'бойцов', en: 'fighter', enPlural: 'fighters' },
  Assassin: { ru: 'убийца', plural: 'убийцы', gen: 'убийц', en: 'assassin', enPlural: 'assassins' },
  Mage: { ru: 'маг', plural: 'маги', gen: 'магов', en: 'mage', enPlural: 'mages' },
  Marksman: { ru: 'стрелок', plural: 'стрелки', gen: 'стрелков', en: 'marksman', enPlural: 'marksmen' },
  Support: { ru: 'поддержка', plural: 'герои поддержки', gen: 'героев поддержки', en: 'support', enPlural: 'supports' }
};
const LANE = {
  'EXP Lane': { ru: 'Линия опыта', gen: 'линии опыта', en: 'EXP Lane' },
  'Gold Lane': { ru: 'Линия золота', gen: 'линии золота', en: 'Gold Lane' },
  'Mid Lane': { ru: 'Средняя линия', gen: 'средней линии', en: 'Mid Lane' },
  Jungle: { ru: 'Лес', gen: 'леса', en: 'Jungle' },
  Roam: { ru: 'Роум', gen: 'роума', en: 'Roam' }
};
const LANE_ICONS = { 'EXP Lane': 'exp', 'Gold Lane': 'gold', 'Mid Lane': 'mid', Jungle: 'jungle', Roam: 'roam' };
const LANE_SHORT = { 'EXP Lane': ['Опыт', 'EXP'], 'Gold Lane': ['Золото', 'Gold'], 'Mid Lane': ['Мид', 'Mid'], Jungle: ['Лес', 'Jungle'], Roam: ['Роум', 'Roam'] };
const ROLE_HUB = { Tank: ['Лучшие танки', 'Best tanks'], Fighter: ['Лучшие бойцы', 'Best fighters'], Assassin: ['Лучшие убийцы', 'Best assassins'], Mage: ['Лучшие маги', 'Best mages'], Marksman: ['Лучшие стрелки', 'Best marksmen'], Support: ['Лучшая поддержка', 'Best supports'] };
const TIERS = ['S', 'A', 'B', 'C', 'D'];

// Tier = how contested a hero is in current drafts ("meta"), one rule for every hero, no per-hero values and no caps.
// Both sources measure the same thing on the same scale, the share of drafts in which the hero was picked or banned:
// 1. Tournaments: professional games (content/pro-meta.json: tournaments from $10,000 prize pools, a month of games that
//    grows to 45-60 days in the off-season until 400 games, weighted by tournament tier and freshness).
// 2. Ranked: the last 7 days in Mythical Glory, Immortal included (official MOONTON statistics). A pick rate there is a share
//    of all picks (ten per match) and a ban rate is a share of matches, so 10 * pick + ban is the share of matches in which
//    the hero was in the draft.
// Meta = 75% tournaments + 25% ranked: a hero the pros never draft tops out at 25, the edge of A (calibrated 30.11 on the
// feedback of experienced players: Sun, banned in 60% of Glory matches and never drafted by the pros, read as A at 65/35).
// With fewer than 150 tournament games the tournament share shrinks toward the ranked one.
// The win rate only nudges the result: below 48% it takes off up to 8 points (less when the pros draft the hero, since a low
// ranked win rate of a pro staple is about difficulty, not strength), above 52% it adds up to 4.
// Tiers halve: S is drafted in at least half of the games, A in a quarter, B in an eighth, C from 4%, D almost never.
// Tournament bans: the part of a hero's bans aimed at one opponent's signature hero does not count (pro.aim from
// pro-meta.mjs, measured on the window's games: 11% of all bans, up to a third for niche heroes, ~0 for the meta ones).
// Ranked bans keep full weight: there participation in the draft is pick + ban.
export const TIER_WEIGHTS = { pro: 0.75, ranked: 0.25 };
export const PRO_FULL_GAMES = 150;
export const TIER_CUTS = [['S', 50], ['A', 25], ['B', 12.5], ['C', 4]];
// A hero keeps yesterday's tier while its score stays within 1 point past the edge: the data move a little every day and
// without this margin heroes near an edge (29 of them on 30.11) would jump between tiers back and forth.
export const TIER_MARGIN = 1;
export const WIN_NUDGE = { low: 48, perPoint: 2, maxDown: 8, proImmune: 30, high: 52, maxUp: 4, proPicks: 15 };
// Lanes. A tier is per lane: the tournament part of the score is scaled by how much the hero belongs to the lane.
// Liquipedia lists the picks of a team by position (EXP, Jungle, Mid, Gold, Roam), so the last 60 days of pro games tell
// the share of the hero's games in each lane. With 10 or more pro picks:
//  - a lane with a quarter of the hero's games or more is a real option there: full score (Masha in the EXP lane 16% ->
//    0.64 of her score, Carmilla and Belerick 26-28% -> full, Aulus 9% -> 0.36, Paquito 6% -> 0.24);
//  - below a quarter the score falls in proportion;
//  - an official lane under 5% of the hero's games is left out (Harley in mid, Freya in the jungle);
//  - a lane that is not official is added with 8+ picks and a quarter of the hero's games (Freya in the gold lane).
// Heroes with fewer pro picks keep their official lanes at full score. (First version, 30.11: the factor was relative to
// the main lane and cut genuine flex picks too hard; recalibrated the same night.)
export const PRO_LANE = { picks: 8, share: 0.25, minPicks: 10, drop: 0.05, full: 0.25 };
const LANE_KEYS = { exp: 'EXP Lane', jungle: 'Jungle', mid: 'Mid Lane', gold: 'Gold Lane', roam: 'Roam' };
const LANE_ORDER = ['EXP Lane', 'Jungle', 'Mid Lane', 'Gold Lane', 'Roam'];
export function laneFactors(hero) {
  const counts = Object.fromEntries(Object.entries(hero.pro?.lanes || {}).map(([key, count]) => [LANE_KEYS[key], count]));
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const official = hero.lanes || [];
  const out = {};
  for (const lane of LANE_ORDER) {
    const count = counts[lane] || 0;
    const isOfficial = official.includes(lane);
    if (total < PRO_LANE.minPicks) { if (isOfficial) out[lane] = { factor: 1, share: total ? Math.round(count / total * 100) : null, official: true }; continue; }
    const share = count / total;
    const factor = Math.min(1, share / PRO_LANE.full);
    if (isOfficial && share >= PRO_LANE.drop) out[lane] = { factor, share: Math.round(share * 100), official: true };
    else if (!isOfficial && count >= PRO_LANE.picks && share >= PRO_LANE.share) out[lane] = { factor, share: Math.round(share * 100), official: false };
  }
  // A hero must stay somewhere: if nothing qualified, keep the official lanes.
  if (!Object.keys(out).length) for (const lane of official) out[lane] = { factor: 1, share: null, official: true };
  return out;
}
// Lanes the pros play the hero in beyond the official ones (shown on the profile as "in tournaments").
export function proLanes(hero) {
  return Object.entries(laneFactors(hero)).filter(([, item]) => !item.official).map(([lane, item]) => ({ lane, share: item.share }));
}
// The lanes a hero is listed in: the lane filter and the lane lists use this.
export const metaLanes = hero => Object.keys(laneFactors(hero));
// Ranks of the official statistics page (the 7-day tables). Glory is the top bracket and includes Immortal players;
// "top" is the mean of Mythic, Honor and Glory. Glory is the default: it is where drafts are contested hardest.
export const RANKS = [
  ['glory', 'Слава', 'Glory', 'Мифическая слава', 'Mythical Glory'],
  ['top', 'Мифик+', 'Mythic+', 'Мифик и выше', 'Mythic and above'],
  ['honor', 'Честь', 'Honor', 'Мифическая честь', 'Mythical Honor'],
  ['mythic', 'Мифик', 'Mythic', 'Мифик', 'Mythic'],
  ['legend', 'Легенда', 'Legend', 'Легенда', 'Legend'],
  ['epic', 'Эпик', 'Epic', 'Эпик', 'Epic'],
  ['all', 'Все', 'All', 'Все ранги', 'All ranks']
];
export const DEFAULT_RANK = 'glory';
const base30 = hero => ({ win: hero.win, pick: hero.pick, ban: hero.ban });
export const statsOf = (hero, key = DEFAULT_RANK) => (key === 'top' ? hero.top : hero.r7?.[key]) || hero.top || base30(hero);
const meta = hero => statsOf(hero);
// Ranked draft share: 10 * pick + ban (a pick rate is a share of all ten picks of a match, a ban rate a share of matches).
export const rankedDraft = (hero, key = DEFAULT_RANK) => { const m = statsOf(hero, key); return Math.min(100, 10 * m.pick + m.ban); };
export function rateHeroes(list, key = DEFAULT_RANK, proGames = list.proGames, previous = list.previousTiers || null) {
  const games = proGames ?? (list.some(hero => hero.pro?.presence > 0) ? PRO_FULL_GAMES : 0);
  const proWeight = TIER_WEIGHTS.pro * Math.min(1, games / PRO_FULL_GAMES);
  const raw = score => (TIER_CUTS.find(([, cut]) => score >= cut) || ['D'])[0];
  const ORDER = 'SABCD';
  // The tier with the margin: stay in the previous tier unless the score is more than TIER_MARGIN past the edge.
  const settle = (score, before) => {
    const now = raw(score);
    if (!before || before === now || Math.abs(ORDER.indexOf(before) - ORDER.indexOf(now)) !== 1) return now;
    const upper = ORDER[Math.min(ORDER.indexOf(before), ORDER.indexOf(now))];
    const edge = TIER_CUTS.find(([name]) => name === upper)[1];
    return Math.abs(score - edge) <= TIER_MARGIN ? before : now;
  };
  const rated = list.map(hero => {
    const m = statsOf(hero, key);
    const ranked = rankedDraft(hero, key);
    const pro = hero.pro?.presence || 0;
    // The tournament part: picks in full, bans without their aimed part. The shown share (pro) stays picks + bans.
    const proPart = hero.pro ? (hero.pro.pick || 0) + (1 - (hero.pro.aim || 0)) * (hero.pro.ban || 0) : 0;
    // The win rate of a rarely picked hero says little: pull it toward 50% by how often the hero is picked.
    const win = 50 + (m.win - 50) * (m.pick / (m.pick + 0.3));
    // A hero the pros pick 30+ times is judged by its tournament win rate (pulled toward 50% by 100 games); the others
    // by the ranked one, whose penalty fades for heroes the pros draft (a low ranked win rate of a pro staple is difficulty).
    // Effective picks: a pick of an older patch counts as PATCH_STEP of one (pro-meta.mjs); the win rate is weighted the same way.
    const proPicks = hero.pro?.winPicks ?? hero.pro?.picks ?? 0, proWin = hero.pro?.win;
    const useProWin = proPicks >= WIN_NUDGE.proPicks && proWin != null;
    const shrunk = useProWin ? 50 + (proWin - 50) * proPicks / (proPicks + 100) : win;
    let nudge = 0;
    if (shrunk < WIN_NUDGE.low) nudge = -Math.min(WIN_NUDGE.maxDown, (WIN_NUDGE.low - shrunk) * WIN_NUDGE.perPoint) * (useProWin ? 1 : 1 - Math.min(pro, WIN_NUDGE.proImmune) / WIN_NUDGE.proImmune);
    else if (shrunk > WIN_NUDGE.high) nudge = Math.min(WIN_NUDGE.maxUp, shrunk - WIN_NUDGE.high);
    const round = value => Math.round(Math.max(0, value) * 10) / 10;
    const score = round(proWeight * proPart + (1 - proWeight) * ranked + nudge);
    const factors = laneFactors(hero);
    // The tournament part follows the lane share. Ranked statistics have no lanes: the ranked part is split evenly between
    // the official lanes unless the pros show a bigger share (Masha, one official lane: all of it in EXP; Aulus, EXP and
    // jungle: half to each), and a lane only the pros use gets the pro share.
    const officialCount = Math.max(1, Object.values(factors).filter(f => f.official).length);
    const laneScores = Object.fromEntries(Object.entries(factors).map(([lane, f]) => [lane, round(proWeight * proPart * f.factor + (1 - proWeight) * ranked * (f.official ? Math.max(f.factor, 1 / officialCount) : f.factor) + nudge)]));
    const past = previous?.[hero.slug];
    const laneTiers = Object.fromEntries(Object.entries(laneScores).map(([lane, value]) => [lane, settle(value, past?.[2]?.[lane])]));
    // What the tournament part is worth in each lane (the table shows it with a lane chosen).
    const lanePro = Object.fromEntries(Object.entries(factors).map(([lane, f]) => [lane, Math.round(pro * f.factor * 10) / 10]));
    return { ...hero, winRank: hero.rank, presence: Math.round(ranked * 10) / 10, proPresence: pro, score, nudge: Math.round(nudge * 10) / 10, tier: settle(score, past?.[0]), lanePro,
      metaLanes: Object.keys(factors), laneScores, laneTiers, proLaneShares: proLanes(hero), winSource: useProWin ? 'pro' : 'ranked' };
  });
  // The order follows the score, so a table sorted by tier never mixes tiers.
  const sorted = [...rated].sort((a, b) => b.score - a.score || b.proPresence - a.proPresence || a.winRank - b.winRank);
  sorted.forEach((hero, index) => { hero.rank = index + 1; });
  return sorted;
}

export function heroGuides(data, academy = null, storyFallbacks = {}, { play = null, comboRu = {}, cases = {}, skins = null, patches = null, fullBuilds = null, catalogItems = null, lore = null, tierHistory = null } = {}) {
  const heroes = rateHeroes(data.heroes);
  const acad = academy?.heroes || {};
  const dict = academy || { items: {}, spells: {}, talents: {}, emblems: {} };
  const dayOf = stamp => stamp.slice(0, 10).split('-').map(Number);
  const hasTop = heroes.some(hero => hero.r7 || hero.top);
  const statsStamp = data.recentUpdated && hasTop ? data.recentUpdated : data.updated;
  const [year, month, day] = dayOf(statsStamp);
  const longDate = lang => lang === 'en' ? `${day} ${MONTHS_EN[month - 1]} ${year}` : `${day} ${MONTHS_RU[month - 1]} ${year} года`;
  // "ноябрь 2026" / "November 2026": the month of the statistics, for the meta title.
  const MONTHS_RU_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const persons = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'персонаж' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'персонажа' : 'персонажей'}`;
  // The tier is recounted daily from tournaments (pro-meta.json), while MOONTON's ranked stats can stay a few days old:
  // the title takes the month of the fresher of the two (Moscow date), so on 1 December it no longer says "ноябрь".
  const proDay = data.proUpdated ? new Date(Date.parse(data.proUpdated) + 3 * 3600e3).toISOString().slice(0, 10) : '';
  const [metaYear, metaMon] = dayOf(proDay > statsStamp.slice(0, 10) ? proDay : statsStamp);
  const metaMonth = lang => lang === 'en' ? `${MONTHS_EN[metaMon - 1]} ${metaYear}` : `${MONTHS_RU_NOM[metaMon - 1]} ${metaYear}`;
  const shortDate = lang => lang === 'en' ? `${day} ${MONTHS_EN[month - 1]}` : `${day} ${MONTHS_RU[month - 1]}`;
  const statsDay = statsStamp.slice(0, 10);
  const updated = statsDay > UPDATED ? statsDay : UPDATED;
  const bySlug = Object.fromEntries(heroes.map(hero => [hero.slug, hero]));
  const fmt = (value, lang, digits = 2) => lang === 'en' ? value.toFixed(digits) : value.toFixed(digits).replace('.', ',');
  const pct = (value, lang) => `${fmt(value, lang)}%`;
  const pct1 = (value, lang) => `${fmt(value, lang, 1)}%`;
  const signed = (value, lang) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmt(Math.abs(value), lang, 1)}`;
  const name = (hero, lang) => lang === 'en' ? hero.en : hero.ru;
  // Russian case forms: accusative (кто контрит Кагуру) and genitive (контрпики Кагуры).
  const acc = hero => cases[hero.slug]?.[0] || hero.ru;
  const gen = hero => cases[hero.slug]?.[1] || hero.ru;
  const playOf = hero => play?.heroes?.[hero.slug] || { combos: [], timeline: [] };
  // When a hero is strongest, judged from win rate by match length: early, late or even.
  const timing = (hero, lang) => {
    const rows = playOf(hero).timeline;
    if (rows.length < 4) return null;
    const avg = list => list.reduce((sum, row) => sum + row[2], 0) / list.length;
    const early = avg(rows.slice(0, 2)), late = avg(rows.slice(-2));
    const span = ([from, to]) => to ? `${from}–${to}` : `${from}+`;
    const low = Math.min(...rows.map(row => row[2])), high = Math.max(...rows.map(row => row[2]));
    const en = lang === 'en';
    const kind = early - late >= 1.2 ? 'early' : late - early >= 1.2 ? 'late' : 'even';
    // The quoted minutes come from the same half the sentence is about.
    const half = kind === 'late' ? rows.slice(-3) : rows.slice(0, 3);
    const best = [...half].sort((a, b) => b[2] - a[2])[0];
    const bestAt = best[1] ? (en ? `at ${span(best)} minutes` : `на ${span(best)} минутах`) : (en ? `after minute ${best[0]}` : `после ${best[0]}-й минуты`);
    const text = kind === 'early'
      ? (en ? `Stronger early: ${fmt(best[2], 'en', 1)}% ${bestAt}. Push your lane, take objectives and close the game before the lead fades.` : `Сильнее в начале: ${bestAt} выигрывает ${fmt(best[2], 'ru', 1)}%. Давите на линии, забирайте объекты и заканчивайте, пока преимущество не растаяло.`)
      : kind === 'late'
        ? (en ? `Stronger late: ${fmt(best[2], 'en', 1)}% ${bestAt}. Do not take risks early, farm and fight together with your team.` : `Сильнее в долгой игре: ${bestAt} выигрывает ${fmt(best[2], 'ru', 1)}%. Не рискуйте в начале, фармите и ввязывайтесь в драки вместе с командой.`)
        : (en ? `Even through the game, from ${fmt(low, 'en', 1)}% to ${fmt(high, 'en', 1)}%. Pick fights by your items rather than the clock.` : `Сила ровная всю игру, от ${fmt(low, 'ru', 1)}% до ${fmt(high, 'ru', 1)}%. Выбирайте драки по готовым предметам, а не по минутам.`);
    return { text, rows, span };
  };
  const COMBO_NAMES = { lane: ['На линии', 'Laning'], fight: ['В драке', 'Teamfight'], jungle: ['В лесу', 'Jungle'] };
  const comboText = (combo, lang) => lang === 'en' ? combo.en : comboRu[textHash(combo.en)] || '';
  const byScore = list => [...list].sort((a, b) => a.rank - b.rank);
  const withRole = role => byScore(heroes.filter(hero => hero.roles.includes(role)));
  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
  const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const roleName = (role, lang) => lang === 'en' ? ROLE[role].en : ROLE[role].ru;
  const roleList = (hero, lang) => hero.roles.map(role => roleName(role, lang)).join(lang === 'en' ? ' and ' : ' и ');
  const icon = (file, size = 20) => `<img src="/images/mlbb/filters/${file}.webp" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
  const rankLabel = (key, lang, full = false) => { const row = RANKS.find(item => item[0] === key); return lang === 'en' ? row[full ? 4 : 2] : row[full ? 3 : 1]; };
  const period = (lang, key = DEFAULT_RANK) => hasTop ? `${rankLabel(key, lang, true)}, ${lang === 'en' ? '7 days' : '7 дней'}` : (lang === 'en' ? 'All ranks, 30 days' : 'Все ранги, 30 дней');
  const rankIn = (lang, key = DEFAULT_RANK) => lang === 'en' ? `at ${rankLabel(key, lang, true)}` : `в ${({ glory: 'Мифической славе', top: 'Мифике и выше', honor: 'Мифической чести', mythic: 'Мифике', legend: 'Легенде', epic: 'Эпике', all: 'всех рангах' })[key]}`;
  const chip = (slug, lang, value = '') => {
    const hero = bySlug[slug];
    return `<a class="hero-chip" href="/heroes/${slug}.html"><img src="/images/heroes/${slug}.webp" width="96" height="96" alt="" loading="lazy" decoding="async"><span class="hero-chip__name">${esc(name(hero, lang))}</span>${value ? `<span class="hero-chip__value">${value}</span>` : ''}</a>`;
  };
  const section = (id, title, inner) => `<section class="atlas-section" id="${id}"><h2>${title}</h2>${inner}</section>`;
  const label = (entry, lang) => entry ? esc(lang === 'en' ? entry.en : entry.ru) : '';
  // Items link to their page in the item catalog (entry.slug comes from content/items.json); emblems and talents have no page.
  const gear = (entry, lang, size = 'md') => { if (!entry) return ''; const figure = `<figure class="gear gear--${size}">${entry.icon ? `<img src="${entry.icon}" width="72" height="72" alt="" decoding="async">` : ''}<figcaption>${label(entry, lang)}</figcaption></figure>`; return entry.slug ? `<a class="gear-link" href="/items/${entry.slug}.html">${figure}</a>` : figure; };
  // A vertical banner: the hero's official card art with the name on a solid bar. Used for every list of heroes in a profile.
  const banner = (slug, lang, tone = '') => `<a class="banner${tone ? ` banner--${tone}` : ''}"${tone ? '' : ` data-grade="${bySlug[slug].tier}"`} href="/heroes/${slug}.html"><img src="/images/heroes/art/${slug}.webp" width="240" height="390" alt="" loading="lazy" decoding="async"><span class="banner__bar">${esc(name(bySlug[slug], lang))}</span></a>`;
  const buildCard = (build, lang, index) => {
    const t = (ru, en) => lang === 'en' ? en : ru;
    const spell = dict.spells[build.spell];
    return `<article class="build" data-build="${index}"${index ? ' hidden' : ''}>
      <header class="build__head"><dl class="build__stats"><div><dt>${t('Победы', 'Win rate')}</dt><dd>${pct1(build.win, lang)}</dd></div><div><dt>${t('Выбор', 'Pick rate')}</dt><dd>${pct1(build.pick, lang)}</dd></div></dl></header>
      <div class="build__body">
        <section class="build__core"><h4>${t('Основные предметы', 'Core items')}</h4><ul class="core">${build.items.map(id => `<li>${gear(dict.items[id], lang, 'lg')}</li>`).join('')}</ul>${spell ? `<div class="build__spell"><h4>${t('Заклинание', 'Spell')}</h4><div class="spell">${spell.icon ? `<img src="${spell.icon}" width="48" height="48" alt="" decoding="async">` : ''}<span>${label(spell, lang)}</span></div></div>` : ''}</section>
        <section class="build__talents"><h4>${t('Эмблема и таланты', 'Emblem and talents')}</h4><div class="tree">${gear(dict.emblems[build.emblem], lang, 'round')}<svg class="tree__lines" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 50H16M16 50C36 50 36 16.67 64 16.67M16 50H64M16 50C36 50 36 83.33 64 83.33"/></svg><ul class="tree__leaves">${build.talents.map(id => `<li>${gear(dict.talents[id], lang, 'leaf')}</li>`).join('')}</ul></div></section>
      </div>
    </article>`;
  };
  const skillNo = (index, total, lang) => index === 0 ? (lang === 'en' ? 'Passive' : 'Пассивный') : index === total - 1 ? (lang === 'en' ? 'Ultimate' : 'Ультимейт') : (lang === 'en' ? `Skill ${index}` : `${index}-й навык`);
  // Official skill text arrives as plain lines: bold the lead-in ("Name": ...) and turn the placeholder level into words.
  // Attribute icons the game puts in skill texts (⟦1005⟧ from scripts/heroes-academy.mjs): a small label like the in-game icon.
  const STAT_CODES = { 1005: ['ОЗ', 'HP'], 1997: ['ОЗ', 'HP'], 1998: ['макс. ОЗ', 'Max HP'], 1020: ['физ. атака', 'Physical Attack'], 1030: ['маг. сила', 'Magic Power'], 1060: ['физ. защита', 'Physical Defense'], 1070: ['маг. защита', 'Magic Defense'], 1999: ['гибр. защита', 'Hybrid Defense'] };
  const statIcons = (html, lang) => html.replace(/⟦(\d{4})⟧/g, (_, code) => STAT_CODES[code] ? `<span class="stat-ico">${STAT_CODES[code][lang === 'en' ? 1 : 0]}</span>` : '');
  const skillText = (desc, lang) => statIcons(String(desc || '').replace(/\s*\*\s*Hero Level/gi, lang === 'en' ? ' × hero level' : ' × ур. героя').replace(/Hero Level/gi, lang === 'en' ? 'hero level' : 'ур. героя')
    .split(/\n+/).filter(Boolean).map(line => {
      const lead = line.match(/^([^"\n:]{0,32}"[^"]{2,42}"|[^"\n:]{3,42}):\s+(.*)$/s);
      return lead ? `<p><strong>${esc(lead[1].replace(/"/g, ''))}:</strong> ${esc(lead[2])}</p>` : `<p>${esc(line)}</p>`;
    }).join(''), lang);
  // Builds from the Academy API: most picked first; a build far below the hero's other builds is a data outlier (e.g. 32% against 55%).
  const buildsOf = ac => {
    const list = [...(ac?.builds || [])].sort((a, b) => b.pick - a.pick);
    const best = Math.max(0, ...list.map(build => build.win));
    const clean = list.filter(build => build.win >= best - 12);
    return clean.length ? clean : list;
  };

  // ---------- Full builds (content/hero-builds.json, scripts/hero-builds.mjs) ----------
  // Six items in buying order, emblem, three talents and a spell; names and icons come from the in-game Academy dictionary.
  const normKey = text => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const keyed = obj => { const map = {}; for (const [id, entry] of Object.entries(obj || {})) if (entry?.en) map[normKey(entry.en)] = { ...entry, id }; return map; };
  const itemKey = keyed(dict.items), talentKey = keyed(dict.talents), emblemKey = keyed(dict.emblems), spellKey = keyed(dict.spells);
  // The shop catalog (content/items.json) has boots, parts and every item page; its slugs differ slightly from the source's.
  for (const item of catalogItems || []) { const entry = { en: item.en, ru: item.ru, slug: item.slug, kind: item.kind, icon: `/images/mlbb/items/${item.id}.webp`, id: item.id }; itemKey[normKey(item.en)] ||= entry; itemKey[normKey(item.slug)] ||= entry; }
  // A finished item (not a part such as Dagger or Vitality Crystal); boots with a blessing count as finished.
  const kindById = Object.fromEntries((catalogItems || []).map(item => [String(item.id), item.kind]));
  const isFinal = item => kindById[String(item.id)] === 'final' || (/boots/i.test(item.en) && !/^boots$/i.test(item.en));
  itemKey.haassclaws ||= itemKey.haasclaws; talentKey.weaponmaster ||= talentKey.weaponsmaster;
  // Boots with a roam blessing or a Retribution upgrade are shown as the base boots.
  const baseItem = slug => itemKey[normKey(slug)] || itemKey[normKey(String(slug).replace(/^(flame|ice|bloody)-hunters-/, '').replace(/-(conceal|encourage|favor|dire-hit)$/, ''))] || null;
  const kitOf = raw => ({ ...raw, items: raw.items.map(baseItem).filter(Boolean), emblem: raw.emblem ? emblemKey[normKey(raw.emblem)] || null : null,
    talents: (raw.talents || []).map(slug => talentKey[normKey(slug)]).filter(Boolean), spell: raw.spell ? spellKey[normKey(raw.spell)] || null : null });
  const fullOf = hero => {
    const record = fullBuilds?.[hero.slug];
    if (!record) return { builds: [], pros: [] };
    const fresh = record.builds.filter(build => !build.stale);
    const pool = (fresh.length ? fresh : record.builds).map(kitOf).filter(build => build.items.length >= 5)
      .sort((a, b) => (a.source === 'curated' ? 0 : 1) - (b.source === 'curated' ? 0 : 1));
    const seen = new Set();
    const builds = pool.filter(build => { const key = build.items.map(item => item.id).join(','); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 4);
    const pros = record.pros.map(kitOf).filter(pro => pro.items.filter(isFinal).length >= 5).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 6);
    return { builds, pros };
  };
  // A short Russian label from the build's English title: lane, then what the build is for.
  const BUILD_WORDS = [
    [/encourage/i, 'Поощрение', 'Encourage'], [/conceal/i, 'Маскировка', 'Conceal'], [/favor/i, 'Благосклонность', 'Favor'], [/dire ?hit/i, 'Острый удар', 'Dire Hit'],
    [/anti[- ]?basic/i, 'против базовых атак', 'anti basic attacks'], [/anti[- ]?(heal|sustain)/i, 'против лечения', 'anti healing'], [/anti[- ]?(magic|mage)/i, 'против магов', 'anti magic'],
    [/anti[- ]?(burst|assassin|dive)/i, 'против взрывного урона', 'anti burst'], [/anti[- ]?crit/i, 'против крита', 'anti crit'], [/anti[- ]?(physical|phys)/i, 'против физического урона', 'anti physical'],
    [/burst/i, 'взрывной урон', 'burst'], [/crit/i, 'крит', 'crit'], [/attack ?speed|\bas\b/i, 'скорость атаки', 'attack speed'], [/penetrat|\bpen\b/i, 'проникновение', 'penetration'],
    [/hybrid/i, 'гибрид', 'hybrid'], [/frontline|tank|durab|defen|bruiser/i, 'живучесть', 'durability'], [/sustain|lifesteal|spell ?vamp|drain/i, 'вампиризм', 'sustain'],
    [/control|\bcc\b|lockdown/i, 'контроль', 'control'], [/pick-?off|gank|catch/i, 'ловля', 'pick-off'], [/teamfight/i, 'командные бои', 'teamfights'], [/split|push/i, 'пуш', 'push'],
    [/poke|range/i, 'урон издалека', 'poke'], [/early|snowball/i, 'ранний темп', 'early game'], [/late|scal/i, 'поздняя игра', 'late game'], [/cooldown|\bcdr\b/i, 'перезарядка', 'cooldown'],
    [/utility|aura|heal|protect|peel/i, 'помощь команде', 'utility'], [/damage|dps|offens|aggress|carry/i, 'урон', 'damage']
  ];
  const laneLabel = (lane, lang) => { const value = String(lane || ''); const key = /roam/i.test(value) ? 'Roam' : /jungl/i.test(value) ? 'Jungle' : /gold/i.test(value) ? 'Gold Lane' : /exp/i.test(value) ? 'EXP Lane' : /mid/i.test(value) ? 'Mid Lane' : null; return key ? (lang === 'en' ? LANE_SHORT[key][1] : LANE_SHORT[key][0]) : ''; };
  const buildLabel = (build, lang) => {
    const words = [];
    for (const [pattern, ru, en] of BUILD_WORDS) if (pattern.test(build.title) && words.length < 2) { const word = lang === 'en' ? en : ru; if (!words.includes(word)) words.push(word); }
    const lane = laneLabel(build.lane, lang);
    const rest = words.length ? words.join(', ') : (lang === 'en' ? 'standard' : 'стандарт');
    return lane ? `${lane} · ${rest}` : rest.charAt(0).toUpperCase() + rest.slice(1);
  };
  const gold = (value, lang) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU').format(value).replace(/\u00a0/g, ' ');
  const kitItem = (item, lang, index) => {
    const inner = `${index != null ? `<i aria-hidden="true">${index + 1}</i>` : ''}<img src="${item.icon}" width="72" height="72" alt="" loading="lazy" decoding="async"><span>${esc(lang === 'en' ? item.en : item.ru)}</span>`;
    return item.slug ? `<a class="kit__item" href="/items/${item.slug}.html">${inner}</a>` : `<div class="kit__item">${inner}</div>`;
  };
  const kitChip = (entry, lang, round = false) => entry ? `<span class="kit__chip${round ? ' kit__chip--round' : ''}"><img src="${entry.icon}" width="40" height="40" alt="" loading="lazy" decoding="async"><span>${esc(lang === 'en' ? entry.en : entry.ru)}</span></span>` : '';
  const kitCard = (build, lang, index) => {
    const t = (ru, en) => lang === 'en' ? en : ru;
    const facts = [build.cost ? `${gold(build.cost, lang)} ${t('золота', 'gold')}` : '', build.stale ? t('из прошлого патча', 'from a previous patch') : build.patch ? t(`патч ${build.patch}`, `patch ${build.patch}`) : ''].filter(Boolean).join(' · ');
    return `<article class="kit" data-build="${index}"${index ? ' hidden' : ''}>
      <header class="kit__head"><h3>${esc(buildLabel(build, lang))}</h3>${facts ? `<p>${facts}</p>` : ''}</header>
      <ol class="kit__items" aria-label="${t('Предметы по порядку покупки', 'Items in buying order')}">${build.items.map((item, i) => `<li>${kitItem(item, lang, i)}</li>`).join('')}</ol>
      <div class="kit__foot">
        ${build.emblem ? `<section class="kit__emblem"><h4>${t('Эмблема и таланты', 'Emblem and talents')}</h4><div class="tree tree--kit">${gear(build.emblem, lang, 'round')}<svg class="tree__lines" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 50H16M16 50C36 50 36 16.67 64 16.67M16 50H64M16 50C36 50 36 83.33 64 83.33"/></svg><ul class="tree__leaves">${build.talents.map(talent => `<li>${gear(talent, lang, 'leaf')}</li>`).join('')}</ul></div></section>` : ''}
        ${build.spell ? `<section class="kit__spell"><h4>${t('Заклинание', 'Battle spell')}</h4>${gear(build.spell, lang, 'round')}</section>` : ''}
      </div>
    </article>`;
  };
  const EVENT_WORDS = [[/Grand Finals?/g, 'гранд-финал'], [/Upper Bracket Finals?/g, 'финал верхней сетки'], [/Upper Bracket Semi[- ]?Finals?/g, 'полуфинал верхней сетки'], [/Upper Bracket Quarter[- ]?Finals?/g, 'четвертьфинал верхней сетки'],
    [/Lower Bracket Finals?/g, 'финал нижней сетки'], [/Lower Bracket Semi[- ]?Finals?/g, 'полуфинал нижней сетки'], [/Lower Bracket Quarter[- ]?Finals?/g, 'четвертьфинал нижней сетки'], [/Lower Bracket Round (\d+)/g, 'нижняя сетка, раунд $1'],
    [/Semi[- ]?Finals?/g, 'полуфинал'], [/Quarter[- ]?Finals?/g, 'четвертьфинал'], [/Finals?/g, 'финал'], [/Playoffs?/g, 'плей-офф'], [/Regular Season/g, 'регулярный сезон'],
    [/Round (\d+) Match (\d+)/g, 'раунд $1, матч $2'], [/Round (\d+)/g, 'раунд $1'], [/Week (\d+) Day (\d+)/g, 'неделя $1, день $2'], [/Week (\d+)/g, 'неделя $1'], [/Day (\d+)/g, 'день $1'], [/Match (\d+)/g, 'матч $1'],
    [/ Season (\d+)/g, ', сезон $1'], [/Season (\d+)/g, 'сезон $1'], [/\bIndonesia\b/g, 'Индонезия'], [/\bPhilippines\b/g, 'Филиппины'], [/\bMalaysia\b/g, 'Малайзия'], [/\bCambodia\b/g, 'Камбоджа'], [/\bSingapore\b/g, 'Сингапур'], [/\bMyanmar\b/g, 'Мьянма']];
  const eventRu = text => { let out = String(text || ''); for (const [pattern, ru] of EVENT_WORDS) out = out.replace(pattern, ru); return out.replace(/ · /g, ' · '); };
  const proRow = (pro, lang) => {
    const t = (ru, en) => lang === 'en' ? en : ru;
    const [y, m, d] = String(pro.date || '').split('-').map(Number);
    const when = y ? (lang === 'en' ? `${MONTHS_EN[m - 1]} ${d}, ${y}` : `${d} ${MONTHS_RU[m - 1]} ${y}`) : '';
    const icon = (entry, cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="${entry.icon}" width="40" height="40" alt="${esc(lang === 'en' ? entry.en : entry.ru)}" title="${esc(lang === 'en' ? entry.en : entry.ru)}" loading="lazy" decoding="async">`;
    return `<li class="pro">
      <div class="pro__who"><b>${esc(pro.player)}</b><span>${esc(pro.team)}</span></div>
      <div class="pro__event"><span>${esc(lang === 'en' ? pro.event : eventRu(pro.event))}</span>${when ? `<time datetime="${pro.date}">${when}</time>` : ''}</div>
      <ul class="pro__items" aria-label="${t('Предметы', 'Items')}">${pro.items.map(item => `<li>${icon(item)}</li>`).join('')}</ul>
      <div class="pro__emblem">${pro.emblem ? icon(pro.emblem, 'pro__emblem-main') : ''}${pro.talents.length ? `<span class="pro__talents">${pro.talents.map(talent => icon(talent)).join('')}</span>` : ''}</div>
      <div class="pro__kda">${pro.kda != null ? `<b>${fmt(pro.kda, lang, 1)}</b><small>KDA</small>` : ''}</div>
    </li>`;
  };

  // Places: the tier list and every ranking list the hero is in, as "№1 among roamers, of 34".
  const placesOf = (hero, lang) => {
    const t = (ru, en) => lang === 'en' ? en : ru;
    const lists = LIST_DEFS.map(def => ({ def, set: members(def, heroes) })).filter(({ set }) => set.some(item => item.slug === hero.slug));
    const items = [[localizedHub(lang), hero.rank, heroes.length, t('в тир-листе', 'in the tier list')],
      ...lists.map(({ def, set }) => [listUrl(def), set.findIndex(item => item.slug === hero.slug) + 1, set.length, lang === 'en' ? `among ${def.en.nom}` : `среди ${def.ru.gen}`])];
    return `<ul class="sheet__ranks">${items.map(([href, place, total, text]) => `<li><a href="${href}"${place <= 3 ? ' data-top' : ''}><b>${lang === 'en' ? '#' : '№'}${place}</b><span>${text}<small>${t('из', 'of')} ${total}</small></span></a></li>`).join('')}</ul>`;
  };
  const localizedHub = () => '/heroes/';

  const pages = heroes.map(hero => {
    const strong = [...hero.strongAgainst].sort((a, b) => bySlug[b].pick - bySlug[a].pick).slice(0, 10);
    const counterNames = lang => hero.counters.map(slug => name(bySlug[slug], lang));
    const join = (list, lang) => list.length > 1 ? `${list.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'и'} ${list.at(-1)}` : list[0];
    const roleRank = role => withRole(role).findIndex(item => item.slug === hero.slug) + 1;
    const laneAt = { 'EXP Lane': ['на линии опыта', 'in the EXP Lane'], 'Gold Lane': ['на линии золота', 'in the Gold Lane'], 'Mid Lane': ['на средней линии', 'in the Mid Lane'], Jungle: ['в лесу', 'in the jungle'], Roam: ['в роуме', 'on roam'] };
    // Lanes the pros play the hero in besides the official ones (Freya in the gold lane).
    const proLaneText = (item, lang) => {
      const extra = item.proLaneShares.filter(entry => !item.lanes.includes(entry.lane));
      if (!extra.length) return '';
      const list = extra.map(entry => `${laneAt[entry.lane][lang === 'en' ? 1 : 0]} (${entry.share}%)`);
      return lang === 'en' ? ` In professional games the hero also goes ${list.join(' and ')} of the hero's picks over 60 days.` : ` В турнирах героя ставят ещё и ${list.join(' и ')} — доля от всех выходов героя за 60 дней.`;
    };
    // The tier in numbers: the two draft shares it is made of and the win rate.
    const metaText = (item, lang) => {
      const m = meta(item);
      const proPart = item.pro && heroes.some(other => other.pro?.presence > 0);
      return lang === 'en'
        ? `Tier ${item.tier}, #${item.rank} of ${heroes.length} heroes and #${roleRank(item.roles[0])} among ${ROLE[item.roles[0]].enPlural}.${proPart ? ` In professional games over the last month ${item.en} is picked or banned in ${pct1(item.proPresence, 'en')} of them;` : ''} ${(proPart ? (text => text) : capital)(hasTop ? `${rankIn('en')} over 7 days` : 'in ranked')} the hero is in the draft of ${pct1(item.presence, 'en')} of matches (banned in ${pct1(m.ban, 'en')}) and wins ${pct1(m.win, 'en')}.`
        : `Тир ${item.tier}, ${item.rank}-е место из ${heroes.length} героев и ${roleRank(item.roles[0])}-е среди ${ROLE[item.roles[0]].gen}.${proPart ? ` В турнирах за последний месяц ${acc(item)} берут или банят в ${pct1(item.proPresence, 'ru')} игр;` : ''} ${(proPart ? (text => text) : capital)(hasTop ? `${rankIn('ru')} за 7 дней` : 'в рейтинге')} герой попадает в драфт ${pct1(item.presence, 'ru')} матчей (бан ${pct1(m.ban, 'ru')}) и выигрывает ${pct1(m.win, 'ru')}.`;
    };
    const similar = byScore(heroes.filter(other => other.slug !== hero.slug && other.roles[0] === hero.roles[0] && other.lanes.some(lane => hero.lanes.includes(lane)))).slice(0, 8);
    // Overview summary: the build, who counters the hero, the last patch change (or the best teammates).
    const overviewTop = (hero, lang) => {
      const t = (ru, en) => lang === 'en' ? en : ru;
      const build = fullOf(hero).builds[0];
      if (!build) return '';
      return `<div class="ov-card ov-wide"><h3>${t(`Сборка на ${acc(hero)}`, `${hero.en} build`)}<a href="#build">${t('Все сборки', 'All builds')}</a></h3>
        <div class="ov-build"><ol class="kit__items">${build.items.map(item => `<li>${kitItem(item, lang)}</li>`).join('')}</ol>
        <div class="ov-build__side">${kitChip(build.emblem, lang, true)}${kitChip(build.spell, lang)}</div></div></div>`;
    };
    const faces = (slugs, lang, values = {}) => `<ul class="ov-faces">${slugs.filter(slug => bySlug[slug]).map(slug => `<li><a href="/heroes/${slug}.html"><img src="/images/heroes/${slug}.webp" width="56" height="56" alt="" loading="lazy" decoding="async"><span>${esc(name(bySlug[slug], lang))}</span>${values[slug] ? `<small>${values[slug]}</small>` : ''}</a></li>`).join('')}</ul>`;
    const overviewBottom = (hero, lang) => {
      const t = (ru, en) => lang === 'en' ? en : ru;
      const ac = acad[hero.slug];
      const cards = [];
      if (hero.counters.length) cards.push(`<div class="ov-card"><h3>${t(`Кто контрит ${acc(hero)}`, `Who counters ${hero.en}`)}<a href="#draft">${t('Все контрпики', 'All counters')}</a></h3>${faces(hero.counters, lang)}</div>`);
      const patch = patches?.heroSummary?.(hero, lang);
      if (patch) cards.push(`<div class="ov-card"><h3>${t('Изменения в патчах', 'Patch changes')}<a href="#patches">${t('Вся история', 'Full history')}</a></h3>${patch}</div>`);
      const allies = (ac?.allies || []).filter(ally => bySlug[ally.slug]);
      if (cards.length < 2 && allies.length) cards.push(`<div class="ov-card"><h3>${t(`С кем ${hero.ru} выигрывает чаще`, `Best teammates for ${hero.en}`)}</h3>${faces(allies.map(ally => ally.slug), lang, Object.fromEntries(allies.map(ally => [ally.slug, `+${fmt(ally.plus, lang, 1)}%`])))}</div>`);
      if (cards.length === 1) cards[0] = cards[0].replace('<div class="ov-card">', '<div class="ov-card ov-wide">');
      return cards.join('');
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const ac = acad[hero.slug];
      const sections = [];
      const add = (id, title, inner, tab = title) => sections.push({ id, title, inner, tab });

      // Overview: attributes, win rate by rank, similar heroes.
      const meters = ac?.ability ? [[t('Живучесть', 'Durability'), ac.ability[0]], [t('Атака', 'Offense'), ac.ability[1]], [t('Эффекты', 'Control'), ac.ability[2]], [t('Сложность', 'Difficulty'), ac.ability[3]]] : [];
      const traits = (ac?.speciality?.[lang] || []).map(text => `<li>${esc(text)}</li>`).join('');
      const metersHTML = meters.length ? `<div class="ov-card"><h3>${t('Характеристики', 'Attributes')}</h3><ul class="meters">${meters.map(([title, value]) => `<li><span>${title}</span><span class="meter" aria-hidden="true"><i style="width:${value}%"></i></span><strong>${value}</strong></li>`).join('')}</ul>${traits ? `<ul class="ov-tags">${traits}</ul>` : ''}</div>` : '';
      const ranksOk = hero.byRank && RANK_ROWS.every(([key]) => Number.isFinite(hero.byRank[key]));
      const low = ranksOk ? Math.min(...RANK_ROWS.map(([key]) => hero.byRank[key])) : 0;
      const high = ranksOk ? Math.max(...RANK_ROWS.map(([key]) => hero.byRank[key])) : 0;
      const floor = Math.floor(Math.min(low, 48) / 2) * 2 - 2, ceil = Math.ceil(Math.max(high, 52) / 2) * 2 + 2;
      const barHeight = value => Math.round(((value - floor) / (ceil - floor)) * 100);
      const ranksHTML = ranksOk ? `<div class="ov-card"><h3>${t('Победы по рангам, 30 дней', 'Win rate by rank, 30 days')}</h3><ol class="rank-bars" style="--mid:${barHeight(50)}%">${RANK_ROWS.map(([key, img, ru, english]) => `<li><strong>${fmt(hero.byRank[key], lang, 1)}%</strong><span class="rank-bars__col"><i style="height:${barHeight(hero.byRank[key])}%" data-above="${hero.byRank[key] >= 50}"></i></span><img src="/images/ranks/${img}.webp" width="40" height="40" alt="" loading="lazy"><span>${t(ru, english)}</span></li>`).join('')}</ol></div>` : '';
      const similarHTML = similar.length ? `<div class="ov-card ov-wide"><h3>${t(`Другие ${ROLE[hero.roles[0]].plural} этой линии`, `More ${ROLE[hero.roles[0]].enPlural} on this lane`)}</h3><div class="banners">${similar.map(other => banner(other.slug, lang)).join('')}</div></div>` : '';
      add('overview', t('Обзор', 'Overview'), `<div class="ov-grid">${overviewTop(hero, lang)}${metersHTML}${ranksHTML}${overviewBottom(hero, lang)}${similarHTML}</div>`);

      // Build tab: complete builds first, then what ranked players build most (in-game statistics), then the pros.
      const builds = buildsOf(ac);
      const full = fullOf(hero);
      if (full.builds.length || builds.length) {
        const parts = [];
        if (full.builds.length) {
          const switcher = full.builds.length > 1 ? `<div class="build-switch" role="group" aria-label="${t('Выбор сборки', 'Choose a build')}" hidden>${full.builds.map((build, i) => `<button type="button" data-pick-build="${i}" aria-pressed="${i === 0}">${t('Сборка', 'Build')} ${i + 1}<small>${esc(buildLabel(build, lang).split(' · ').pop())}</small></button>`).join('')}</div>` : '';
          parts.push(`${switcher}<div class="builds">${full.builds.map((build, i) => kitCard(build, lang, i)).join('')}</div>`);
        }
        if (!full.builds.length && builds.length) {
          const switcher = builds.length > 1 ? `<div class="build-switch" role="group" aria-label="${t('Выбор сборки', 'Choose a build')}" hidden>${builds.map((build, i) => `<button type="button" data-pick-build="${i}" aria-pressed="${i === 0}">${t('Сборка', 'Build')} ${i + 1}</button>`).join('')}</div>` : '';
          parts.push(`${switcher}<div class="builds">${builds.map((build, i) => buildCard(build, lang, i)).join('')}</div>`);
        }
        if (full.pros.length) parts.push(`<section class="kit-block"><h3>${t(`Сборки профи на ${acc(hero)}`, `Pro ${hero.en} builds`)}</h3><p>${t('Что собирали игроки MPL в недавних матчах.', 'What MPL players bought in recent games.')}</p><ul class="pro-list">${full.pros.map(pro => proRow(pro, lang)).join('')}</ul></section>`);
        add('build', t(`Сборка на ${acc(hero)}`, `${hero.en} build`), parts.join(''), t('Сборка', 'Build'));
      }

      const skills = ac?.skills?.[lang] || [];
      if (skills.length) {
        const tabs = skills.map((skill, i) => `<button type="button" class="skill-tab" data-skill="${i}" aria-pressed="${i === 0}" hidden><img src="${skill.icon}" width="48" height="48" alt=""><span><small>${skillNo(i, skills.length, lang)}</small><b>${esc(skill.name)}</b></span></button>`).join('');
        const panels = skills.map((skill, i) => `<article class="skill" data-skill-panel="${i}"><header><div><small>${skillNo(i, skills.length, lang)}</small><h3>${esc(skill.name)}</h3></div>${skill.cd ? `<span class="skill__cd">${t('Перезарядка', 'Cooldown')} <b>${esc(skill.cd)} ${t('с', 's')}</b></span>` : ''}</header>${skill.tags?.length ? `<p class="skill__tags">${skill.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</p>` : ''}<div class="skill__text">${skillText(skill.desc, lang)}</div></article>`).join('');
        add('skills', t('Навыки', 'Skills'), `<div class="skills"><div class="skill-tabs" role="group" aria-label="${t('Выбор навыка', 'Choose a skill')}">${tabs}</div><div class="skill-panels">${panels}</div></div>`);
      }

      const data = playOf(hero);
      const when = timing(hero, lang);
      const order = (ac?.order || []).map(Number).filter(n => n >= 1 && n < skills.length);
      const step = index => {
        if (index === 'attack') return `<li class="combo__step combo__step--attack"><span class="combo__icon"><i class="fas fa-khanda" aria-hidden="true"></i></span><small>${t('Атака', 'Attack')}</small></li>`;
        const skill = skills[index];
        const label = index === 0 ? t('Пассив', 'Passive') : index === skills.length - 1 ? t('Ульт', 'Ult') : String(index);
        return `<li class="combo__step${index === skills.length - 1 ? ' combo__step--ult' : ''}" title="${esc(skill.name)}"><span class="combo__icon"><img src="${skill.icon}" width="48" height="48" alt="${esc(skill.name)}" loading="lazy" decoding="async"></span><small>${label}</small></li>`;
      };
      const combos = data.combos.filter(combo => combo.steps.every(index => index === 'attack' || skills[index]));
      const comboHTML = combos.length ? `<div class="ov-card howto__combos"><h3>${t(`Комбо ${gen(hero)}`, `${hero.en} combos`)}</h3>${combos.map(combo => `<section class="combo"><h4>${COMBO_NAMES[combo.type][en ? 1 : 0]}</h4><ol class="combo__steps">${combo.steps.map(step).join('')}</ol>${comboText(combo, lang) ? `<p>${esc(comboText(combo, lang))}</p>` : ''}</section>`).join('')}</div>` : '';
      const lowest = when ? Math.floor((Math.min(48, ...when.rows.map(row => row[2])) - 1) / 2) * 2 : 0;
      const highest = when ? Math.ceil((Math.max(52, ...when.rows.map(row => row[2])) + 1) / 2) * 2 : 100;
      const height = value => Math.round((value - lowest) / (highest - lowest) * 100);
      const whenHTML = when ? `<div class="ov-card howto__when"><h3>${t('Когда сильнее всего', 'When strongest')}</h3><p>${when.text}</p><ol class="time-bars" style="--mid:${height(50)}%">${when.rows.map(row => `<li><strong>${fmt(row[2], lang, 1)}</strong><span class="rank-bars__col"><i style="height:${height(row[2])}%" data-above="${row[2] >= 50}"></i></span><span>${when.span(row)} ${t('мин', 'min')}</span></li>`).join('')}</ol></div>` : '';
      const orderHTML = order.length ? `<div class="ov-card howto__order"><h3>${t('Приоритет прокачки', 'Level-up priority')}</h3><ol class="level-order">${order.map(n => `<li><img src="${skills[n].icon}" width="40" height="40" alt="" loading="lazy" decoding="async"><span>${esc(skills[n].name)}</span></li>`).join('')}</ol></div>` : '';
      if (comboHTML || whenHTML) add('howto', t(`Как играть за ${acc(hero)}`, `How to play ${hero.en}`), `<div class="howto">${comboHTML}<div class="howto__side">${whenHTML}${orderHTML}</div></div>`, t('Как играть', 'How to play'));
      const group = (title, slugs, tone) => `<section class="band band--${tone}"><h3>${title}</h3><div class="banners">${slugs.map(slug => banner(slug, lang, tone)).join('')}</div></section>`;
      const groups = [];
      if (hero.counters.length) groups.push(group(t(`Кто контрит ${acc(hero)}`, `Who counters ${hero.en}`), hero.counters, 'bad'));
      if (strong.length) groups.push(group(t(`Кого контрит ${hero.ru}`, `Who ${hero.en} counters`), strong.slice(0, 10), 'good'));
      const mates = (ac?.allies || []).filter(ally => bySlug[ally.slug]);
      if (mates.length) groups.push(`<section class="band band--mates"><h3>${t(`С кем ${hero.ru} выигрывает чаще`, `Best teammates for ${hero.en}`)}</h3><p>${t('Прибавка к проценту побед, когда этот герой в команде, 30 дней.', 'Win rate gain with this hero on the team, 30 days.')}</p>${faces(mates.map(ally => ally.slug), lang, Object.fromEntries(mates.map(ally => [ally.slug, `+${fmt(ally.plus, lang, 1)}%`])))}</section>`);
      if (groups.length) add('draft', t(`Контрпики ${gen(hero)}`, `${hero.en} counters`), `<div class="bands">${groups.join('')}</div>`, t('Контрпики', 'Counters'));
      // Skins: the newest ones as cards, each opens its page in the /skins/ section.
      const heroSkins = skins?.byHero?.[hero.slug] || [];
      if (heroSkins.length) {
        const count = heroSkins.length;
        const word = en ? (count === 1 ? 'skin' : 'skins') : (count % 10 === 1 && count % 100 !== 11 ? 'скин' : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 >= 20) ? 'скина' : 'скинов');
        add('skins', t(`Скины ${gen(hero)}`, `${hero.en} skins`), `<div class="rail rail--profile">${heroSkins.slice(0, 12).map(skin => skins.card(skin, lang)).join('')}</div><p class="list-more"><a href="/skins/${hero.slug}.html">${t(`Все ${count} ${word} ${gen(hero)}: цены и как получить`, `All ${count} ${hero.en} ${word}: prices and how to get them`)}</a></p>`, t('Скины', 'Skins'));
      }

      // Patches: this hero's balance changes on the live server and what the test server is preparing (scripts/patch-pages.mjs).
      if (patches) { const tab = patches.heroTab(hero, lang); add('patches', tab.title, tab.inner, tab.tab); }
      // Story: the short official line, then the full story (content/hero-lore: English original, Russian translation).
      // Nothing links out: the whole story is here. Without a Russian translation the Russian page keeps the short line.
      const short = ac?.story?.[lang] || '';
      const story = lore?.[lang]?.[hero.slug];
      const quote = story?.quote ? `<blockquote class="lore__quote">${esc(story.quote)}</blockquote>` : '';
      // The short line often repeats the quote or the opening of the story word for word: then it is left out.
      // Compared by word stems, so a spelling difference ("Нуо" / "Но") does not keep a near-copy.
      const stems = text => String(text || '').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.map(word => word.slice(0, 5)) || [];
      const covered = (part, whole) => { const pool = new Set(stems(whole)); const own = stems(part); return own.length >= 4 && own.filter(word => pool.has(word)).length / own.length >= 0.75; };
      const repeats = story && [story.quote, story.paragraphs[0]].some(text => stems(text).length && (covered(short, text) || covered(text, short)));
      const lead = short && !repeats ? `<p class="lore__lead">${esc(short)}</p>` : '';
      if (short || story) add('lore', t(`История ${gen(hero)}`, `${hero.en} story`), `<article class="lore">${quote}${lead}${story ? story.paragraphs.map(text => `<p>${esc(text)}</p>`).join('') : ''}</article>`, t('История', 'Story'));
      const heroName = en ? hero.en : `«${hero.ru}»`;
      // The hero goes to the calculator and on to the bot (?hero=<slug>), so nobody has to name it a second time.
      const orderHref = `${BOT_PRICE}&hero=${hero.slug}&hn=${encodeURIComponent(en ? hero.en : hero.ru)}`;
      const wanted = ['overview', 'build', 'howto', 'skills', 'patches', 'draft', 'skins', 'lore'];
      sections.sort((a, b) => wanted.indexOf(a.id) - wanted.indexOf(b.id));
      return `<nav class="atlas-nav" aria-label="${t('Разделы профиля', 'Profile sections')}">${sections.map(({ id, tab }, i) => `<a href="#${id}"${i === 0 ? ' aria-current="location"' : ''}>${tab}</a>`).join('')}</nav>
        <div class="atlas-chapters">${sections.map(({ id, title, inner }) => section(id, title, inner)).join('')}</div>
        <aside class="hero-cta"><div><strong>${t(`Сколько стоит буст на герое ${heroName}?`, `How much is a boost on ${hero.en}?`)}</strong><span>${t('Бустер поднимет рейтинг героя для топа сервера. Цену покажет калькулятор.', "A booster can raise the hero's rating for the server top. The calculator shows the price.")}</span></div><a class="calc-btn" href="${orderHref}">${t('Рассчитать цену', 'Calculate price')}</a></aside>
        <div class="hero-sticky" data-rank-offer="profile" data-offer-position="sticky" hidden><a class="calc-btn" href="${orderHref}">${t(`Рассчитать буст на ${acc(hero)}`, `Calculate a boost on ${hero.en}`)}</a></div>
        <script src="/js/hero-profile.js?v=8" defer></script>`;
    };
    const buildFaq = lang => {
      const en = lang === 'en';
      const ac = acad[hero.slug];
      const core = buildsOf(ac)[0];
      const full = fullOf(hero).builds[0];
      const nameOf = entry => en ? entry.en : entry.ru;
      const quote = list => list.map(text => en ? text : `«${text}»`);
      if (full) {
        const items = quote(full.items.map(nameOf));
        const talents = quote(full.talents.map(nameOf));
        const tail = core ? (en ? ` Ranked players who build ${join(core.items.map(id => dict.items[id]).filter(Boolean).map(nameOf), 'en')} first win ${pct(core.win, 'en')} of matches.` : ` В рейтинге с ключевыми предметами ${join(quote(core.items.map(id => dict.items[id]).filter(Boolean).map(nameOf)), 'ru')} выигрывают ${pct(core.win, 'ru')} матчей.`) : '';
        return [[en ? `What is the best build for ${hero.en}?` : `Какая сборка на ${acc(hero)} лучшая?`,
          en ? `A full build: ${join(items, 'en')}${full.emblem ? `, the ${full.emblem.en} emblem${talents.length ? ` with ${join(talents, 'en')}` : ''}` : ''}${full.spell ? ` and ${full.spell.en}` : ''}.${tail}`
             : `Полная сборка: ${join(items, 'ru')}${full.emblem ? `; ${full.emblem.ru.toLowerCase()}${talents.length ? ` с талантами ${join(talents, 'ru')}` : ''}` : ''}${full.spell ? `; заклинание «${full.spell.ru}»` : ''}.${tail}`]];
      }
      if (!core) return [];
      const itemNames = core.items.map(id => dict.items[id]).filter(Boolean).map(nameOf);
      const talentNames = core.talents.map(id => dict.talents[id]).filter(Boolean).map(nameOf);
      const emblem = dict.emblems[core.emblem], spell = dict.spells[core.spell];
      if (!itemNames.length || !emblem || !spell) return [];
      return [[en ? `What is the best build for ${hero.en}?` : `Какая сборка на ${acc(hero)} лучшая?`,
        en ? `The most popular ranked build: ${join(itemNames, 'en')} as core items, the ${emblem.en} emblem with ${join(talentNames, 'en')}, and ${spell.en}. It wins ${pct(core.win, 'en')} of matches.`
           : `Самая популярная сборка в рейтинге: ключевые предметы ${join(itemNames.map(n => `«${n}»`), 'ru')}, ${emblem.ru.toLowerCase()} с талантами ${join(talentNames.map(n => `«${n}»`), 'ru')} и заклинание «${spell.ru}». С ней выигрывают ${pct(core.win, 'ru')} матчей.`]];
    };
    const faq = lang => {
      const en = lang === 'en';
      const m = meta(hero);
      const when = timing(hero, lang);
      const ac = acad[hero.slug];
      // The ultimate is taken whenever it is available, so advice starts with the first ordinary skill in the priority.
      const list = ac?.skills?.[lang] || [];
      const firstSkill = list[(ac?.order || []).map(Number).find(n => n >= 1 && n < list.length - 1)]?.name;
      const fight = playOf(hero).combos.find(combo => combo.type === 'fight') || playOf(hero).combos[0];
      const howParts = [
        firstSkill ? (en ? `Level "${firstSkill}" first and take the ultimate whenever it is available.` : `В первую очередь качайте «${firstSkill}», ульт берите, как только доступен.`) : '',
        when ? when.text : '',
        fight && comboText(fight, lang) ? (en ? `Teamfight combo: ${comboText(fight, 'en')}` : `Комбо для драки: ${comboText(fight, 'ru')}`) : ''
      ].filter(Boolean);
      return [
        [en ? `Who counters ${hero.en} in MLBB?` : `Кто контрит ${acc(hero)} в MLBB?`, en ? `Over the last 30 days the toughest opponents are ${join(counterNames('en'), 'en')}.` : `За последние 30 дней ${acc(hero)} чаще всего обыгрывают ${join(counterNames('ru'), 'ru')}.`],
        ...(howParts.length > 1 ? [[en ? `How do you play ${hero.en}?` : `Как играть за ${acc(hero)}?`, howParts.join(' ')]] : []),
        [en ? `What is ${hero.en}’s win rate right now?` : `Какой процент побед у ${gen(hero)} сейчас?`, en
          ? `${hasTop ? `${pct(m.win, 'en')} ${rankIn('en')} over the last 7 days and ` : ''}${pct(hero.win, 'en')} across all ranks over 30 days, as of ${longDate('en')}.`
          : `${hasTop ? `${pct(m.win, 'ru')} ${rankIn('ru')} за последние 7 дней и ` : ''}${pct(hero.win, 'ru')} на всех рангах за 30 дней, данные на ${longDate('ru')}.`],
        [en ? `What role and lane does ${hero.en} play?` : `Какая роль и линия у ${gen(hero)}?`, (en ? `${capital(roleList(hero, 'en'))}, played ${hero.lanes.map(lane => laneAt[lane][1]).join(' or ')}.` : `${capital(roleList(hero, 'ru'))}, играет ${hero.lanes.map(lane => laneAt[lane][0]).join(' или ')}.`) + proLaneText(hero, lang)],
        [en ? `Is ${hero.en} strong in the current meta?` : `Стоит ли брать ${acc(hero)} в текущей мете?`, metaText(hero, lang)],
        ...buildFaq(lang),
        ...(patches ? patches.heroFaq(hero, lang) : [])
      ];
    };
    const metaTags = lang => lang === 'en'
      ? [`${hero.en} MLBB guide: build, combos and counters | MLBB Boost`, `${hero.en} in Mobile Legends: ranked build, skill combos, how to play and who counters ${hero.en}. ${capital(roleList(hero, 'en'))}, ${pct(meta(hero).win, 'en')} win rate, tier ${hero.tier}.`]
      : [`${hero.ru} MLBB: гайд, сборка, комбо и контрпики | MLBB Boost`, `${hero.ru}, персонаж Mobile Legends: комбо, как играть, сборка и кто контрит ${acc(hero)}. ${capital(roleList(hero, 'ru'))}, ${pct(meta(hero).win, 'ru')} побед, тир ${hero.tier}.`];
    const heroHead = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const ac = acad[hero.slug];
      const m = meta(hero);
      const roles = hero.roles.map(role => `<span class="sheet__tag">${icon(role.toLowerCase(), 18)}${capital(roleName(role, lang))}</span>`).join('');
      const lanes = hero.lanes.map(lane => `<span class="sheet__tag">${icon(LANE_ICONS[lane], 18)}${LANE[lane][lang]}</span>`).join('')
        + hero.proLaneShares.filter(item => !hero.lanes.includes(item.lane)).map(item => `<span class="sheet__tag sheet__tag--pro" title="${t(`В турнирах за 60 дней: ${item.share}% выходов героя`, `Pro games, last 60 days: ${item.share}% of the hero's picks`)}">${icon(LANE_ICONS[item.lane], 18)}${LANE[item.lane][lang]}<small>${t('в турнирах', 'pro')}</small></span>`).join('');
      const stat = (title, value, kind = '') => `<div${kind ? ` class="is-${kind}"` : ''}><dt>${title}</dt><dd>${value}</dd></div>`;
      const html = `<header class="sheet" data-grade="${hero.tier}">
        <img class="sheet__art" src="/images/heroes/art/${hero.slug}.webp" width="240" height="390" alt="${esc(t(`Арт героя ${hero.ru}`, `${hero.en} hero art`))}" fetchpriority="high">
        <div class="sheet__body">
          <div class="sheet__title"><h1>${name(hero, lang)}</h1><span class="grade" data-grade="${hero.tier}" title="${t('Тир', 'Tier')} ${hero.tier}">${hero.tier}</span></div>
          <p class="sheet__tags">${roles}${lanes}</p>
          <dl class="sheet__stats">${stat(t('Победы', 'Win rate'), pct1(m.win, lang), 'lead')}${stat(t('Выбор', 'Pick rate'), pct1(m.pick, lang))}${stat(t('Баны', 'Ban rate'), pct1(m.ban, lang), 'ban')}</dl>
          <p class="sheet__period">${period(lang)}</p>
          ${placesOf(hero, lang)}
        </div>
      </header>`;
      return { h1: name(hero, lang), portrait: hero.slug, html };
    };
    const lang = l => [...metaTags(l), body(l), faq(l), heroHead(l)];
    return { file: `heroes/${hero.slug}.html`, kind: 'hero', layout: 'landing', published: '2026-11-22', updated, noLlms: true, ruOnly: true,
      crumb: ['/heroes/', 'Герои', 'Heroes'], ru: lang('ru'), en: lang('en') };
  });

  const hubBody = lang => {
    const en = lang === 'en';
    const t = (ru, english) => en ? english : ru;
    const roles = Object.keys(ROLE);
    const hasPro = heroes.some(hero => hero.pro?.presence > 0);
    const tile = hero => {
      const label = esc(name(hero, lang));
      const m = meta(hero);
      return `<a class="tile" href="/heroes/${hero.slug}.html" data-tier="${hero.tier}" data-roles="${hero.roles.join(' ')}" data-lanes="${esc(hero.metaLanes.join('|'))}" data-names="${esc(hero.ru + ' ' + hero.en)}" data-slug="${hero.slug}" data-name="${label}" data-rank="${hero.rank}" data-win="${m.win}" data-pick="${m.pick}" data-ban="${m.ban}" data-draft="${hero.presence}" data-score="${hero.score}" data-lane-tiers="${esc(hero.metaLanes.map(lane => `${lane}:${hero.laneTiers[lane]}:${hero.laneScores[lane]}:${hero.lanePro[lane]}`).join('|'))}"${hasPro ? ` data-pro="${hero.pro?.presence || 0}"` : ''}><img src="/images/heroes/${hero.slug}.webp" width="96" height="96" alt="" loading="lazy" decoding="async"><span class="tile__name">${label}</span></a>`;
    };
    const tiersHTML = TIERS.map(tier => {
      const members = heroes.filter(hero => hero.tier === tier);
      return `<section class="tier-row" id="tier-${tier}" data-tier="${tier}"><h2 aria-label="${t('Тир', 'Tier')} ${tier}">${tier}</h2><div class="tier-roster">${members.map(tile).join('')}</div></section>`;
    }).join('');
    const roleLists = roles.map(role => `<section><h3>${icon(role.toLowerCase(), 22)}<span>${ROLE_HUB[role][en ? 1 : 0]}</span></h3><ol>${withRole(role).slice(0, 5).map(hero => `<li>${chip(hero.slug, lang, pct1(meta(hero).win, lang))}</li>`).join('')}</ol></section>`).join('');
    const option = (value, file, text, full = text) => {
      const image = file ? `<img src="/images/mlbb/filters/${file}.webp" width="22" height="22" alt="">` : '<i class="fas fa-layer-group" aria-hidden="true"></i>';
      return `<button type="button" data-filter-value="${value}" aria-pressed="${value === ''}" title="${full}">${image}<span>${text}</span></button>`;
    };
    const laneButtons = option('', null, t('Все', 'All'), t('Все линии', 'All lanes')) + Object.entries(LANE).map(([key, lane]) => option(key, LANE_ICONS[key], LANE_SHORT[key][en ? 1 : 0], lane[lang])).join('');
    const headings = [['name', t('Герой', 'Hero')], ['rank', t('Тир', 'Tier')],
      ...(hasPro ? [['pro', t('Турниры', 'Pro'), t('Доля турнирных игр, где героя взяли или забанили; с выбранной линией — часть, которая приходится на эту линию', 'Share of pro games in which the hero was picked or banned; with a lane chosen, the part that falls on that lane')]] : []),
      ['draft', t('Рейтинг', 'Ranked'), t('Доля матчей Мифической славы за 7 дней, где героя взяли или забанили', 'Share of Mythical Glory matches over 7 days in which the hero was picked or banned')],
      ['win', t('Победы', 'Win')], ['pick', t('Выбор', 'Pick')], ['ban', t('Баны', 'Ban')]];

    // What moved: most banned, and the biggest win rate change of the last 7 days against the 30-day figure.
    const moved = heroes.filter(hero => hero.recent && hero.recent.pick >= 0.3).map(hero => ({ hero, delta: hero.recent.win - hero.win }));
    const bans = [...heroes].sort((a, b) => meta(b).ban - meta(a).ban).slice(0, 5);
    const rising = moved.filter(item => item.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5);
    const falling = moved.filter(item => item.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 5);
    const list = (title, caption, rows) => rows.length ? `<section><h3>${title}</h3><p>${caption}</p><ol>${rows.map(([hero, value]) => `<li>${chip(hero.slug, lang, value)}</li>`).join('')}</ol></section>` : '';
    // Tier moves against the snapshot about a week back (content/tier-history.json, scripts/tier-history.mjs).
    const today = statsStamp.slice(0, 10);
    const past = (tierHistory?.snapshots || []).filter(item => (Date.parse(today) - Date.parse(item.date)) / 864e5 >= 5).at(-1);
    const order = 'SABCD';
    const shifts = past ? heroes.filter(hero => past.tiers[hero.slug]).map(hero => ({ hero, from: past.tiers[hero.slug][0], step: order.indexOf(past.tiers[hero.slug][0]) - order.indexOf(hero.tier), delta: hero.score - past.tiers[hero.slug][1] })) : [];
    const ups = shifts.filter(item => item.step > 0).sort((a, b) => b.step - a.step || b.delta - a.delta).slice(0, 5);
    const downs = shifts.filter(item => item.step < 0).sort((a, b) => a.step - b.step || a.delta - b.delta).slice(0, 5);
    const since = past ? (() => { const [, mm, dd] = past.date.split('-').map(Number); return en ? `since ${MONTHS_EN[mm - 1]} ${dd}` : `с ${dd} ${MONTHS_RU[mm - 1]}`; })() : '';
    const changes = [
      list(t('Чаще всего банят', 'Most banned'), period(lang), bans.map(hero => [hero, pct1(meta(hero).ban, lang)])),
      ...(ups.length || downs.length ? [
        list(t('Поднялись в тир-листе', 'Moved up'), since, ups.map(item => [item.hero, `${item.from} → ${item.hero.tier}`])),
        list(t('Опустились', 'Moved down'), since, downs.map(item => [item.hero, `${item.from} → ${item.hero.tier}`]))
      ] : [
        list(t('Растут за неделю', 'Rising this week'), t('победы, все ранги, п. п. к 30 дням', 'win rate, all ranks, pp against 30 days'), rising.map(item => [item.hero, signed(item.delta, lang)])),
        list(t('Падают за неделю', 'Falling this week'), t('победы, все ранги, п. п. к 30 дням', 'win rate, all ranks, pp against 30 days'), falling.map(item => [item.hero, signed(item.delta, lang)]))
      ])
    ].join('');
    const cut = tier => { const value = TIER_CUTS.find(([name]) => name === tier)[1]; return fmt(value, lang, value % 1 ? 1 : 0); };
    const method = hasPro
      ? t(`Тир показывает мету: как часто героя берут или банят. Считаются две доли драфтов. Турниры — игры текущего патча на турнирах с призовым от $10 000; прошлый патч служит подсказкой, которая весит как 80 игр (как 20 — для героев, которых изменили в новом патче). Чем больше игр на текущем патче, тем меньше значит прошлый: сейчас текущий даёт около 60% доли, на M8 — около 80%, в день выхода нового патча тир-лист не прыгает. Внутри патча каждые 21 день вес игры падает вдвое, а один турнир даёт не больше трети веса. Процент побед на турнирах считается так же. Рейтинг — матчи Мифической славы за 7 дней по официальной статистике MOONTON, Бессмертные входят сюда же. Турниры весят 75%, рейтинг — 25%: героя, которого не берут профессионалы, рейтинг поднимет не выше границы A. На турнирах часть банов направлена не против сильного героя, а против конкретного игрока, который на нём хорошо играет. Эту часть мы измеряем: смотрим, насколько чаще героя банят против команд, где на нём играют, чем это вышло бы случайно. Её мы не считаем силой героя. Это около 11% всех банов: у нишевых героев до трети, у мета-героев почти ноль. В рейтинге выбор и бан считаются одинаково. Процент побед почти не влияет: ниже 48% он снимает до 8 пунктов, выше 52% добавляет до 4. Для героев, которых на турнирах взяли достаточно часто (от 15 «полноценных» игр с учётом весов), берутся победы на турнирах, для остальных — в рейтинге. Каждый следующий тир вдвое реже: S — в драфте половины игр и чаще, A — от ${cut('A')}%, B — от ${cut('B')}%, C — от ${cut('C')}%, D — почти не встречается. Правило одно для всех героев. Чтобы герои у границы не прыгали между тирами каждый день, тир меняется, только когда балл уходит за границу больше чем на 1 пункт. У каждой линии свой тир. Турниры показывают, на какой линии играют героя: если на линию приходится четверть его игр и больше, турнирная часть считается полностью (Маша, Кармилла и Белерик в опыте), если меньше — пропорционально (Аулус в опыте — 9% игр). Рейтинговая часть делится между официальными линиями героя. Официальная линия, куда профессионалы ставят героя реже чем в 5% игр, из фильтра убирается: Харли нет на миду, Фрейи — в лесу. Линия, на которой героя играют часто, но которой нет в игре, добавляется (Фрейя на золоте).`,
          `The tier shows the meta: how often a hero is picked or banned. Two draft shares count. Pro: games of the current patch at tournaments with prize pools of $10,000 or more; the previous patch is a prior worth 80 games (20 for heroes changed in the new patch). The more games the current patch has, the less the previous one matters: about 60% of a share now, about 80% at M8, and no jump on the day of a new patch. Inside a patch a game loses half its weight every 21 days, and one tournament carries at most a third of the weight. Tournament win rates follow the same rules. Ranked: Mythical Glory matches over 7 days from official MOONTON statistics, Immortal included. Pro games weigh 75%, ranked 25%, so ranked numbers alone lift a hero the pros ignore to the edge of A at most. In pro games part of the bans is aimed not at a strong hero but at one opponent who plays it well. We measure that part (how much more often the hero is banned against teams that play it than chance would give) and do not count it as the hero's strength: about 11% of all bans, up to a third for niche heroes, almost none for the meta ones. In ranked a pick and a ban count the same. The win rate barely matters: below 48% it takes off up to 8 points, above 52% it adds up to 4. Heroes picked often enough by the pros (15 effective games or more, weights included) are judged by their tournament win rate, the others by the ranked one. Each tier is half as frequent as the one above: S is in the draft of half the games or more, A from ${cut('A')}%, B from ${cut('B')}%, C from ${cut('C')}%, D almost never. The same rule applies to every hero. So that heroes near an edge do not jump between tiers every day, a tier changes only when the score goes more than 1 point past the edge. Each lane has its own tier. Pro drafts show where a hero is played: with a quarter of its games or more in a lane, the pro part counts in full (Masha, Carmilla and Belerick in the EXP lane), with less it counts in proportion (Aulus in the EXP lane, 9% of his games). The ranked part is split between the hero's official lanes. An official lane the pros use for the hero in under 5% of its games is dropped from the filter: no Harley in mid, no Freya in the jungle. A lane the pros use often but the game does not list is added (Freya in the gold lane).`)
      : t('Тир строится на официальных данных MOONTON за 7 дней в Мифической славе: как часто героя берут и банят.', 'The tier uses official MOONTON data for 7 days in Mythical Glory: how often a hero is picked and banned.');
    return `<div class="arena-workspace">
      <div class="atlas-tools" hidden>
        <label class="atlas-search"><span class="arena-sr">${t('Найти героя', 'Find a hero')}</span><i class="fas fa-search" aria-hidden="true"></i><input type="search" id="hero-query" autocomplete="off" placeholder="${t('Найти героя', 'Find a hero')}"></label>
        <div class="atlas-bar">
          <div class="tier-views" role="group" aria-label="${t('Вид списка', 'Display')}"><button type="button" data-hero-view="tiers" aria-pressed="true">${t('Тиры', 'Tiers')}</button><button type="button" data-hero-view="stats" aria-pressed="false">${t('Таблица', 'Table')}</button></div>
          <fieldset class="atlas-choice" data-hero-filter="lane"><legend class="arena-sr">${t('Линия', 'Lane')}</legend><div>${laneButtons}</div></fieldset>
        </div>
      </div>
      <div class="tier-board">${tiersHTML}</div>
      <table class="tier-stats" hidden><caption class="arena-sr">${t('Победы, выбор и баны героев', 'Win, pick and ban rates')}</caption><thead><tr>${headings.map(([key, text, hint]) => `<th scope="col"${hint ? ` title="${hint}"` : ''}><button type="button" data-hero-sort="${key}">${text}</button></th>`).join('')}</tr></thead><tbody></tbody></table>
      <div id="hero-empty" hidden><p role="status">${t('Герои не найдены.', 'No heroes found.')}</p><button type="button" data-hero-reset>${t('Сбросить фильтры', 'Clear filters')}</button></div>
    </div>
    <details class="tier-method"><summary>${t('Как считается тир', 'How the tier is calculated')}</summary><p>${method}</p></details>
    ${section('week', t('Что изменилось', 'What changed'), `<div class="atlas-roles">${changes}</div>`)}
    ${section('roles', t('Лучшие герои по ролям', 'Best heroes by role'), `<div class="atlas-roles">${roleLists}</div>`)}
    <script src="/js/hero-finder.js?v=12" defer></script>`;
  };
  const hubHead = lang => {
    const en = lang === 'en';
    const h1 = en ? 'MLBB tier list and meta' : 'Тир-лист и мета MLBB';
    // "Updated N days ago" is computed in the browser from the data stamp (hero-finder.js); the date is the fallback.
    const sub = `${en ? `Meta for ${metaMonth('en')}` : `Мета на ${metaMonth('ru')}`} · ${en ? `${heroes.length} heroes` : persons(heroes.length)} · <time datetime="${statsStamp.slice(0, 10)}" data-ago>${en ? `Updated ${shortDate('en')}` : `Обновлено ${shortDate('ru')}`}</time>`;
    return { h1, html: `<header class="arena-mast"><div><h1>${h1}</h1><p>${sub}</p></div></header>` };
  };
  const hub = { file: 'heroes/index.html', kind: 'hero', layout: 'landing', published: '2026-11-22', updated, ruOnly: true, crumb: ['/news/', 'Новости', 'News'],
    ru: [`Тир-лист MLBB и мета на ${metaMonth('ru')}: все ${persons(heroes.length)} | MLBB Boost`, `Мета Mobile Legends на ${metaMonth('ru')}: кого берут и банят на турнирах и в Мифической славе. Тир-лист всех героев (${heroes.length}) по линиям, кто поднялся за неделю, сборки и контрпики.`, hubBody('ru'), [], hubHead('ru')],
    en: [`MLBB tier list and meta for ${metaMonth('en')}: all ${heroes.length} heroes | MLBB Boost`, `Mobile Legends meta for ${metaMonth('en')}: who gets picked and banned at tournaments and in Mythical Glory. Tier list of all ${heroes.length} heroes by lane, who moved this week, builds and counters.`, hubBody('en'), [], hubHead('en')] };
  const ranking = rankingGuides({ heroes, acad, dict, buildsOf, statsOf, name, esc, fmt, pct1, chip, gear, icon, longDate, shortDate, statsStamp, hasTop, updated, ROLE, BOT_PRICE, MONTHS_EN });
  return [hub, ...pages, ...ranking];
}
