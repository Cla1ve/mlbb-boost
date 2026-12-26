import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { rateHeroes, rankedDraft, heroGuides } from './hero-pages.mjs';
import { snapshot } from './tier-history.mjs';
import { balancePatches, priors, tournamentRows, tournamentYears, parseRange, m8Drafts } from './pro-meta.mjs';

const patch = { version: 'S43 (Dec 16)' };
assert.deepEqual(balancePatches([patch, { version: '2.2.23 (Dec 2)' }, { version: '2.2.23a' }, { version: '2.2.23' }]), [patch, { version: '2.2.23' }]);
assert.deepEqual(priors(patch), { base: 15, changed: 8 });
assert.deepEqual(priors({ version: '2.2.23' }), { base: 80, changed: 20 });
assert.deepEqual(tournamentYears(new Date('2026-12-17')), [2026, 2027]);
assert.deepEqual(tournamentYears(new Date('2027-01-17')), [2027, 2026]);
assert.deepEqual(parseRange('Dec 17, 2026 – Jan 23, 2027'), { start: '2026-12-17', end: '2027-01-23' });
assert.equal(tournamentRows('<tr class="table2__row--body table2__row--highlighted">a<tr class="table2__row--body">b').length, 2);

const side = n => Array.from({ length: 5 }, (_, i) => String(n + i));
const map = { picks: [side(1), side(6)], bans: [side(11), side(16)], w: 1 };
const match = { id: 'm', day: '2026-12-17', a: 'A', b: 'B', games: [map, { ...map, w: 0 }, { ...map, bans: [[], []] }] };
const group = { matches: [match] };
const event = { wildcard: { groups: [group], bracket: { rounds: [group] } }, swiss: { rounds: [{ matches: [{ ...match, id: 's' }] }] }, knockout: { rounds: [] } };
const drafts = m8Drafts(event).games;
assert.equal(drafts.length, 2);
assert.deepEqual(drafts[0].p, map.picks.flat());
assert.equal(drafts[0].z, 'B');

const hero = { slug: 'fixture', lanes: ['Mid Lane'], top: { win: 52, pick: 3, ban: 60 }, pick: 1, win: 51, ban: 2, releaseOrder: 1 };
for (const glory of [undefined, {}, { pick: 0, win: 17.39, ban: 0 }, { pick: 0.02, win: 52, ban: 0.36 }, { pick: 2, win: NaN, ban: 1 }]) {
  const x = { ...hero, r7: { glory } };
  const [result] = rateHeroes([x]);
  assert.equal(result.tier, '?');
  assert.equal(result.laneTiers['Mid Lane'], '?');
  assert.equal(result.rank, null);
  assert.equal(result.score, null);
  assert.equal(rankedDraft(x), null);
}
const rare = { ...hero, slug: 'rare', releaseOrder: 20, r7: { glory: { pick: 0.02, win: 50, ban: 0 } } };
const [rated, pending] = rateHeroes([hero, rare], 'glory', 0, { rare: ['?', null] });
assert.equal(rated.tier, 'D');
assert.equal(rated.rank, 1);
assert.equal(pending.rank, null);
const ready = { ...hero, r7: { glory: { win: 51, pick: 1.62, ban: 38.55 } } };
const [back] = rateHeroes([ready], 'glory', 150, { fixture: ['?', null, { 'Mid Lane': '?' }] });
assert.equal(back.tier, 'B');
assert.equal(back.score, 13.7);

const data = JSON.parse(readFileSync('content/heroes.json'));
const example = data.heroes.find(h => h.slug === 'dori');
delete example.r7;
const snap = snapshot(data, null);
assert.equal(snap.tiers.dori[0], '?');
const pages = heroGuides(data);
const profile = pages.find(g => g.file === 'heroes/dori.html');
for (const lang of ['ru', 'en']) {
  const { document } = parseHTML(pages[0][lang][2]);
  assert.equal(document.querySelector('.tier-row:last-child').dataset.tier, '?');
  assert.equal(document.querySelector('#tier-pending [data-slug="dori"]').dataset.pick, '');
  assert.ok(!document.querySelector('#tier-D [data-slug="dori"]'));
  assert.ok(!profile[lang][4].html.includes('sheet__ranks'));
  assert.doesNotMatch(profile[lang][4].html, /null|NaN|undefined/);
}
console.log('Tier checks passed');
