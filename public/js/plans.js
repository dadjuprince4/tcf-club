/* ==========================================================================
   Formules (reprises à l'identique de la page d'accueil)
   La devise du « $ » reste à confirmer par l'équipe. Aucun paiement en ligne :
   le choix est enregistré, l'équipe recontacte l'élève pour finaliser.
   ========================================================================== */
export const PLANS = [
  { id: 'comprehension', name: 'Compréhension expliquée', text: '80 tests chronométrés, 40 sujets expliqués', price: '60 $', per: '/ 4 semaines' },
  { id: 'programme', name: 'Programme', text: 'Tout le parcours en vidéo', price: '100 $', per: '/ mois' },
  { id: 'prepa', name: 'Préparation à l’examen', text: 'Écrit et oral, B1 ou B2', price: null, per: '/ mois', pending: true },
  { id: 'groupe', name: 'Cours de groupe', text: '5 élèves, 1 h 30 en direct', price: '40 $', per: '/ séance' },
  { id: 'complete', name: 'Formule complète', text: 'Tout inclus, suivi personnel', price: '390 $', per: '/ mois', featured: true }
];
export const planById = (id) => PLANS.find((p) => p.id === id);
