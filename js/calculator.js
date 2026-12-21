/**
 * MLBB Boost - Calculator Module v3.2
 * С поддержкой HTTPS для GitHub Pages
 */

// Базовый URL API
const API_BASE_HTTPS = window.location.hostname === 'localhost'
  ? 'http://127.0.0.1:8766' : 'https://cla1veisapi.ru';

// Всегда используем HTTPS: HTTP-версия API отвечает 301-редиректом,
// из-за чего POST-запросы (fetch) обрывались с ошибкой соединения.
const getApiUrl = () => {
  return `${API_BASE_HTTPS}/calculate`;
};

const CALCULATE_API_URL = getApiUrl();
const DISCOUNT_PERCENT = 10;
const MIN_STARS_ORDER = 5;
const MAX_STARS_ORDER = 1000;

// Структура рангов
const RANK_STRUCTURE = {
  warrior: { name: 'Воин', divisions: 3, starsPerDiv: 3, order: 0, img: '/images/ranks/Warrior.webp' },
  elite: { name: 'Элита', divisions: 3, starsPerDiv: 4, order: 1, img: '/images/ranks/Elite.webp' },
  master: { name: 'Мастер', divisions: 4, starsPerDiv: 4, order: 2, img: '/images/ranks/Master.webp' },
  grandmaster: { name: 'Грандмастер', divisions: 5, starsPerDiv: 5, order: 3, img: '/images/ranks/Grandmaster.webp' },
  epic: { name: 'Эпик', divisions: 5, starsPerDiv: 5, order: 4, img: '/images/ranks/Epic.webp' },
  legend: { name: 'Легенда', divisions: 5, starsPerDiv: 5, order: 5, img: '/images/ranks/Legend.webp' }
};

// Мифические ранги (звёзды вместо дивизионов)
const MYTHIC_RANKS = {
  mythic: { name: 'Мифик', from: 0, to: 24, order: 6, img: '/images/ranks/Mythic.webp' },
  honor: { name: 'Мифическая честь', from: 25, to: 49, order: 7, img: '/images/ranks/Mythical_Honor.webp' },
  glory: { name: 'Мифическая слава', from: 50, to: 99, order: 8, img: '/images/ranks/Mythical_Glory.webp' },
  immortal: { name: 'Мифический бессмертный', from: 100, to: 2000, order: 9, img: '/images/ranks/Mythical_Immortal.webp' }
};

// Типы буста
const BOOST_TYPES = {
  standard: { name: 'Обычный буст', apiType: 'standard' },
  role: { name: 'Буст на роли', apiType: 'role' },
  party: { name: 'Совместный буст', apiType: 'party' },
  hero: { name: 'Буст MMR', apiType: 'hero' },
  rising: { name: 'Rising буст', apiType: null }
};

let currentBoostType = 'standard';
// The hero a visitor chose on its profile page: ?type=hero&hero=fanny&hn=Фанни. The bot gets the slug, so it does not ask again.
let selectedHero = null;
let requestedCalibrationTargetStars = null;
let calculationRevision = 0;
let pendingQuote = null;
const BOT_ORDER_URL = 'https://t.me/cla1ve_boost_bot?start=site';
// English visitors order through the owner's personal Telegram instead of the Russian-language bot.
const OWNER_DM_URL = 'https://t.me/Cla1ve';
function isEnglishPage() {
  return document.documentElement.lang === 'en' || isEnglish();
}
function defaultOrderUrl() {
  return isEnglishPage() ? OWNER_DM_URL : BOT_ORDER_URL;
}
// A direct message opens with a ready first line (t.me/<user>?text=). Spaces stay %20, not "+".
function ownerMessageUrl(text) {
  return `${OWNER_DM_URL}?text=${encodeURIComponent(text)}`;
}
function visibleText(id) {
  return (document.getElementById(id)?.textContent || '').replace(/\s+/g, ' ').trim();
}
function englishOrderMessage(type, weakAccount) {
  if (!visibleText('discounted-price')) return OWNER_DM_URL;
  const hero = type === 'hero' && (activeHeroName() || selectedHero?.slug);
  const openRole = type === 'party' && !partyRole(type);
  const details = [
    visibleText('result-type'), hero && 'Hero: ' + hero, byId('result-route')?.dataset?.copy || visibleText('result-route'),
    weakAccount && 'Weak account (+10%)',
    openRole && 'Role to be confirmed',
    type === 'role' && executionLabel(),
    type === 'party' && visibleText('party-note'),
    visibleText('rc-placement'),
    (openRole ? 'from ' : '') + visibleText('discounted-price')
  ].filter(Boolean);
  return details.length ? ownerMessageUrl(`Hello! I'd like to order: ${details.join(', ')}.`) : OWNER_DM_URL;
}

// Desktop visitors often have Telegram only on the phone, so the finished calculation shows a QR code of the same order link.
const ORDER_QR_MEDIA = '(hover: hover) and (pointer: fine) and (min-width: 900px)';
let orderQrLibrary = null;
function loadOrderQrLibrary() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  orderQrLibrary ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/js/vendor/qrcode.min.js?v=1';
    script.async = true;
    script.onload = () => (window.qrcode ? resolve(window.qrcode) : reject(new Error('QR library is unavailable')));
    script.onerror = () => {
      orderQrLibrary = null;
      reject(new Error('QR library failed to load'));
    };
    document.head.append(script);
  });
  return orderQrLibrary;
}
function hideOrderQr() {
  const box = byId('result-qr');
  if (box) box.hidden = true;
  const toggle = byId('rc-qr-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-expanded','false');
  toggle.querySelector('span').textContent = rcText('Показать QR-код','Show QR code');
}
function bindQrToggle() {
  const toggle = byId('rc-qr-toggle');
  const media = window.matchMedia(ORDER_QR_MEDIA);
  function resize() {
    toggle.hidden = !media.matches;
    if (toggle.hidden) hideOrderQr();
  }
  resize();
  media.addEventListener?.('change',resize);
  toggle.onclick = () => {
    if (toggle.getAttribute('aria-expanded') === 'true') return hideOrderQr();
    toggle.setAttribute('aria-expanded','true');
    toggle.querySelector('span').textContent = rcText('Скрыть QR-код','Hide QR code');
    renderOrderQr(calculationRevision);
  };
}
async function renderOrderQr(revision) {
  const box = document.getElementById('result-qr');
  if (!box || !window.matchMedia?.(ORDER_QR_MEDIA).matches) return;
  try {
    const qrcode = await loadOrderQrLibrary();
    const href = document.getElementById('order-btn')?.href;
    if (revision !== calculationRevision || !href || byId('rc-qr-toggle').getAttribute('aria-expanded') !== 'true') return;
    // Level L: the code is shown on a screen, not printed, so fewer modules matter more than damage tolerance.
    const qr = qrcode(0, 'L');
    qr.addData(href);
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 4;
    let path = '';
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
    const en = isEnglishPage();
    const title = en ? 'Scan to order on your phone' : 'Заказать с телефона';
    const hint = en
      ? 'Point the camera at the code — the chat opens with this order.'
      : 'Наведите камеру на код — бот откроется с этим расчётом.';
    box.innerHTML = `<svg class="result-qr__code" viewBox="${-quiet} ${-quiet} ${count + quiet * 2} ${count + quiet * 2}" role="img" aria-label="${en ? 'QR code of the order link' : 'QR-код ссылки на заказ'}" shape-rendering="crispEdges"><rect x="${-quiet}" y="${-quiet}" width="${count + quiet * 2}" height="${count + quiet * 2}" fill="#fff"/><path d="${path}" fill="#0b1a2b"/></svg><p class="result-qr__text"><strong>${title}</strong><span>${hint}</span></p>`;
    box.hidden = false;
    box.scrollIntoView({block:'nearest',behavior:'instant'});
  } catch {
    hideOrderQr();
    byId('rc-qr-toggle').querySelector('span').textContent = rcText('Повторить загрузку QR-кода','Retry loading QR code');
  }
}

function calibrationStatus() {
  return document.querySelector('input[name="calibration-status"]:checked')?.value || '';
}

function isEnglish() {
  return window.MLBBi18n?.get?.() === 'en';
}

document.addEventListener('DOMContentLoaded', () => {
  initCalculator();
  initRankControls();
  bindReturn();
  parseUrlParams();
  syncControls();
  initLanguageLinks();
});


function initCalculator() {
  updatePartyOptions(currentBoostType);
  generateRankOptions();
  for (const eventName of ['change', 'input']) {
    document.getElementById('calculator-form')?.addEventListener(eventName, e => {
      if (e.target.closest?.('#rc-roster')) return;
      hideError();
      hideResult();
    }, true);
  }

  for (const button of document.querySelectorAll('.boost-type-btn')) {
    button.addEventListener('click', () => {
      if (flow.screen === 'formats' && readOrder()?.get('type') === button.dataset.type) {
        byId('rc-resume').click();
        return;
      }
      selectBoostType(button.dataset.type);
      showStep(firstMissingStep(), { push: true });
    });
  }

  byId('calculate-btn').addEventListener('click', calculatePrice);
  byId('calculator-form').addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.repeat ||
        !['stars-from','stars-to'].includes(event.target.id)) return;
    event.preventDefault();
    if (event.target.dataset.edited) change(event.target);
    advanceRank();
  });

  const rankFromSelect = document.getElementById('rank-from');
  const rankToSelect = document.getElementById('rank-to');
  let targetMeasured = false;
  if (rankFromSelect) {
    rankFromSelect.addEventListener('change', () => {
      resetCalibrationSelection();
      updateStarsInput('from');
      updateCalibrationFields();
    });
  }
  
  if (rankToSelect) {
    rankToSelect.addEventListener('change', () => {
      requestedCalibrationTargetStars = null;
      updateStarsInput('to');
      updateCalibrationFields();
      if (!targetMeasured && rankToSelect.value) {
        window.mlbbMeasure?.('calculator_target', {boost_type:currentBoostType,layout:layoutName()});
        targetMeasured = true;
      }
    });
  }

  // The text box emits input while typing and change on commit. Buttons only emit change.
  for (const event of ['change','input']) document.addEventListener(event, e => {
    const field = e.target;
    if (!['stars-to','stars-from'].includes(field.id)) return;
    const side = field.id.slice(6);
    if (event === 'input') field.dataset.edited = 'true';
    else {
      delete field.dataset.edited;
      if (field.type === 'number') alignMythicTier(side,field);
    }
    if (side === 'to') {
      requestedCalibrationTargetStars = null;
    } else {
      restoreRequestedTarget();
      if (event === 'change' && field.dataset.committed !== field.value) {
        if (byId('calibration-matches').value !== '' || calibrationStatus() === 'passed') resetCalibrationSelection();
        field.dataset.committed = field.value;
      }
    }
    // Both keyboard input and prefill commit with change. Applying +2 on input would
    // make the following change treat the adjusted target as the requested one.
    if (event === 'input' && field.type === 'number') return;
    updateCalibrationFields();
  });

  initializeCalibrationFields();
}

