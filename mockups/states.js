// Sélecteur d'états pour les maquettes : <body data-states="nominal,repos,…"> + éléments [data-state-of="repos"] (plusieurs états : séparés par |).
// Hors iframe, des boutons apparaissent en haut à gauche ; ?state=repos force un état (utile dans la galerie).
addEventListener('DOMContentLoaded', () => {
  const list = (document.body.dataset.states || '').split(',').filter(Boolean);
  if (!list.length) return;
  const show = (s) => {
    document.querySelectorAll('[data-state-of]').forEach((el) => { el.hidden = !el.dataset.stateOf.split('|').includes(s); });
    document.querySelectorAll('.states button').forEach((b) => b.classList.toggle('on', b.textContent === s));
  };
  const first = new URLSearchParams(location.search).get('state') || list[0];
  if (window.top === window) {
    const bar = document.createElement('div'); bar.className = 'states';
    list.forEach((s) => { const b = document.createElement('button'); b.textContent = s; b.onclick = () => show(s); bar.append(b); });
    document.body.append(bar);
  }
  show(first);
});
