/* MLBB glossary (/glossary/): search, topic filter, jumps to #term inside the scrolling list, copy a term link.
   The page works without this script: every term is in the HTML. History: only replaceState, never pushState. */
(function () {
  'use strict';
  var root = document.querySelector('[data-glossary]');
  if (!root) return;
  var en = root.getAttribute('data-lang') === 'en';
  var input = root.querySelector('#gl-q');
  var clear = root.querySelector('.gl-search__clear');
  var scroller = root.querySelector('.gl-scroll');
  var status = root.querySelector('.gl-status');
  var empty = root.querySelector('.gl-empty');
  var toast = root.querySelector('.gl-toast');
  var chips = Array.prototype.slice.call(root.querySelectorAll('.gl-chip'));
  var cards = Array.prototype.slice.call(root.querySelectorAll('.gl-card'));
  var category = 'all';
  var toastTimer = 0;

  // Search text: the term and spellings first (exact hits rank higher), then the definition.
  var index = cards.map(function (card) {
    var def = card.querySelector('.gl-card__def');
    return { card: card, terms: norm(card.getAttribute('data-terms') || ''), def: norm(def ? def.textContent : ''), cat: card.getAttribute('data-cat'), title: card.querySelector('h3'), defNode: def };
  });
  var original = index.map(function (row) { return { title: row.title.innerHTML, def: row.defNode ? row.defNode.innerHTML : '' }; });

  function norm(text) { return String(text).toLowerCase().replace(/ё/g, 'е').replace(/[«»"'’.,!?()]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function plural(n) {
    if (en) return n === 1 ? '1 term' : n + ' terms';
    var a = n % 10, b = n % 100;
    return n + ' ' + (a === 1 && b !== 11 ? 'слово' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'слова' : 'слов');
  }
  function escapeRe(text) { return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function mark(node, html, query) {
    if (!node) return;
    if (!query) { node.innerHTML = html; return; }
    var parts = query.split(' ').filter(Boolean).map(escapeRe);
    var re = new RegExp('(' + parts.join('|').replace(/е/g, '[её]') + ')', 'gi');
    // Highlight only in text, not inside tags.
    node.innerHTML = html.replace(/(^|>)([^<]+)/g, function (all, start, text) { return start + text.replace(re, '<mark>$1</mark>'); });
  }

  function apply() {
    var query = norm(input.value);
    var words = query ? query.split(' ') : [];
    var shown = [];
    index.forEach(function (row, i) {
      var inCat = category === 'all' || row.cat === category;
      var score = 0;
      if (words.length) {
        var all = words.every(function (w) { return row.terms.indexOf(w) !== -1 || row.def.indexOf(w) !== -1; });
        if (!all) score = -1;
        else {
          var head = row.terms.split(' ');
          score = head.indexOf(query) !== -1 ? 3 : row.terms.indexOf(query) === 0 ? 2.5 : words.every(function (w) { return row.terms.indexOf(w) !== -1; }) ? 2 : 1;
        }
      }
      var visible = inCat && score !== -1;
      row.card.hidden = !visible;
      mark(row.title, original[i].title, query);
      mark(row.defNode, original[i].def, query);
      if (visible) shown.push({ row: row, score: score, i: i });
    });
    // Best matches first while searching, alphabetical otherwise.
    var list = root.querySelector('.gl-list');
    shown.sort(function (a, b) { return words.length ? (b.score - a.score) || (a.i - b.i) : a.i - b.i; });
    shown.forEach(function (item) { list.appendChild(item.row.card); });
    index.forEach(function (row) { if (row.card.hidden) list.appendChild(row.card); });
    status.textContent = shown.length ? (en ? 'Found: ' : 'Найдено: ') + plural(shown.length) : '';
    if (!words.length && category === 'all') status.textContent = '';
    empty.hidden = shown.length !== 0;
    clear.hidden = !input.value;
    scroller.scrollTop = 0;
    var url = new URL(location.href);
    if (input.value.trim()) url.searchParams.set('q', input.value.trim()); else url.searchParams.delete('q');
    url.hash = '';
    history.replaceState(null, '', url.pathname + url.search);
  }

  // A search that finds nothing in the chosen topic looks through all topics instead.
  function search() {
    apply();
    if (category !== 'all' && input.value.trim() && !cards.some(function (card) { return !card.hidden; })) {
      category = 'all';
      chips.forEach(function (chip) { chip.setAttribute('aria-pressed', String(chip.getAttribute('data-cat') === 'all')); });
      apply();
    }
  }
  var timer = 0;
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(search, 90); });
  input.addEventListener('keydown', function (event) { if (event.key === 'Escape' && input.value) { input.value = ''; apply(); } });
  clear.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      category = chip.getAttribute('data-cat');
      chips.forEach(function (other) { other.setAttribute('aria-pressed', String(other === chip)); });
      apply();
    });
  });
  // "/" focuses the search, as on most dictionaries.
  document.addEventListener('keydown', function (event) {
    if (event.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) { event.preventDefault(); input.focus(); }
  });

  function show(id, smooth) {
    var card = document.getElementById(id);
    if (!card || !card.classList.contains('gl-card')) return false;
    if (card.hidden) {
      input.value = ''; category = 'all';
      chips.forEach(function (chip) { chip.setAttribute('aria-pressed', String(chip.getAttribute('data-cat') === 'all')); });
      apply();
    }
    // Cards sit in CSS columns, so the position comes from the layout box, not offsetTop.
    var top = card.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 8;
    scroller.scrollTo({ top: top, behavior: smooth ? 'smooth' : 'auto' });
    var box = scroller.getBoundingClientRect();
    if (box.top < 0 || box.top > innerHeight * 0.4) window.scrollTo({ top: scrollY + box.top - 96, behavior: smooth ? 'smooth' : 'auto' });
    cards.forEach(function (other) { other.classList.toggle('is-current', other === card); });
    history.replaceState(null, '', location.pathname + location.search + '#' + id);
    return true;
  }
  root.addEventListener('click', function (event) {
    var jump = event.target.closest('a[data-jump]');
    if (jump) { event.preventDefault(); show(jump.getAttribute('href').slice(1), true); return; }
    var anchor = event.target.closest('[data-copy-anchor]');
    if (anchor) {
      event.preventDefault();
      var id = anchor.getAttribute('href').slice(1);
      var link = location.origin + location.pathname + '#' + id;
      show(id, true);
      var done = function () { say(en ? 'Link copied' : 'Ссылка скопирована'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, done); else done();
    }
  });
  function say(text) {
    toast.textContent = text; toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.hidden = true; }, 1800);
  }

  var start = new URL(location.href);
  var startHash = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
  if (start.searchParams.get('q') && !startHash) { input.value = start.searchParams.get('q'); apply(); }
  if (startHash) {
    var target = startHash;
    // The browser has already jumped the whole page to the anchor; bring the list into view instead.
    requestAnimationFrame(function () { show(target, false); });
  }
})();
