/* ==========================================================================
   « Votre parcours » : frise animée
   La ligne se remplit avec le défilement ; chaque étape s'allume quand elle
   atteint le milieu de l'écran. Sans JS (ou animations réduites), la frise est
   affichée complète : la classe .tl-on n'est posée qu'une fois ce script actif.
   ========================================================================== */
export function initTimeline() {
  const tl = document.getElementById('timeline');
  if (!tl) return;
  const steps = [...tl.querySelectorAll('.tl-step')];
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  document.documentElement.classList.add('tl-on');
  let ticking = false;

  const update = () => {
    ticking = false;
    const mid = window.innerHeight * 0.6;
    const r = tl.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    tl.style.setProperty('--p', p.toFixed(3));
    steps.forEach((s) => {
      const node = s.querySelector('.tl-node').getBoundingClientRect();
      s.classList.toggle('is-active', node.top + node.height / 2 < mid);
    });
  };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  window.addEventListener('beforeprint', () => { document.documentElement.classList.remove('tl-on'); tl.style.setProperty('--p', 1); });
  update();
}
