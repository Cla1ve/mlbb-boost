// The MLBB slang glossary on /glossary/ and /en/glossary/. Data: content/glossary.json (Russian and English sets are
// separate: Russian players and English players use different words). Every term is in the static HTML with its own
// anchor (#poke), the browser script js/glossary.js only filters, searches and scrolls inside the list.
const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const localized = (href, lang) => lang === 'en' && href.startsWith('/') ? `/en${href}` : href;
const plural = (n, [one, few, many]) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

// Where a term leads on the site: the button label under the definition.
const LINKS = {
  '/heroes/': ['Тир-лист и контрпики', 'Tier list and counters'],
  '/heroes/best-jungle.html': ['Лучшие лесники', 'Best junglers'],
  '/heroes/best-marksman.html': ['Лучшие стрелки', 'Best marksmen'],
  '/heroes/best-fighter.html': ['Лучшие бойцы', 'Best fighters'],
  '/heroes/best-mid.html': ['Лучшие мидеры', 'Best mid laners'],
  '/heroes/best-tank.html': ['Лучшие танки', 'Best tanks'],
  '/heroes/best-assassin.html': ['Лучшие убийцы', 'Best assassins'],
  '/heroes/best-mage.html': ['Лучшие маги', 'Best mages'],
  '/heroes/best-roam.html': ['Лучшие роумеры', 'Best roamers'],
  '/heroes/angela.html': ['Ангела: гайд и сборка', 'Angela guide'],
  '/heroes/gusion.html': ['Госсен: гайд и сборка', 'Gusion guide'],
  '/items/roam-blessings.html': ['Благословения роума', 'Roam blessings'],
  '/items/retribution.html': ['Виды Возмездия', 'Retribution types'],
  '/patches/': ['Патчи MLBB', 'MLBB patches'],
  '/patches/test/': ['Тестовый сервер', 'Test server'],
  '/patches/2-2-16.html': ['Патч 2.2.16: новая карта', 'Patch 2.2.16: map changes'],
  '/news/mlbb-who-to-ban/': ['Кого банить', 'Who to ban'],
  '/news/mlbb-ranks-in-order/': ['Ранги по порядку', 'Ranks in order'],
  '/news/mlbb-season-end-rank-reset/': ['Конец сезона и сброс', 'Season end and reset'],
  '/news/mlbb-rank-up-solo/': ['Как поднять ранг соло', 'Rank up solo'],
  '/news/mlbb-builds-2026/': ['Сборки на всех героев', 'Builds for every hero'],
  '/news/mlbb-emblems/': ['Эмблемы и таланты', 'Emblems and talents'],
  '/news/mlbb-starlight/': ['Звёздный участник', 'Starlight skins'],
  '/news/mlbb-server-region-id/': ['Сервер, регион и ID', 'Server, region and ID'],
  '/news/mlbb-account-bind-recover/': ['Привязка аккаунта', 'Account binding'],
  '/news/mlbb-redeem-codes-guide/': ['Как ввести промокод', 'How to redeem codes'],
  '/news/msc-2026-playoff-schedule/': ['MSC 2026: итоги', 'MSC 2026 results'],
  '/guides/mythic-placement.html': ['Калибровка Мифика', 'Mythic placement'],
  '/guides/party-boost.html': ['Буст в пати', 'Party boost'],
  '/boost/hero.html': ['Буст на герое', 'Hero boost'],
  '/boost/mythic.html': ['Буст Мифика', 'Mythic boost'],
  '/skins/': ['Все скины', 'All skins'],
  '/skins/collector.html': ['Коллекционные скины', 'Collector skins'],
  '/skins/legend.html': ['Легендарные скины', 'Legend skins'],
  '/m8/': ['M8: расписание и команды', 'M8 schedule and teams'],
  '/nickname-generator/': ['Генератор ников', 'Nickname generator']
};
// Terms people search most (search suggestions, 30.11.2026): quick jumps beside the list.
const POPULAR = {
  ru: ['poke', 'feed', 'swap', 'core', 'rose', 'call', 'first-pick', 'kda', 'ss', 'murchalka', 'adc', 'retribution', 'anti-heal', 'gank'],
  en: ['poke', 'roam', 'gank', 'core', 'hyper', 'savage', 'maniac', 'buff', 'mmr', 'snowball', 'cc', 'aoe', 'joki', 'affinity']
};

const LINK_ICON = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M6.5 9.5l3-3M7 4.6l1-1a2.6 2.6 0 0 1 3.7 3.7l-1 1M9 11.4l-1 1a2.6 2.6 0 0 1-3.7-3.7l1-1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
const SEARCH_ICON = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m13.2 13.2 3.6 3.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const CLOSE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

