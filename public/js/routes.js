/* ==========================================================================
   Routes de l'application
   --------------------------------------------------------------------------
   Les pages des phases suivantes n'existent pas encore. Pour qu'aucun lien ne
   mène à une erreur 404, chaque lien interne porte :
     href="a-venir.html?page=formules"   ← solution temporaire (marche sans JS)
     data-route="/formules"              ← destination prévue
   Quand une page est développée : passer `built: true` ci-dessous. Le lien
   pointe alors automatiquement vers la vraie route, sans toucher au HTML.
   ========================================================================== */
export const ROUTES = {
  '/test-niveau':          { label: 'Test de niveau gratuit', built: true, file: 'test-niveau.html' },
  '/choix-niveau':         { label: 'Choix du niveau et plan de préparation', built: true, file: 'test-niveau.html' },
  '/formules':             { label: 'Parcours et tarifs', built: true, file: 'test-niveau.html' },
  '/cours-de-groupe':      { label: 'Cours de groupe', built: true, file: 'index.html#formules' },
  '/prepa-examen':         { label: "Préparation à l'examen", built: false },
  '/prepa-ecrit':          { label: "Préparation à l'expression écrite", built: false },
  '/prepa-oral':           { label: "Préparation à l'expression orale", built: false },
  '/tests-comprehension':  { label: 'Tests de compréhension', built: true, file: 'tests.html' },
  '/test-co-examen':       { label: 'Série complète de compréhension orale', built: true, file: 'test.html?serie=co-1&mode=examen' },
  '/test-co-entrainement': { label: 'Mode entraînement', built: true, file: 'test.html?serie=co-1&mode=entrainement' },
  '/simulateur':           { label: "Simulateur d'examen", built: true, file: 'test-niveau.html' },
  '/examen-oral':          { label: 'Examen blanc oral en visio', built: true, file: 'reserver.html' },
  '/sujets':               { label: "Sujets d'entraînement", built: false },
  '/guide-examen':         { label: "Le guide de l'examen", built: false },
  '/qui-sommes-nous':      { label: 'Qui sommes-nous', built: false },
  '/tableau-de-bord':      { label: 'Espace élève', built: true, file: 'tableau-de-bord.html' },
  '/parcours':             { label: 'Mon parcours', built: false },
  '/lecon':                { label: 'Leçon en cours', built: false },
  '/videotheque':          { label: 'Vidéothèque', built: false },
  '/progression':          { label: 'Progression et carnet d’erreurs', built: false },
  '/communaute':           { label: 'Communauté', built: false },
  '/parrainage':           { label: 'Parrainage', built: false },
  '/conditions':           { label: "Conditions d'utilisation", built: false },
  '/confidentialite':      { label: 'Politique de confidentialité', built: false }
};

/* Adresse à utiliser pour une route donnée (avec paramètres éventuels) */
export function resolveRoute(path, params = {}) {
  const route = ROUTES[path];
  const qs = new URLSearchParams(params);
  if (route && route.built) {
    const file = route.file || path.replace(/^\//, '') + '.html';
    const sep = file.includes('?') ? '&' : '?';
    return file + (qs.toString() ? sep + qs : '');
  }
  return 'a-venir.html?' + new URLSearchParams({ page: path.replace(/^\//, ''), ...params });
}

/* Aligne tous les liens [data-route] sur l'état réel des pages */
export function initRoutes() {
  const onHome = /(^|\/)(index\.html)?$/.test(location.pathname);
  document.querySelectorAll('a[data-route]').forEach((a) => {
    let href = resolveRoute(a.dataset.route);
    if (onHome && href.startsWith('index.html#')) href = href.slice('index.html'.length); /* même page : simple ancre */
    a.setAttribute('href', href);
  });
}
