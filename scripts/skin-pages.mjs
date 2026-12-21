// The /skins/ section: the hub with every hero, one page per hero with all of its skins and one page per skin.
// Data: content/skins.json (scripts/skins-data.mjs: MLBBDex API and the Mobile Legends Wiki, CC BY-SA; art by MOONTON)
// and content/skins-ru.json (Russian skin names: there is no open source of the names used by the Russian client,
// so the Russian name is ours and the English one, as the game prints it, stays next to it).
// Imported by site-build.mjs, which renders these guides like the hero and item pages.

const BOT_PRICE = '/order.html?type=hero';
const PUBLISHED = '2026-11-26';
const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_RU_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_RU_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Skin classes (the wiki's rarity), from the cheapest to the rarest. The Russian words are ours: the class names of the
// Russian client are not published anywhere, so the English name from the game is shown next to them.
export const SKIN_TIERS = {
  Common: { ru: 'Обычный', order: 1, color: '#8fa3b6' },
  Exceptional: { ru: 'Исключительный', order: 2, color: '#4fb97b' },
  Deluxe: { ru: 'Делюкс', order: 3, color: '#4f9ee8' },
  Exquisite: { ru: 'Изысканный', order: 4, color: '#a77bf3' },
  Grand: { ru: 'Грандиозный', order: 5, color: '#f0a24d' },
  Supreme: { ru: 'Высший', order: 6, color: '#ef6b6b' }
};
const ROLE = {
  Tank: ['Танк', 'Tank', 'tank'], Fighter: ['Боец', 'Fighter', 'fighter'], Assassin: ['Убийца', 'Assassin', 'assassin'],
  Mage: ['Маг', 'Mage', 'mage'], Marksman: ['Стрелок', 'Marksman', 'marksman'], Support: ['Поддержка', 'Support', 'support']
};
// What a skin changes (the wiki's "feature" list).
const FEATURES = {
  'Appearance': ['Новая внешность', 'New look'], 'New Effect': ['Новые эффекты навыков', 'New skill effects'], 'DNew Effect': ['Новые эффекты навыков', 'New skill effects'],
  'Effect Color Change': ['Другой цвет эффектов', 'Recoloured effects'], 'Skill Animation': ['Анимации навыков', 'Skill animations'], 'Skill Sound': ['Звуки навыков', 'Skill sounds'],
  'Voiceover': ['Своя озвучка', 'Voice-over'], 'Voice Over': ['Своя озвучка', 'Voice-over'], 'Skill Icon': ['Иконки навыков', 'Skill icons'],
  'Display Animation': ['Анимация показа', 'Showcase animation'], 'Display Scene': ['Сцена показа', 'Showcase scene'], 'Display Music': ['Музыка показа', 'Showcase music'],
  'Exclusive Spawn Animation': ['Анимация появления', 'Spawn animation'], 'Recall Effect': ['Эффект возвращения', 'Recall effect'], 'Trail Effect': ['След при движении', 'Trail effect'],
  'Special Random Actions': ['Особые действия', 'Special actions'], 'Special Interactive Actions': ['Особые взаимодействия', 'Special interactions'], 'Special Interactive Action': ['Особые взаимодействия', 'Special interactions'],
  'Action': ['Особые действия', 'Special actions'], 'Stunning Special Effects': ['Яркие спецэффекты', 'Stunning effects'], 'Stunning Special Effect': ['Яркие спецэффекты', 'Stunning effects'],
  'Dynamic Portrait': ['Живой портрет', 'Animated portrait'], 'Avatar Border': ['Рамка аватара', 'Avatar border'], 'Achievement': ['Достижение', 'Achievement'],
  'Attribute': ['Бонус к характеристикам', 'Attribute bonus']
};
// Series (the wiki's label): the Russian name and how such skins are obtained.
// kind: shop (sold in the skin shop), starlight, collector, legend, zodiac, lucky, season, collab, esports, event.
const COLLAB = (ru, en) => ({ ru, en: en || null, kind: 'collab' });
const SERIES = {
  'StarLight': { ru: 'Звёздный участник', kind: 'starlight' }, 'Annual StarLight': { ru: 'Ежегодный звёздный участник', kind: 'event' }, 'Annual Starlight': { ru: 'Ежегодный звёздный участник', kind: 'event' },
  'Elite': { ru: 'Элитный', kind: 'shop' }, 'Special': { ru: 'Особый', kind: 'shop' }, 'Epic': { ru: 'Эпический', kind: 'shop' },
  'Legend': { ru: 'Легендарный', kind: 'legend' }, 'Collector': { ru: 'Коллекционный', kind: 'collector' }, 'Collector 10th': { ru: 'Коллекционный, 10 лет MLBB', kind: 'collector' },
  'Collector Titans': { ru: 'Коллекционный: Титаны', kind: 'collector' }, 'Luckybox': { ru: 'Ящик удачи', kind: 'lucky' }, 'Zodiac': { ru: 'Зодиак', kind: 'zodiac' },
  'Valentine': { ru: 'День святого Валентина', kind: 'shop' }, 'Valentine 2026': { ru: 'День святого Валентина 2026', kind: 'shop' }, 'Summer': { ru: 'Летний', kind: 'shop' },
  'Christmas': { ru: 'Рождественский', kind: 'shop' }, 'Halloween': { ru: 'Хэллоуин', kind: 'shop' }, 'Lunar Festival': { ru: 'Лунный фестиваль', kind: 'shop' },
  'Double 11': { ru: 'Распродажа 11.11', kind: 'shop' }, '515': { ru: 'Фестиваль 5.15', kind: 'event' }, 'Golden Month': { ru: 'Золотой месяц', kind: 'event' }, 'Golden Month 2026': { ru: 'Золотой месяц 2026', kind: 'event' },
  'Epic 10th': { ru: 'Эпический, 10 лет MLBB', kind: 'event' }, 'Special 10th': { ru: 'Особый, 10 лет MLBB', kind: 'event' },
  '5th Anniversary': { ru: '5 лет MLBB', kind: 'event' }, '7th Anniversary': { ru: '7 лет MLBB', kind: 'event' }, '8th Anniversary': { ru: '8 лет MLBB', kind: 'event' }, '9th Anniversary': { ru: '9 лет MLBB', kind: 'event' },
  'The Aspirants': { ru: 'Аспиранты', kind: 'event' }, 'Lightborn': { ru: 'Рождённые светом', kind: 'event' }, 'Dragon Tamer': { ru: 'Укротители драконов', kind: 'event' },
  'Blazing Bounties': { ru: 'Пылающие награды', kind: 'event' }, 'Dawning Stars': { ru: 'Восходящие звёзды', kind: 'event' }, 'Covenant': { ru: 'Завет', kind: 'event' },
  'The Exorcists': { ru: 'Экзорцисты', kind: 'event' }, 'Clouds': { ru: 'За облаками', kind: 'event' }, 'Metro Zero': { ru: 'Метро Зеро', kind: 'event' },
  'Kishin Densetsu': { ru: 'Кисин дэнсэцу', kind: 'event' }, 'Mystic Meow': { ru: 'Мистические коты', kind: 'event' }, 'Mistbenders': { ru: 'Заклинатели тумана', kind: 'event' },
  'SEASONS': { ru: 'Времена года', kind: 'event' }, 'Soul Vessels': { ru: 'Сосуды души', kind: 'event' }, 'Dino Pals': { ru: 'Динодрузья', kind: 'event' },
  'Nexus Sea': { ru: 'Морской нексус', kind: 'event' }, 'Legend Nexus Sea': { ru: 'Морской нексус', kind: 'event' }, 'Create': { ru: 'Конкурс обликов', kind: 'event' },
  'Limited': { ru: 'Ограниченный', kind: 'event' }, 'Atomic': { ru: 'Atomic Pop', kind: 'shop' }, 'MCGG': { ru: 'Magic Chess: Go Go', kind: 'event' },
  'S.A.B.E.R.': { ru: 'S.A.B.E.R.', kind: 'event' }, 'V.E.N.O.M.': { ru: 'V.E.N.O.M.', kind: 'event' }, 'S.T.U.N.': { ru: 'S.T.U.N.', kind: 'event' },
  'ABYSS': { ru: 'ABYSS', kind: 'event' }, 'PRIME': { ru: 'PRIME', kind: 'event' }, 'P.ACE': { ru: 'P.ACE', kind: 'event' }, 'Sparkle': { ru: 'SPARKLE', kind: 'event' },
  'M-World': { ru: 'M-World', kind: 'event' }, 'Neobeast': { ru: 'Neobeast', kind: 'event' }, 'Neobeast 2': { ru: 'Neobeast', kind: 'event' }, 'Zenith': { ru: 'Zenith', kind: 'event' },
  'Rising': { ru: 'Rising', kind: 'event' }, 'Mythic 2023': { ru: 'Мифический сезон 2023', kind: 'event' }, 'Mythic 2024': { ru: 'Мифический сезон 2024', kind: 'event' }, 'Mythic 2025': { ru: 'Мифический сезон 2025', kind: 'event' },
  'MPL': { ru: 'MPL', kind: 'esports' }, 'Champion': { ru: 'Чемпионский', kind: 'esports' }, 'Finals MVP': { ru: 'MVP финала', kind: 'esports' },
  'AS': { ru: 'Матч всех звёзд', kind: 'esports' }, 'AS 2024': { ru: 'Матч всех звёзд 2024', kind: 'esports' }, 'AS 2025': { ru: 'Матч всех звёзд 2025', kind: 'esports' },
  'ALLSTAR': { ru: 'Матч всех звёзд', kind: 'esports' }, 'ALLSTAR 2024': { ru: 'Матч всех звёзд 2024', kind: 'esports' },
  'KOF': COLLAB('The King of Fighters'), 'Saint Seiya': COLLAB('Рыцари Зодиака', 'Saint Seiya'), 'Transformers': COLLAB('Трансформеры', 'Transformers'),
  'Naruto': COLLAB('Наруто', 'Naruto'), 'Star Wars': COLLAB('Звёздные войны', 'Star Wars'), 'Sanrio': COLLAB('Sanrio'), 'HUNTER×HUNTER': COLLAB('Охотник × Охотник', 'HUNTER×HUNTER'),
  'Jujutsu Kaisen': COLLAB('Магическая битва', 'Jujutsu Kaisen'), 'Kung Fu Panda': COLLAB('Кунг-фу Панда', 'Kung Fu Panda'), 'Attack on Titan': COLLAB('Атака титанов', 'Attack on Titan'),
  'Ducati': COLLAB('Ducati'), 'Neymar Jr': COLLAB('Неймар-младший', 'Neymar Jr'), 'SpongeBob': COLLAB('Губка Боб', 'SpongeBob'), 'Pacquiao Licensed': COLLAB('Мэнни Пакьяо', 'Manny Pacquiao'),
  'Street Fighter': COLLAB('Street Fighter'), 'Street Fighter 6': COLLAB('Street Fighter 6'), 'Avatar': COLLAB('Аватар: Легенда об Аанге', 'Avatar: The Last Airbender')
};
// Series with their own page (or article): the series tag of a skin page links there.
const SERIES_LINK = series => ({ collector: '/skins/collector.html', legend: '/skins/legend.html', zodiac: '/skins/zodiac.html', starlight: '/news/mlbb-starlight/' })[series.kind] || (series.key === 'The Aspirants' ? '/skins/aspirants.html' : '');
// Season rewards (S1 ... S42) and tournament skins (M1 ... M7, MSC 2018 ...) follow a pattern.
function seriesOf(label) {
  if (!label) return null;
  if (SERIES[label]) return { key: label, ...SERIES[label] };
  let m = label.match(/^S(\d+)$/);
  if (m) return { key: label, ru: `Сезон ${m[1]}`, en: `Season ${m[1]}`, kind: 'season', season: Number(m[1]) };
  m = label.match(/^M(\d+)$/);
  if (m) return { key: label, ru: `Чемпионат мира M${m[1]}`, en: `M${m[1]} World Championship`, kind: 'esports' };
  m = label.match(/^MSC (\d{4})$/);
  if (m) return { key: label, ru: `MSC ${m[1]}`, kind: 'esports' };
  return { key: label, ru: label, kind: 'event' };
}

export function skinGuides(data, ruNames, heroesData, cases = {}, seriesConfig = null) {
  const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const heroList = heroesData.heroes;
  const heroBySlug = Object.fromEntries(heroList.map(hero => [hero.slug, hero]));
  const gen = hero => cases[hero.slug]?.[1] || hero.ru;
  const names = ruNames.names || {};
  const plural = (n, forms) => { const a = n % 100, b = n % 10; return forms[a > 10 && a < 15 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2]; };
  const num = (value, lang) => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU').format(Number(value)).replace(/[  ]/g, lang === 'en' ? ',' : ' ');
  const skinWord = (n, lang) => lang === 'en' ? (n === 1 ? 'skin' : 'skins') : plural(n, ['скин', 'скина', 'скинов']);

  // ---------- Records ----------
  const all = [];
  const byHero = {};
  for (const [slug, list] of Object.entries(data.heroes)) {
    const hero = heroBySlug[slug];
    if (!hero) continue;
    // The source sometimes lists one skin twice under two ids (Luo Yi, Starborne Matron: 968 and 969): one page per name.
    const seen = new Set();
    const skins = list.filter(skin => !skin.base && skin.card && !seen.has(skin.en) && seen.add(skin.en)).map(skin => {
      const ru = names[skin.en] || skin.en;
      const record = { ...skin, hero, ru, series: seriesOf(skin.series), tierInfo: SKIN_TIERS[skin.tier] || null, url: `/skins/${slug}/${skin.slug}.html`,
        cardSrc: `/images/skins/cards/${slug}/${skin.slug}.webp`, artSrc: skin.art ? `/images/skins/art/${slug}/${skin.slug}.webp` : '' };
      record.sortKey = (skin.release || '0000').padEnd(10, '-') + String(skin.id).padStart(8, '0');
      return record;
    }).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    if (!skins.length) continue;
    byHero[slug] = skins;
    all.push(...skins);
  }
  const heroSlugs = Object.keys(byHero);
  const total = all.length;
  const newest = [...all].sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  const skinName = (skin, lang) => lang === 'en' ? skin.en : skin.ru;
  // Soft hyphens in long words: Chrome on Windows does not hyphenate Russian by itself, and narrow cards would break
  // "Призматический" mid-letter. The same rule as on the item cards.
  const soft = text => String(text).replace(/[А-Яа-яЁёA-Za-z]{11,}/g, word => {
    const V = /[аеёиоуыэюяaeiouy]/i, C = /[бвгджзклмнпрстфхцчшщbcdfghjklmnpqrstvwxz]/i;
    const middle = Math.floor(word.length / 2);
    for (let offset = 0; offset < middle - 2; offset++) for (const at of [middle + offset, middle - offset]) {
      if (at < 3 || at > word.length - 3) continue;
      if (C.test(word[at]) && V.test(word[at + 1]) && (V.test(word[at - 1]) || (C.test(word[at - 1]) && V.test(word[at - 2])))) return word.slice(0, at) + '\u00ad' + word.slice(at);
    }
    return word;
  });
  const heroName = (hero, lang) => lang === 'en' ? hero.en : hero.ru;

  // Dates: 2026-10-16, 2026-11 or 2016.
  const releaseText = (skin, lang, short = false) => {
    const [y, m, d] = String(skin.release || '').split('-').map(Number);
    if (!y) return '';
    if (short) return String(y);
    if (lang === 'en') return d ? `${d} ${MONTHS_EN[m - 1]} ${y}` : m ? `${MONTHS_EN[m - 1]} ${y}` : String(y);
    return d ? `${d} ${MONTHS_RU[m - 1]} ${y}` : m ? `${MONTHS_RU_NOM[m - 1]} ${y}` : `${y} год`;
  };
  // "вышел 17 июня 2026", "вышел в ноябре 2021", "вышел в 2016 году" — the date inside a sentence.
  const releasedRu = skin => {
    const [y, m, d] = String(skin.release || '').split('-').map(Number);
    if (!y) return '';
    return d ? `вышел ${d} ${MONTHS_RU[m - 1]} ${y}` : m ? `вышел в ${MONTHS_RU_PREP[m - 1]} ${y}` : `вышел в ${y} году`;
  };
  const tierName = (skin, lang) => skin.tierInfo ? (lang === 'en' ? skin.tier : skin.tierInfo.ru) : '';
  const seriesName = (skin, lang) => skin.series ? (lang === 'en' ? (skin.series.en || skin.series.key) : skin.series.ru) : '';

  // Prices as the wiki lists them: diamonds, battle points, tickets, magic crystals and other currencies.
  const priceParts = (price, lang) => {
    const en = lang === 'en';
    const parts = [];
    if (price.dm) parts.push(en ? `${num(price.dm, 'en')} diamonds` : `${num(price.dm, 'ru')} ${plural(Number(price.dm), ['алмаз', 'алмаза', 'алмазов'])}`);
    if (price.bp) parts.push(en ? `${num(price.bp, 'en')} Battle Points` : `${num(price.bp, 'ru')} БО`);
    if (price.ticket) parts.push(en ? `${num(price.ticket, 'en')} tickets` : `${num(price.ticket, 'ru')} ${plural(Number(price.ticket), ['билет', 'билета', 'билетов'])}`);
    if (price.mc) parts.push(en ? `${num(price.mc, 'en')} Magic Crystals` : `${num(price.mc, 'ru')} ${plural(Number(price.mc), ['магический кристалл', 'магических кристалла', 'магических кристаллов'])}`);
    if (price.lg) parts.push(en ? `${num(price.lg, 'en')} Lucky Gems` : `${num(price.lg, 'ru')} ${plural(Number(price.lg), ['камень удачи', 'камня удачи', 'камней удачи'])}`);
    if (price.mythcoin) parts.push(en ? `${num(price.mythcoin, 'en')} Myth Coins` : `${num(price.mythcoin, 'ru')} ${plural(Number(price.mythcoin), ['мифическая монета', 'мифические монеты', 'мифических монет'])}`);
    return parts;
  };
  const joinOr = (list, lang) => list.length > 1 ? `${list.slice(0, -1).join(', ')} ${lang === 'en' ? 'or' : 'или'} ${list.at(-1)}` : list[0] || '';
  const monthYear = (text, lang, prep = false) => {
    const [y, m] = String(text).split(/[\/-]/).map(Number);
    if (!y || !m) return '';
    return lang === 'en' ? `${MONTHS_EN[m - 1]} ${y}` : `${prep ? MONTHS_RU_PREP[m - 1] : MONTHS_RU_NOM[m - 1]} ${y}`;
  };
  // The wiki's free-text "other" field, in a sentence.
  const otherText = (other, lang, skin) => {
    const en = lang === 'en';
    let m = other.match(/^(\d{4})\/(\d{2}) StarLight (Member|Reward)$/);
    if (m) return en ? `StarLight reward for ${monthYear(`${m[1]}-${m[2]}`, 'en')}.` : `Награда «Звёздного участника» в ${monthYear(`${m[1]}-${m[2]}`, 'ru', true)}.`;
    m = other.match(/^Season (\d+)$/);
    if (m) return en ? `Ranked Season ${m[1]} reward.` : `Награда за рейтинговый сезон ${m[1]}.`;
    m = other.match(/^S(\d+) First Recharge$/);
    if (m) return en ? `First top-up gift in Season ${m[1]}.` : `Подарок за первое пополнение в сезоне ${m[1]}.`;
    m = other.match(/^M(\d+) Pass$/);
    if (m) return en ? `M${m[1]} Pass reward.` : `Награда пропуска M${m[1]}.`;
    m = other.match(/^(\d{4}) StarLight Fest$/);
    if (m) return en ? `StarLight Fest ${m[1]} event.` : `Событие StarLight Fest ${m[1]}.`;
    m = other.match(/MLBB\s*[×X&]\s*([^\]|]+?)(?:\||\]\]|\s+(?:collab\s+)?event|\s+Collab Events|$)/i);
    if (m && /obtain|collab/i.test(other)) return en ? `Released in the MLBB × ${m[1].trim()} event.` : `Выходил в событии коллаборации MLBB × ${m[1].trim()}.`;
    const fixed = {
      'Zodiac Summon': ['Выпадает в розыгрыше «Зодиак» (Zodiac Summon).', 'Drawn in the Zodiac Summon.'],
      'Twilight Pass': ['Награда сумеречного пропуска (Twilight Pass).', 'Twilight Pass reward.'],
      'Limited-time Event': ['Выходил в ограниченном событии.', 'Released in a limited-time event.'],
      'MLBB Rising Open': ['Награда турнира MLBB Rising Open.', 'MLBB Rising Open reward.'],
      'Global LAN Event': ['Награда глобального LAN-турнира.', 'Global LAN event reward.'],
      'Mentoring Program': ['Награда программы наставников.', 'Mentoring program reward.'],
      'Credit Score Maintaining Task': ['Награда за задания по сохранению рейтинга доверия.', 'Credit score task reward.'],
      'Avaliable via the Bang Bang Card': ['Выдаётся по карте Bang Bang.', 'Available with the Bang Bang Card.'],
      'Celestial Chest Reward': ['Награда из небесного сундука.', 'Celestial Chest reward.'],
      'MCL Tournament Award': ['Награда турнира MCL.', 'MCL tournament award.']
    };
    if (fixed[other]) return fixed[other][en ? 1 : 0];
    return '';
  };
  // How to get a skin: the price first, then the wiki note, then what the series says.
  const howTo = (skin, lang) => {
    const en = lang === 'en';
    const parts = priceParts(skin.price, lang);
    const kind = skin.series?.kind || '';
    const sentences = [];
    const available = skin.availability === 'Available';
    if (kind === 'legend' && skin.price.mc) sentences.push(en ? `Exchanged for ${num(skin.price.mc, 'en')} Magic Crystals from the Magic Wheel.` : `Обменивается на ${num(skin.price.mc, 'ru')} ${plural(Number(skin.price.mc), ['магический кристалл', 'магических кристалла', 'магических кристаллов'])} из Магического колеса.`);
    else if (parts.length && available) sentences.push(en ? `Sold in the skin shop for ${joinOr(parts, 'en')}.` : `Продаётся в магазине обликов за ${joinOr(parts, 'ru')}.`);
    else if (parts.length) sentences.push(en ? `Price at release: ${joinOr(parts, 'en')}. Not sold in the shop now: it comes back only in events.` : `Цена на старте: ${joinOr(parts, 'ru')}. Сейчас в магазине не продаётся, возвращается только в событиях.`);
    const other = skin.price.other ? otherText(skin.price.other, lang, skin) : '';
    if (other) sentences.push(other);
    if (!parts.length && !other) {
      const month = skin.release && /^\d{4}-\d{2}/.test(skin.release) ? monthYear(skin.release, lang, true) : '';
      const s = skin.series;
      const text = {
        starlight: en ? `StarLight skin${month ? ` of ${monthYear(skin.release, 'en')}` : ''}: it was given for buying the StarLight pass that month.` : `Облик «Звёздного участника»${month ? ` в ${month}` : ''}: его выдавали за покупку звёздного пропуска в этом месяце.`,
        collector: en ? 'The top prize of a Collector event draw, paid with diamonds.' : 'Главный приз розыгрыша в коллекционном событии, попытки покупаются за алмазы.',
        zodiac: en ? 'Drawn in the Zodiac Summon.' : 'Выпадает в розыгрыше «Зодиак».',
        lucky: en ? 'Came out of Lucky Boxes in events.' : 'Выпадал из ящиков удачи в событиях.',
        legend: en ? 'Exchanged for Magic Crystals from the Magic Wheel.' : 'Обменивается на магические кристаллы из Магического колеса.',
        season: en ? `Ranked Season ${s?.season} reward, given for reaching the required rank.` : `Награда за рейтинговый сезон ${s?.season}: её выдают за нужный ранг по итогам сезона.`,
        collab: en ? `Released in the MLBB × ${s?.en || s?.key} collaboration event.` : `Выходил в событии коллаборации MLBB × ${s?.ru}.`,
        esports: en ? `Esports skin of ${s?.en || s?.key}: it was released in the tournament event.` : `Киберспортивный облик (${s?.ru}): выходил в событии турнира.`,
        shop: en ? 'Released in the skin shop during an event.' : 'Выходил в магазине обликов во время события.',
        event: en ? `Released in the ${s?.en || s?.key} event.` : `Выходил в событии «${s?.ru}».`
      }[kind];
      if (text) sentences.push(text);
      else sentences.push(en ? (available ? 'Sold in the skin shop.' : 'Released in a limited-time event.') : (available ? 'Продаётся в магазине обликов.' : 'Выходил в ограниченном событии.'));
      if (!available && kind !== 'season') sentences.push(en ? 'Limited skins come back in event draws from time to time.' : 'Ограниченные облики иногда возвращаются в розыгрышах событий.');
    }
    return sentences.join(' ');
  };
  const priceShort = (skin, lang) => {
    const parts = priceParts(skin.price, lang);
    if (skin.price.mc) return parts.find(part => /кристалл|Crystal/.test(part)) || parts[0];
    return parts[0] || '';
  };

  // ---------- Pieces ----------
  const tierStyle = skin => skin.tierInfo ? ` style="--tier:${skin.tierInfo.color}"` : '';
  const card = (skin, lang, { current = false, hero = false, eager = false } = {}) => {
    const meta = [hero ? heroName(skin.hero, lang) : tierName(skin, lang), releaseText(skin, lang, true)].filter(Boolean).join(' · ');
    return `<a class="scard${current ? ' is-current' : ''}" href="${skin.url}"${current ? ' aria-current="page"' : ''}${tierStyle(skin)}><span class="scard__img"><img src="${skin.cardSrc}" width="240" height="390" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></span><span class="scard__name">${esc(soft(skinName(skin, lang)))}</span><span class="scard__meta">${esc(meta)}</span></a>`;
  };
  const heroCard = (slug, lang) => {
    const hero = heroBySlug[slug];
    const skins = byHero[slug];
    const top = skins[0];
    const roles = hero.roles.join(' ');
    const names = [hero.ru, hero.en, ...skins.flatMap(skin => [skin.ru, skin.en, skin.series?.ru || '', skin.series?.en || skin.series?.key || ''])].join(' ').toLowerCase();
    return `<a class="hcard" href="/skins/${slug}.html" data-roles="${roles}" data-hero="${esc((hero.ru + ' ' + hero.en).toLowerCase())}" data-names="${esc(names)}"><span class="hcard__img"><img src="/images/heroes/art/${slug}.webp" width="240" height="390" alt="" loading="lazy" decoding="async"></span><span class="hcard__bar"><b>${esc(heroName(hero, lang))}</b><small>${skins.length} ${skinWord(skins.length, lang)}</small></span></a>`;
  };
  const cta = (lang, hero) => {
    const t = (ru, en) => lang === 'en' ? en : ru;
    const href = hero ? `${BOT_PRICE}&hero=${hero.slug}&hn=${encodeURIComponent(lang === 'en' ? hero.en : hero.ru)}` : BOT_PRICE;
    return `<aside class="hero-cta"><div><strong>${hero ? t(`Сколько стоит буст на герое ${hero.ru}?`, `How much is a rank boost on ${hero.en}?`) : t('Поднимем ранг, пока вы заняты', 'We rank up while you are busy')}</strong><span>${t('Выберите текущий и желаемый ранг. Стоимость появится на сайте.', 'Choose your current and target ranks to see the price here.')}</span></div><a class="calc-btn" href="${esc(href)}">${t('Рассчитать цену', 'Calculate price')}</a></aside>`;
  };
  const crumbs = (lang, steps) => `<nav class="skin-crumbs" aria-label="${lang === 'en' ? 'Breadcrumbs' : 'Хлебные крошки'}">${steps.map(([href, text]) => href ? `<a href="${href}">${esc(text)}</a>` : `<span aria-current="page">${esc(text)}</span>`).join('<span aria-hidden="true">/</span>')}</nav>`;
  const script = '<script src="/js/skins.js?v=2" defer></script>';

  // ---------- Hub ----------
  const heroOrder = lang => [...heroSlugs].sort((a, b) => heroName(heroBySlug[a], lang).localeCompare(heroName(heroBySlug[b], lang), lang === 'en' ? 'en' : 'ru'));
  const hubBody = lang => {
    const en = lang === 'en';
    const t = (ru, english) => en ? english : ru;
    const roleButtons = [['', t('Все', 'All'), null], ...Object.entries(ROLE).map(([key, [ru, english, icon]]) => [key, en ? english : ru, icon])]
      .map(([key, text, icon]) => `<button type="button" data-skin-role="${key}" aria-pressed="${key === ''}">${icon ? `<img src="/images/mlbb/filters/${icon}.webp" width="20" height="20" alt="">` : ''}<span>${text}</span></button>`).join('');
    return `<div class="skins-hub" data-skins-hub data-lang="${lang}">
      <div class="atlas-tools skins-tools" hidden>
        <label class="atlas-search"><span class="arena-sr">${t('Найти героя или скин', 'Find a hero or a skin')}</span><i class="fas fa-search" aria-hidden="true"></i><input type="search" id="skin-query" autocomplete="off" enterkeyhint="search" placeholder="${t('Герой или скин', 'Hero or skin')}"></label>
        <fieldset class="atlas-choice skins-roles"><legend class="arena-sr">${t('Роль', 'Role')}</legend><div>${roleButtons}</div></fieldset>
      </div>
      <p class="arena-sr" role="status" id="skin-status"></p>
      <section class="skins-block" id="new" data-skins-new><h2>${t('Новые скины', 'New skins')}</h2><div class="rail"><!--expected-->${newest.slice(0, 12).map((skin, i) => card(skin, lang, { hero: true, eager: i < 4 })).join('')}</div></section>
      <!--series-->
      <section class="skins-block" id="heroes"><h2 data-heroes-title>${t('Герои', 'Heroes')}</h2><div class="hero-gallery">${heroOrder(lang).map(slug => heroCard(slug, lang)).join('')}</div></section>
      <section class="skins-block" id="found" data-skins-found hidden><h2>${t('Скины', 'Skins')}</h2><div class="skin-grid" data-skins-results></div><button type="button" class="skins-more" data-skins-more hidden>${t('Показать ещё', 'Show more')}</button></section>
      <div class="skins-empty" id="skin-empty" hidden><p>${t('Ничего не нашлось. Проверьте название или сбросьте фильтр.', 'Nothing found. Check the spelling or clear the filter.')}</p><button type="button" data-skin-reset>${t('Сбросить', 'Clear')}</button></div>
    </div>
    ${script}`;
  };
  const hubHead = lang => {
    const en = lang === 'en';
    const h1 = en ? 'MLBB skins' : 'Скины MLBB';
    return { h1, html: `<header class="arena-mast"><div><h1>${h1}</h1><p>${en ? `${num(total, 'en')} skins of ${heroSlugs.length} heroes · prices and how to get them` : `${num(total, 'ru')} ${plural(total, ['облик', 'облика', 'обликов'])} у ${heroSlugs.length} героев · цены и как получить`}</p></div></header>` };
  };
  const hubFaq = lang => {
    const en = lang === 'en';
    const top = Object.entries(byHero).sort((a, b) => b[1].length - a[1].length).slice(0, 3);
    const latest = newest.slice(0, 3);
    return [
      [en ? 'How many skins are there in MLBB?' : 'Сколько скинов в MLBB?', en ? `${num(total, 'en')} skins of ${heroSlugs.length} heroes, not counting default looks and recolours. The most have ${top.map(([slug, list]) => `${heroBySlug[slug].en} (${list.length})`).join(', ')}.` : `${num(total, 'ru')} ${plural(total, ['облик', 'облика', 'обликов'])} у ${heroSlugs.length} героев без стандартных обликов и перекрасок. Больше всего у ${top.map(([slug, list]) => `${gen(heroBySlug[slug])} (${list.length})`).join(', ')}.`],
      [en ? 'What are the newest skins?' : 'Какие скины вышли последними?', en ? `${latest.map(skin => `${skin.en} for ${skin.hero.en}`).join(', ')}.` : `${latest.map(skin => `«${skin.ru}» на ${cases[skin.hero.slug]?.[0] || skin.hero.ru}`).join(', ')}.`],
      [en ? 'How are skin classes ordered?' : 'Чем отличаются классы скинов?', en ? 'From the simplest to the rarest: Common, Exceptional, Deluxe, Exquisite, Grand and Supreme. Higher classes change more: model, skill effects, sounds, voice-over and showcase animation.' : 'От простого к редкому: обычный (Common), исключительный (Exceptional), делюкс (Deluxe), изысканный (Exquisite), грандиозный (Grand) и высший (Supreme). Чем выше класс, тем больше меняется: модель, эффекты и звуки навыков, озвучка, анимация показа.']
    ];
  };
  const hub = { file: 'skins/index.html', kind: 'skin', layout: 'landing', published: PUBLISHED, updated: data.updated, ruOnly: true, crumb: ['/skins/', 'Скины', 'Skins'],
    ogImage: newest[0].artSrc || newest[0].cardSrc,
    itemList: lang => heroOrder(lang).map(slug => ({ name: lang === 'en' ? `${heroBySlug[slug].en} skins` : `Скины ${gen(heroBySlug[slug])}`, url: `/skins/${slug}.html` })),
    ru: [`Скины MLBB: все ${num(total, 'ru')} обликов героев, цены и как получить | MLBB Boost`, `Все скины Mobile Legends по героям: ${num(total, 'ru')} обликов с артами, классом, ценой в алмазах, датой выхода и способом получения. Поиск по названию на русском и английском, фильтр по ролям.`, hubBody('ru'), hubFaq('ru'), hubHead('ru')],
    en: [`MLBB skins: all ${num(total, 'en')} hero skins, prices and how to get them | MLBB Boost`, `Every Mobile Legends skin by hero: ${num(total, 'en')} skins with art, class, diamond price, release date and how to get each one. Search by name and filter by role.`, hubBody('en'), hubFaq('en'), hubHead('en')] };

  // ---------- Hero pages ----------
  const heroPages = heroSlugs.map(slug => {
    const hero = heroBySlug[slug];
    const skins = byHero[slug];
    const baseSkin = (data.heroes[slug] || []).find(skin => skin.base && skin.art);
    const lead = baseSkin ? { artSrc: `/images/skins/art/${slug}/${baseSkin.slug}.webp`, cardSrc: '', en: baseSkin.en, ru: '', base: true } : (skins.find(skin => skin.artSrc) || skins[0]);
    const forSale = skins.filter(skin => skin.availability === 'Available' && (skin.price.dm || skin.price.mc));
    const head = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const h1 = en ? `${hero.en} skins` : `Скины ${gen(hero)}`;
      const art = lead.artSrc
        ? `<img src="${lead.artSrc}" width="1280" height="720" alt="${esc(lead.base ? (en ? `${hero.en}, default look` : `${hero.ru} в стандартном облике`) : (en ? `${hero.en} — ${lead.en} skin art` : `${hero.ru} в облике «${lead.ru}»`))}" fetchpriority="high">`
        : `<img src="${lead.cardSrc}" width="240" height="390" alt="" fetchpriority="high">`;
      const html = `${crumbs(lang, [[`/skins/`, t('Скины', 'Skins')], [null, heroName(hero, lang)]])}
        <header class="skin-mast${lead.artSrc ? '' : ' skin-mast--card'}">
          <div class="skin-mast__art">${art}</div>
          <div class="skin-mast__copy">
            <h1>${esc(h1)}</h1>
            <dl class="mast-stats">
              <div><dt>${t('Скинов', 'Skins')}</dt><dd>${skins.length}</dd></div>
              <div><dt>${t('Можно купить', 'In the shop')}</dt><dd>${forSale.length || t('нет', 'none')}</dd></div>
              <div class="mast-stats__latest"><dt>${t('Последний', 'Latest')}</dt><dd><a href="${skins[0].url}">${esc(soft(skinName(skins[0], lang)))}</a>${skins[0].release ? `<small>${releaseText(skins[0], lang, true)}</small>` : ''}</dd></div>
            </dl>
            <a class="mast-btn" href="/heroes/${slug}.html"><img src="/images/heroes/${slug}.webp" width="40" height="40" alt="">${t('Профиль героя', 'Hero profile')}<span aria-hidden="true">→</span></a>
          </div>
        </header>`;
      return { h1, html };
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      // Tier chips only when the hero has skins of several classes; they filter the grid in place.
      const tiers = Object.keys(SKIN_TIERS).filter(key => skins.some(skin => skin.tier === key)).sort((a, b) => SKIN_TIERS[b].order - SKIN_TIERS[a].order);
      const filter = tiers.length > 1 && skins.length > 6 ? `<div class="atlas-choice skin-tierbar" hidden><div role="group" aria-label="${t('Класс скина', 'Skin class')}"><button type="button" data-skin-tier="" aria-pressed="true">${t('Все', 'All')}</button>${tiers.map(key => `<button type="button" data-skin-tier="${key}" aria-pressed="false" style="--tier:${SKIN_TIERS[key].color}"><i class="tier-dot" aria-hidden="true"></i>${en ? key : SKIN_TIERS[key].ru}</button>`).join('')}</div></div>` : '';
      return `<section class="skins-block" id="all"><h2 class="arena-sr">${t('Все скины', 'All skins')}</h2>${filter}<div class="skin-grid">${skins.map((skin, i) => card(skin, lang, { eager: i < 2 }).replace('<a class="scard', `<a data-tier="${skin.tier}" class="scard`)).join('')}</div></section>
        ${cta(lang, hero)}
        ${script}`;
    };
    const faq = lang => {
      const en = lang === 'en';
      const shop = skins.filter(skin => skin.availability === 'Available' && skin.price.dm);
      const top = [...skins].filter(skin => skin.tierInfo).sort((a, b) => b.tierInfo.order - a.tierInfo.order)[0];
      const rows = [[en ? `How many skins does ${hero.en} have?` : `Сколько скинов у ${gen(hero)}?`, en ? `${skins.length} ${skinWord(skins.length, 'en')}, the default look not counted. The newest is ${skins[0].en}${skins[0].release ? ` (${releaseText(skins[0], 'en')})` : ''}.` : `${skins.length} ${skinWord(skins.length, 'ru')} без стандартного облика. Последний — «${skins[0].ru}» (${skins[0].en})${skins[0].release ? `, ${releaseText(skins[0], 'ru')}` : ''}.`]];
      if (shop.length) rows.push([en ? `Which ${hero.en} skins can you buy now?` : `Какие скины ${gen(hero)} можно купить сейчас?`, en ? `${shop.map(skin => `${skin.en} (${num(skin.price.dm, 'en')} diamonds)`).join(', ')}. The other skins were limited and come back only in events.` : `${shop.map(skin => `«${skin.ru}» (${num(skin.price.dm, 'ru')} ${plural(Number(skin.price.dm), ['алмаз', 'алмаза', 'алмазов'])})`).join(', ')}. Остальные облики ограниченные и возвращаются только в событиях.`]);
      if (top) rows.push([en ? `What is the rarest ${hero.en} skin?` : `Какой самый редкий скин ${gen(hero)}?`, en ? `${top.en}, ${top.tier} class${top.series ? `, ${seriesName(top, 'en')} series` : ''}. ${howTo(top, 'en')}` : `«${top.ru}» (${top.en}), класс ${top.tierInfo.ru.toLowerCase()}${top.series ? `, серия «${seriesName(top, 'ru')}»` : ''}. ${howTo(top, 'ru')}`]);
      return rows;
    };
    const meta = lang => {
      const en = lang === 'en';
      const listed = skins.slice(0, 3).map(skin => en ? skin.en : `${skin.ru} (${skin.en})`).join(', ');
      return en
        ? [`${hero.en} skins MLBB: all ${skins.length} ${skinWord(skins.length, 'en')}, prices and how to get | MLBB Boost`, `Every ${hero.en} skin in Mobile Legends: ${listed}${skins.length > 3 ? ' and more' : ''}. Class, diamond price, release date and how to get each skin.`]
        : [`Скины ${gen(hero)} MLBB: все ${skins.length} ${skinWord(skins.length, 'ru')}, цены и как получить | MLBB Boost`, `Все скины ${gen(hero)} (${hero.en}) в Mobile Legends: ${listed}${skins.length > 3 ? ' и другие' : ''}. Класс, цена в алмазах, дата выхода и как получить каждый облик.`];
    };
    const lang = l => [...meta(l), body(l), faq(l), head(l)];
    return { file: `skins/${slug}.html`, kind: 'skin', layout: 'landing', published: PUBLISHED, updated: data.updated, noLlms: true, ruOnly: true,
      crumb: ['/skins/', 'Скины', 'Skins'], ogImage: lead.artSrc || lead.cardSrc,
      itemList: l => skins.map(skin => ({ name: l === 'en' ? skin.en : skin.ru, url: skin.url })),
      ru: lang('ru'), en: lang('en') };
  });

  // ---------- Skin pages ----------
  const bySeries = {};
  for (const skin of all) if (skin.series) (bySeries[skin.series.key] ||= []).push(skin);
  const skinPages = all.map(skin => {
    const hero = skin.hero;
    const siblings = byHero[hero.slug];
    const sameSeries = skin.series ? (bySeries[skin.series.key] || []).filter(other => other !== skin).sort((a, b) => b.sortKey.localeCompare(a.sortKey)).slice(0, 8) : [];
    const head = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const h1 = skinName(skin, lang);
      const alt = en ? `${hero.en} in the ${skin.en} skin` : `${hero.ru} в облике «${skin.ru}»`;
      const art = skin.artSrc
        ? `<button type="button" class="skin-art" data-zoom="${skin.artSrc}" aria-label="${t('Открыть арт во весь экран', 'Open the art full screen')}"><img src="${skin.artSrc}" width="1280" height="720" alt="${esc(alt)}" fetchpriority="high"><span class="skin-art__zoom" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`
        : `<button type="button" class="skin-art skin-art--card" data-zoom="${skin.cardSrc}" aria-label="${t('Открыть арт крупно', 'Open the art larger')}"><img src="${skin.cardSrc}" width="240" height="390" alt="${esc(alt)}" fetchpriority="high"></button>`;
      const tags = [
        skin.tierInfo ? `<span class="sheet__tag tier-tag"${tierStyle(skin)}><i class="tier-dot" aria-hidden="true"></i>${tierName(skin, lang)}${en ? '' : ` <small lang="en">${skin.tier}</small>`}</span>` : '',
        skin.series ? (SERIES_LINK(skin.series) ? `<a class="sheet__tag" href="${SERIES_LINK(skin.series)}">${esc(seriesName(skin, lang))}</a>` : `<span class="sheet__tag">${esc(seriesName(skin, lang))}</span>`) : '',
        skin.availability ? `<span class="sheet__tag">${skin.availability === 'Available' ? t('В продаже', 'In the shop') : t('Ограниченный', 'Limited')}</span>` : ''
      ].join('');
      const price = priceShort(skin, lang);
      const facts = [
        [t('Как получить', 'How to get'), howTo(skin, lang)],
        price ? [t('Цена', 'Price'), price] : null,
        skin.release ? [t('Вышел', 'Released'), releaseText(skin, lang)] : null
      ].filter(Boolean);
      const html = `${crumbs(lang, [[`/skins/`, t('Скины', 'Skins')], [`/skins/${hero.slug}.html`, heroName(hero, lang)], [null, h1]])}
        <header class="skin-hero${skin.artSrc ? '' : ' skin-hero--card'}">
          ${art}
          <div class="skin-hero__copy">
            <a class="skin-hero__who" href="/skins/${hero.slug}.html"><img src="/images/heroes/${hero.slug}.webp" width="40" height="40" alt="">${t(`Скин ${gen(hero)}`, `${hero.en} skin`)}</a>
            <h1>${esc(h1)}</h1>
            ${en || skin.ru === skin.en ? '' : `<p class="skin-hero__en" lang="en">${esc(skin.en)}</p>`}
            <p class="sheet__tags">${tags}</p>
            <dl class="skin-facts">${facts.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${esc(dd)}</dd></div>`).join('')}</dl>
            <a class="mast-btn" href="/heroes/${hero.slug}.html"><img src="/images/heroes/${hero.slug}.webp" width="40" height="40" alt="">${esc(t(`${hero.ru}: сборка и контрпики`, `${hero.en} build and counters`))}<span aria-hidden="true">→</span></a>
          </div>
        </header>`;
      return { h1, html };
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const blocks = [];
      const order = Object.keys(FEATURES);
      const features = [...new Set([...skin.features].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(feature => FEATURES[feature]?.[en ? 1 : 0]).filter(Boolean))];
      if (features.length) blocks.push(`<section class="skins-block" id="changes"><h2>${t('Что меняет облик', 'What the skin changes')}</h2><ul class="skin-features">${features.map(text => `<li>${esc(text)}</li>`).join('')}</ul></section>`);
      if (skin.painted.length) blocks.push(`<section class="skins-block" id="painted"><h2>${t('Перекраски', 'Painted versions')}</h2><p class="skins-note">${t('Тот же облик в других цветах. Перекраска открывается, только если у вас уже есть сам облик.', 'The same skin in other colours. A painted version needs the skin itself.')}</p><ul class="skin-painted">${skin.painted.map(row => `<li><b>${esc(en ? row.en : (names[row.en] || row.en))}</b>${!en && names[row.en] ? ` <small lang="en">${esc(row.en)}</small>` : ''}${row.price?.other ? `<span>${esc(otherText(row.price.other, lang) || row.price.other)}</span>` : row.price?.dm ? `<span>${esc(priceParts(row.price, lang).join(', '))}</span>` : ''}</li>`).join('')}</ul></section>`);
      if (siblings.length > 1) blocks.push(`<section class="skins-block" id="hero-skins"><h2>${t(`Все скины ${gen(hero)}`, `All ${hero.en} skins`)} <a class="skins-block__more" href="/skins/${hero.slug}.html">${siblings.length}</a></h2><div class="rail">${siblings.map(other => card(other, lang, { current: other === skin })).join('')}</div></section>`);
      if (sameSeries.length) blocks.push(`<section class="skins-block" id="series"><h2>${t(`Серия «${seriesName(skin, 'ru')}»`, `${seriesName(skin, 'en')} series`)}</h2><div class="rail">${sameSeries.map(other => card(other, lang, { hero: true })).join('')}</div></section>`);
      return `${blocks.join('')}
        ${cta(lang, hero)}
        <dialog class="skin-zoom" data-skin-zoom aria-label="${esc(skinName(skin, lang))}"><button type="button" class="skin-zoom__close" data-zoom-close aria-label="${t('Закрыть', 'Close')}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button><img alt="${esc(en ? `${hero.en} — ${skin.en}` : `${hero.ru} — «${skin.ru}»`)}" decoding="async"></dialog>
        ${script}`;
    };
    const faq = lang => {
      const en = lang === 'en';
      const rows = [[en ? `How to get the ${skin.en} skin for ${hero.en}?` : `Как получить скин «${skin.ru}» на ${cases[hero.slug]?.[0] || hero.ru}?`, howTo(skin, lang)]];
      if (skin.release) rows.push([en ? `When was ${skin.en} released?` : `Когда вышел скин «${skin.ru}»?`, en ? `${releaseText(skin, 'en')}.` : `${releaseText(skin, 'ru').replace(/^./, c => c.toUpperCase())}.`]);
      if (skin.tierInfo) rows.push([en ? `What class is ${skin.en}?` : `Какой класс у скина «${skin.ru}»?`, en ? `${skin.tier}${skin.series ? `, ${seriesName(skin, 'en')} series` : ''}.` : `${skin.tierInfo.ru} (${skin.tier})${skin.series ? `, серия «${seriesName(skin, 'ru')}»` : ''}.`]);
      return rows;
    };
    const meta = lang => {
      const en = lang === 'en';
      const how = howTo(skin, lang);
      const short = how.length > 120 ? how.slice(0, how.indexOf('.', 60) + 1 || 120) : how;
      const ruTitle = skin.ru === skin.en ? `${skin.en} — скин ${gen(hero)} в MLBB | MLBB Boost` : `${skin.ru} (${skin.en}) — скин ${gen(hero)} в MLBB | MLBB Boost`;
      return en
        ? [`${skin.en} ${hero.en} skin MLBB: price and how to get | MLBB Boost`, `${hero.en} ${skin.en} skin in Mobile Legends${skin.tierInfo ? `: ${skin.tier} class` : ''}${skin.series ? `, ${seriesName(skin, 'en')} series` : ''}${skin.release ? `, released ${/^\d/.test(releaseText(skin, 'en')) ? 'on' : 'in'} ${releaseText(skin, 'en')}` : ''}. ${short}`]
        : [ruTitle, `Скин ${gen(hero)} «${skin.ru}» (${skin.en}) в Mobile Legends${skin.tierInfo ? `: класс ${skin.tierInfo.ru.toLowerCase()}` : ''}${skin.series ? `, серия «${seriesName(skin, 'ru')}»` : ''}${skin.release ? `, ${releasedRu(skin)}` : ''}. ${short}`];
    };
    const lang = l => [...meta(l), body(l), faq(l), head(l)];
    return { file: `skins/${hero.slug}/${skin.slug}.html`, kind: 'skin', layout: 'landing', published: PUBLISHED, updated: data.updated, noLlms: true, ruOnly: true,
      crumb: ['/skins/', 'Скины', 'Skins'], crumbs: [['/skins/', 'Скины', 'Skins'], [`/skins/${hero.slug}.html`, `Скины ${gen(hero)}`, `${hero.en} skins`]],
      ogImage: skin.artSrc || skin.cardSrc, ru: lang('ru'), en: lang('en') };
  });

  const seriesUrl = slug => `/skins/${slug}.html`;
  // ---------- Series pages (/skins/collector.html …) and the "how to get skins" guide ----------
  // One page per series people search for: every skin of the series by month with the card art, how the series is
  // obtained, what it costs, and the next one when leaks name it (marked "expected", it disappears once the skin is out).
  // The Aspirants carry the "event" kind in the shared series table; their page groups them by label.
  for (const skin of all) if (skin.series?.key === 'The Aspirants') skin.series = { ...skin.series, kind: 'aspirants' };
  const expected = (seriesConfig?.expected || []).filter(item => heroBySlug[item.hero] && !all.some(skin => skin.hero.slug === item.hero && skin.series?.kind === item.series && String(skin.release || '') >= item.month));
  const ofKind = kind => all.filter(skin => skin.series?.kind === kind).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  const monthLabel = (skin, lang) => {
    const [y, m] = String(skin.release || '').split('-').map(Number);
    if (!y) return lang === 'en' ? 'date unknown' : 'дата неизвестна';
    return m ? (lang === 'en' ? `${MONTHS_EN[m - 1]} ${y}` : `${MONTHS_RU_NOM[m - 1]} ${y}`) : String(y);
  };
  const monthPrep = skin => { const [y, m] = String(skin.release || '').split('-').map(Number); return m ? `${MONTHS_RU_PREP[m - 1]} ${y}` : `${y} году`; };
  const seriesCard = (skin, lang) => `<a class="scard" href="${skin.url}"${tierStyle(skin)}><span class="scard__img"><img src="${skin.cardSrc}" width="240" height="390" alt="" loading="lazy" decoding="async"></span><span class="scard__name">${esc(soft(skinName(skin, lang)))}</span><span class="scard__meta">${esc(heroName(skin.hero, lang))} · ${esc(monthLabel(skin, lang))}</span></a>`;
  const expectedCard = (item, lang) => {
    const hero = heroBySlug[item.hero];
    return `<div class="scard scard--expected"><span class="scard__img"><img src="/images/heroes/art/${hero.slug}.webp" width="240" height="390" alt="" loading="lazy" decoding="async"><span class="scard__flag">${lang === 'en' ? 'Expected' : 'Ожидается'}</span></span><span class="scard__name">${esc(soft(lang === 'en' ? item.en : item.ru))}</span><span class="scard__meta">${esc(heroName(hero, lang))} · ${esc(monthLabel({ release: item.month }, lang))}</span></div>`;
  };
  const byYear = (list, lang) => {
    const yearOf = skin => String(skin.release || '').slice(0, 4) || '—';
    return [...new Set(list.map(yearOf))].map(year => {
      const items = list.filter(skin => yearOf(skin) === year);
      return `<section class="series-year"><h3>${year === '—' ? (lang === 'en' ? 'Date unknown' : 'Без даты') : year} <span>${items.length}</span></h3><div class="skin-grid">${items.map(skin => seriesCard(skin, lang)).join('')}</div></section>`;
    }).join('');
  };
  const roleCount = (list, lang) => Object.entries(list.reduce((acc, skin) => { const role = skin.hero.roles[0]; acc[role] = (acc[role] || 0) + 1; return acc; }, {}))
    .sort((a, b) => b[1] - a[1]).map(([role, n]) => `${(lang === 'en' ? ROLE[role][1] : ROLE[role][0]).toLowerCase()} — ${n}`).join(', ');
  const repeatHeroes = list => Object.entries(list.reduce((acc, skin) => { acc[skin.hero.slug] = (acc[skin.hero.slug] || 0) + 1; return acc; }, {})).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);
  const latestOf = list => list.find(skin => skin.release) || list[0];
  const accOf = hero => cases[hero.slug]?.[0] || hero.ru;
  const ZODIAC = { Aries: ['Овен', '21 марта — 19 апреля', [321, 419]], Taurus: ['Телец', '20 апреля — 20 мая', [420, 520]], Gemini: ['Близнецы', '21 мая — 20 июня', [521, 620]], Cancer: ['Рак', '21 июня — 22 июля', [621, 722]], Leo: ['Лев', '23 июля — 22 августа', [723, 822]], Virgo: ['Дева', '23 августа — 22 сентября', [823, 922]], Libra: ['Весы', '23 сентября — 22 октября', [923, 1022]], Scorpio: ['Скорпион', '23 октября — 21 ноября', [1023, 1121]], Sagittarius: ['Стрелец', '22 ноября — 21 декабря', [1122, 1221]], Capricorn: ['Козерог', '22 декабря — 19 января', [1222, 119]], Aquarius: ['Водолей', '20 января — 18 февраля', [120, 218]], Pisces: ['Рыбы', '19 февраля — 20 марта', [219, 320]] };
  const signOf = skin => Object.keys(ZODIAC).find(sign => skin.en.startsWith(sign));
  const SERIES_PAGES = [
    {
      slug: 'collector', kind: 'collector', ru: 'Коллекционные скины', en: 'Collector skins', label: ['Коллекционные', 'Collector'],
      lead: (list, lang) => lang === 'en'
        ? `${list.length} Collector skins, a new one every month. The latest is ${latestOf(list).en} for ${latestOf(list).hero.en} (${monthLabel(latestOf(list), 'en')}).`
        : `${list.length} ${plural(list.length, ['облик', 'облика', 'обликов'])}, новый выходит каждый месяц. Последний — «${latestOf(list).ru}» на ${accOf(latestOf(list).hero)} (${monthLabel(latestOf(list), 'ru')}).`,
      how: lang => lang === 'en' ? [
        ['Where it drops', 'The top prize of the Exquisite Collection draw (formerly Grand Collection). The event runs for the whole month and brings a new Collector skin each month.'],
        ['What it costs', 'Draws are paid with diamonds. A skin usually takes 2,500–3,500 diamonds; with the daily half-price draw and the spending tasks it comes to under 2,000.'],
        ['Discounts', 'The first single draw of the day is 50% off, the first 10x draw of the event is 30% off. Free draws come from the diamond spending tasks, the StarLight pass of the month included.'],
        ['Missed it', 'Collector skins are limited: after their month they come back only in later collection events.']
      ] : [
        ['Где выпадает', 'Главный приз розыгрыша «Изысканная коллекция» (Exquisite Collection, раньше Grand Collection). Событие идёт весь месяц, и каждый месяц в нём новый облик.'],
        ['Сколько стоит', 'Попытки покупаются за алмазы. Обычно облик обходится в 2 500–3 500 алмазов. Если каждый день брать попытку за полцены и выполнять задания на трату алмазов, выходит меньше 2 000.'],
        ['Скидки', 'Первая одиночная попытка за день — со скидкой 50%, первая серия из десяти за событие — со скидкой 30%. Бесплатные попытки дают за задания на трату алмазов, в том числе за звёздный пропуск месяца.'],
        ['Если пропустили', 'Коллекционные облики ограниченные: после своего месяца они возвращаются только в следующих коллекционных событиях.']
      ],
      faq: (list, lang) => {
        const next = expected.find(item => item.series === 'collector');
        const latest = latestOf(list);
        const repeat = repeatHeroes(list).slice(0, 4);
        return lang === 'en' ? [
          ['What is the next Collector skin in MLBB?', next ? `Leaks name ${next.en} for ${heroBySlug[next.hero].en} in ${monthLabel({ release: next.month }, 'en')}. MOONTON has not announced it yet.` : `MOONTON shows the next Collector skin at the start of the month; the latest is ${latest.en} for ${latest.hero.en}.`],
          ['How much does a Collector skin cost?', 'Usually 2,500–3,500 diamonds in the Exquisite Collection draw, under 2,000 with the daily half-price draw and spending tasks.'],
          ['How many Collector skins are there?', `${list.length}. By role: ${roleCount(list, 'en')}.${repeat.length ? ` More than one: ${repeat.map(([slug, n]) => `${heroBySlug[slug].en} (${n})`).join(', ')}.` : ''}`]
        ] : [
          ['Какой следующий коллекционный скин в MLBB?', next ? `По утечкам — «${next.ru}» (${next.en}) на ${accOf(heroBySlug[next.hero])}, ${monthLabel({ release: next.month }, 'ru')}. Официально MOONTON его ещё не объявила.` : `Новый коллекционный облик показывают в начале месяца. Последний — «${latest.ru}» на ${accOf(latest.hero)}.`],
          ['Сколько стоит выбить коллекционный скин?', 'Обычно 2 500–3 500 алмазов в розыгрыше «Изысканная коллекция». Со скидкой 50% на первую попытку дня и заданиями на трату алмазов — меньше 2 000.'],
          ['Сколько всего коллекционных скинов?', `${list.length}. По ролям: ${roleCount(list, 'ru')}.${repeat.length ? ` Больше одного у ${repeat.map(([slug, n]) => `${gen(heroBySlug[slug])} (${n})`).join(', ')}.` : ''}`],
          [`Какой коллектор вышел в ${monthPrep(latest)}?`, `«${latest.ru}» (${latest.en}) на ${accOf(latest.hero)}.`]
        ];
      }
    },
    {
      slug: 'legend', kind: 'legend', ru: 'Легендарные скины', en: 'Legend skins', label: ['Легендарные', 'Legend'],
      lead: (list, lang) => {
        const wheel = list.filter(skin => skin.price.mc);
        return lang === 'en' ? `${list.length} Legend skins, the top class of the game (Supreme). ${wheel.length} of them are exchanged in the Magic Wheel.` : `${list.length} ${plural(list.length, ['облик', 'облика', 'обликов'])} высшего класса (Supreme), самые дорогие в игре. ${wheel.length} из них меняют в Магическом колесе.`;
      },
      how: lang => {
        const wheel = ofKind('legend').filter(skin => skin.price.mc);
        const limited = ofKind('legend').filter(skin => !skin.price.mc);
        const cost = wheel[0]?.price.mc || 200;
        return lang === 'en' ? [
          ['Where to get', `The Magic Wheel: every draw gives Magic Crystals, and a Legend skin is exchanged for ${cost} of them.`],
          ['In the wheel', `${wheel.map(skin => `${skin.hero.en} (${skin.en})`).join(', ')}.`],
          ['Event only', `${limited.map(skin => `${skin.hero.en} (${skin.en})`).join(', ')} came out in events and are not in the wheel.`]
        ] : [
          ['Где получить', `В Магическом колесе: каждая попытка даёт магические кристаллы, а легендарный облик меняется на ${cost} кристаллов.`],
          ['Есть в колесе', `${wheel.map(skin => `${skin.hero.ru} — «${skin.ru}»`).join(', ')}.`],
          ['Только в событиях', `${limited.map(skin => `${skin.hero.ru} — «${skin.ru}»`).join(', ')}: выходили в событиях, в колесе их нет.`]
        ];
      },
      faq: (list, lang) => {
        const wheel = list.filter(skin => skin.price.mc);
        const latest = latestOf(list);
        return lang === 'en' ? [
          ['How do you get a Legend skin in MLBB?', `Exchange ${wheel[0]?.price.mc || 200} Magic Crystals in the Magic Wheel. Crystals drop from the wheel's draws, which cost diamonds.`],
          ['How many Legend skins are there?', `${list.length}: ${list.map(skin => skin.hero.en).join(', ')}.`],
          ['What is the newest Legend skin?', `${latest.en} for ${latest.hero.en} (${monthLabel(latest, 'en')}).`]
        ] : [
          ['Как получить легендарный скин в MLBB?', `Обменять ${wheel[0]?.price.mc || 200} магических кристаллов в Магическом колесе. Кристаллы выпадают в попытках колеса, попытки покупают за алмазы.`],
          ['Сколько легендарных скинов в MLBB?', `${list.length}: ${list.map(skin => skin.hero.ru).join(', ')}.`],
          ['Какой легендарный скин вышел последним?', `«${latest.ru}» на ${accOf(latest.hero)} (${monthLabel(latest, 'ru')}).`]
        ];
      }
    },
    {
      slug: 'aspirants', kind: 'aspirants', ru: 'Скины «Аспиранты»', en: 'The Aspirants skins', label: ['Аспиранты', 'The Aspirants'],
      lead: (list, lang) => {
        const latest = list.filter(skin => skin.release === latestOf(list).release);
        return lang === 'en' ? `${list.length} skins of The Aspirants, an anime-style event series. The latest pair: ${latest.map(skin => `${skin.hero.en} (${skin.en})`).join(' and ')}.` : `${list.length} ${plural(list.length, ['облик', 'облика', 'обликов'])} серии The Aspirants в стиле аниме. Последние — ${latest.map(skin => `${skin.hero.ru} («${skin.ru}»)`).join(' и ')}.`;
      },
      how: lang => {
        const releases = [...new Set(ofKind('aspirants').map(skin => String(skin.release).slice(0, 7)))];
        return lang === 'en' ? [
          ['How to get', 'Each Aspirants release is a separate limited event with its own draw paid with diamonds. The skins are Grand class: new model, effects, voice-over and showcase.'],
          ['Releases', `${releases.length}: ${releases.map(month => monthLabel({ release: month }, 'en')).join(', ')}.`],
          ['After the event', 'The skins leave the game shop and come back only in later Aspirants events.']
        ] : [
          ['Как получить', 'Каждый выпуск «Аспирантов» — отдельное ограниченное событие со своим розыгрышем за алмазы. Облики класса Grand: новая модель, эффекты, озвучка и анимация показа.'],
          ['Выпуски', `${releases.length}: ${releases.map(month => monthLabel({ release: month }, 'ru')).join(', ')}.`],
          ['После события', 'Облики уходят из магазина и возвращаются только в следующих событиях «Аспирантов».']
        ];
      },
      faq: (list, lang) => {
        const latest = list.filter(skin => skin.release === latestOf(list).release);
        const selena = list.find(skin => skin.hero.slug === 'selena');
        return lang === 'en' ? [
          ['Which heroes have Aspirants skins?', `${list.map(skin => skin.hero.en).join(', ')}.`],
          ['What are the newest Aspirants skins?', `${latest.map(skin => `${skin.en} for ${skin.hero.en}`).join(' and ')} (${monthLabel(latest[0], 'en')}).`]
        ] : [
          ['У каких героев есть скины «Аспиранты»?', `${list.map(skin => skin.hero.ru).join(', ')}.`],
          ['Какие скины «Аспиранты» вышли последними?', `${latest.map(skin => `«${skin.ru}» на ${accOf(skin.hero)}`).join(' и ')} (${monthLabel(latest[0], 'ru')}).`],
          ...(selena ? [['Как называется скин Селены из «Аспирантов»?', `«${selena.ru}» (${selena.en}), ${monthLabel(selena, 'ru')}.`]] : [])
        ];
      }
    },
    {
      slug: 'zodiac', kind: 'zodiac', ru: 'Скины «Зодиак»', en: 'Zodiac skins', label: ['Зодиак', 'Zodiac'],
      lead: (list, lang) => lang === 'en' ? `${list.length} Zodiac skins, one for each sign (Gemini has two). They return in the Zodiac Summon by the sign of the month.` : `${list.length} ${plural(list.length, ['облик', 'облика', 'обликов'])}: по одному на знак, у Близнецов два. Возвращаются в розыгрыше «Зодиак» по знаку месяца.`,
      how: lang => lang === 'en' ? [
        ['How the draw works', 'One draw costs 20 diamonds or 20 Crystals of Aurora and gives 1–5 Star Power. 100 Star Power guarantee the skin of the current sign.'],
        ['What it costs', 'Usually 1,200–2,000 diamonds from zero Star Power.'],
        ['Which skin is in the draw', 'The draw follows the zodiac sign of the month, so each skin returns about once a year.']
      ] : [
        ['Как работает розыгрыш', 'Одна попытка стоит 20 алмазов или 20 кристаллов авроры и даёт от 1 до 5 очков силы звёзд. 100 очков гарантируют облик текущего знака.'],
        ['Сколько стоит', 'Обычно 1 200–2 000 алмазов, если копить с нуля.'],
        ['Какой облик в розыгрыше', 'Розыгрыш меняется по знаку зодиака месяца, поэтому каждый облик возвращается примерно раз в год.']
      ],
      table: lang => {
        const rows = Object.entries(ZODIAC).map(([sign, [ru, dates]]) => {
          const skins = ofKind('zodiac').filter(skin => signOf(skin) === sign);
          return `<tr><th scope="row">${lang === 'en' ? sign : ru}</th>${lang === 'en' ? '' : `<td>${dates}</td>`}<td>${skins.map(skin => `<a href="${skin.url}">${esc(heroName(skin.hero, lang))}</a>`).join(', ') || '—'}</td></tr>`;
        }).join('');
        return `<div class="series-table-wrap"><table class="series-table"><thead><tr><th scope="col">${lang === 'en' ? 'Sign' : 'Знак'}</th>${lang === 'en' ? '' : '<th scope="col">Даты знака</th>'}<th scope="col">${lang === 'en' ? 'Hero' : 'Герой'}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
      },
      faq: (list, lang) => {
        const now = new Date(Date.parse(String(data.updated || '2026-11-30').slice(0, 10)));
        const md = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
        const current = Object.keys(ZODIAC).find(sign => { const [a, b] = ZODIAC[sign][2]; return a <= b ? md >= a && md <= b : md >= a || md <= b; });
        const skins = list.filter(skin => signOf(skin) === current);
        return lang === 'en' ? [
          ['How does the Zodiac Summon work?', 'A draw costs 20 diamonds and gives 1–5 Star Power; 100 Star Power guarantee the skin of the current sign.'],
          ['Which heroes have Zodiac skins?', `${list.map(skin => `${skin.hero.en} (${skin.en})`).join(', ')}.`]
        ] : [
          ['Как работает розыгрыш «Зодиак»?', 'Попытка стоит 20 алмазов и даёт от 1 до 5 очков силы звёзд, 100 очков гарантируют облик текущего знака. Обычно на облик уходит 1 200–2 000 алмазов.'],
          ['Какой знак зодиака сейчас в MLBB?', `${ZODIAC[current][0]} (${ZODIAC[current][1]})${skins.length ? `: облик ${skins.map(skin => `«${skin.ru}» на ${accOf(skin.hero)}`).join(' и ')}` : ''}. Какой облик стоит в розыгрыше сегодня, видно в самой игре.`],
          ['У каких героев есть скины «Зодиак»?', `${list.map(skin => `${skin.hero.ru} («${skin.ru}»)`).join(', ')}.`]
        ];
      }
    }
  ];
  const seriesPages = SERIES_PAGES.map(page => {
    const list = ofKind(page.kind);
    const next = expected.filter(item => item.series === page.kind);
    const lead = list.find(skin => skin.artSrc) || list[0];
    const head = lang => {
      const en = lang === 'en';
      const h1 = `${en ? page.en : page.ru} MLBB`;
      const latest = latestOf(list);
      const stat = (dt, dd) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`;
      return { h1, html: `<header class="arena-mast series-mast"><div><h1>${h1}</h1><p>${esc(page.lead(list, lang))}</p>
        <dl class="series-stats">${stat(en ? 'Skins' : 'Обликов', list.length)}${stat(en ? 'Latest' : 'Последний', `<a href="${latest.url}">${esc(heroName(latest.hero, lang))}</a> · ${esc(monthLabel(latest, lang))}`)}${next.length ? stat(en ? 'Expected' : 'Ожидается', `${esc(heroName(heroBySlug[next[0].hero], lang))} · ${esc(monthLabel({ release: next[0].month }, lang))}`) : ''}</dl></div></header>` };
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const how = `<section class="skins-block" id="how"><h2>${t('Как получить', 'How to get')}</h2><dl class="series-how">${page.how(lang).map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${esc(dd)}</dd></div>`).join('')}</dl></section>`;
      const upcoming = next.length ? `<section class="skins-block" id="next"><h2>${t('Следующий', 'Next')}</h2><p class="skins-note">${t('По утечкам, MOONTON его ещё не объявила.', 'From leaks, not announced by MOONTON yet.')}</p><div class="skin-grid skin-grid--next">${next.map(item => expectedCard(item, lang)).join('')}</div></section>` : '';
      const table = page.table ? `<section class="skins-block" id="signs"><h2>${t('Знаки и герои', 'Signs and heroes')}</h2>${page.table(lang)}</section>` : '';
      const others = SERIES_PAGES.filter(other => other !== page).map(other => `<a href="${seriesUrl(other.slug)}">${en ? other.label[1] : other.label[0]}</a>`).join('');
      return `${upcoming}<section class="skins-block" id="all"><h2>${t('Все облики по годам', 'All skins by year')}</h2>${byYear(list, lang)}</section>${table}${how}
        <nav class="series-nav" aria-label="${t('Другие серии', 'Other series')}"><span>${t('Другие серии', 'Other series')}</span>${others}<a href="/news/mlbb-starlight/">${t('Звёздный участник', 'StarLight')}</a><a href="/skins/how-to-get.html">${t('Как получить скины', 'How to get skins')}</a></nav>
        ${cta(lang)}
        ${script}`;
    };
    const meta = lang => {
      const latest = latestOf(list);
      return lang === 'en'
        ? [`MLBB ${page.en}: all ${list.length} by month, price${next.length ? ' and the next one' : ' and how to get'} | MLBB Boost`, `Every Mobile Legends ${page.label[1]} skin with art and release month, how to get one and what it costs${next.length ? ', plus the expected next skin' : ''}. Latest: ${latest.en} for ${latest.hero.en}.`]
        : [`${page.ru} MLBB: все ${list.length} по месяцам, цена${next.length ? ' и следующий' : ' и как получить'} | MLBB Boost`, `${page.ru} Mobile Legends: все ${list.length} ${plural(list.length, ['облик', 'облика', 'обликов'])} с артами и месяцем выхода, как получить и сколько стоит${next.length ? ', какой выйдет следующим' : ''}. Последний — «${latest.ru}» на ${accOf(latest.hero)}.`];
    };
    const lang = l => [...meta(l), body(l), page.faq(list, l), head(l)];
    return { file: `skins/${page.slug}.html`, kind: 'skin', layout: 'landing', published: '2026-11-30', updated: data.updated, ruOnly: true,
      crumb: ['/skins/', 'Скины', 'Skins'], crumbs: [['/skins/', 'Скины', 'Skins']], ogImage: lead?.artSrc || lead?.cardSrc,
      itemList: l => list.map(skin => ({ name: l === 'en' ? `${skin.hero.en} — ${skin.en}` : `${skin.hero.ru} — ${skin.ru}`, url: skin.url })),
      ru: lang('ru'), en: lang('en') };
  });
  // The "how to get skins" guide: prices by class from the catalogue, the free ways, gifting and sharing.
  const shopPrices = Object.fromEntries(Object.keys(SKIN_TIERS).map(tier => {
    const prices = all.filter(skin => skin.tier === tier && skin.availability === 'Available' && skin.price.dm && !skin.price.mc).map(skin => Number(skin.price.dm));
    const counts = prices.reduce((acc, price) => { acc[price] = (acc[price] || 0) + 1; return acc; }, {});
    const usual = Object.entries(counts).filter(([, n]) => n >= Math.max(3, prices.length * 0.08)).map(([price]) => Number(price)).sort((a, b) => a - b);
    return [tier, { count: prices.length, usual }];
  }));
  const seasonSkins = all.filter(skin => skin.series?.kind === 'season');
  const legendWheel = ofKind('legend').filter(skin => skin.price.mc);
  const howToGuide = (() => {
    const priceRow = (tier, lang) => {
      const info = SKIN_TIERS[tier];
      const shop = shopPrices[tier];
      const en = lang === 'en';
      const how = {
        Common: shop.usual.length ? (en ? `${shop.usual.map(p => num(p, 'en')).join(' or ')} diamonds in the shop` : `${shop.usual.map(p => num(p, 'ru')).join(' или ')} алмазов в магазине`) : '',
        Exceptional: shop.usual.length ? (en ? `${shop.usual.map(p => num(p, 'en')).join(' or ')} diamonds in the shop` : `${shop.usual.map(p => num(p, 'ru')).join(' или ')} алмазов в магазине`) : '',
        Deluxe: shop.usual.length ? (en ? `${shop.usual.map(p => num(p, 'en')).join(' or ')} diamonds in the shop; Zodiac skins from the Zodiac Summon` : `${shop.usual.map(p => num(p, 'ru')).join(' или ')} алмазов в магазине; «Зодиак» — в своём розыгрыше`) : '',
        Exquisite: en ? 'Collector skins: Exquisite Collection draw, usually 2,500–3,500 diamonds' : 'Коллекционные: розыгрыш «Изысканная коллекция», обычно 2 500–3 500 алмазов',
        Grand: en ? 'Event draws: The Aspirants, collaborations, anniversaries' : 'Розыгрыши событий: «Аспиранты», коллаборации, годовщины',
        Supreme: en ? `Legend skins: ${legendWheel[0]?.price.mc || 200} Magic Crystals in the Magic Wheel` : `Легендарные: ${legendWheel[0]?.price.mc || 200} магических кристаллов в Магическом колесе`
      }[tier];
      const n = all.filter(skin => skin.tier === tier).length;
      return `<tr style="--tier:${info.color}"><th scope="row"><i class="tier-dot" aria-hidden="true"></i>${en ? tier : `${info.ru} <small lang="en">${tier}</small>`}</th><td>${n}</td><td>${esc(how)}</td></tr>`;
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const table = `<div class="series-table-wrap"><table class="series-table"><thead><tr><th scope="col">${t('Класс', 'Class')}</th><th scope="col">${t('Обликов', 'Skins')}</th><th scope="col">${t('Где взять и сколько стоит', 'Where and what it costs')}</th></tr></thead><tbody>${Object.keys(SKIN_TIERS).map(tier => priceRow(tier, lang)).join('')}</tbody></table></div>`;
      const series = SERIES_PAGES.map(page => { const list = ofKind(page.kind); const top = list.find(skin => skin.cardSrc); return `<a class="series-tile" href="${seriesUrl(page.slug)}"><img src="${top.cardSrc}" width="240" height="390" alt="" loading="lazy" decoding="async"><span><b>${en ? page.label[1] : page.label[0]}</b><small>${list.length} ${skinWord(list.length, lang)}</small></span></a>`; }).join('');
      const free = en ? [
        ['Ranked season rewards', `Each ranked season gives a skin for reaching the required rank: ${seasonSkins.length} such skins so far.`],
        ['Events', 'Many events give a skin for tasks or logins: anniversaries, collaborations, returning-player events.'],
        ['Free draws', 'Collector and other draws give free attempts for daily logins and spending tasks.']
      ] : [
        ['Награды за сезон', `Каждый рейтинговый сезон даёт облик за нужный ранг — таких уже ${seasonSkins.length}.`],
        ['События', 'Многие события дают облик за задания или ежедневный вход: годовщины, коллаборации, события для вернувшихся игроков.'],
        ['Бесплатные попытки', 'В коллекционных и других розыгрышах есть бесплатные попытки за вход и задания на трату алмазов.']
      ];
      const share = en ? [
        ['Gift a skin', 'Shop → the gift icon at the top → pick a skin and a friend. Paid with diamonds; you can gift only to friends, following someone is not enough.'],
        ['Share for a match', 'In the returning-friends event you can let a friend use your skins: link accounts by an invitation code and press "Share Skin". It works in Classic, Ranked and Brawl, up to 15 times a week with up to 2 friends.']
      ] : [
        ['Подарить скин', 'Магазин → значок подарка вверху → выберите облик и друга. Оплата алмазами, дарить можно только друзьям: подписки недостаточно.'],
        ['Поделиться на матч', 'В событии для вернувшихся друзей можно дать другу свои облики: свяжите аккаунты кодом приглашения и нажмите «Поделиться обликом». Работает в обычных, рейтинговых матчах и «Бравле», до 15 раз в неделю и с двумя друзьями.']
      ];
      const dl = rows => `<dl class="series-how">${rows.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${esc(dd)}</dd></div>`).join('')}</dl>`;
      return `<section class="skins-block" id="prices"><h2>${t('Сколько стоят скины', 'What skins cost')}</h2>${table}</section>
        <section class="skins-block" id="free"><h2>${t('Как получить скин бесплатно', 'How to get a skin for free')}</h2>${dl(free)}</section>
        <section class="skins-block" id="share"><h2>${t('Как подарить или поделиться скином', 'How to gift or share a skin')}</h2>${dl(share)}</section>
        <section class="skins-block" id="series"><h2>${t('Серии скинов', 'Skin series')}</h2><div class="series-tiles">${series}<a class="series-tile" href="/news/mlbb-starlight/"><img src="${ofKind('starlight')[0]?.cardSrc || ''}" width="240" height="390" alt="" loading="lazy" decoding="async"><span><b>${t('Звёздный участник', 'StarLight')}</b><small>${ofKind('starlight').length} ${skinWord(ofKind('starlight').length, lang)}</small></span></a></div></section>
        ${cta(lang)}
        ${script}`;
    };
    const head = lang => {
      const en = lang === 'en';
      const h1 = en ? 'How to get skins in MLBB' : 'Как получить скины в MLBB';
      return { h1, html: `<header class="arena-mast series-mast"><div><h1>${h1}</h1><p>${en ? 'Prices by class, free skins, gifting and sharing.' : 'Цены по классам, бесплатные облики, как подарить и поделиться.'}</p></div></header>` };
    };
    const faq = lang => {
      const en = lang === 'en';
      const top = Object.keys(SKIN_TIERS).at(-1);
      return en ? [
        ['How much does a skin cost in MLBB?', `In the shop: Common ${shopPrices.Common.usual.map(p => num(p, 'en')).join(' or ')} diamonds, Exceptional ${shopPrices.Exceptional.usual.map(p => num(p, 'en')).join(' or ')}, Deluxe ${shopPrices.Deluxe.usual.map(p => num(p, 'en')).join(' or ')}. Collector, Legend and event skins come from draws.`],
        ['What is the most expensive skin in MLBB?', `Legend skins (${SKIN_TIERS[top] ? top : 'Supreme'} class): ${legendWheel[0]?.price.mc || 200} Magic Crystals from the Magic Wheel each.`],
        ['Can you gift a skin to a friend?', 'Yes: Shop → gift icon → skin and friend, paid with diamonds. Only friends can receive gifts.']
      ] : [
        ['Сколько стоит скин в MLBB?', `В магазине: обычный — ${shopPrices.Common.usual.map(p => num(p, 'ru')).join(' или ')} алмазов, исключительный — ${shopPrices.Exceptional.usual.map(p => num(p, 'ru')).join(' или ')}, делюкс — ${shopPrices.Deluxe.usual.map(p => num(p, 'ru')).join(' или ')}. Коллекционные, легендарные и облики событий получают в розыгрышах.`],
        ['Какой самый дорогой скин в MLBB?', `Легендарные, класс Supreme: каждый стоит ${legendWheel[0]?.price.mc || 200} магических кристаллов из Магического колеса.`],
        ['Можно ли подарить скин другу в MLBB?', 'Да: Магазин → значок подарка → облик и друг, оплата алмазами. Подарок получит только тот, кто у вас в друзьях.'],
        ['Как поделиться скином в MLBB?', 'В событии для вернувшихся друзей: аккаунты связывают кодом приглашения, после этого друг может играть в ваших обликах в обычных и рейтинговых матчах и «Бравле», до 15 раз в неделю.']
      ];
    };
    const meta = lang => lang === 'en'
      ? ['How to get skins in MLBB: free, prices and gifting | MLBB Boost', 'How to get Mobile Legends skins: shop prices by class, free skins from seasons and events, how to gift a skin and share it with a friend, the most expensive skins.']
      : ['Как получить скины в MLBB: бесплатно, цены и как подарить | MLBB Boost', 'Как получить скины в Mobile Legends: цены в магазине по классам, бесплатные облики за сезон и события, как подарить скин и поделиться с другом, самые дорогие скины.'];
    const lang = l => [...meta(l), body(l), faq(l), head(l)];
    return { file: 'skins/how-to-get.html', kind: 'skin', layout: 'landing', published: '2026-11-30', updated: data.updated, ruOnly: true,
      crumb: ['/skins/', 'Скины', 'Skins'], crumbs: [['/skins/', 'Скины', 'Skins']], ogImage: legendWheel[0]?.artSrc || undefined, ru: lang('ru'), en: lang('en') };
  })();

  // The hub gets the series tiles and the expected skins (placeholders in hubBody: the series are built after the hub).
  const seriesTiles = lang => {
    const en = lang === 'en';
    const tile = (href, src, name, count) => `<a class="series-tile" href="${href}"><img src="${src}" width="240" height="390" alt="" loading="lazy" decoding="async"><span><b>${name}</b><small>${count}</small></span></a>`;
    const tiles = SERIES_PAGES.map(page => { const list = ofKind(page.kind); return tile(seriesUrl(page.slug), list.find(skin => skin.cardSrc).cardSrc, en ? page.label[1] : page.label[0], `${list.length} ${skinWord(list.length, lang)}`); });
    const starlight = ofKind('starlight');
    if (starlight.length) tiles.push(tile('/news/mlbb-starlight/', starlight[0].cardSrc, en ? 'StarLight' : 'Звёздный участник', `${starlight.length} ${skinWord(starlight.length, lang)}`));
    return `<section class="skins-block" id="series"><h2>${en ? 'Series' : 'Серии'} <a class="skins-block__more" href="/skins/how-to-get.html">${en ? 'How to get skins' : 'Как получить скины'}</a></h2><div class="series-tiles">${tiles.join('')}</div></section>`;
  };
  for (const lang of ['ru', 'en']) hub[lang][2] = hub[lang][2].replace('<!--series-->', seriesTiles(lang)).replace('<!--expected-->', expected.map(item => expectedCard(item, lang)).join(''));

  // The search index for the hub: hero, skin names in both languages, class and picture. Loaded on the first search.
  const index = all.map(skin => [skin.hero.slug, skin.slug, skin.ru, skin.en, skin.tier, String(skin.release || '').slice(0, 4), skin.hero.roles.join(' '), skin.series ? `${skin.series.ru} ${skin.series.en || skin.series.key}` : '']);
  return { guides: [hub, ...seriesPages, howToGuide, ...heroPages, ...skinPages], index, byHero, total, tiers: SKIN_TIERS, card };
}
