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
    const price=document.createElement('b');
    price.textContent=amount;
    box.querySelector('output').replaceChildren(desc+' · '+mode.textContent.toLowerCase()+' ',price);
    const text=t('Здравствуйте! Хочу заказать Rising. ','Hello! I would like to order Rising. ')+desc+' · '+mode.textContent+' — '+amount;
    const bot='https://t.me/cla1ve_boost_bot?start=siteq1_z_'+stage+'_'+wins+'_'+mode.dataset.rsMode;
    box.querySelector('[data-rs-order]').href=!en
      ? (window.mlbbSiteBotLink?.(bot)||bot) : 'https://t.me/Cla1ve?text='+encodeURIComponent(text);
  }
  function showView(view){
    for(const button of box.querySelectorAll('[data-rs-view]'))
      button.setAttribute('aria-pressed',String(button.dataset.rsView===view));
    box.querySelector('#rs-regular').hidden=view==='final';
    box.querySelector('#rs-championship').hidden=view!=='final';
    box.dataset.view=view;
  }
  if(selected('view')){
    // Keep the full breakdown next to the deposit on larger screens.
    box.querySelector('.rs-final details').open=window.matchMedia('(min-width:800px)').matches;
    const params=new URLSearchParams(location.search);
    showView(params.get('view')==='final'?'final':'stages');
    for(const key of ['stage','mode','wins']){
      const option=[...box.querySelectorAll('[data-rs-'+key+']')].find(el=>el.getAttribute('data-rs-'+key)===params.get(key));
      if(option){
        selected(key).setAttribute('aria-pressed','false');
        option.setAttribute('aria-pressed','true');
      }
    }
  }
  box.addEventListener('click',ev=>{
    const button=ev.target.closest('button');
    if(!button) return;
    if(button.dataset.rsView) return showView(button.dataset.rsView);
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
