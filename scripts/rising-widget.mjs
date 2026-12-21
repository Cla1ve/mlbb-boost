// Both public pages use the same six full-stage client rates. The final has separate terms.
export function validStages(rows) {
  return Array.isArray(rows) && rows.length === 6 && rows.every((r,i) =>
    r?.stage === i+1 && [r.login,r.party].every(v => Number.isSafeInteger(v) && v>0));
}

export function mountRising(doc,file,lang,stages) {
  if (!validStages(stages)) throw Error('Incomplete Rising prices');
  const order=file==='order.html', en=lang==='en', t=(ru,eng)=>en?eng:ru;
  const root=doc.querySelector(order?'#rising-calculator':'.rising-section');
  root.setAttribute('data-i18n-skip','');
  root.setAttribute('data-rs','');
  // Use comma groups in EN: the HTML serializer encodes non-breaking spaces before USD conversion.
  const rub=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,en?',':' ')+' ₽';
  const btn=(key,v,l,on=false,attr='')=>`<button type="button" data-rs-${key}="${v}" aria-pressed="${on}"${on?" data-initial":""} ${attr}>${l}</button>`;
  const heading=order?'h3':'h2';
  const mode=t('Режим','Mode'), wins=t('Сколько побед нужно','Wins needed'),stage=t('Этап','Stage');
  root.innerHTML=`<div class="rs-head">
    <img width="768" height="328" alt="" src="/images/ranks/rising.webp">
    <${heading}>Rising</${heading}>
    <div class="rs-switch" role="group" aria-label="Rising">
      ${btn('view','stages',t('Этапы 1–6','Stages 1–6'),true,'aria-controls="rs-regular"')}
      ${btn('view','final',t('Финал','Final'),false,'aria-controls="rs-championship"')}
    </div>
    </div>
    <div id="rs-regular">
    <div class="rs-options">
      <fieldset><legend>${mode}</legend><div>${btn('mode','login',t('Со входом','Account login'),true)}${btn('mode','party',t('В пати','Party'))}</div></fieldset>
      <fieldset><legend>${wins}</legend><div>${[1,2,3].map(n=>btn('wins',n,n,n===3)).join('')}</div></fieldset>
    </div>
    <div class="rs-stages" role="group" aria-label="${stage}">${stages.map(r=>btn('stage',r.stage,`<span>${stage} ${r.stage}</span><b>${rub(r.login)}</b>`,r.stage===1,`data-login="${r.login}" data-party="${r.party}"`)).join('')}</div>
    <div class="rs-total"><output aria-live="polite"></output><a data-rs-order href="${!en ? 'https://t.me/cla1ve_boost_bot?start=siteq1_z_1_3_login' : 'https://t.me/Cla1ve'}" target="_blank" rel="noopener noreferrer">${t('Заказать в Telegram','Order on Telegram')} <span aria-hidden="true">↗</span></a></div>
    </div>
    <div class="rs-final" id="rs-championship"><strong>${t('Чемпионат дивизиона','Division Championship')}</strong>
      <div class="rs-deposit">${t('Предоплата','Deposit')} <b>${rub(6600)}</b></div>
      <p>${t('Включает первые 6 этапов за два игровых дня. Дальше каждый игровой день оплачивается отдельно.','Covers the first 6 stages over two match days. Each following match day is billed separately.')}</p>
      <details><summary>${t('Как оплачивается финал','Final pricing')}</summary>
        <dl>${[
          [t('До топ-4, за этап','Before top 4, per stage'),1100],
          [t('Топ-4 и полуфинал, за этап','Top 4 and semifinal, per stage'),2200],
          [t('Финал','Final'),2200],
          [t('Доплата за победу','Extra for a win'),4000]
        ].map(([label,price])=>`<div><dt>${label}</dt><dd>${rub(price)}</dd></div>`).join('')}</dl>
        <p>${t('Первое место не гарантируется.','First place is not guaranteed.')}</p></details>
      <a href="https://t.me/Cla1ve?text=${encodeURIComponent(t('Здравствуйте! Хочу обсудить финал Rising и условия предоплаты.','Hello! I would like to discuss the Rising final and deposit.'))}" target="_blank" rel="noopener noreferrer">${t('Обсудить финал','Ask about the final')} ↗</a></div>`;
  for(const node of doc.querySelectorAll('script[src*="/js/rising.js"],link[href*="/styles/rising.css"]')) node.remove();
  const css=doc.createElement('link'); css.rel='stylesheet'; css.href='/styles/rising.css?v=3';doc.head.append(css);
  const js=doc.createElement('script');js.src='/js/rising.js?v=5';js.setAttribute('defer','');doc.head.append(js);
}