function initializeCalibrationFields() {
  const matches = document.getElementById('calibration-matches');
  if (!matches) return;
  for (let count = 0; count <= 9; count++) {
    matches.add(new Option(String(count), String(count)));
  }
  const choices = document.createElement('div');
  choices.id = 'rc-matches';
  choices.className = 'rc-pills';
  choices.setAttribute('role','group');
  const label = matches.previousElementSibling;
  label.id = 'rc-matches-label';
  choices.setAttribute('aria-labelledby',label.id);
  for (const option of [...matches.options].slice(1)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.value;
    button.dataset.matches = option.value;
    button.onclick = () => {
      if (matches.value === option.value) return;
      matches.value = option.value;
      change(matches);
    };
    choices.append(button);
  }
  matches.hidden = true;
  matches.after(choices);
  document.querySelectorAll('input[name="calibration-status"]').forEach(field => {
    field.addEventListener('change', updateCalibrationFields);
  });
  matches.addEventListener('change', updateCalibrationFields);
  byId('rc-even')?.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const field = byId('stars-from');
    field.value = button.value;
    change(field);
    // On the last double win the question disappears. Keep focus on the next action.
    if (routeConflict()) {
      showStep('to');
      byId('rc-correct').focus();
      return;
    }
    const next = needsCalibrationQuestion() ? choices.querySelector('button:enabled') : byId('calculate-btn');
    next?.focus({preventScroll:true});
    next?.scrollIntoView({block:'nearest',behavior:'instant'});
  });
  updateCalibrationFields();
}

function resetCalibrationSelection() {
  restoreRequestedTarget();
  document.querySelectorAll('input[name="calibration-status"]').forEach(field => {
    field.checked = false;
  });
  byId('calibration-matches').value = '';
}

function placementInference() {
  if (calibrationStatus() !== 'active' ||
      document.getElementById('rank-from')?.selectedOptions[0]?.dataset.rankKey !== 'mythic') {
    return { wins: null, error: '', origin: '' };
  }
  const stars = getStarsValue('from');
  const starsField = document.getElementById('stars-from');
  if (starsField?.value === '' || !Number.isInteger(stars) || stars < 0 || stars > 24) {
    return { wins: null, error: '', origin: '' };
  }
  const matchesValue = document.getElementById('calibration-matches')?.value;
  const matches = matchesValue === '' ? null : Number(matchesValue);
  if (stars < 10 && stars % 2) {
    return { wins: null, origin: 'status', error: rcText(
      'Первые победы дают по 2 ★. Проверьте, сколько звёзд у вас сейчас.',
      'Early placement wins give 2 ★ each. Check your current stars.') };
  }
  const wins = stars >= 0 && stars <= 10 ? stars / 2 : null;
  if (matches !== null && stars > 0 && matches === 0) {
    return { wins, origin: 'matches', error: isEnglish()
      ? 'Your rank already has stars. Enter the number of matches played.'
      : 'В текущем ранге уже есть звёзды. Укажите число сыгранных матчей.' };
  }
  if (matches !== null && wins !== null && wins > matches) {
    const winsWord = wins === 1 ? 'победу' : wins >= 2 && wins <= 4 ? 'победы' : 'побед';
    const matchesWord = matches === 1 ? 'матч' : matches >= 2 && matches <= 4 ? 'матча' : 'матчей';
    return { wins, origin: 'matches', error: isEnglish()
      ? `${stars}⭐ means ${wins} ${wins === 1 ? 'win' : 'wins'}, but only ${matches} ${matches === 1 ? 'match was' : 'matches were'} entered. Check your rank and match count.`
      : `Текущий ранг ${stars}⭐ означает ${wins} ${winsWord}, но сыграно только ${matches} ${matchesWord}. Проверьте ранг и число матчей.` };
  }
  return { wins, error: '', origin: '' };
}

function setCalibrationFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  const error = document.getElementById(`${fieldId}-error`);
  if (!field || !error) return false;
  error.textContent = message;
  error.classList.remove('hidden');
  field.dataset.calibrationInvalid = 'true';
  field.setAttribute('aria-invalid', 'true');
  const descriptions = new Set((field.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
  descriptions.add(error.id);
  field.setAttribute('aria-describedby', [...descriptions].join(' '));
  return true;
}

function clearCalibrationFieldErrors() {
  for (const fieldId of ['rank-from', 'rank-to', 'stars-to', 'stars-from', 'calibration-status-passed', 'calibration-matches']) {
    const field = document.getElementById(fieldId);
    const error = document.getElementById(`${fieldId}-error`);
    error?.classList.add('hidden');
    if (!field?.dataset.calibrationInvalid) continue;
    delete field.dataset.calibrationInvalid;
    field.removeAttribute('aria-invalid');
    const descriptions = (field.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== error?.id);
    if (descriptions.length) field.setAttribute('aria-describedby', descriptions.join(' '));
    else field.removeAttribute('aria-describedby');
  }
}

function needsCalibrationQuestion() {
  if (currentBoostType === 'rising') return false;
  const from = document.getElementById('rank-from');
  const to = document.getElementById('rank-to');
  const fromKey = from?.selectedOptions[0]?.dataset.rankKey;
  const toKey = to?.selectedOptions[0]?.dataset.rankKey;
  if (!fromKey || !toKey || !MYTHIC_RANKS[toKey]) return false;
  if (toKey === 'mythic' && getStarsValue('to') === 0) return false;
  if (fromKey === 'mythic') return getStarsValue('from') < 10;
  return !MYTHIC_RANKS[fromKey];
}

function restoreRequestedTarget() {
  if (requestedCalibrationTargetStars !== null) {
    const field = document.getElementById('stars-to');
    if (field) field.value = String(requestedCalibrationTargetStars);
    requestedCalibrationTargetStars = null;
  }
  document.getElementById('placement-target-note')?.classList.add('hidden');
}

function updatePlacementTargetPreview() {
  const note = document.getElementById('placement-target-note');
  const targetField = document.getElementById('stars-to');
  const targetKey = document.getElementById('rank-to')?.selectedOptions[0]?.dataset.rankKey;
  if (!note || !targetField || !needsCalibrationQuestion() ||
      calibrationStatus() !== 'active' || targetKey !== 'mythic') {
    restoreRequestedTarget();
    return;
  }

  const fromKey = document.getElementById('rank-from')?.selectedOptions[0]?.dataset.rankKey;
  const requested = requestedCalibrationTargetStars ?? Number(targetField.value);
  if (!Number.isInteger(requested) || requested < 1 || requested > 24) {
    restoreRequestedTarget();
    return;
  }

  let matches = 0;
  let wins = 0;
  if (fromKey === 'mythic') {
    const matchesValue = document.getElementById('calibration-matches')?.value;
    if (matchesValue === '') { restoreRequestedTarget(); return; }
    matches = Number(matchesValue);
    const inferred = placementInference();
    if (inferred.error) { restoreRequestedTarget(); return; }
    if (inferred.wins === null) { restoreRequestedTarget(); return; }
    wins = inferred.wins;
  }

  const routeStars = requested - (fromKey === 'mythic' ? getStarsValue('from') : 0);
  if (routeStars <= 0) { restoreRequestedTarget(); return; }
  const doubleWins = Math.min(10 - matches, Math.max(0, 5 - wins));
  const paidWins = Math.min(doubleWins, Math.ceil(routeStars / 2));
  const adjustment = paidWins * 2 - Math.min(routeStars, paidWins * 2);
  if (!adjustment) { restoreRequestedTarget(); return; }

  const actual = requested + adjustment;
  requestedCalibrationTargetStars = requested;
  // Don't replace a digit while the visitor is still typing a two-digit target.
  if (actual <= 24 && document.activeElement !== targetField) targetField.value = String(actual);
  const rankName = actual >= 25
    ? (isEnglish() ? 'Mythic Honor' : 'Мифическая честь')
    : (isEnglish() ? 'Mythic' : 'Мифик');
  note.textContent = isEnglish()
    ? `The last win gives +2⭐. Target: ${rankName} ${actual}⭐.`
    : `Последняя победа даёт +2⭐️. Цель: ${rankName} ${actual}⭐️.`;
  note.classList.remove('hidden');
}

function updateCalibrationFields() {
  const card = document.getElementById('calibration-card');
  const progress = document.getElementById('calibration-progress');
  const matches = document.getElementById('calibration-matches');
  if (!card || !progress || !matches) return;
  clearCalibrationFieldErrors();
  const even = byId('rc-even');
  if (even) even.hidden = true;
  const conflict = routeConflict();
  const incomplete = ['from','to'].some(side => {
    const field = byId('stars-'+side);
    return field?.type === 'number' && !/^\d+$/.test(field.value);
  });
  const needed = !incomplete && !conflict && needsCalibrationQuestion();
  card.classList.toggle('hidden', !needed);
  if (!needed) {
    // Keep progress while correcting only the target. An invalid pair is never submitted.
    if (conflict || incomplete) { restoreRequestedTarget(); return; }
    resetCalibrationSelection();
    return;
  }
  const fromMythic = document.getElementById('rank-from')?.selectedOptions[0]?.dataset.rankKey === 'mythic';
  const status = calibrationStatus();
  const inferred = placementInference();
  for (const option of matches.options) {
    option.disabled = option.value !== '' && Number(option.value) < (inferred.wins ?? 0);
  }
  for (const button of byId('rc-matches').children) {
    button.disabled = matches.options[Number(button.dataset.matches)+1].disabled;
    pressed(button,button.dataset.matches === matches.value);
  }
  const odd = inferred.origin === 'status';
  if (odd) {
    const stars = getStarsValue('from');
    even.hidden = false;
    [...even.children].forEach((button,index) => {
      button.value = String(stars + (index ? 1 : -1));
      button.textContent = rcText('Указать ','Set ')+button.value+' ★';
    });
  }
  if (inferred.error) setCalibrationFieldError(odd ? 'calibration-status-passed' : 'calibration-matches', inferred.error);
  progress.classList.toggle('hidden', status !== 'active' || !fromMythic || odd);
  if (inferred.error) restoreRequestedTarget();
  else updatePlacementTargetPreview();
}

function readCalibration() {
  if (!needsCalibrationQuestion()) return null;
  const status = calibrationStatus();
  if (!status) throw Object.assign(new Error(isEnglish()
    ? 'Select whether you have completed placement this season.'
    : 'Укажите, завершена ли калибровка.'), { fieldId: 'calibration-status-passed' });
  if (status === 'passed') return { status: 'passed' };
  const fromMythic = document.getElementById('rank-from')?.selectedOptions[0]?.dataset.rankKey === 'mythic';
  if (!fromMythic) return { status: 'active', matches_played: 0, wins_played: 0 };
  const inferred = placementInference();
  if (inferred.error) throw Object.assign(new Error(inferred.error), {
    fieldId: inferred.origin === 'status' ? 'calibration-status-passed' : 'calibration-matches',
  });
  const matchesValue = document.getElementById('calibration-matches')?.value;
  if (!/^\d$/.test(matchesValue)) throw Object.assign(new Error(rcText(
    'Выберите число сыгранных матчей.', 'Select the number of matches played.')), { fieldId: 'calibration-matches' });
  // Only 0–9 Mythic stars can reach this step. Every win here is worth two stars.
  return { status: 'active', matches_played: Number(matchesValue), wins_played: inferred.wins };
}

/**
 * Генерация опций рангов
 */
function generateRankOptions() {
  const rankFromSelect = document.getElementById('rank-from');
  const rankToSelect = document.getElementById('rank-to');
  
  if (!rankFromSelect || !rankToSelect) return;

  rankFromSelect.innerHTML = '<option value="" disabled selected>Выберите ранг</option>';
  rankToSelect.innerHTML = '<option value="" disabled selected>Выберите ранг</option>';

  const rankOrder = Object.keys(RANK_STRUCTURE);
  
  // Дивизионные ранги
  rankOrder.forEach(rankKey => {
    const rank = RANK_STRUCTURE[rankKey];
    const optgroupFrom = document.createElement('optgroup');
    const optgroupTo = document.createElement('optgroup');
    optgroupFrom.label = rank.name;
    optgroupTo.label = rank.name;

    for (let div = rank.divisions; div >= 1; div--) {
      const divRoman = ['I', 'II', 'III', 'IV', 'V'][div - 1];
      const value = `${rankKey}|${div}`;
      
      const optionFrom = document.createElement('option');
      optionFrom.value = value;
      optionFrom.textContent = `${rank.name} ${divRoman}`;
      optionFrom.dataset.rankKey = rankKey;
      optionFrom.dataset.division = div;
      optionFrom.dataset.maxStars = rank.starsPerDiv;
      optionFrom.dataset.isMythic = 'false';
      
      const optionTo = optionFrom.cloneNode(true);
      
      optgroupFrom.appendChild(optionFrom);
      optgroupTo.appendChild(optionTo);
    }
    
    rankFromSelect.appendChild(optgroupFrom);
    rankToSelect.appendChild(optgroupTo);
  });

  // Мифические ранги
  Object.entries(MYTHIC_RANKS).forEach(([key, rank]) => {
    const optgroupFrom = document.createElement('optgroup');
    const optgroupTo = document.createElement('optgroup');
    optgroupFrom.label = rank.name;
    optgroupTo.label = rank.name;

    const value = `${key}|mythic`;
    
    const optionFrom = document.createElement('option');
    optionFrom.value = value;
    optionFrom.textContent = rank.name;
    optionFrom.dataset.rankKey = key;
    optionFrom.dataset.isMythic = 'true';
    optionFrom.dataset.minStars = rank.from;
    optionFrom.dataset.maxStars = rank.to;
    
    const optionTo = optionFrom.cloneNode(true);
    
    optgroupFrom.appendChild(optionFrom);
    optgroupTo.appendChild(optionTo);
    
    rankFromSelect.appendChild(optgroupFrom);
    rankToSelect.appendChild(optgroupTo);
  });
}

/**
 * Обновление поля ввода звёзд
 */
const rcText = (ru, en) => isEnglishPage() ? en : ru;
const scrollMode = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
const ranks = { ...RANK_STRUCTURE, ...MYTHIC_RANKS };
const roman = ['', 'I', 'II', 'III', 'IV', 'V'];
const rankNames = ['Warrior','Elite','Master','Grandmaster','Epic','Legend','Mythic','Mythical Honor','Mythical Glory','Mythical Immortal'];
const rankName = rank => rcText(rank.name, rankNames[rank.order]);
const byId = id => document.getElementById(id);
const change = field => field.dispatchEvent(new Event('change', { bubbles: true }));
const pressed = (el, active) => el.setAttribute('aria-pressed', String(active));

function initRankControls() {
  for (const side of ['from','to']) {
    const card = byId('rank-card-' + side);
    const select = byId('rank-' + side);
    const grid = card.querySelector('.rc-ranks');
    const divs = card.querySelector('.rc-divisions');
    card.querySelector('.rc-rank-change').onclick = () => showStep(side,{picker:true});
    card.querySelector('.rc-keep').onclick = () => showStep(side);
    card.querySelector('.rc-reference').onclick = () => showStep(otherSide(side));
    grid.innerHTML = Object.entries(ranks).map(([key,rank]) => {
      const label = rankName(rank);
      const short = rank.order >= 7 ? rcText(['Честь','Слава','Бессмертный'][rank.order-7],['Honor','Glory','Immortal'][rank.order-7]) : label;
      return `<button type="button" data-key="${key}" aria-label="${label}" title="${label}" aria-pressed="false">
        <img alt="" width="56" height="56" src="${rank.img}"><span>${short}</span></button>`;
    }).join('');
    select.addEventListener('change', () => {
      const key = select.selectedOptions[0]?.dataset.rankKey;
      card.dataset.rank = key || '';
      const rank = ranks[key];
      divs.hidden = !rank?.divisions;
      if (!divs.hidden && divs.dataset.key !== key) {
        divs.dataset.key = key;
        divs.innerHTML = `<span class="rc-label">${rcText('Дивизион','Division')}</span><div class="rc-pills" role="group" aria-label="${rcText('Дивизион','Division')}">` +
          Array.from({length:rank.divisions}, (_,i) => rank.divisions-i).map(n =>
            `<button type="button" data-div="${n}" aria-pressed="false">${roman[n]}</button>`).join('') + '</div>';
      }
    });
    card.addEventListener('click', event => {
      const btn = event.target.closest('button');
      if (!btn || btn.disabled) return;
      const {key,div,stars,step} = btn.dataset;
      const field = byId('stars-' + side);
      if (key) {
        if (key === card.dataset.rank && !card.classList.contains('rc-invalid')) {
          showStep(side);
          return;
        }
        let division = ranks[key].divisions;
        const origin = byId('stars-from');
        const minimum = side === 'to' ? (origin?.value && origin.validity.valid
          ? calculateAbsoluteStars('from') : 0) + MIN_STARS_ORDER : 0;
        while (division > 1 && rankPosition(key,division,ranks[key].starsPerDiv) < minimum) division--;
        select.value = key + '|' + (division || 'mythic');
        change(select);
        showStep(side,{push:true});
      } else if (div) {
        const value = card.dataset.rank + '|' + div;
        if (select.value === value) return;
        const previous = field.value;
        select.value = value;
        change(select);
        const next = byId('stars-' + side);
        const min = side === 'to' ? (byId('stars-from')?.validity.valid ? calculateAbsoluteStars('from') : 0)
          + MIN_STARS_ORDER - rankPosition(card.dataset.rank,Number(div),0) : 0;
        next.value = String(Math.max(min,Number(previous)));
        change(next);
      } else if (stars !== undefined) {
        field.value = stars;
        change(field);
      } else if (step) {
        // A placement win can take a requested 9 to 10. Minus must step below 9.
        const value = side === 'to' && step === '-1' && requestedCalibrationTargetStars !== null
          ? requestedCalibrationTargetStars : Number(field.value);
        field.value = String(Math.max(Number(field.dataset.lower), Math.min(Number(field.dataset.upper), value + Number(step))));
        change(field);
      }
    });
  }
  initRouteSwitch();
  initRoles();
  initHeroes();
  for (const event of ['change','input']) document.addEventListener(event, e => {
    if (e.target.closest?.('#calculator-form') && !e.target.closest('#rc-roster')) syncControls();
  });
}

function updateStarsInput(side) {
  const option = byId('rank-' + side).selectedOptions[0];
  const box = byId('stars-container-' + side);
  box.hidden = !option?.value;
  if (box.hidden) { box.replaceChildren(); return; }
  const key = option.dataset.rankKey;
  const rank = ranks[key];
  const id = 'stars-' + side;
  const title = rcText('Звёзды','Stars');
  if (rank.divisions) {
    const min = side === 'from' ? 0 : 1;
    const values = Array.from({length:rank.starsPerDiv-min+1}, (_,i) => min+i);
    box.innerHTML = `<span class="rc-label">${title}</span><select hidden id="${id}" aria-label="${title}">
      ${values.map(n => `<option value="${n}">${n}</option>`).join('')}</select>
      <div class="rc-pills" role="group" aria-label="${title}">${values.map(n =>
        `<button type="button" data-stars="${n}" aria-pressed="false">${n}<span aria-hidden="true">★</span></button>`).join('')}</div>`;
    const goal = byId('stars-to');
    const useZero = side === 'from' && goal?.value && goal.validity.valid &&
      calculateAbsoluteStars('to') - rankPosition(key,Number(option.dataset.division),0) === MIN_STARS_ORDER;
    byId(id).value = String(side === 'from' ? (useZero ? 0 : 1) : rank.starsPerDiv);
  } else {
    const origin = side === 'to' && byId('stars-from')?.validity.valid ? calculateAbsoluteStars('from') : null;
    const [lower,upper] = numericBounds(side,key,origin);
    const initial = lower <= upper ? lower : rank.from;
    box.innerHTML = `<label class="rc-label" for="${id}">${title} · ${rank.from}–${rank.to}</label>
      <div class="rc-stepper">
        <button type="button" data-step="-1" aria-label="${rcText('Убавить звезду','Remove a star')}">−</button>
        <input id="${id}" type="number" step="1" min="${rank.from}" max="${rank.to}" value="${initial}" inputmode="numeric">
        <button type="button" data-step="1" aria-label="${rcText('Добавить звезду','Add a star')}">+</button>
      </div>`;
    byId(id).addEventListener('focus', e => e.target.select());
    if (side === 'to') byId(id).addEventListener('blur', () => {
      if (requestedCalibrationTargetStars !== null) {
        updatePlacementTargetPreview();
        syncControls();
      }
    });
  }
  byId(id).dataset.committed = byId(id).value;
}

// Match the absolute coordinates of the bot. A target can be picked before the start.
function rankPosition(key, division, stars) {
  const rank = ranks[key];
  let offset = 0;
  for (const item of Object.values(RANK_STRUCTURE)) {
    if (item === rank) return offset + (item.divisions - division) * item.starsPerDiv + stars;
    offset += item.divisions * item.starsPerDiv;
  }
  return offset + 1 + stars;
}

function numericBounds(side,key,origin) {
  const rank = MYTHIC_RANKS[key];
  if (side === 'from') return [rank.from, key === 'immortal' ? rank.to - MIN_STARS_ORDER : rank.to];
  if (origin === null) return [rank.from, rank.to];
  const base = rankPosition(key,0,0);
  return [Math.max(rank.from,origin + MIN_STARS_ORDER - base),
          Math.min(rank.to,origin + MAX_STARS_ORDER - base)];
}

// A mythic number identifies its tier unambiguously. Wait for commit, not the first digit.
function alignMythicTier(side,field) {
  if (!/^\d+$/.test(field.value)) return;
  const stars = Number(field.value);
  const key = Object.keys(MYTHIC_RANKS).find(key => {
    const rank = MYTHIC_RANKS[key];
    return rank.from <= stars && stars <= rank.to;
  });
  const card = byId('rank-card-'+side);
  if (!key || card.dataset.rank === key) return;
  byId('rank-'+side).value = key+'|mythic';
  card.dataset.rank = key;
}

// Unlike the start, a non-mythic target must not use a zero-star alias.
function targetAt(position) {
  for (const [key,rank] of Object.entries(RANK_STRUCTURE)) {
    const offset = position - rankPosition(key,rank.divisions,0);
    if (offset > 0 && offset <= rank.divisions * rank.starsPerDiv) {
      const division = rank.divisions - Math.floor((offset-1)/rank.starsPerDiv);
      return {key,division,stars:(offset-1)%rank.starsPerDiv+1};
    }
  }
  const stars = position - rankPosition('mythic',0,0);
  for (const [key,rank] of Object.entries(MYTHIC_RANKS)) {
    if (stars >= rank.from && stars <= rank.to) return {key,division:0,stars};
  }
  return null;
}

function routeConflict() {
  if (!byId('rank-from')?.value || !byId('rank-to')?.value) return null;
  if (!['from','to'].every(side => /^\d+$/.test(byId('stars-'+side)?.value))) return null;
  const start = calculateAbsoluteStars('from');
  // The minimum applies to the requested target, before a +2 placement win.
  const delta = calculateAbsoluteStars('to',requestedCalibrationTargetStars) - start;
  if (delta >= MIN_STARS_ORDER && delta <= MAX_STARS_ORDER) return null;
  const far = delta > MAX_STARS_ORDER;
  const target = targetAt(start + (far ? MAX_STARS_ORDER : MIN_STARS_ORDER));
  if (!target) return null;
  const canSwap = -delta >= MIN_STARS_ORDER && -delta <= MAX_STARS_ORDER &&
    (getStarsValue('from') > 0 || byId('rank-from').selectedOptions[0].dataset.isMythic === 'true');
  const message = far ? rcText('За один заказ — до 1 000 ★','Up to 1,000 ★ per order')
    : delta <= 0 ? rcText('Цель должна быть выше текущего ранга','Choose a higher target rank')
    : rcText('До цели меньше 5 ★','The minimum gain is 5 ★');
  return {target,message,canSwap};
}

function syncControls() {
  const start = byId('stars-from');
  const validStart = start && /^\d+$/.test(start.value) && (start.type !== 'number' ||
    Number(start.value) <= MYTHIC_RANKS.immortal.to - MIN_STARS_ORDER);
  const origin = validStart ? calculateAbsoluteStars('from') : null;
  const allowed = (key,division,stars) => {
    const rank = ranks[key];
    const low = rankPosition(key,division || rank.divisions,stars ?? rank.from ?? 1);
    const high = rankPosition(key,division || 1,stars ?? rank.to ?? rank.starsPerDiv);
    return high >= (origin ?? 0) + MIN_STARS_ORDER && (origin === null || low <= origin + MAX_STARS_ORDER);
  };
  for (const side of ['from','to']) {
    const card = byId('rank-card-' + side);
    const key = card.dataset.rank;
    const rank = ranks[key];
    const option = byId('rank-' + side).selectedOptions[0];
    const div = Number(option?.dataset.division);
    const field = byId('stars-' + side);
    const goal = side === 'to';
    for (const btn of card.querySelectorAll('[data-key]')) {
      pressed(btn,btn.dataset.key === key);
      btn.disabled = goal && !allowed(btn.dataset.key);
    }
    for (const btn of card.querySelectorAll('[data-div]')) {
      pressed(btn,Number(btn.dataset.div) === div);
      btn.disabled = !!(goal && rank?.divisions && !allowed(key,Number(btn.dataset.div)));
    }
    if (!rank || !field) continue;
    const stars = Number(field.value);
    const valid = /^\d+$/.test(field.value) && (rank.divisions || (stars >= rank.from && stars <= rank.to));
    const unorderable = !goal && key === 'immortal' && stars > rank.to - MIN_STARS_ORDER;
    for (const btn of card.querySelectorAll('[data-stars]')) {
      pressed(btn,Number(btn.dataset.stars) === stars);
      btn.disabled = goal && !allowed(key,div,Number(btn.dataset.stars));
    }
    if (!rank.divisions) {
      const [min,max] = numericBounds(side,key,origin);
      const possible = min <= max;
      const label = card.querySelector('label.rc-label');
      label.textContent = rcText('Звёзды','Stars') + (possible ? ' · ' + min + '–' + max : '');
      field.dataset.lower = possible ? min : rank.from;
      field.dataset.upper = possible ? max : rank.to;
      field.min = field.dataset.lower;
      field.max = field.dataset.upper;
      for (const btn of card.querySelectorAll('[data-step]')) {
        const lowerValue = goal ? requestedCalibrationTargetStars ?? stars : stars;
        btn.disabled = !possible || (valid && (btn.dataset.step === '1' ? stars >= max : lowerValue <= min));
      }
    }
    const button = card.querySelector('.rc-rank-change');
    const picture = button.querySelector('img');
    if (picture.getAttribute('src') !== rank.img) picture.src = rank.img;
    button.querySelector('strong').textContent = rankName(rank);
    button.title = rankName(rank);
    card.classList.toggle('rc-invalid', !valid || unorderable || (goal && !allowed(key,div,requestedCalibrationTargetStars ?? stars)));
  }
  syncRouteSwitch();
}

/** A single view state for both screen sizes. Values stay in the original fields.
 * History stores navigation only. Going back never repeats a quote or opens a chat.
 */
const flow = { screen:'formats', picking:false, keyboard:false };
const otherSide = side => side === 'from' ? 'to' : 'from';
const hasRank = side => Boolean(byId('rank-'+side)?.value);
const onRank = screen => screen === 'from' || screen === 'to';
const rankValid = side => hasRank(side) && !byId('rank-card-'+side).classList.contains('rc-invalid');

function layoutName() {
  return window.matchMedia?.('(max-width:759px)').matches ? 'compact' : 'wide';
}

function firstMissingStep() {
  if (currentBoostType === 'rising') return 'rising';
  if (!rankValid('from')) return 'from';
  if (!rankValid('to') || routeConflict()) return 'to';
  return 'options';
}

function stepFocus(node) {
  if (!node) return;
  node.focus({preventScroll:true});
  // Keep the new question below the fixed site header. Never move a screen that fits.
  const bar = byId('rc-bar');
  const top = (!bar.hidden ? bar : node).getBoundingClientRect().top;
  const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
  if (top < header || node.getBoundingClientRect().top > window.innerHeight * .65) {
    window.scrollTo({top:0,behavior:'instant'});
  }
}

function showStep(screen,{picker=false,push=false,initial=false,history=true}={}) {
  const root = byId('calculator-container');
  if (!root) return;
  if (screen === 'formats') { rememberOrder(); showResume(); }
  if (screen === 'options') screen = firstMissingStep();
  if (currentBoostType === 'rising' && screen !== 'formats') screen='rising';
  if (screen !== 'result') {
    hideResult();
    hideError();
  }
  // A single eligible tier needs only the target star count.
  if (screen === 'to' && !picker && !hasRank('to') && rankValid('from')) {
    const choices = byId('rank-grid-to').querySelectorAll('[data-key]:enabled');
    if (choices.length === 1) applyRankParam('to',choices[0].dataset.key,null);
  }
  const rank = onRank(screen);
  const old = flow.screen;
  const wasPicking = flow.picking;
  flow.screen = screen;
  flow.picking = rank && (picker || !hasRank(screen));
  root.dataset.screen = screen;
  const form = byId('calculator-form');
  byId('rc-formats').hidden = screen !== 'formats';
  byId('rc-bar').hidden = screen === 'formats';
  byId('rc-switch').hidden = !rank && screen !== 'options';
  byId('rc-edit').hidden = screen !== 'result';
  form.hidden = !rank && screen !== 'options';
  byId('rising-calculator').classList.toggle('hidden',screen !== 'rising');
  byId('calculation-result').classList.toggle('hidden',screen !== 'result');
  byId('rc-options').hidden = screen !== 'options';
  const typeLabel = document.querySelector('.boost-type-btn[data-type="'+currentBoostType+'"] .btn-label').textContent;
  const mode = byId('rc-mode');
  mode.querySelector('span').textContent = screen === 'rising' ? rcText('Все форматы','All boost types') : typeLabel;
  mode.setAttribute('aria-label',rcText('Сменить формат','Change boost type')+' · '+typeLabel);
  const hero = byId('rc-hero');
  hero.hidden = currentBoostType !== 'hero' || form.hidden;
  byId('rc-roster').hidden = true;
  hero.firstElementChild.setAttribute('aria-expanded','false');
  form.classList.remove('rc-searching');
  if (screen === 'options') form.querySelector('.options-section').prepend(hero);
  else form.prepend(hero);
  if (!form.hidden) {
    updateCalibrationFields();
    syncControls();
  }
  if (history && window.history) {
    const state = {...window.history.state,boostFlow:{screen,type:currentBoostType,picker:flow.picking}};
    const method = push && (old !== screen || wasPicking !== flow.picking) ? 'pushState' : 'replaceState';
    try { window.history[method](state,''); } catch { /* Navigation still works in restricted webviews. */ }
  }
  if (old !== screen || initial) {
    window.mlbbMeasure?.('calculator_step',{step:screen,boost_type:currentBoostType,layout:layoutName()});
  }
  if (initial) return;
  const node = rank ? byId('heading-'+screen)
    : screen==='options' ? byId('rc-options-title')
    : screen==='result' ? byId('calculation-result')
    : screen==='rising' ? byId('rc-mode') : byId('rc-title');
  stepFocus(node);
  const focusArea = rank ? node.closest('section') : screen==='options' ? byId('rc-options') : node;
  if (!flow.keyboard && focusArea.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    focusArea.animate([{opacity:.67,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:155,easing:'cubic-bezier(.23,1,.32,1)'});
  }
}

function advanceRank() {
  const side = flow.screen;
  if (!onRank(side) || flow.picking || !validateSelectedStars(side)) return;
  if (!byId('rc-fix').hidden) {
    byId('rc-correct').focus();
    return;
  }
  showStep(firstMissingStep(),{push:true});
}

function correctRoute() {
  const problem = routeConflict();
  if (!problem) return;
  if (problem.canSwap) {
    const read = side => [byId('rank-'+side).value.replace('|mythic','').replace('|','-'),byId('stars-'+side).value];
    const start = read('from'), goal = read('to');
    applyRankParam('from',...goal);
    applyRankParam('to',...start);
  } else {
    const {key,division,stars} = problem.target;
    applyRankParam('to',key+(division ? '-'+division : ''),String(stars));
  }
  showStep('to');
}

function initRouteSwitch() {
  document.addEventListener('keydown',()=>{flow.keyboard=true;},true);
  document.addEventListener('pointerdown',()=>{flow.keyboard=false;},true);
  byId('rc-mode').onclick = () => showStep('formats');
  byId('rc-edit').onclick = () => {
    // The quote was pushed over its options. Replacing it would duplicate that step.
    if (window.history?.state?.boostFlow?.screen === 'result') {
      window.history.back();
    } else {
      showStep('options');
    }
  };
  byId('rc-next').onclick = advanceRank;
  byId('rc-correct').onclick = correctRoute;
  byId('rc-manual').onclick = () => showStep('to',{picker:true});
  byId('rc-overview').addEventListener('click',e=>{
    const button = e.target.closest('[data-edit]');
    if (button) showStep(button.dataset.edit);
  });
  for (const btn of byId('rc-switch').querySelectorAll('button')) {
    btn.onclick = () => {
      const side = btn.dataset.side;
      if (side === flow.screen && !flow.picking) return;
      if (side === 'to' && hasRank('from') && !rankValid('from')) {
        showStep('from');
        validateSelectedStars('from');
        return;
      }
      showStep(side,{push:flow.screen !== 'options'});
    };
  }
  window.addEventListener('popstate',event=>{
    const saved=event.state?.boostFlow;
    if (!saved || !Object.hasOwn(BOOST_TYPES,saved.type)) return;
    if (saved.screen !== 'formats') selectBoostType(saved.type);
    const screen = saved.screen==='result' ? 'options' : saved.screen;
    showStep(screen,{history:false,picker:saved.picker});
  });
  bindQrToggle();
  for (const link of document.querySelectorAll('#order-btn,[data-rs-order],#rs-championship a')) {
    link.addEventListener('click', () => window.mlbbMeasure?.('calculator_order_click', {
      boost_type: currentBoostType, layout: layoutName(),
      ...(currentBoostType === 'rising' ? {rising_view:link.closest('.rs-final')?'final':'stages'} : {})
    }));
  }
}

function rankDetail(side) {
  const data = byId('rank-'+side).selectedOptions[0].dataset;
  const rank = ranks[data.rankKey];
  const text = byId('rank-card-'+side).querySelector('[data-key="'+data.rankKey+'"] span').textContent;
  const division = data.division ? ' '+roman[data.division] : '';
  const stars = byId('stars-'+side).value;
  return {rank,short:text+division,name:rankName(rank)+division,stars};
}

function rankPicture(rank,size) {
  const img = new Image(size,size);
  img.src=rank.img;
  img.alt='';
  img.onerror=()=>img.remove();
  return img;
}

function renderPair(root, editable) {
  const [a,b]=['from','to'].map(rankDetail);
  const delta=calculateAbsoluteStars('to')-calculateAbsoluteStars('from');
  const key=[a.name,a.stars,b.name,b.stars,delta].join('/');
  if (root.dataset.pair === key) return;
  root.dataset.pair=key;
  root.dataset.copy=a.name+' '+a.stars+'★ → '+b.name+' '+b.stars+'★';
  const gain=document.createElement('span');
  gain.className='rc-gain';
  gain.innerHTML='<span></span><svg aria-hidden="true" viewBox="0 0 90 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 9h86M81 3l6 6-6 6"/></svg>';
  gain.firstElementChild.textContent='+'+delta+' ★';
  const nodes=[a,b].map(({rank,name,short,stars},i)=>{
    const node=document.createElement(editable?'button':'div');
    const side=i?'to':'from';
    const title=byId('heading-'+side).textContent+' · '+name+' · '+stars+' ★';
    if (editable) {
      node.type='button';
      node.dataset.edit=side;
      node.setAttribute('aria-label',rcText('Изменить','Change')+' · '+title);
    }
    node.title=title;
    const label=document.createElement('span');
    label.textContent=short;
    const count=document.createElement('strong');
    count.textContent=stars+' ★';
    node.append(rankPicture(rank,72),label,count);
    if (editable) {
      const action=document.createElement('span');
      action.className='rc-edit-label';
      action.append(byId('rc-edit').querySelector('svg').cloneNode(true),rcText('Изменить','Edit'));
      node.append(action);
    }
    return node;
  });
  root.replaceChildren(nodes[0],gain,nodes[1]);
}

function syncRouteSwitch() {
  const {screen,picking}=flow;
  const rank=onRank(screen);
  const ready=hasRank('from') && hasRank('to');
  const editing=document.activeElement?.dataset?.edited;
  const problem=ready && !editing && rankValid('from') && routeConflict();
  const valid=ready && rankValid('from') && rankValid('to') && !problem;
  const nav=byId('rc-switch');
  for (const button of nav.querySelectorAll('button')) {
    const step=button.dataset.side;
    if (step===screen) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
    button.disabled=step==='options' && !valid;
    button.classList.toggle('is-done',step!==screen && onRank(step) && rankValid(step));
  }
  for(const side of ['from','to']){
    const card=byId('rank-card-'+side);
    card.hidden=side!==screen;
    if(card.hidden)continue;
    const grid=card.querySelector('.rc-ranks');
    const count=grid.querySelectorAll('button:enabled').length;
    const changeBtn=card.querySelector('.rc-rank-change');
    grid.dataset.count=String(count);
    grid.hidden=!picking;
    changeBtn.disabled=count===1 && rankValid(side);
    card.querySelector('.rc-adjust').hidden=picking;
    card.querySelector('.rc-keep').hidden=!picking || !hasRank(side);
    const ref=card.querySelector('.rc-reference');
    const other=otherSide(side);
    ref.hidden=!hasRank(other);
    if (!ref.hidden) {
      const detail=rankDetail(other);
      const text=detail.short+' · '+detail.stars+' ★';
      if (ref.dataset.value!==text) {
        ref.dataset.value=text;
        ref.replaceChildren(rankPicture(detail.rank,28),text);
        ref.setAttribute('aria-label',rcText('Изменить','Change')+' · '+byId('heading-'+other).textContent+' · '+text);
        ref.onclick=()=>showStep(other);
      }
    }
  }
  const fix=byId('rc-fix');
  fix.hidden=!problem || picking || (!rank && screen!=='options');
  if (!fix.hidden) {
    const {key,division,stars}=problem.target;
    const name=byId('rank-card-to').querySelector('[data-key="'+key+'"] span').textContent+(division?' '+roman[division]:'');
    fix.querySelector('p').textContent=problem.message;
    const action=byId('rc-correct');
    action.textContent=problem.canSwap ? rcText('Поменять ранги местами','Swap ranks')
      : rcText('Новая цель','New target')+' · '+name+' '+stars+' ★';
    if (!problem.canSwap) action.prepend(rankPicture(ranks[key],28));
  }
  const next=byId('rc-next');
  next.hidden=!rank || picking || !fix.hidden;
  if (!next.hidden) next.querySelector('span').textContent=hasRank(otherSide(screen))
    ? rcText('К расчёту','Review boost') : screen==='from' ? rcText('Выбрать цель','Choose target') : rcText('Указать текущий ранг','Choose current rank');
  if (screen==='options' && valid) renderPair(byId('rc-overview'),true);
  byId('calculate-btn').hidden=screen!=='options' || !fix.hidden;
}

function initRoles() {
  const panel = document.createElement('div');
  panel.className = 'party-options';
  panel.id = 'execution-options';
  panel.hidden = true;
  panel.setAttribute('data-i18n-skip','');
  const label = document.createElement('span');
  label.textContent = rcText('Роль бустера','Booster role');
  const select = byId('party-role').cloneNode(true);
  select.id = 'execution-role';
  select.removeAttribute('aria-describedby');
  panel.append(label,select);
  byId('party-options').before(panel);
  renderRoles(select, label.textContent, false);
  renderRoles(byId('party-role'), rcText('Ваша роль в пати','Your role'), true);
}

const lanes = {
  fighter:['exp','Боец','EXP'], mage:['mid','Мидер','Mid'], roamer:['roam','Роумер','Roam'],
  marksman:['gold','Стрелок','Gold'], jungler:['jungle','Лесник','Jungle']
};
function renderRoles(select, name, party) {
  const box = document.createElement('div');
  box.className = 'rc-roles';
  box.setAttribute('data-i18n-skip','');
  box.setAttribute('role','group');
  box.setAttribute('aria-label',name);
  for (const role of [...Object.keys(lanes),'']) {
    const option = [...select.options].find(item => item.value === role);
    if (!option) continue;
    const label = role ? rcText(lanes[role][1],lanes[role][2]) : rcText('Решу позже','Decide later');
    if (!party) option.textContent = label;
    const icon = role
      ? `<img width="24" height="24" alt="" src="/images/mlbb/filters/${lanes[role][0]}.webp">`
      : '<i class="fas fa-clock" aria-hidden="true"></i>';
    const rate = party && PARTY_RATES[role];
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.role = role;
    pressed(button,select.value === role);
    button.innerHTML = icon+'<span>'+label+'</span>'+(rate ? '<small>+'+rate+'%</small>' : '');
    box.append(button);
  }
  select.hidden = true;
  byId('party-hint').hidden = true;
  select.after(box);
  box.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || select.value === btn.dataset.role) return;
    select.value = btn.dataset.role;
    change(select);
    for (const item of box.children) pressed(item, item === btn);
  });
}

