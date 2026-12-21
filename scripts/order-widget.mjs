// The generated order page is also an input of the next site build. Replace only
// the calculator root. Static RU and EN markup must never depend on the last build.
export function mountOrder(doc, lang, heroes) {
  const en = lang === 'en';
  const t = (ru, english) => en ? english : ru;
  const root = doc.getElementById('calculator-container');
  // Legacy tabs and result were siblings of the form. Remove only those siblings.
  for (const node of root.parentElement.querySelectorAll(':scope > .calculator-hero, :scope > .boost-type-wrapper, :scope > #boost-description, :scope > #calculation-result')) node.remove();
  root.setAttribute('data-i18n-skip','');
  root.setAttribute('data-screen','formats');
  const error = id => `<p class="field-error hidden" id="${id}-error" aria-live="polite"></p>`;
  const icon = path => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const chevron = icon('M9 5l7 7-7 7');
  const arrow = icon('M4 12h16 M14 6l6 6-6 6');
  const pencil = icon('M4 16L16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5z M14 6l4 4');
  const types = [
    ['standard', t('Обычный буст','Standard boost'), t('Бустер играет на вашем аккаунте','A booster plays on your account'), ['ranks/Mythic']],
    ['role', t('На роли','Role boost'), t('Вы выбираете роль бустера','Choose the role your booster plays'), ['mlbb/filters/exp','mlbb/filters/mid','mlbb/filters/gold']],
    ['party', t('В пати','Party boost'), t('Играете в одной команде с бустером','Play on the same team as your booster'), ['heroes/ling','heroes/angela']],
    ['hero', t('На герое','Hero boost'), t('Бустер поднимает ранг и MMR героя','Raise your rank and your hero’s MMR'), ['heroes/fanny']],
    ['rising', 'Rising', t('Этапы и финал чемпионата дивизиона','Division Championship stages and final'), ['ranks/rising']]
  ];
  const formats = types.map(([type,name,description,images]) => `
    <button type="button" class="boost-type-btn" data-type="${type}">
      <span class="rc-art" aria-hidden="true">${images.map(src=>`<img alt="" src="/images/${src}.webp">`).join('')}</span>
      <span class="rc-format-copy"><strong class="btn-label">${name}</strong><span>${description}</span></span>${chevron}
    </button>`).join('');
  const steps = [['from',t('Сейчас','Current')], ['to',t('Цель','Target')], ['options',t('Расчёт','Quote')]];
  function rankPanel(side) {
    const title = side === 'from' ? t('Текущий ранг','Current rank') : t('Желаемый ранг','Target rank');
    return `
    <section class="rank-selector-card" id="rank-card-${side}" aria-labelledby="heading-${side}" hidden>
      <div class="rc-heading">
        <h2 tabindex="-1" id="heading-${side}">${title}</h2>
        <button type="button" class="rc-reference" hidden></button>
      </div>
      <select id="rank-${side}" hidden aria-label="${title}"></select>
      <div id="rank-grid-${side}" class="rc-ranks" role="group" aria-labelledby="heading-${side}"></div>
      <div class="rc-adjust" hidden>
        <button type="button" class="rc-rank-change" aria-controls="rank-grid-${side}">
          <img alt="" width="80" height="80"><strong></strong><span>${pencil}${t('Сменить ранг','Change rank')}</span>
        </button>
        <div class="rc-divisions" hidden></div>
        <div id="stars-container-${side}" hidden></div>
      </div>
      <button type="button" class="rc-keep" hidden>${t('Оставить как есть','Keep selection')}</button>
      ${error('rank-'+side)}${error('stars-'+side)}
    </section>`;
  }
  const roles = [
    ['',t('Решу позже','Decide later')], ['fighter',t('Боец','EXP')], ['mage',t('Мидер','Mid')],
    ['roamer',t('Роумер','Roam')], ['marksman',t('Стрелок','Gold')+' (+20%)'], ['jungler',t('Лесник','Jungle')+' (+30%)']
  ];
  const from = `<span class="party-from hidden">${t('от','from')}</span>`;
  root.innerHTML = `
    <section id="rc-formats" aria-labelledby="rc-title">
      <h1 id="rc-title" tabindex="-1">${t('Расчёт стоимости буста','Boost cost calculator')}</h1>
      <div id="rc-saved" hidden>
        <button type="button" id="rc-resume"><strong></strong><span></span>${arrow}</button>
        <button type="button" id="rc-discard" aria-controls="rc-reset-check" aria-expanded="false">
          ${icon('M3 4v6h6 M3 10a9 9 0 1 1 2 8')}${t('Сбросить все параметры','Reset all settings')}
        </button>
        <div id="rc-reset-check" role="group" aria-labelledby="rc-reset-label" hidden>
          <span id="rc-reset-label">${t('Очистить расчёт и начать заново?','Clear this calculation and start over?')}</span>
          <button type="button" id="rc-cancel">${t('Отмена','Cancel')}</button>
          <button type="button" id="rc-reset">${t('Сбросить всё','Reset all')}</button>
        </div>
      </div>
      <p class="rc-lead">${t('Выберите формат','Choose a boost type')}</p>
      <div class="boost-type-selector">${formats}</div>
    </section>
    <div id="rc-bar" hidden>
      <button id="rc-mode" type="button" aria-controls="rc-formats">${icon('M15 5l-7 7 7 7')}<span></span></button>
      <nav id="rc-switch" aria-label="${t('Шаги расчёта','Calculator steps')}">
        ${steps.map(([key,label],i)=>`<button type="button" data-side="${key}" aria-controls="${key==='options'?'rc-options':'rank-card-'+key}"><span>${i+1}</span>${label}</button>`).join('<i aria-hidden="true"></i>')}
      </nav>
      <button id="rc-edit" type="button" hidden>${pencil}${t('Изменить расчёт','Edit quote')}</button>
    </div>
    <div class="calculator-form rc-panel" id="calculator-form" hidden>
      <div id="rc-hero" hidden></div>
      <div class="rank-selection-block">${rankPanel('from')}${rankPanel('to')}</div>
      <div id="rc-fix" hidden>
        <p role="status"></p>
        <button type="button" id="rc-correct"></button>
        <button type="button" id="rc-manual">${t('Выбрать другую цель','Choose another target')}</button>
      </div>
      <button type="button" class="rc-primary" id="rc-next" hidden><span></span>${arrow}</button>
      <section id="rc-options" aria-labelledby="rc-options-title" hidden>
        <h2 id="rc-options-title" tabindex="-1">${t('Параметры буста','Boost details')}</h2>
        <div id="rc-overview" class="rc-pair"></div>
        <p class="placement-target-note hidden" id="placement-target-note" aria-live="polite"></p>
        <div class="options-section">
          <div class="calibration-card hidden" id="calibration-card">
            <div class="calibration-heading">
              <img src="/images/ranks/Mythic.webp" alt="" width="36" height="36">
              <strong id="calibration-status-label">${t('Вы уже прошли калибровку в этом сезоне?','Have you completed Mythic placement this season?')}</strong>
            </div>
            <div class="calibration-choices" role="radiogroup" aria-labelledby="calibration-status-label">
              <label><input id="calibration-status-passed" type="radio" name="calibration-status" value="passed"><span>${t('Да, все 10 матчей','Yes, all 10 matches')}</span></label>
              <label><input id="calibration-status-active" type="radio" name="calibration-status" value="active"><span>${t('Ещё нет','Not yet')}</span></label>
            </div>
            ${error('calibration-status-passed')}
            <div id="rc-even" hidden role="group" aria-labelledby="calibration-status-passed-error">
              <button type="button"></button><button type="button"></button>
            </div>
            <div class="calibration-progress hidden" id="calibration-progress">
              <div class="calibration-progress-field">
                <label for="calibration-matches">${t('Сколько матчей уже сыграли?','How many matches have you played?')}</label>
                <select id="calibration-matches"><option value="" selected>${t('Выберите число','Select a number')}</option></select>
                ${error('calibration-matches')}
              </div>
            </div>
          </div>
          <div id="party-options" class="party-options hidden">
            <label for="party-role">${t('Ваша роль в пати','Your role in the party')}</label>
            <select id="party-role" aria-describedby="party-hint">${roles.map(([id,text])=>`<option value="${id}">${text}</option>`).join('')}</select>
            <p id="party-hint">${t('Стрелок +20%, лесник +30%. Остальные роли без доплаты.','Gold +20%, jungle +30%. Other roles have no surcharge.')}</p>
          </div>
          <div id="weak-option">
            <label class="toggle-container">
              <input type="checkbox" id="weak-account">
              <span class="toggle-content"><strong>${t('Слабый аккаунт','Weak account')}</strong> <b>+10%</b>
                <small>${t('Мало героев или слабые эмблемы','Few heroes or low-level emblems')}</small>
              </span>
              <span class="toggle-slider" aria-hidden="true"></span>
            </label>
          </div>
        </div>
        <p class="form-error hidden" id="form-error" role="alert"></p>
        <button type="button" class="rc-primary" id="calculate-btn">
          <span class="btn-content">${t('Рассчитать стоимость','Calculate price')}</span>
          <span class="btn-loading hidden"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i> ${t('Считаем…','Calculating…')}</span>
        </button>
      </section>
    </div>
    <div class="rising-calculator hidden" id="rising-calculator"></div>
    <section tabindex="-1" id="calculation-result" class="rc-panel calculation-result hidden" aria-labelledby="result-type">
      <h2 id="result-type" class="rc-sr"></h2>
      <div id="result-route" class="rc-pair"></div>
      <p class="result-target-note hidden" id="result-target-note"></p>
      <div class="rc-estimates">
        <p><span>${icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2')}${t('Длительность','Duration')}</span><strong id="result-time"></strong></p>
        <p><span>${icon('M8 4h8v6a4 4 0 0 1-8 0z M8 6H3q0 6 5 6 M16 6h5q0 6-5 6 M12 14v6 M8 20h8')}${t('Оценка винрейта','Estimated win rate')}</span><strong id="result-winrate"></strong></p>
        <p><span>${t('Начало','Start')}</span><strong id="result-start"></strong></p>
      </div>
      <div class="rc-total" role="status" aria-atomic="true">
        <div class="price-final">
          <span class="price-new-label">${t('Первый заказ со скидкой 10%','First order with 10% off')}</span>
          <strong class="rc-price">${from}<span id="discounted-price"></span></strong>
        </div>
        <div class="price-original">${t('Обычная цена','Regular price')} <span>${from}<span id="original-price"></span></span></div>
      </div>
      <a rel="noopener noreferrer" href="${en?'https://t.me/Cla1ve':'https://t.me/cla1ve_boost_bot?start=site'}" target="_blank" class="rc-primary" id="order-btn">
        <i aria-hidden="true" class="fab fa-telegram"></i>${t('Оформить в Telegram','Order on Telegram')}
      </a>
      <button type="button" id="rc-qr-toggle" aria-controls="result-qr" aria-expanded="false" hidden>
        ${icon('M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h2v3h-2v4 M21 14v4 M18 21h3 M6 6h1v1H6z M17 6h1v1h-1z M6 17h1v1H6z')}
        <span>${t('Показать QR-код','Show QR code')}</span>
      </button>
      <div class="result-qr" id="result-qr" hidden></div>
      <div class="rc-facts">
        <p id="rc-extras" hidden></p>
        <p id="party-note" class="party-note hidden"></p>
        <p id="rc-placement" hidden></p>
      </div>
    </section>`;
  doc.getElementById('rc-hero').setAttribute('data-roster',JSON.stringify(heroes));
  doc.querySelector('link[href*="/styles/contact.css"]').href='/styles/contact.css?v=flow-3';
}
