const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');

// Check the generated amounts before the runtime price refresh can conceal a bad conversion.
async function checkRising() {
  const { usd } = await import('./en-usd.mjs');
  for (const prefix of ['', 'en/']) for (const page of ['order.html','prices.html']) {
    const { document } = parseHTML(fs.readFileSync(path.join(__dirname,'..',prefix+page),'utf8'));
    const root = document.querySelector('[data-rs]');
    const read = el => el.textContent.replace(/\s/g,'');
    const format = rub => prefix ? usd(rub) : rub+'₽';
    assert.equal(read(root.querySelector('.rs-deposit b')),format(6600));
    const stages = [...root.querySelectorAll('[data-rs-stage]')];
    assert.equal(stages.length,6);
    for (const stage of stages) assert.equal(read(stage.querySelector('b')),format(Number(stage.dataset.login)));
    assert.equal(root.querySelectorAll('[data-rs-view]').length,2);
    assert.equal(root.querySelector('.rs-head img').getAttribute('src'),'/images/ranks/rising.webp');
    assert.deepEqual([...root.querySelectorAll('.rs-final dd')].map(read),[1100,2200,2200,4000].map(format));
    assert.match(root.querySelector('.rs-final a').href,/^https:\/\/t\.me\/Cla1ve\?text=/);
    if (page==='order.html') {
      // A general purchase button must not quietly preselect the standard service.
      for (const [file, selector] of [['index.html','.cta-button.primary'],['reviews.html','.leave-review__btn:not(.leave-review__btn--bot)'],['news/index.html','.nav-link.cta']]) {
        const pageDoc = parseHTML(fs.readFileSync(path.join(__dirname,'..',prefix+file),'utf8')).document;
        for (const css of ['.nav-link.cta',selector]) {
          assert.equal(pageDoc.querySelector(css)?.getAttribute('href'), '/'+prefix+'order.html', prefix+file+' '+css);
        }
      }
      assert.equal(document.querySelectorAll('#rc-saved[hidden] #rc-resume').length,1);
      assert.equal(document.querySelectorAll('#rc-saved > #rc-discard').length,1);
      assert.equal(document.querySelectorAll('#rc-saved button').length,2);
      assert.ok(document.querySelector('#result-route ~ .rc-facts + .rc-estimates'));
      assert.equal(document.querySelectorAll('.rc-estimates strong').length,3);
      assert.equal(document.querySelectorAll('.rc-rank-change').length,2);
      assert.equal(document.querySelectorAll('.boost-type-btn').length, 5);
      assert.equal(document.querySelectorAll('[id="calculation-result"]').length, 1);
      const ids = [...document.querySelectorAll('#calculator-container [id]')].map(el=>el.id);
      assert.equal(new Set(ids).size, ids.length, 'Unique order controls');
      assert.equal(document.querySelectorAll('#rc-switch [data-side]').length, 3);
      assert.equal(document.querySelectorAll('.rank-selector-card[hidden]').length, 2);
      assert.equal(document.querySelector('#rc-qr-toggle').getAttribute('aria-expanded'), 'false');
      const roster = JSON.parse(document.getElementById('rc-hero').dataset.roster);
      assert.deepEqual(roster,require('../content/heroes.json').heroes.map(({slug,ru,en})=>({slug,ru,en})));
    }
  }
}
checkRising().catch(error => { console.error(error); process.exitCode = 1; });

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
// Every possible correction must round-trip without suggesting a pre-Mythic zero.
vm.runInContext(`
  for (let position = MIN_STARS_ORDER; position <= rankPosition('immortal',0,2000); position++) {
    const goal = targetAt(position);
    if (!goal || (goal.division && !goal.stars) ||
        rankPosition(goal.key,goal.division,goal.stars) !== position) {
      throw new Error('Unreachable suggested target at '+position);
    }
  }
`,context);
for (const [from,to,start,goal,expected] of [
  ['mythic','honor',24,25,29],
  ['mythic','honor',24,29,null],
  ['immortal','mythic',1995,0,2000],
  ['immortal','immortal',100,1101,1100],
  ['immortal','immortal',100,1100,null],
  ['mythic','mythic',8,8,13],
]) {
  route(from,to,start,goal);
  assert.equal(vm.runInContext('routeConflict()?.target.stars ?? null',context),expected);
}
route('legend','mythic',5,4);
fields['rank-from'].selectedOptions[0].dataset.division = 1;
assert.equal(vm.runInContext('routeConflict()',context),null);
vm.runInContext('requestedCalibrationTargetStars = 3',context);
assert.equal(vm.runInContext('routeConflict().target.stars',context),4,'use requested stars before placement bonus');
vm.runInContext('requestedCalibrationTargetStars = null',context);
route('legend','epic',0,1);
assert.equal(vm.runInContext('routeConflict().canSwap',context),false,'a zero star division cannot become a goal');
fields['stars-from'].value='2';
assert.equal(vm.runInContext('routeConflict().canSwap',context),true,'swapping preserves both legal endpoints');
for (const lane of ['exp','mid','roam','gold','jungle']) {
  assert.ok(fs.existsSync(path.join(__dirname,'../images/mlbb/filters',lane+'.webp')));
}
for (const [role, total, payable] of [
  ['fighter',1850,1665], ['mage',1850,1665], ['roamer',1850,1665],
  ['marksman',2220,1998], ['jungler',2405,2164],
]) {
  route('legend', 'mythic');
  fields['party-role'] = {value:role};
  fields['execution-role'] = { value: role === 'mage' ? 'fighter' : 'mage' };
  assert.deepEqual({...vm.runInContext(`orderAmounts(1850, '${role}')`,context)}, {total,payable});
  const link = type => new URL(vm.runInContext(`buildBotOrderUrl('${type}',true,null)`,context)).searchParams.get('start');
  assert.ok(link('party').endsWith('_0_n_0_0_'+role));
  assert.ok(!link('standard').endsWith(role));
  assert.ok(link('party').length <= 64);
  assert.ok(link('role').endsWith('_1_n_0_0_'+fields['execution-role'].value));
  assert.equal(vm.runInContext("partyRole('role')",context),'');
  assert.equal(vm.runInContext("executionRole('party')",context),'');
}
delete fields['party-role'];
delete fields['execution-role'];
route('epic','legend',0,0);
assert.equal(vm.runInContext("validateSelectedStars('from')", context),true);
assert.equal(vm.runInContext("validateSelectedStars('to')", context),false);
route('legend','mythic',5,0);
assert.equal(vm.runInContext("validateSelectedStars('to')",context),true);
for (const [key,start,want] of [['mythic',113,[5,24]], ['immortal',213,[105,1100]], ['immortal',1113,[1005,2000]]]) {
  const values = vm.runInContext(`numericBounds('to','${key}',${start})`, context);
  assert.deepEqual([...values],want);
}
route('immortal','immortal','1e2',110);
assert.equal(vm.runInContext("validateSelectedStars('from')",context),false);
const payloads = [];
for (const lang of ['ru', 'en']) {
  context.document.documentElement.lang = lang;
  vm.runInContext('requestedCalibrationTargetStars = null', context);
  route('epic', 'legend', 0, 1);
  for (const type of ['standard', 'role', 'party', 'hero']) {
    const url = vm.runInContext(`buildBotOrderUrl('${type}', true, null)`, context);
    const payload = new URL(url).searchParams.get('start');
    assert.equal(payload, `siteq1_${{standard:'s',role:'r',party:'p',hero:'h'}[type]}_4-4-0_5-1-1_${type === 'party' ? 0 : 1}_n_0_0`);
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
route('epic', 'legend', 0, 1);
vm.runInContext('requestedCalibrationTargetStars = null', context);
context.catalogue = require('../content/heroes.json').heroes;
vm.runInContext('orderHeroes = catalogue', context);
const readHero = query => {
  vm.runInContext(`readHeroParam(new URLSearchParams(${JSON.stringify(query)}))`, context);
  return vm.runInContext('selectedHero', context);
};
assert.deepEqual({ ...readHero('type=hero&hero=fanny&hn=%D0%A4%D0%B0%D0%BD%D0%BD%D0%B8') }, { slug: 'fanny', name: 'Фанни' });
assert.deepEqual({ ...readHero('type=hero&hero=x-borg&hn=%3Cb%3E') }, { slug: 'x-borg', name: 'Икс.Борг' }, 'a name with markup is not shown');
assert.equal(readHero('type=hero&hero=unknown-hero'), null);
for (const lang of ['en','ru']) {
  context.document.documentElement.lang = lang;
  for (const hero of context.catalogue) {
    assert.equal(readHero('type=hero&hero='+hero.slug+'&hn=Wrong').name,hero[lang]);
  }
}
assert.equal(readHero('type=hero&hero=Fanny'), null, 'an upper-case slug is refused');
assert.equal(readHero('type=hero&hero=a'), null, 'a one-letter slug is refused');
assert.equal(readHero('type=hero&hero=' + 'a'.repeat(17)), null, 'a long slug is refused');
readHero('type=hero&hero=fanny&hn=%D0%A4%D0%B0%D0%BD%D0%BD%D0%B8');
assert.equal(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start'), 'siteq1_h_4-4-0_5-1-1_1_n_0_0_fanny');
for (const type of ['standard', 'role', 'party']) {
  assert.doesNotMatch(new URL(vm.runInContext(`buildBotOrderUrl('${type}', true, null)`, context)).searchParams.get('start'), /fanny/);
}
assert.ok(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start').length <= 64);
vm.runInContext('selectedHero = null', context);
assert.equal(new URL(vm.runInContext("buildBotOrderUrl('hero', true, null)", context)).searchParams.get('start'), payloads[3], 'no hero, no suffix');

(async () => {
  context.document.documentElement.lang = 'ru';
  route('epic', 'legend', 0, 1);
  vm.runInContext('requestedCalibrationTargetStars = null', context);
  fields['weak-account'].checked = true;
  let resolve;
  context.fetch = () => new Promise(r => { resolve = r; });
  const pending = vm.runInContext('calculatePrice()', context);
  vm.runInContext('hideResult()', context);
  assert.equal(fields['calculate-btn'].disabled, false, 'editing releases the button before the old response arrives');
  const firstResolve = resolve;
  const retry = vm.runInContext('calculatePrice()', context);
  firstResolve({ ok: true, json: async () => ({ success: true, total: 999 }) });
  await pending;
  assert.equal(fields['calculate-btn'].disabled, true, 'old response must not release a newer request');
  vm.runInContext('hideResult()', context);
  resolve({ ok: true, json: async () => ({ success: true, total: 1000 }) });
  await retry;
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
  fields['result-time'] = {};
  fields['result-start'] = {};
  for (const lang of ['ru', 'en']) {
    context.document.documentElement.lang = lang;
    for (const type of ['standard', 'role', 'hero', 'party']) {
      vm.runInContext(`selectBoostType('${type}'); displayResult(1000, '24 h', '90%', {}, null)`, context);
      assert.equal(fields['result-start'].textContent, lang === 'ru' ? 'В течение часа' : 'Within an hour');
      assert.equal(fields['result-time'].textContent,
        type !== 'party' ? '24 h' : lang === 'ru' ? 'Зависит от вас' : 'Depends on you');
    }
  }
  context.document.documentElement.lang = 'ru';
  console.log('Bot links: both languages, all Rank types, original placement target and stale responses passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