let orderHeroes = [];
function initHeroes() {
  const root = byId('rc-hero');
  orderHeroes = JSON.parse(root.dataset.roster || '[]')
    .sort((a,b) => rcText(a.ru,a.en).localeCompare(rcText(b.ru,b.en),rcText('ru','en')));
  const choose = rcText('Выбрать героя','Choose a hero');
  root.innerHTML = `<button type="button" aria-expanded="false" aria-controls="rc-roster">${choose}</button>
    <div id="rc-roster" hidden><input type="search" autocomplete="off" placeholder="${rcText('Поиск героя','Search heroes')}" aria-label="${rcText('Поиск героя','Search heroes')}">
    <button id="rc-later" type="button" hidden>${rcText('Выбрать позже в Telegram','Choose later on Telegram')}</button>
    <div class="rc-list"></div></div>`;
  const trigger = root.firstElementChild;
  const panel = byId('rc-roster');
  const input = panel.firstElementChild;
  const list = panel.lastElementChild;
  const heroes = orderHeroes;
  function show(open) {
    trigger.setAttribute('aria-expanded',String(open));
    panel.hidden = !open;
    byId('calculator-form').classList.toggle('rc-searching',open);
    if (open && window.matchMedia('(pointer: fine)').matches) input.focus({preventScroll:true});
    else if (!open) trigger.focus({preventScroll:true});
  }
  byId('rc-later').onclick = () => {
    selectedHero = null;
    refresh();
    show(false);
    hideResult();
    hideError();
  };
  function refresh() {
    byId('rc-later').hidden = !selectedHero;
    trigger.textContent = selectedHero ? (selectedHero.name || selectedHero.slug) : choose;
    if (selectedHero) {
      const img = new Image(36,36);
      img.alt = '';
      img.onerror = () => img.remove();
      img.src = '/images/heroes/' + selectedHero.slug + '.webp';
      trigger.prepend(img);
    }
    const hint = document.createElement('small');
    hint.textContent = selectedHero ? rcText('Изменить','Change') : rcText('Можно позже','Optional');
    trigger.append(hint);
  }
  function filter() {
    const normalize = value => value.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]/gu,'');
    const query = normalize(input.value);
    list.replaceChildren();
    for (const hero of heroes || []) {
      if (![hero.ru,hero.en,hero.slug].some(value => normalize(value).includes(query))) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = rcText(hero.ru,hero.en);
      const img = new Image(40,40);
      img.loading = 'lazy';
      img.alt = '';
      img.src = '/images/heroes/' + hero.slug + '.webp';
      button.prepend(img);
      pressed(button, hero.slug === selectedHero?.slug);
      button.onclick = () => {
        selectedHero = {slug:hero.slug,name:rcText(hero.ru,hero.en)};
        refresh();
        show(false);
        hideResult();
        hideError();
      };
      list.append(button);
    }
    if (!list.childElementCount) list.textContent = rcText('Герой не найден','No heroes found');
    list.scrollTop = 0;
  }
  trigger.onclick = () => {
    if (!panel.hidden) return show(false);
    input.value = '';
    show(true);
    filter();
  };
  input.oninput = filter;
  panel.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); show(false); }
    if (e.target !== input || !['Enter','ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    const first = list.querySelector('button');
    if (first && e.key === 'Enter' && list.childElementCount === 1) first.click();
    else first?.focus();
  };
  document.addEventListener('click', e => {
    if (!panel.hidden && !root.contains(e.target)) {
      panel.hidden = true;
      byId('calculator-form').classList.remove('rc-searching');
      trigger.setAttribute('aria-expanded','false');
    }
  });
  refreshHero = refresh;
  queueMicrotask(refresh);
}


