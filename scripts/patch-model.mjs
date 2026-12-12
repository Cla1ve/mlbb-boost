// Patch notes model: reads content/patches/source/*.json (scripts/patches-data.mjs) and the Russian translation memory
// content/patches/ru.json, and gives the pages one clean structure:
//   live  — every patch of the live (original) server, newest first, all of them get a page;
//   test  — test (advance) server patches from TEST_SINCE on get a page (older ones were already folded into a live patch);
//   cycle — tests since the base release, including tests before a mid-cycle hotfix;
//   heroHistory(slug) — the hero's balance changes: upcoming test changes, then live ones.
// The source mixes balance notes with events, shop offers and mode-only tweaks. Only balance and gameplay sections are
// shown; mode-only hero tweaks (Brawl and other arcade modes) never count as a hero's change.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parseBody, ruLabel, ruText, ruValue, segmentsOf, TYPES } from './patch-text.mjs';

// Live patches before LIVE_SINCE stay in the data but get no page until their Russian is ready (patches-translate.mjs).
export const LIVE_SINCE = '2025-11-01';
export const TEST_SINCE = '2026-11-12';
const BALANCE = new Set(['buff', 'nerf', 'adjust', 'rework', 'new']);

// Section -> group of the page. Order of groups on a patch page follows GROUPS.
export const GROUPS = {
  designers: { ru: 'От разработчиков', en: 'From the designers' },
  revamp: { ru: 'Новые герои и ревампы', en: 'New and revamped heroes' },
  heroes: { ru: 'Герои', en: 'Heroes' },
  items: { ru: 'Предметы', en: 'Equipment' },
  emblems: { ru: 'Эмблемы', en: 'Emblems' },
  spells: { ru: 'Заклинания', en: 'Battle spells' },
  battlefield: { ru: 'Поле боя', en: 'Battlefield' },
  system: { ru: 'Система и режимы', en: 'System and modes' },
  fixes: { ru: 'Исправления', en: 'Bug fixes' }
};
const SKIP_TITLE = /brawl|mode hero|card brawl|chaos clash|mayhem|overdrive|free heroes|difficulty rating|hero pool|simplified hero skill|skin|collab|event|draw|sale|recharge|starlight|\bpass\b|carnival|summon|release context|rewards|gift|treasure|sacred statue|portrait|honor badge|available time|guide|rules|how to obtain|match drop|tidal|exclusive items/i;

function groupOf(section) {
  const title = section.title || '';
  if (/from the designers/i.test(title)) return 'designers';
  if (SKIP_TITLE.test(title)) return null;
  switch (section.kind) {
    case 'hero-adjustments': return /revamp|new hero/i.test(title) ? 'revamp' : 'heroes';
    case 'equipment-adjustments': return 'items';
    case 'emblem-adjustments': return 'emblems';
    case 'spell-adjustments': return 'spells';
    case 'battlefield-adjustments': return 'battlefield';
    case 'system-adjustments': return 'system';
    case 'bug-fixes': return 'fixes';
    default: return null;
  }
}

