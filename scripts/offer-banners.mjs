// Rank boost calculator banner. Styles: styles/offers.css.
const CALC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 6.5h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 14.5h.01M12 14.5h.01M8 18h.01M12 18h.01M16 14.5V18"/></svg>';
const esc = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Rank categories of the calculator, lowest first, and the rank names that start each of them in a calculator link (from=legend-5).
const CATEGORIES = ['warrior_elite', 'master_gm', 'epic', 'legend', 'mythic', 'honor', 'glory', 'immortal'];
const RANK_CATEGORY = { warrior: 'warrior_elite', elite: 'warrior_elite', master: 'master_gm', grandmaster: 'master_gm', epic: 'epic', legend: 'legend', mythic: 'mythic', honor: 'honor', glory: 'glory', immortal: 'immortal' };
// A rank named in a title gets its icon in front of the word (owner's rule: a rank in text always has its icon).
const RANK_WORDS = {
  ru: [[/Бессмертн/, 'Mythical_Immortal'], [/Мифик/, 'Mythic'], [/Легенд/, 'Legend']],
  en: [[/Mythical Immortal|Immortal/, 'Mythical_Immortal'], [/Mythic(?!al)/, 'Mythic'], [/Legend\b/, 'Legend']]
};
const COPY = {
  ru: {
    priceLabel: 'Цена буста', reviews: (rating, count) => `<b>${rating}</b> по ${count} отзывам`, from: 'от', star: 'за звезду',
    button: 'Рассчитать цену', note: '<strong>−10%</strong> на первый заказ',
    number: n => n.toLocaleString('ru-RU').replace(/\s/g, ' '), rating: r => r.toFixed(1).replace('.', ',')
  },
  en: {
    priceLabel: 'Boost price', reviews: (rating, count) => `<b>${rating}</b> from ${count} reviews`, from: 'from', star: 'per star',
    button: 'Check the price', note: '<strong>−10%</strong> off your first order',
    number: n => n.toLocaleString('en-US'), rating: r => r.toFixed(1)
  }
};

export function offerKit({ publicData, offers }) {
  const rows = publicData.prices.filter(row => CATEGORIES.includes(row.category));
  const cheapest = (type, categories) => Math.min(...rows.filter(row => categories.includes(row.category)).map(row => row.prices.find(p => p.type === type)?.price).filter(Number.isFinite));
  // "From" price for a calculator link: its boost type, from its starting rank up (from=legend-5), or from Mythic up when the target is above it.
  function fromPrice(href) {
    const url = new URL(href.replace(/&amp;/g, '&'), 'https://boostmlbb.ru');
    const type = ['hero', 'role', 'standard'].includes(url.searchParams.get('type')) ? url.searchParams.get('type') : 'standard';
    const rank = value => RANK_CATEGORY[(value || '').split('-')[0]];
    const start = rank(url.searchParams.get('from'));
    const target = rank(url.searchParams.get('to'));
    const first = start ? CATEGORIES.indexOf(start) : ['honor', 'glory', 'immortal'].includes(target) ? CATEGORIES.indexOf('mythic') : 0;
    return cheapest(type, CATEGORIES.slice(first));
  }
  const pick = seed => {
    let hash = 0;
    for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return offers.pool[hash % offers.pool.length];
  };
  // The art of a hero (its own splash art), or one from the pool chosen by the page address, so a page always shows the same one.
  function art(hero, seed) {
    const own = hero && offers.heroes[hero];
    const chosen = own ? { hero, ...own } : pick(seed || '');
    return { src: `/images/skins/art/${chosen.hero}/${chosen.art}.webp`, fx: chosen.fx ?? 0.5, fy: chosen.fy ?? 0.25 };
  }
  function withRank(html, lang) {
    for (const [pattern, icon] of RANK_WORDS[lang]) {
      const match = html.match(pattern);
      if (match) return html.slice(0, match.index) + `<img class="bo__rk" src="/images/ranks/${icon}.webp" width="40" height="40" alt="" loading="lazy" decoding="async">` + html.slice(match.index);
    }
    return html;
  }

  // title: plain text (escaped here) or, with titleHtml, ready markup. hero: a hero slug for its art; seed: the page address for the pool.
  // offer/position: attribution read by js/consent.js. linkAttrs: extra attributes on the button link (news: data-news-cta).
  function price({ lang = 'ru', title, titleHtml, href = '/order.html?type=standard', hero, seed, offer = 'profile', position = 'profile', linkAttrs = '', id }) {
    const copy = COPY[lang];
    const picture = art(hero, seed);
    const heading = withRank(titleHtml || esc(title || ''), lang);
    const stats = publicData.reviewStats;
    return `<aside class="bo" data-rank-offer="${esc(offer)}" data-offer-position="${esc(position)}" data-i18n-skip aria-label="${copy.priceLabel}">
  <div class="bo__in">
    <figure class="bo__art" style="--fx:${picture.fx};--fy:${picture.fy}"><img src="${picture.src}" width="1280" height="720" alt="" loading="lazy" decoding="async"></figure>
    <div class="bo__body">
      <span class="bo__pill"><span class="bo__stars" aria-hidden="true">★★★★★</span>${copy.reviews(copy.rating(stats.rating), copy.number(stats.count))}</span>
      <div class="bo__title"${id ? ` id="${esc(id)}"` : ''}>${heading}</div>
      <div class="bo__price"><span>${copy.from}</span><b>${fromPrice(href)}<i>₽</i></b><span>${copy.star}</span></div>
      <div class="bo__act"><a class="bo__btn" href="${esc(href)}"${linkAttrs ? ' ' + linkAttrs : ''}>${CALC}${copy.button}</a><span class="bo__note">${copy.note}</span></div>
    </div>
  </div>
</aside>`;
  }

  return { price, fromPrice };
}
