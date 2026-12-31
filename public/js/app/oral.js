/* ==========================================================================
   Expression orale : l'élève s'enregistre sur les 3 tâches du TCF Canada,
   comme le jour J, puis l'envoie. Le professeur répond par un message vocal.
   Durées (TCF Canada) : tâche 1 = 2 min ; tâche 2 = 2 min de préparation + 3 min 30 ;
   tâche 3 = 4 min 30. Sujets rédigés par TCF Club (à valider par l'équipe).
   ========================================================================== */
import { initShell, skillTabs, wireSkillTabs } from './shell.js';
import { createEcrit } from './ecrit.js';
import { icon } from './icons.js';
import { boot } from './session.js';
import { listMine, submit, audioUrl, recorderSupported, startRecorder } from './corrections.js';
import { pushCTA } from './notify.js';
import { logActivity } from './engage.js';
import { autoTour, helpButton } from './tour.js';

const session = await boot();
initShell(session);
const main = document.getElementById('main');
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, '0')}`;
const dt = (iso) => new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' });

const TASKS = {
  1: { name: 'Tâche 1 · Entretien dirigé', prep: 0, rec: 120, what: 'Vous parlez de vous : parcours, travail, projets. Sans préparation.',
    subjects: [
      'Présentez-vous : votre parcours, votre métier et ce que vous aimez faire pendant votre temps libre.',
      'Parlez de votre ville : ce que vous y aimez, ce qui vous manquerait si vous la quittiez.',
      'Décrivez une journée type de votre semaine, du réveil jusqu’au soir.',
      'Expliquez pourquoi vous souhaitez vivre au Canada et ce que vous imaginez de votre nouvelle vie.',
      'Parlez d’une personne qui a compté dans votre parcours et expliquez pourquoi.',
      'Racontez vos dernières vacances : où vous êtes allé, avec qui, ce qui vous a marqué.'
    ] },
  2: { name: 'Tâche 2 · Exercice en interaction', prep: 120, rec: 210, what: 'Vous posez des questions pour obtenir des informations. Imaginez l’examinateur en face de vous.',
    subjects: [
      { c: 'logement', t: 'Vous cherchez un appartement à louer. L’examinateur est le propriétaire. Informez-vous sur le logement, le quartier, le loyer et les conditions.' },
      { c: 'logement', t: 'Vous allez emménager dans un nouvel immeuble. L’examinateur est le concierge. Posez des questions sur les règles, le stationnement, les poubelles et les voisins.' },
      { c: 'logement', t: 'Vous voulez partager une colocation. L’examinateur est l’un des colocataires. Renseignez-vous sur l’appartement, les dépenses et la vie commune.' },
      { c: 'logement', t: 'Vous devez déménager. L’examinateur travaille dans une entreprise de déménagement. Informez-vous sur les services, les délais, l’assurance et les prix.' },
      { c: 'loisirs', t: 'Vous voulez inscrire votre enfant à un club de sport. L’examinateur est le responsable du club. Posez-lui des questions : horaires, prix, matériel, encadrement.' },
      { c: 'loisirs', t: 'Vous souhaitez suivre un cours de cuisine. L’examinateur est l’organisateur. Posez des questions sur le programme, la durée, le prix et le niveau.' },
      { c: 'loisirs', t: 'Un festival de musique a lieu dans votre ville. L’examinateur travaille à l’office de tourisme. Informez-vous sur les concerts, les billets et l’accès.' },
      { c: 'loisirs', t: 'Vous voulez vous inscrire dans une bibliothèque. L’examinateur est le bibliothécaire. Posez des questions sur l’abonnement, les services et les activités.' },
      { c: 'travail', t: 'Vous arrivez dans une nouvelle entreprise. L’examinateur est un collègue. Posez-lui des questions sur l’équipe, les horaires et les habitudes.' },
      { c: 'travail', t: 'Vous voulez faire du bénévolat dans une association. L’examinateur en est le responsable. Informez-vous sur les missions, le temps demandé et la formation.' },
      { c: 'travail', t: 'Vous souhaitez reprendre des études du soir. L’examinateur est conseiller au cégep. Renseignez-vous sur les programmes, les horaires, les frais et les aides.' },
      { c: 'travail', t: 'Une agence de placement vous a contacté. L’examinateur est le recruteur. Posez des questions sur le poste, le salaire, le contrat et les avantages.' },
      { c: 'sante', t: 'Vous venez d’arriver dans la ville et cherchez un médecin de famille. L’examinateur travaille dans une clinique. Informez-vous sur les démarches et les délais.' },
      { c: 'sante', t: 'Vous voulez vous inscrire dans une salle de sport. L’examinateur est l’employé de l’accueil. Posez des questions sur les cours, les horaires et les tarifs.' },
      { c: 'sante', t: 'Vous souhaitez consulter une nutritionniste. L’examinateur est la secrétaire du cabinet. Renseignez-vous sur le suivi, les prix et le remboursement.' },
      { c: 'sante', t: 'Votre ami fait du yoga depuis un an. L’examinateur est cet ami. Posez-lui des questions pour savoir si cette activité pourrait vous convenir.' },
      { c: 'voyages', t: 'Vous préparez un voyage en Gaspésie. L’examinateur est un agent de voyages. Informez-vous sur l’itinéraire, l’hébergement, le transport et le budget.' },
      { c: 'voyages', t: 'Vous voulez louer une voiture pour les vacances. L’examinateur travaille dans une agence de location. Posez des questions sur les modèles, l’assurance et les conditions.' },
      { c: 'voyages', t: 'Vous allez prendre le train pour la première fois au Canada. L’examinateur est un employé de la gare. Renseignez-vous sur les billets, les bagages et les correspondances.' },
      { c: 'voyages', t: 'Votre collègue revient d’un séjour au Japon. L’examinateur est ce collègue. Posez-lui des questions sur son voyage pour préparer le vôtre.' },
      { c: 'services', t: 'Vous voulez acheter un vélo d’occasion. L’examinateur est le vendeur. Renseignez-vous sur l’état du vélo, son histoire et le prix.' },
      { c: 'services', t: 'Vous voulez ouvrir un compte bancaire. L’examinateur est le conseiller. Informez-vous sur les types de comptes, les frais et les cartes.' },
      { c: 'services', t: 'Vous organisez une fête d’anniversaire dans un restaurant. L’examinateur est le gérant. Posez des questions sur la salle, les menus, les prix et la réservation.' },
      { c: 'services', t: 'Votre téléphone est en panne. L’examinateur travaille dans un atelier de réparation. Renseignez-vous sur le diagnostic, le délai, le prix et la garantie.' }
    ] },
  3: { name: 'Tâche 3 · Point de vue', prep: 0, rec: 270, what: 'Vous donnez votre opinion sur un sujet et vous la défendez avec des arguments et des exemples.',
    subjects: [
      { c: 'education', t: 'Apprendre une langue étrangère dès l’école primaire : bonne ou mauvaise idée ?' },
      { c: 'education', t: 'Les études universitaires devraient-elles être gratuites pour tous ? Donnez votre avis.' },
      { c: 'education', t: 'Faut-il interdire les téléphones portables à l’école ? Justifiez votre position.' },
      { c: 'education', t: 'L’autorité est-elle encore nécessaire dans l’éducation des enfants ? Qu’en pensez-vous ?' },
      { c: 'travail', t: 'Le télétravail devrait-il devenir la règle pour tous les métiers qui le permettent ? Donnez votre avis.' },
      { c: 'travail', t: 'Selon vous, que doit faire un jeune pour trouver un premier emploi ?' },
      { c: 'travail', t: 'La semaine de quatre jours est-elle une bonne idée pour les entreprises et les salariés ?' },
      { c: 'travail', t: 'Vaut-il mieux un travail passionnant mal payé ou un travail ennuyeux bien payé ?' },
      { c: 'sante', t: 'Le sport devrait-il être obligatoire pour tous, à tous les âges ? Défendez votre point de vue.' },
      { c: 'sante', t: 'Le stress peut-il être positif ? Donnez des exemples.' },
      { c: 'sante', t: 'Faut-il taxer davantage les produits sucrés pour protéger la santé ? Qu’en pensez-vous ?' },
      { c: 'sante', t: 'Les animaux de compagnie rendent-ils les gens plus heureux ? Pourquoi ?' },
      { c: 'techno', t: 'Selon vous, les réseaux sociaux rapprochent-ils ou éloignent-ils les gens ? Justifiez.' },
      { c: 'techno', t: 'Faut-il limiter le temps d’écran des enfants ? Donnez votre avis.' },
      { c: 'techno', t: 'L’intelligence artificielle est-elle une chance ou une menace pour l’emploi ?' },
      { c: 'techno', t: 'Changer souvent de téléphone : besoin réel ou effet de mode ?' },
      { c: 'environnement', t: 'Faut-il interdire les voitures dans le centre des grandes villes ? Qu’en pensez-vous ?' },
      { c: 'environnement', t: 'Les gestes individuels suffisent-ils pour protéger l’environnement ?' },
      { c: 'environnement', t: 'Faut-il renoncer à l’avion pour les vacances afin de protéger la planète ?' },
      { c: 'environnement', t: 'Faut-il protéger tous les animaux en danger, même ceux qui posent problème à l’homme ?' },
      { c: 'societe', t: 'Vaut-il mieux vivre en ville ou à la campagne pour élever des enfants ? Donnez votre point de vue.' },
      { c: 'societe', t: 'Les jeunes devraient-ils faire une année de service civique avant leurs études ? Défendez votre position.' },
      { c: 'societe', t: 'Jusqu’à quel âge est-il raisonnable de travailler ? Justifiez.' },
      { c: 'societe', t: 'Les personnes âgées devraient-elles vivre avec leur famille plutôt qu’en résidence ?' },
      { c: 'culture', t: 'Est-il important de bien connaître la culture de son pays d’accueil ? Pourquoi ?' },
      { c: 'culture', t: 'Peut-on bien vivre dans un pays sans parler sa langue ?' },
      { c: 'culture', t: 'Une expérience à l’étranger est-elle indispensable pour réussir sa vie professionnelle ?' },
      { c: 'culture', t: 'Les traditions sont-elles encore importantes dans le monde moderne ?' }
    ] }
};

/* Thèmes des sujets (tâches 2 et 3) : couleur, icône, libellé */
const THEMES = {
  logement: { e: '🏠', fr: 'Logement', en: 'Housing', c: '#2A6AAE' },
  loisirs: { e: '🎭', fr: 'Loisirs et culture', en: 'Leisure & culture', c: '#8E44AD' },
  travail: { e: '💼', fr: 'Travail et économie', en: 'Work & economy', c: '#B7791F' },
  sante: { e: '🩺', fr: 'Santé', en: 'Health', c: '#C8202F' },
  voyages: { e: '✈️', fr: 'Voyages et transports', en: 'Travel & transport', c: '#0E7C86' },
  services: { e: '🛍️', fr: 'Commerces et services', en: 'Shops & services', c: '#6B7280' },
  education: { e: '🎓', fr: 'Éducation', en: 'Education', c: '#2F855A' },
  techno: { e: '📱', fr: 'Technologie et médias', en: 'Technology & media', c: '#4C51BF' },
  environnement: { e: '🌿', fr: 'Environnement', en: 'Environment', c: '#38A169' },
  societe: { e: '👨‍👩‍👧', fr: 'Société et famille', en: 'Society & family', c: '#D97706' },
  culture: { e: '🌍', fr: 'Immigration et culture', en: 'Immigration & culture', c: '#0F766E' }
};
TASKS[2].themeLabel = { travail: { fr: 'Travail et formation', en: 'Work & training' } };
const EN = () => document.documentElement.lang === 'en';
const subjText = (x) => (typeof x === 'string' ? x : x.t);
const themeName = (n, c) => { const o = (TASKS[n].themeLabel || {})[c] || THEMES[c]; return EN() ? o.en : o.fr; };
const badge = (n, c) => (c && THEMES[c] ? `<span class="theme-tag" style="--tc:${THEMES[c].c}" data-noi18n><span aria-hidden="true">${THEMES[c].e}</span>${esc(themeName(n, c))}</span>` : '');
const BANK_KEY = 'tcfclub.eoBank';
let bank = (() => { try { return JSON.parse(sessionStorage.getItem(BANK_KEY)) || { task: 3, theme: 'all' }; } catch (e) { return { task: 3, theme: 'all' }; } })();

let mine = [];
let S = null; // séance en cours

async function loadMine() { try { mine = await listMine(); } catch (e) { mine = []; } }

/* Expressions : deux boutons, orale ou écrite, sur la même page (?type=ecrit ouvre l'écrit) */
let type = new URLSearchParams(location.search).get('type') === 'ecrit' ? 'ecrit' : 'oral';
const head = (cur) => `<div class="page-head fade-in"><span class="eyebrow-sm">S’entraîner</span><h1>Expressions</h1><p>Parlez ou écrivez comme à l’examen, puis recevez le retour d’un professeur.</p></div>
  ${skillTabs([['oral', 'mic', 'Expression orale', 'Je parle'], ['ecrit', 'pen', 'Expression écrite', 'J’écris']], cur, 'Épreuve')}`;
const wireHead = () => wireSkillTabs(main, (id) => { type = id; history.replaceState(null, '', `?type=${id}`); view(); });
const ecrit = createEcrit({ main, head, wireHead, uid: session.user.uid, reload: async () => { await loadMine(); return mine; } });
const view = () => (type === 'ecrit' ? ecrit.home(mine) : home());

function home(msg = '') {
  const open = mine.filter((m) => m.kind === 'eo' && m.status === 'envoyee').length;
  main.innerHTML = `${head('oral')}<div id="sk-panel" role="tabpanel" aria-labelledby="sk-oral">
  <section class="or-hero fade-in">
    <div><span class="eyebrow-sm">Correction humaine</span>
      <h2>Expression orale</h2>
      <p>Enregistrez-vous sur une tâche, dans les conditions du jour J. Notre professeur vous répond par un <b>message vocal</b> : ce qui va, ce qui coince, et quoi travailler.</p></div>
    <ul class="or-promise"><li>${icon('mic')}<span>Votre voix, chronométrée comme à l’examen</span></li><li>${icon('chat')}<span>Un retour vocal d’un professeur formé</span></li><li>${icon('target')}<span>Un NCLC estimé pour votre jauge</span></li></ul>
  </section>
  ${msg ? `<p class="toast-inline" role="status">${msg}</p><div class="push-slot" id="push-cta"></div>` : ''}
  ${recorderSupported() ? '' : '<p class="lt-error">Votre navigateur ne permet pas l’enregistrement. Essayez avec Chrome, Edge ou Safari à jour.</p>'}
  <section class="or-tasks">${Object.entries(TASKS).map(([n, t], k) => `<article class="card or-task fade-in" style="--d:${k + 1}">
      <span class="or-task__n">${n}</span><h2>${t.name.split(' · ')[1]}</h2><p>${t.what}</p>
      <p class="or-task__time">${icon('clock')}${t.prep ? `${t.prep / 60} min de préparation + ` : 'Sans préparation · '}${fmt(t.rec).replace(':00', ' min').replace(':30', ' min 30')} d’enregistrement</p>
      <button type="button" class="btn btn--sm btn--blue" data-task="${n}"${recorderSupported() ? '' : ' disabled'}>S’entraîner sur cette tâche ${icon('arrow')}</button></article>`).join('')}</section>
  <section class="card or-bank fade-in" style="--d:4" aria-labelledby="or-b" id="or-bank"></section>
  <section class="card fade-in" style="--d:4" aria-labelledby="or-m">
    <div class="card__head"><h2 id="or-m">Mes enregistrements</h2>${open ? `<span class="pill pill--amber">${open} en attente de correction</span>` : ''}</div>
    ${mine.filter((m) => m.kind === 'eo').length ? `<ul class="or-list">${mine.filter((m) => m.kind === 'eo').map(itemHTML).join('')}</ul>` : '<p class="trend-empty">Aucun enregistrement pour l’instant. Commencez par la tâche 1 : deux minutes suffisent.</p>'}
  </section></div>`;
  wireHead();
  main.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => startTask(+b.dataset.task)));
  renderBank();
  pushCTA(document.getElementById('push-cta'));
  wireList();
}

/* ---------- Banque de sujets classés par thème (tâches 2 et 3) ----------
   Filtre : menu déroulant animé (thèmes + progression). Sujets : cartes, ouvertes dans une lightbox. */
const TIPS = {
  2: { title: { fr: 'Pistes de questions', en: 'Question ideas' },
    items: { fr: ['Quand… ? À quelle heure… ?', 'Combien coûte… ? Est-ce que le prix comprend… ?', 'Comment se passe… ? Comment faut-il… ?', 'Est-ce qu’il faut… ? Est-ce possible de… ?', 'Pour finir : remerciez et reformulez ce que vous avez compris.'],
      en: ['When…? At what time…?', 'How much is…? Does the price include…?', 'How does… work? How should I…?', 'Do I need to…? Is it possible to…?', 'To finish: thank them and sum up what you understood.'] } },
  3: { title: { fr: 'Plan conseillé', en: 'Suggested outline' },
    items: { fr: ['Reformulez la question et donnez clairement votre avis.', 'Premier argument + un exemple concret.', 'Deuxième argument + un exemple (votre vie, votre pays, le Canada).', 'Nuancez : « Certes…, mais… ».', 'Concluez en rappelant votre position.'],
      en: ['Restate the question and give your opinion clearly.', 'First argument + a concrete example.', 'Second argument + an example (your life, your country, Canada).', 'Add nuance: “Admittedly…, but…”.', 'Conclude by restating your position.'] } }
};
const L = (o) => (EN() ? o.en : o.fr);
let bankList = [];

function bankData() {
  const n = bank.task, list = TASKS[n].subjects.map((x, i) => ({ ...x, i }));
  const done = new Set(mine.filter((m) => m.kind === 'eo' && m.task === n).map((m) => m.subject));
  const themes = [...new Set(list.map((x) => x.c))];
  if (bank.theme !== 'all' && !themes.includes(bank.theme)) bank.theme = 'all';
  return { n, list, done, themes, shown: bank.theme === 'all' ? list : list.filter((x) => x.c === bank.theme) };
}
const saveBank = () => { try { sessionStorage.setItem(BANK_KEY, JSON.stringify(bank)); } catch (e) { /* rien */ } };

function renderBank() {
  const box = document.getElementById('or-bank'); if (!box) return;
  const { n, list, done, themes } = bankData();
  const prog = (c) => { const l = c === 'all' ? list : list.filter((x) => x.c === c); return [l.filter((x) => done.has(x.t)).length, l.length]; };
  const cur = bank.theme === 'all' ? { e: '✨', name: EN() ? 'All themes' : 'Tous les thèmes', c: 'var(--blue)' } : { e: THEMES[bank.theme].e, name: themeName(n, bank.theme), c: THEMES[bank.theme].c };
  const opt = (c) => { const [d, t] = prog(c); const th = c === 'all' ? null : THEMES[c];
    return `<li role="option" tabindex="-1" class="tsel__opt ${bank.theme === c ? 'is-on' : ''}" data-theme="${c}" aria-selected="${bank.theme === c}" style="--tc:${th ? th.c : 'var(--blue)'}">
      <span class="tsel__ico" aria-hidden="true">${th ? th.e : '✨'}</span><span class="tsel__name">${esc(c === 'all' ? (EN() ? 'All themes' : 'Tous les thèmes') : themeName(n, c))}</span>
      <span class="tsel__prog"><i style="width:${t ? Math.round(d / t * 100) : 0}%"></i></span><small>${d}/${t}</small></li>`; };
  box.innerHTML = `<div class="bank-head">
      <div><span class="eyebrow-sm">${EN() ? 'Topic bank' : 'Banque de sujets'}</span><h2 id="or-b">${EN() ? 'Topics by theme' : 'Sujets par thème'}</h2>
        <p class="note-small">${EN() ? 'Prepare a theme: its ideas and vocabulary work for several topics.' : 'Préparez un thème : ses idées et son vocabulaire servent pour plusieurs sujets.'}</p></div>
      <div class="bank-tools">
        <div class="bank-task" role="tablist" aria-label="${EN() ? 'Task' : 'Tâche'}">${[2, 3].map((k) => `<button type="button" role="tab" aria-selected="${k === n}" data-bank-task="${k}">${EN() ? 'Task' : 'Tâche'} ${k}</button>`).join('')}<span class="bank-task__pill" style="--x:${n === 2 ? 0 : 1}"></span></div>
        <div class="tsel" id="tsel">
          <button type="button" class="tsel__btn" aria-haspopup="listbox" aria-expanded="false" aria-controls="tsel-list" style="--tc:${cur.c}">
            <span class="tsel__ico" aria-hidden="true">${cur.e}</span><span class="tsel__lab"><small>${EN() ? 'Theme' : 'Thème'}</small>${esc(cur.name)}</span>
            <svg class="tsel__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
          <ul class="tsel__list" id="tsel-list" role="listbox" aria-label="${EN() ? 'Theme' : 'Thème'}" hidden>${['all', ...themes].map(opt).join('')}</ul>
        </div>
      </div></div>
    <p class="bank-count" id="bank-count" aria-live="polite"></p>
    <ul class="bank-grid" id="bank-grid"></ul>`;
  paintCards(true);
  box.querySelectorAll('[data-bank-task]').forEach((b) => b.addEventListener('click', () => { if (+b.dataset.bankTask === bank.task) return; bank = { task: +b.dataset.bankTask, theme: 'all' }; saveBank(); renderBank(); }));
  wireSelect(box);
}

function paintCards(animate = true) {
  const grid = document.getElementById('bank-grid'); if (!grid) return;
  const { n, shown, done } = bankData();
  bankList = shown;
  const t = TASKS[n];
  const dur = `${fmt(t.rec).replace(':00', ' min').replace(':30', ' min 30')}`;
  const draw = () => {
    grid.innerHTML = shown.map((x, k) => `<li class="bank-card ${done.has(x.t) ? 'is-done' : ''}" style="--tc:${THEMES[x.c].c};--d:${Math.min(k, 10)}">
      <button type="button" class="bank-card__btn" data-open="${k}" aria-haspopup="dialog">
        <span class="bank-card__top"><span class="bank-card__ico" aria-hidden="true">${THEMES[x.c].e}</span><span class="bank-card__theme">${esc(themeName(n, x.c))}</span>${done.has(x.t) ? `<span class="bank-card__done" aria-label="${EN() ? 'Recorded' : 'Enregistré'}">✓</span>` : ''}</span>
        <span class="bank-card__t" data-noi18n>${esc(x.t)}</span>
        <span class="bank-card__foot"><span>${icon('clock')}${dur}</span><span class="bank-card__go">${EN() ? 'Open' : 'Ouvrir'} ${icon('arrow')}</span></span>
      </button></li>`).join('');
    grid.classList.remove('is-out'); grid.classList.toggle('is-anim', animate);
    const c = document.getElementById('bank-count');
    if (c) c.textContent = EN() ? `${shown.length} topic${shown.length > 1 ? 's' : ''}` : `${shown.length} sujet${shown.length > 1 ? 's' : ''}`;
    grid.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openSubject(+b.dataset.open, b)));
  };
  if (animate && grid.children.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) { grid.classList.add('is-out'); setTimeout(draw, 180); } else draw();
}

function wireSelect(box) {
  const wrap = box.querySelector('#tsel'), btn = wrap.querySelector('.tsel__btn'), list = wrap.querySelector('.tsel__list');
  const opts = () => [...list.querySelectorAll('[role="option"]')];
  const open = () => { list.hidden = false; requestAnimationFrame(() => wrap.classList.add('is-open')); btn.setAttribute('aria-expanded', 'true'); (list.querySelector('.is-on') || opts()[0]).focus(); document.addEventListener('pointerdown', outside, true); };
  const close = (focus = true) => { wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); setTimeout(() => { if (!wrap.classList.contains('is-open')) list.hidden = true; }, 200); document.removeEventListener('pointerdown', outside, true); if (focus) btn.focus(); };
  const outside = (e) => { if (!wrap.contains(e.target)) close(false); };
  const pick = (c) => {
    close();
    if (c === bank.theme) return;
    bank.theme = c; saveBank();
    const { n } = bankData(); const th = c === 'all' ? null : THEMES[c];
    btn.style.setProperty('--tc', th ? th.c : 'var(--blue)');
    btn.querySelector('.tsel__ico').textContent = th ? th.e : '✨';
    btn.querySelector('.tsel__lab').innerHTML = `<small>${EN() ? 'Theme' : 'Thème'}</small>${esc(c === 'all' ? (EN() ? 'All themes' : 'Tous les thèmes') : themeName(n, c))}`;
    btn.classList.remove('is-pop'); void btn.offsetWidth; btn.classList.add('is-pop');
    opts().forEach((o) => { const on = o.dataset.theme === c; o.classList.toggle('is-on', on); o.setAttribute('aria-selected', on); });
    paintCards(true);
  };
  btn.addEventListener('click', () => (btn.getAttribute('aria-expanded') === 'true' ? close() : open()));
  btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
  list.addEventListener('click', (e) => { const o = e.target.closest('[role="option"]'); if (o) pick(o.dataset.theme); });
  list.addEventListener('keydown', (e) => {
    const all = opts(), i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); all[Math.min(all.length - 1, i + 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); all[Math.max(0, i - 1)].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); all[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); all[all.length - 1].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (i >= 0) pick(all[i].dataset.theme); }
    else if (e.key === 'Escape' || e.key === 'Tab') { close(e.key === 'Escape'); }
  });
}

/* Lightbox d'un sujet : détail, conseils, navigation entre les sujets du filtre */
function openSubject(k, from) {
  const { n, done } = bankData(); const t = TASKS[n];
  let dlg = document.getElementById('subj-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'subj-dlg'; dlg.className = 'subj-dlg'; dlg.setAttribute('aria-labelledby', 'subj-t');
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDlg(); });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' && !e.target.closest('button.btn')) dlg.querySelector('[data-nav="1"]')?.click(); if (e.key === 'ArrowLeft') dlg.querySelector('[data-nav="-1"]')?.click(); });
  }
  const closeDlg = () => { dlg.classList.add('is-closing'); setTimeout(() => { dlg.classList.remove('is-closing'); dlg.close(); from?.focus?.(); }, 180); };
  const show = (j, dir = 0) => {
    const x = bankList[j]; if (!x) return;
    const th = THEMES[x.c], tips = TIPS[n];
    dlg.style.setProperty('--tc', th.c);
    dlg.innerHTML = `<div class="subj-dlg__in ${dir ? (dir > 0 ? 'from-r' : 'from-l') : ''}">
      <div class="subj-dlg__hero"><span class="subj-dlg__ico" aria-hidden="true">${th.e}</span>
        <div><span class="subj-dlg__theme">${esc(themeName(n, x.c))}</span><span class="subj-dlg__task">${esc(EN() ? { 2: 'Task 2 · Interaction', 3: 'Task 3 · Point of view' }[n] : t.name)} · ${t.prep ? `${t.prep / 60} min ${EN() ? 'prep' : 'de préparation'} + ` : ''}${fmt(t.rec)}</span></div>
        <button type="button" class="subj-dlg__x" data-close aria-label="${EN() ? 'Close' : 'Fermer'}">✕</button></div>
      <div class="subj-dlg__body">
        ${done.has(x.t) ? `<p class="subj-dlg__done">✓ ${EN() ? 'You have already recorded this topic' : 'Vous avez déjà enregistré ce sujet'}</p>` : ''}
        <p class="subj-dlg__t" id="subj-t" data-noi18n>${esc(x.t)}</p>
        <div class="subj-dlg__tips"><b>${esc(L(tips.title))}</b><ol>${L(tips.items).map((it) => `<li>${esc(it)}</li>`).join('')}</ol></div>
      </div>
      <div class="subj-dlg__foot">
        <div class="subj-dlg__nav"><button type="button" class="subj-dlg__arrow" data-nav="-1" aria-label="${EN() ? 'Previous topic' : 'Sujet précédent'}"${j ? '' : ' disabled'}>‹</button>
          <span>${j + 1} / ${bankList.length}</span>
          <button type="button" class="subj-dlg__arrow" data-nav="1" aria-label="${EN() ? 'Next topic' : 'Sujet suivant'}"${j < bankList.length - 1 ? '' : ' disabled'}>›</button></div>
        <button type="button" class="btn btn--red" data-start${recorderSupported() ? '' : ' disabled'}>${icon('mic')} ${EN() ? 'Start recording' : 'Commencer l’enregistrement'}</button>
      </div></div>`;
    dlg.querySelector('[data-close]').addEventListener('click', closeDlg);
    dlg.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => show(j + +b.dataset.nav, +b.dataset.nav)));
    dlg.querySelector('[data-start]').addEventListener('click', () => { dlg.close(); startTask(n, x.i); window.scrollTo({ top: 0 }); });
    dlg.querySelector(dir ? `[data-nav="${dir}"]:not([disabled])` : '[data-start]')?.focus() || dlg.querySelector('[data-start]').focus();
  };
  show(k);
  if (!dlg.open) dlg.showModal();
}

function itemHTML(m) {
  const done = m.status === 'corrigee';
  return `<li class="or-item ${done ? 'is-done' : ''}">
    <div class="or-item__top"><b>${esc(TASKS[m.task]?.name || 'Tâche ' + m.task)}</b><span class="pill ${done ? 'pill--ok' : 'pill--amber'}">${done ? 'Corrigé' : 'En attente'}</span></div>
    <p class="or-item__sub" data-noi18n>${esc(m.subject)}</p>
    <p class="note-small">Envoyé le ${esc(dt(m.created_at))}${m.duration ? ` · ${fmt(m.duration)}` : ''}</p>
    <div class="or-audio"><span>Mon enregistrement</span><button type="button" class="btn btn--sm btn--outline" data-play="${esc(m.audio_path || '')}">Écouter</button></div>
    ${done ? `<div class="or-fb"><div class="or-fb__head"><span class="or-fb__av">S</span><div><b>Retour du professeur</b><small>${esc(dt(m.corrected_at))}${m.nclc ? ` · NCLC estimé : ${m.nclc}` : ''}</small></div></div>
      ${m.feedback_audio_path ? `<button type="button" class="btn btn--sm" data-play="${esc(m.feedback_audio_path)}">${icon('play')} Écouter le retour vocal</button>` : ''}
      ${m.feedback_text ? `<p class="or-fb__txt">${esc(m.feedback_text)}</p>` : ''}</div>` : '<p class="note-small">Correction sous 48 h. Vous la retrouverez ici.</p>'}
  </li>`;
}

function wireList() {
  main.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', async () => {
    if (!b.dataset.play) return;
    b.disabled = true;
    const url = await audioUrl(b.dataset.play);
    const a = document.createElement('audio'); a.controls = true; a.src = url || ''; a.className = 'or-player';
    b.replaceWith(a); a.play().catch(() => {});
  }));
}

/* ---------- Séance d'enregistrement ---------- */
function startTask(n, subjectIndex) {
  const t = TASKS[n];
  const i = subjectIndex ?? Math.floor(Math.random() * t.subjects.length);
  S = { n, t, i, subject: subjText(t.subjects[i]), theme: t.subjects[i].c, phase: t.prep ? 'prep' : 'ready', left: t.prep || t.rec, rec: null, blob: null, duration: 0, timer: null, url: null };
  session_();
}

/* « Changer de sujet » : reste dans le même thème s'il y a d'autres sujets */
function nextSubject(t, i) {
  const c = t.subjects[i].c, L = t.subjects.length;
  for (let k = 1; k < L; k++) { const j = (i + k) % L; if (!c || t.subjects[j].c === c) return j; }
  return (i + 1) % L;
}

function session_() {
  const { t, n } = S;
  const total = S.phase === 'prep' ? t.prep : t.rec;
  const pct = S.phase === 'prep' || S.phase === 'rec' ? (1 - S.left / total) * 100 : S.phase === 'done' ? 100 : 0;
  main.innerHTML = `<section class="or-sess fade-in" aria-labelledby="or-t">
    <div class="or-sess__top"><button type="button" class="rv-quit" id="back">${icon('chevron')} Retour</button><span class="pill pill--blue">${esc(t.name)}</span></div>
    <div class="card or-subject"><div class="or-subject__top"><span class="eyebrow-sm">Votre sujet</span>${badge(S.n, S.theme)}</div><p id="or-t" data-noi18n>${esc(S.subject)}</p>
      ${S.phase === 'ready' || S.phase === 'prep' ? '<button type="button" class="cx-link" id="other">Changer de sujet</button>' : ''}</div>
    <div class="or-stage is-${S.phase}">
      <div class="or-ring" style="--p:${pct}%"><button type="button" class="or-mic" id="mic" aria-label="${S.phase === 'rec' ? 'Arrêter l’enregistrement' : 'Commencer l’enregistrement'}"${S.phase === 'done' ? ' disabled' : ''}>${S.phase === 'rec' ? '<span class="or-stop"></span>' : icon('mic')}</button></div>
      <div class="or-meter" aria-hidden="true">${'<i></i>'.repeat(24)}</div>
      <p class="or-clock" id="clock">${S.phase === 'done' ? fmt(S.duration) : fmt(S.left)}</p>
      <p class="or-hint">${{ prep: 'Préparation : notez vos idées. L’enregistrement démarrera tout seul.', ready: `Appuyez sur le micro quand vous êtes prêt. Vous avez ${fmt(t.rec)}.`, rec: 'Vous êtes enregistré. Parlez naturellement, comme devant l’examinateur.', done: 'C’est enregistré. Réécoutez-vous, puis envoyez.' }[S.phase]}</p>
      ${S.phase === 'prep' ? '<button type="button" class="btn btn--sm btn--outline" id="skip">Je suis prêt, commencer</button>' : ''}
    </div>
    ${S.phase === 'done' ? `<div class="card or-review"><audio controls src="${S.url}" class="or-player"></audio>
      <div class="or-actions"><button type="button" class="btn btn--outline" id="redo">Recommencer</button><button type="button" class="btn btn--blue" id="send">Envoyer au professeur ${icon('arrow')}</button></div>
      <p class="lt-error" id="err" hidden role="alert"></p></div>` : ''}
  </section>`;
  document.getElementById('back').addEventListener('click', stopAll);
  if (S.phase === 'ready' || S.phase === 'prep') { helpButton('oral-rec'); autoTour('oral-rec', 500); }
  document.getElementById('other')?.addEventListener('click', () => { clearInterval(S.timer); startTask(n, nextSubject(t, S.i)); });
  document.getElementById('mic').addEventListener('click', () => (S.phase === 'rec' ? stopRec() : startRec()));
  document.getElementById('skip')?.addEventListener('click', () => { clearInterval(S.timer); S.phase = 'ready'; startRec(); });
  document.getElementById('redo')?.addEventListener('click', () => { URL.revokeObjectURL(S.url); startTask(n, S.i); });
  document.getElementById('send')?.addEventListener('click', send);
  if (S.phase === 'prep' && !S.timer) {
    S.timer = setInterval(() => { S.left -= 1; const c = document.getElementById('clock'); if (c) c.textContent = fmt(S.left); document.querySelector('.or-ring')?.style.setProperty('--p', `${(1 - S.left / t.prep) * 100}%`); if (S.left <= 0) { clearInterval(S.timer); S.timer = null; S.phase = 'ready'; startRec(); } }, 1000);
  }
}

async function startRec() {
  try {
    const bars = () => [...document.querySelectorAll('.or-meter i')];
    S.rec = await startRecorder({ onLevel: (v) => bars().forEach((b, k) => b.style.setProperty('--h', `${Math.max(8, v * 100 * (0.5 + Math.abs(Math.sin(k * 1.7 + Date.now() / 160))))}%`)) });
  } catch (e) {
    S.phase = 'ready'; session_();
    const h = document.querySelector('.or-hint'); if (h) { h.textContent = 'Micro refusé ou introuvable. Autorisez le micro dans votre navigateur, puis réessayez.'; h.classList.add('is-err'); }
    return;
  }
  clearInterval(S.timer); S.timer = null;
  S.phase = 'rec'; S.left = S.t.rec; session_();
  S.timer = setInterval(() => {
    S.left -= 1;
    const c = document.getElementById('clock'); if (c) c.textContent = fmt(S.left);
    document.querySelector('.or-ring')?.style.setProperty('--p', `${(1 - S.left / S.t.rec) * 100}%`);
    if (S.left <= 0) stopRec();
  }, 1000);
}

async function stopRec() {
  clearInterval(S.timer); S.timer = null;
  if (!S.rec) return;
  const { blob, duration } = await S.rec.stop();
  S.rec = null; S.blob = blob; S.duration = Math.min(duration, S.t.rec); S.url = URL.createObjectURL(blob); S.phase = 'done';
  session_();
}

async function send() {
  const btn = document.getElementById('send'), err = document.getElementById('err');
  btn.disabled = true; btn.textContent = 'Envoi…';
  try {
    await submit({ kind: 'eo', task: S.n, subject: S.subject, blob: S.blob, duration: S.duration });
    logActivity({ xp: 40, badge: 'first_oral', kind: 'oral' });
    URL.revokeObjectURL(S.url); S = null;
    await loadMine(); home('Envoyé ! Le professeur vous répondra ici, par message vocal.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    btn.disabled = false; btn.textContent = 'Réessayer l’envoi';
    err.textContent = 'Envoi impossible : ' + (e.message || 'vérifiez votre connexion.'); err.hidden = false;
  }
}

async function stopAll() {
  if (S?.timer) clearInterval(S.timer);
  if (S?.rec) await S.rec.stop();
  S = null; home();
}

await loadMine();
view();
helpButton(() => (type === 'ecrit' ? 'ecrit' : 'oral'));
if (type === 'oral') autoTour('oral');