function getStarsValue(type) {
  const starsEl = document.getElementById(`stars-${type}`);
  if (!starsEl) return 1;
  const value = starsEl.value;
  if (value === '') return 1;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 1 : parsed;
}

/**
 * Вычисление абсолютных звёзд
 */
function calculateAbsoluteStars(type, starsOverride = null) {
  const rankSelect = document.getElementById(`rank-${type}`);
  
  if (!rankSelect) return 0;

  const option = rankSelect.options[rankSelect.selectedIndex];
  if (!option || !option.value) return 0;

  const rankKey = option.dataset.rankKey;
  const stars = starsOverride === null ? getStarsValue(type) : starsOverride;
  return rankPosition(rankKey, Number(option.dataset.division), stars);
}

// Only calculator choices are retained. Never store a quoted amount or an order URL.
const draftKey = 'mlbb.order.v1';
let memoryDraft;
let refreshHero;
function writeOrderFields(p) {
  const type = currentBoostType;
  p.set('type',type);
  p.set('step',flow.screen);
  if (type === 'rising') {
    for (const key of ['view','mode','stage','wins']) {
      const attr = 'data-rs-' + key;
      const value = document.querySelector('['+attr+'][aria-pressed=true]')?.getAttribute(attr);
      if (value) p.set(key,value);
    }
  } else {
    if (type === 'hero' && selectedHero) p.set('hero',selectedHero.slug);
    const role = partyRole(type) || executionRole(type);
    if (role) p.set('role',role);
    if (type !== 'party' && byId('weak-account').checked) p.set('weak','1');
    for (const side of ['from','to']) {
      const rank = byId('rank-'+side).value;
      if (!rank) continue;
      p.set(side,rank.replace('|mythic','').replace('|','-'));
      const stars = byId('stars-'+side).value;
      p.set(side==='from'?'fs':'ts',side==='to' ? requestedCalibrationTargetStars ?? stars : stars);
    }
    if (calibrationStatus()) {
      p.set('placement',calibrationStatus());
      const field = byId('calibration-matches');
      if (!byId('calibration-progress').classList.contains('hidden') && field.value) p.set('matches',field.value);
    }
    if (byId('calculation-result').classList.contains('hidden')) p.set('draft','1');
  }
  if (flow.picking) p.set('picker','1');
}

