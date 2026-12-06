// The two offers of the site (approved by the owner on 06.12.2026; art, names and dates in content/offer-banners.json).
//   price: the boost price. Hero art, rating, title, "from N per star", one button; the whole block opens the calculator.
//   world: the world title before the season. Client cards on a pedestal, the countdown, proof, price, one button to the owner's chat.
//          js/offers.js counts the days and removes the block from the hide date (Moscow time), so the build never depends on today.
// Both return HTML in the page language (data-i18n-skip: the English copy is written here, not translated). Styles: styles/offers.css.

const CALC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="2.5" width="15" height="19" rx="2.5"/><path d="M8 6.5h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 14.5h.01M12 14.5h.01M8 18h.01M12 18h.01M16 14.5V18"/></svg>';
const TG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.4 4.2 2.9 11.3c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.1.9.8.9.5 0 .7-.2 1-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.4-1.5ZM8.6 14.1l9.6-6c.5-.3.9-.1.5.2l-8.2 7.4-.3 3.4-1.6-5Z"/></svg>';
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
    worldLabel: 'Мировой титул', when: start => `Новый сезон ${new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(start))}`,
    worldTitle: hero => hero ? `Мировой <em>на ${esc(hero)}</em>` : 'Мировой титул <em>на вашем герое</em>',
    lead: '40+ клиентов уже с мировыми, ни одного провала. Три сезона подряд берём клиентам топ-1 мира.',
    whole: 'за весь буст', consult: 'Бесплатная консультация', reply: 'Ответим в течение 5 минут',
    chat: hero => hero ? `Здравствуйте! Хочу мировой титул на ${hero}. Подскажите цену и сроки.` : 'Здравствуйте! Хочу мировой титул на герое: ',
    number: n => n.toLocaleString('ru-RU').replace(/\s/g, ' '), rating: r => r.toFixed(1).replace('.', ',')
  },
  en: {
    priceLabel: 'Boost price', reviews: (rating, count) => `<b>${rating}</b> from ${count} reviews`, from: 'from', star: 'per star',
    button: 'Check the price', note: '<strong>−10%</strong> off your first order',
    worldLabel: 'World title', when: start => `New season on ${new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(start))}`,
    worldTitle: hero => hero ? `World title <em>on ${esc(hero)}</em>` : 'A world title <em>on your hero</em>',
    lead: '40+ clients already hold world titles, not one failed. Three seasons in a row we have taken clients to world top 1.',
    whole: 'for the whole boost', consult: 'Free consultation', reply: 'We reply within 5 minutes',
    chat: hero => hero ? `Hello! I want a world title on ${hero}. What are the price and timing?` : 'Hello! I want a world title on the hero: ',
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
  const heroName = (hero, lang, names) => hero && (lang === 'en' ? names?.en : offers.heroes[hero]?.prep) || '';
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

  // hero: a hero slug (its name goes into the title and the chat message); names: { en } for English pages. strip: the compact one-line form.
  function world({ lang = 'ru', hero, names, strip = false }) {
    const copy = COPY[lang];
    const { start, hide, price: amount, clients } = offers.world;
    const name = heroName(hero, lang, names);
    const chat = `https://t.me/Cla1ve?text=${encodeURIComponent(copy.chat(name))}`;
    const when = `<span class="wo__when"><span class="wo__days" data-days hidden></span><span data-when>${copy.when(start)}</span></span>`;
    const button = `<a class="wo__btn" href="${chat}" target="_blank" rel="noopener">${TG}${copy.consult}</a>`;
    const open = `<aside class="wo${strip ? ' wo--strip' : ''}" data-season-start="${start}" data-season-hide="${hide}" data-i18n-skip aria-label="${copy.worldLabel}">`;
    if (strip) return `${open}
  <div class="wo__in">
    <figure class="wo__scene"><div class="wo__stand wo__stand--badge"><img src="/images/offers/world-badge.webp" width="405" height="314" alt="" decoding="async"></div></figure>
    <div class="wo__body">
      <div class="wo__title">${copy.worldTitle(name)}</div>
      <div class="wo__meta">${when}<span><b>${copy.number(amount)}&nbsp;₽</b> ${copy.whole}</span></div>
    </div>
    ${button}
  </div>
</aside>`;
    return `${open}
  <div class="wo__in">
    <figure class="wo__scene"><div class="wo__stand">${clients.map(client => `<img src="/images/offers/client-${client}.webp" width="300" height="547" alt="" loading="lazy" decoding="async">`).join('')}</div></figure>
    <div class="wo__body">
      ${when}
      <div class="wo__title">${copy.worldTitle(name)}</div>
      <div class="wo__lead">${copy.lead}</div>
      <div class="wo__price"><b>${copy.number(amount)}<i>₽</i></b><span>${copy.whole}</span></div>
      <div class="wo__act">${button}<span class="wo__note">${copy.reply}</span></div>
    </div>
  </div>
</aside>`;
  }

  return { price, world, fromPrice };
}
