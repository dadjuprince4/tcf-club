/* ==========================================================================
   TCF CLUB — Configuration et données de la page d'accueil
   --------------------------------------------------------------------------
   Les données « métier » vivent ici, séparées de l'affichage. Plus tard ce
   fichier pourra être alimenté par Supabase sans toucher au reste du code.
   ========================================================================== */

/* --- Barème IRCC du TCF Canada : note minimale par épreuve selon l'objectif NCLC.
       Repris de la maquette. ⚠ À faire valider avec les tableaux officiels IRCC avant mise en ligne.
       `use` = exemple de contexte (programme) affiché sous le sélecteur : à valider aussi. */
export const NCLC = {
  5: { co: 369, ce: 375, ee: 6,  eo: 6,  cefr: 'environ B1', use: "le Programme pilote d'immigration dans les communautés francophones demande au moins le NCLC 5 dans les quatre épreuves." },
  7: { co: 458, ce: 453, ee: 10, eo: 10, cefr: 'environ B2', use: 'les Travailleurs qualifiés (fédéral) demandent au moins le NCLC 7 dans la première langue officielle.' },
  9: { co: 523, ce: 524, ee: 14, eo: 14, cefr: 'environ C1', use: 'au-delà du minimum, un NCLC plus élevé rapporte plus de points de langue dans Entrée express.' }
};

/* Notes maximales par épreuve (TCF Canada) */
export const SCORE_MAX = { co: 699, ce: 699, ee: 20, eo: 20 };

/* --- Estimation du plan (maquette). ⚠ INDICATIF : volumes horaires à valider par l'équipe pédagogique.
       HOURS = heures de travail totales selon l'objectif ; WEEKS = semaines selon l'horizon (en mois). */
export const HOURS = { 5: 40, 7: 80, 9: 120 };
export const WEEKS = { 1: 4, 3: 13, 6: 26 };

/* --- Question du jour (index de la bonne réponse : 0 = A … 3 = D) */
export const QUESTION = { answer: 3 };

/* --- Valeurs à fournir avant la mise en production.
       Tant qu'une valeur est vide, l'élément correspondant reste masqué ou neutre :
       aucune donnée n'est inventée. */
export const SITE = {
  sessionMonth: null,          // ex. 'mars' → « …session de cours de groupe en mars 2027 »
  sessionYear: 2027,
  contact: { whatsapp: null, email: null },
  preply: { rating: null, reviews: null },
  priceNewPlan: null,          // prix de « Préparation à l'examen », ex. '150 $' → active la carte
  coachPhoto: null,            // ex. 'assets/img/stephane.webp' → remplace la photo provisoire
  testimonials: []             // [{ text, name, meta, result?, avatar? }] — uniquement de VRAIS avis ; vide = section masquée
};
