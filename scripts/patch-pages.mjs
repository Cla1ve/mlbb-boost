// Patch notes section: /patches/ (both servers), /patches/test/ (what the next patch brings), one page per patch
// (/patches/<version>.html for the live server, /patches/test/<version>.html for the test server) and the "Patches" tab
// of every hero profile. Data: scripts/patch-model.mjs. Styles: styles/patches.css, script: js/patches.js.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { TYPES } from './patch-text.mjs';

const GROUPS_ORDER = ['designers', 'revamp', 'heroes', 'items', 'emblems', 'spells', 'battlefield', 'system', 'fixes'];

const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT_RU = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PRICE = '/order.html?type=standard';

// Russian pages: the English date label of a version ("2.2.23 (Dec 2)") reads "2.2.23 (2 декабря)",
// and disappears where the same date already follows ("2.2.23 от 2 декабря 2026"). Addresses keep the English slug.
export function ruVersionLabels(text) {
  return text
    .replace(/(\b(?:S\d+|\d+\.\d+\.\d+[a-z]?)) \((Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})\)/g,
      (_, version, month, day) => `${version} (${Number(day)} ${MONTHS_RU[MONTHS_SHORT_EN.indexOf(month)]})`)
    .replace(/(\b(?:S\d+|\d+\.\d+\.\d+[a-z]?)) \((\d{1,2} [а-я]+)\)( от \2)/g, '$1$3');
}
const ROLE_RU = { Tank: 'Танк', Fighter: 'Боец', Assassin: 'Убийца', Mage: 'Маг', Marksman: 'Стрелок', Support: 'Поддержка' };
const ROLE_ICON = { Tank: 'tank', Fighter: 'fighter', Assassin: 'assassin', Mage: 'mage', Marksman: 'marksman', Support: 'support' };

