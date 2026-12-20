// Patch notes: body parsing, Russian values and skill names, and the model's classification of the stored notes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBody, ruValue, ruLabel } from './patch-text.mjs';
import { patchModel } from './patch-model.mjs';

import { ruVersionLabels } from './patch-pages.mjs';
assert.equal(ruVersionLabels('S43 (Dec 16)'), 'S43 (16 декабря)');
assert.equal(ruVersionLabels('S43 (Dec 16) от 16 декабря 2026'), 'S43 от 16 декабря 2026');
assert.equal(ruVersionLabels('2.2.23 (Dec 2)'), '2.2.23 (2 декабря)');

import { translateMissing } from './patch-translator/local.mjs';
import { validTranslation } from './patch-translator/quality.mjs';
assert(validTranslation('Cooldown: 9.5s >> 8s', 'Перезарядка: 9,5 с → 8 с'));
assert(!validTranslation('Damage: 10%', 'Урон: 20%'));
assert(!validTranslation('Damage: 10%', 'Урон: 10'));
assert(!validTranslation('Damage: 10%', 'Damage: 10%'));

assert(validTranslation('Starts on 12/24', 'Старт 24 декабря'));
assert(validTranslation('Starts on 12/24', 'Старт 24.12'));
assert(validTranslation('12/16 and 12/16', '16.12 и 16.12'));
assert(!validTranslation('Starts on 12/24', 'Старт 25 декабря'));
assert(!validTranslation('Bounties', 'бounties за убийства'));

// A bad answer must not enter the dictionary. Retry only the rejected values with numbers protected.
let calls = 0;
const translated = await translateMissing(['Damage: 10%', 'Cooldown: 9.5s >> 8s'], [], async (url, options) => {
  const request = JSON.parse(options.body);
  const input = JSON.parse(request.messages[1].content);
  const retry = ++calls === 2;
  if (retry) assert.deepEqual(input, { t0: 'Cooldown: [V0] [V1] [V2]' });
  const result = retry ? { t0: 'Перезарядка: [V0] [V1] [V2]' } : { t0: 'Урон: 10%', t1: 'Перезарядка: 7 с' };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] });
});
assert.deepEqual(translated, { 'Damage: 10%': 'Урон: 10%', 'Cooldown: 9.5s >> 8s': 'Перезарядка: 9,5 с >> 8 с' });
assert.equal(calls, 2);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));

const body = "Reduced Aldous's downtime.\n[Skill 2] (↑)\nCooldown: 12-9.5s >> 8s at all levels\nPhysical Attack Bonus (Base Damage): 90% >> 20%; Physical Attack Bonus (Sustained Damage): 20% >> 10%\nNew Effect: Gains 30 Movement Speed.\n[Passive] (～)\nReduces the attacker's Attack Speed cap to 75% >> 80%.";
const parsed = parseBody(body);
assert.deepEqual(parsed.note, ["Reduced Aldous's downtime."]);
assert.equal(parsed.groups.length, 2);
assert.equal(parsed.groups[0].dir, 'buff');
assert.equal(parsed.groups[1].dir, 'adjust');
assert.deepEqual(parsed.groups[0].items.map(item => item.kind), ['row', 'row', 'row', 'text']);
assert.equal(parsed.groups[1].items[0].kind, 'text', 'a sentence with an arrow inside stays a sentence');

assert.equal(ruValue('12-9.5s'), '12–9,5 с');
assert.equal(ruValue('8s at all levels'), '8 с на всех уровнях');
assert.equal(ruValue('30%-55%'), '30–55%');
assert.equal(ruValue('250-400 (+12% Extra HP)'), '250–400 (+12% доп. ОЗ)');
assert.equal(ruValue('1,000'), '1 000');
assert.equal(ruValue('First 2 minutes'), null, 'words without a rule wait for a translation');

const academy = read('content/heroes-academy.json').heroes;
assert.equal(ruLabel('Skill 2', { skills: academy.aldous.skills }).text, '2-й навык · Контракт: взрыв');
assert.equal(ruLabel('Passive - Primal Pact', { skills: academy.masha.skills }).slot, 0);
assert.equal(ruLabel('Ultimate', { skills: academy.masha.skills }).text.startsWith('Ультимейт · '), true);

const model = patchModel(root, { heroes: read('content/heroes.json').heroes, academy, items: read('content/items.json').items, names: read('content/mlbb-names-ru.json') });
assert(model.live.length >= 10 && model.current, 'live patches are loaded');
assert.equal(model.current.server, 'live');
for (const patch of model.published) {
  assert.deepEqual(model.missing(patch), [], patch.id + ': incomplete Russian translation');
  for (const change of patch.heroChanges) assert(change.hero.slug && change.hero.ru, `${patch.id}: hero change without a hero`);
  // A version label such as "2.2.23 (Dec 2)" must not leak spaces or brackets into the page address.
  assert(/^\/patches\/(test\/)?[a-z0-9-]+\.html$/.test(patch.url), `${patch.id}: odd page address ${patch.url}`);
  // Mode-only tweaks (Brawl) never count as a hero's balance change.
  for (const [group, records] of Object.entries(patch.groups)) for (const record of records) assert(!/brawl/i.test(record.title) || group !== 'heroes', `${patch.id}: Brawl entry in heroes`);
}
assert(model.cycle.every(patch => patch.server === 'test' && patch.released > model.baseLive.released));
if (model.current.version === '2.2.23 (Dec 2)' && model.test.some(p=>p.version==='2.2.38')) {
  assert.equal(model.baseLive.version,'2.2.23');
  const slugs = v => model.reviewChanges(model.cycle.find(p=>p.version===v)).map(c=>c.hero.slug);
  assert(slugs('2.2.32').includes('atlas'));
  assert(slugs('2.2.34').includes('freya'));
  assert(slugs('2.2.36').includes('noctis') && !slugs('2.2.36').includes('freya'));
  assert(!slugs('2.2.38').includes('popol-and-kupa'));
  assert(!model.cycle.flatMap(model.reviewChanges).some(c=>c.hero.slug==='ixia'));
}
console.log(`Patch notes: parsing, Russian values and skills, ${model.published.length} published patches checked.`);
