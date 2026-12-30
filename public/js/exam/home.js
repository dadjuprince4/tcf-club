/* Accueil : prochaine disponibilité de chaque examinateur (les noms sont déjà dans le HTML, la page reste lisible sans réseau) */
export function initExaminers() {
  const box = document.getElementById('ex-cards'); if (!box) return;
  const go = async () => {
    try {
      const { catalog, T, dayShort, time, face, titleOf, esc } = await import('./data.js');
      const C = await catalog();
      if (!C.examiners.length) return;
      const any = C.examiners.some((e) => e.slots.length);
      box.classList.toggle('has-slots', any);
      box.innerHTML = C.examiners.map((e) => `<li><a class="ex-card" href="reserver.html?e=${esc(e.slug)}">${face(e)}
        <span class="ex-card__txt"><strong data-noi18n>${esc(e.name)}</strong><small class="ex-card__title">${esc(titleOf(e))}</small></span>
        <span class="ex-card__next ${e.slots.length ? 'is-on' : ''}"><i></i><span>${e.slots.length ? `${esc(dayShort(e.slots[0]))}, ${esc(time(e.slots[0]))}` : any ? T('Complet pour l’instant', 'Fully booked for now') : T('Horaires bientôt en ligne', 'Times coming soon')}</span></span>
        <svg class="ex-card__go" aria-hidden="true"><use href="#i-chevron"/></svg></a></li>`).join('');
    } catch (e) { /* les cartes d'origine restent affichées */ }
  };
  if (!('IntersectionObserver' in window)) { go(); return; }
  const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { io.disconnect(); go(); } }, { rootMargin: '600px' });
  io.observe(box);
}
