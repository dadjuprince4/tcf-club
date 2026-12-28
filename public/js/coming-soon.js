/* Page temporaire « à venir » : affiche le nom de la page demandée (via ?page=…) */
import { ROUTES } from './routes.js';
const page = new URLSearchParams(location.search).get('page') || '';
const route = ROUTES['/' + page];
const label = route ? route.label : null;
const target = document.getElementById('soon-label');
if (target) target.textContent = label ? `La page « ${label} » est en cours de préparation.` : 'Cette page est en cours de préparation.';

/* Venant de l'espace élève : proposer d'y revenir */
try {
  const ref = new URL(document.referrer);
  if (ref.origin === location.origin && /tableau-de-bord|tests|test\.html/.test(ref.pathname)) {
    const back = document.createElement('a');
    back.className = 'btn btn--outline btn--lg';
    back.href = ref.href;
    back.textContent = 'Revenir à l’espace élève';
    document.querySelector('.soon__inner .btn')?.after(back);
  }
} catch (e) { /* pas de page précédente */ }
