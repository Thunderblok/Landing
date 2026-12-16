(() => {
  const windowEl = document.getElementById("product-window");
  if (!windowEl || !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  windowEl.dataset.pending = '';
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    windowEl.classList.add('is-playing');
    windowEl.removeAttribute('data-pending');
    window.setTimeout(() => windowEl.classList.remove('is-playing'), 3500);
  }, { threshold: 0.15 });
  observer.observe(windowEl);
})();
