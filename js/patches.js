// Patch notes: filters on a patch page and the "Been away?" tool on /patches/. Without JavaScript every change stays visible.
(() => {
  const tools = document.querySelector('[data-pt-tools]');
  const groups = document.querySelector('[data-pt-groups]');
  if (tools && groups) {
    tools.hidden = false;
    const buttons = [...tools.querySelectorAll('[data-pt-type]')];
    const input = tools.querySelector('[data-pt-query]');
    const empty = document.querySelector('[data-pt-empty]');
    const cards = [...groups.querySelectorAll('.pt-card, .pt-feature')];
    let type = '';
    const matchType = card => {
      if (!type) return true;
      const own = card.dataset.type;
      return type === 'adjust' ? ['adjust', 'rework', 'new'].includes(own) : own === type;
    };
    const apply = () => {
      const query = input.value.trim().toLowerCase();
      let shown = 0;
      for (const card of cards) {
        const visible = matchType(card) && (!query || (card.dataset.name || '').includes(query));
        card.hidden = !visible;
        if (visible) shown++;
      }
      const filtering = Boolean(type || query);
      for (const group of groups.querySelectorAll('.pt-group')) {
        const own = group.querySelectorAll('.pt-card, .pt-feature');
        group.hidden = filtering && (!own.length || [...own].every(card => card.hidden));
      }
      if (empty) empty.hidden = shown > 0;
    };
    for (const button of buttons) button.addEventListener('click', () => {
      type = button.dataset.ptType;
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      apply();
    });
    input.addEventListener('input', apply);
  }

  const catchUp = document.querySelector('[data-pt-catch]');
  if (catchUp) {
    let data;
    try { data = JSON.parse(catchUp.querySelector('[data-pt-catch-data]').textContent); } catch { return; }
    catchUp.hidden = false;
    const select = catchUp.querySelector('[data-pt-since]');
    const sum = catchUp.querySelector('[data-pt-catch-sum]');
    const list = catchUp.querySelector('[data-pt-catch-list]');
    const marks = { buff: '▲', nerf: '▼', adjust: '◆', rework: '✦', new: '✦' };
    const plural = (n, forms) => { const a = n % 100, b = n % 10; return forms[a > 10 && a < 15 ? 2 : b === 1 ? 0 : b > 1 && b < 5 ? 1 : 2]; };
    const esc = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // Index 0 is the current patch; choosing patch N shows what changed in patches 0..N-1.
    if (select.options.length > 2) select.selectedIndex = Math.min(2, select.options.length - 1);
    const render = () => {
      const since = Number(select.value);
      const heroes = Object.entries(data.heroes).map(([slug, hero]) => {
        const changes = hero.c.filter(([index]) => index < since);
        const count = {};
        for (const [, type] of changes) { const key = type === 'new' ? 'rework' : type; count[key] = (count[key] || 0) + 1; }
        return { slug, hero, total: changes.length, count };
      }).filter(entry => entry.total).sort((a, b) => b.total - a.total || a.hero.n.localeCompare(b.hero.n));
      const [version] = data.patches[since];
      const words = data.words;
      sum.innerHTML = `${words.since} ${esc(version)}: <b>${heroes.length}</b> ${plural(heroes.length, words.heroes)}`;
      list.innerHTML = heroes.map(({ hero, count }) => {
        const badges = Object.entries(count).map(([type, n]) => `<span data-type="${type}">${marks[type] || ''}${n > 1 ? n : ''}</span>`).join('');
        const inner = `<img src="${esc(hero.i)}" width="40" height="40" alt="" loading="lazy" decoding="async"><b>${esc(hero.n)}</b><em>${badges}</em>`;
        return `<li>${hero.u ? `<a href="${esc(hero.u)}">${inner}</a>` : `<span class="pt-catch__item">${inner}</span>`}</li>`;
      }).join('');
    };
    select.addEventListener('change', render);
    render();
  }
})();
