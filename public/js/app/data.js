/* Navigation de l'espace élève : uniquement des pages réelles. Les pages à venir s'ajoutent ici quand elles existent. */
export const SERIES_COUNT = 40;

export const NAV = [
  { group: 'Apprendre', items: [
    { id: 'dashboard', label: 'Tableau de bord', icon: 'home', href: 'tableau-de-bord.html' },
    { id: 'tests', label: 'Tests de compréhension', icon: 'headphones', href: 'tests.html' },
    { id: 'oral', label: 'Expression orale', icon: 'mic', href: 'expression-orale.html' },
    { id: 'seances', label: 'Séances avec un examinateur', icon: 'video', href: 'mes-seances.html' },
    { id: 'revision', label: 'Carnet d’erreurs', icon: 'list', href: 'revision.html' },
    { id: 'jourj', label: 'Répétition du jour J', icon: 'flag', href: 'jour-j.html' },
    { id: 'test', label: 'Test de niveau', icon: 'target', href: 'test-niveau.html' }
  ] }
];

/* Onglets du bas sur mobile */
export const TABS = [
  { id: 'dashboard', label: 'Accueil', icon: 'home', href: 'tableau-de-bord.html' },
  { id: 'tests', label: 'S’entraîner', icon: 'headphones', href: 'tests.html' },
  { id: 'oral', label: 'Oral', icon: 'mic', href: 'expression-orale.html' },
  { id: 'profil', label: 'Profil', icon: 'users', href: 'profil.html' }
];
