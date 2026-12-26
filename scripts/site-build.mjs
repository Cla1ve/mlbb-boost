import { toUsd } from './en-usd.mjs';
import { mountRising } from './rising-widget.mjs';
import { mountOrder } from './order-widget.mjs';
import { renderNickTool } from './nickname-page.mjs';
import { glossaryGuide } from './glossary-page.mjs';
import { gameMenu } from './game-menu.mjs';
import { BACK_SCRIPT } from './page-back.mjs';
import { readFile, writeFile, mkdir, readdir, rename, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
import TurndownService from 'turndown';
import reviewText from '../js/review-text.js';
import { heroGuides, rateHeroes } from './hero-pages.mjs';
import { itemGuides, itemIndex } from './item-pages.mjs';
import { skinGuides } from './skin-pages.mjs';
import { patchModel } from './patch-model.mjs';
import { patchGuides, ruVersionLabels } from './patch-pages.mjs';
import { m8Guides } from './m8-section.mjs';
import { offerKit } from './offer-banners.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://boostmlbb.ru';
const read = file => readFile(path.join(root, file), 'utf8');
async function save(file, text) {
  const filename = path.join(root, file);
  await mkdir(path.dirname(filename), { recursive: true });
  const lf = text.replace(/\r\n/g, '\n');
  const normalized = file.startsWith('en/') && file.endsWith('.html') ? toUsd(lf)
    : !file.startsWith('en/') && !file.startsWith('markdown/en/') && /\.(?:html|xml|md)$/.test(file) ? ruVersionLabels(lf) : lf;
  const next = file.endsWith('.html') ? normalized.replace(/[\t ]+$/gm, '') : normalized;
  let old = '';
  try { old = await readFile(filename, 'utf8'); } catch {}
  if (old === next) return;
  // Some Windows indexers lock generated pages against truncation. Publish a complete file in one rename.
  const temp = filename + '.' + process.pid + '.tmp';
  try {
    await writeFile(temp, next);
    for (let attempt = 0; ; attempt++) {
      try { await rename(temp, filename); break; }
      catch (error) {
        if (process.platform !== 'win32' || !['EBUSY', 'UNKNOWN', 'EPERM', 'EACCES'].includes(error.code) || attempt >= 6) throw error;
        await new Promise(resolve => setTimeout(resolve, 100 * 2 ** attempt));
      }
    }
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const config = JSON.parse(await read('content/seo-pages.json'));
const heroesData = JSON.parse(await read('content/heroes.json'));
const orderHeroes = heroesData.heroes.map(({slug, ru, en}) => ({slug, ru, en}));
// Professional draft statistics (scripts/pro-meta.mjs) feed the tier calculation; the pages still build without them.
const proMeta = await read('content/pro-meta.json').then(JSON.parse).catch(() => null);
if (proMeta) { for (const hero of heroesData.heroes) hero.pro = proMeta.heroes[hero.slug]; heroesData.heroes.proGames = proMeta.games; heroesData.proUpdated = proMeta.updated; heroesData.proMeta = proMeta; }
// Tiers keep a margin at the edges against the previous day's snapshot (scripts/tier-history.mjs).
{
  const history = await read('content/tier-history.json').then(JSON.parse).catch(() => null);
  const statsDate = String(heroesData.recentUpdated || heroesData.updated).slice(0, 10);
  heroesData.heroes.previousTiers = history?.snapshots.filter(item => item.date < statsDate).at(-1)?.tiers || null;
}
const HOME_NEWS_SLUG = 'msc-2026-playoff-schedule';
// A section pinned instead of an article (owner's choice 01.12: M8 for the time of the championship). The cover comes
// from the article the section replaced. Set HOME_PIN = null to return to HOME_NEWS_SLUG.
const HOME_PIN = {
  href: '/m8/', cover: 'm8-istanbul-world-road',
  // Own covers per language (images/news/m8-istanbul-world-road[-en]-*.webp): Granger's M7 skin art, M8 dates and the CIS teams.
  ru: { title: 'M8 по MLBB: расписание, сетка и результаты', excerpt: 'Чемпионат мира с 17 декабря по 23 января, призовой фонд $1 000 000. Team Spirit, Team Yandex и Aurevia Team — время матчей по Москве.', action: 'Открыть раздел', alt: 'Грейнджер в облике «Восходящий гром» из серии M7, надпись M8, даты 17 декабря — 23 января, призовой фонд $1 000 000 и команды Team Spirit, Team Yandex, Aurevia Team' },
  en: { title: 'M8 MLBB: schedule, bracket and results', excerpt: 'The world championship runs from December 17 to January 23 with a $1,000,000 prize pool. Groups, Swiss stage, playoffs and team rosters.', action: 'Open the section', alt: 'Granger in the M7 Thunder Ascendant skin, the M8 title, December 17 to January 23, a $1,000,000 prize pool and Team Spirit, Team Yandex, Aurevia Team' }
};
const newsPosts = JSON.parse(await read('content/news/posts.json')).posts.filter(post => post.status === 'published');
// Builds, skills and teammates (scripts/heroes-academy.mjs); pages still build without it.
const academyData = await read('content/heroes-academy.json').then(JSON.parse).catch(() => null);
// The item catalog (content/items.json) is the one source of item names: build icons on hero pages use the same Russian names as the shop.
const itemsData = JSON.parse(await read('content/items.json'));
const itemsById = itemIndex(itemsData);
if (academyData) for (const [id, entry] of Object.entries(academyData.items)) if (itemsById[id]) Object.assign(entry, itemsById[id]);
// "How to play": official combos (content/heroes-play.json), their Russian texts and the Russian case forms of names.
const playData = await read('content/heroes-play.json').then(JSON.parse).catch(() => null);
const comboRu = await read('content/combos-ru.json').then(text => JSON.parse(text).texts).catch(() => ({}));
const heroCases = JSON.parse(await read('content/hero-cases.json')).forms;
// Skins (content/skins.json from scripts/skins-data.mjs, Russian names in content/skins-ru.json): the /skins/ section and the hero profiles' skin tab.
const skinsData = await read('content/skins.json').then(JSON.parse).catch(() => null);
const skins = skinsData ? skinGuides(skinsData, JSON.parse(await read('content/skins-ru.json')), heroesData, heroCases, await read('content/skin-series.json').then(JSON.parse).catch(() => null)) : null;
// Patch notes of both servers (content/patches from scripts/patches-data.mjs, Russian in content/patches/ru.json): the /patches/
// section and the "Patches" tab of every hero profile.
const patches = academyData ? patchGuides(patchModel(root, { heroes: heroesData.heroes, academy: academyData.heroes, items: itemsData.items, names: JSON.parse(await read('content/mlbb-names-ru.json')) }), { root, academyData, skinsData, cases: heroCases }) : null;
// Full builds and pro builds (scripts/hero-builds.mjs); the build tab falls back to the ranked core items without them.
const fullBuilds = await read('content/hero-builds.json').then(text => JSON.parse(text).heroes).catch(() => null);
// Full hero stories (scripts/hero-lore.mjs): English original and the Russian translation, by hero.
const loreOf = file => read(file).then(text => JSON.parse(text).stories).catch(() => ({}));
const heroLore = { en: await loreOf('content/hero-lore/en.json'), ru: await loreOf('content/hero-lore/ru.json') };
// Daily tier snapshots (scripts/tier-history.mjs): the hub shows who moved up or down over the week.
const tierHistory = await read('content/tier-history.json').then(JSON.parse).catch(() => null);
config.guides.push(...heroGuides(heroesData, academyData, JSON.parse(await read('content/hero-story-fallbacks.json')), { play: playData, comboRu, cases: heroCases, skins, patches, fullBuilds, catalogItems: itemsData.items, lore: heroLore, tierHistory }));
config.guides.push(...itemGuides(itemsData, heroesData, academyData, { patches }));
if (skins) config.guides.push(...skins.guides);
if (patches) { config.guides.push(...patches.guides); await save('patches/rss.xml', patches.rss); }
// The M8 section (/m8/ and the team pages): content/m8.json (scripts/m8-data.mjs) and content/esports/teams.json (scripts/esports-teams.mjs).
{
  const m8Data = await read('content/m8.json').then(JSON.parse).catch(() => null);
  const teamsData = await read('content/esports/teams.json').then(JSON.parse).catch(() => null);
  config.guides.push(...m8Guides({ m8: m8Data, teamsData, heroes: rateHeroes(heroesData.heroes), proMeta, cases: heroCases }));
}
// The slang glossary (/glossary/): content/glossary.json, page and schema in scripts/glossary-page.mjs.
config.guides.push(glossaryGuide(JSON.parse(await read('content/glossary.json')), { items: itemsData.items }));
config.guides.push({
  file: 'nickname-generator/index.html', kind: 'tool', published: '2026-11-28',
  tool: { ru: 'Генератор ников и шрифтов для MLBB', en: 'MLBB nickname and font generator' },
  ru: ['Генератор ников и шрифтов для MLBB | MLBB Boost', 'Создайте ник для Mobile Legends по имени, герою или стилю. Примерьте шрифты и скопируйте готовый вариант.', ''],
  en: ['MLBB nickname and font generator | MLBB Boost', 'Create a Mobile Legends nickname by name, hero or style. Preview fonts and copy your favorite.', '']
});
const data = JSON.parse(await read('content/public-data.json'));
// Rank calculator banners on content pages.
const offerData = JSON.parse(await read('content/offer-banners.json'));
const offers = offerKit({ publicData: data, offers: offerData });
const heroBySlug = Object.fromEntries(heroesData.heroes.map(hero => [hero.slug, hero]));
function placeOffers(document, file, guide, lang) {
  const main = document.querySelector('main');
  if (!main) return;
  const make = html => { const box = document.createElement('div'); box.innerHTML = html; return box.firstElementChild; };
  const parts = file.split('/');
  const section = parts[0];
  const slug = parts[1]?.replace(/\.html$/, '');
  const hero = ['heroes', 'skins'].includes(section) && heroBySlug[slug] && offerData.heroes[slug] ? slug : null;
  // Some pages stack full-width sections, each with its own .container: an offer placed between them gets one too.
  const contained = node => {
    if (!node.parentElement.closest('.container')) { const box = document.createElement('div'); box.className = 'container'; node.replaceWith(box); box.append(node); }
    return node;
  };
  if (!guide || guide.kind === 'service') return;
  const article = main.querySelector('article');
  if (!article) return;
  // 1. The price: every old price block becomes the new one, with the same link and title. A hero page names the hero.
  const titleHtml = hero && (lang === 'en' ? `How much is a boost <em>on ${escape(heroBySlug[hero].en)}</em>?` : `Сколько стоит буст <em>на ${escape(offerData.heroes[hero].prep)}</em>?`);
  const price = (href, title, offer = 'profile') => make(offers.price({ lang, title, titleHtml, href, hero, seed: file, offer, position: 'profile' }));
  let priced = false;
  for (const node of article.querySelectorAll('aside.hero-cta')) {
    const href = node.querySelector('a[href*="order.html"]')?.getAttribute('href') || '/order.html?type=standard';
    node.replaceWith(price(href, node.querySelector('strong')?.textContent.trim()));
    priced = true;
  }
  // The glossary and the nickname tool end with two cards (a guide, the price): the price card becomes the full offer under them.
  for (const card of main.querySelectorAll('.nickname-guide a[data-rank-offer]')) {
    const block = price(card.getAttribute('href'), card.querySelector('strong')?.textContent.trim(), card.dataset.rankOffer);
    card.closest('.nickname-guide').after(block);
    contained(block);
    card.remove();
    priced = true;
  }
  if (!priced) {
    const faq = article.querySelector(':scope > section.seo-faq');
    const block = price('/order.html?type=standard', lang === 'en' ? 'How much does a rank boost cost?' : 'Сколько стоит поднять ранг?');
    if (faq) faq.before(block); else article.append(block);
    contained(block);
  }
  // Move the existing link as one unit. Filters and their results must stay together.
  const banner = article.querySelector('aside.bo');
  if (!banner) return;
  const place = (anchor, side, position, compact = true) => {
    if (!anchor) return;
    anchor[side](banner);
    banner.dataset.offerPosition = position;
    if (compact) banner.classList.add('bo--inline');
    contained(banner);
  };
  if (file === 'm8/index.html') {
    place(article.querySelector('#m8-stages'), 'before', 'before-schedule', false);
  } else if (guide.kind === 'esports') {
    place(article.querySelector('#matches'), 'after', 'after-team-matches');
  } else if (file === 'heroes/index.html') {
    place(article.querySelector('details.tier-method'), 'after', 'after-tier-list', false);
  } else if (file.startsWith('heroes/best-')) {
    place(article.querySelector('.list-page > #table'), 'after', 'after-role-table');
  } else if (file === 'patches/index.html' || file === 'patches/test/index.html') {
    place(article.querySelector('#archive'), 'before', 'before-archive', false);
  } else if (guide.kind === 'patch') {
    // Short notes can be read in one pass. On long ones use the gap after the linked summary.
    if (article.querySelectorAll('.pt-groups .pt-card, .pt-groups .pt-feature').length >= 8) {
      place(article.querySelector('.pt-verdict'), 'after', 'after-patch-summary');
    }
  } else if (file === 'skins/index.html') {
    place(article.querySelector('.skins-hub > #heroes'), 'before', 'after-skin-series');
  } else if (guide.kind === 'skin' && article.querySelector('.skin-hero')) {
    place(article.querySelector('#hero-skins, #series'), 'before', 'after-skin-details');
  } else if (file === 'skins/how-to-get.html') {
    place(article.querySelector('#series'), 'before', 'after-skin-guide');
  } else if (file === 'items/index.html') {
    place(article.querySelector('#popular'), 'before', 'after-item-catalog');
  } else if (guide.kind === 'item' && article.querySelector('.item-chapters > :is(#effect, #recipe, #heroes)')) {
    place(article.querySelector('.item-chapters > #story, .item-chapters > #more'), 'before', 'after-item-details');
  }
}
const changedDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(data.checkedAt));
const context = vm.createContext({ window: { MLBB_DICT: {} } });
for (const file of ['i18n-dict', 'i18n-reviews', 'i18n-legal', 'i18n-legal-body']) vm.runInContext(await read(`js/${file}.js`), context);
const translations = JSON.parse(await read('content/seo-translations.json'));
const dict = { ...context.window.MLBB_DICT, ...translations };
const patternMatch = (await read('js/i18n.js')).match(/var PATTERNS = (\[[\s\S]*?\n  \]);/);
const patterns = patternMatch ? vm.runInNewContext(patternMatch[1]) : [];
const untranslated = new Map();
function translate(value, file) {
  const key = value.replace(/\s+/g, ' ').trim();
  if (!key) return value;
  const result = dict[key] || patterns.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), key);
  if (/[А-Яа-яЁё]/.test(result) && !/^ИП:|Маматисаков|Москва|СБП|МИР/.test(result)) {
    if (!untranslated.has(key)) untranslated.set(key, new Set());
    untranslated.get(key).add(file);
  }
  return value.replace(value.trim(), result);
}
function translateDOM(element, file) {
  if (element.nodeType === 3) { element.nodeValue = translate(element.nodeValue, file); return; }
  if (element.nodeType !== 1 || ['SCRIPT', 'STYLE', 'CODE', 'SVG'].includes(element.tagName) || element.closest('[data-i18n-skip]')) return;
  for (const attr of ['placeholder', 'title', 'aria-label', 'alt', 'label']) {
    if (element.hasAttribute(attr)) element.setAttribute(attr, translate(element.getAttribute(attr), file));
  }
  [...element.childNodes].forEach(node => translateDOM(node, file));
}
// Root redirect stubs (old addresses such as contact.html, written by hand with meta refresh) are not pages: they stay
// as they are, out of the build, the sitemap and the English copy.
const isRedirectStub = async file => /<meta\s+http-equiv="refresh"/i.test(await readFile(path.join(root, file), 'utf8'));
const pageFiles = [];
for (const file of (await readdir(root)).filter(file => file.endsWith('.html') && !file.startsWith('enot_'))) if (!(await isRedirectStub(file))) pageFiles.push(file);
const filePath = file => file === 'index.html' ? '/' : file.endsWith('/index.html') ? `/${file.slice(0, -'index.html'.length)}` : `/${file}`;
const localized = (pathname, lang) => lang === 'en' ? `/en${pathname}` : pathname;
const allPaths = new Set([...pageFiles.map(filePath), ...config.guides.map(g => filePath(g.file))]);
function localURL(value, lang, isNavigation) {
  if (!value || /^(?:https?:|mailto:|tel:|data:|javascript:|#|\/\/)/i.test(value)) return value;
  const url = new URL(value, origin + '/');
  if (url.pathname === '/index.html') url.pathname = '/';
  if (isNavigation && lang === 'en' && (allPaths.has(url.pathname) || url.pathname.startsWith('/news/'))) url.pathname = '/en' + url.pathname;
  url.searchParams.delete('lang');
  return url.pathname + url.search + url.hash;
}
function links(document, lang) {
  for (const element of document.querySelectorAll('[href], [src], [srcset]')) {
    if (element.hasAttribute('href') && !element.matches('link[rel="canonical"],link[hreflang]') && !element.closest('.lang-switcher')) element.setAttribute('href', localURL(element.getAttribute('href'), lang, element.tagName === 'A' || element.matches('link[rel="service-doc"],link[rel="describedby"]')));
    if (element.hasAttribute('src')) element.setAttribute('src', localURL(element.getAttribute('src'), lang, false));
    if (element.hasAttribute('srcset')) element.setAttribute('srcset', element.getAttribute('srcset').split(',').map(candidate => {
      const [src, ...descriptor] = candidate.trim().split(/\s+/);
      return [localURL(src, lang, false), ...descriptor].join(' ');
    }).join(', '));
  }
}
function meta(document, selector, name, value, property = false) {
  const nodes = [...document.querySelectorAll(selector)];
  const element = nodes.shift() || document.createElement('meta');
  nodes.forEach(node => node.remove());
  element.setAttribute(property ? 'property' : 'name', name);
  element.setAttribute('content', value);
  if (!element.parentNode) document.head.append(element);
}
function block(document, tag, content) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = content;
  wrapper.firstElementChild.setAttribute('data-seo-generated', tag);
  document.querySelector(`[data-seo-generated="${tag}"]`)?.remove();
  document.querySelector('main').append(...wrapper.childNodes);
}
const guideOf = file => config.guides.find(g => g.file === file);
// Footer links: catalogue sections and service pages first, then guides. Two short columns read better than one list of twenty.
const footerSections = [
  ['/heroes/', 'Тир-лист MLBB', 'MLBB tier list'],
  ['/items/', 'Предметы MLBB', 'MLBB items'],
  ['/skins/', 'Скины MLBB', 'MLBB skins'],
  ['/patches/', 'Патчи MLBB', 'MLBB patches'],
  ['/m8/', 'M8 MLBB', 'M8 MLBB'],
  ['/nickname-generator/', 'Генератор ников', 'Name generator'],
  ['/glossary/', 'Сленг MLBB', 'MLBB slang'],
  ['/news/', 'Новости и гайды', 'News and guides'],
  ['/boost/mythic.html', 'Буст Мифика', 'Mythic boost'],
  ['/boost/hero.html', 'Буст на герое', 'Hero boost'],
  ['/guides/mythic-placement.html', 'Калибровка Мифика', 'Mythic placement']
];
const footerGuides = [
  ['/news/mlbb-beginner-guide/', 'Гайд для новичков', 'Beginner guide'],
  ['/news/mlbb-ranks-in-order/', 'Ранги по порядку', 'Ranks in order'],
  ['/news/mlbb-season-end-rank-reset/', 'Конец сезона и сброс', 'Season end and reset'],
  ['/news/mlbb-rank-up-solo/', 'Как поднять ранг соло', 'Rank up solo'],
  ['/news/mlbb-who-to-ban/', 'Кого банить в MLBB', 'Who to ban in MLBB'],
  ['/news/mlbb-builds-2026/', 'Сборки на героев MLBB', 'MLBB hero builds'],
  ['/news/mlbb-emblems/', 'Эмблемы и таланты', 'Emblems and talents'],
  ['/news/mlbb-starlight/', 'Звёздный участник', 'StarLight skins'],
  ['/news/mlbb-collaborations/', 'Коллаборации MLBB', 'MLBB collaborations'],
  ['/news/mlbb-account-bind-recover/', 'Аккаунт MLBB: привязка', 'MLBB account binding'],
  ['/news/mlbb-server-region-id/', 'Сервер, регион и ID', 'Server, region and ID'],
  ['/news/mlbb-faceit/', 'Фейсит для MLBB', 'FACEIT for MLBB'],
  ['/news/mlbb-not-working/', 'Почему не запускается MLBB', 'MLBB launch and lag fixes']
];
const typeLabels = { ru: { standard: 'Обычный', role: 'На роли', hero: 'На герое', party: 'В пати' }, en: { standard: 'Account', role: 'Role', hero: 'Hero', party: 'Party' } };
const typeOrder = ['standard', 'role', 'hero', 'party'];
const priceOf = (category, type) => data.prices.find(r => r.category === category)?.prices.find(p => p.type === type)?.price;
const money = (value, lang) => `${new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU').format(value).replace(/[\u00a0\u202f]/g, ' ')} ₽`;
const categoryName = (row, lang) => lang === 'en' ? translate(row.category_name, 'content/seo-pages.json') : row.category_name;
function formatDate(iso, lang) {
  const text = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  return text.replace(/\s*г\.$/, '');
}
// Route examples priced from the same public snapshot as /prices.html (stars × base rate).
const routeExamples = [
  ['legend', 25, 'Легенда V 1⭐ → Мифик 0⭐', 'Legend V 1⭐ → Mythic 0⭐', ['Легенда V', 'Legend V', 'Legend'], ['Мифик', 'Mythic', 'Mythic']],
  ['mythic', 15, 'Мифик 10⭐ → Мифическая честь 25⭐', 'Mythic 10⭐ → Mythical Honor 25⭐', ['Мифик 10⭐', 'Mythic 10⭐', 'Mythic'], ['Честь 25⭐', 'Honor 25⭐', 'Mythical_Honor']],
  ['honor', 25, 'Мифическая честь 25⭐ → Мифическая слава 50⭐', 'Mythical Honor 25⭐ → Mythical Glory 50⭐', ['Честь 25⭐', 'Honor 25⭐', 'Mythical_Honor'], ['Слава 50⭐', 'Glory 50⭐', 'Mythical_Glory']],
  ['glory', 50, 'Мифическая слава 50⭐ → Мифический бессмертный 100⭐', 'Mythical Glory 50⭐ → Mythical Immortal 100⭐', ['Слава 50⭐', 'Glory 50⭐', 'Mythical_Glory'], ['Бессмертный 100⭐', 'Immortal 100⭐', 'Mythical_Immortal']],
  ['immortal', 50, 'Мифический бессмертный 100⭐ → 150⭐', 'Mythical Immortal 100⭐ → 150⭐', ['Бессмертный 100⭐', 'Immortal 100⭐', 'Mythical_Immortal'], ['Бессмертный 150⭐', 'Immortal 150⭐', 'Mythical_Immortal']]
];
const rankImages = { warrior_elite: ['Warrior', 'Elite'], master_gm: ['Master', 'Grandmaster'], epic: ['Epic'], legend: ['Legend'], mythic_calibration: ['Mythic'], mythic: ['Mythic'], honor: ['Mythical_Honor'], glory: ['Mythical_Glory'], immortal: ['Mythical_Immortal'] };
const unitLabel = (category, lang) => category === 'mythic_calibration' ? (lang === 'en' ? '/win' : '/победа') : '/⭐';
// Compact price table for landings: ranks in rows, formats in columns, the page's format highlighted.
function rankCards(list, highlight, lang) {
  const en = lang === 'en';
  const rows = list === 'all' ? data.prices : list.split(',').map(category => data.prices.find(r => r.category === category)).filter(Boolean);
  const hl = type => type === highlight ? ' class="is-hl"' : '';
  const perWin = rows.some(row => row.category === 'mythic_calibration');
  const note = rows.length === 1 && perWin ? (en ? 'Price per win in placement, RUB' : 'Цена за победу в калибровке, ₽') : perWin ? (en ? 'Price per star, RUB; Mythic placement is per win' : 'Цена за звезду, ₽; калибровка Мифика — за победу') : (en ? 'Price per star, RUB' : 'Цена за звезду, ₽');
  const head = `<thead><tr><th scope="col">${en ? 'Rank' : 'Ранг'}</th>${typeOrder.map(type => `<th scope="col"${hl(type)}>${typeLabels[lang][type]}</th>`).join('')}</tr></thead>`;
  const body = rows.map(row => `<tr><th scope="row"><span class="lp-ptable__rank"><span class="lp-ptable__icons" aria-hidden="true">${rankImages[row.category].map(name => `<img src="/images/ranks/${name}.webp" width="40" height="40" alt="" loading="lazy" decoding="async">`).join('')}</span><span>${categoryName(row, lang)}</span></span></th>${typeOrder.map(type => `<td${hl(type)}>${money(priceOf(row.category, type), lang)}</td>`).join('')}</tr>`).join('');
  return `<div class="lp-ptable-wrap"><table class="lp-ptable"><caption>${note}</caption>${head}<tbody>${body}</tbody></table></div><a class="lp-ptable__cta" href="${localized('/order.html', lang)}?type=${highlight || 'standard'}">${en ? 'Calculate your order' : 'Рассчитать свой заказ'} <i class="fas fa-arrow-right" aria-hidden="true"></i></a>`;
}
// A route tile opens the calculator on that exact route, so the reader sees the full price in one tap.
const routeQuery = { legend: 'from=legend-5&fs=1&to=mythic&ts=0', mythic: 'from=mythic&fs=10&to=honor&ts=25', honor: 'from=honor&fs=25&to=glory&ts=50', glory: 'from=glory&fs=50&to=immortal&ts=100', immortal: 'from=immortal&fs=100&to=immortal&ts=150' };
function routeTiles(type, lang) {
  const en = lang === 'en';
  return `<div class="lp-routes">${routeExamples.map(([category, stars, , , from, to]) => `<a class="lp-route" href="${localized('/order.html', lang)}?type=${type}${routeQuery[category] ? `&amp;${routeQuery[category]}` : ''}"><span class="lp-route__icons" aria-hidden="true"><img src="/images/ranks/${from[2]}.webp" width="48" height="48" alt="" loading="lazy" decoding="async"><i class="fas fa-arrow-right"></i><img src="/images/ranks/${to[2]}.webp" width="48" height="48" alt="" loading="lazy" decoding="async"></span><span class="lp-route__name">${en ? from[1] : from[0]} → ${en ? to[1] : to[0]}</span><span class="lp-route__meta">${stars} ${en ? 'stars' : 'звёзд'} · <u>${en ? 'Check duration' : 'Узнать срок'}</u></span><strong class="lp-route__price">${en ? 'from' : 'от'} ${money(priceOf(category, type) * stars, lang)}</strong></a>`).join('')}</div>`;
}
function fillTokens(html, lang) {
  const en = lang === 'en';
  return html
    .replace(/\{\{prices:(\w+(?:,\w+)*)\}\}/g, (_, list) => {
      const categories = list.split(',');
      const rows = data.prices.filter(r => categories.includes(r.category) || list === 'all');
      return `<div class="seo-table-wrap"><table class="seo-table"><caption>${en ? 'Base rate per star in RUB; Mythic placement is per win' : 'Базовый тариф за звезду, ₽; калибровка Мифика — за победу'}</caption><thead><tr><th scope="col">${en ? 'Rank' : 'Ранг'}</th>${typeOrder.map(t => `<th scope="col">${typeLabels[lang][t]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${categoryName(r, lang)}</th>${typeOrder.map(t => `<td>${money(priceOf(r.category, t), lang)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    })
    .replace(/\{\{routes(?::(\w+))?\}\}/g, (_, only) => {
      const types = only ? [only] : typeOrder;
      return `<div class="seo-table-wrap"><table class="seo-table"><caption>${en ? 'Example routes: stars × base rate, before discounts' : 'Примеры маршрутов: звёзды × базовый тариф, без скидок'}</caption><thead><tr><th scope="col">${en ? 'Route' : 'Маршрут'}</th><th scope="col">${en ? 'Stars' : 'Звёзд'}</th>${types.map(t => `<th scope="col">${typeLabels[lang][t]}</th>`).join('')}</tr></thead><tbody>${routeExamples.map(([category, stars, ru, enName]) => `<tr><th scope="row">${en ? enName : ru}</th><td>${stars}</td>${types.map(t => `<td>${money(priceOf(category, t) * stars, lang)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    })
    .replace(/\{\{rankCards:([\w,]+)(?:\|(\w+))?\}\}/g, (_, list, highlight) => rankCards(list, highlight, lang))
    .replace(/\{\{routeTiles:(\w+)\}\}/g, (_, type) => routeTiles(type, lang))
    .replace(/\{\{reviews:(\w+)\}\}/g, (_, kind) => {
      const fits = r => kind === 'hero' ? r.boostType === 'hero' : kind === 'party' ? r.boostType === 'party' : kind === 'placement' ? /^(Легенда|Мифик,)/.test(r.rankFrom || '') && /Миф/.test(r.rankTo || '') : kind === 'mythic' ? /Миф/.test(r.rankTo || '') : true;
      // Prefer different starting ranks so three cards show different routes, not three Immortal orders.
      const rude = /бля|ху[йяеи]|пизд|[её]ба[нт]|сука|нахер/i;
      const pool = data.reviews.filter(r => fits(r) && !rude.test(r.text || '')), pick = [], seen = new Set();
      for (const r of pool) { const tier = String(r.rankFrom || '').split(/[,\s]/)[0] + String(r.rankFrom || '').split(/[,\s]/)[1]; if (!seen.has(tier)) { seen.add(tier); pick.push(r); } if (pick.length === 3) break; }
      for (const r of pool) { if (pick.length === 3) break; if (!pick.includes(r)) pick.push(r); }
      return pick.length ? reviewWall(pick, lang) : '';
    })
    .replace(/\{\{priceData\}\}/g, () => `<script type="application/json" id="rank-tool-prices">${JSON.stringify(Object.fromEntries(data.prices.map(r => [r.category, Object.fromEntries(r.prices.map(p => [p.type, p.price]))])))}</script>`)
    .replace(/\{\{reviewCount\}\}/g, () => new Intl.NumberFormat(en ? 'en-US' : 'ru-RU').format(data.reviewStats.count).replace(/[\u00a0\u202f]/g, ' '))
    .replace(/\{\{checkedDate\}\}/g, () => formatDate(changedDate, lang))
    .replace(/\{\{(\w+)\}\}/g, (token, name) => {
      const named = {
        mythicFrom: priceOf('mythic', 'standard'), immortalStd: priceOf('immortal', 'standard'),
        heroFrom: Math.min(...data.prices.map(r => priceOf(r.category, 'hero'))), heroMythic: priceOf('mythic', 'hero'), heroImmortal: priceOf('immortal', 'hero'),
        calibrationStd: priceOf('mythic_calibration', 'standard'), calibrationParty: priceOf('mythic_calibration', 'party'),
        stdFrom: Math.min(...data.prices.map(r => priceOf(r.category, 'standard'))), partyFrom: Math.min(...data.prices.map(r => priceOf(r.category, 'party'))),
        roleFrom: Math.min(...data.prices.map(r => priceOf(r.category, 'role'))),
        gloryRouteStd: priceOf('glory', 'standard') * 50, gloryRouteHero: priceOf('glory', 'hero') * 50, gloryRouteParty: priceOf('glory', 'party') * 50
      };
      if (!(name in named)) throw new Error(`Unknown content token ${token}`);
      return money(named[name], lang);
    });
}
// Same card as on /reviews.html (js/reviews.js createCard), rendered statically; styles in styles/review-card.css.
const boostMeta = { standard: ['fa-bolt', 'boost-standard', 'Стандартный', 'Standard'], role: ['fa-shield-halved', 'boost-role', 'На роли', 'Role'], hero: ['fa-khanda', 'boost-hero', 'На герое', 'On a hero'], party: ['fa-users', 'boost-party', 'В пати', 'In a party'], rising_login: ['fa-arrow-trend-up', 'boost-rising', 'Rising: вход', 'Rising: login'], rising_party: ['fa-arrow-trend-up', 'boost-rising', 'Rising: пати', 'Rising: party'] };
function avatarGradient(seed) {
  const text = String(seed || '');
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 360;
  return `linear-gradient(135deg, hsl(${h},70%,46%), hsl(${(h + 42) % 360},72%,38%))`;
}
// Rank icon before a rank written as text ("Мифическая честь, 44⭐"), the same set as js/reviews.js.
const RANK_TEXT_ICONS = [['Мифический бессмертный', 'Mythical_Immortal'], ['Мифическая слава', 'Mythical_Glory'], ['Мифическая честь', 'Mythical_Honor'], ['Мифическая калибровка', 'Mythic'], ['Мифик', 'Mythic'], ['Легенда', 'Legend'], ['Эпик', 'Epic'], ['Грандмастер', 'Grandmaster'], ['Мастер', 'Master'], ['Элита', 'Elite'], ['Воин', 'Warrior']];
const rankTextIcon = text => { const hit = RANK_TEXT_ICONS.find(([name]) => String(text || '').trim().startsWith(name)); return hit ? `<img class="rc-rank-icon" src="/images/ranks/${hit[1]}.webp" width="24" height="24" alt="" loading="lazy" decoding="async">` : ''; };
function reviewCard(r, lang) {
  const en = lang === 'en';
  const rating = Math.max(0, Math.min(5, r.rating));
  const meta = boostMeta[r.boostType];
  let calculate = '';
  if (r.boostType === 'hero' && r.orderMode !== 'training') {
    const name = String(r.hero || '').trim().toLowerCase();
    const hero = orderHeroes.find(h => h.slug === r.heroSlug)
      || orderHeroes.find(h => h.ru.toLowerCase() === name || h.en.toLowerCase() === name);
    const query = new URLSearchParams(hero ? { type: 'hero', hero: hero.slug, hn: hero[lang] } : { type: 'hero' });
    const label = hero ? (en ? 'Calculate · ' : 'Рассчитать · ') + hero[lang]
      : (en ? 'Calculate hero boost' : 'Рассчитать буст на герое');
    calculate = `<a class="rc-tg-btn" href="${localized('/order.html', lang)}?${escape(query.toString())}">${escape(label)}</a>`;
  }
  const name = String(r.booster || '').trim();
  const param = (icon, label, value) => `<div class="rc-param"><i class="fas ${icon}" aria-hidden="true"></i><div class="rc-param-body"><span class="rc-param-label">${label}</span><span class="rc-param-value" lang="ru">${escape(value)}</span></div></div>`;
  const params = [r.hero ? param('fa-user-ninja', en ? 'Hero' : 'Герой', r.hero) : '', r.duration ? param('fa-clock', en ? 'Time' : 'Срок', r.duration) : ''].join('');
  const route = r.rankFrom && r.rankTo ? `<div class="rc-route"><div class="rc-route-col"><span class="rc-route-cap">${en ? 'Start' : 'Старт'}</span><span class="rc-route-rank">${rankTextIcon(r.rankFrom)}<span lang="ru">${escape(r.rankFrom)}</span></span></div><div class="rc-route-arrow" aria-hidden="true"><i class="fas fa-arrow-right-long"></i></div><div class="rc-route-col rc-route-col--to"><span class="rc-route-cap">${en ? 'Target' : 'Цель'}</span><span class="rc-route-rank">${rankTextIcon(r.rankTo)}<span lang="ru">${escape(r.rankTo)}</span></span></div></div>` : '';
  return `<article class="review-card rc-static">`
    + `<div class="rc-head"><div class="rc-booster"><div class="rc-avatar" style="background: ${avatarGradient(name)}" aria-hidden="true"><span lang="ru">${escape(name ? name.charAt(0).toUpperCase() : '?')}</span><span class="rc-avatar-check"><i class="fas fa-check"></i></span></div>`
    + `<div class="rc-booster-meta"><span class="rc-role-tag"><i class="fas fa-headset" aria-hidden="true"></i><span>${en ? 'Booster' : 'Бустер'}</span></span><div class="reviewer-name" lang="ru">${escape(name || (en ? 'Booster' : 'Бустер'))}</div><div class="rc-booster-sub"><i class="fas fa-circle-check" aria-hidden="true"></i><span>${en ? 'Verified booster' : 'Проверенный бустер'}</span></div></div></div>`
    + `<div class="rc-rating-wrap"><div class="rc-rating" role="img" aria-label="${en ? 'Rating' : 'Оценка'} ${rating}/5"><span class="rc-stars-full">${'★'.repeat(rating)}</span><span class="rc-stars-empty">${'★'.repeat(5 - rating)}</span></div><span class="rc-rating-cap">${en ? 'Client rating' : 'Оценка клиента'}</span></div></div>`
    + (meta ? `<div class="rc-boost-badge ${meta[1]}"><i class="fas ${meta[0]}" aria-hidden="true"></i><span>${en ? meta[3] : meta[2]}</span></div>` : '')
    + route
    + `<div class="rc-content"><i class="fas fa-quote-left rc-quote" aria-hidden="true"></i><p class="rc-text" lang="ru">${escape(reviewText.clean(r.text))}</p></div>`
    + (params ? `<div class="rc-params">${params}</div>` : '')
    + calculate
    + `<div class="rc-foot"><div class="rc-foot-info">${r.published ? `<span class="rc-date"><i class="far fa-calendar" aria-hidden="true"></i> <time datetime="${r.published}">${formatDate(r.published, lang)}</time></span>` : ''}</div><a class="rc-tg-btn" href="${escape(r.messageLink)}" target="_blank" rel="noopener noreferrer"><i class="fab fa-telegram" aria-hidden="true"></i><span>${en ? 'Open review' : 'Открыть отзыв'}</span></a></div>`
    + `</article>`;
}
function reviewWall(reviews, lang) {
  return `<div class="review-wall" data-i18n-skip>${reviews.map(r => reviewCard(r, lang)).join('')}</div>`;
}
const rankImg = (name, cls = '') => `<img class="${cls}" src="/images/ranks/${name}.webp" width="160" height="160" alt="" loading="lazy" decoding="async">`;
const heroImg = (slug, cls = '') => `<img class="${cls}" src="/images/heroes/${slug}.webp" width="96" height="96" alt="" loading="lazy" decoding="async">`;
function hubVisual(spec) {
  const [kind, value] = spec.split(':');
  if (kind === 'rank') return rankImg(value, 'hub-tile__rank');
  if (kind === 'ranks') return value.split(',').map(name => rankImg(name, 'hub-tile__rank hub-tile__rank--pair')).join('');
  if (kind === 'hero') return heroImg(value, 'hub-tile__hero');
  // Real item icons (two overlap like a rank pair): "items:blade-of-despair,dominance-ice".
  if (kind === 'items') return value.split(',').map(slug => { const item = itemsData.items.find(row => row.slug === slug); return item ? `<img class="hub-tile__rank hub-tile__rank--pair hub-tile__item" src="/images/mlbb/items/${item.id}.webp" width="64" height="64" alt="" loading="lazy" decoding="async">` : ''; }).join('');
  return `<i class="fas ${value}" aria-hidden="true"></i>`;
}
function guideHub(hub, lang) {
  const en = lang === 'en';
  const tiles = hub.items.map(([title, text, href, visual, kind]) => `<a class="hub-tile" href="${href}"><span class="hub-tile__media" aria-hidden="true">${hubVisual(visual)}</span><span class="hub-tile__body"><span class="hub-tile__kind">${kind}</span><strong>${title}</strong><span class="hub-tile__text">${text}</span></span><i class="fas fa-arrow-right hub-tile__go" aria-hidden="true"></i></a>`).join('');
  return `<section class="guide-hub" aria-labelledby="hub-${hub.id}"><div class="container"><div class="guide-hub__head"><span class="guide-hub__label">${hub.label}</span><h2 id="hub-${hub.id}">${hub.title}</h2>${hub.text ? `<p>${hub.text}</p>` : ''}</div><div class="guide-hub__grid">${tiles}</div></div></section>`;
}
// Product-style illustrations for landing heroes: the order as the bot shows it, with real rank icons.
function uiArt(kind, lang) {
  const en = lang === 'en';
  const t = (ru, enText) => en ? enText : ru;
  const card = (head, pill, body, foot) => `<div class="ui-art" aria-hidden="true"><div class="ui-card"><div class="ui-card__head"><span>${head}</span>${pill ? `<span class="ui-pill">${pill}</span>` : ''}</div>${body}<div class="ui-card__foot">${foot}</div></div></div>`;
  const route = (a, aLabel, b, bLabel) => `<div class="ui-route"><figure>${rankImg(a)}<figcaption>${aLabel}</figcaption></figure><span class="ui-route__arrow"><i class="fas fa-arrow-right"></i></span><figure>${rankImg(b)}<figcaption>${bLabel}</figcaption></figure></div>`;
  const progress = (pct, label) => `<div class="ui-progress"><span class="ui-progress__track"><span class="ui-progress__fill" style="width:${pct}%"></span></span><span class="ui-progress__label">${label}</span></div>`;
  if (kind === 'mythic') return fillTokens(card(t('Ваш заказ', 'Your order'), t('Обычный', 'Account'),
    route('Mythical_Glory', t('Слава 50⭐', 'Glory 50⭐'), 'Mythical_Immortal', t('Бессмертный 100⭐', 'Immortal 100⭐')) + progress(68, t('34 из 50⭐ · 21W 4L', '34 of 50⭐ · 21W 4L')),
    `<span>${t('Итого', 'Total')}</span><strong>{{gloryRouteStd}}</strong>`), lang);
  if (kind === 'hero') return fillTokens(card(t('Буст на герое', 'Hero boost'), t('На герое', 'Hero'),
    `<div class="ui-hero">${heroImg('harley', 'ui-hero__icon')}<div><strong>${t('Харли', 'Harley')}</strong><span>${t('Бессмертный 157⭐ → 168⭐', 'Immortal 157⭐ → 168⭐')}</span></div>${rankImg('Mythical_Immortal', 'ui-hero__rank')}</div>` + progress(82, t('9 из 11⭐ · 10W 1L', '9 of 11⭐ · 10W 1L')),
    `<span>${t('Медиана заказа', 'Median order')}</span><strong>${t('≈ 6 ч', '≈ 6 h')}</strong>`), lang);
  if (kind === 'placement') {
    const dots = ['w', 'w', 'l', 'w', 'w', 'l', '', '', '', ''].map((r, i) => `<span class="ui-match ui-match--${r || 'next'}">${r === 'w' ? '+2' : r === 'l' ? '0' : i + 1}</span>`).join('');
    return card(t('Калибровка Мифика', 'Mythic placement'), t('6 из 10', '6 of 10'),
      `<div class="ui-placement">${rankImg('Mythic', 'ui-placement__rank')}<div class="ui-matches">${dots}</div></div>`,
      `<span>${t('Мифик', 'Mythic')}</span><strong>8⭐</strong>`);
  }
  if (kind === 'party') return card(t('Пати', 'Party'), t('Готовы', 'Ready'),
    `<div class="ui-lobby"><div class="ui-player">${rankImg('Mythical_Glory')}<div><strong>${t('Вы', 'You')}</strong><span>${t('Мифическая слава', 'Mythical Glory')}</span></div><span class="ui-ready"></span></div><div class="ui-player">${rankImg('Mythical_Immortal')}<div><strong>${t('Бустер', 'Booster')}</strong><span>${t('Бессмертный', 'Immortal')}</span></div><span class="ui-ready"></span></div></div>`,
    `<span>${t('Вход в аккаунт', 'Account login')}</span><strong>${t('не нужен', 'not needed')}</strong>`);
  return '';
}
// The switch between the reference sections; news-pipeline.mjs draws the same one on the news pages.
// The way back to a section's list from its pages (hero profiles and rankings, items).
const BACK_ARROW = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const backLink = (href, ru, en, lang) => `<a class="page-back" href="${localized(href, lang)}" data-back>${BACK_ARROW}<span>${lang === 'en' ? en : ru}</span></a>${BACK_SCRIPT}`;
function guideArticle(guide, lang) {
  const en = lang === 'en';
  const [, , body, rawFaq = []] = guide[lang];
  const faq = rawFaq.map(([q, a]) => [q, fillTokens(a, lang)]);
  const crumbs = guide.crumb ? [localized(guide.crumb[0], lang), en ? guide.crumb[2] : guide.crumb[1]] : [localized('/services.html', lang), en ? 'Services' : 'Услуги'];
  const faqHTML = faq.length ? `<section class="seo-faq" aria-labelledby="faq-${guide.file.replace(/\W+/g, '-')}"><h2 id="faq-${guide.file.replace(/\W+/g, '-')}">${en ? 'Frequently asked questions' : 'Частые вопросы'}</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>` : '';
  if (guide.kind === 'glossary') return guide.render(lang);
  if (guide.kind === 'tool') return `<article class="news-page nickname-page"><header class="container nickname-intro"><h1>${guide[lang][0].split(' | ')[0]}</h1><p>${guide[lang][1]}</p></header>${renderNickTool(lang)}<aside class="container nickname-guide" aria-label="${en ? 'Next steps' : 'Что дальше'}"><a href="${localized('/news/mlbb-change-nickname/', lang)}"><span class="nickname-guide__icon" aria-hidden="true">📖</span><span><strong>${en ? 'How to change your nickname in MLBB' : 'Как сменить ник в MLBB'}</strong><small>${en ? 'Where to find the rename option and what a Rename Card costs' : 'Где сменить имя и сколько стоит карта смены ника'}</small></span></a><a href="${localized('/order.html', lang)}?type=standard" data-rank-offer="nickname-results"><img class="nickname-guide__rank" src="/images/ranks/Mythical_Immortal.webp" width="40" height="40" alt="" loading="lazy" decoding="async"><span><strong>${en ? 'How much does a rank boost cost?' : 'Сколько стоит поднять ранг?'}</strong><small>${en ? 'Pick your current rank and target, the price shows up on the site' : 'Укажите текущий ранг и цель, цена появится на сайте'}</small></span><span class="nickname-guide__btn">${en ? 'Calculate price' : 'Рассчитать цену'}</span></a></aside></article>`;
  if (guide.kind === 'hero') {
    const head = guide[lang][4];
    const profile = Boolean(head.portrait);
    return `<article class="atlas container ${profile ? 'arena-profile' : 'arena-directory'}">
      ${guide.file !== 'heroes/index.html' ? backLink('/heroes/', 'Тир-лист', 'Tier list', lang) : ''}
      ${head.html}
      ${body}${faqHTML}</article>`;
  }
  if (guide.kind === 'item') {
    const head = guide[lang][4];
    const index = guide.file === 'items/index.html';
    return `<article class="atlas container ${index ? 'arena-directory items-page' : 'arena-profile item-page'}">
      ${index ? '' : backLink('/items/', 'Все предметы', 'All items', lang)}
      ${head.html}
      ${guide[lang][2]}${faqHTML}</article>`;
  }
  if (guide.kind === 'skin') {
    const head = guide[lang][4];
    const index = guide.file === 'skins/index.html';
    return `<article class="atlas container ${index ? 'arena-directory skins-page' : 'arena-profile skin-page'}">
      ${index ? '' : guide.crumbs ? backLink(...guide.crumbs.at(-1), lang) : backLink('/skins/', 'Все скины', 'All skins', lang)}
      ${head.html}
      ${guide[lang][2]}${faqHTML}</article>`;
  }
  if (guide.kind === 'patch') {
    const head = guide[lang][4];
    const index = guide.file === 'patches/index.html';
    return `<article class="atlas container ${index ? 'arena-directory' : 'arena-profile'} patches-page">
      ${guide.back ? backLink(...guide.back, lang) : ''}
      ${head.html}
      ${guide[lang][2]}${faqHTML}</article>`;
  }
  if (guide.kind === 'esports') {
    const head = guide[lang][4];
    const index = guide.file === 'm8/index.html';
    return index
      ? `<article class="esports-page esports-hub">${head.html}${guide[lang][2]}<div class="container">${faqHTML}</div></article>`
      : `<article class="esports-page team-page atlas container arena-profile">${backLink(...guide.back, lang)}${head.html}${guide[lang][2]}${faqHTML}</article>`;
  }
  if (guide.layout === 'landing') {
    const hero = guide[lang][4];
    const art = guide.art ? `<div class="lp-hero__art">${uiArt(guide.art, lang)}</div>` : '';
    return `<div class="prices-page lp-page"><div class="prices-hero lp-hero${guide.art ? ' lp-hero--art' : ''}"><div class="hero-glow"></div><div class="container lp-hero__grid"><div class="lp-hero__copy"><nav class="lp-crumbs" aria-label="${en ? 'Breadcrumbs' : 'Хлебные крошки'}"><a href="${localized('/', lang)}">${en ? 'Home' : 'Главная'}</a> / <a href="${crumbs[0]}">${crumbs[1]}</a></nav><div class="hero-badge"><i aria-hidden="true" class="fas ${hero.icon}"></i><span>${hero.badge}</span></div><h1 class="prices-title">${hero.h1}</h1><p class="prices-subtitle lp-subtitle">${fillTokens(hero.sub, lang)}</p><div class="hero-cta lp-actions"><a href="${localized(hero.primary[1].split('?')[0], lang)}${hero.primary[1].includes('?') ? '?' + hero.primary[1].split('?')[1] : ''}" class="calc-btn"><i aria-hidden="true" class="fas fa-calculator"></i><span>${hero.primary[0]}</span></a><a href="${hero.secondary[1]}" class="lp-ghost"><i aria-hidden="true" class="${hero.secondaryIcon ? `fas ${hero.secondaryIcon}` : 'fab fa-telegram'}"></i><span>${hero.secondary[0]}</span></a></div></div>${art}</div></div><div class="container lp-body">${fillTokens(body, lang)}${faqHTML}</div></div>`;
  }
  return `<article class="seo-guide container${guide.wide ? ' seo-guide-wide' : ''}"><nav aria-label="${en ? 'Breadcrumbs' : 'Хлебные крошки'}"><a href="${localized('/', lang)}">${en ? 'Home' : 'Главная'}</a> / <a href="${crumbs[0]}">${crumbs[1]}</a></nav>${fillTokens(body, lang)}${faqHTML}</article>`;
}
function schema(document, file, lang, title, description, url) {
  const heading = document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() || title;
  document.querySelectorAll('script[type="application/ld+json"]').forEach(node => node.remove());
  const org = {
    '@type': 'Organization', '@id': `${origin}/#organization`, name: 'MLBB Boost', url: origin + '/',
    legalName: 'ИП Маматисаков Э.С.', identifier: { '@type': 'PropertyValue', propertyID: 'ОГРНИП', value: '326690000001430' },
    logo: { '@type': 'ImageObject', url: `${origin}/images/logo-512x512.png`, width: 512, height: 512 },
    email: 'cla1veisdetta@gmail.com', telephone: '+7-933-203-29-10',
    sameAs: ['https://t.me/Cla1ve', 'https://t.me/cla1ve_boost', 'https://t.me/cla1ve_boost_bot'],
    contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: 'https://t.me/Cla1ve', availableLanguage: ['Russian', 'English'] }
  };
  const web = { '@type': 'WebSite', '@id': `${origin}/#website`, name: 'MLBB Boost', alternateName: 'Boost MLBB', url: origin + '/', publisher: { '@id': org['@id'] }, inLanguage: ['ru', 'en'] };
  const guide = guideOf(file);
  const isHeroIndex = file === 'heroes/index.html';
  const isList = Boolean(guide?.list || guide?.itemList);
  const isArticle = guide && !['tool','service','glossary'].includes(guide.kind) && !isHeroIndex && !isList;
  const page = { '@type': isArticle ? 'Article' : file === 'about.html' ? 'AboutPage' : (isHeroIndex || isList || file === 'reviews.html') ? 'CollectionPage' : 'WebPage', '@id': `${url}#page`, url, name: title, description, inLanguage: lang, isPartOf: { '@id': web['@id'] }, publisher: { '@id': org['@id'] } };
  if (guide) { page.headline = heading; page.author = { '@id': org['@id'] }; page.image = guide.ogImage ? origin + guide.ogImage : guide.image ? `${origin}/images/guides/${guide.image}.jpg` : `${origin}/images/social-${lang}.png`; page.datePublished = guide.published || '2026-10-05'; page.dateModified = guide.updated || guide.published || '2026-10-05'; }
  if (['patch', 'esports'].includes(guide?.kind)) page.about = { '@type': 'VideoGame', name: 'Mobile Legends: Bang Bang', publisher: { '@type': 'Organization', name: 'MOONTON' } };
  if (isHeroIndex) {
    const ranked = rateHeroes(heroesData.heroes).filter(hero => hero.rank);
    page.mainEntity = {
      '@type': 'ItemList', numberOfItems: ranked.length,
      itemListElement: ranked.map(hero => ({ '@type': 'ListItem', position: hero.rank,
        name: hero[lang], url: origin + localized(`/heroes/${hero.slug}.html`, lang) }))
    };
  }
  if (guide?.itemList) page.mainEntity = { '@type': 'ItemList', numberOfItems: guide.itemList(lang).length, itemListElement: guide.itemList(lang).map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.name, url: origin + localized(entry.url, lang) })) };
  if (guide?.list) {
    const named = Object.fromEntries(heroesData.heroes.map(hero => [hero.slug, hero]));
    page.mainEntity = { '@type': 'ItemList', numberOfItems: guide.list.length, itemListElement: guide.list.map((slug, index) => ({ '@type': 'ListItem', position: index + 1, name: named[slug][lang], url: origin + localized(`/heroes/${slug}.html`, lang) })) };
  }
  const graph = [org, web, page];
  if (guide?.ld) graph.push(...guide.ld(lang).filter(Boolean));
  if (guide?.kind === 'service') graph.push({ '@type': 'Service', '@id': `${url}#service`, name: heading, serviceType: 'Mobile Legends: Bang Bang rank boosting', provider: { '@id': org['@id'] }, areaServed: lang === 'en' ? 'Worldwide' : 'RU', url, offers: { '@type': 'AggregateOffer', priceCurrency: 'RUB', lowPrice: Math.min(...data.prices.filter(r => guide.priceCategories?.includes(r.category) ?? true).map(r => r.prices.find(p => p.type === (guide.priceType || 'standard')).price)), offerCount: data.prices.length } });
  if (guide?.[lang][3]?.length) graph.push({ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: guide[lang][3].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: fillTokens(a, lang).replace(/<[^>]+>/g, '') } })) });
  if (file === 'faq.html') {
    // The FAQ page is hand-written HTML: its markup is read from the visible questions (already translated on /en/), so the two never differ.
    const clean = node => node?.textContent.replace(/\s+/g, ' ').trim();
    // The closing "Still have questions?" card (question-circle icon) is an invitation, not an answer.
    const entries = [...document.querySelectorAll('main .faq-item')].filter(item => !item.querySelector('summary .fa-question-circle'))
      .map(item => [clean(item.querySelector('summary h3')), clean(item.querySelector('.faq-answer'))]).filter(([q, a]) => q && a);
    if (entries.length) graph.push({ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: entries.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  }
  if (guide?.tool) graph.push({ '@type': 'WebApplication', '@id': `${url}#tool`, name: guide.tool[lang], url, applicationCategory: 'GameApplication', operatingSystem: 'Web browser', offers: { '@type': 'Offer', price: 0, priceCurrency: 'RUB' } });
  if (file !== 'index.html' && file !== '404.html') {
    const steps = [{ name: lang === 'en' ? 'Home' : 'Главная', item: origin + localized('/', lang) }];
    const parent = ['hero', 'item', 'skin'].includes(guide?.kind) && guide.crumb && filePath(file).startsWith(guide.crumb[0]) && origin + localized(guide.crumb[0], lang);
    if (guide?.crumbs) for (const [href, ru, en] of guide.crumbs) steps.push({ name: lang === 'en' ? en : ru, item: origin + localized(href, lang) });
    else if (parent && parent !== url) steps.push({ name: lang === 'en' ? guide.crumb[2] : guide.crumb[1], item: parent });
    steps.push({ name: heading, item: url });
    graph.push({ '@type': 'BreadcrumbList', '@id': `${url}#breadcrumbs`, itemListElement: steps.map((step, index) => ({ '@type': 'ListItem', position: index + 1, ...step })) });
  }
  if (['index.html', 'services.html', 'prices.html'].includes(file)) {
    const service = { '@type': 'Service', '@id': `${origin}/services.html#service`, name: lang === 'en' ? 'Mobile Legends rank boost arrangements' : 'Организация буста Mobile Legends', serviceType: 'Mobile Legends: Bang Bang rank boosting', provider: { '@id': org['@id'] }, url: origin + localized('/services.html', lang) };
    if (file === 'prices.html') service.hasOfferCatalog = {
      '@type': 'OfferCatalog', name: lang === 'en' ? 'Base rank boost rates in RUB' : 'Базовые тарифы рангового буста в рублях',
      itemListElement: data.prices.map(row => ({ '@type': 'Offer', url, itemOffered: { '@type': 'Service', name: lang === 'en' ? translate(row.category_name, file) + ' rank boost' : row.category_name + ' — обычный буст' }, priceSpecification: {
        '@type': 'UnitPriceSpecification', price: row.prices.find(p => p.type === 'standard').price, priceCurrency: 'RUB', unitText: row.category === 'mythic_calibration' ? (lang === 'en' ? 'placement win' : 'победа в калибровке') : (lang === 'en' ? 'star' : 'звезда')
      } }))
    };
    graph.push(service);
  }
  if (file === 'order.html') graph.push({ '@type': 'WebApplication', '@id': `${url}#calculator`, name: title, url, applicationCategory: 'UtilityApplication', operatingSystem: 'Web browser', offers: { '@type': 'Offer', price: 0, priceCurrency: 'RUB' } });
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.textContent = '\n' + JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c') + '\n';
  document.head.append(script);
}

const markdown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' });
const rendered = [];
const aboutTemplate = await read('about.html');
// The localized guide is rendered below. Never write temporary pages with the About title.
for (const file of [...pageFiles, ...config.guides.map(g => g.file)]) {
  const source = guideOf(file) ? aboutTemplate : await read(file);
  for (const lang of ['ru', 'en']) {
    const { document } = parseHTML(source);
    const navigation = document.querySelector('.nav-list');
    if (navigation) navigation.innerHTML = [['/', 'Главная', 'fa-home'], ['/services.html', 'Услуги', 'fa-star'], ['/prices.html', 'Цены', 'fa-tags'], ['/reviews.html', 'Отзывы', 'fa-comments'], ['/faq.html', 'FAQ', 'fa-question-circle'], ['/about.html', 'О нас', 'fa-users'], ['/news/', 'Новости', 'fa-newspaper']].map(([href, label, icon]) => `<li><a href="${href}" class="nav-link"><i class="fas ${icon}" aria-hidden="true"></i>${label}</a></li>`).join('') + '<li><a href="/order.html" class="nav-link cta"><i class="fas fa-shopping-cart" aria-hidden="true"></i>Купить буст</a></li>';
    for (const element of document.querySelectorAll('.channel-title, .site-footer a')) {
      element.innerHTML = element.innerHTML.replace(/\d+\+? отзывов/g, `${data.reviewStats.count} отзывов`).replace(/Отзывы \(\d+\+?\)/g, `Отзывы (${data.reviewStats.count})`);
    }
    document.querySelectorAll('[data-seo-generated]').forEach(node => node.remove());
    if (guideOf(file)) document.querySelector('main').innerHTML = '';
    if (file === 'index.html') {
      // The home "fresh article" card shows the pinned post (owner's choice), otherwise the newest one.
      const card = document.querySelector('.home-news-card');
      const coverPost = HOME_PIN && JSON.parse(await read('content/news/posts.json')).posts.find(post => post.slug === HOME_PIN.cover);
      if (card && HOME_PIN && coverPost) {
        const copy = HOME_PIN[lang];
        card.setAttribute('href', localized(HOME_PIN.href, lang));
        const source = card.querySelector('source');
        const coverName = lang === 'en' ? `${HOME_PIN.cover}-en` : HOME_PIN.cover;
        if (source) { source.setAttribute('srcset', [768, 1200, 1600].map(w => `/images/news/${coverName}-${w}.webp ${w}w`).join(', ')); source.removeAttribute('data-news-en-srcset'); }
        const img = card.querySelector('img');
        if (img) { img.setAttribute('src', `/images/news/${coverName}.jpg`); img.setAttribute('alt', copy.alt); img.removeAttribute('style'); for (const attr of ['data-news-en-src', 'data-news-en-alt']) img.removeAttribute(attr); img.closest('figure')?.setAttribute('data-i18n-skip', ''); }
        const title = card.querySelector('h2'); if (title) { title.textContent = copy.title; title.setAttribute('data-i18n-skip', ''); }
        const text = card.querySelector('.home-news-card__content p'); if (text) { text.textContent = copy.excerpt; text.setAttribute('data-i18n-skip', ''); }
        const action = card.querySelector('.home-news-card__action'); if (action) { action.innerHTML = `${copy.action} <i class="fas fa-arrow-right" aria-hidden="true"></i>`; action.setAttribute('data-i18n-skip', ''); }
      }
      const newest = !(HOME_PIN && coverPost) && (newsPosts.find(post => post.slug === HOME_NEWS_SLUG) || [...newsPosts].sort((a, b) => Date.parse(b.datePublished) - Date.parse(a.datePublished))[0]);
      if (card && newest) {
        const post = lang === 'en' ? { ...newest, ...newest.translations.en, hero: { ...newest.hero, ...(newest.translations.en.hero || {}) } } : newest;
        card.setAttribute('href', `${lang === 'en' ? '/en' : ''}/news/${newest.slug}/`);
        const source = card.querySelector('source');
        if (source) { source.setAttribute('srcset', post.hero.webpSrcset); source.removeAttribute('data-news-en-srcset'); }
        const img = card.querySelector('img');
        if (img) { img.setAttribute('src', post.hero.src); img.setAttribute('width', String(post.hero.width)); img.setAttribute('height', String(post.hero.height)); img.setAttribute('alt', post.hero.alt); if (post.hero.focalPoint && post.hero.focalPoint !== '50% 50%') img.setAttribute('style', `object-position: ${post.hero.focalPoint}`); else img.removeAttribute('style'); for (const attr of ['data-news-en-src', 'data-news-en-alt']) img.removeAttribute(attr); img.closest('figure')?.setAttribute('data-i18n-skip', ''); }
        const title = card.querySelector('h2'); if (title) { title.textContent = post.title; title.setAttribute('data-i18n-skip', ''); }
        const text = card.querySelector('.home-news-card__content p'); if (text) { text.textContent = post.excerpt; text.setAttribute('data-i18n-skip', ''); }
      }
    }
    if (file === 'order.html') mountOrder(document,lang,orderHeroes);
    if (file === 'prices.html' || file === 'order.html') mountRising(document, file, lang, data.rising);
    if (file === 'services.html') {
      const info=document.querySelector('[data-boost-type="rising"] .service-features');
      info.setAttribute('data-i18n-skip','');
      info.previousElementSibling.setAttribute('data-i18n-skip','');
      info.previousElementSibling.textContent=lang==='en'?'Choose account login or party play and the number of wins.':'Выберите игру со входом или в пати и нужное число побед.';
      const labels=lang==='en'?['Stages 1–6, from 1 to 3 wins','Separate terms for the final']:['Этапы 1–6, от 1 до 3 побед','Финал по отдельным условиям'];
      info.innerHTML=labels.map(label=>`<li><i aria-hidden="true" class="fas fa-check"></i> ${label}</li>`).join('');
    }
    if (lang === 'en') translateDOM(document.body, file);
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-static-locale', lang);
    const guide = config.guides.find(g => g.file === file);
    const metadata = guide ? guide[lang] : config.pages[file]?.[lang];
    // Long generated titles (skins, items, patches) lose the brand suffix: search results cut a title near 60–70
    // characters, and the page name matters more than the site name there.
    const fullTitle = metadata?.[0] || (lang === 'en' ? translate(document.title, file) : document.title);
    const title = fullTitle.length > 70 ? fullTitle.replace(/\s+\|\s+MLBB Boost(?: - boostmlbb\.ru)?$/, '') : fullTitle;
    const description = metadata?.[1] || (lang === 'en' ? translate(document.querySelector('meta[name="description"]')?.content || '', file) : document.querySelector('meta[name="description"]')?.content || '');
    if (guide) document.querySelector('main').innerHTML = guideArticle(guide, lang);
    placeOffers(document, file, guide, lang);
    if (guide?.kind === 'tool' || guide?.kind === 'glossary') {
      for (const href of ['/styles/arena.css?v=9','/styles/journal.css?v=7','/styles/nicknames.css?v=9', ...(guide.kind === 'glossary' ? ['/styles/glossary.css?v=1'] : [])]) {
        const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = href; document.head.append(style);
      }
    }
    if (guide?.layout === 'landing' && !document.querySelector('link[href*="/styles/prices.css"]')) {
      const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/styles/prices.css?v=mythic-calibration-3'; document.head.append(style);
    }
    for (const src of guide?.scripts || []) {
      document.querySelector(`script[src^="${src}"]`)?.remove();
      const script = document.createElement('script'); script.src = `${src}?v=${guide.updated || 1}`; script.setAttribute('defer', ''); document.head.append(script);
    }
    const footerGrid = document.querySelector('.site-footer .footer-grid');
    if (footerGrid) {
      footerGrid.querySelectorAll('.footer-guides, .footer-sections').forEach(node => node.remove());
      const linkColumn = (className, ru, en, links) => {
        const column = document.createElement('div'); column.className = `footer-column ${className}`; column.setAttribute('data-i18n-skip', '');
        column.innerHTML = `<h4>${lang === 'en' ? en : ru}</h4><ul>${links.map(([href, ruText, enText]) => `<li><a href="${href}">${lang === 'en' ? enText : ruText}</a></li>`).join('')}</ul>`;
        return column;
      };
      const sections = linkColumn('footer-sections', 'Разделы', 'Sections', footerSections);
      const guides = linkColumn('footer-guides', 'Гайды', 'Guides', footerGuides);
      const columns = [...footerGrid.children].filter(node => node.classList.contains('footer-column'));
      if (columns[1]) columns[1].after(sections, guides); else footerGrid.append(sections, guides);
    }
    document.title = title;
    for (const [name, value, property] of [
      ['description', description], ['robots', file === '404.html' ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'],
      ['og:title', title, true], ['og:description', description, true], ['og:type', guide && !['tool', 'glossary'].includes(guide.kind) ? 'article' : 'website', true], ['og:locale', lang === 'en' ? 'en_US' : 'ru_RU', true],
      ['og:url', origin + localized(filePath(file), lang), true], ['og:image', guide?.ogImage ? origin + guide.ogImage : guide?.image ? `${origin}/images/guides/${guide.image}.jpg` : `${origin}/images/social-${lang}.png`, true],
      ['og:image:width', guide?.ogImage ? '1280' : '1200', true], ['og:image:height', guide?.ogImage ? '720' : guide?.image ? '675' : '630', true], ['og:image:alt', lang === 'en' ? 'MLBB Boost — rank boost options and calculator' : 'MLBB Boost — услуги буста и калькулятор', true],
      ['twitter:card', 'summary_large_image'], ['twitter:title', title], ['twitter:description', description], ['twitter:image', guide?.ogImage ? origin + guide.ogImage : guide?.image ? `${origin}/images/guides/${guide.image}.jpg` : `${origin}/images/social-${lang}.png`], ['theme-color', '#0A1A2F']
    ]) meta(document, `meta[${property ? 'property' : 'name'}="${name}"]`, name, value, property);
    document.querySelectorAll('meta[name="keywords"],meta[name="revisit-after"],meta[name="geo.position"],meta[name="ICBM"],meta[name="language"],meta[name="distribution"],meta[name="rating"]').forEach(node => node.remove());
    document.querySelectorAll('link[rel="canonical"],link[hreflang],link[rel="alternate"][type="text/markdown"]').forEach(node => node.remove());
    const canonical = origin + localized(filePath(file), lang);
    // Hero stat pages (ruOnly): the English copy is open to Google but closed to Yandex (meta name="yandex"),
    // and stays out of the shared sitemap. Search Console can use the separate English sitemap.
    document.querySelectorAll('meta[name="yandex"]').forEach(node => node.remove());
    if (lang === 'en' && guideOf(file)?.ruOnly) { const tag = document.createElement('meta'); tag.setAttribute('name', 'yandex'); tag.setAttribute('content', 'noindex, follow'); document.head.append(tag); }
    for (const [rel, hreflang, href] of [['canonical', null, canonical], ['alternate', 'ru', origin + filePath(file)], ['alternate', 'en', origin + localized(filePath(file), 'en')], ['alternate', 'x-default', origin + filePath(file)]]) {
      const link = document.createElement('link'); link.rel = rel; link.href = href; if (hreflang) link.hreflang = hreflang; document.head.append(link);
    }
    const mdPath = `/markdown/${lang === 'en' ? 'en/' : ''}${file.replace(/\.html$/, '.md')}`;
    const mdLink = document.createElement('link'); mdLink.rel = 'alternate'; mdLink.type = 'text/markdown'; mdLink.href = mdPath; document.head.append(mdLink);
    document.querySelectorAll('link[rel="api-catalog"]').forEach(link => link.href = '/.well-known/api-catalog.json');
    if (config.blocks[file]) block(document, 'content', fillTokens(config.blocks[file][lang], lang));
    if (config.related?.[file]) block(document, 'related', typeof config.related[file][lang] === 'string' ? config.related[file][lang] : guideHub(config.related[file][lang], lang));
    if (file === 'prices.html') {
      for (const row of data.prices) for (const price of row.prices) {
        const element = document.querySelector(`[data-category="${row.category}"] [data-type="${price.type}"]`);
        if (element) element.textContent = `${price.price} ₽/${row.category === 'mythic_calibration' ? (lang === 'en' ? 'win' : 'победа') : '⭐'}`;
      }
      document.querySelector('#prices-data-status')?.remove();
    }
    for (const row of data.prices) {
      if (row.category !== 'warrior_elite') continue;
      for (const price of row.prices) {
        const element = document.querySelector(`[data-boost-type="${price.type}"] .price-from`);
        if (element) element.textContent = lang === 'en' ? `from ${price.price} ₽/star` : `от ${price.price}₽/звезда`;
      }
    }
    for (const element of document.querySelectorAll('[data-review-stat]')) {
      const key = element.getAttribute('data-review-stat');
      const value = key === 'rating' ? data.reviewStats[key].toFixed(1) : key === 'satisfaction' ? data.reviewStats[key] + '%' : String(data.reviewStats[key]);
      element.textContent = value;
      element.removeAttribute('data-counter');
    }
    if (file === 'reviews.html') {
      const stats = data.reviewStats;
      for (const [id, value] of [['stat-reviews-count', stats.count], ['reviews-banner-count', stats.count], ['stat-reviews-rating', stats.rating.toFixed(1)], ['stat-reviews-happy', stats.satisfaction + '%']]) {
        const node = document.getElementById(id); if (node) node.textContent = String(value);
      }
      const descriptionText = lang === 'en' ? `${stats.count} customer reviews, average rating ${stats.rating.toFixed(1)}/5. Read the original reviews on Telegram.` : `${stats.count} отзывов клиентов, средняя оценка ${stats.rating.toFixed(1)}/5. Оригиналы отзывов доступны в Telegram.`;
      block(document, 'reviews-snapshot', `<section class="seo-section review-wall-section"><div class="container"><h2>${lang === 'en' ? 'Latest customer reviews' : 'Последние отзывы клиентов'}</h2><p>${descriptionText}</p>${reviewWall(data.reviews, lang)}</div></section>`);
    }
    const nav = document.querySelector('.nav-container');
    if (nav) {
      nav.querySelector('.lang-switcher')?.remove();
      const switcher = document.createElement('div'); switcher.className = 'lang-switcher'; switcher.setAttribute('role', 'group'); switcher.setAttribute('data-i18n-skip', ''); switcher.setAttribute('aria-label', lang === 'en' ? 'Language selector' : 'Переключатель языка');
      switcher.innerHTML = ['ru', 'en'].map(l => `<a href="${localized(filePath(file), l)}" hreflang="${l}" lang="${l}" class="lang-option${l === lang ? ' active' : ''}" data-lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('');
      nav.insertBefore(switcher, nav.querySelector('.menu-toggle'));
    }
    const main = document.querySelector('main');
    if (main) main.id = 'main-content';
    // Reviews end with one block: the price and the bot. No loose text link under the banner.
    if (file === 'reviews.html') main.querySelector('.reviews-price-link')?.remove();
    if (!document.querySelector('.skip-link')) { const skip = document.createElement('a'); skip.className = 'skip-link'; skip.href = '#main-content'; skip.textContent = lang === 'en' ? 'Skip to content' : 'Перейти к содержимому'; document.body.prepend(skip); }
    if (!document.querySelector('link[href*="/styles/seo.css"]')) { const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/styles/seo.css'; document.head.append(style); }
    if (guideOf(file)?.kind === 'esports') {
      for (const href of ['/styles/arena.css?v=9', '/styles/heroes.css?v=20', '/styles/m8.css?v=8', '/styles/esports.css?v=2']) { const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = href; document.head.append(style); }
    }
    if (['hero', 'item', 'skin', 'patch'].includes(guideOf(file)?.kind)) {
      const arenaStyle = document.createElement('link'); arenaStyle.rel = 'stylesheet'; arenaStyle.href = '/styles/arena.css?v=9';
      document.head.append(arenaStyle);
      const heroStyle = document.createElement('link'); heroStyle.rel = 'stylesheet'; heroStyle.href = file === 'heroes/index.html' || main.querySelector('[data-grade="?"]') ? '/styles/heroes.css?v=21' : '/styles/heroes.css?v=20';
      document.head.append(heroStyle);
      document.querySelectorAll('link[type="application/rss+xml"][href="/patches/rss.xml"]').forEach(node => node.remove());
      if (guideOf(file).kind === 'patch' && lang === 'ru') { const feed = document.createElement('link'); feed.rel = 'alternate'; feed.type = 'application/rss+xml'; feed.title = 'Патчи MLBB'; feed.href = '/patches/rss.xml'; document.head.append(feed); }
      if (guideOf(file).kind === 'patch' || (['hero', 'item'].includes(guideOf(file).kind) && patches)) { const patchStyle = document.createElement('link'); patchStyle.rel = 'stylesheet'; patchStyle.href = guideOf(file).kind === 'patch' ? '/styles/patches.css?v=5' : '/styles/patches.css?v=4'; document.head.append(patchStyle); }
      if (guideOf(file).kind === 'item') { const itemStyle = document.createElement('link'); itemStyle.rel = 'stylesheet'; itemStyle.href = '/styles/items.css?v=4'; document.head.append(itemStyle); }
      // Skin cards also sit on hero profiles (the Skins tab).
      if (guideOf(file).kind === 'skin' || (guideOf(file).kind === 'hero' && skins)) { const skinStyle = document.createElement('link'); skinStyle.rel = 'stylesheet'; skinStyle.href = '/styles/skins.css?v=3'; document.head.append(skinStyle); }
    }
    // The site typeface (Golos Text, set in main.css): preload the Cyrillic file so headings do not reflow after load.
    document.querySelectorAll('link[rel="preload"][href*="/fonts/golos-"]').forEach(node => node.remove());
    if (lang === 'ru') {
      const font = document.createElement('link'); font.rel = 'preload'; font.href = '/fonts/golos-cyrillic.woff2'; font.setAttribute('as', 'font'); font.type = 'font/woff2'; font.setAttribute('crossorigin', '');
      document.querySelector('link[rel="stylesheet"]')?.before(font);
    }
    document.querySelectorAll('link[href*="/styles/offers.css"], script[src*="/js/offers.js"]').forEach(node => node.remove());
    if (document.querySelector('main .bo')) {
      const offerStyle = document.createElement('link'); offerStyle.rel = 'stylesheet'; offerStyle.href = '/styles/offers.css?v=3'; document.head.append(offerStyle);
      const offerScript = document.createElement('script'); offerScript.src = '/js/offers.js?v=2'; offerScript.setAttribute('defer', ''); document.head.append(offerScript);
    }
    document.querySelector('link[href*="/styles/ui.css"]')?.remove();
    const interfaceStyle = document.createElement('link'); interfaceStyle.rel = 'stylesheet'; interfaceStyle.href = '/styles/ui.css?v=40'; document.head.append(interfaceStyle);
    document.querySelector('script[src*="/js/ui.js"]')?.remove();
    if (['prices.html', 'reviews.html'].includes(file)) {
      const interfaceScript = document.createElement('script'); interfaceScript.src = '/js/ui.js?v=30'; interfaceScript.setAttribute('defer', ''); document.head.append(interfaceScript);
    }
    document.querySelector('link[href*="/styles/review-card.css"]')?.remove();
    if (document.querySelector('.review-wall')) { const cards = document.createElement('link'); cards.rel = 'stylesheet'; cards.href = '/styles/review-card.css?v=2'; document.head.append(cards); }
    for (const node of document.querySelectorAll('script[src],link[href*="/styles/seo.css"]')) {
      const attribute = node.tagName === 'SCRIPT' ? 'src' : 'href';
      const asset = new URL(node.getAttribute(attribute), origin);
      if (['/js/main.js', '/js/prices.js', '/js/reviews.js', '/js/consent.js', '/js/calculator.js', '/js/i18n.js', '/js/i18n-seo.js', '/styles/seo.css'].includes(asset.pathname)) {
        asset.searchParams.set('v', asset.pathname === '/js/calculator.js' ? '46' : asset.pathname === '/styles/seo.css' ? '47' : asset.pathname === '/js/reviews.js' ? '35' : asset.pathname === '/js/consent.js' ? '37' : asset.pathname === '/js/prices.js' ? '31' : '30');
        node.setAttribute(attribute, asset.pathname + asset.search);
      }
    }
    if (file === 'index.html' && !document.querySelector('script[src*="particles.min.js"]')) {
      const effects = document.createElement('script'); effects.src = '/js/vendor/particles.min.js'; effects.setAttribute('defer', ''); document.head.append(effects);
    }
    if (file === 'index.html') {
      const container = document.querySelector('#particles-js');
      container.innerHTML = '<img class="hero-lightning-fallback" src="/images/hero-network.svg" width="1440" height="900" alt="">';
      document.querySelector('.effects-toggle')?.remove();
      const controls = document.querySelector('.hero-controls');
      if (controls) { controls.before(...controls.childNodes); controls.remove(); }
      document.querySelector('script[src*="/js/hero-effects.js"]')?.remove();
      const controller = document.createElement('script'); controller.src = '/js/hero-effects.js?v=32'; controller.setAttribute('defer', ''); document.head.append(controller);
    }
    if (file === 'reviews.html') {
      document.getElementById('reviews-container').setAttribute('data-roster', JSON.stringify(orderHeroes));
      document.querySelector('script[src*="/js/review-text.js"]')?.remove();
      const cleaner = document.createElement('script'); cleaner.src = '/js/review-text.js?v=30';
      document.querySelector('script[src*="/js/reviews.js"]').before(cleaner);
      document.querySelector('#reviews-search').setAttribute('aria-label', lang === 'en' ? 'Search customer reviews' : 'Поиск по отзывам клиентов');
      const toolbar = document.querySelector('.reviews-toolbar');
      let disclosure = toolbar.querySelector('.review-filter-options');
      if (!disclosure) {
        disclosure = document.createElement('details'); disclosure.className = 'review-filter-options'; disclosure.open = true;
        toolbar.querySelector('.reviews-search').after(disclosure);
        toolbar.querySelectorAll('.filter-block').forEach(node => disclosure.append(node));
      }
      disclosure.querySelector('summary')?.remove();
      const summary = document.createElement('summary'); summary.textContent = lang === 'en' ? 'Review filters' : 'Фильтры отзывов'; summary.setAttribute('data-i18n-skip', ''); disclosure.prepend(summary);
      let footer = toolbar.querySelector('.reviews-controls-footer');
      if (!footer) { footer = document.createElement('div'); footer.className = 'reviews-controls-footer'; footer.append(document.querySelector('#reviews-meta')); toolbar.append(footer); }
      footer.querySelector('.reviews-reset')?.remove();
      const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'reviews-reset'; reset.id = 'reviews-reset'; reset.textContent = lang === 'en' ? 'Reset filters' : 'Сбросить фильтры'; reset.setAttribute('data-i18n-skip', ''); footer.append(reset);
    }
    if (file === 'order.html' && lang === 'en') document.getElementById('order-btn')?.setAttribute('href', 'https://t.me/Cla1ve');
    if (file === 'prices.html') {
      document.querySelector('.price-format-bar')?.remove();
      const bar = document.createElement('div'); bar.className = 'price-format-bar'; bar.hidden = true; bar.setAttribute('data-i18n-skip', '');
      const formats = lang === 'en' ? [['all','All formats'],['standard','Account'],['party','Party'],['role','Role'],['hero','Hero']] : [['all','Все форматы'],['standard','Обычный'],['party','В пати'],['role','На роли'],['hero','На герое']];
      bar.innerHTML = `<span class="price-format-label">${lang === 'en' ? 'Compare rates by format' : 'Сравните тарифы по формату'}</span><div class="price-format-options" role="group" aria-label="${lang === 'en' ? 'Boost format' : 'Формат буста'}">${formats.map(([value,label]) => `<button type="button" data-price-format="${value}" aria-pressed="${value === 'all'}">${label}</button>`).join('')}</div>`;
      const rising = document.querySelector('.rising-section');
      rising.id = 'rising';
      const jump = document.createElement('a');
      jump.href = '#rising';
      jump.className = 'rs-jump';
      jump.textContent = 'Rising ↓';
      bar.querySelector('.price-format-options').append(jump);
      const grid = document.querySelector('#prices-grid'); grid.before(bar);
      grid.querySelectorAll('.price-card-link').forEach(node => node.remove());
      // A card opens the calculator with its rank as the starting point; the reader picks the goal.
      const cardRoutes = { warrior_elite: 'from=warrior-3&fs=1', master_gm: 'from=master-4&fs=1', epic: 'from=epic-5&fs=1', legend: 'from=legend-5&fs=1', mythic: 'from=mythic&fs=0', honor: 'from=honor&fs=25', glory: 'from=glory&fs=50', immortal: 'from=immortal&fs=100' };
      grid.querySelectorAll('.rank-info').forEach(node => {
        const route = cardRoutes[node.closest('[data-category]')?.getAttribute('data-category')];
        const link = document.createElement('a'); link.href = localized('/order.html', lang) + (route ? `?type=standard&${route}` : ''); link.className = 'price-card-link'; link.setAttribute('data-i18n-skip', ''); link.innerHTML = `${lang === 'en' ? 'Calculate order' : 'Рассчитать заказ'} <i class="fas fa-arrow-right" aria-hidden="true"></i>`; node.append(link);
      });
    }
    document.querySelector('#particles-js')?.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('link[href*="font-awesome"]').forEach(node => node.setAttribute('href', '/styles/icons.css'));
    document.querySelectorAll('link[href*="/styles/icons.css"]').forEach(node => node.setAttribute('href', '/styles/icons.css?v=30'));
    document.querySelectorAll('link[href*="/styles/legal.css"]').forEach(node => node.setAttribute('href', '/styles/legal.css?v=2'));
    document.querySelectorAll('link[rel="preconnect"][href*="cdnjs"]').forEach(node => node.remove());
    for (const node of document.querySelectorAll('script[src*="i18n-legal"],script[src*="i18n-reviews"]')) {
      if (config.pages[file] || guide) {
        if (!(file === 'reviews.html' && node.getAttribute('src').includes('i18n-reviews'))) node.remove();
      }
    }
    if (!document.querySelector('script[src*="i18n-seo.js"]')) {
      const script = document.createElement('script'); script.setAttribute('defer', ''); script.src = '/js/i18n-seo.js';
      const engine = document.querySelector('script[src*="/i18n.js"],script[src="js/i18n.js"]');
      if (engine) engine.before(script); else document.head.append(script);
    }
    document.querySelector('script[src*="i18n-seo.js"]')?.setAttribute('defer', '');
    if (!['services.html', 'order.html', 'prices.html', 'reviews.html'].includes(file)) {
      document.querySelectorAll('script[src*="/i18n"],script[src*="/currency.js"]').forEach(node => node.remove());
      if (!document.querySelector('script[src*="/locale.js"]')) {
        const script = document.createElement('script'); script.setAttribute('defer', ''); script.src = '/js/locale.js'; document.head.append(script);
      }
    }
    for (const img of document.querySelectorAll('img')) {
      if (!img.hasAttribute('decoding')) img.setAttribute('decoding', 'async');
      if (img.getAttribute('src')?.includes('Ранги/') || decodeURI(img.getAttribute('src') || '').includes('Ранги/')) {
        img.src = '/images/ranks/' + decodeURI(img.getAttribute('src')).split('/').pop();
        img.setAttribute('width', '160'); img.setAttribute('height', img.src.includes('rising.webp') ? '68' : '160');
      }
    }
    if (file === 'prices.html') { const first = document.querySelector('.rank-img'); if (first) { first.setAttribute('loading', 'eager'); first.setAttribute('fetchpriority', 'high'); } }
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', lang === 'en' ? '/manifest-en.json' : '/manifest.json');
    links(document, lang);
    for (const link of document.querySelectorAll('.nav-list a')) {
      const pathname = new URL(link.getAttribute('href'), origin).pathname;
      const current = pathname === localized(filePath(file), lang);
      link.classList.toggle('active', current);
      if (current) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    }
    if (lang === 'en') {
      document.querySelectorAll('[data-news-en-src]').forEach(el => el.setAttribute('src', el.getAttribute('data-news-en-src')));
      document.querySelectorAll('[data-news-en-srcset]').forEach(el => el.setAttribute('srcset', el.getAttribute('data-news-en-srcset')));
      document.querySelectorAll('[data-news-en-alt]').forEach(el => el.setAttribute('alt', el.getAttribute('data-news-en-alt')));
    }
    const newsLink = navigation?.querySelector('a[href$="/news/"]');
    if (newsLink) newsLink.parentElement.outerHTML = gameMenu(lang, localized(filePath(file), lang));
    schema(document, file, lang, title, description, canonical);
    const output = lang === 'en' ? 'en/' + file : file;
    await save(output, '<!DOCTYPE html>\n' + document.documentElement.outerHTML + '\n');
    const mainCopy = main.cloneNode(true);
    mainCopy.querySelectorAll('script, style, .loader, #particles-js, .hero-gradient-overlay, .hero-character, .effects-toggle, .price-format-bar, .bo').forEach(el => el.remove());
    for (const anchor of mainCopy.querySelectorAll('a[href]')) anchor.href = new URL(anchor.getAttribute('href'), origin).href;
    const text = markdown.turndown(mainCopy.innerHTML).replace(/[\t ]+$/gm, '');
    await save(mdPath.slice(1), `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\ncanonical: ${canonical}\nlanguage: ${lang}\n---\n\n${text}\n`);
    rendered.push({ file, lang, title, url: canonical, text });
  }
}
if (skins) await save('skins/search.json', JSON.stringify({ updated: skinsData.updated, skins: skins.index }) + '\n');
await save('js/i18n-seo.js', `/* Generated from content/seo-translations.json. */\nObject.assign(window.MLBB_DICT, ${JSON.stringify(translations, null, 2)});\n`);
const pricesJS = await read('js/prices.js');
await save('js/prices.js', pricesJS.replace(/const LAST_KNOWN_PRICES = \[[\s\S]*?\n\];/, `const LAST_KNOWN_PRICES = ${JSON.stringify(data.prices, null, 2)};`).replace(/Последний проверенный fallback с API на [\d-]+\./, `Последний проверенный fallback с API на ${changedDate}.`));
await save('js/review-stats.js', `/* Generated public review aggregate. No full review downloads on landing pages. */\n(function () {\n  'use strict';\n  var stats = ${JSON.stringify(data.reviewStats)};\n  function apply() {\n    document.querySelectorAll('[data-review-stat]').forEach(function (node) {\n      var key = node.getAttribute('data-review-stat');\n      node.textContent = key === 'rating' ? stats.rating.toFixed(1) : key === 'satisfaction' ? stats.satisfaction + '%' : String(stats[key]);\n    });\n  }\n  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();\n})();\n`);
await save('llms.txt', `# MLBB Boost\n\n> Independent service for arranging Mobile Legends: Bang Bang rank boosts and party play. Not affiliated with MOONTON Games.\n\nOrders are arranged through Telegram. Check the website prices and calculator for order estimates; first-order discount eligibility and timing must be confirmed before payment. Account access carries risks; no guarantee of no sanctions. Published reviews are not independently certified.\n\n## Services and policies\n${rendered.filter(p => ['index.html', 'services.html', 'prices.html', 'order.html', 'faq.html', 'about.html', 'reviews.html', 'refund.html', 'security.html', 'disclaimer.html'].includes(p.file) && p.lang === 'en').map(p => `- [${p.title}](${p.url})`).join('\n')}\n\n## Guides\n${rendered.filter(p => guideOf(p.file) && !guideOf(p.file).noLlms && p.lang === 'en').map(p => `- [${p.title}](${p.url})`).join('\n')}\n\n## Machine-readable public resources\n- [Full content in Markdown](${origin}/llms-full.txt)\n- [Russian news feed](${origin}/news/rss.xml)\n- [English news feed](${origin}/en/news/rss.xml)\n\nRead the linked website pages for the complete service terms.\n`);
await save('llms-full.txt', `# MLBB Boost public content\n\nGenerated from the same HTML content available to visitors. Canonical website pages remain authoritative.\n\n${rendered.filter(p => p.lang === 'en' && (config.pages[p.file] || (guideOf(p.file) && !guideOf(p.file).noLlms))).map(p => `## ${p.title}\n\nSource: ${p.url}\n\n${p.text}`).join('\n\n---\n\n')}\n`);
const catalogue = await read('.well-known/api-catalog');
await save('.well-known/api-catalog.json', catalogue);
const skills = JSON.parse(await read('.well-known/agent-skills/index.json'));
for (const skill of skills.skills) {
  const pathname = new URL(skill.url).pathname.slice(1);
  const skillText = (await read(pathname)).replace(/\r\n/g, '\n');
  await save(pathname, skillText);
  skill.sha256 = createHash('sha256').update(skillText).digest('hex');
}
await save('.well-known/agent-skills/index.json', JSON.stringify(skills, null, 2) + '\n');
const manifest = JSON.parse(await read('content/site-pages.json'));
for (const file of [...pageFiles.filter(f => f !== '404.html'), ...config.guides.map(g => g.file)]) {
  for (const lang of ['ru', 'en']) {
    const pathname = localized(filePath(file), lang);
    if (lang === 'en' && guideOf(file)?.ruOnly) { manifest.pages = manifest.pages.filter(p => p.pathname !== pathname); continue; }
    const existing = manifest.pages.find(p => p.pathname === pathname);
    if (!existing) manifest.pages.push({ pathname, lastmod: guideOf(file)?.published || '2026-10-05' });
    else if (existing.lastmod < '2026-10-05') existing.lastmod = '2026-10-05';
    const entry = manifest.pages.find(p => p.pathname === pathname);
    const guideUpdated = guideOf(file)?.updated;
    if (guideUpdated && entry.lastmod < guideUpdated) entry.lastmod = guideUpdated;
    if (['index.html', 'about.html', 'prices.html', 'services.html', 'reviews.html'].includes(file) && entry.lastmod < changedDate) entry.lastmod = changedDate;
    if (guideOf(file)?.ruOnly) entry.ruOnly = true; else delete entry.ruOnly;
  }
}
// Skin pages come and go with the data (a renamed or merged skin): drop addresses the build no longer makes.
const builtPaths = new Set(config.guides.flatMap(g => [filePath(g.file), localized(filePath(g.file), 'en')]));
manifest.pages = manifest.pages.filter(p => !p.pathname.replace(/^\/en/, '').startsWith('/skins/') || builtPaths.has(p.pathname));
// ... and their files: a page of a skin that left the data must not stay online with an old copy.
if (skins) {
  const { rm } = await import('node:fs/promises');
  const keep = new Set(config.guides.filter(g => g.kind === 'skin').flatMap(g => [g.file, `en/${g.file}`, `markdown/${g.file.replace(/\.html$/, '.md')}`, `markdown/en/${g.file.replace(/\.html$/, '.md')}`]));
  for (const dir of ['skins', 'en/skins', 'markdown/skins', 'markdown/en/skins']) {
    const entries = await readdir(path.join(root, dir), { recursive: true, withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(html|md)$/.test(entry.name)) continue;
      const file = path.relative(root, path.join(entry.parentPath || entry.path, entry.name)).replace(/\\/g, '/');
      if (!keep.has(file)) await rm(path.join(root, file));
    }
  }
}
await save('content/site-pages.json', JSON.stringify(manifest, null, 2) + '\n');
await save('content/translation-gaps.json', JSON.stringify([...untranslated].map(([text, files]) => ({ text, files: [...files] })), null, 2) + '\n');
console.log(`Built ${rendered.length} HTML pages and Markdown alternatives; ${untranslated.size} translation gaps to review.`);
