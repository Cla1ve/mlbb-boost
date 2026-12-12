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
  const rub=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' ₽';
  const btn=(key,v,l,on=false,attr='')=>`<button type="button" data-rs-${key}="${v}" aria-pressed="${on}" ${attr}>${l}</button>`;
  const heading=order?'h3':'h2';
  const mode=t('Режим','Mode'), wins=t('Сколько побед нужно','Wins needed'),stage=t('Этап','Stage');
  root.innerHTML=`<div class="rs-head"><img width="96" height="41" alt="" src="/images/ranks/rising.webp"><${heading}>${t('Rising буст','Rising boost')}</${heading}></div>
    <div class="rs-options">
      <fieldset><legend>${mode}</legend><div>${btn('mode','login',t('Со входом','Account login'),true)}${btn('mode','party',t('В пати','Party'))}</div></fieldset>
      <fieldset><legend>${wins}</legend><div>${[1,2,3].map(n=>btn('wins',n,n,n===3)).join('')}</div></fieldset>
    </div>
    <div class="rs-stages" role="group" aria-label="${stage}">${stages.map(r=>btn('stage',r.stage,`<span>${stage} ${r.stage}</span><b>${rub(r.login)}</b>`,r.stage===1,`data-login="${r.login}" data-party="${r.party}"`)).join('')}</div>
    <div class="rs-total"><output aria-live="polite"></output><a data-rs-order href="https://t.me/Cla1ve" target="_blank" rel="noopener noreferrer">${t('Заказать в Telegram','Order on Telegram')} <span aria-hidden="true">↗</span></a></div>
    <div class="rs-final"><strong>${t('Финал · Чемпионат дивизиона','Final · Division Championship')}</strong>
      <p>${t('Предоплата 6 600 ₽ покрывает первые 6 этапов за два игровых дня. Дальше каждый игровой день оплачивается отдельно.','The 6,600 ₽ deposit covers the first 6 stages over two match days. Each following match day is billed separately.')}</p>
      <details><summary>${t('Как оплачивается финал','Final pricing')}</summary>
        <p>${t('До топ-4 — 1 100 ₽ за этап. В топ-4 и полуфинале — 2 200 ₽ за этап. Финал — 2 200 ₽ и ещё 4 000 ₽ при победе. Первое место не гарантируется.','Before the top 4, each stage costs 1,100 ₽. Top 4 and semifinal stages cost 2,200 ₽ each. The final costs 2,200 ₽ plus 4,000 ₽ for a win. First place is not guaranteed.')}</p></details>
      <a href="https://t.me/Cla1ve?text=${encodeURIComponent(t('Здравствуйте! Хочу обсудить финал Rising и условия предоплаты.','Hello! I would like to discuss the Rising final and deposit.'))}" target="_blank" rel="noopener noreferrer">${t('Обсудить финал','Ask about the final')} ↗</a></div>`;
  for(const node of doc.querySelectorAll('script[src*="/js/rising.js"],link[href*="/styles/rising.css"]')) node.remove();
  const css=doc.createElement('link'); css.rel='stylesheet'; css.href='/styles/rising.css?v=1';doc.head.append(css);
  const js=doc.createElement('script');js.src='/js/rising.js?v=1';js.setAttribute('defer','');doc.head.append(js);
  if(order){
    const desc=doc.querySelector('.description-content[data-type="rising"] p');
    desc.setAttribute('data-i18n-skip','');
    desc.textContent=t('Выберите режим, число побед и этап. Для финала действуют отдельные условия.','Choose a mode, wins and stage. Separate terms apply to the final.');
    const time=doc.getElementById('result-time');
    const label=time.parentElement.querySelector('.detail-label');
    label.setAttribute('data-i18n-skip','');label.textContent=t('Время после старта','Time after start');
    doc.getElementById('result-start')?.remove();
    const start=doc.createElement('small');start.id='result-start';start.setAttribute('data-i18n-skip','');
    time.after(start);
  }
}
