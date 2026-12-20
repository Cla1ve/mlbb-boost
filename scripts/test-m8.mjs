// The Liquipedia wikitext parser behind the M8 block: scores, winners, dates, bracket rounds and team identity.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { renderM8, m8EventLd } from './m8-page.mjs';
import { m8Guides } from './m8-section.mjs';
import { validateM8, totalMatches, participants, parseMatch, parseDate, matchlists, brackets, canonicalize } from './m8-data.mjs';

assert.deepEqual(parseDate('January 3, 2027 - 13:00{{abbr/TRT}}'), { day: '2027-01-03', at: '2027-01-03T13:00:00+03:00' });
assert.deepEqual(parseDate('December 17, 2026 - 13:10 {{Abbr/ICT}}'), { day: '2026-12-17', at: '2026-12-17T13:10:00+07:00' });

const bo5 = `{{Match|bestof=5
 |opponent1={{TeamOpponent|alter ego}}|opponent2={{TeamOpponent|srg.og}}
 |date=January 18, 2027 - 14:30{{abbr/TRT}}
 |map1={{Map|winner=1|length=18:06|vod=https://www.youtube.com/watch?v=x|t1h1=esme|t1h2=ling|t1h3=yve|t1h4=claude|t1h5=grock|t2h1=fanny|t2h2=lylia|t2h3=moskov|t2h4=hilda|t2h5=kalea}}|map2={{Map|winner=2}}|map3={{Map|winner=1}}|map4={{Map|winner=1}}|map5={{Map|finished=skip}}}}`;
const played = parseMatch(bo5);
assert.deepEqual({ ...played, games: undefined }, { bo: 5, a: 'alter ego', b: 'srg.og', score: [3, 1], winner: 1, at: '2027-01-18T14:30:00+03:00', day: '2027-01-18', games: undefined });
assert.equal(played.games.length, 4);
assert.deepEqual(played.games[0], { w: 1, len: '18:06', picks: [['esme', 'ling', 'yve', 'claude', 'grock'], ['fanny', 'lylia', 'moskov', 'hilda', 'kalea']], vod: 'https://www.youtube.com/watch?v=x' });
const waiting = parseMatch('{{Match|bestof=1|opponent1={{TeamOpponent|}}|opponent2={{TeamOpponent|tbd}}|date=December 18, 2026 - 14:10{{Abbr/ICT}}}}');
assert.equal(waiting.winner, 0);
assert.equal(waiting.a + waiting.b, '');

const list = matchlists(`====High (2-0)====
{{Matchlist|id=M8SWISSR30|title=Round 3|M2={{Match|bestof=1|opponent1={{TeamOpponent|b}}|opponent2={{TeamOpponent|c}}}}|M1={{Match|bestof=3|opponent1={{TeamOpponent|a}}|opponent2={{TeamOpponent|d}}}}}}`);
assert.equal(list[0].record, '2-0');
assert.deepEqual(list[0].matches.map(m => m.id), ['M8SWISSR30-M1', 'M8SWISSR30-M2']);

const bracket = brackets(`{{Bracket|Bracket/4-1Q|id=M8WILDCARD|R1M1={{Match|bestof=5}}|R1M2={{Match|bestof=5}}|R2M1={{Match|bestof=5}}}}`)[0];
assert.deepEqual(bracket.rounds.map(r => [r.round, r.matches.length]), [['sf', 2], ['final', 1]]);

const data = {
  teams: { 'srg.og': { name: 'Selangor Red Giants' }, 'selangor red giants': { name: 'Selangor Red Giants' } },
  wildcard: { groups: [], bracket: null }, knockout: null,
  swiss: { teams: ['srg.og', 'selangor red giants'], rounds: [{ matches: [{ a: 'srg.og', b: '' }] }] }
};
canonicalize(data);
assert.deepEqual(data.swiss.teams, ['selangor red giants']);
assert.equal(data.swiss.rounds[0].matches[0].a, 'selangor red giants');

// Parsing incomplete source fields must not produce midnight UTC or a phantom result.
assert.deepEqual(parseDate('January 3, 2027'), { day: '2027-01-03', at: null });
assert.deepEqual(parseDate('2027-01-03 - 9:05 {{Abbr/TRT}}'), { day: '2027-01-03', at: '2027-01-03T09:05:00+03:00' });
for (const suffix of [' - 13:00', ' - 13:00{{Abbr/XYZ}}', ' - 25:00{{Abbr/TRT}}']) {
  assert.deepEqual(parseDate('January 3, 2027' + suffix), { day: '2027-01-03', at: null });
}
assert.equal(parseDate('February 29, 2027'), null);
assert.equal(parseMatch('{{Match|bestof=3|opponent1={{TeamOpponent|a|score=0}}|opponent2={{TeamOpponent|b|score=0}}|map1={{Map|winner=2}}}}').score[1], 1);
const qualified = participants('=== Swiss Stage ===\n{{Opponent|a|qualification={{Qualification|page=MPL}}}}\n=== Wild Card ===\n{{Opponent|b|qualification={{Qualification|placement=2}}}}\n== Results ==');
assert.equal(qualified.swiss[0].route, 'MPL');
assert.equal(qualified.wildcard[0].place, 2);

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const snapshot = JSON.parse(read('content/m8.json'));
const teamsData = JSON.parse(read('content/esports/teams.json'));
const client = read('js/m8.js');
validateM8(snapshot);
assert.equal(totalMatches(snapshot), 70);
for (const [change, error] of [
  [d => { d.knockout = null; }, /knockout/],
  [d => { d.swiss.rounds[0].matches.pop(); }, /Swiss rounds/],
  [d => { d.wildcard.groups[0].matches[0].winner = 0; }, /lost result/],
  [d => { d.wildcard.groups[0].matches[0].score = [2, 0]; }, /invalid score/],
  [d => { d.swiss.rounds[0].matches[0].day = null; }, /invalid date/]
]) {
  const damaged = structuredClone(snapshot);
  change(damaged);
  assert.throws(() => validateM8(damaged, snapshot), error);
}

