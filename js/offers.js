// The two site offers (scripts/offer-banners.mjs, styles/offers.css).
// World title: the page carries the season dates; here the pill counts the days in Moscow dates
// and the block removes itself from the hide date, so the static build never depends on today.
// Both offers: the first time most of a block is on screen it gets .is-seen (one light pass over its button)
// and, with consent, a view event; a tap on the world button is measured too (window.mlbbMeasure from consent.js).
(function () {
  const en = document.documentElement.lang === 'en';
  const msk = date => new Date(date + 'T00:00:00+03:00');
  const plural = (n, one, few, many) => {
    const m = n % 10, h = n % 100;
    return m === 1 && h !== 11 ? one : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? few : many;
  };
  const now = new Date();
  document.querySelectorAll('.wo[data-season-start]').forEach(block => {
    const start = msk(block.dataset.seasonStart), hide = msk(block.dataset.seasonHide);
    if (now >= hide) { block.remove(); return; }
    const days = Math.ceil((start - now) / 864e5);
    block.querySelectorAll('.wo__when').forEach(pill => {
      const number = pill.querySelector('[data-days]'), words = pill.querySelector('[data-when]');
      if (days >= 1) {
        number.textContent = days; number.hidden = false; pill.classList.add('wo__when--count');
        words.textContent = en ? `${days === 1 ? 'day' : 'days'} to the new season` : `${plural(days, 'день', 'дня', 'дней')} до нового сезона`;
      } else {
        number.hidden = true; pill.classList.add('wo__when--live');
        words.textContent = en ? 'The new season has started' : 'Новый сезон уже идёт';
      }
    });
  });
  const measure = (event, block) => window.mlbbMeasure?.(event, { offer_id: block.matches('.wo') ? 'world' : block.dataset.rankOffer || 'other', offer_position: block.dataset.offerPosition || (block.matches('.wo--strip') ? 'strip' : 'other') });
  const blocks = document.querySelectorAll('.bo, .wo');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-seen');
      // The price offer's view is counted by consent.js (rank_offer_view); the world offer has its own event.
      if (entry.target.matches('.wo')) measure('world_offer_view', entry.target);
      observer.unobserve(entry.target);
    }), { threshold: 0.6 });
    blocks.forEach(block => observer.observe(block));
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('.wo a.wo__btn');
    if (button) measure('world_offer_click', button.closest('.wo'));
  }, true);
})();
