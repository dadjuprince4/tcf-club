/* ==========================================================================
   Test de niveau gratuit : banque de questions + règles d'estimation
   - FREE : test rapide sans compte (≈ 3 min), difficulté croissante
   - MORE : suite débloquée par le compte gratuit
   Les audios viennent de la série 1 d'oral (assets/audio/co/serie-01) ; les textes
   d'écrit sont ceux de la série de démonstration (js/app/series/ce-1.js).
   Tous les chiffres d'estimation ci-dessous sont INDICATIFS et à valider par l'équipe.
   ========================================================================== */
const A = (n) => `assets/audio/co/serie-01/q${String(n).padStart(2, '0')}.mp3`;

export const FREE = [
  { skill: 'co', level: 'A1', audio: A(3), prompt: 'Écoutez la question et les 4 réponses, puis choisissez la bonne.', options: ['', '', '', ''], answer: 2 },
  { skill: 'ce', level: 'A1', title: 'Message de Karim', text: 'Salut Léa ! Je suis en retard, le bus ne passe pas. J’arrive au café dans 20 minutes. Commande-moi un thé, s’il te plaît.', prompt: 'Que demande Karim à Léa ?', options: ['D’attendre le bus.', 'De commander une boisson.', 'D’annuler le rendez-vous.', 'De venir le chercher.'], answer: 1 },
  { skill: 'co', level: 'A2', audio: A(9), prompt: 'Que veut faire cette femme ?', options: ['Acheter des médicaments.', 'Envoyer une lettre.', 'Prendre un transport.', 'Voir un film.'], answer: 1 },
  { skill: 'ce', level: 'B1', title: 'Le vélo d’hiver gagne du terrain', text: 'De plus en plus de Montréalais choisissent le vélo pour aller travailler, même en hiver. Selon la Ville, le nombre de cyclistes hivernaux a doublé en cinq ans. Les nouvelles pistes déneigées en priorité expliquent en grande partie ce succès.', prompt: 'Selon le texte, pourquoi les cyclistes sont-ils plus nombreux en hiver ?', options: ['Les transports en commun coûtent plus cher.', 'Les pistes cyclables sont déneigées en priorité.', 'La Ville offre des vélos gratuits.', 'Les hivers sont moins froids.'], answer: 1 },
  { skill: 'co', level: 'B1', audio: A(13), prompt: 'Pourquoi monsieur Didier appelle-t-il ?', options: ['Pour annuler un achat.', 'Pour modifier une commande.', 'Pour réclamer un paquet.', 'Pour retourner un colis.'], answer: 1 },
  { skill: 'ce', level: 'B2', title: 'Télétravail : le juste dosage', text: 'On présente souvent le télétravail comme une libération. Pourtant, plusieurs études montrent que l’isolement prolongé nuit à la créativité des équipes : les idées naissent aussi des échanges informels, devant la machine à café. Il ne s’agit donc pas de renoncer au télétravail, mais d’en trouver le juste dosage.', prompt: 'Quelle est la position de l’auteur ?', options: ['Le télétravail doit être interdit.', 'Le télétravail n’a que des avantages.', 'Il faut combiner télétravail et présence au bureau.', 'La créativité ne dépend pas des échanges.'], answer: 2 }
];

export const MORE = [
  { skill: 'ce', level: 'A2', title: 'À louer', text: 'Appartement deux pièces, 45 m², 3e étage avec ascenseur, près du métro Jean-Talon. 1 150 $ par mois, chauffage compris. Animaux non acceptés. Libre le 1er juillet.', prompt: 'Quelle information est vraie ?', options: ['Le chauffage est payé en plus.', 'Les chats sont acceptés.', 'L’appartement est disponible en juillet.', 'Il n’y a pas d’ascenseur.'], answer: 2 },
  { skill: 'co', level: 'B2', audio: A(22), prompt: 'Quel objectif Sylvie poursuit-elle en enseignant le français langue étrangère ?', options: ['La diffusion d’une langue qui exprime les nuances des sentiments.', 'La multiplication des actions pour la défense des droits de l’homme.', 'La promotion d’un moyen d’échanges entre les différentes nationalités.', 'La reconnaissance d’un patrimoine culturel unique par sa richesse.'], answer: 2 },
  { skill: 'ce', level: 'B1', title: 'Rapport trimestriel', text: 'Bonjour Sophie,\nSuite à notre réunion, je vous confirme que le rapport doit être remis jeudi et non vendredi, car le directeur part en congé. Pourriez-vous me faire parvenir votre partie d’ici mercredi midi ?\nMerci, Julien', prompt: 'Que doit faire Sophie ?', options: ['Envoyer sa partie mercredi midi au plus tard.', 'Remettre le rapport vendredi.', 'Remplacer le directeur.', 'Organiser une réunion jeudi.'], answer: 0 },
  { skill: 'co', level: 'C1', audio: A(33), prompt: 'En quoi consiste le concept présenté par la société Biomim Greenloop ?', options: ['À comparer les étapes du clonage naturel et artificiel.', 'À observer l’effet des activités humaines sur la nature.', 'À orienter la recherche en prenant la nature comme modèle.', 'À sensibiliser les hommes à respecter leur milieu naturel.'], answer: 2 },
  { skill: 'ce', level: 'C1', title: 'Ce que la machine ne traduit pas', text: 'La traduction automatique a fait des progrès spectaculaires ; elle n’a pas pour autant rendu les langues étrangères superflues. Comprendre une langue, c’est saisir ce qu’elle laisse entendre sans le dire : l’ironie, la politesse, le non-dit culturel. Or c’est précisément ce que la machine restitue le moins bien.', prompt: 'Que reproche implicitement l’auteur à la traduction automatique ?', options: ['Elle est trop lente.', 'Elle rend mal l’implicite.', 'Elle coûte trop cher.', 'Elle ignore le vocabulaire technique.'], answer: 1 },
  { skill: 'co', level: 'C2', audio: A(36), prompt: 'Que dit Nadia Bellaoui au sujet du service civique ?', options: ['C’est aux parents de choisir pour leurs enfants.', 'Il faut l’étendre à toutes les générations.', 'Le dispositif fonctionne bien tel qu’il est.', 'L’État doit l’imposer à la population.'], answer: 2 }
];

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/* Correspondance indicative CECRL → NCLC (à valider) */
export const NCLC_OF = { none: 3, A1: 3, A2: 4, B1: 5, B2: 7, C1: 9, C2: 10 };

/* Hypothèses du plan : heures par palier NCLC et rythme hebdomadaire conseillé (à valider) */
export const HOURS_PER_NCLC_STEP = 20;
export const HOURS_PER_WEEK = 6;

/* Niveau estimé : le plus haut niveau réussi, en tolérant une seule erreur sur le chemin */
export function estimate(items, answers) {
  const done = items.map((q, i) => ({ level: q.level, ok: answers[i] === q.answer, seen: answers[i] !== undefined }))
    .filter((q) => q.seen)
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  let best = 'none', errors = 0;
  for (const q of done) {
    if (q.ok) best = q.level;
    else if (++errors >= 2) break;
  }
  return best;
}
