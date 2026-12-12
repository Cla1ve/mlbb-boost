(() => {
  const box=document.querySelector('[data-rs]');
  if(!box) return;
  const en=document.documentElement.lang==='en';
  const t=(ru,eng)=>en?eng:ru;
  const stages=[...box.querySelectorAll('[data-rs-stage]')];
  const format=n=>window.MLBBCurrency?.format(n) || n.toLocaleString('ru-RU')+' ₽';
  const selected=key=>box.querySelector(`[data-rs-${key}][aria-pressed="true"]`);
  function render(){
    const mode=selected('mode'), wins=Number(selected('wins').dataset.rsWins);
    const current=selected('stage'),stage=current.dataset.rsStage;
    // The bot rounds once, after multiplying the full-stage price by wins / 3.
    for(const button of stages){
      const amount=Math.round(Number(button.dataset[mode.dataset.rsMode])*wins/3);
      button.querySelector('b').textContent=format(amount);
    }
    const amount=current.querySelector('b').textContent;
    const desc=t(`Этап ${stage} · ${wins} ${wins===1?'победа':'победы'}`,`Stage ${stage} · ${wins} ${wins===1?'win':'wins'}`);
    box.querySelector('output').textContent=`${desc} · ${mode.textContent.toLowerCase()} — ${amount}`;
    const text=t('Здравствуйте! Хочу заказать Rising. ','Hello! I would like to order Rising. ')+box.querySelector('output').textContent;
    box.querySelector('[data-rs-order]').href='https://t.me/Cla1ve?text='+encodeURIComponent(text);
  }
  box.addEventListener('click',ev=>{
    const button=ev.target.closest('button');
    if(!button) return;
    for(const key of ['stage','mode','wins']){
      if(!button.hasAttribute('data-rs-'+key))continue;
      selected(key).setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      render();
      break;
    }
  });
  document.addEventListener('mlbb:ratechange',render);
  render();
  // Fall back to the last validated snapshot when the API is temporarily unavailable.
  if(!window.fetch || !window.AbortSignal?.timeout) return;
  fetch('https://cla1veisapi.ru/prices/rising',{signal:AbortSignal.timeout(6000)})
    .then(r=>r.ok?r.json():null).then(result=>{
      const rows=result?.data;
      if(!result?.success || !Array.isArray(rows) || rows.length!==6 ||
        !rows.every((r,i)=>r?.stage===i+1 && [r.login,r.party].every(v=>Number.isSafeInteger(v)&&v>0)))return;
      rows.forEach(({login,party},i)=>Object.assign(stages[i].dataset,{login,party}));
      render();
    }).catch(()=>{});
})();
