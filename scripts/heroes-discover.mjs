// Finds heroes MOONTON added after the last one the site knows and prepares them (content/heroes-pending.json).
// The official hero page (https://www.mobilelegends.com/hero/detail?heroid=N) is rendered in a browser exactly as a
// visitor sees it, in English and in Russian, for N = known heroes + 1, + 2, ...; the hero data the page loads gives the
// name, roles, lanes, the portrait (its file hash identifies the hero on the rank page) and the card art.
// The portrait (96 px) and the card art (240x390) are saved at once; scripts/heroes-refresh.mjs moves a pending hero
// into content/heroes.json as soon as the rank page has his statistics, and every other part of the site (profile,
// tier list, builds, skins, patches, story) follows from heroes.json on the next runs.
// Usage: node scripts/heroes-discover.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// DISCOVER_FROM / DISCOVER_OUT: a dry run from an earlier heroid into another file (to test against a known hero).
const PENDING = process.env.DISCOVER_OUT || path.join(root, 'content/heroes-pending.json');
const browserPath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find(candidate => candidate && existsSync(candidate));
if (!browserPath) throw new Error('No Chrome or Edge found; set CHROME_PATH.');

const ROLES = { tank: 'Tank', fighter: 'Fighter', assassin: 'Assassin', mage: 'Mage', marksman: 'Marksman', support: 'Support' };
const laneOf = title => /roam/i.test(title) ? 'Roam' : /jungl/i.test(title) ? 'Jungle' : /gold/i.test(title) ? 'Gold Lane' : /exp/i.test(title) ? 'EXP Lane' : /mid/i.test(title) ? 'Mid Lane' : null;
const hashOf = url => (/100_([0-9a-f]{32})\.png/.exec(String(url || '')) || [])[1] || null;
const slugOf = name => String(name).toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function heroData(context, heroid) {
  const page = await context.newPage();
  let found = null;
  page.on('response', async response => {
    if (!/\/api\/gms\/source\/2669606\/2756564/.test(response.url())) return;
    try { found = await response.json(); } catch {}
  });
  await page.goto(`https://www.mobilelegends.com/hero/detail?heroid=${heroid}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  for (let i = 0; i < 40 && !found; i++) await page.waitForTimeout(300);
  await page.close();
  const record = found?.data?.records?.[0]?.data;
  const hero = record?.hero?.data;
  return hero && Number(hero.heroid) === heroid && hero.name ? hero : null;
}

async function save(url, file, resize) {
  if (existsSync(file)) return true;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    await mkdir(path.dirname(file), { recursive: true });
    await sharp(Buffer.from(await response.arrayBuffer())).resize(...resize).webp({ quality: 86 }).toFile(file);
    return true;
  } catch (error) { console.warn(`  ${path.basename(file)}: ${error.message}`); return false; }
}

const known = JSON.parse(await readFile(path.join(root, 'content/heroes.json'), 'utf8')).heroes;
const pending = JSON.parse(await readFile(PENDING, 'utf8').catch(() => '{"heroes":[]}'));
const knownSlugs = new Set(process.env.DISCOVER_FROM ? [] : known.map(hero => hero.slug));
const browser = await chromium.launch({ executablePath: browserPath, headless: true });
const en = await browser.newContext({ locale: 'en-US', viewport: { width: 1500, height: 1000 } });
const ru = await browser.newContext({ locale: 'ru-RU', viewport: { width: 1500, height: 1000 } });
const found = [];
try {
  const first = Number(process.env.DISCOVER_FROM) || known.length + 1;
  for (let heroid = first; heroid <= first + 3; heroid++) {
    const english = await heroData(en, heroid);
    if (!english) break;
    const russian = await heroData(ru, heroid);
    const slug = slugOf(english.name);
    if (knownSlugs.has(slug)) continue;
    const hero = {
      slug, heroid, en: english.name.trim(), ru: (russian?.name || english.name).trim(),
      roles: (english.sortid || []).map(item => ROLES[String(item?.data?.sort_title || '').toLowerCase()]).filter(Boolean),
      lanes: (english.roadsort || []).map(item => laneOf(item?.data?.road_sort_title)).filter(Boolean),
      hash: hashOf(english.head), art: hashOf(english.smallmap), found: new Date().toISOString().slice(0, 10)
    };
    if (!hero.hash || !hero.roles.length) { console.warn(`heroes-discover: heroid ${heroid} (${hero.en}) has no portrait or role yet, skipped`); continue; }
    if (!process.env.DISCOVER_FROM) await save(english.head, path.join(root, `images/heroes/${slug}.webp`), [96, 96]);
    if (english.smallmap && !process.env.DISCOVER_FROM) await save(english.smallmap, path.join(root, `images/heroes/art/${slug}.webp`), [240, 390, { fit: 'cover', position: 'top' }]);
    found.push(hero);
    console.log(`heroes-discover: new hero ${hero.en} / ${hero.ru} (heroid ${heroid}), ${hero.roles.join(', ')}, ${hero.lanes.join(', ')}`);
  }
} finally {
  await browser.close();
}
const bySlug = new Map([...pending.heroes.filter(hero => !knownSlugs.has(hero.slug)), ...found].map(hero => [hero.slug, hero]));
const next = JSON.stringify({ note: 'Heroes found on the official site and waiting for statistics on the rank page (scripts/heroes-discover.mjs).', heroes: [...bySlug.values()] }, null, 1) + '\n';
const before = await readFile(PENDING, 'utf8').catch(() => '');
if (next !== before) await writeFile(PENDING, next);
if (!found.length) console.log(`heroes-discover: no hero after heroid ${known.length}.`);
