// View and click attribution lives in consent.js.
(function () {
  const blocks = document.querySelectorAll('.bo');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
      entry.target.classList.add('is-seen');
      observer.unobserve(entry.target);
    }), { threshold: 0.6 });
    blocks.forEach(block => observer.observe(block));
  }
})();
