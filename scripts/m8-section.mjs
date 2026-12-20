// The M8 section: /m8/ (schedule, bracket, results, CIS teams, meta, FAQ) and one page per team (/m8/<team>.html:
// roster, heroes by lane, M8 matches, titles, links). Data: content/m8.json (scripts/m8-data.mjs, every 30 minutes during
// the event) and content/esports/teams.json (scripts/esports-teams.mjs, daily). Built by site-build.mjs as kind "esports".
import { renderM8, heroResolver, m8EventLd } from './m8-page.mjs';

const esc = text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MONTHS = { ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };

const CIS = new Set(['team spirit', 'aurevia team', 'team yandex']);
// How Russian speakers write the names in search ("тим спирит млбб").
const RU_ALIAS = { 'team spirit': 'Тим Спирит', 'team yandex': 'Тим Яндекс', 'aurevia team': 'Ауревия', 'natus vincere': 'НАВИ', 'team falcons': 'Фалконс', 'team falcons ph': 'Фалконс', 'aurora gaming': 'Аврора', 'aurora gaming ph': 'Аврора' };
const REGION = { cis: ['СНГ', 'CIS'], 'southeast asia': ['Юго-Восточная Азия', 'Southeast Asia'], sea: ['Юго-Восточная Азия', 'Southeast Asia'], 'east asia': ['Восточная Азия', 'East Asia'], 'south america': ['Южная Америка', 'South America'], 'north america': ['Северная Америка', 'North America'], europe: ['Европа', 'Europe'], mena: ['Ближний Восток и Северная Африка', 'MENA'] };
const ROUTES = {
  'MPL/Indonesia/Season_18': 'MPL Indonesia S18', 'MPL/Philippines/Season_18': 'MPL Philippines S18', 'MPL/Malaysia/Season_18': 'MPL Malaysia S18',
  'MCT/2026/Southeast_Asia': 'MCT SEA', 'MCT/2026/East_Asia/Split_2': 'MCT East Asia', 'MCT/2026/Americas/Split_2': 'MCT Americas',
  'MLBB_Continental_Championships/Season_8': 'MCC S8', 'MTC_Turkiye_Championship/Season_8': 'MTC Türkiye S8', 'MPL/MENA/Season_10': 'MPL MENA S10',
  'MLBB Super League/Thailand/Season 2': 'MSL Thailand S2'
};
// Lane order of a draft on Liquipedia (EXP, Jungle, Mid, Gold, Roam) and the roster positions.
const SLOTS = [['exp', 'Опыт', 'EXP', 'Линия опыта', 'EXP Lane'], ['jungle', 'Лес', 'Jungle', 'Лес', 'Jungle'], ['mid', 'Мид', 'Mid', 'Средняя линия', 'Mid Lane'], ['gold', 'Золото', 'Gold', 'Линия золота', 'Gold Lane'], ['roam', 'Роум', 'Roam', 'Роум', 'Roam']];
const POSITION_SLOT = { 'exp lane': 0, jungler: 1, middle: 2, 'gold lane': 3, roamer: 4 };
const POSITION = { 'exp lane': ['Линия опыта', 'EXP Lane'], jungler: ['Лес', 'Jungle'], middle: ['Мид', 'Mid'], 'gold lane': ['Линия золота', 'Gold Lane'], roamer: ['Роум', 'Roam'], flex: ['Замена', 'Flex'], coach: ['Тренер', 'Coach'], analyst: ['Аналитик', 'Analyst'] };
const PLACE = place => { const n = Number(String(place).match(/\d+/)?.[0]); return n || 0; };