// Replay the interval after the Wild Card even after the feed has moved on.
const pause = structuredClone(snapshot);
for (const r of [...pause.swiss.rounds, ...pause.knockout.rounds]) {
  for (const m of r.matches) {
    m.winner = 0;
    m.score = null;
    delete m.games;
    if (r.round === 1) { m.day = '2027-01-03'; m.at = null; }
    else { m.a = ''; m.b = ''; }
  }
}
function simulate(html, now, hash = '') {
  const { document } = parseHTML('<html><body>' + html + '</body></html>');
  const get = selector => document.querySelector(selector);
  get('[data-m8-dialog]').showModal = () => {};
  runInNewContext(client, {
    document, location: { hash }, setInterval() {},
    Date: class extends Date { static now() { return Date.parse(now); } }
  });
  return get;
}
const [hub, ...pages] = m8Guides({ m8: pause, teamsData, heroes: [] });
assert.equal(pages.length, 23);
for (const lang of ['ru', 'en']) {
  const html = hub[lang][2];
  const get = simulate(html, '2026-12-20T13:00:00Z');
  assert.equal(get('#m8-tab-wildcard').dataset.state, 'done');
  assert.equal(get('#m8-tab-swiss').getAttribute('aria-selected'), 'true');
  assert.equal(get('#m8-tab-swiss').dataset.state, 'soon');
  assert.match(get('[data-m8-headline]').textContent, /3 (января|January)/);
  assert.equal(get('.m8-next__list').children.length, 3);
  assert.equal(get('.m8-next__list button').dataset.day, '2027-01-03');
  get('.m8-next__list button').click();
  assert.match(get('.md-when').textContent, /3 (января|January)/);
  assert.equal(get('.md-cal'), null);
  const groupB = get('.m8-grid2').children[1].querySelectorAll('tbody tr');
  assert.match(groupB[2].textContent, /Leon Esports TH/);
  assert.equal(groupB[2].dataset.state, 'playoff');
  assert.match(groupB[3].textContent, /DianFengYaoGuai/);
  assert.equal(groupB[3].dataset.state, 'out');
  assert.equal(pages.filter(p => /Выбыла из турнира|Eliminated/.test(p[lang][4].html)).length, 7);
  assert.equal(pages.filter(p => /3 января|January 3/.test(p[lang][2])).length, 16);
  const yandex = pages.find(p => p.file === 'm8/team-yandex.html');
  assert.match(JSON.stringify(yandex[lang][3]), /Team Falcons/);
  assert.match(JSON.stringify(yandex[lang][3]), /время уточняется|time TBA/);
  assert.equal(simulate(html, '2027-01-03T11:00:00Z', '#m8-wildcard')('#m8-wildcard').hidden, false);
  assert.equal(simulate(html, '2027-01-10T21:05:00Z')('#m8-tab-swiss').dataset.state, 'pending');
  assert.equal(simulate(html, '2027-01-21T11:00:00Z')('.m8-next__list button').dataset.match, pause.knockout.rounds.at(-1).matches[0].id);
}

// Once exact hours arrive, the first Swiss match must get a countdown again.
const timed = structuredClone(pause);
const firstRound = timed.swiss.rounds.find(r => r.round === 1).matches;
firstRound.forEach((m, i) => { m.at = `2027-01-03T${12 + i}:00:00+03:00`; });
const timedHtml = renderM8(timed, 'ru');
const before = simulate(timedHtml, '2027-01-03T08:30:00Z');
assert.equal(before('#m8-tab-swiss').dataset.state, 'today');
assert.match(before('[data-m8-headline]').textContent, /через 30 мин/);
assert.equal(before('.m8-next__list button').dataset.match, firstRound[0].id);
assert.equal(simulate(timedHtml, '2027-01-03T09:05:00Z')('#m8-tab-swiss').dataset.state, 'live');
const event = m8EventLd(timed, 'ru', '/m8/');
assert.equal(event.endDate, timed.end);
assert.ok(event.location.some(v => v.name === 'ESA Arena'));

// A team waiting for a draw has not lost its place after playing a single Swiss match.
const game = firstRound.find(m => [m.a, m.b].includes('team yandex'));
game.winner = 1;
game.score = [1, 0];
const waitingTeam = m8Guides({ m8: timed, teamsData, heroes: [] }).find(p => p.file === 'm8/team-yandex.html');
assert.match(waitingTeam.ru[4].html, /Swiss-стадия/);
assert.match(JSON.stringify(waitingTeam.ru[3]), /Следующий матч пока не объявлен/);

const ended = structuredClone(timed);
for (const r of [...ended.swiss.rounds, ...ended.knockout.rounds]) {
  for (const m of r.matches) {
    m.a ||= 'team yandex';
    m.b ||= 'team spirit';
    m.winner = 1;
    m.score = [(m.bo + 1) / 2, 0];
  }
}
const after = simulate(renderM8(ended, 'en'), '2027-01-23T16:00:00Z');
assert.equal(after('#m8-tab-final').dataset.state, 'done');
assert.equal(after('#m8-tab-final').getAttribute('aria-selected'), 'true');
assert.match(after('[data-m8-headline]').textContent, /M8 champion: Team Yandex/);
assert.equal(after('[data-m8-next]').hidden, true);

console.log('M8: parser, feed validation, stage states, standings, match dates and team pages passed (RU/EN).');