export function glossaryGuide(data, { items = [], beginnerGuide = '/news/mlbb-beginner-guide/' } = {}) {
  const itemId = Object.fromEntries(items.map(item => [item.slug, item.id]));
  const iconSrc = spec => {
    if (!spec) return '';
    const [kind, value] = spec.split(':');
    if (kind === 'lane' || kind === 'role') return `/images/mlbb/filters/${value}.webp`;
    if (kind === 'spell') return `/images/mlbb/spells/${value}.webp`;
    if (kind === 'emblem') return `/images/mlbb/emblems/${value}.webp`;
    if (kind === 'rank') return `/images/ranks/${value}.webp`;
    if (kind === 'hero') return `/images/heroes/${value}.webp`;
    if (kind === 'item' && itemId[value]) return `/images/mlbb/items/${itemId[value]}.webp`;
    return '';
  };
  const cats = Object.fromEntries(data.categories.map(cat => [cat.id, cat]));
  const entriesOf = lang => data.entries.filter(entry => entry[lang])
    .map(entry => ({ ...entry, ...entry[lang] }))
    .sort((a, b) => a.term.localeCompare(b.term, lang === 'en' ? 'en' : 'ru', { sensitivity: 'base' }));
  const count = lang => entriesOf(lang).length;

  const card = (entry, lang) => {
    const en = lang === 'en';
    const src = iconSrc(entry.icon);
    const icon = src
      ? `<img src="${src}" width="40" height="40" alt="" loading="lazy" decoding="async">`
      : `<span aria-hidden="true">${esc(entry.term.replace(/^[«"]/, '').charAt(0).toUpperCase())}</span>`;
    const alt = entry.alt?.length ? `<p class="gl-card__alt">${entry.alt.map(esc).join(' · ')}</p>` : '';
    const ex = entry.ex ? `<p class="gl-card__ex"><span>${en ? '[Team]' : '[Команде]'}</span> ${esc(entry.ex)}</p>` : '';
    const link = entry.link && LINKS[entry.link] ? `<a class="gl-card__link" href="${localized(entry.link, lang)}">${esc(LINKS[entry.link][en ? 1 : 0])}</a>` : '';
    const search = [entry.term, ...(entry.alt || [])].join(' ').toLowerCase();
    return `<article class="gl-card" id="${entry.id}" data-cat="${entry.cat}" data-terms="${esc(search)}">
        <div class="gl-card__head"><span class="gl-card__icon${src ? '' : ' gl-card__icon--letter'}">${icon}</span><div class="gl-card__name"><h3>${esc(entry.term)}</h3><span class="gl-card__cat">${esc(cats[entry.cat][lang])}</span></div><a class="gl-card__anchor" href="#${entry.id}" aria-label="${en ? `Link to ${esc(entry.term)}` : `Ссылка на «${esc(entry.term)}»`}" data-copy-anchor>${LINK_ICON}</a></div>
        ${alt}<p class="gl-card__def">${esc(entry.def)}</p>${ex}${link}
      </article>`;
  };

  const body = lang => {
    const en = lang === 'en';
    const t = (ru, english) => en ? english : ru;
    const list = entriesOf(lang);
    const byId = Object.fromEntries(list.map(entry => [entry.id, entry]));
    const chips = [['all', t('Все', 'All'), list.length], ...data.categories.map(cat => [cat.id, cat[lang], list.filter(entry => entry.cat === cat.id).length]).filter(([, , n]) => n)]
      .map(([id, name, n]) => `<button type="button" class="gl-chip" data-cat="${id}" aria-pressed="${id === 'all'}">${esc(name)}<small>${n}</small></button>`).join('');
    const popular = POPULAR[lang].filter(id => byId[id]).map(id => `<li><a href="#${id}" data-jump>${esc(byId[id].term)}</a></li>`).join('');
    return `<section class="container gl" data-glossary data-lang="${lang}" aria-labelledby="gl-title" data-i18n-skip>
      <div class="gl-main">
        <h2 id="gl-title" class="arena-sr">${t('Словарь', 'Glossary')}</h2>
        <div class="gl-controls">
          <div class="gl-search">${SEARCH_ICON}<input id="gl-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="${t('Поиск: поук, свап, КДА', 'Find a term: poke, gank, KDA…')}" aria-label="${t('Поиск по словарю', 'Search the glossary')}"><button type="button" class="gl-search__clear" aria-label="${t('Очистить', 'Clear')}" hidden>${CLOSE_ICON}</button></div>
          <div class="gl-chips" role="group" aria-label="${t('Темы', 'Topics')}">${chips}</div>
        </div>
        <p class="gl-status" aria-live="polite"></p>
        <div class="gl-scroll" tabindex="0" aria-label="${t('Список слов', 'Term list')}">
          <div class="gl-list">${list.map(entry => card(entry, lang)).join('')}</div>
          <p class="gl-empty" hidden>${t('Такого слова пока нет в словаре. Напишите его нам в Telegram, и мы добавим:', 'This term is not in the glossary yet. Send it to us on Telegram and we will add it:')} <a href="https://t.me/Cla1ve" target="_blank" rel="noopener">@Cla1ve</a></p>
        </div>
      </div>
      <aside class="gl-side" aria-labelledby="gl-popular">
        <h2 id="gl-popular">${t('Чаще всего ищут', 'Most searched')}</h2>
        <ul class="gl-popular">${popular}</ul>
      </aside>
      <div class="gl-toast" role="status" aria-live="polite" hidden></div>
    </section>
    <script src="/js/glossary.js?v=1" defer></script>`;
  };

  const render = lang => {
    const en = lang === 'en';
    const n = count(lang);
    return `<article class="news-page nickname-page glossary-page">
      <header class="container nickname-intro"><h1>${en ? 'MLBB slang and terms' : 'Сленг и термины MLBB'}</h1><p>${en
        ? `${n} Mobile Legends terms from chat and voice, with examples.`
        : `${n} ${plural(n, ['слово', 'слова', 'слов'])} из чата и голосового Mobile Legends с примерами.`}</p></header>
      ${body(lang)}
      ${faqHTML(lang)}
      <aside class="container nickname-guide" aria-label="${en ? 'Next steps' : 'Что дальше'}"><a href="${localized(beginnerGuide, lang)}"><img class="nickname-guide__rank" src="/images/mlbb/filters/jungle.webp" width="40" height="40" alt="" loading="lazy" decoding="async"><span><strong>${en ? 'MLBB beginner guide' : 'Гайд для новичков MLBB'}</strong><small>${en ? 'Roles, first heroes, modes and ranks in one route' : 'Роли, первые герои, режимы и ранги по порядку'}</small></span></a><a href="${localized('/order.html', lang)}?type=standard" data-rank-offer="glossary"><img class="nickname-guide__rank" src="/images/ranks/Mythical_Immortal.webp" width="40" height="40" alt="" loading="lazy" decoding="async"><span><strong>${en ? 'How much does a rank boost cost?' : 'Сколько стоит поднять ранг?'}</strong><small>${en ? 'Pick your current rank and target, the price shows up on the site' : 'Укажите текущий ранг и цель, цена появится на сайте'}</small></span><span class="nickname-guide__btn">${en ? 'Calculate price' : 'Рассчитать цену'}</span></a></aside>
    </article>`;
  };

  // Questions people type into search, answered with the glossary's own definitions.
  const faqRows = lang => {
    const pick = lang === 'en'
      ? [['poke', 'What does poke mean in MLBB?'], ['core', 'What is a core in MLBB?'], ['hyper', 'What does hyper mean in MLBB?'], ['savage', 'What is Savage in Mobile Legends?'], ['snowball', 'What does snowball mean in MLBB?'], ['joki', 'What is joki in MLBB?']]
      : [['poke', 'Что значит поук в MLBB?'], ['feed', 'Что значит фидить в Mobile Legends?'], ['swap', 'Что такое свап в MLBB?'], ['core', 'Кто такой кор в MLBB?'], ['rose', 'Что значит роза в Mobile Legends?'], ['call', 'Что значит колить в MLBB?']];
    const list = Object.fromEntries(entriesOf(lang).map(entry => [entry.id, entry]));
    return pick.filter(([id]) => list[id]).map(([id, q]) => [q, list[id].def]);
  };
  const faqHTML = lang => {
    const rows = faqRows(lang);
    return `<section class="container seo-faq gl-faq" aria-labelledby="gl-faq"><h2 id="gl-faq">${lang === 'en' ? 'Frequently asked questions' : 'Частые вопросы'}</h2>${rows.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
  };

  const ld = lang => {
    const origin = 'https://boostmlbb.ru';
    const url = `${origin}${localized('/glossary/', lang)}`;
    return [{
      '@type': 'DefinedTermSet', '@id': `${url}#terms`, name: lang === 'en' ? 'MLBB slang and terms' : 'Сленг и термины MLBB', url, inLanguage: lang,
      hasDefinedTerm: entriesOf(lang).map(entry => ({ '@type': 'DefinedTerm', name: entry.term, ...(entry.alt?.length ? { alternateName: entry.alt } : {}), description: entry.def, url: `${url}#${entry.id}`, inDefinedTermSet: { '@id': `${url}#terms` } }))
    }];
  };

  const ruN = count('ru'), enN = count('en');
  return {
    file: 'glossary/index.html', kind: 'glossary', published: '2026-12-01', updated: data.updated,
    render, ld,
    ru: [`Сленг MLBB: что значит поук, фидить, свап — ${ruN} ${plural(ruN, ['слово', 'слова', 'слов'])} | MLBB Boost`, `Словарь сленга Mobile Legends: что значат поук, фидить, свап, кор, роза, колить, ФП и ещё ${ruN - 7} ${plural(ruN - 7, ['слово', 'слова', 'слов'])}. Значение, пример из чата и поиск.`, '', faqRows('ru')],
    en: [`MLBB slang: what poke, gank, hyper and ${enN - 3} more terms mean | MLBB Boost`, `Mobile Legends glossary: what poke, gank, core, hyper, savage, joki and ${enN - 6} more terms mean, with chat examples and search.`, '', faqRows('en')]
  };
}
