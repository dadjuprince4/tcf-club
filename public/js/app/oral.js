/* ==========================================================================
   Expression orale : l'élève s'enregistre sur les 3 tâches du TCF Canada,
   comme le jour J, puis l'envoie. L'examinateur répond par un message vocal.
   Durées (TCF Canada) : tâche 1 = 2 min ; tâche 2 = 2 min de préparation + 3 min 30 ;
   tâche 3 = 4 min 30. Sujets rédigés par TCF Club (à valider par l'équipe).
   ========================================================================== */
import { initShell } from './shell.js';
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

function home(msg = '') {
  const open = mine.filter((m) => m.kind === 'eo' && m.status === 'envoyee').length;
  main.innerHTML = `
  <section class="or-hero fade-in">
    <div><span class="eyebrow-sm">Correction humaine</span>
      <h1>Expression orale</h1>
      <p>Enregistrez-vous sur une tâche, dans les conditions du jour J. Notre examinateur vous répond par un <b>message vocal</b> : ce qui va, ce qui coince, et quoi travailler.</p></div>
    <ul class="or-promise"><li>${icon('mic')}<span>Votre voix, chronométrée comme à l’examen</span></li><li>${icon('chat')}<span>Un retour vocal d’un examinateur formé</span></li><li>${icon('target')}<span>Un NCLC estimé pour votre jauge</span></li></ul>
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
  </section>`;
  main.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => startTask(+b.dataset.task)));
  renderBank();
  pushCTA(document.getElementById('push-cta'));
  wireList();
}

/* ---------- Banque de sujets classés par thème (tâches 2 et 3) ---------- */
function renderBank() {
  const box = document.getElementById('or-bank'); if (!box) return;
  const n = bank.task, list = TASKS[n].subjects.map((x, i) => ({ ...x, i }));
  const done = new Set(mine.filter((m) => m.kind === 'eo' && m.task === n).map((m) => m.subject));
  const themes = [...new Set(list.map((x) => x.c))];
  if (bank.theme !== 'all' && !themes.includes(bank.theme)) bank.theme = 'all';
  const shown = bank.theme === 'all' ? list : list.filter((x) => x.c === bank.theme);
  const count = (c) => { const l = list.filter((x) => x.c === c); return `${l.filter((x) => done.has(x.t)).length}/${l.length}`; };
  box.innerHTML = `<div class="card__head"><div><h2 id="or-b">Sujets par thème</h2><p class="note-small">Préparez un thème : ses idées et son vocabulaire servent pour plusieurs sujets.</p></div>
      <div class="seg" role="tablist" aria-label="Tâche">${[2, 3].map((k) => `<button type="button" role="tab" aria-selected="${k === n}" class="${k === n ? 'is-on' : ''}" data-bank-task="${k}">Tâche ${k}</button>`).join('')}</div></div>
    <div class="theme-chips" role="group" aria-label="Filtrer par thème" data-noi18n>
      <button type="button" class="theme-chip ${bank.theme === 'all' ? 'is-on' : ''}" data-bank-theme="all" aria-pressed="${bank.theme === 'all'}">${EN() ? 'All' : 'Tous'} <small>${done.size ? list.filter((x) => done.has(x.t)).length + '/' : ''}${list.length}</small></button>
      ${themes.map((c) => `<button type="button" class="theme-chip ${bank.theme === c ? 'is-on' : ''}" style="--tc:${THEMES[c].c}" data-bank-theme="${c}" aria-pressed="${bank.theme === c}"><span aria-hidden="true">${THEMES[c].e}</span>${esc(themeName(n, c))} <small>${count(c)}</small></button>`).join('')}
    </div>
    <ul class="bank-list">${shown.map((x) => `<li class="bank-item ${done.has(x.t) ? 'is-done' : ''}" style="--tc:${THEMES[x.c].c}">
      <div class="bank-item__top">${badge(n, x.c)}${done.has(x.t) ? '<span class="bank-done">✓ Déjà enregistré</span>' : ''}</div>
      <p class="bank-item__t" data-noi18n>${esc(x.t)}</p>
      <button type="button" class="btn btn--sm btn--outline" data-bank-go="${x.i}"${recorderSupported() ? '' : ' disabled'}>S’entraîner ${icon('arrow')}</button></li>`).join('')}</ul>`;
  const chips = box.querySelector('.theme-chips'), on = box.querySelector('.theme-chip.is-on');
  if (chips && on) chips.scrollLeft = Math.max(0, on.offsetLeft - chips.clientWidth / 2 + on.offsetWidth / 2);
  const save = () => { try { sessionStorage.setItem(BANK_KEY, JSON.stringify(bank)); } catch (e) { /* rien */ } };
  box.querySelectorAll('[data-bank-task]').forEach((b) => b.addEventListener('click', () => { bank = { task: +b.dataset.bankTask, theme: 'all' }; save(); renderBank(); }));
  box.querySelectorAll('[data-bank-theme]').forEach((b) => b.addEventListener('click', () => { bank.theme = b.dataset.bankTheme; save(); renderBank(); }));
  box.querySelectorAll('[data-bank-go]').forEach((b) => b.addEventListener('click', () => startTask(n, +b.dataset.bankGo)));
}

function itemHTML(m) {
  const done = m.status === 'corrigee';
  return `<li class="or-item ${done ? 'is-done' : ''}">
    <div class="or-item__top"><b>${esc(TASKS[m.task]?.name || 'Tâche ' + m.task)}</b><span class="pill ${done ? 'pill--ok' : 'pill--amber'}">${done ? 'Corrigé' : 'En attente'}</span></div>
    <p class="or-item__sub" data-noi18n>${esc(m.subject)}</p>
    <p class="note-small">Envoyé le ${esc(dt(m.created_at))}${m.duration ? ` · ${fmt(m.duration)}` : ''}</p>
    <div class="or-audio"><span>Mon enregistrement</span><button type="button" class="btn btn--sm btn--outline" data-play="${esc(m.audio_path || '')}">Écouter</button></div>
    ${done ? `<div class="or-fb"><div class="or-fb__head"><span class="or-fb__av">S</span><div><b>Retour de l’examinateur</b><small>${esc(dt(m.corrected_at))}${m.nclc ? ` · NCLC estimé : ${m.nclc}` : ''}</small></div></div>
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
      <div class="or-actions"><button type="button" class="btn btn--outline" id="redo">Recommencer</button><button type="button" class="btn btn--blue" id="send">Envoyer à l’examinateur ${icon('arrow')}</button></div>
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
    await loadMine(); home('Envoyé ! L’examinateur vous répondra ici, par message vocal.');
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
home();
helpButton('oral');
autoTour('oral');