function rememberOrder() {
  const p = flow.screen === 'formats' ? memoryDraft : new URLSearchParams();
  if (!p) return true;
  if (flow.screen !== 'formats') writeOrderFields(p);
  memoryDraft = p;
  try {
    sessionStorage.setItem(draftKey,p.toString());
    return true;
  } catch { return false; } // In-page return still works.
}

function readOrder() {
  if (memoryDraft) return memoryDraft;
  try {
    const p = new URLSearchParams(sessionStorage.getItem(draftKey) || '');
    if (Object.hasOwn(BOOST_TYPES,p.get('type')) &&
        ['from','to','options','result','rising'].includes(p.get('step'))) return p;
  } catch { /* Optional tab storage. */ }
}

function confirmReset(open, focus = true) {
  const discard = byId('rc-discard');
  discard.hidden = open;
  discard.setAttribute('aria-expanded', String(open));
  byId('rc-reset-check').hidden = !open;
  if (focus) (open ? byId('rc-cancel') : discard).focus({preventScroll:true});
}

function showResume() {
  confirmReset(false, false);
  const box = byId('rc-saved');
  const p = readOrder();
  box.hidden = !p;
  if (!p) return;
  const type = p.get('type');
  const label = document.querySelector('.boost-type-btn[data-type="'+type+'"] .btn-label').textContent;
  const detail = side => {
    const [key,div] = (p.get(side)||'').split('-');
    const stars = p.get(side==='from'?'fs':'ts');
    if (!Object.hasOwn(ranks,key) || !/^\d{1,4}$/.test(stars)) return '';
    const name=byId('rank-grid-'+side).querySelector('[data-key="'+key+'"] span').textContent;
    return name+(roman[Number(div)]?' '+roman[Number(div)]:'')+' '+stars+' ★';
  };
  const from = detail('from'), to = detail('to');
  let summary = from && to ? from+' → '+to : from ? rcText('Сейчас · ','Current · ')+from
    : to ? rcText('Цель · ','Target · ')+to : '';
  if (type==='rising') summary = p.get('view')==='final' ? rcText('Финал','Final') :
    rcText('Этап ','Stage ')+p.get('stage');
  if (type==='hero' && !summary) {
    const hero=orderHeroes.find(h=>h.slug===p.get('hero'));
    if (hero) summary=rcText(hero.ru,hero.en);
  }
  byId('rc-resume').querySelector('strong').textContent = p.get('step')==='result'
    ? rcText('Вернуться к цене','Return to price') : rcText('Продолжить расчёт','Continue calculation');
  byId('rc-resume').querySelector('span').textContent = [label,summary].filter(Boolean).join(' · ');
}

function bindReturn() {
  window.addEventListener('pagehide',rememberOrder);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) rememberOrder();
    else if (flow.screen==='formats') showResume();
  });
  document.addEventListener('click',e=>{
    const link=e.target.closest?.('a[href]');
    if (!link) return;
    const saved=rememberOrder();
    // A noopener tab cannot see the previous tab's session storage.
    if (link.matches('.channel-link.reviews') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      link.target = saved ? '_self' : '_blank';
    }
  },true);
  byId('rc-resume').onclick = () => {
    const p=readOrder();
    if (!p) return showResume();
    window.mlbbMeasure?.('calculator_resume',{step:p.get('step'),boost_type:p.get('type')});
    if (p === memoryDraft) {
      const price = p.get('step')==='result';
      showStep(price?'options':p.get('step'),{picker:p.get('picker')==='1',push:true});
      if (price && flow.screen==='options') calculatePrice();
    } else {
      parseUrlParams(p,true);
      refreshHero();
    }
  };
  byId('rc-discard').onclick = () => confirmReset(true);
  byId('rc-cancel').onclick = () => confirmReset(false);
  byId('rc-reset-check').onkeydown = event => {
    if (event.key === 'Escape') confirmReset(false);
  };
  byId('rc-reset').onclick = () => {
    if (byId('rc-reset-check').hidden || flow.screen !== 'formats') return;
    memoryDraft = null;
    try { sessionStorage.removeItem(draftKey); } catch {}
    resetCalibrationSelection();
    for (const side of ['from','to']) {
      const field=byId('rank-'+side);
      field.value='';
      change(field);
    }
    selectedHero=null;
    refreshHero();
    byId('weak-account').checked=false;
    for (const id of ['party-options','execution-options']) byId(id).querySelector('[data-role=""]').click();
    for (const key of ['view','mode','stage','wins']) {
      byId('rising-calculator').querySelector('[data-rs-'+key+'][data-initial]')?.click();
    }
    selectBoostType('standard');
    // Reloading after a reset must not restore a quote from the original link.
    const url = new URL(location.href);
    clearOrderFields(url.searchParams);
    try { history.replaceState(history.state,'',url.href); } catch {}
    showStep('formats');
    window.mlbbMeasure?.('calculator_restart',{layout:layoutName()});
  };
}

function clearOrderFields(p) {
  for (const key of ['type','step','picker','hero','hn','from','fs','to','ts','role','weak','placement','matches','wins','mode','stage','view','draft']) p.delete(key);
}

// Use the edited order for language links, including opening them in a new tab.
function initLanguageLinks() {
  for (const link of document.querySelectorAll('.lang-switcher a[data-lang]')) {
    function update() {
      const url = new URL(location.href);
      url.pathname = link.pathname;
      const p = url.searchParams;
      p.delete('lang');
      clearOrderFields(p);
      if (flow.screen !== 'formats') writeOrderFields(p);
      link.href = url.href;
    }
    for (const event of ['pointerdown','focus','contextmenu']) link.addEventListener(event,update);
    link.addEventListener('click',event => {
      update();
      // locale.js would navigate with the original query instead.
      event.stopPropagation();
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        try { localStorage.setItem('mlbb_lang',link.dataset.lang); } catch {}
      }
    });
    update();
  }
}

function parseUrlParams(params = new URLSearchParams(window.location.search), resuming = false) {
  const type = params.get('type');
  
  if (type === 'hero' || !type) {
    readHeroParam(params);
    if (!resuming && type==='hero' && !params.has('hero') && document.referrer) {
      const source = new URL(document.referrer);
      const slug = source.origin === location.origin &&
        source.pathname.match(/^\/(?:en\/)?(?:heroes|skins)\/([a-z0-9-]+)(?:\.html|\/[^/]+\.html)$/)?.[1];
      if (slug) readHeroParam(new URLSearchParams({hero:slug}));
    }
  }
  if (type && Object.hasOwn(BOOST_TYPES, type)) {
    selectBoostType(type);
  }
  if (type === 'rising') {
    if (resuming) {
      for (const key of ['view','mode','stage','wins']) {
        const attr='data-rs-'+key;
        [...byId('rising-calculator').querySelectorAll('['+attr+']')].find(el=>el.getAttribute(attr)===params.get(key))?.click();
      }
    }
    showStep(params.get('step')==='formats'?'formats':'rising',{initial:!resuming,push:resuming});
    return;
  }
  if (!type && selectedHero) selectBoostType('hero');
  // Route prefill from guide tools: ?from=legend-5&fs=1&to=glory&ts=60
  // When a link brings both ranks, the reader sees the price without another tap.
  if (type !== 'rising') {
    const fromApplied = applyRankParam('from', params.get('from'), params.get('fs'));
    const toApplied = applyRankParam('to', params.get('to'), params.get('ts'));
    const role = params.get('role');
    if (Object.hasOwn(PARTY_RATES,role) && ['role','party'].includes(type)) {
      const panel = byId(type==='role'?'execution-options':'party-options');
      panel.querySelector('[data-role="'+role+'"]')?.click();
    }
    if (params.get('weak')==='1' && type!=='party') byId('weak-account').checked = true;
    const placement = params.get('placement');
    if (['passed','active'].includes(placement) && !routeConflict() && needsCalibrationQuestion()) {
      byId('calibration-status-'+placement).click();
      const field = byId('calibration-matches');
      const value = params.get('matches');
      if (!byId('calibration-progress').classList.contains('hidden') && value && [...field.options].some(o=>!o.disabled && o.value===value)) {
        field.value = value;
        change(field);
      }
    }
    syncControls();
    const step = params.get('step');
    const known = Object.hasOwn(BOOST_TYPES,type) || fromApplied || toApplied || selectedHero;
    const screen = step==='formats' || !known ? 'formats' : onRank(step) ? step
      : hasRank('from') && !fromApplied ? 'from'
      : rankValid('from') && hasRank('to') && !toApplied ? 'to' : firstMissingStep();
    showStep(screen,{initial:!resuming,push:resuming,picker:params.get('picker')==='1'});
    if (screen==='options' && fromApplied && toApplied && params.has('fs') && params.has('ts') && params.get('draft')!=='1') {
      const revision = calculationRevision;
      setTimeout(() => {
        if (revision !== calculationRevision) return;
        // A prefilled route is not a failed submission. Show the unanswered question first.
        try { readCalibration(); }
        catch {
          byId('calibration-card').scrollIntoView({block:'center',behavior:'instant'});
          return;
        }
        calculatePrice();
      }, 0);
    }
  }
}

