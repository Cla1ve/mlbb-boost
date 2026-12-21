import assert from 'node:assert/strict';
import { usd } from './en-usd.mjs';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://boostmlbb.ru';
const read = file => readFile(path.join(root, file), 'utf8');
const filename = pathname => decodeURIComponent(pathname.endsWith('/') ? pathname + 'index.html' : pathname).replace(/^\//, '');
const { document: sitemap } = parseHTML(await read('sitemap.xml'));
const entries = [...sitemap.querySelectorAll('url')];
assert(entries.length >= 42, 'Commercial pages, guides and both news languages must be in the sitemap');
const urls = entries.map(e => e.querySelector('loc').textContent.trim());
assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap URLs');
const { document: englishSitemap } = parseHTML(await read('sitemap-google-en.xml'));
const englishUrls = [...englishSitemap.querySelectorAll('loc')].map(node => node.textContent.trim()).sort();
const expectedEnglishUrls = urls.filter(url => /^\/(heroes|items|skins|patches|m8)\//.test(new URL(url).pathname))
  .map(url => origin + '/en' + new URL(url).pathname).sort();
assert.deepEqual(englishUrls, expectedEnglishUrls, 'Google English sitemap must cover the English game catalog');
const pages = new Map();
const titles = new Set();
const paths = [...urls.map(url => new URL(url).pathname), '/404.html', '/en/404.html'];
function checkOffers(document, pathname) {
  assert(!document.querySelector('[data-season-start], .wo'), pathname + ': retired world title banner');
  const route = pathname.replace(/^\/en\//, '/');
  const catalog = /^\/(heroes|items|skins|patches|m8)\//.test(route);
  const news = route.startsWith('/news/');
  if (!catalog && !news && !['/glossary/', '/nickname-generator/'].includes(route)) return;
  const banners = [...document.querySelectorAll('main aside.bo')];
  const calculator = pathname.startsWith('/en/') ? '/en/order.html' : '/order.html';
  const targets = banners.map(banner => new URL(banner.querySelector('a').getAttribute('href'), origin));
  for (const url of targets) {
    assert.equal(url.origin, origin, pathname);
    assert.equal(url.pathname, calculator, pathname);
  }
  if (news && route !== '/news/') {
    assert(banners.length >= 1 && banners.length <= 2, pathname);
    assert.equal(new Set(targets.map(url => url.href)).size, banners.length, pathname + ': duplicate calculator target');
    for (const banner of banners) {
      assert.equal(banner.dataset.offerPosition, banner.querySelector('[data-news-cta]').dataset.ctaPosition, pathname);
      if (banner.dataset.rankOffer === 'article-inline') {
        assert.equal(banner.dataset.offerPosition, 'before-' + banner.nextElementSibling.id, pathname);
      }
    }
    return;
  }
  assert.equal(banners.length, 1, pathname + ': expected one rank calculator');
  const [banner] = banners;
  const [url] = targets;
  const previous = banner.previousElementSibling;
  const next = banner.nextElementSibling;
  if (route === '/m8/') {
    assert.equal(banner.parentElement.id, 'm8-live');
    assert.equal(next?.id, 'm8-stages');
    assert.equal(url.searchParams.get('to'), 'immortal');
    assert.equal(url.searchParams.get('ts'), '100');
  } else if (route.startsWith('/m8/')) {
    assert.equal(previous?.id, 'matches', pathname);
  } else if (route === '/heroes/') {
    assert(previous?.matches('.tier-method'));
  } else if (route.startsWith('/heroes/best-')) {
    assert.equal(previous?.id, 'table', pathname);
    assert.equal(url.searchParams.get('type'), 'role', pathname);
  } else if (route === '/patches/' || route === '/patches/test/') {
    assert.equal(next?.id, 'archive', pathname);
  } else if (route.startsWith('/patches/')) {
    assert(previous?.matches('.pt-groups') || (previous?.matches('.pt-verdict') && next?.matches('[data-pt-tools]')), pathname);
    if (route === '/patches/s43-dec-16.html') assert(previous?.matches('.pt-verdict'), pathname);
  } else if (route === '/skins/') {
    assert.equal(previous?.id, 'series', pathname);
    assert.equal(next?.id, 'heroes', pathname);
  } else if (document.querySelector('.skin-page .skin-hero, .skin-page .skin-mast')) {
    const slug = route.split('/')[2].replace(/\.html$/, '');
    assert.equal(url.searchParams.get('type'), 'hero', pathname);
    assert.equal(url.searchParams.get('hero'), slug, pathname);
    assert(url.searchParams.get('hn'), pathname);
    if (document.querySelector('.skin-hero') && document.querySelector('#hero-skins')) {
      assert.equal(next?.id, 'hero-skins', pathname);
    }
  } else if (route === '/items/') {
    assert.equal(next?.id, 'popular', pathname);
    assert(!banner.closest('.arena-workspace'), pathname);
  } else if (route.startsWith('/items/') && document.querySelector('.item-chapters #more')) {
    assert(next?.matches('#story, #more'), pathname);
  }
}
for (const pathname of paths) {
  const source = await read(filename(pathname));
  const { document } = parseHTML(source);
  checkOffers(document, pathname);
  if (pathname.startsWith('/patches/')) {
    assert(!document.querySelector('main .pt-groups span[lang="en"]'), pathname + ': English text in Russian patch');
  }
  const canonical = origin + pathname;
  const lang = pathname.startsWith('/en/') ? 'en' : 'ru';
  assert.equal(document.documentElement.lang, lang, `${pathname}: incorrect language`);
  assert.equal(document.querySelectorAll('link[rel="canonical"]').length, 1, `${pathname}: duplicate canonical`);
  assert.equal(document.querySelector('link[rel="canonical"]').href, canonical, `${pathname}: canonical mismatch`);
  assert(document.title.trim().length > 10, `${pathname}: missing descriptive title`);
  assert(!titles.has(document.title), `${pathname}: duplicate title`);
  titles.add(document.title);
  assert(document.querySelector('meta[name="description"]')?.content.length > 30, `${pathname}: missing description`);
  assert.equal(document.querySelectorAll('main h1').length, 1, `${pathname}: expected one primary heading`);
  assert.equal(document.querySelector('meta[property="og:url"]').content, canonical);
  assert(Number(document.querySelector('meta[property="og:image:width"]').content) >= 1200, `${pathname}: small social preview`);
  const alternatives = [...document.querySelectorAll('link[hreflang]')];
  if (/^\/(heroes|items|skins|patches|m8)\//.test(pathname)) {
    // Hero stat pages: the English copy is indexable by Google but closed to Yandex.
    const english = parseHTML(await read(filename('/en' + pathname))).document;
    checkOffers(english, '/en' + pathname);
    assert.equal(english.querySelector('link[rel="canonical"]')?.href, origin + '/en' + pathname, `${pathname}: incorrect English canonical`);
    assert(!english.querySelector('meta[name="robots"]').content.includes('noindex'), `${pathname}: English copy must be open to Google`);
    assert.equal(english.querySelector('meta[name="yandex"]')?.content, 'noindex, follow', `${pathname}: English copy must be closed to Yandex`);
    assert(!document.querySelector('meta[name="yandex"]'), `${pathname}: Russian page must stay open to Yandex`);
  }
  assert.equal(alternatives.length, 3, `${pathname}: incomplete hreflang`);
  const targets = Object.fromEntries(alternatives.map(e => [e.hreflang, e.href]));
  {
    assert.deepEqual(Object.keys(targets).sort(), ['en', 'ru', 'x-default']);
    assert.equal(targets[lang], canonical);
    assert.equal(targets['x-default'], targets.ru);
    assert.equal(new URL(targets.en).pathname, '/en' + new URL(targets.ru).pathname);
  }
  for (const schema of document.querySelectorAll('script[type="application/ld+json"]')) {
    const json = JSON.parse(schema.textContent);
    assert.equal(json['@context'], 'https://schema.org');
    const serialized = JSON.stringify(json);
    assert(!serialized.includes('AggregateRating'), `${pathname}: self-serving aggregate markup`);
    assert(!serialized.includes('40802810500009266500'), `${pathname}: invalid registration number`);
  }
  assert(document.querySelector('.nav-list a[href*="/news/"]'), `${pathname}: news navigation missing`);
  for (const element of document.querySelectorAll('[href], [src]')) {
    for (const attr of ['href', 'src']) {
      const value = element.getAttribute(attr);
      if (!value || /^(?:mailto:|tel:|data:|javascript:|#)/i.test(value)) continue;
      const url = new URL(value, canonical);
      if (url.origin !== origin) continue;
      const targetFile = filename(url.pathname);
      assert(!targetFile.split('/').includes('..'), 'Unsafe local path');
      assert((await stat(path.join(root, targetFile))).isFile(), `${pathname}: missing ${value}`);
    }
  }
  const markdown = document.querySelector('link[type="text/markdown"]');
  for (const link of document.querySelectorAll('main a[href], .site-footer a[href]')) {
    assert(!link.getAttribute('href').includes('cla1veisapi.ru'), `${pathname}: backend link shown to customers`);
  }
  if (markdown) assert((await read(filename(new URL(markdown.href, canonical).pathname))).includes(`canonical: ${canonical}`));
  if (pathname.includes('404.html')) assert(document.querySelector('meta[name="robots"]').content.includes('noindex'));
  // Keep the parsed document only for the pages checked again below (home, prices, reviews, English service pages,
  // landings). Holding ~1 400 parsed catalog pages at once made newer Node versions crawl through garbage collection.
  const keepDocument = !/^\/(?:en\/)?(?:heroes|items|skins|patches|m8|news|nickname-generator|glossary)\//.test(pathname);
  pages.set(canonical, { document: keepDocument ? document : null, targets });
}
for (const [url, page] of pages) {
  for (const target of [page.targets.ru, page.targets.en].filter(Boolean)) {
    // English hero pages are deliberately outside the sitemap (closed to Yandex); they only need to exist.
    if (/^\/en\/(heroes|items|skins|patches|m8)\//.test(new URL(target).pathname)) { assert(existsSync(path.join(root, filename(new URL(target).pathname))), `${url}: hreflang target file missing`); continue; }
    assert(pages.has(target), `${url}: hreflang target missing`);
    assert.deepEqual(pages.get(target).targets, page.targets, `${url}: non-reciprocal hreflang`);
  }
}
for (const entry of entries) {
  const url = entry.querySelector('loc').textContent.trim();
  const alternates = [...entry.querySelectorAll('[hreflang]')];
  assert.equal(alternates.length, /^\/(heroes|items|skins|patches|m8)\//.test(new URL(url).pathname) ? 0 : 3, `${url}: sitemap language alternatives missing`);
  assert(!/^\/en\/(heroes|items|skins|patches|m8)\//.test(new URL(url).pathname), `${url}: Russian-only page leaked into the sitemap`);
  for (const link of alternates) assert.equal(link.getAttribute('href'), pages.get(url).targets[link.getAttribute('hreflang')]);
  assert(/^\d{4}-\d{2}-\d{2}/.test(entry.querySelector('lastmod').textContent));
}
const data = JSON.parse(await read('content/public-data.json'));
assert.equal(data.prices.length, 9);
assert(Number.isFinite(Date.parse(data.checkedAt)));
for (const langPath of ['', '/en']) {
  const home = pages.get(origin + langPath + '/').document;
  assert(home.querySelector('#particles-js img[src="/images/hero-network.svg"]'), 'Static lightning must remain available without JavaScript');
  assert(!home.querySelector('.effects-toggle'), 'Animation controls must not appear on the customer page');
  const pricePage = pages.get(origin + langPath + '/prices.html').document;
  assert(!pricePage.querySelector('[data-seo-generated="price-date"],[data-seo-generated="content"]'), 'Technical price information must stay out of the customer page');
  for (const price of pricePage.querySelectorAll('[data-category="mythic_calibration"] [data-type]')) {
    assert(price.textContent.endsWith(langPath ? '/win' : '/победа'), 'Incorrect placement price unit');
  }
  for (const row of data.prices) for (const price of row.prices) {
    const shown = pricePage.querySelector(`[data-category="${row.category}"] [data-type="${price.type}"]`).textContent;
    if (langPath) assert(shown.startsWith(usd(price.price)), 'Static prices differ from the API snapshot (USD)');
    else assert.equal(Number.parseFloat(shown), price.price, 'Static prices differ from the API snapshot');
  }
  assert.equal(pages.get(origin + langPath + '/reviews.html').document.getElementById('stat-reviews-happy').textContent, data.reviewStats.satisfaction + '%');
  const reviewPage = pages.get(origin + langPath + '/reviews.html').document;
  assert(!/tg-emoji|emoji-id|review_html_v\d+::/.test(reviewPage.querySelector('[data-seo-generated="reviews-snapshot"]').textContent), 'Telegram markup must not leak into static reviews');
}
assert.deepEqual(JSON.parse(await read('content/translation-gaps.json')), [], 'Untranslated English content');
for (const [url, { document }] of pages) {
  if (!url.includes('/en/') || !/^\/(en\/)?(index|services|order|prices|reviews|faq|about)\.html$|\/en\/$|\/en\/(?:guides|boost)\//.test(new URL(url).pathname)) continue;
  const main = document.querySelector('main').cloneNode(true);
  main.querySelectorAll('script, style, [lang="ru"]').forEach(e => e.remove());
  assert(!/[А-Яа-яЁё]/.test(main.textContent), `${url}: Russian text in English main content`);
}
for (const langPath of ['', '/en']) {
  for (const pathname of ['/boost/mythic.html', '/boost/hero.html', '/guides/mythic-placement.html', '/guides/party-boost.html']) {
    const page = pages.get(origin + langPath + pathname);
    assert(page, `${pathname}: landing page missing from the sitemap`);
    const graph = JSON.parse(page.document.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
    const faq = graph.find(node => node['@type'] === 'FAQPage');
    const visible = [...page.document.querySelectorAll('.seo-faq summary')].map(node => node.textContent.trim());
    assert(faq && visible.length && faq.mainEntity.length === visible.length, `${pathname}: FAQ markup must match the visible FAQ`);
    assert.deepEqual(faq.mainEntity.map(q => q.name), visible, `${pathname}: FAQ questions differ from the page`);
    assert(!/\{\{\w/.test(page.document.querySelector('main').innerHTML), `${pathname}: unreplaced content token`);
    assert(page.document.querySelector('.lp-hero h1.prices-title') && page.document.querySelector('.lp-ptable tbody tr'), `${pathname}: landing layout missing`);
    assert(page.document.querySelector('.footer-guides a[href$="/news/mlbb-ranks-in-order/"]'), `${pathname}: footer guide links missing`);
  }
}
const skills = JSON.parse(await read('.well-known/agent-skills/index.json'));
for (const skill of skills.skills) {
  assert.equal(createHash('sha256').update(await readFile(path.join(root, filename(new URL(skill.url).pathname)))).digest('hex'), skill.sha256, `Integrity mismatch: ${skill.id || skill.name}`);
}
assert.equal(JSON.parse(await read('.well-known/api-catalog.json')).linkset.length > 0, true);
for (const file of ['llms.txt', 'llms-full.txt', 'auth.md']) assert((await read(file)).length > 300);
console.log(`Validated ${paths.length} HTML pages, ${urls.length} sitemap URLs, reciprocal languages, local resources, live snapshot prices and skill integrity.`);