export function m8Guides({ m8, teamsData, heroes, proMeta = null, cases = {} }) {
  if (!m8 || !teamsData) return [];
  const resolve = heroResolver(heroes);
  const bySlug = Object.fromEntries(heroes.map(hero => [hero.slug, hero]));
  const teams = teamsData.teams;
  const keyOf = name => String(name || '').toLowerCase();
  const teamUrl = key => teams[key] ? `/m8/${teams[key].slug}.html` : '';
  const accOf = hero => cases[hero.slug]?.[0] || hero.ru;
  const country = (code, lang) => { try { return code ? new Intl.DisplayNames([lang], { type: 'region' }).of(code) : ''; } catch { return ''; } };
  const region = (team, lang) => REGION[String(team.region || '').toLowerCase()]?.[lang === 'en' ? 1 : 0] || team.region || '';
  const routeName = route => ROUTES[route] || String(route || '').replace(/_/g, ' ').split('/').slice(0, 2).join(' ');
  const placeText = (n, lang) => n === 1 ? (lang === 'en' ? 'champion' : 'чемпион') : n ? (lang === 'en' ? `place ${n}` : `${n}-е место`) : '';
  const msk = iso => new Date(Date.parse(iso) + 3 * 3600e3);
  const dayText = (iso, lang) => { const d = msk(iso); return lang === 'en' ? `${MONTHS.en[d.getUTCMonth()]} ${d.getUTCDate()}` : `${d.getUTCDate()} ${MONTHS.ru[d.getUTCMonth()]}`; };
  const clock = iso => msk(iso).toISOString().slice(11, 16);
  const monthYear = (date, lang) => { const [y, m] = String(date).split('-').map(Number); return m ? (lang === 'en' ? `${MONTHS.en[m - 1]} ${y}` : `${MONTHS.ru[m - 1]} ${y}`) : String(y || ''); };
  const logo = (team, size) => team?.logo ? `<img class="tl" src="${team.logo}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async" style="--s:${size}px">` : `<span class="tl tl--empty" style="--s:${size}px" aria-hidden="true"></span>`;
  const heroChip = (hero, lang, note = '') => `<a class="ehero" href="/heroes/${hero.slug}.html"><img src="/images/heroes/${hero.slug}.webp" width="48" height="48" alt="" loading="lazy" decoding="async"><span><b>${esc(lang === 'en' ? hero.en : hero.ru)}</b>${note ? `<small>${note}</small>` : ''}</span></a>`;
  const cta = lang => `<aside class="hero-cta esports-cta"><div><strong>${lang === 'en' ? 'How much is a boost to Immortal?' : 'Сколько стоит дойти до Бессмертного?'}</strong><span>${lang === 'en' ? 'Pick your rank now: the calculator shows the price right away.' : 'Укажите ранг сейчас — калькулятор сразу покажет цену.'}</span></div><a class="calc-btn" href="/order.html?type=standard&amp;to=immortal&amp;ts=100" data-rank-offer="m8"><img src="/images/ranks/Mythical_Immortal.webp" width="32" height="32" alt="" loading="lazy" decoding="async">${lang === 'en' ? 'Calculate price' : 'Рассчитать цену'}</a></aside>`;

  // ---------- every M8 match with its stage ----------
  const ROUND = { 'ub-qf': ['плей-офф, 1/4 финала', 'playoffs, quarterfinal'], 'ub-sf': ['плей-офф, полуфинал', 'playoffs, semifinal'], 'ub-final': ['финал верхней сетки', 'upper final'], 'lb-r1': ['нижняя сетка, 1-й раунд', 'lower bracket, round 1'], 'lb-qf': ['нижняя сетка, 2-й раунд', 'lower bracket, round 2'], 'lb-sf': ['нижняя сетка, 3-й раунд', 'lower bracket, round 3'], 'lb-final': ['финал нижней сетки', 'lower final'], 'grand-final': ['гранд-финал', 'grand final'], sf: ['Wild Card, полуфинал', 'Wild Card, semifinal'], final: ['финал Wild Card', 'Wild Card final'] };
  const allMatches = [
    ...m8.wildcard.groups.flatMap(g => g.matches.map(m => ({ m, stage: [`Wild Card, группа ${g.name}`, `Wild Card, group ${g.name}`] }))),
    ...(m8.wildcard.bracket?.rounds || []).flatMap(r => r.matches.map(m => ({ m, stage: ROUND[r.round] || [r.round, r.round] }))),
    ...m8.swiss.rounds.flatMap(r => r.matches.map(m => ({ m, stage: [`Swiss, раунд ${r.round}`, `Swiss, round ${r.round}`] }))),
    ...(m8.knockout?.rounds || []).flatMap(r => r.matches.map(m => ({ m, stage: ROUND[r.round] || [r.round, r.round] })))
  ];
  const games = allMatches.flatMap(({ m }) => (m.games || []).filter(game => game.w).map(game => ({ ...game, a: m.a, b: m.b })));
  const swissMatches = m8.swiss.rounds.flatMap(r => r.matches);
  const swissStart = swissMatches.map(m => m.at || m.day).filter(Boolean).sort()[0];
  const wildMatches = [...m8.wildcard.groups.flatMap(g => g.matches), ...(m8.wildcard.bracket?.rounds || []).flatMap(r => r.matches)];
  const wildDone = wildMatches.length > 0 && wildMatches.every(m => m.winner);
  const gf = (m8.knockout?.rounds || []).find(r => r.round === 'grand-final')?.matches[0];
  const champion = gf?.winner ? keyOf(gf.winner === 1 ? gf.a : gf.b) : '';

  // Heroes of a set of drafts: picks by slot and in total, with wins.
  const pool = drafts => {
    const total = {}, slots = SLOTS.map(() => ({}));
    for (const draft of drafts) draft.picks.forEach((name, index) => {
      const hero = resolve(name);
      if (!hero) return;
      const row = total[hero.slug] ||= { hero, n: 0, w: 0 };
      row.n++; if (draft.win) row.w++;
      if (index < 5) slots[index][hero.slug] = (slots[index][hero.slug] || 0) + 1;
    });
    const sorted = Object.values(total).sort((a, b) => b.n - a.n || b.w - a.w);
    return { total: sorted, slots: slots.map(map => Object.entries(map).sort((a, b) => b[1] - a[1]).map(([slug, n]) => ({ hero: bySlug[slug], n }))) };
  };
  const m8Drafts = key => games.flatMap(game => {
    const side = keyOf(game.a) === key ? 0 : keyOf(game.b) === key ? 1 : -1;
    return side < 0 || game.picks[side]?.length !== 5 ? [] : [{ picks: game.picks[side], win: game.w === side + 1 }];
  });
  const qualifierDrafts = team => (team.qualifier?.picks || []).map((picks, i) => ({ picks, win: Boolean(team.qualifier.won?.[i]) }));
  const record = key => {
    let w = 0, l = 0;
    for (const { m } of allMatches) {
      if (!m.winner) continue;
      if (keyOf(m.a) === key) m.winner === 1 ? w++ : l++;
      else if (keyOf(m.b) === key) m.winner === 2 ? w++ : l++;
    }
    return { w, l };
  };

  // A gap before the next draw is not elimination. Use Swiss records and knockout losses.
  const teamStatus = key => {
    const plays = m => m.a === key || m.b === key;
    const won = m => m.winner && (m.winner === 1 ? m.a : m.b) === key;
    const lost = m => m.winner && plays(m) && !won(m);
    const swiss = swissMatches.filter(plays);
    const inSwiss = swiss.length > 0 || m8.swiss.teams.includes(key) || teams[key].start === 'swiss';
    const rounds = m8.knockout?.rounds || [];
    const inPlayoffs = swiss.filter(won).length >= 3 || rounds.some(r => r.matches.some(plays));
    const eliminated = rounds.some(r => r.round.startsWith('lb-') && r.matches.some(lost));
    const out = !!(champion && champion !== key) || eliminated || swiss.filter(lost).length >= 3
      || (wildDone && !inSwiss && m8.swiss.teams.length === 16);
    const label = lang => {
      const en = lang === 'en';
      if (champion === key) return en ? 'M8 champion' : 'Чемпион M8';
      if (gf && plays(gf)) return champion ? (en ? 'Runner-up' : 'Второе место') : (en ? 'Grand final' : 'Гранд-финал');
      if (out) return en ? 'Eliminated' : 'Выбыла из турнира';
      if (inPlayoffs) return en ? 'Playoffs' : 'Плей-офф';
      if (!inSwiss) return 'Wild Card';
      if (swiss.some(m => m.winner) || !swissStart) return en ? 'Swiss stage' : 'Swiss-стадия';
      const date = dayText(swissStart, lang);
      return en ? `Swiss stage from ${date}` : `Swiss-стадия с ${date}`;
    };
    return { out, label };
  };

  // ---------- team pages ----------
  const teamKeys = Object.keys(teams);
  const teamPages = teamKeys.map(key => {
    const team = teams[key];
    const alias = RU_ALIAS[key];
    const matches = allMatches.filter(({ m }) => keyOf(m.a) === key || keyOf(m.b) === key).sort((x, y) => (Date.parse(x.m.at || x.m.day) || Infinity) - (Date.parse(y.m.at || y.m.day) || Infinity));
    const atM8 = m8Drafts(key);
    const qual = qualifierDrafts(team);
    const heroesM8 = pool(atM8), heroesQual = pool(qual);
    const usePool = atM8.length >= 3 ? heroesM8 : heroesQual;
    const poolNote = (lang) => atM8.length >= 3
      ? (lang === 'en' ? `${atM8.length} games at M8` : `${atM8.length} ${plural(atM8.length, ['игра', 'игры', 'игр'])} на M8`)
      : (lang === 'en' ? `${qual.length} games of ${routeName(team.route)}, the qualifier` : `${qual.length} ${plural(qual.length, ['игра', 'игры', 'игр'])} отбора ${routeName(team.route)}`);
    const { w, l } = record(key);
    const roster = (team.roster || []).filter(player => player.nick);
    const players = roster.filter(player => POSITION_SLOT[player.position.toLowerCase().replace(/\s*\(.*\)$/, '')] !== undefined);
    const { out, label: status } = teamStatus(key);
    const next = matches.find(({ m }) => !m.winner);
    const titles = (team.achievements || []).filter(row => PLACE(row.place) === 1);
    const name = team.name;
    const head = lang => {
      const en = lang === 'en';
      const facts = [
        [en ? 'At M8' : 'На M8', esc(status(lang))],
        [en ? 'Qualified' : 'Путь на M8', esc(`${routeName(team.route)}${team.place ? `, ${placeText(team.place, lang)}` : ''}`)],
        ...(w + l ? [[en ? 'M8 matches' : 'Матчи на M8', `${w}–${l}`]] : []),
        ...(titles.length ? [[en ? 'Titles' : 'Титулов', String(titles.length)]] : [])
      ];
      const sub = [alias && !en ? alias : '', CIS.has(key) ? (en ? 'CIS' : 'СНГ') : region(team, lang), team.location ? (en ? team.location : (countryFromName(team.location) || team.location)) : ''].filter(Boolean).join(' · ');
      return { h1: name, html: `<header class="team-head">
        <span class="team-head__logo">${logo(team, 72)}</span>
        <div><h1>${esc(name)}</h1><p class="team-head__sub">${esc(sub)}</p>
        <dl class="team-facts">${facts.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('')}</dl></div>
      </header>` };
    };
    const body = lang => {
      const en = lang === 'en';
      const t = (ru, english) => en ? english : ru;
      const blocks = [];
      if (roster.length) {
        const cards = roster.map(player => {
          const position = player.position.toLowerCase().replace(/\s*\(.*\)$/, '');
          const slot = POSITION_SLOT[position];
          const icon = slot !== undefined ? `<img src="/images/mlbb/filters/${SLOTS[slot][0]}.webp" width="22" height="22" alt="">` : '';
          const label = POSITION[position]?.[en ? 1 : 0] || player.position;
          const extra = /\((stand-in|loan)\)/i.test(player.position) ? t(' (временно)', ' (temporary)') : player.sub ? t(' (запасной)', ' (sub)') : '';
          const top = slot !== undefined && players.filter(other => POSITION_SLOT[other.position.toLowerCase().replace(/\s*\(.*\)$/, '')] === slot).length === 1 ? usePool.slots[slot].slice(0, 3) : [];
          const from = country(player.country, lang);
          return `<li class="player">
            <p class="player__role">${icon}<span>${esc(label + extra)}</span></p>
            <p class="player__nick">${esc(player.nick)}${player.captain ? ` <span class="player__cap" title="${t('Капитан', 'Captain')}">${t('капитан', 'captain')}</span>` : ''}</p>
            ${player.name || from ? `<p class="player__meta">${esc([player.name, from].filter(Boolean).join(' · '))}</p>` : ''}
            ${player.joined ? `<p class="player__meta">${t('В команде с', 'Joined')} ${esc(monthYear(player.joined, lang))}</p>` : ''}
            ${top.length ? `<p class="player__heroes">${top.map(item => `<a href="/heroes/${item.hero.slug}.html" title="${esc(en ? item.hero.en : item.hero.ru)}: ${item.n}"><img src="/images/heroes/${item.hero.slug}.webp" width="32" height="32" alt="${esc(en ? item.hero.en : item.hero.ru)}" loading="lazy" decoding="async"></a>`).join('')}</p>` : ''}
          </li>`;
        }).join('');
        blocks.push(`<section class="esports-block" id="roster"><h2>${t(`Состав ${name}`, `${name} roster`)}</h2><ul class="players" style="--n:${roster.length <= 7 ? roster.length : Math.ceil(roster.length / 2)}">${cards}</ul></section>`);
      }
      // M8 matches, or what comes first when none is known.
      const matchRows = matches.filter(({ m }) => m.a && m.b).map(({ m, stage }) => {
        const home = keyOf(m.a) === key;
        const opp = keyOf(home ? m.b : m.a);
        const oppTeam = teams[opp] || m8.teams[opp];
        const score = m.score ? (home ? `${m.score[0]}:${m.score[1]}` : `${m.score[1]}:${m.score[0]}`) : '';
        const result = m.winner ? ((m.winner === 1) === home ? 'win' : 'loss') : '';
        return `<tr${result ? ` data-result="${result}"` : ''}><td>${m.at || m.day ? `<time datetime="${m.at || m.day}">${dayText(m.at || m.day, lang)}, ${m.at ? clock(m.at) : t('время уточняется', 'time TBA')}</time>` : t('Дата уточняется', 'Date TBA')}</td><td>${esc(stage[en ? 1 : 0])}</td><td><span class="vs">${logo(oppTeam, 22)}${teams[opp] ? `<a href="${teamUrl(opp)}">${esc(oppTeam.name)}</a>` : esc(oppTeam?.name || t('Не определена', 'TBD'))}</span></td><td class="score">${score || `Bo${m.bo}`}</td></tr>`;
      }).join('');
      blocks.push(`<section class="esports-block" id="matches"><h2>${t('Матчи на M8', 'M8 matches')}</h2>${matchRows
        ? `<div class="etable-wrap"><table class="etable"><thead><tr><th scope="col">${t('Когда (МСК)', 'When (Moscow)')}</th><th scope="col">${t('Стадия', 'Stage')}</th><th scope="col">${t('Соперник', 'Opponent')}</th><th scope="col">${t('Счёт', 'Score')}</th></tr></thead><tbody>${matchRows}</tbody></table></div>`
        : `<p class="esports-note">${t('Расписание матчей уточняется.', 'Match schedule to be announced.')}</p>`}
        <p class="esports-more"><a href="/m8/#m8-stages">${t('Вся сетка и расписание M8', 'Full M8 bracket and schedule')}</a></p></section>`);
      if (usePool.total.length) {
        const lanes = SLOTS.map((slot, i) => {
          const list = usePool.slots[i].slice(0, 4);
          if (!list.length) return '';
          const who = players.filter(player => POSITION_SLOT[player.position.toLowerCase().replace(/\s*\(.*\)$/, '')] === i).map(player => player.nick);
          return `<tr><th scope="row"><img src="/images/mlbb/filters/${slot[0]}.webp" width="20" height="20" alt="">${en ? slot[4] : slot[3]}</th><td>${esc(who.join(', '))}</td><td><span class="lane-heroes">${list.map(item => `<a href="/heroes/${item.hero.slug}.html" title="${esc(en ? item.hero.en : item.hero.ru)}"><img src="/images/heroes/${item.hero.slug}.webp" width="32" height="32" alt="" loading="lazy" decoding="async"><span>${esc(en ? item.hero.en : item.hero.ru)}</span><small>${item.n}</small></a>`).join('')}</span></td></tr>`;
        }).join('');
        blocks.push(`<section class="esports-block" id="heroes"><h2>${t(`Герои ${name}`, `${name} heroes`)}</h2><p class="esports-note">${esc(poolNote(lang))}${t(', сколько раз брали', ', times picked')}</p>
          <div class="ehero-row">${usePool.total.slice(0, 6).map(row => heroChip(row.hero, lang, `${row.n} · ${Math.round(row.w / row.n * 100)}% ${t('побед', 'wins')}`)).join('')}</div>
          <div class="etable-wrap"><table class="etable etable--lanes"><thead><tr><th scope="col">${t('Линия', 'Lane')}</th><th scope="col">${t('Игрок', 'Player')}</th><th scope="col">${t('Чаще всего', 'Most picked')}</th></tr></thead><tbody>${lanes}</tbody></table></div></section>`);
      }
      if (team.achievements?.length) {
        const rows = team.achievements.slice(0, 12).map(row => `<tr${PLACE(row.place) === 1 ? ' data-result="win"' : ''}><td>${esc(row.date)}</td><td>${esc(row.tournament)}</td><td>${esc(PLACE(row.place) ? placeText(PLACE(row.place), lang) : row.place)}</td><td class="score">${esc(row.result)}</td><td>${esc(row.prize)}</td></tr>`).join('');
        blocks.push(`<section class="esports-block" id="titles"><h2>${t('Достижения', 'Achievements')}</h2><div class="etable-wrap"><table class="etable"><thead><tr><th scope="col">${t('Дата', 'Date')}</th><th scope="col">${t('Турнир', 'Tournament')}</th><th scope="col">${t('Место', 'Place')}</th><th scope="col">${t('Финал', 'Final')}</th><th scope="col">${t('Призовые', 'Prize')}</th></tr></thead><tbody>${rows}</tbody></table></div></section>`);
      }
      const links = [['website', team.website, t('Сайт', 'Website')], ['telegram', team.telegram && `https://t.me/${team.telegram.replace(/^@/, '')}`, 'Telegram'], ['youtube', team.youtube && `https://www.youtube.com/${team.youtube.startsWith('@') ? team.youtube : '@' + team.youtube}`, 'YouTube'], ['vk', team.vk && `https://vk.com/${team.vk}`, 'VK'], ['twitter', team.twitter && `https://x.com/${team.twitter}`, 'X'], ['instagram', team.instagram && `https://www.instagram.com/${team.instagram}`, 'Instagram']].filter(([, url]) => url && /^https:\/\//.test(url));
      if (links.length) blocks.push(`<section class="esports-block" id="links"><h2>${t('Где следить за командой', 'Follow the team')}</h2><p class="esports-links">${links.map(([, url, label]) => `<a href="${esc(url)}" target="_blank" rel="noopener nofollow">${label}</a>`).join('')}</p></section>`);
      const others = teamKeys.filter(other => other !== key).map(other => `<a class="team-chip" href="${teamUrl(other)}">${logo(teams[other], 24)}<span>${esc(teams[other].name)}</span></a>`).join('');
      blocks.push(`<section class="esports-block" id="teams"><h2>${t('Другие команды M8', 'Other M8 teams')}</h2><div class="team-chips">${others}</div></section>`);
      return blocks.join('') + cta(lang);
    };
    const faq = lang => {
      const en = lang === 'en';
      const main = players.filter(player => !/\(stand-in|loan\)/i.test(player.position));
      const rosterText = main.map(player => `${player.nick} (${(POSITION[player.position.toLowerCase().replace(/\s*\(.*\)$/, '')] || [player.position, player.position])[en ? 1 : 0].toLowerCase()})`).join(', ');
      const nextMatch = next ? next.m : null;
      const opp = nextMatch ? (keyOf(nextMatch.a) === key ? nextMatch.b : nextMatch.a) : '';
      const date = nextMatch?.at || nextMatch?.day;
      const opponent = teams[keyOf(opp)]?.name || m8.teams[keyOf(opp)]?.name;
      const rows = [];
      if (rosterText) rows.push([en ? `Who plays for ${name} in MLBB?` : `Кто играет в ${name} по MLBB?`, en ? `${rosterText}.` : `${rosterText}.`]);
      rows.push([en ? `When does ${name} play at M8?` : `Когда ${name} играет на M8?`, nextMatch
        ? (en
          ? `Next match${opponent ? ' against ' + opponent : ''}${date ? ' on ' + dayText(date, 'en') : ''}${nextMatch.at ? ' at ' + clock(nextMatch.at) + ' Moscow time' : ', time TBA'}.`
          : `Следующий матч${opponent ? ' против ' + opponent : ''}${date ? ' — ' + dayText(date, 'ru') : ''}${nextMatch.at ? ' в ' + clock(nextMatch.at) + ' по Москве' : ', время уточняется'}.`)
        : champion === key ? (en ? 'M8 champion.' : 'Чемпион M8.')
        : out ? (en ? `The team has finished its M8 run with ${w}–${l} in matches.` : `Команда завершила выступление на M8 со счётом матчей ${w}–${l}.`)
        : (en ? 'The next match is yet to be announced.' : 'Следующий матч пока не объявлен.')]);
      rows.push([en ? `How did ${name} qualify for M8?` : `Как ${name} попала на M8?`, en ? `${routeName(team.route)}${team.place ? `, ${placeText(team.place, 'en')}` : ''}.` : `Через ${routeName(team.route)}${team.place ? ` (${placeText(team.place, 'ru')})` : ''}.`]);
      if (titles.length) rows.push([en ? `What has ${name} won?` : `Что выигрывала ${name}?`, `${titles.slice(0, 5).map(row => `${row.tournament} (${row.date.slice(0, 4)})`).join(', ')}.`]);
      if (usePool.total.length) rows.push([en ? `Which heroes does ${name} pick most?` : `Каких героев чаще берёт ${name}?`, `${usePool.total.slice(0, 5).map(row => en ? `${row.hero.en} (${row.n})` : `${row.hero.ru} (${row.n})`).join(', ')}.`]);
      return rows;
    };
    const meta = lang => {
      const en = lang === 'en';
      const nicks = players.filter(player => !/\(stand-in|loan\)/i.test(player.position)).map(player => player.nick).slice(0, 5).join(', ');
      return en
        ? [`${name} MLBB: roster, M8 matches and results | MLBB Boost`, `${name} at M8, the Mobile Legends world championship: roster${nicks ? ` (${nicks})` : ''}, match schedule and results, most picked heroes by lane${titles.length ? ', titles' : ''}.`]
        : [`${name}${alias ? ` (${alias})` : ''} MLBB: состав, матчи на M8 и результаты | MLBB Boost`, (() => {
          // The snippet keeps the roster; the biggest title (S-tier first, then the newest) is added only while the text
          // stays short enough to show whole.
          const base = `${name} на M8 по Mobile Legends: состав${nicks ? ` (${nicks})` : ''}, расписание и результаты матчей, любимые герои по линиям`;
          const top = titles.find(row => row.tier === 'S') || titles[0];
          const title = top ? `, титул — ${top.tournament}` : '';
          return `${(base + title).length <= 175 ? base + title : base}.`;
        })()];
    };
    const ld = lang => [{ '@type': 'SportsTeam', name, alternateName: alias || undefined, sport: 'Mobile Legends: Bang Bang', url: `https://boostmlbb.ru${lang === 'en' ? '/en' : ''}/m8/${team.slug}.html`, ...(team.logo ? { logo: `https://boostmlbb.ru${team.logo}` } : {}), ...(team.location ? { location: { '@type': 'Place', name: team.location } } : {}), athlete: roster.filter(player => POSITION_SLOT[player.position.toLowerCase().replace(/\s*\(.*\)$/, '')] !== undefined).map(player => ({ '@type': 'Person', name: player.nick })), memberOf: { '@type': 'SportsOrganization', name: 'M8 World Championship' } }];
    const lang = l => [...meta(l), body(l), faq(l), head(l)];
    return { file: `m8/${team.slug}.html`, kind: 'esports', layout: 'landing', published: '2026-11-30', updated: String(m8.updated || teamsData.updated).slice(0, 10), ruOnly: true, noLlms: true,
      crumb: ['/m8/', 'M8', 'M8'], crumbs: [['/m8/', 'M8', 'M8']], back: ['/m8/', 'M8', 'M8'], ld, ru: lang('ru'), en: lang('en') };
  });

  // ---------- the hub ----------
  const metaBlock = lang => {
    const en = lang === 'en';
    const t = (ru, english) => en ? english : ru;
    // At M8: picks and bans of the event's games. Before it: the professional drafts of the last month (the tier list data).
    if (games.length >= 6) {
      const count = {};
      for (const game of games) {
        const seen = new Set();
        for (const name of [...game.picks.flat(), ...(game.bans || []).flat()]) { const hero = resolve(name); if (hero && !seen.has(hero.slug)) { seen.add(hero.slug); count[hero.slug] = (count[hero.slug] || 0) + 1; } }
      }
      const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 12);
      return `<section class="esports-block" id="m8-meta"><h2>${t('Мета M8: кого берут и банят', 'M8 meta: most picked and banned')}</h2><p class="esports-note">${t(`Доля из ${games.length} сыгранных игр, где героя взяли или забанили.`, `Share of ${games.length} games played in which the hero was picked or banned.`)}</p><div class="ehero-row">${top.map(([slug, n]) => heroChip(bySlug[slug], lang, `${Math.round(n / games.length * 100)}%`)).join('')}</div></section>`;
    }
    if (!proMeta) return '';
    const top = heroes.filter(hero => hero.pro?.presence > 0).sort((a, b) => b.pro.presence - a.pro.presence).slice(0, 12);
    return `<section class="esports-block" id="m8-meta"><h2>${t('Мета перед M8', 'The meta before M8')}</h2><p class="esports-note">${t(`Кого берут или банят профессиональные команды: доля из ${proMeta.games} турнирных игр за 30 дней.`, `Picked or banned by professional teams: share of ${proMeta.games} tournament games over 30 days.`)} <a href="/heroes/">${t('Тир-лист', 'Tier list')}</a></p><div class="ehero-row">${top.map(hero => heroChip(hero, lang, `${Math.round(hero.pro.presence)}% · ${t('тир', 'tier')} ${hero.tier}`)).join('')}</div></section>`;
  };
  const cisBlock = lang => {
    const en = lang === 'en';
    const t = (ru, english) => en ? english : ru;
    const cards = [...CIS].filter(key => teams[key]).map(key => {
      const team = teams[key];
      const roster = (team.roster || []).filter(player => POSITION_SLOT[player.position.toLowerCase().replace(/\s*\(.*\)$/, '')] !== undefined && !/\(stand-in|loan\)/i.test(player.position));
      return `<a class="cis-card" href="${teamUrl(key)}"><span class="cis-card__top">${logo(team, 48)}<span><b>${esc(team.name)}</b><small>${esc(`${routeName(team.route)}, ${placeText(team.place, lang)}`)}</small></span></span><span class="cis-card__start">${esc(teamStatus(key).label(lang))}</span><span class="cis-card__roster">${esc(roster.map(player => player.nick).join(' · '))}</span></a>`;
    }).join('');
    return cards ? `<section class="esports-block" id="m8-cis"><h2>${t('Команды СНГ на M8', 'CIS teams at M8')}</h2><div class="cis-cards">${cards}</div></section>` : '';
  };
  const hubFaq = lang => {
    const en = lang === 'en';
    const total = m8.participants.swiss.length + m8.participants.wildcard.length;
    const streams = (m8.streams?.ru || []).map(s => `${s.kind === 'youtube' ? 'YouTube' : s.kind === 'twitch' ? 'Twitch' : s.kind === 'vk' ? 'VK' : s.kind === 'tiktok' ? 'TikTok' : s.kind} ${s.handle}`).join(', ');
    return en ? [
      ['When is M8 MLBB?', `Bangkok hosted the Wild Card on December 17–20, 2026. Istanbul hosts the Swiss stage on January 3–10, 2027, playoffs on January 14–19 and the grand final on January 23.`],
      ['How many teams play at M8?', `${total}: ${m8.participants.swiss.length} start in the Swiss stage, ${m8.participants.wildcard.length} in the Wild Card.`],
      ['What is the M8 prize pool?', `$${new Intl.NumberFormat('en-US').format(m8.prize || 1000000)}.`],
      ['Which CIS teams play at M8?', 'Team Spirit qualified directly for the Swiss stage. Team Yandex and Aurevia Team won their Wild Card groups and joined Team Spirit.']
    ] : [
      ['Когда проходят матчи M8 по MLBB?', 'Wild Card прошёл 17–20 декабря 2026 года в Бангкоке. Даты матчей в Стамбуле в январе 2027 года — 3–10 января (Swiss), 14–19 января (плей-офф) и 23 января (гранд-финал).'],
      ['Где смотреть M8 на русском?', streams ? `Официальные русские трансляции: ${streams}.` : 'На официальных каналах MLBB СНГ.'],
      ['Сколько команд играет на M8?', `${total}: ${m8.participants.swiss.length} начинают со Swiss-стадии, ${m8.participants.wildcard.length} — с Wild Card.`],
      ['Какой призовой фонд у M8?', `$${new Intl.NumberFormat('ru-RU').format(m8.prize || 1000000).replace(/\s/g, ' ')}.`],
      ['Кто от СНГ играет на M8?', 'Team Spirit вышла в Swiss напрямую как чемпион MCC S8. Team Yandex и Aurevia Team выиграли свои группы Wild Card и тоже прошли в Swiss.'],
      ['Как проходит M8?', 'Wild Card: две группы по пять команд, первые места проходят сразу, вторые и третьи играют плей-офф за последнее место. Swiss: 16 команд, три победы выводят в плей-офф, три поражения выбивают. Плей-офф: 8 команд, двойное выбывание. Гранд-финал — до четырёх побед.']
    ];
  };
  const hubBody = lang => `${renderM8(m8, lang, heroes, { teamHref: key => teamUrl(keyOf(key)), pageUrl: '/m8/', ldInline: false })}
    <div class="container">${cisBlock(lang)}${metaBlock(lang)}${cta(lang)}</div>`;
  const hubHead = lang => {
    const en = lang === 'en';
    const h1 = en ? 'M8 MLBB World Championship' : 'Чемпионат мира M8 по MLBB';
    const total = m8.participants.swiss.length + m8.participants.wildcard.length;
    const sub = en ? `Bangkok and Istanbul · December 17 – January 23 · $1,000,000 · ${total} teams` : `Бангкок и Стамбул · 17 декабря — 23 января · $1 000 000 · ${total} команды`;
    return { h1, html: `<header class="arena-mast container"><div><h1>${h1}</h1><p>${sub}</p></div></header>` };
  };
  const event = lang => { const ld = m8EventLd(m8, lang, '/m8/'); return ld ? [ld] : []; };
  const hub = { file: 'm8/index.html', kind: 'esports', layout: 'landing', published: '2026-11-30', updated: String(m8.updated).slice(0, 10), ruOnly: true,
    crumb: ['/m8/', 'M8', 'M8'], ld: event, ogImage: '/images/news/m8-istanbul-world-road.jpg',
    itemList: lang => teamKeys.map(key => ({ name: teams[key].name, url: teamUrl(key) })),
    ru: ['M8 MLBB: расписание, сетка, результаты и где смотреть | MLBB Boost', 'Чемпионат мира M8 по Mobile Legends: расписание матчей по Москве, сетка Wild Card, Swiss и плей-офф, результаты, составы команд, Team Spirit, Team Yandex и Aurevia Team, где смотреть на русском.', hubBody('ru'), hubFaq('ru'), hubHead('ru')],
    en: ['M8 MLBB: schedule, bracket, results and where to watch | MLBB Boost', 'M8 Mobile Legends World Championship: match schedule, Wild Card, Swiss and playoff bracket, results, team rosters and where to watch.', hubBody('en'), hubFaq('en'), hubHead('en')] };
  return [hub, ...teamPages];
}

function plural(n, forms) { const a = n % 100, b = n % 10; return forms[a > 10 && a < 15 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2]; }
// "Russia" -> "Россия": the infobox writes countries in English.
function countryFromName(name) {
  const codes = { Russia: 'RU', Indonesia: 'ID', Philippines: 'PH', Malaysia: 'MY', Mongolia: 'MN', Brazil: 'BR', Turkey: 'TR', 'Saudi Arabia': 'SA', Thailand: 'TH', Vietnam: 'VN', China: 'CN', Mexico: 'MX', Egypt: 'EG', Cambodia: 'KH', Myanmar: 'MM', Singapore: 'SG', 'United States': 'US', Peru: 'PE', Kazakhstan: 'KZ', Ukraine: 'UA', Serbia: 'RS' };
  const code = codes[String(name).trim()];
  try { return code ? new Intl.DisplayNames(['ru'], { type: 'region' }).of(code) : ''; } catch { return ''; }
}