// The catalogue is embedded at build time so old links always use the localised name.
function readHeroParam(params) {
  const slug = params.get('hero') || '';
  const hero = orderHeroes.find(item => item.slug === slug);
  selectedHero = hero ? {slug, name:rcText(hero.ru,hero.en)} : null;
}

function activeHeroName() {
  return currentBoostType === 'hero' && selectedHero ? selectedHero.name : '';
}

function applyRankParam(type, rankParam, starsParam) {
  if (!rankParam || !/^[a-z]+(?:-[1-5])?$/.test(rankParam)) return false;
  const select = document.getElementById(`rank-${type}`);
  if (!select) return false;
  const value = rankParam.includes('-') ? rankParam.replace('-', '|') : `${rankParam}|mythic`;
  const option = [...select.options].find(item => item.value === value && !item.disabled);
  if (!option) return false;
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  const stars = Number(starsParam);
  const field = document.getElementById(`stars-${type}`);
  if (!field || starsParam === null || starsParam === '') return true;
  if (!/^\d+$/.test(starsParam) || !Number.isInteger(stars)) return false;
  if (field.tagName === 'SELECT' && ![...field.options].some(item => item.value === String(stars))) return false;
  field.value = String(stars);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

const PARTY_RATES = Object.freeze({ fighter: 0, mage: 0, roamer: 0, marksman: 20, jungler: 30 });
function partyRole(type) {
  const role = document.getElementById('party-role')?.value;
  return type === 'party' && Object.hasOwn(PARTY_RATES, role) ? role : '';
}
function executionRole(type) {
  const role = byId('execution-role')?.value;
  return type === 'role' && Object.hasOwn(PARTY_RATES, role) ? role : '';
}
function executionLabel() {
  return executionRole('role')
    ? rcText('Роль бустера · ', 'Booster role · ') + byId('execution-role').selectedOptions[0].textContent
    : rcText('Выбор роли в Telegram', 'Role to be confirmed');
}
function orderAmounts(base, role) {
  const markup = Math.round(base * (PARTY_RATES[role] || 0) / 100);
  const total = base + markup;
  // Same whole-ruble discount as the bot: round the discount before subtracting it.
  return { total, payable: total - Math.round(total * DISCOUNT_PERCENT / 100) };
}
function updatePartyOptions(type) {
  const execution = byId('execution-options');
  if (execution) execution.hidden = type !== 'role';
  document.getElementById('party-options')?.classList.toggle('hidden', type !== 'party');
  document.getElementById('weak-option')?.classList.toggle('hidden', type === 'party');
}
function renderPartyResult() {
  const party = currentBoostType === 'party';
  const role = partyRole(currentBoostType);
  document.querySelectorAll('.party-from').forEach(el => el.classList.toggle('hidden', !party || !!role));
  const note = document.getElementById('party-note');
  if (!note) return;
  note.classList.toggle('hidden', !party);
  note.textContent = !party ? '' : role
    ? (isEnglishPage() ? 'Your role: ' : 'Ваша роль: ') + document.getElementById('party-role').selectedOptions[0].textContent
    : document.getElementById('party-hint').textContent;
  if (role) showReceiptImage(note,'/images/mlbb/filters/'+lanes[role][0]+'.webp');
}

function showReceiptImage(node,src) {
  const image = new Image(24,24);
  image.src = src;
  image.alt = '';
  image.onerror = () => image.remove();
  node.prepend(image);
}

function selectBoostType(type) {
  if (!Object.hasOwn(BOOST_TYPES,type)) return;
  currentBoostType = type;
  updatePartyOptions(type);
  
  document.querySelectorAll('.boost-type-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === type);
    btn.setAttribute('aria-pressed', String(btn.dataset.type === type));
  });

  const calculatorForm = document.getElementById('calculator-form');
  const risingCalculator = document.getElementById('rising-calculator');

  if (type === 'rising') {
    calculatorForm?.classList.add('hidden');
    risingCalculator?.classList.remove('hidden');
  } else {
    calculatorForm?.classList.remove('hidden');
    risingCalculator?.classList.add('hidden');
  }
  
  document.getElementById('rc-hero')?.toggleAttribute('hidden', type !== 'hero');
  if (type !== 'hero' && byId('rc-roster')) {
    byId('rc-roster').hidden = true;
    byId('rc-hero').firstElementChild.setAttribute('aria-expanded','false');
  }
  hideResult();
  hideError();
  if (type !== 'rising') updateCalibrationFields();
  if (byId('rc-switch')) syncControls();
}

/**
 * Формирование строки ранга для API
 */
function buildRankString(type, starsOverride = null) {
  const rankSelect = document.getElementById(`rank-${type}`);
  
  if (!rankSelect) return '';

  const option = rankSelect.options[rankSelect.selectedIndex];
  if (!option || !option.value) return '';

  const rankKey = option.dataset.rankKey;
  const isMythic = option.dataset.isMythic === 'true';
  const stars = starsOverride === null ? getStarsValue(type) : starsOverride;
  
  if (isMythic) {
    const rankName = MYTHIC_RANKS[rankKey]?.name || rankKey;
    return `${rankName} ${stars}`;
  } else {
    const division = parseInt(option.dataset.division) || 1;
    const divRoman = ['I', 'II', 'III', 'IV', 'V'][division - 1];
    const rankName = RANK_STRUCTURE[rankKey]?.name || rankKey;
    return `${rankName} ${divRoman} ${stars} звезд`;
  }
}

function validateSelectedStars(type) {
  const option = document.getElementById(`rank-${type}`)?.selectedOptions[0];
  if (!option) return false;
  if (option.dataset.isMythic !== 'true') {
    const stars = document.getElementById('stars-' + type)?.value;
    if (stars !== '' && Number.isInteger(Number(stars)) && Number(stars) >= (type === 'from' ? 0 : 1)
        && Number(stars) <= Number(option.dataset.maxStars ?? 5)) return true;
    showError(isEnglishPage() ? 'Choose stars' : 'Выберите звёзды', 'stars-' + type);
    return false;
  }
  const field = document.getElementById(`stars-${type}`);
  const value = Number(field?.value);
  const min = Number(field?.dataset?.lower ?? option.dataset.minStars);
  const max = Number(field?.dataset?.upper ?? option.dataset.maxStars);
  if (/^\d+$/.test(field?.value) && Number.isInteger(value) && value >= min && value <= max) return true;
  showError(
    isEnglishPage() ? `Enter a whole number from ${min} to ${max}.`
      : `Укажите целое число звёзд от ${min} до ${max}.`,
    `stars-${type}`,
  );
  return false;
}

/**
 * Расчёт стоимости
 */
async function calculatePrice() {
  const boostType = currentBoostType;
  if (boostType === 'rising' || byId('calculate-btn')?.disabled) return;
  const heroPicker = byId('rc-roster');
  if (heroPicker && !heroPicker.hidden) {
    heroPicker.hidden = true;
    byId('calculator-form').classList.remove('rc-searching');
    byId('rc-hero').firstElementChild.setAttribute('aria-expanded','false');
  }
  const dimensions = { boost_type: boostType, layout: layoutName() };
  const reportError = reason => window.mlbbMeasure?.('calculator_error', { ...dimensions, error_kind: reason });
  window.mlbbMeasure?.('calculator_attempt', dimensions);
  hideError();
  const rankFrom = buildRankString('from');
  const rankTo = buildRankString('to', requestedCalibrationTargetStars);
  const isWeakAccount = boostType !== 'party' && !!document.getElementById('weak-account')?.checked;

  if (!rankFrom) {
    reportError('current_rank');
    showError(rcText('Выберите текущий ранг','Choose your current rank'), 'rank-from');
    return;
  }
  
  if (!validateSelectedStars('from')) {
    reportError('invalid_stars');
    return;
  }
  if (!rankTo) {
    reportError('target_rank');
    showError(rcText('Выберите желаемый ранг','Choose a target rank'), 'rank-to');
    return;
  }

  if (!validateSelectedStars('to')) {
    reportError('invalid_stars');
    return;
  }

  const fromStars = calculateAbsoluteStars('from');
  const toStars = calculateAbsoluteStars('to', requestedCalibrationTargetStars);
  const starsDiff = toStars - fromStars;
  
  if (starsDiff <= 0) {
    reportError('rank_order');
    showError(rcText('Выберите цель выше текущего ранга','Choose a higher target rank'), 'rank-to');
    return;
  }

  if (starsDiff < MIN_STARS_ORDER) {
    reportError('minimum_stars');
    showError(rcText('Выберите цель минимум на 5 звёзд выше', 'Choose a target at least 5 stars higher'), 'stars-to');
    return;
  }

  if (starsDiff > MAX_STARS_ORDER) {
    reportError('maximum_stars');
    showError(isEnglishPage() ? 'Up to 1,000 stars per order.' : 'За один заказ можно поднять до 1 000 звёзд.', 'stars-to');
    return;
  }
  let calibration;
  try {
    calibration = readCalibration();
  } catch (error) {
    reportError('calibration');
    showError(error.message, error.fieldId);
    return;
  }

  const orderUrl = isEnglishPage() ? OWNER_DM_URL : buildBotOrderUrl(boostType, isWeakAccount, calibration);

  const calculateBtn = document.getElementById('calculate-btn');
  const btnContent = calculateBtn.querySelector('.btn-content');
  const btnLoading = calculateBtn.querySelector('.btn-loading');
  
  hideResult();
  hideError();
  const revision = calculationRevision;
  const controller = window.AbortController ? new window.AbortController() : null;
  const timeout = controller && window.setTimeout(() => controller.abort(), 15000);
  pendingQuote = () => {
    if (controller) window.clearTimeout(timeout);
    controller?.abort();
    btnContent?.classList.remove('hidden');
    btnLoading?.classList.add('hidden');
    calculateBtn.disabled = false;
    pendingQuote = null;
  };
  // Показываем загрузку
  if (btnContent && btnLoading) {
    btnContent.classList.add('hidden');
    btnLoading.classList.remove('hidden');
  } else {
    calculateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Расчёт...';
  }
  calculateBtn.disabled = true;

  try {
    const response = await fetch(CALCULATE_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rank_from: rankFrom,
        rank_to: rankTo,
        boost_type: BOOST_TYPES[boostType].apiType,
        weak_account_markup: isWeakAccount ? 10 : 0,
        calibration
      }),
      signal: controller?.signal,
      mode: 'cors'
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const result = await response.json();
    if (revision !== calculationRevision) return;

    if (result.success && Number.isSafeInteger(result.total) && result.total > 0) {
      const orderButton = document.getElementById('order-btn');
      if (orderButton) orderButton.href = window.mlbbSiteBotLink?.(orderUrl) || orderUrl;
      displayResult(
        result.total, 
        result.estimated_time || 'уточняется',
        result.winrate || 'уточняется',
        result, calibration
      );
      // Let translation observers finish with the result card before reading it for the message and the QR code.
      await new Promise(resolve => setTimeout(resolve, 0));
      if (revision !== calculationRevision) return;
      if (orderButton && isEnglishPage()) orderButton.href = englishOrderMessage(boostType, isWeakAccount);

      window.mlbbMeasure?.('calculator_result', dimensions);
    } else {
      reportError('api_rejected');
      showError(document.documentElement.lang === 'en'
        ? 'Could not calculate the price. Check your selected ranks and try again.'
        : 'Не удалось рассчитать стоимость. Проверьте выбранные ранги и попробуйте ещё раз.');
    }
  } catch (error) {
    if (revision !== calculationRevision) return;
    reportError('request_failed');
    console.error('Ошибка расчёта:', error);
    
    showError(rcText('Не удалось получить цену. Повторите расчёт или','Price unavailable. Try again or'));
    const errorBox = byId('form-error');
    if (errorBox) {
      const link = document.createElement('a');
      link.textContent = rcText('узнайте цену в Telegram','ask on Telegram');
      link.href = isEnglishPage()
        ? ownerMessageUrl(`Hello! Could you quote a ${boostType} boost from ${rankFrom} to ${rankTo}?` +
          (isWeakAccount ? ' Weak account.' : '') + (selectedHero && boostType === 'hero' ? ' Hero: ' + selectedHero.slug : '') +
          (partyRole(boostType) ? ' My role: ' + partyRole(boostType) : '') +
          (executionRole(boostType) ? ' Booster role: ' + executionRole(boostType) : ''))
        : window.mlbbSiteBotLink?.(orderUrl) || orderUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      errorBox.append(' ', link);
    }
  } finally {
    if (revision === calculationRevision) pendingQuote?.();
  }
}

