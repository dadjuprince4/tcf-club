/* Données d'EXEMPLE pour l'aperçu hors ligne de l'espace équipe (jamais utilisées en réel) */
const d = (n) => new Date(Date.now() + n * 86400000);
const iso = (n) => d(n).toISOString();
const day = (n) => d(n).toISOString().slice(0, 10);
export function demoStudents() {
  const base = (id, p, extra = {}) => ({ id, email: p.firstName.toLowerCase() + '@exemple.com', created_at: iso(-20), last_sign_in_at: iso(-1), profile: { done: true, ...p }, last: { at: iso(-1) }, answers: 12, exams: 0, last_exam: null, is_staff: false, ...extra });
  return [
    base('d1', { firstName: 'Amina', lastName: 'K.', goal: 7, program: 'ee', examDate: day(9), hours: '5 à 7 h', days: [0, 2, 4], worry: 'co', city: 'Douala', country: 'Cameroun', phone: '+237 600 000 001', levelTest: { nclc: 5, co: 'B1', ce: 'B1' }, gift: { text: 'Exemple de texte envoyé pour la correction offerte.', words: 64, at: new Date(Date.now() - 864e5).toISOString(), status: 'envoyee' } }, { answers: 20 }),
    base('d2', { firstName: 'Carlos', lastName: 'M.', goal: 7, program: 'peq', examDate: day(18), hours: '2 à 4 h', days: [5], worry: 'ee', city: 'Abidjan', country: 'Côte d’Ivoire', phone: '+225 0700000002', plan: { id: 'complete', name: 'Formule complète', price: '390 $', per: '/ mois', chosenAt: iso(-1), status: 'a_finaliser' } }, { last: { at: iso(-7) }, last_sign_in_at: iso(-7) }),
    base('d3', { firstName: 'Fatou', lastName: 'D.', goal: 9, program: 'ee', examDate: day(63), hours: '8 à 10 h', days: [0, 1, 2, 3], worry: 'eo', city: 'Dakar', country: 'Sénégal', plan: { id: 'programme', name: 'Programme', price: '100 $', per: '/ mois', chosenAt: iso(-3), status: 'contacte' } }, { answers: 78, exams: 2, last_exam: { score: 512, skill: 'co', serie: 1 } }),
    base('d4', { firstName: 'Jean-Marc', lastName: 'T.', goal: 5, program: 'cit', examDate: day(30), hours: '5 à 7 h', days: [1, 3], worry: 'ce', city: 'Montréal', country: 'Canada' }, { answers: 39, exams: 1, last_exam: { score: 401, skill: 'co', serie: 1 } }),
    base('d5', { firstName: 'Mei', goal: 7, done: false }, { created_at: iso(0), answers: 0, last: null })
  ];
}
export function demoTeam() {
  return [
    { email: 'vous@tcfclub.ca', role: 'owner', perms: {}, invited_at: iso(-30), accepted_at: iso(-30) },
    { email: 'stephane@exemple.com', role: 'professeur', perms: {}, invited_at: iso(-5), accepted_at: iso(-4) },
    { email: 'assistante@exemple.com', role: 'assistante', perms: { formules: true }, invited_at: iso(-1), accepted_at: null }
  ];
}

/* Productions d'exemple à corriger (aperçu hors ligne uniquement) */
export function demoSubmissions() {
  return [
    { id: 'demo-1', user_id: 'd1', first_name: 'Amina', kind: 'ee', task: 1, subject: 'Vous venez d’emménager dans une nouvelle ville. Écrivez un message à un ami pour lui décrire votre logement et votre quartier.', body: 'Salut Marc ! Je suis enfin installée à Québec. Mon appartement est petit mais très lumineux, avec une grande fenêtre qui donne sur un parc. Le quartier est calme et il y a une boulangerie juste en bas. Les voisins sont gentils et le métro est à cinq minutes. Viens me voir bientôt, je te ferai visiter !', status: 'envoyee', created_at: iso(-1), goal: 7 },
    { id: 'demo-2', user_id: 'd3', first_name: 'Fatou', kind: 'eo', task: 3, subject: 'Le télétravail devrait-il devenir la règle pour tous les métiers qui le permettent ? Donnez votre avis.', audio_path: null, duration: 248, status: 'envoyee', created_at: iso(-3), goal: 9 },
    { id: 'demo-3', user_id: 'd4', first_name: 'Jean-Marc', kind: 'eo', task: 1, subject: 'Présentez-vous : votre parcours, votre métier et ce que vous aimez faire pendant votre temps libre.', audio_path: null, duration: 115, status: 'corrigee', feedback_text: 'Bonne présentation, claire et organisée. Travaillez les liaisons et variez les temps (passé composé / imparfait).', nclc: 6, reviewer: 'stephane@exemple.com', created_at: iso(-6), corrected_at: iso(-5), goal: 5 }
  ];
}
