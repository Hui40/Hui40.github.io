(() => {
  const html = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  html.classList.add('m-enter');
  window.setTimeout(() => html.classList.add('m-enter-done'), reduced ? 0 : 700);
})();