function buildBotOrderUrl(boostType, weakAccount, calibration) {
  const rankToken = (type, starsOverride = null) => {
    const option = document.getElementById(`rank-${type}`).selectedOptions[0];
    const rank = RANK_STRUCTURE[option.dataset.rankKey] || MYTHIC_RANKS[option.dataset.rankKey];
    const division = option.dataset.isMythic === 'true' ? 0 : Number(option.dataset.division);
    const stars = starsOverride === null ? getStarsValue(type) : starsOverride;
    return `${rank.order}-${division}-${stars}`;
  };
  const type = { standard: 's', role: 'r', party: 'p', hero: 'h' }[boostType];
  const status = { passed: 'p', active: 'a' }[calibration?.status] || 'n';
  const payload = `siteq1_${type}_${rankToken('from')}_${rankToken('to', requestedCalibrationTargetStars)}_${weakAccount && boostType !== 'party' ? 1 : 0}_${status}_${calibration?.matches_played || 0}_${calibration?.wins_played || 0}${boostType === 'hero' && selectedHero ? `_${selectedHero.slug}` : ''}`;
  const role = partyRole(boostType) || executionRole(boostType);
  return `https://t.me/cla1ve_boost_bot?start=${payload}${role ? '_' + role : ''}`;
}

function displayResult(originalPrice, estimatedTime, winrate, calculation, placement) {
  const resultBlock = document.getElementById('calculation-result');
  const resultType = document.getElementById('result-type');
  const resultRoute = document.getElementById('result-route');
  const originalPriceEl = document.getElementById('original-price');
  const discountedPriceEl = document.getElementById('discounted-price');
  const resultTime = document.getElementById('result-time');
  const resultWinrate = document.getElementById('result-winrate');

  const amounts = orderAmounts(originalPrice, partyRole(currentBoostType));
  originalPrice = amounts.total;
  const discountedPrice = amounts.payable;
  renderPartyResult();

  // Remember raw RUB amounts so we can re-render on language/rate change.
  if (originalPriceEl) originalPriceEl.dataset.rub = originalPrice;
  if (discountedPriceEl) discountedPriceEl.dataset.rub = discountedPrice;

  const useUsd = !!window.MLBBCurrency?.isEnglish?.();

  if (resultType) resultType.textContent = document.querySelector('.boost-type-btn[data-type="'+currentBoostType+'"] .btn-label')?.textContent || BOOST_TYPES[currentBoostType].name;
  const progress = byId('rc-placement');
  if (progress) {
    progress.textContent = !placement ? '' : placement.status === 'passed'
      ? rcText('Калибровка завершена','Placement completed')
      : rcText(`Калибровка · сыграно ${placement.matches_played} из 10`,`Placement · ${placement.matches_played} of 10 played`);
    progress.hidden = !progress.textContent;
  }
  const extras = byId('rc-extras');
  if (extras) {
    const weak = currentBoostType !== 'party' && byId('weak-account')?.checked;
    extras.textContent = [
      currentBoostType === 'hero' && (activeHeroName() || rcText('Выбор героя в Telegram','Hero to be confirmed')),
      currentBoostType === 'role' && executionLabel(),
      weak && rcText('Слабый аккаунт +10%', 'Weak account +10%')
    ].filter(Boolean).join(' · ');
    extras.hidden = !extras.textContent;
    const role = executionRole(currentBoostType);
    if (role) showReceiptImage(extras,'/images/mlbb/filters/'+lanes[role][0]+'.webp');
    if (activeHeroName()) showReceiptImage(extras,'/images/heroes/'+selectedHero.slug+'.webp');
  }
  if (resultRoute) renderPair(resultRoute,false);
  const targetNote = document.getElementById('result-target-note');
  if (targetNote) {
    targetNote.dataset.adjusted = calculation?.calibration?.target_adjustment_stars ? 'true' : 'false';
    targetNote.classList.toggle('hidden', targetNote.dataset.adjusted !== 'true');
    renderResultTargetNote();
  }
  if (originalPriceEl) originalPriceEl.textContent = formatPrice(originalPrice);

  if (discountedPriceEl) discountedPriceEl.textContent = formatPrice(discountedPrice);

  const start = document.getElementById('result-start');
  const party = currentBoostType === 'party';
  if (start) start.textContent = party
    ? (useUsd ? 'Within an hour' : 'В течение часа')
    : (useUsd ? 'Arrange with your booster' : 'Согласуете с бустером');
  if (resultTime) {
    resultTime.classList.toggle('rc-schedule',party);
    const duration = useUsd ? String(estimatedTime)
      .replace(/день|дня|дней/g, 'd').replace(/часов|часа|час/g, 'h')
      .replace(/минуты|минут|минута|мин/g, 'min').replace('уточняется','To be confirmed') : estimatedTime;
    resultTime.textContent = party ? (useUsd ? 'Depends on your schedule' : 'Зависит от вашего графика') : duration;
  }
  if (resultWinrate) resultWinrate.textContent = useUsd && winrate === 'уточняется' ? 'To be confirmed' : winrate;

  resultBlock?.classList.remove('hidden');
  showStep('result',{push:true});
}

function refreshResultCurrency() {
  for (const id of ['original-price','discounted-price']) {
    const node = byId(id);
    if (node?.dataset.rub) node.textContent = formatPrice(Number(node.dataset.rub));
  }
}

// Initialize the placeholder in the right currency on load.
document.addEventListener('DOMContentLoaded', refreshResultCurrency);

// Re-render the result if the exchange rate loads/changes after calculation.
document.addEventListener('mlbb:ratechange', () => {
  refreshResultCurrency();
  if (isEnglishPage() && !byId('calculation-result')?.classList.contains('hidden')) {
    const weak = currentBoostType !== 'party' && byId('weak-account')?.checked;
    byId('order-btn').href = englishOrderMessage(currentBoostType,weak);
    if (!byId('result-qr').hidden) renderOrderQr(calculationRevision);
  }
});
// Re-render the result when the site language switches (RUB <-> USD).
document.addEventListener('mlbb:langchange', refreshResultCurrency);
document.addEventListener('mlbb:langchange', () => {
  updateCalibrationFields();
  renderPartyResult();
  renderResultTargetNote();
});

function renderResultTargetNote() {
  const note = document.getElementById('result-target-note');
  if (!note || note.dataset.adjusted !== 'true') return;
  note.textContent = isEnglish()
    ? 'The last placement win gives +2⭐.'
    : 'Последняя победа даёт +2⭐️.';
}

function formatPrice(price) {
  if (window.MLBBCurrency && window.MLBBCurrency.format) {
    return window.MLBBCurrency.format(price);
  }
  return price.toLocaleString('ru-RU') + ' ₽';
}

function showError(message, fieldId = null) {
  const source = fieldId ? document.getElementById(fieldId) : null;
  const card = source?.closest?.('.rank-selector-card');
  if (card && card.hidden) showStep(card.id.endsWith('-to') ? 'to' : 'from');
  const field = fieldId === 'calibration-status-passed' && byId('rc-even')?.hidden === false
    ? byId('rc-even').firstElementChild
    : fieldId === 'calibration-matches' ? byId('rc-matches').querySelector('button:enabled')
    : source?.hidden && card
    ? (fieldId.startsWith('stars') && card.querySelector('[data-stars]:enabled')) ||
      card.querySelector('.rc-divisions:not([hidden]) button:enabled') ||
      card.querySelector('.rc-ranks button:enabled')
    : source;
  if (field && setCalibrationFieldError(fieldId, message)) {
    if (field !== source) {
      field.setAttribute('aria-describedby', fieldId + '-error');
      field.dataset.rcError = 'true';
    }
    (card || field).scrollIntoView({ behavior: scrollMode(), block: 'center' });
    field.focus({ preventScroll: true });
    return;
  }
  const error = document.getElementById('form-error');
  if (!error) return;
  error.textContent = message;
  error.classList.remove('hidden');
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.scrollIntoView({ behavior: scrollMode(), block: 'center' });
    field.focus({ preventScroll: true });
  } else {
    error.scrollIntoView({ behavior: scrollMode(), block: 'center' });
  }
}

function hideError() {
  document.getElementById('form-error')?.classList.add('hidden');
  document.querySelectorAll('[data-rc-error]').forEach(field => {
    field.removeAttribute('aria-describedby');
    delete field.dataset.rcError;
  });
  document.querySelectorAll('.rank-selector-card .field-error').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('#calculator-form [aria-invalid="true"]').forEach(field => {
    if (!field.dataset.calibrationInvalid) field.removeAttribute('aria-invalid');
  });
}

function hideResult() {
  calculationRevision++;
  pendingQuote?.();
  const orderButton = document.getElementById('order-btn');
  if (orderButton) orderButton.href = defaultOrderUrl();
  hideOrderQr();
  document.getElementById('calculation-result')?.classList.add('hidden');
}

window.CalculatorModule = {
  calculatePrice,
  selectBoostType,
  BOOST_TYPES,
  RANK_STRUCTURE,
  MYTHIC_RANKS
};
