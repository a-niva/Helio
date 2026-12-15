// Aperçu : ?theme=light|dark (défaut sombre). Référence du comportement de theme.ts (L3b).
(function () {
  const p = new URLSearchParams(location.search).get('theme');
  if (p === 'light') document.documentElement.dataset.theme = 'light';
  if (window.top === window) {
    const b = document.createElement('button');
    b.className = 'theme-toggle';
    b.textContent = p === 'light' ? 'Thème sombre' : 'Thème clair';
    b.onclick = () => { const u = new URL(location); u.searchParams.set('theme', p === 'light' ? 'dark' : 'light'); location = u; };
    addEventListener('DOMContentLoaded', () => document.body.append(b));
  }
})();
