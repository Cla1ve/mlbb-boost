const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const fields = {};
for (const id of ['rank-from', 'rank-to', 'stars-from', 'stars-to', 'weak-account',
                 'calculate-btn', 'calculation-result', 'order-btn']) {
  const classes = new Set();
  fields[id] = {
    value: '0', dataset: {}, selectedOptions: [{ value: 'selected', dataset: {} }],
    checked: false, querySelector: () => null,
    classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
    scrollIntoView() {},
  };
}
const context = vm.createContext({
  window: { location: { hostname: 'boostmlbb.ru', search: '' } },
  document: {
    documentElement: { lang: 'ru' }, addEventListener() {},
    getElementById: id => fields[id], querySelector: () => null, querySelectorAll: () => [],
  },
  URLSearchParams, console, setTimeout: fn => fn(),
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/calculator.js'), 'utf8'), context);
function route(from, to, fromStars = 0, toStars = 0) {
  for (const [side, key, stars] of [['from', from, fromStars], ['to', to, toStars]]) {
    fields[`rank-${side}`].selectedOptions[0].dataset = {
      rankKey: key, division: side === 'from' ? 4 : 1,
      isMythic: ['mythic', 'honor', 'glory', 'immortal'].includes(key) ? 'true' : 'false',
      minStars: 0, maxStars: 2000,
    };
    fields[`rank-${side}`].options = fields[`rank-${side}`].selectedOptions;
    fields[`rank-${side}`].selectedIndex = 0;
    fields[`stars-${side}`].value = String(stars);
  }
}
// The bot rounds the discount itself (not 90% of the total).
assert.equal(vm.runInContext("orderAmounts(475, '').payable", context), 427);
for (const [role, total, payable] of [
  ['fighter',1850,1665], ['mage',1850,1665], ['roamer',1850,1665],
  ['marksman',2220,1998], ['jungler',2405,2164],
]) {
  route('legend', 'mythic');
  fields['party-role'] = {value:role};
  assert.deepEqual({...vm.runInContext(`orderAmounts(1850, '${role}')`,context)}, {total,payable});
  const link = type => new URL(vm.runInContext(`buildBotOrderUrl('${type}',true,null)`,context)).searchParams.get('start');
  assert.ok(link('party').endsWith('_0_n_0_0_'+role));
  assert.ok(!link('standard').endsWith(role));
  assert.ok(link('party').length <= 64);
}
delete fields['party-role'];
const payloads = [];
for (const lang of ['ru', 'en']) {
  context.document.documentElement.lang = lang;
  vm.runInContext('requestedCalibrationTargetStars = null', context);
  route('epic', 'legend');
  for (const type of ['standard', 'role', 'party', 'hero']) {
    const url = vm.runInContext(`buildBotOrderUrl('${type}', true, null)`, context);
    const payload = new URL(url).searchParams.get('start');
    assert.equal(payload, `siteq1_${{standard:'s',role:'r',party:'p',hero:'h'}[type]}_4-4-0_5-1-0_${type === 'party' ? 0 : 1}_n_0_0`);
    assert.match(payload, /^[A-Za-z0-9_-]{1,64}$/);
    payloads.push(payload);
  }
  route('mythic', 'mythic', 4, 14);
  vm.runInContext('requestedCalibrationTargetStars = 13', context);
  const url = vm.runInContext("buildBotOrderUrl('standard', false, {status:'active',matches_played:3,wins_played:2})", context);
  assert.equal(new URL(url).searchParams.get('start'), 'siteq1_s_6-0-4_6-0-13_0_a_3_2');
  payloads.push(new URL(url).searchParams.get('start'));
}

// A hero chosen on its profile page goes to the bot after the route (only for the hero type; the bot checks the slug).
context.document.documentElement.lang = 'ru';
route('epic', 'legend');
vm.runInContext('requestedCalibrationTargetStars = null', context);
const readHero = query => {
  vm.runInContext(`readHeroParam(new URLSearchParams(${JSON.stringify(query)}))`, context);
  return vm.runInContext('selectedHero', context);
};
assert.deepEqual({ ...readHero('type=hero&hero=fanny&hn=%D0%A4%D0%B0%D0%BD%D0%BD%D0%B8') }, { slug: 'fanny', name: 'Фанни' });
assert.deepEqual({ ...readHero('type=hero&hero=x-borg&hn=%3Cb%3E') }, { slug: 'x-borg', name: '' }, 'a name with markup is not shown');
assert.equal(readHero('type=hero&hero=Fanny'), null, 'an upper-case slug is refused');
assert.equal(readHero('type=hero&hero=a'), null, 'a one-letter slug is refused');
assert.equal(readHero('type=hero&hero=' + 'a'.repeat(17)), null, 'a long slug is refused');
readHero('type=hero&hero=fanny&hn=%D0%A4%D0%B0%D0%BD%D0%BD%D0%B8');
assert.equal(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start'), 'siteq1_h_4-4-0_5-1-0_1_n_0_0_fanny');
for (const type of ['standard', 'role', 'party']) {
  assert.doesNotMatch(new URL(vm.runInContext(`buildBotOrderUrl('${type}', true, null)`, context)).searchParams.get('start'), /fanny/);
}
assert.ok(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start').length <= 64);
vm.runInContext('selectedHero = null', context);
assert.equal(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start'), payloads[3], 'no hero, no suffix');

(async () => {
  context.document.documentElement.lang = 'ru';
  route('epic', 'legend');
  vm.runInContext('requestedCalibrationTargetStars = null', context);
  fields['weak-account'].checked = true;
  let resolve;
  context.fetch = () => new Promise(r => { resolve = r; });
  const pending = vm.runInContext('calculatePrice()', context);
  vm.runInContext('hideResult()', context);
  resolve({ ok: true, json: async () => ({ success: true, total: 1000 }) });
  await pending;
  assert.equal(fields['calculation-result'].classList.contains('hidden'), true);
  assert.equal(fields['order-btn'].href, 'https://t.me/cla1ve_boost_bot?start=site');
  const switching = vm.runInContext('calculatePrice()', context);
  vm.runInContext("selectBoostType('role')", context);
  resolve({ ok: true, json: async () => ({ success: true, total: 1000 }) });
  await switching;
  assert.equal(fields['calculation-result'].classList.contains('hidden'), true);
  vm.runInContext("selectBoostType('standard')", context);
  context.fetch = async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.boost_type, 'standard');
    assert.equal(request.weak_account_markup, 10);
    return { ok: true, json: async () => ({ success: true, total: 1000 }) };
  };
  await vm.runInContext('calculatePrice()', context);
  assert.equal(fields['calculation-result'].classList.contains('hidden'), false);
  assert.equal(new URL(fields['order-btn'].href).searchParams.get('start'), payloads[0]);
  context.document.documentElement.lang = 'en';
  await vm.runInContext('calculatePrice()', context);
  assert.equal(fields['order-btn'].href, 'https://t.me/Cla1ve', 'English orders go to the owner DM');
  vm.runInContext('hideResult()', context);
  assert.equal(fields['order-btn'].href, 'https://t.me/Cla1ve');
  Object.assign(fields, {
    'result-type': { textContent: 'Standard boost' },
    'result-route': { textContent: 'Legend V, 1⭐ → Mythic, 0⭐' },
    'discounted-price': { textContent: ' $26.03 ' },
  });
  assert.equal(vm.runInContext('englishOrderMessage()', context),
    'https://t.me/Cla1ve?text=' + encodeURIComponent("Hello! I'd like to order: Standard boost, Legend V, 1⭐ → Mythic, 0⭐, $26.03."),
    'The English direct message carries the visible route and price');
  for (const id of ['result-type', 'result-route', 'discounted-price']) delete fields[id];
  context.document.documentElement.lang = 'ru';
  console.log('Bot links: both languages, all Rank types, original placement target and stale responses passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
