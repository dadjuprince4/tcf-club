/* ==========================================================================
   Apparition progressive des sections au défilement
   Le contenu n'est masqué (classe .reveal-on) QU'APRÈS la création réussie de
   l'IntersectionObserver : si le script échoue, la page reste entièrement lisible.
   ========================================================================== */
export function initReveal() {
  const items = [...document.querySelectorAll('.reveal')];
  const showAll = () => items.forEach((el) => el.classList.add('is-visible'));
  if (!('IntersectionObserver' in window)) return;

  let io;
  try {
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-visible');
        io.unobserve(en.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
  } catch (e) { return; }

  const seen = new Map();
  items.forEach((el) => {
    const n = seen.get(el.parentElement) || 0;
    el.style.setProperty('--i', Math.min(n, 3));
    seen.set(el.parentElement, n + 1);
    io.observe(el);
  });
  document.documentElement.classList.add('reveal-on');

  /* filets de sécurité : impression, et éléments déjà visibles que l'observateur aurait manqués */
  window.addEventListener('beforeprint', showAll);
  window.addEventListener('load', () => setTimeout(() => {
    items.forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-visible'); });
  }, 1200));
}