export function patchGuides(model, { root, academyData, skinsData, cases = {} }) {
  const academy = academyData.heroes;
  const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t = (lang, ru, en) => (lang === 'en' ? en : ru);
  const plural = (n, forms) => { const a = Math.abs(n) % 100, b = a % 10; return forms[a > 10 && a < 15 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2]; };
  const date = (iso, lang, year = true) => {
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y) return '';
    return lang === 'en' ? `${MONTHS_EN[m - 1]} ${d}${year ? `, ${y}` : ''}` : `${d} ${MONTHS_RU[m - 1]}${year ? ` ${y}` : ''}`;
  };
  const dayMonth = (iso, lang) => { const [, m, d] = String(iso).split('-').map(Number); return [String(d), (lang === 'en' ? MONTHS_SHORT_EN : MONTHS_SHORT_RU)[m - 1]]; };
  const gen = hero => cases[hero.slug]?.[1] || hero.ru;
  const acc = hero => cases[hero.slug]?.[0] || hero.ru;
  const heroName = (hero, lang) => (lang === 'en' ? hero.en : hero.ru);
  const heroIcon = hero => (hero.newcomer ? hero.icon || '' : `/images/heroes/${hero.slug}.webp`);
  const heroUrl = hero => (hero.newcomer ? '' : `/heroes/${hero.slug}.html`);
  const joinList = (list, lang) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'и'} ${list.at(-1)}`);
  const memory = model.memory;
  const english = text => `<span lang="en">${esc(text)}</span>`;
  const fileExists = file => existsSync(path.join(root, file));

  // The hero's official splash (default skin, 1280x720) for headers and social previews.
  const splash = hero => {
    if (!hero || hero.newcomer) return '';
    const base = (skinsData?.heroes?.[hero.slug] || []).find(skin => skin.base && skin.art);
    return base ? `/images/skins/art/${hero.slug}/${base.slug}.webp` : '';
  };
  // The hero a patch is about: a revamp or a new hero first, then the most changed hero.
  const keyHero = patch => {
    const order = ['rework', 'new', 'nerf', 'buff', 'adjust'];
    const ranked = [...patch.heroChanges].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || b.entry.parsed.groups.length - a.entry.parsed.groups.length);
    return ranked.find(change => splash(change.hero))?.hero || ranked[0]?.hero || null;
  };

  // ---------- Russian text of an entry ----------
  const ruTitle = record => model.titleRu(record);
  const line = (text, lang, ctx) => {
    if (lang === 'en') return esc(text);
    const ru = model.ruText(text, ctx.memory);
    return ru == null ? english(text) : esc(ru);
  };
  const arrowText = html => html.replace(/\s*&gt;&gt;\s*/g, ' <span class="pt-arrow" aria-label="→">→</span> ');
  const skillIcon = (hero, slot) => (hero && !hero.newcomer && typeof slot === 'number' ? academy[hero.slug]?.skills?.ru?.[slot]?.icon || '' : '');
  const typeOf = record => (record.type in TYPES && TYPES[record.type].ru ? record.type : null);

  function body(record, lang) {
    const ctx = model.ctxFor(record.hero);
    const { note, groups } = record.parsed;
    const parts = [];
    if (note.length) parts.push(`<div class="pt-note">${note.map(text => `<p>${line(text, lang, ctx)}</p>`).join('')}</div>`);
    for (const group of groups) {
      const label = group.label ? model.ruLabel(group.label, ctx) : { text: '', slot: null };
      const labelText = lang === 'en' ? esc(group.label) : label.text == null ? english(group.label) : label.needs ? `${esc(label.text)} · ${english(label.needs)}` : esc(label.text);
      const icon = skillIcon(record.hero, label.slot);
      const dir = group.dir || (typeOf(record) === 'buff' || typeOf(record) === 'nerf' ? record.type : 'adjust');
      const rows = group.items.map(item => {
        if (item.kind === 'row') {
          const attr = lang === 'en' ? esc(item.attr) : memory[item.attr] ? esc(memory[item.attr]) : english(item.attr);
          const value = text => { if (lang === 'en') return esc(text); const ru = model.ruValue(text, memory); return ru == null ? english(text) : esc(ru); };
          return `<li class="pt-row"><span class="pt-attr">${attr}</span><span class="pt-vals"><span class="pt-from">${value(item.from)}</span><span class="pt-arrow" aria-hidden="true">→</span><span class="pt-to">${value(item.to)}</span></span></li>`;
        }
        return `<li class="pt-line">${arrowText(line(item.text, lang, ctx))}</li>`;
      }).join('');
      const head = group.label ? `<h4 class="pt-skill__head">${icon ? `<img src="${icon}" width="32" height="32" alt="" loading="lazy" decoding="async">` : ''}<span>${labelText}</span>${group.dir ? `<i class="pt-dir pt-dir--${group.dir}" aria-label="${esc(TYPES[group.dir]?.[lang] || '')}">${TYPES[group.dir]?.mark || ''}</i>` : ''}</h4>` : '';
      parts.push(`<section class="pt-skill" data-dir="${dir}">${head}${rows ? `<ul class="pt-rows">${rows}</ul>` : ''}</section>`);
    }
    return parts.join('');
  }

  const tag = (type, lang) => (TYPES[type]?.ru ? `<span class="pt-tag pt-tag--${type}"><i aria-hidden="true">${TYPES[type].mark}</i>${TYPES[type][lang]}</span>` : '');
  const roles = (hero, lang) => (hero.roles || []).map(role => (lang === 'en' ? role : ROLE_RU[role] || role)).join(' · ');

  function heroCard(record, patch, lang) {
    const hero = record.hero;
    const type = typeOf(record) || 'adjust';
    const name = heroName(hero, lang);
    const icon = heroIcon(hero);
    const who = `<img src="${icon}" width="56" height="56" alt="" loading="lazy" decoding="async"><span><b>${esc(name)}</b><small>${esc(roles(hero, lang)) || t(lang, 'Тестовый сервер', 'Test server')}</small></span>`;
    const url = heroUrl(hero);
    const search = [hero.ru, hero.en].join(' ').toLowerCase();
    const more = url ? `<a class="pt-more" href="${url}#patches">${t(lang, `Все изменения ${gen(hero)}`, `All ${hero.en} changes`)}</a>` : '';
    return `<article class="pt-card" id="${hero.anchor || hero.slug}" data-type="${type}" data-roles="${(hero.roles || []).map(r => r.toLowerCase()).join(' ')}" data-name="${esc(search)}">
      <header class="pt-card__head">${url ? `<a class="pt-who" href="${url}">${who}</a>` : `<div class="pt-who">${who}</div>`}${tag(type, lang)}</header>
      <div class="pt-card__body">${body(record, lang)}</div>${more}
    </article>`;
  }

  function revampCard(record, patch, lang) {
    const hero = record.hero;
    const type = typeOf(record) || 'rework';
    // Only a wide official splash goes across the card; a hero with just a card portrait gets no picture here.
    const art = splash(hero);
    const url = heroUrl(hero);
    const name = heroName(hero, lang);
    return `<article class="pt-feature" id="${hero.anchor || hero.slug}" data-type="${type}" data-roles="${(hero.roles || []).map(r => r.toLowerCase()).join(' ')}" data-name="${esc([hero.ru, hero.en].join(' ').toLowerCase())}">
      ${art ? `<div class="pt-feature__art"><img src="${art}" alt="" loading="lazy" decoding="async"></div>` : ''}
      <div class="pt-feature__text">
        <header class="pt-card__head"><div class="pt-who"><img src="${heroIcon(hero)}" width="56" height="56" alt="" loading="lazy" decoding="async"><span><b>${url ? `<a href="${url}">${esc(name)}</a>` : esc(name)}</b><small>${esc(roles(hero, lang)) || t(lang, 'Новый герой', 'New hero')}</small></span></div>${tag(type, lang)}</header>
        <div class="pt-card__body">${body(record, lang)}</div>
        ${url ? `<a class="pt-more" href="${url}#patches">${t(lang, `Все изменения ${gen(hero)}`, `All ${hero.en} changes`)}</a>` : ''}
      </div>
    </article>`;
  }

  // Items, emblems, spells, battlefield, system: a compact card with the thing's icon when the site has one.
  function thingCard(record, patch, lang) {
    const type = typeOf(record);
    let icon = '', href = '';
    if (record.item) { icon = fileExists(`images/mlbb/items/${record.item.id}.webp`) ? `/images/mlbb/items/${record.item.id}.webp` : ''; href = `/items/${record.item.slug}.html`; }
    else if (record.link?.type === 'spell') icon = Object.values(academyData.spells || {}).find(s => s.en === (record.link.name || record.title))?.icon || '';
    else if (record.link?.type === 'emblem_talent') icon = Object.values(academyData.talents || {}).find(s => s.en === (record.link.name || record.title))?.icon || '';
    const titleRu = lang === 'en' ? record.title : ruTitle(record);
    const title = titleRu == null ? english(record.title) : esc(titleRu);
    const head = `${icon ? `<img src="${icon}" width="44" height="44" alt="" loading="lazy" decoding="async">` : ''}<b>${href ? `<a href="${href}">${title}</a>` : title}</b>`;
    return `<article class="pt-card pt-card--thing" data-type="${type || 'info'}" data-name="${esc([record.title, titleRu || ''].join(' ').toLowerCase())}">
      <header class="pt-card__head"><div class="pt-who pt-who--thing">${head}</div>${type ? tag(type, lang) : ''}</header>
      <div class="pt-card__body">${body(record, lang)}</div>
    </article>`;
  }

  // ---------- Patch pages ----------
  const counts = (patch, lang, cls = 'pt-counts') => {
    const c = patch.counts;
    const items = [['new', c.new], ['rework', c.rework], ['buff', c.buff], ['nerf', c.nerf], ['adjust', c.adjust]].filter(([, n]) => n);
    const words = { buff: ['бафф', 'баффа', 'баффов'], nerf: ['нерф', 'нерфа', 'нерфов'], adjust: ['изменение', 'изменения', 'изменений'], rework: ['ревамп', 'ревампа', 'ревампов'], new: ['новый герой', 'новых героя', 'новых героев'] };
    const wordsEn = { buff: 'buffs', nerf: 'nerfs', adjust: 'adjusted', rework: 'revamped', new: 'new heroes' };
    return `<ul class="${cls}">${items.map(([type, n]) => `<li class="pt-count pt-count--${type}"><i aria-hidden="true">${TYPES[type].mark}</i><b>${n}</b><span>${lang === 'en' ? wordsEn[type] : plural(n, words[type])}</span></li>`).join('')}</ul>`;
  };
  const faces = (patch, limit = 8) => {
    const list = patch.heroChanges.slice(0, limit);
    const rest = patch.heroChanges.length - list.length;
    return `<span class="pt-faces">${list.map(change => `<img src="${heroIcon(change.hero)}" width="40" height="40" alt="" loading="lazy" decoding="async" data-type="${change.type}">`).join('')}${rest > 0 ? `<b>+${rest}</b>` : ''}</span>`;
  };
  const byType = (patch, types) => patch.heroChanges.filter(change => types.includes(change.type));

  // A Russian headline made from the data: revamps, then who got stronger and weaker.
  const headline = (patch, lang, limit = 3) => {
    const names = list => list.slice(0, limit).map(change => heroName(change.hero, lang));
    const rework = byType(patch, ['rework', 'new']);
    const buffs = byType(patch, ['buff']), nerfs = byType(patch, ['nerf']), adjust = byType(patch, ['adjust']);
    const parts = [];
    if (lang === 'en') {
      if (rework.length) parts.push(`${rework.some(c => c.type === 'new') && !rework.some(c => c.type === 'rework') ? 'new hero' : 'revamp of'} ${joinList(names(rework), 'en')}`);
      if (buffs.length) parts.push(`buffs for ${buffs.length > limit ? names(buffs).join(', ') : joinList(names(buffs), 'en')}${buffs.length > limit ? ' and more' : ''}`);
      if (nerfs.length) parts.push(`nerfs to ${nerfs.length > limit ? names(nerfs).join(', ') : joinList(names(nerfs), 'en')}${nerfs.length > limit ? ' and more' : ''}`);
      if (!parts.length && adjust.length) parts.push(`changes to ${joinList(names(adjust), 'en')}`);
      const text = parts.join(', ');
      return text ? text[0].toUpperCase() + text.slice(1) : 'Balance and system changes';
    }
    const newOnes = rework.filter(c => c.type === 'new'), revamps = rework.filter(c => c.type === 'rework');
    if (newOnes.length) parts.push(`${newOnes.length > 1 ? 'новые герои' : 'новый герой'} ${joinList(newOnes.slice(0, limit).map(c => c.hero.ru), 'ru')}`);
    if (revamps.length) parts.push(`ревамп ${joinList(revamps.slice(0, limit).map(c => gen(c.hero)), 'ru')}`);
    if (buffs.length) parts.push(`${buffs.length > 1 ? 'усилены' : buffs[0].hero.ru.match(/[ая]$/) ? 'усилена' : 'усилен'} ${buffs.length > limit ? names(buffs).join(', ') : joinList(names(buffs), 'ru')}${buffs.length > limit ? ' и другие' : ''}`);
    if (nerfs.length) parts.push(`${nerfs.length > 1 ? 'ослаблены' : nerfs[0].hero.ru.match(/[ая]$/) ? 'ослаблена' : 'ослаблен'} ${nerfs.length > limit ? names(nerfs).join(', ') : joinList(names(nerfs), 'ru')}${nerfs.length > limit ? ' и другие' : ''}`);
    if (!parts.length && adjust.length) parts.push(`изменения ${joinList(adjust.slice(0, limit).map(c => gen(c.hero)), 'ru')}`);
    const text = parts.join('; ');
    return text ? text[0].toUpperCase() + text.slice(1) : 'Баланс и системные изменения';
  };
  const summaryOf = (patch, lang) => {
    if (lang === 'en') return patch.summary || headline(patch, 'en');
    return memory[patch.summary] || `${headline(patch, 'ru')}.`;
  };
  const serverChip = (patch, lang) => patch.server === 'live'
    ? `<span class="pt-server pt-server--live">${patch === model.current ? '<i aria-hidden="true"></i>' : ''}${patch === model.current ? t(lang, 'Основной сервер · сейчас в игре', 'Live server · current') : t(lang, 'Основной сервер', 'Live server')}</span>`
    : `<span class="pt-server pt-server--test"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 2h4M6.5 2v4.2L3 12.4A1.1 1.1 0 0 0 4 14h8a1.1 1.1 0 0 0 1-1.6L9.5 6.2V2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${t(lang, 'Тестовый сервер', 'Test server')}</span>`;

  const groupTitle = (group, lang) => ({
    designers: t(lang, 'От разработчиков', 'From the designers'), revamp: t(lang, 'Новые герои и ревампы', 'New and revamped heroes'), heroes: t(lang, 'Герои', 'Heroes'),
    items: t(lang, 'Предметы', 'Equipment'), emblems: t(lang, 'Эмблемы', 'Emblems'), spells: t(lang, 'Заклинания', 'Battle spells'),
    battlefield: t(lang, 'Поле боя', 'Battlefield'), system: t(lang, 'Система и режимы', 'System and modes'), fixes: t(lang, 'Исправления', 'Bug fixes')
  })[group];

  function patchBody(patch, lang) {
    const shown = new Map(model.shown(patch));
    const sections = [];
    for (const group of GROUPS_ORDER) {
      const records = shown.get(group);
      if (!records?.length) continue;
      let inner = '';
      if (group === 'designers') {
        const text = records.flatMap(record => [record.title.length > 60 && !record.body ? record.title : '', ...record.parsed.note, ...record.parsed.groups.flatMap(g => g.items.map(i => i.text || ''))]).filter(Boolean);
        inner = `<blockquote class="pt-quote">${text.map(p => `<p>${line(p, lang, model.ctxFor(null))}</p>`).join('')}</blockquote>`;
      } else if (group === 'revamp') inner = records.map(record => (record.hero ? revampCard(record, patch, lang) : thingCard(record, patch, lang))).join('');
      else if (group === 'heroes') inner = `<div class="pt-list">${records.map(record => (record.hero ? heroCard(record, patch, lang) : thingCard(record, patch, lang))).join('')}</div>`;
      else inner = `<div class="pt-list pt-list--things">${records.map(record => thingCard(record, patch, lang)).join('')}</div>`;
      sections.push(`<section class="pt-group" id="${group}" data-group="${group}"><h2>${groupTitle(group, lang)}</h2>${inner}</section>`);
    }
    return sections.join('');
  }

  const verdict = (patch, lang, base = '') => {
    const cols = [
      ['buff', t(lang, 'Усилены', 'Buffed'), byType(patch, ['buff'])],
      ['nerf', t(lang, 'Ослаблены', 'Nerfed'), byType(patch, ['nerf'])],
      ['adjust', t(lang, 'Изменены', 'Adjusted'), byType(patch, ['adjust', 'rework', 'new'])]
    ].filter(([, , list]) => list.length);
    // The rest of the patch (equipment, emblems, battlefield...) as jump links, so a long patch is easy to walk.
    const shown = new Map(model.shown(patch));
    const others = ['items', 'emblems', 'spells', 'battlefield', 'system', 'fixes'].filter(group => shown.get(group)?.length);
    if (!cols.length && !others.length) return '';
    const more = others.length ? `<section class="pt-verdict__col pt-verdict__col--more"><h3>${t(lang, 'Ещё в патче', 'Also in this patch')}</h3><ul>${others.map(group => `<li><a class="pt-jump" href="#${group}"><span>${groupTitle(group, lang)}</span><b>${shown.get(group).length}</b></a></li>`).join('')}</ul></section>` : '';
    return `<div class="pt-verdict">${cols.map(([type, title, list]) => `<section class="pt-verdict__col pt-verdict__col--${type}"><h3><i aria-hidden="true">${TYPES[type].mark}</i>${title}<b>${list.length}</b></h3><ul>${list.map(change => `<li><a href="${base}#${change.hero.slug}" data-type="${change.type}"><img src="${heroIcon(change.hero)}" width="36" height="36" alt="" loading="lazy" decoding="async"><span>${esc(heroName(change.hero, lang))}</span>${change.type === 'rework' || change.type === 'new' ? `<small>${TYPES[change.type][lang]}</small>` : ''}</a></li>`).join('')}</ul></section>`).join('')}${more}</div>`;
  };

  const toolbar = (patch, lang) => {
    const types = [['', t(lang, 'Все', 'All')], ['buff', t(lang, 'Баффы', 'Buffs')], ['nerf', t(lang, 'Нерфы', 'Nerfs')], ['adjust', t(lang, 'Изменения', 'Adjusted')]]
      .filter(([type]) => !type || patch.heroChanges.some(change => change.type === type || (type === 'adjust' && ['rework', 'new'].includes(change.type))));
    return `<div class="pt-tools" data-pt-tools hidden>
      <div class="pt-chips" role="group" aria-label="${t(lang, 'Показать изменения', 'Show changes')}">${types.map(([type, text], i) => `<button type="button" data-pt-type="${type}" aria-pressed="${i === 0}">${type ? `<i aria-hidden="true">${TYPES[type].mark}</i>` : ''}${text}</button>`).join('')}</div>
      <label class="pt-search"><span class="arena-sr">${t(lang, 'Найти героя или предмет', 'Find a hero or an item')}</span><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m14 14 4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><input type="search" data-pt-query autocomplete="off" enterkeyhint="search" placeholder="${t(lang, 'Герой или предмет', 'Hero or item')}"></label>
    </div><p class="pt-empty" data-pt-empty hidden>${t(lang, 'Ничего не нашлось. Выберите «Все» или измените запрос.', 'Nothing found. Choose All or change the search.')}</p>`;
  };

  const cta = lang => `<aside class="hero-cta pt-cta"><div><strong>${t(lang, 'Патч поменял расклад сил?', 'Did the patch shake up the meta?')}</strong><span>${t(lang, 'Бустер поднимет ранг, пока вы привыкаете к изменениям. Цену покажет калькулятор.', 'A booster can climb for you while you get used to the changes. The calculator shows the price.')}</span></div><a class="calc-btn" href="${PRICE}">${t(lang, 'Рассчитать цену', 'Calculate price')}</a></aside>`;

  const pager = (patch, lang) => {
    const link = (other, dir) => other ? `<a class="pt-pager__${dir}" href="${other.url}"><small>${dir === 'prev' ? t(lang, 'Предыдущий', 'Previous') : t(lang, 'Следующий', 'Next')}</small><b>${t(lang, 'Патч', 'Patch')} ${other.version}</b><span>${date(other.released, lang)}</span></a>` : '<span></span>';
    return `<nav class="pt-pager" aria-label="${t(lang, 'Другие патчи', 'Other patches')}">${link(patch.older, 'prev')}${link(patch.newer, 'next')}</nav>`;
  };

  function patchHead(patch, lang) {
    const hero = keyHero(patch);
    const art = splash(hero);
    const h1 = `${t(lang, 'Патч', 'Patch')} ${patch.version}`;
    return { h1, art, html: `<header class="pt-head${art ? ' pt-head--art' : ''}">
      ${art ? `<div class="pt-head__art" aria-hidden="true"><img src="${art}" alt="" width="1280" height="720" fetchpriority="high" decoding="async"></div>` : ''}
      <div class="pt-head__text">
        <p class="pt-head__meta">${serverChip(patch, lang)}<time datetime="${patch.released}">${date(patch.released, lang)}</time></p>
        <h1>${h1}</h1>
        <p class="pt-head__lead">${lang === 'en' ? esc(summaryOf(patch, 'en')) : esc(summaryOf(patch, 'ru'))}</p>
        ${counts(patch, lang)}
      </div>
    </header>` };
  }

  const patchFaq = (patch, lang) => {
    const v = patch.version;
    const names = list => joinList(list.map(change => heroName(change.hero, lang)), lang);
    const buffs = byType(patch, ['buff']), nerfs = byType(patch, ['nerf']), rework = byType(patch, ['rework', 'new']);
    const out = [];
    if (patch.server === 'live') {
      out.push([t(lang, `Когда вышел патч ${v} в MLBB?`, `When was MLBB patch ${v} released?`),
        t(lang, `На основном сервере ${date(patch.released, 'ru')} года.${patch.older ? ` Предыдущий патч — ${patch.older.version} от ${date(patch.older.released, 'ru')}.` : ''}${patch.newer ? ` Следующий — ${patch.newer.version} от ${date(patch.newer.released, 'ru')}.` : ''}`,
          `On the live server on ${date(patch.released, 'en')}.${patch.older ? ` The previous patch was ${patch.older.version} on ${date(patch.older.released, 'en')}.` : ''}${patch.newer ? ` The next one was ${patch.newer.version} on ${date(patch.newer.released, 'en')}.` : ''}`)]);
    } else {
      const gaps = model.live.slice(0, 4).map(p => date(p.released, lang, false));
      out.push([t(lang, `Когда изменения ${v} придут на основной сервер?`, `When will the ${v} changes reach the live server?`),
        t(lang, `Точную дату MOONTON не называет. Крупные патчи на основном сервере выходят примерно раз в месяц: ${joinList(gaps.reverse(), 'ru')}. Изменения с тестового сервера иногда приходят с другими цифрами или не приходят вовсе.`,
          `MOONTON does not give a date. Big live patches come about once a month: ${joinList(gaps.reverse(), 'en')}. Test server changes sometimes ship with different numbers or not at all.`)]);
    }
    if (rework.length) out.push([t(lang, `Какие ревампы и новые герои в патче ${v}?`, `Which heroes are new or revamped in ${v}?`), `${names(rework)}.`]);
    if (buffs.length) out.push([t(lang, `Кого усилили в патче ${v}?`, `Who was buffed in ${v}?`), `${names(buffs)}.`]);
    if (nerfs.length) out.push([t(lang, `Кого ослабили в патче ${v}?`, `Who was nerfed in ${v}?`), `${names(nerfs)}.`]);
    return out;
  };

  const patchGuide = patch => {
    const live = patch.server === 'live';
    const hero = keyHero(patch);
    const ruHead = patchHead(patch, 'ru'), enHead = patchHead(patch, 'en');
    const bodyHtml = lang => `${verdict(patch, lang)}${toolbar(patch, lang)}<div class="pt-groups" data-pt-groups>${patchBody(patch, lang)}</div>${cta(lang)}${pager(patch, lang)}<script src="/js/patches.js?v=1" defer></script>`;
    // Short titles: the version, the revamp or new hero when there is one, and how many heroes changed.
    const n = new Set(byType(patch, ['buff', 'nerf', 'adjust']).map(c => c.hero.slug)).size;
    const newOnes = byType(patch, ['new']), revamps = byType(patch, ['rework']);
    const leadRu = [newOnes.length ? `${newOnes.length > 1 ? 'новые герои' : 'новый герой'} ${joinList(newOnes.map(c => c.hero.ru), 'ru')}` : '', revamps.length ? `ревамп ${joinList(revamps.map(c => gen(c.hero)), 'ru')}` : ''].filter(Boolean).join(', ');
    const leadEn = [newOnes.length ? `new hero ${joinList(newOnes.map(c => c.hero.en), 'en')}` : '', revamps.length ? `${joinList(revamps.map(c => c.hero.en), 'en')} revamp` : ''].filter(Boolean).join(', ');
    const restRu = n ? `изменения для ${n} ${plural(n, ['героя', 'героев', 'героев'])}` : 'баланс и система';
    const restEn = n ? `changes to ${n} ${n === 1 ? 'hero' : 'heroes'}` : 'balance and system changes';
    const titleRu = live ? `Патч ${patch.version} MLBB: ${leadRu ? `${leadRu}, ` : ''}${restRu} | MLBB Boost` : `Тестовый сервер MLBB ${patch.version}: ${leadRu ? `${leadRu}, ` : ''}${restRu} | MLBB Boost`;
    const titleEn = live ? `MLBB patch ${patch.version}: ${leadEn ? `${leadEn}, ` : ''}${restEn} | MLBB Boost` : `MLBB test server ${patch.version}: ${leadEn ? `${leadEn}, ` : ''}${restEn} | MLBB Boost`;
    const listRu = (types, word) => { const list = byType(patch, types).slice(0, 4).map(c => c.hero.ru); return list.length ? ` ${word}: ${list.join(', ')}.` : ''; };
    const descRu = live
      ? `Обновление ${patch.version} Mobile Legends вышло ${date(patch.released, 'ru')}.${listRu(['new'], 'Новые герои')}${listRu(['rework'], 'Ревамп')}${listRu(['buff'], 'Усилены')}${listRu(['nerf'], 'Ослаблены')} Все изменения героев и предметов с цифрами «было → стало».`
      : `Патч ${patch.version} тестового сервера MLBB от ${date(patch.released, 'ru')}: изменения героев и баланса.${listRu(['rework', 'new'], 'Новое')}${listRu(['buff'], 'Усиления')}${listRu(['nerf'], 'Ослабления')}`;
    const descEn = `MLBB ${live ? 'patch' : 'test server patch'} ${patch.version} (${date(patch.released, 'en')}): every hero, item and battlefield change with old and new values.`;
    return {
      file: live ? `patches/${patch.slug}.html` : `patches/test/${patch.slug}.html`, kind: 'patch', published: patch.released, updated: patch.updated || patch.released, ruOnly: true, noLlms: true,
      crumbs: live ? [['/patches/', 'Патчи', 'Patches']] : [['/patches/', 'Патчи', 'Patches'], ['/patches/test/', 'Тестовый сервер', 'Test server']],
      back: live ? ['/patches/', 'Все патчи', 'All patches'] : ['/patches/test/', 'Тестовый сервер', 'Test server'],
      ogImage: splash(hero) || undefined, about: patch,
      ru: [titleRu, descRu, bodyHtml('ru'), patchFaq(patch, 'ru'), ruHead],
      en: [titleEn, descEn, bodyHtml('en'), patchFaq(patch, 'en'), enHead]
    };
  };

  // ---------- Hubs ----------
  const archiveRow = (patch, lang) => {
    const [d, m] = dayMonth(patch.released, lang);
    return `<li><a class="pt-row-link" href="${patch.url}"><span class="pt-date"><b>${d}</b><small>${m}</small></span><span class="pt-row-link__main"><b>${t(lang, 'Патч', 'Patch')} ${patch.version}${patch === model.current ? `<em>${t(lang, 'сейчас в игре', 'current')}</em>` : ''}</b><span>${esc(headline(patch, lang, 3))}</span></span>${faces(patch, 6)}${counts(patch, lang, 'pt-counts pt-counts--mini')}</a></li>`;
  };
  const archive = (list, lang) => {
    const years = [...new Set(list.map(patch => patch.released.slice(0, 4)))];
    return years.map(year => `<section class="pt-year"><h3>${year}</h3><ol class="pt-archive">${list.filter(patch => patch.released.startsWith(year)).map(patch => archiveRow(patch, lang)).join('')}</ol></section>`).join('');
  };
  const serverCard = (patch, lang, extra = '') => {
    if (!patch) return '';
    const hero = keyHero(patch);
    const art = splash(hero);
    return `<a class="pt-server-card pt-server-card--${patch.server}" href="${patch.url}">
      ${art ? `<span class="pt-server-card__art" aria-hidden="true"><img src="${art}" alt="" width="1280" height="720" loading="eager" decoding="async"></span>` : ''}
      <span class="pt-server-card__text">${serverChip(patch, lang)}<b class="pt-version">${patch.version}</b><time datetime="${patch.released}">${date(patch.released, lang)}</time><span class="pt-server-card__lead">${esc(headline(patch, lang, 3))}</span>${counts(patch, lang)}${extra}</span>
    </a>`;
  };

  // What the test server holds after the live patch: the latest change of every hero in the cycle.
  const upcoming = () => {
    const map = new Map();
    for (const patch of [...model.cycle].reverse()) for (const change of model.reviewChanges(patch)) map.set(change.hero.slug, { ...change, patch, times: (map.get(change.hero.slug)?.times || 0) + 1 });
    return [...map.values()];
  };
  const upcomingColumns = (lang, linkTo) => {
    const list = upcoming();
    if (!list.length) return '';
    const cols = [
      ['new', t(lang, 'Новые герои', 'New heroes'), list.filter(c => c.type === 'new')],
      ['buff', t(lang, 'Усиления', 'Buffs'), list.filter(c => c.type === 'buff')],
      ['nerf', t(lang, 'Ослабления', 'Nerfs'), list.filter(c => c.type === 'nerf')],
      ['adjust', t(lang, 'Другие правки', 'Other changes'), list.filter(c => !['buff', 'nerf', 'new'].includes(c.type))]
    ].filter(([, , items]) => items.length);
    const versions = model.cycle.map(p=>`<a class="pt-link" href="${p.url}">${p.version}</a>`).join(' · ');
    const liveNote = model.baseLive.version === '2.2.23' && model.cycle.some(p=>p.version === '2.2.38') && model.live.some(p=>p.source.slug === '2026-12-02-original')
      ? `<p class="pt-cycle__note">${t(lang,'2 декабря часть правок уже вышла на основном сервере, в том числе усиления Джой и Франко. Изменения Иксии отменили в тесте 2.2.38.','Some changes went live on December 2, including buffs to Joy and Franco. The Ixia experiment was reverted in test patch 2.2.38.')}</p>` : '';
    return `<div class="pt-cycle"><div>${versions}</div><p>${t(lang,'У каждого героя указана последняя правка на тестовом сервере. Нажмите на героя, чтобы увидеть историю. До выхода в игру изменения могут поменять или отменить.','Each hero shows the latest test change. Select a hero to see the history. Changes may be revised or dropped before release.')}</p>${liveNote}</div><div class="pt-verdict">${cols.map(([type, title, items]) => `<section class="pt-verdict__col pt-verdict__col--${type}"><h3><i aria-hidden="true">${TYPES[type].mark}</i>${title}<b>${items.length}</b></h3><ul>${items.map(change => `<li><a href="${linkTo(change)}" data-type="${change.type}"><img src="${heroIcon(change.hero)}" width="36" height="36" alt="" loading="lazy" decoding="async"><span>${esc(heroName(change.hero, lang))}</span><small>${change.patch.version}</small></a></li>`).join('')}</ul></section>`).join('')}</div>`;
  };

  // "Been away?" tool: every live patch and which heroes changed in it, read by js/patches.js.
  const catchUp = lang => {
    const patches = model.live.map(patch => [patch.version, date(patch.released, lang)]);
    const heroes = {};
    model.live.forEach((patch, index) => {
      for (const change of patch.heroChanges) {
        const hero = change.hero.base || change.hero;
        heroes[hero.slug] ||= { n: heroName(hero, lang), i: heroIcon(hero), u: heroUrl(hero) ? `${heroUrl(hero)}#patches` : '', c: [] };
        heroes[hero.slug].c.push([index, change.type]);
      }
    });
    const options = model.live.slice(1).map((patch, i) => `<option value="${i + 1}">${t(lang, 'Патч', 'Patch')} ${patch.version} · ${date(patch.released, lang)}</option>`).join('');
    return `<section class="pt-block pt-catch" id="catch-up" data-pt-catch hidden>
      <h2>${t(lang, 'Давно не играли?', 'Been away?')}</h2>
      <label class="pt-select"><span>${t(lang, 'Последний патч, в который вы играли', 'The last patch you played')}</span><select data-pt-since>${options}</select></label>
      <p class="pt-catch__sum" data-pt-catch-sum aria-live="polite"></p>
      <ul class="pt-catch__list" data-pt-catch-list></ul>
      <script type="application/json" data-pt-catch-data>${JSON.stringify({ patches, heroes, words: lang === 'en' ? { heroes: ['hero', 'heroes', 'heroes'], since: 'Changed after patch' } : { heroes: ['герой', 'героя', 'героев'], since: 'После патча' } }).replace(/</g, '\\u003c')}</script>
    </section>`;
  };

  const hubFaq = lang => {
    const cur = model.current, nextTest = model.cycle[0];
    const nerfs = byType(cur, ['nerf']).map(c => heroName(c.hero, lang)), buffs = byType(cur, ['buff']).map(c => heroName(c.hero, lang));
    return [
      [t(lang, 'Какой сейчас патч в MLBB?', 'What is the current MLBB patch?'),
        t(lang, `${cur.version}, вышел на основном сервере ${date(cur.released, 'ru')} года.${nextTest ? ` На тестовом сервере уже ${nextTest.version} от ${date(nextTest.released, 'ru')}.` : ''}`, `${cur.version}, released on the live server on ${date(cur.released, 'en')}.${nextTest ? ` The test server is already on ${nextTest.version} (${date(nextTest.released, 'en')}).` : ''}`)],
      [t(lang, 'Когда выйдет следующий патч?', 'When is the next patch?'),
        t(lang, 'Сроки и состав обновления зависят от результатов тестов. Подтверждённые правки смотрите в патчах основного сервера.', 'The timing and contents depend on testing. See the live server notes for confirmed changes.')],
      [t(lang, 'Что такое тестовый сервер MLBB?', 'What is the MLBB test server?'),
        t(lang, 'Advance Server — отдельный клиент игры, где MOONTON заранее проверяет новых героев и изменения баланса. Патчи там выходят почти каждую неделю, часть правок затем меняют или отменяют.', 'The Advance Server is a separate game client where MOONTON tries new heroes and balance changes first. It gets a patch almost every week; some changes are revised or dropped.')],
      ...(nerfs.length ? [[t(lang, `Кого ослабили в патче ${cur.version}?`, `Who was nerfed in ${cur.version}?`), `${joinList(nerfs, lang)}.`]] : []),
      ...(buffs.length ? [[t(lang, `Кого усилили в патче ${cur.version}?`, `Who was buffed in ${cur.version}?`), `${joinList(buffs, lang)}.`]] : [])
    ];
  };

  const hub = (() => {
    const cur = model.current, nextTest = model.cycle[0] || model.test[0];
    const head = lang => ({ h1: t(lang, 'Патчи и обновления MLBB', 'MLBB patches and updates'), html: `<header class="arena-mast pt-mast"><div><h1>${t(lang, 'Патчи и обновления MLBB', 'MLBB patches and updates')}</h1><p>${t(lang, `Основной сервер ${cur.version}${nextTest ? ` · тестовый ${nextTest.version}` : ''}`, `Live server ${cur.version}${nextTest ? ` · test server ${nextTest.version}` : ''}`)}</p></div></header>` });
    const upcomingList = upcoming();
    const bodyHtml = lang => `<div class="pt-servers">${serverCard(cur, lang)}${serverCard(nextTest, lang)}</div>
      ${upcomingList.length ? `<section class="pt-block" id="next"><div class="pt-block__head"><h2>${t(lang, 'Что тестируют перед следующим патчем', 'Changes being tested for the next patch')}</h2><a class="pt-link" href="/patches/test/">${t(lang, `Все изменения тестового сервера`, 'All test server changes')}</a></div>${upcomingColumns(lang, change => `/patches/test/#${change.hero.slug}`)}</section>` : ''}
      <section class="pt-block" id="archive"><h2>${t(lang, 'Все патчи основного сервера', 'All live server patches')}</h2>${archive(model.live, lang)}</section>
      ${catchUp(lang)}
      ${cta(lang)}
      <script src="/js/patches.js?v=1" defer></script>`;
    const hero = keyHero(cur);
    return {
      file: 'patches/index.html', kind: 'patch', published: '2026-11-30', updated: [cur.released, nextTest?.released || ''].sort().at(-1), ruOnly: true, crumb: ['/patches/', 'Патчи', 'Patches'],
      ogImage: splash(hero) || undefined,
      itemList: lang => [...model.live, ...model.test].map(patch => ({ name: `${t(lang, 'Патч', 'Patch')} ${patch.version}${patch.server === 'test' ? t(lang, ' (тестовый сервер)', ' (test server)') : ''}`, url: patch.url })),
      ru: [`Патч MLBB ${cur.version}: обновление, баффы и нерфы, тестовый сервер | MLBB Boost`, `Текущий патч Mobile Legends — ${cur.version} от ${date(cur.released, 'ru')}: кого усилили и ослабили. Тестовый сервер${nextTest ? ` ${nextTest.version}` : ''}: какие изменения проверяют сейчас. Все патчи с цифрами «было → стало».`, bodyHtml('ru'), hubFaq('ru'), head('ru')],
      en: [`MLBB patch ${cur.version}: update notes, buffs, nerfs and test server | MLBB Boost`, `The current Mobile Legends patch is ${cur.version} (${date(cur.released, 'en')}): who was buffed and nerfed, plus changes being tested.`, bodyHtml('en'), hubFaq('en'), head('en')]
    };
  })();

  const testHub = (() => {
    const list = model.test;
    const latest = list[0];
    const head = lang => ({ h1: t(lang, 'Тестовый сервер MLBB', 'MLBB test server'), html: `<header class="arena-mast pt-mast"><div><h1>${t(lang, 'Тестовый сервер MLBB', 'MLBB test server')}</h1><p>${t(lang, `${model.cycle.length} ${plural(model.cycle.length, ['патч', 'патча', 'патчей'])} с выхода ${model.baseLive.version} на основном сервере`, `${model.cycle.length} ${model.cycle.length === 1 ? 'patch' : 'patches'} since live ${model.baseLive.version}`)}</p></div></header>` });
    // Every hero with changes in this cycle: the full rows, newest patch first.
    const byHero = new Map();
    for (const patch of model.cycle) for (const change of model.reviewChanges(patch)) (byHero.get(change.hero.slug) || byHero.set(change.hero.slug, []).get(change.hero.slug)).push({ patch, change });
    const heroBlocks = lang => [...byHero.values()].map(items => {
      const hero = items[0].change.hero;
      const url = heroUrl(hero);
      const name = heroName(hero, lang);
      const lastType = items[0].change.type;
      return `<article class="pt-card pt-card--timeline" id="${hero.slug}" data-type="${lastType}" data-name="${esc([hero.ru, hero.en].join(' ').toLowerCase())}">
        <header class="pt-card__head">${url ? `<a class="pt-who" href="${url}">` : '<div class="pt-who">'}<img src="${heroIcon(hero)}" width="56" height="56" alt="" loading="lazy" decoding="async"><span><b>${esc(name)}</b><small>${esc(roles(hero, lang)) || t(lang, 'Новый герой', 'New hero')}</small></span>${url ? '</a>' : '</div>'}${tag(lastType, lang)}</header>
        ${items.map(({ patch, change }) => `<section class="pt-step"><h4 class="pt-step__head"><a href="${patch.url}#${hero.slug}">${t(lang, 'Патч', 'Patch')} ${patch.version}</a><time datetime="${patch.released}">${date(patch.released, lang, false)}</time>${tag(change.type, lang)}</h4><div class="pt-card__body">${body(change.entry, lang)}</div></section>`).join('')}
      </article>`;
    }).join('');
    const bodyHtml = lang => `<div class="pt-servers pt-servers--one">${serverCard(latest, lang)}</div>
      ${byHero.size ? `<section class="pt-block" id="heroes"><h2>${t(lang, `Что тестируют с выхода ${model.baseLive.version}`, `Changes tested since ${model.baseLive.version}`)}</h2>${upcomingColumns(lang, change => `#${change.hero.slug}`)}${toolbarFor(lang)}<div class="pt-list" data-pt-groups>${heroBlocks(lang)}</div></section>` : ''}
      <section class="pt-block" id="archive"><h2>${t(lang, 'Патчи тестового сервера', 'Test server patches')}</h2>${archive(list, lang)}</section>
      ${cta(lang)}
      <script src="/js/patches.js?v=1" defer></script>`;
    const toolbarFor = lang => toolbar({ heroChanges: [...byHero.values()].map(items => items[0].change) }, lang);
    const hero = latest ? keyHero(latest) : null;
    return {
      file: 'patches/test/index.html', kind: 'patch', published: '2026-11-30', updated: latest?.released || '2026-11-30', ruOnly: true, crumbs: [['/patches/', 'Патчи', 'Patches']],
      back: ['/patches/', 'Все патчи', 'All patches'], ogImage: splash(hero) || undefined,
      itemList: lang => list.map(patch => ({ name: `${t(lang, 'Патч', 'Patch')} ${patch.version}`, url: patch.url })),
      ru: [`Тестовый сервер MLBB: патч ${latest?.version}, изменения героев и баланса | MLBB Boost`, `Изменения тестового сервера Mobile Legends с выхода ${model.baseLive.version}. Какие усиления и ослабления проверяют сейчас. Последний патч — ${latest?.version} от ${date(latest?.released, 'ru')}.`, bodyHtml('ru'), testFaq('ru'), head('ru')],
      en: [`MLBB test server: patch ${latest?.version} and hero changes | MLBB Boost`, `Mobile Legends test server changes since ${model.baseLive.version}: buffs and nerfs under test.`, bodyHtml('en'), testFaq('en'), head('en')]
    };
    function testFaq(lang) {
      const all = upcoming();
      const buffs = all.filter(c => c.type === 'buff').map(c => heroName(c.hero, lang)), nerfs = all.filter(c => c.type === 'nerf').map(c => heroName(c.hero, lang));
      return [
        [t(lang, 'Когда изменения с тестового сервера придут в игру?', 'When do test server changes reach the game?'), t(lang, 'Единой даты нет. Часть изменений выходит отдельными обновлениями, остальные могут доработать или отменить.', 'There is no single release date. Some changes ship in smaller updates, others are revised or cancelled.')],
        ...(buffs.length ? [[t(lang, 'Кого усилили на тестовом сервере?', 'Who gets buffed on the test server?'), t(lang, `По тестовому серверу: ${joinList(buffs, 'ru')}.`, `On the test server: ${joinList(buffs, 'en')}.`)]] : []),
        ...(nerfs.length ? [[t(lang, 'Кого ослабили на тестовом сервере?', 'Who gets nerfed on the test server?'), t(lang, `По тестовому серверу: ${joinList(nerfs, 'ru')}.`, `On the test server: ${joinList(nerfs, 'en')}.`)]] : [])
      ];
    }
  })();

  const guides = [hub, testHub, ...model.published.map(patchGuide)];

  // ---------- Hero profile tab ----------
  const heroTab = (hero, lang) => {
    const items = model.history[hero.slug] || [];
    const coming = items.filter(item => model.inReview(item.patch, item));
    const past = items.filter(item => item.patch.server === 'live');
    const step = item => `<section class="pt-step" data-type="${item.type}"><h4 class="pt-step__head"><a href="${item.patch.url}#${item.hero.anchor || hero.slug}">${t(lang, 'Патч', 'Patch')} ${item.patch.version}</a><time datetime="${item.patch.released}">${date(item.patch.released, lang)}</time>${tag(item.type, lang)}${item.hero.variant ? `<span class="pt-variant">${t(lang, 'классическая версия', 'classic version')}</span>` : ''}</h4><div class="pt-card__body">${body(item.entry, lang)}</div></section>`;
    const sinceText = date(model.live.at(-1)?.released || '2025-11-01', lang);
    const inner = `<div class="pt-hero">
      ${coming.length ? `<div class="pt-hero__next"><p class="pt-hero__label">${serverChip(coming[0].patch, lang)}<span>${t(lang, 'цифры могут измениться', 'values may change')}</span></p>${[...coming].map(step).join('')}</div>` : ''}
      ${past.length ? `<div class="pt-hero__past">${past.map(step).join('')}</div>` : `<p class="pt-hero__none">${t(lang, `С ${sinceText} года ${hero.ru} не менялся в патчах основного сервера.`, `${hero.en} has not changed on the live server since ${sinceText}.`).replace(/не менялся/, /[ая]$/.test(hero.ru) ? 'не менялась' : 'не менялся')}</p>`}
      <p class="list-more"><a href="/patches/">${t(lang, 'Все патчи MLBB', 'All MLBB patches')}</a></p>
    </div>`;
    return { id: 'patches', tab: t(lang, 'Патчи', 'Patches'), title: t(lang, `Изменения ${gen(hero)} в патчах`, `${hero.en} patch history`), inner, items, coming, past };
  };
  const heroFaq = (hero, lang) => {
    const items = model.history[hero.slug] || [];
    const last = items.find(item => item.patch.server === 'live');
    const coming = items.find(item => model.inReview(item.patch, item));
    if (!last && !coming) return [];
    const ctx = model.ctxFor(hero);
    const slots = entry => [...new Set(entry.parsed.groups.map(g => g.label ? model.ruLabel(g.label, ctx).text?.split(' · ')[0] : '').filter(Boolean))];
    const word = { buff: t(lang, 'усилили', 'buffed'), nerf: t(lang, 'ослабили', 'nerfed'), adjust: t(lang, 'изменили', 'adjusted'), rework: t(lang, 'переработали', 'revamped'), new: t(lang, 'добавили', 'added') };
    const parts = [];
    const slotWord = label => (label === 'Пассивный' ? 'пассивный навык' : label === 'Ультимейт' ? 'ультимейт' : label === 'Характеристики' ? 'характеристики' : label);
    if (last) {
      const s = lang === 'en' ? [] : slots(last.entry).map(slotWord);
      parts.push(t(lang, `В патче ${last.patch.version} от ${date(last.patch.released, 'ru')} года ${acc(hero)} ${word[last.type] || 'изменили'}.${s.length ? ` Изменения затронули ${joinList(s, 'ru')}.` : ''}`, `In patch ${last.patch.version} (${date(last.patch.released, 'en')}) ${hero.en} was ${word[last.type] || 'adjusted'}.`));
    }
    const next = { buff: 'усиление', nerf: 'ослабление', adjust: 'правки', rework: 'ревамп', new: 'выход' };
    if (coming) parts.push(t(lang, `На тестовом сервере (${coming.patch.version}) проверяют ${coming.type === 'adjust' ? 'новые' : 'новое'} ${next[coming.type] || 'правки'}.`, `The test server (${coming.patch.version}) includes a ${TYPES[coming.type]?.en.toLowerCase() || 'change'} under review.`));
    return [[t(lang, `Когда последний раз меняли ${acc(hero)}?`, `When was ${hero.en} last changed?`), parts.join(' ')]];
  };

  // ---------- Item pages: the item's changes, newest first ----------
  const itemHistory = (item, lang) => {
    const steps = [];
    for (const patch of model.published) {
      for (const record of model.shown(patch).flatMap(([, records]) => records)) {
        if (record.item?.slug !== item.slug) continue;
        const type = typeOf(record);
        steps.push(`<section class="pt-step" data-type="${type || 'adjust'}"><h4 class="pt-step__head"><a href="${patch.url}">${t(lang, 'Патч', 'Patch')} ${patch.version}</a><time datetime="${patch.released}">${date(patch.released, lang)}</time>${patch.server === 'test' ? `<span class="pt-variant">${t(lang, 'тестовый сервер', 'test server')}</span>` : ''}${type ? tag(type, lang) : ''}</h4><div class="pt-card__body">${body(record, lang)}</div></section>`);
      }
    }
    return steps.length ? `<div class="pt-hero"><div class="pt-hero__past">${steps.join('')}</div></div>` : '';
  };

  // ---------- RSS: every published patch, newest first ----------
  const rss = (() => {
    const origin = 'https://boostmlbb.ru';
    const xml = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rfc = iso => new Date(`${iso}T12:00:00+03:00`).toUTCString();
    const items = [...model.published].sort((a, b) => b.released.localeCompare(a.released) || b.version.localeCompare(a.version, 'en', { numeric: true })).map(patch => {
      const title = `Патч ${patch.version}${patch.server === 'test' ? ' (тестовый сервер)' : ''}: ${headline(patch, 'ru', 3)}`;
      return `<item><title>${xml(title)}</title><link>${origin}${patch.url}</link><guid isPermaLink="true">${origin}${patch.url}</guid><pubDate>${rfc(patch.released)}</pubDate><description>${xml(summaryOf(patch, 'ru'))}</description></item>`;
    }).join(String.fromCharCode(10));
    const last = [...model.published].map(p => p.released).sort().at(-1);
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Патчи MLBB: основной и тестовый сервер</title><link>${origin}/patches/</link><atom:link href="${origin}/patches/rss.xml" rel="self" type="application/rss+xml"/><description>Новые патчи Mobile Legends: Bang Bang. Кого усилили и ослабили, с цифрами «было → стало».</description><language>ru</language><lastBuildDate>${rfc(last)}</lastBuildDate>
${items}
</channel></rss>
`;
  })();

  // ---------- Hero overview card: the last live change and what the test server prepares ----------
  const heroSummary = (hero, lang) => {
    const items = model.history[hero.slug] || [];
    const last = items.find(item => item.patch.server === 'live');
    const coming = items.find(item => model.inReview(item.patch, item));
    if (!last && !coming) return '';
    const ctx = model.ctxFor(hero);
    const noteOf = item => {
      const line = item.entry.parsed.note[0];
      if (!line) return '';
      const text = lang === 'en' ? line : model.ruText(line, ctx.memory);
      if (!text) return '';
      const first = text.length > 220 ? (text.match(/^.{60,220}?[.!?](?=\s|$)/) || [text.slice(0, 200) + '…'])[0] : text;
      return `<span class="ov-patch__note">${esc(first)}</span>`;
    };
    const block = item => `<a class="ov-patch" href="${item.patch.url}#${item.hero.anchor || hero.slug}"><span class="ov-patch__head"><b>${t(lang, 'Патч', 'Patch')} ${item.patch.version}</b><time datetime="${item.patch.released}">${date(item.patch.released, lang)}</time>${tag(item.type, lang)}${item.patch.server === 'test' ? `<span class="ov-patch__server">${t(lang, 'тестовый сервер', 'test server')}</span>` : ''}</span>${noteOf(item)}</a>`;
    return `<div class="ov-patches">${[coming, last].filter(Boolean).map(block).join('')}</div>`;
  };

  return { guides, heroTab, heroFaq, heroSummary, itemHistory, rss, hubFile: hub.file };
}