const norm = text => String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function patchModel(root, { heroes, academy, items, names }) {
  const dir = path.join(root, 'content/patches/source');
  const memoryFile = path.join(root, 'content/patches/ru.json');
  const memory = existsSync(memoryFile) ? JSON.parse(readFileSync(memoryFile, 'utf8')).text || {} : {};
  const heroByName = new Map(heroes.map(hero => [norm(hero.en), hero]));
  const heroAlias = { changе: 'change', 'chang-e': 'change' };
  const heroBySlug = new Map(heroes.map(hero => [hero.slug, hero]));
  // A hero that is only on the test server (not in heroes.json yet) gets a stand-in record: no profile page, its
  // portrait comes from the patch source (downloaded by patches-data.mjs to images/patches/heroes/<slug>.webp).
  const newcomers = new Map();
  const findHero = (link, entry) => {
    if (!link?.slug && !link?.name) return null;
    const known = heroBySlug.get(heroAlias[link.slug] || link.slug) || heroByName.get(norm(link.name));
    if (known) return known;
    // "Classic Zilong": the pre-revamp version a revamped hero keeps for a while. Same profile, its own card.
    const classic = /^Classic\s+(.+)$/i.exec(link.name || '');
    const base = classic && heroByName.get(norm(classic[1]));
    if (base) return { ...base, anchor: `${base.slug}-classic`, en: link.name, ru: `${base.ru} (классический)`, variant: 'classic', base };
    const slug = link.slug || norm(link.name);
    // Only a real hero has a portrait in the note; "Creep" or "Team Bounty" tagged as a hero by mistake does not.
    if (!entry?.image && !existsSync(path.join(root, `images/patches/heroes/${slug}.webp`))) return null;
    if (!newcomers.has(slug)) {
      const icon = `/images/patches/heroes/${slug}.webp`;
      newcomers.set(slug, { slug, en: link.name || slug, ru: memory[link.name] || link.name || slug, newcomer: true, roles: [], icon: existsSync(path.join(root, icon)) ? icon : '' });
    }
    return newcomers.get(slug);
  };
  const itemByName = new Map(items.map(item => [norm(item.en), item]));
  const effectRu = {};
  for (const item of items) for (const effect of item.effects || []) if (effect.name?.en && effect.name?.ru) effectRu[effect.name.en] = effect.name.ru;
  const spellRu = names.spells || {}, talentRu = names.talents || {}, emblemRu = names.emblems || {};

  const ctxFor = hero => ({ memory, skills: hero ? academy[hero.slug]?.skills : null, effectRu });

  const files = existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.json')) : [];
  const all = files.map(file => JSON.parse(readFileSync(path.join(dir, file), 'utf8'))).map(source => {
    const id = `${source.server}-${source.version.toLowerCase()}`;
    // A version can carry a label ("2.2.23 (Dec 2)"): keep the address to letters, digits and dashes.
    const slug = source.version.toLowerCase().replace(/\./g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const url = source.server === 'live' ? `/patches/${slug}.html` : `/patches/test/${slug}.html`;
    const groups = {};
    const heroChanges = [];
    for (const section of source.sections) {
      const group = groupOf(section);
      if (!group) continue;
      for (const entry of section.entries) {
        const hero = entry.link?.type === 'hero' ? findHero(entry.link, entry) : null;
        const item = entry.link?.type === 'item' ? itemByName.get(norm(entry.link.name || entry.title)) : null;
        // Entries imported without a body (a sentence cut into the title) carry no information worth a card.
        if (!entry.body && !hero && group !== 'designers' && entry.title.length > 60) continue;
        const record = { ...entry, title: entry.title.replace(/\s*\((?:↑|↓|~|↕)\)\s*$/, ''), group, hero, item, parsed: parseBody(entry.body) };
        let target = group;
        // A hero section entry that is not a hero (creeps, bounty, minions) is a battlefield change.
        if ((group === 'heroes' || group === 'revamp') && !hero) {
          if (/hero/i.test(entry.title) || entry.type === 'info') continue;
          target = 'battlefield';
        }
        const roleChange = entry.type === 'info' && /^Role:.*>>/i.test(entry.body || '');
        if (hero && (BALANCE.has(entry.type) || roleChange)) {
          if (group === 'revamp' || entry.type === 'rework' || (entry.type === 'new' && group !== 'heroes')) target = 'revamp';
          else if (group !== 'heroes' && group !== 'revamp') target = 'heroes';
          // In a new/revamp section the entry title says which one it is ("New Hero: Shifting Cloud - Sora", "Revamped Hero: ...").
          const type = roleChange ? 'adjust' : target !== 'revamp' ? entry.type : /new hero/i.test(entry.title) ? 'new' : /revamp/i.test(entry.title) || entry.type === 'rework' ? 'rework' : entry.type === 'new' ? (/revamp/i.test(section.title) ? 'rework' : 'new') : entry.type;
          record.type = type;
          heroChanges.push({ hero, type, entry: record });
        }
        (groups[target] ||= []).push(record);
      }
    }
    // One card per hero: the source sometimes lists a hero twice (an extra adjustment later in the same patch).
    const counts = { buff: 0, nerf: 0, adjust: 0, rework: 0, new: 0 };
    const seen = new Map();
    for (const change of heroChanges) {
      if (!seen.has(change.hero.anchor || change.hero.slug)) seen.set(change.hero.anchor || change.hero.slug, change);
    }
    for (const change of seen.values()) counts[change.type] = (counts[change.type] || 0) + 1;
    // The source fills a patch in during its first days: its last edit is the page's modification date.
    const edited = String(source.sourceUpdated || '').slice(0, 10);
    const updated = edited > source.released ? edited : source.released;
    return { id, server: source.server, version: source.version, slug, url, released: source.released, updated, title: source.title, summary: source.summary, groups, heroChanges: [...seen.values()], counts, source };
  });
  const byDate = (a, b) => (b.released || '').localeCompare(a.released || '') || b.version.localeCompare(a.version, 'en', { numeric: true });
  const live = all.filter(patch => patch.server === 'live' && patch.released >= LIVE_SINCE).sort(byDate);
  const test = all.filter(patch => patch.server === 'test' && patch.released >= TEST_SINCE).sort(byDate);
  const current = live[0];
  // The Dec 2 adjustment is a hotfix of 2.2.23. Keep the Nov 11 base as the boundary.
  const baseVersion = current?.version.match(/^\d+\.\d+\.\d+/)?.[0];
  const baseLive = live.find(patch => patch.version === baseVersion) || current;
  const cycle = test.filter(patch => patch.released > (baseLive?.released || ''));
  // Review at the level of a particular test note. Freya's Nov 19 changes are distinct
  // from her Nov 26 damage-to-creeps buff. Never remove a hero from future tests by name.
  const resolved = new Map();
  if (live.some(p => p.source.slug === '2026-12-02-original')) {
    for (const slug of ['freya','mathilda','joy','franco','popol-and-kupa'])
      resolved.set('2.2.36/'+slug,'live');
  }
  if (test.some(p => p.version === '2.2.38')) {
    resolved.set('2.2.38/popol-and-kupa','live');
    for (const v of ['2.2.32','2.2.34','2.2.36','2.2.38']) resolved.set(v+'/ixia','reverted');
    // Earlier test values for Popol were superseded when his skill was replaced.
    resolved.set('2.2.32/popol-and-kupa','superseded');
  }
  const inReview = (patch,change) => cycle.includes(patch) &&
    !resolved.has(patch.version+'/'+change.hero.slug);
  const reviewChanges = patch => patch.heroChanges.filter(change=>inReview(patch,change));
  const published = [...live, ...test];
  // Full patch (system and fixes too) only where it still matters: the live patch in force and test patches.
  for (const patch of published) patch.full = patch === current || patch.server === 'test';
  for (const [index, patch] of live.entries()) { patch.newer = live[index - 1] || null; patch.older = live[index + 1] || null; }
  for (const [index, patch] of test.entries()) { patch.newer = test[index - 1] || null; patch.older = test[index + 1] || null; }

  const history = {};
  for (const patch of published) for (const change of patch.heroChanges) (history[change.hero.slug] ||= []).push({ patch, ...change });

  // Russian helpers bound to the memory and the site's names.
  const titleRu = record => {
    if (record.hero) return record.hero.ru;
    if (record.item) return record.item.ru;
    if (record.link?.type === 'spell') return spellRu[record.link.name] || spellRu[record.title] || memory[record.title] || null;
    if (record.link?.type === 'emblem_talent') return talentRu[record.link.name] || talentRu[record.title] || memory[record.title] || null;
    if (record.link?.type === 'emblem') return emblemRu[record.link.name] || memory[record.title] || null;
    return memory[record.title] || null;
  };

  const shown = patch => Object.entries(patch.groups).filter(([group]) => patch.full || !['system', 'fixes'].includes(group));

  // Everything a patch page needs in Russian that the memory does not hold yet.
  const missing = patch => {
    const out = [];
    if (patch.summary && !memory[patch.summary]) out.push(patch.summary);
    for (const [, records] of shown(patch)) for (const record of records) {
      if (titleRu(record) == null && !record.hero) out.push(record.title);
      out.push(...segmentsOf(record, ctxFor(record.hero)));
    }
    return [...new Set(out.filter(Boolean))];
  };

  return { all, live, test, cycle, baseLive, inReview, reviewChanges, current, published, history, memory, titleRu, shown, missing, ctxFor, TYPES, ruLabel, ruText, ruValue };
}
