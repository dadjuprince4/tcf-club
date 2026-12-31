/* ==========================================================================
   Espace équipe (administration) — inspiré de l'écran « Gestion » de la maquette
   Accès : adresse e-mail inscrite dans l'équipe (table team_members), droits
   vérifiés côté serveur par des fonctions Supabase (aucune donnée sans droit).
   Toujours les VRAIES données (aucune donnée d'exemple) : sans serveur, un message s'affiche.
   ========================================================================== */
import { getUser, supabase, signOut } from '../app/auth.js';
import { LIVE } from '../app/backend-config.js';
import { injectIcons, icon } from '../app/icons.js';
import { planById } from '../plans.js';
import { staffList, staffCorrect, audioUrl, recorderSupported, startRecorder } from '../app/corrections.js';
import { mountBell, pushCTA } from '../app/notify.js';
import { loadExams, examTodo, examNext, seancesView, mountSeances } from './seances.js';

injectIcons();
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const app = document.getElementById('adm');
const DAY = 86400000;
const ROLES = { owner: 'Administrateur principal', admin: 'Administrateur', professeur: 'Professeur', assistante: 'Assistante' };
const PERMS = [['eleves', 'Voir les élèves et leur progression', 'Élèves'], ['contacts', 'Voir les e-mails et numéros WhatsApp', 'Contacts'], ['formules', 'Gérer le suivi des formules', 'Formules'], ['notes', 'Écrire des notes de suivi', 'Notes'], ['repartir', 'Voir tous les envois et les confier à un professeur', 'Répartit les corrections'], ['corrections', 'Corriger l’écrit et l’oral', 'Corrige'], ['equipe', 'Gérer les accès de l’équipe', 'Équipe']];
const ROLE_PERMS = { admin: { eleves: true, contacts: true, formules: true, notes: true, repartir: true, corrections: true, equipe: true }, professeur: { eleves: true, contacts: true, formules: false, notes: true, repartir: false, corrections: true, equipe: false }, assistante: { eleves: true, contacts: true, formules: true, notes: true, repartir: true, corrections: false, equipe: false } };
const PLAN_STATUS = { a_finaliser: ['À finaliser', 'pill--amber'], contacte: ['Contacté', 'pill--blue'], finalisee: ['Finalisée', 'pill--ok'], annulee: ['Annulée', ''] };
const PROGRAMS = { ee: 'Entrée express', peq: 'Québec', pcp: 'Province', cit: 'Citoyenneté', pt: 'Permis', nsp: 'À préciser' };
let ME = null, STUDENTS = [], TEAM = [], SUBS = [], EXAMS = null, view = 'overview', filters = { q: '', status: '', plan: '' }, corrTab = 'todo', corrOpen = null, PROFS = [];

/* Un professeur ne voit que ses séances, ses élèves et les corrections qu’on lui confie (vérifié aussi côté serveur) */
const isProf = () => ME.role === 'professeur';
/* Répartir : voir tous les envois et les confier à un professeur */
const canDispatch = () => !!ME.perms.repartir;
const canCorr = () => !!(ME.perms.corrections || ME.perms.repartir);
const isDone = (x) => x.status === 'corrigee';
/* Ce qui attend une action de ma part : à répartir (ou confié à moi) pour les responsables, à corriger pour un professeur */
const corrWaiting = () => SUBS.filter((x) => !isDone(x) && (!canDispatch() || !x.assigned_to || x.assigned_to === ME.email));

/* ---------------- Accès aux données ---------------- */
async function rpc(name, args) {
  const sb = await supabase();
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new Error(error.message.includes('acces refuse') ? 'Vous n’avez pas ce droit.' : error.message);
  return data;
}

/* ---------------- Calculs par élève ---------------- */
function enrich(s) {
  const p = s.profile || {};
  const exam = p.examDate ? new Date(`${p.examDate}T${p.examTime || '09:00'}`) : null;
  const daysToExam = exam ? Math.ceil((exam - Date.now()) / DAY) : null;
  const lastAt = s.last?.at ? new Date(s.last.at) : (s.last_sign_in_at ? new Date(s.last_sign_in_at) : null);
  const idle = lastAt ? Math.floor((Date.now() - lastAt) / DAY) : null;
  const level = s.last_exam ? null : p.levelTest?.nclc ?? null;
  let status = 'ok', why = '';
  if (!p.done) { status = 'new'; why = 'Inscription non terminée'; }
  else if (daysToExam !== null && daysToExam >= 0 && daysToExam <= 14 && s.answers < 39) { status = 'urgent'; why = `Examen dans ${daysToExam} j, moins d’une série travaillée`; }
  else if (idle !== null && idle >= 6) { status = daysToExam !== null && daysToExam <= 30 ? 'urgent' : 'watch'; why = `Aucune activité depuis ${idle} jours`; }
  else if (daysToExam !== null && daysToExam <= 30) { status = 'watch'; why = `Examen dans ${daysToExam} jours`; }
  const name = [p.firstName, p.lastName].filter(Boolean).join(' ') || (s.email ? s.email.split('@')[0] : 'Élève');
  return { ...s, p, exam, daysToExam, lastAt, idle, level, status, why, name };
}
const STATUS = { urgent: ['Urgent', 'pill--red'], watch: ['À surveiller', 'pill--amber'], ok: ['En bonne voie', 'pill--ok'], new: ['Nouveau', 'pill--blue'] };
const rel = (d) => { if (!d) return '–'; const n = Math.floor((Date.now() - d) / DAY); return n <= 0 ? 'aujourd’hui' : n === 1 ? 'hier' : `il y a ${n} j`; };
const initial = (n) => esc((n || '?').slice(0, 1).toUpperCase());
const avatar = (s) => `<span class="avatar avatar--sm">${s.p.photo ? `<img src="${esc(s.p.photo)}" alt="">` : initial(s.name)}</span>`;
const wa = (phone) => (phone ? 'https://wa.me/' + phone.replace(/[^\d]/g, '') : null);

/* ---------------- Coquille ---------------- */
function shell() {
  const can = ME.perms || {};
  const todo = corrWaiting().length;
  const items = [can.eleves ? ['overview', 'Vue d’ensemble', 'home'] : null, can.eleves ? ['students', isProf() ? 'Mes élèves' : 'Élèves', 'users'] : null, EXAMS ? ['seances', 'Séances', 'video', examTodo()] : null, canCorr() ? ['corrections', 'Corrections', 'pen', todo] : null, !isProf() && (can.formules || can.eleves) ? ['plans', 'Formules', 'gift'] : null, can.equipe ? ['team', 'Équipe et accès', 'target'] : null].filter(Boolean);
  const soon = [['Cours de groupe', 'chat'], ['Communauté', 'chat']];
  document.getElementById('adm-side').innerHTML = `
    <div class="side__brand"><a class="brand" href="index.html"><img class="brand__logo" src="assets/brand/tcf-club-horizontal-compact-blanc.svg" alt="TCF Club" width="152" height="34"><img class="brand__sym" src="assets/brand/tcf-club-symbole.svg" alt="" aria-hidden="true" width="40" height="34"></a></div>
    <div class="side__me"><div class="side__me-top"><span class="avatar">${initial(ME.email)}</span><div><strong>${esc(isProf() && ME.name ? ME.name : ROLES[ME.role])}</strong><small>${esc(isProf() && ME.name ? ROLES[ME.role] : ME.email)}</small></div></div></div>
    <nav class="side__nav" aria-label="Espace équipe"><div class="side__group"><p>${isProf() ? 'Espace professeur' : 'Espace équipe'}</p>
      ${items.map(([id, l, ic, n]) => `<a class="side__link" href="#${id}"${view === id ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${n ? `<b class="side__count">${n}</b>` : ''}</a>`).join('')}</div>
      ${isProf() ? '' : `<div class="side__group"><p>Bientôt</p>${soon.map(([l, ic]) => `<span class="side__link is-off">${icon(ic)}<span>${l}</span></span>`).join('')}</div>`}
      <div class="side__group"><p>Compte</p><a class="side__link" href="tableau-de-bord.html">${icon('route')}<span>Espace élève</span></a><button type="button" class="side__link side__logout" data-logout>${icon('arrow')}<span>Se déconnecter</span></button></div></nav>`;
  document.getElementById('adm-tabs').innerHTML = items.map(([id, l, ic, n]) => `<a class="tab" href="#${id}"${view === id ? ' aria-current="page"' : ''}>${icon(ic)}<span>${l.replace('Équipe et accès', 'Équipe').replace('Vue d’ensemble', 'Accueil')}</span></a>`).join('');
  document.getElementById('adm-top').innerHTML = `<a class="brand" href="index.html"><img class="brand__logo" src="assets/brand/tcf-club-horizontal-compact.svg" alt="TCF Club · équipe" width="152" height="34"><img class="brand__sym" src="assets/brand/tcf-club-symbole.svg" alt="" aria-hidden="true" width="40" height="34"></a><div class="app-top__right"><button type="button" class="icon-btn" data-logout>Quitter</button></div>`;
}

/* ---------------- Vues ---------------- */
function overview() {
  const S = STUDENTS.filter((s) => !s.is_staff);
  const week = S.filter((s) => Date.now() - new Date(s.created_at) < 7 * DAY).length;
  const soonExam = S.filter((s) => s.daysToExam !== null && s.daysToExam >= 0 && s.daysToExam <= 30).length;
  const toFinalize = S.filter((s) => s.p.plan && (s.p.plan.status || 'a_finaliser') === 'a_finaliser').length;
  const idle = S.filter((s) => s.idle !== null && s.idle >= 6).length;
  const alerts = S.filter((s) => s.status === 'urgent' || (s.p.plan && (s.p.plan.status || 'a_finaliser') === 'a_finaliser')).slice(0, 6);
  const h = new Date().getHours();
  return `<div class="page-head fade-in"><span class="eyebrow-sm">${new Date().toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' })}</span><h1>${h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'}${isProf() && ME.name ? ' ' + esc(ME.name) : ''} !</h1><p>Ce qui demande votre attention aujourd’hui.</p></div>
  ${isProf() && !EXAMS ? '<div class="sx-warn"><b>Votre fiche de professeur n’est pas encore reliée à votre adresse.</b><p>Demandez à l’administrateur de la relier dans « Équipe et accès ». Vos séances et vos élèves apparaîtront ici.</p></div>' : ''}
  ${canCorr() && corrWaiting().length ? `<a class="corr-banner fade-in" href="#corrections"><span class="corr-banner__n">${corrWaiting().length}</span><span><b>${canDispatch() ? 'Envois à répartir' : 'Corrections en attente'}</b><small>${canDispatch() ? 'Corrigez-les ou confiez-les à un professeur (retour promis sous 48 h).' : 'Les élèves attendent votre retour (promis sous 48 h).'}</small></span>${icon('arrow')}</a>` : ''}
  ${examNext().length || examTodo() ? `<a class="corr-banner fade-in" href="#seances"><span class="corr-banner__n">${examNext().length + examTodo()}</span><span><b>Séances en visio</b><small>${examNext().length} à venir${examTodo() ? ` · ${examTodo()} retour${examTodo() > 1 ? 's' : ''} à écrire` : ''}</small></span>${icon('arrow')}</a>` : ''}
  <div class="kpis kpis--4">
    <a class="kpi" href="#students"><span class="kpi__label">${isProf() ? 'Mes élèves' : 'Élèves inscrits'}</span><span class="kpi__value">${S.length}</span><span class="kpi__sub">${isProf() ? 'ils ont réservé avec vous' : `+${week} cette semaine`}</span></a>
    <a class="kpi" href="#students"><span class="kpi__label">Examens dans 30 jours</span><span class="kpi__value">${soonExam}</span><span class="kpi__sub">à accompagner de près</span></a>
    ${isProf() ? `<a class="kpi" href="#seances"><span class="kpi__label">Séances à venir</span><span class="kpi__value">${examNext().length}</span><span class="kpi__sub">en visio</span></a>` : `<a class="kpi" href="#plans"><span class="kpi__label">Formules à finaliser</span><span class="kpi__value">${toFinalize}</span><span class="kpi__sub">élèves à recontacter</span></a>`}
    <a class="kpi" href="#students"><span class="kpi__label">Inactifs depuis 6 jours</span><span class="kpi__value">${idle}</span><span class="kpi__sub">à relancer</span></a>
  </div>
  <section class="card" style="margin-top:16px" aria-labelledby="al-t"><div class="card__head"><h2 id="al-t">Alertes</h2><span class="pill">${alerts.length}</span></div>
    ${alerts.length ? `<ul class="alerts">${alerts.map((s) => `<li>${avatar(s)}<div><b>${esc(s.name)}</b><span>${s.status === 'urgent' ? esc(s.why) : `a choisi « ${esc(planById(s.p.plan.id)?.name || s.p.plan.name)} » ${rel(new Date(s.p.plan.chosenAt))}`}</span></div>
      ${s.status !== 'urgent' && wa(s.p.phone) && ME.perms.contacts ? `<a class="btn btn--sm" href="${wa(s.p.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : `<button type="button" class="btn btn--sm btn--outline" data-open="${s.id}">Voir</button>`}</li>`).join('')}</ul>` : '<p class="trend-empty">Rien d’urgent. Tous les élèves sont en bonne voie.</p>'}
  </section>`;
}

function studentRows(list) {
  return list.map((s) => `<tr data-open="${s.id}" tabindex="0">
    <td><div class="who">${avatar(s)}<div><b>${esc(s.name)}</b>${s.is_staff ? ' <span class="pill">Équipe</span>' : ''}<small>${esc(s.email || 'contact masqué')}</small></div></div></td>
    <td>${s.p.goal ? 'NCLC ' + s.p.goal : '–'}<small>${esc(PROGRAMS[s.p.program] || '')}</small></td>
    <td>${s.level ? 'NCLC ' + s.level : s.last_exam ? s.last_exam.score + ' / 699' : '–'}</td>
    ${isProf() ? '' : `<td>${s.p.plan ? `${esc(planById(s.p.plan.id)?.name || s.p.plan.name)}<small><span class="pill ${PLAN_STATUS[s.p.plan.status || 'a_finaliser'][1]}">${PLAN_STATUS[s.p.plan.status || 'a_finaliser'][0]}</span></small>` : '<small>Accès gratuit</small>'}</td>`}
    <td>${s.daysToExam === null ? '–' : s.daysToExam < 0 ? 'passé' : `dans ${s.daysToExam} j`}</td>
    <td>${s.answers} q.<small>${s.exams} examen${s.exams > 1 ? 's' : ''}</small></td>
    <td>${rel(s.lastAt)}</td>
    <td><span class="pill ${STATUS[s.status][1]}">${STATUS[s.status][0]}</span></td></tr>`).join('');
}

function students() {
  const q = filters.q.toLowerCase();
  const list = STUDENTS.filter((s) => (!q || `${s.name} ${s.email || ''} ${s.p.city || ''} ${s.p.country || ''}`.toLowerCase().includes(q))
    && (!filters.status || s.status === filters.status) && (!filters.plan || (filters.plan === 'none' ? !s.p.plan : s.p.plan?.id === filters.plan)))
    .sort((a, b) => (a.daysToExam ?? 9999) - (b.daysToExam ?? 9999));
  return `<div class="page-head"><span class="eyebrow-sm">Élèves</span><h1>Mes élèves</h1><p>${isProf() ? 'Les élèves qui ont réservé une séance avec vous, triés par date d’examen.' : 'Triés par date d’examen la plus proche.'}</p></div>
  <div class="adm-filters">
    <input type="search" id="f-q" placeholder="Rechercher un nom, une ville…" value="${esc(filters.q)}" aria-label="Rechercher">
    <select id="f-status" aria-label="Statut"><option value="">Tous les statuts</option>${Object.entries(STATUS).map(([k, [l]]) => `<option value="${k}"${filters.status === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    ${isProf() ? '' : `<select id="f-plan" aria-label="Formule"><option value="">Toutes les formules</option><option value="none"${filters.plan === 'none' ? ' selected' : ''}>Accès gratuit</option>${['comprehension', 'programme', 'groupe', 'complete'].map((id) => `<option value="${id}"${filters.plan === id ? ' selected' : ''}>${esc(planById(id).name)}</option>`).join('')}</select>`}
  </div>
  <div class="card adm-table-wrap"><table class="adm-table"><thead><tr><th>Élève</th><th>Objectif</th><th>Niveau</th>${isProf() ? '' : '<th>Formule</th>'}<th>Examen</th><th>Travail</th><th>Activité</th><th>Statut</th></tr></thead>
  <tbody>${list.length ? studentRows(list) : `<tr><td colspan="8" class="trend-empty">${isProf() && !STUDENTS.length ? 'Vos élèves apparaîtront ici dès leur première réservation avec vous.' : 'Aucun élève ne correspond.'}</td></tr>`}</tbody></table></div>`;
}

function plans() {
  const list = STUDENTS.filter((s) => s.p.plan).sort((a, b) => new Date(b.p.plan.chosenAt) - new Date(a.p.plan.chosenAt));
  return `<div class="page-head"><span class="eyebrow-sm">Formules</span><h1>Suivi des formules</h1><p>Élèves qui ont choisi une formule : recontactez-les pour finaliser l’inscription.</p></div>
  ${list.length ? `<div class="plan-cards">${list.map((s) => { const st = s.p.plan.status || 'a_finaliser'; return `<article class="card plan-row">
    <div class="who">${avatar(s)}<div><b>${esc(s.name)}</b><small>${esc(planById(s.p.plan.id)?.name || s.p.plan.name)} · ${esc(s.p.plan.price || '')} ${esc(s.p.plan.per || '')} · ${rel(new Date(s.p.plan.chosenAt))}</small></div></div>
    <span class="pill ${PLAN_STATUS[st][1]}">${PLAN_STATUS[st][0]}</span>
    <div class="plan-row__actions">${ME.perms.contacts && wa(s.p.phone) ? `<a class="btn btn--sm btn--outline" href="${wa(s.p.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${ME.perms.contacts && s.email ? `<a class="btn btn--sm btn--outline" href="mailto:${esc(s.email)}">E-mail</a>` : ''}
      ${ME.perms.formules ? `<select data-plan-status="${s.id}" aria-label="Statut de la formule">${Object.entries(PLAN_STATUS).map(([k, [l]]) => `<option value="${k}"${k === st ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>
  </article>`; }).join('')}</div>` : '<div class="empty"><p>Aucun élève n’a encore choisi de formule.</p></div>'}`;
}

const cardOf = (email) => EXAMS?.examiners.find((e) => e.email === email);
function team() {
  const free = (EXAMS?.examiners || []).filter((e) => !e.email);
  return `<div class="page-head"><span class="eyebrow-sm">Équipe et accès</span><h1>Donner un accès</h1><p>Inscrivez l’adresse e-mail d’un membre de l’équipe. Il se connecte avec cette adresse (Google ou code e-mail) et accède à l’espace avec les droits choisis.</p></div>
  <form class="card invite" id="invite" novalidate>
    <div class="invite__row"><div class="pf-field"><label for="inv-email">Adresse e-mail</label><input id="inv-email" type="email" placeholder="prenom@gmail.com" required></div>
    <div class="pf-field"><label for="inv-role">Rôle</label><select id="inv-role" class="cx-select">${(ME.role === 'owner' ? ['professeur', 'assistante', 'admin'] : ['professeur', 'assistante']).map((r) => `<option value="${r}">${ROLES[r]}</option>`).join('')}</select></div></div>
    <div id="inv-prof"><div class="invite__row"><div class="pf-field"><label for="inv-ex">Fiche du professeur</label><select id="inv-ex" class="cx-select"><option value="">Choisir…</option>${free.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}<option value="new">+ Nouveau professeur</option></select></div>
      <div class="pf-field" id="inv-name-f" hidden><label for="inv-name">Nom affiché aux élèves</label><input id="inv-name" maxlength="40" placeholder="Prénom" autocomplete="off"></div></div>
      <div class="invite__info"><b>Ce qu’il verra</b><ul><li>ses séances, ses horaires et sa fiche</li><li>les élèves qui ont réservé avec lui</li><li>les corrections que vous lui confiez, et seulement celles-là</li></ul><b>Ce qu’il ne verra pas</b><ul class="is-no"><li>les textes et les enregistrements qui ne lui sont pas confiés</li><li>les autres professeurs, leurs élèves et leurs séances</li><li>les formules, l’équipe et les accès</li></ul></div></div>
    <fieldset class="perm-set" id="inv-perms" hidden><legend>Droits (préréglés selon le rôle, ajustables)</legend>${PERMS.map(([k, l]) => `<label class="pf-switch"><input type="checkbox" data-perm="${k}"${ROLE_PERMS.professeur[k] ? ' checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
    <p class="lt-error" id="inv-err" hidden role="alert"></p>
    <button type="submit" class="btn">Donner l’accès</button>
  </form>
  <div id="share" class="card share" hidden></div>
  <section class="card" style="margin-top:14px" aria-labelledby="tm-t"><div class="card__head"><h2 id="tm-t">Membres</h2><span class="pill">${TEAM.length}</span></div>
  <ul class="members">${TEAM.map((t) => `<li><span class="avatar avatar--sm">${initial(t.email)}</span><div><b>${esc(t.email)}</b><small>${esc(ROLES[t.role])}${cardOf(t.email) ? ` · fiche ${esc(cardOf(t.email).name)}` : ''} · ${t.accepted_at ? 'actif depuis ' + rel(new Date(t.accepted_at)) : 'invitation en attente'}</small>
    ${t.role === 'professeur' ? (cardOf(t.email) ? `<span class="chips-mini"><i>Ses séances</i><i>Ses élèves</i><i>${t.perms?.repartir ? 'Répartit les corrections' : 'Corrections confiées'}</i></span>` : `<span class="lt-error">Pas encore relié à une fiche : il ne voit aucun élève.</span>${t.perms?.repartir ? '<span class="chips-mini"><i>Répartit les corrections</i></span>' : ''}`) : t.role !== 'owner' ? `<span class="chips-mini">${PERMS.filter(([k]) => ({ ...ROLE_PERMS[t.role], ...(t.perms || {}) })[k]).map(([, , l]) => `<i>${esc(l)}</i>`).join('')}</span>` : ''}</div>
    ${t.role !== 'owner' && (ME.role === 'owner' || t.role !== 'admin') ? `<div class="members__act">${t.role === 'professeur' && !cardOf(t.email) ? `<button type="button" class="cx-link" data-link="${esc(t.email)}">Relier</button>` : ''}${t.role === 'professeur' ? `<button type="button" class="cx-link" data-dispatch="${esc(t.email)}" data-on="${t.perms?.repartir ? '' : '1'}">${t.perms?.repartir ? 'Ne plus répartir' : 'Laisser répartir'}</button>` : ''}<button type="button" class="cx-link" data-share="${esc(t.email)}">Lien</button><button type="button" class="cx-link is-danger" data-remove="${esc(t.email)}">Retirer</button></div>` : ''}</li>`).join('')}</ul></section>`;
}

/* ---------------- Fiche élève ---------------- */
async function openStudent(id) {
  const s = STUDENTS.find((x) => x.id === id); if (!s) return;
  const d = document.getElementById('drawer');
  const notes = await rpc('staff_notes', { student: id }).catch(() => []);
  const p = s.p, st = p.plan?.status || 'a_finaliser';
  const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  d.innerHTML = `<div class="drawer__inner"><div class="drawer__head"><div class="who">${avatar(s)}<div><b>${esc(s.name)}</b><small>${esc(s.email || 'contact masqué')}</small></div></div><button type="button" class="icon-btn" data-close>Fermer</button></div>
    <p><span class="pill ${STATUS[s.status][1]}">${STATUS[s.status][0]}</span> ${s.why ? `<span class="note-small">${esc(s.why)}</span>` : ''}</p>
    ${ME.perms.contacts ? `<div class="plan-row__actions">${wa(p.phone) ? `<a class="btn btn--sm" href="${wa(p.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${s.email ? `<a class="btn btn--sm btn--outline" href="mailto:${esc(s.email)}">E-mail</a>` : ''}</div>` : ''}
    <dl class="facts">${row('Objectif', p.goal ? 'NCLC ' + p.goal : '')}${row('Programme', esc(PROGRAMS[p.program] || ''))}${row('Examen', s.exam ? esc(s.exam.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })) + (p.examCenter ? ' · ' + esc(p.examCenter) : '') : 'pas encore inscrit')}
      ${row('Test de niveau', p.levelTest ? `NCLC ${p.levelTest.nclc} (oral ${esc(p.levelTest.co)}, écrit ${esc(p.levelTest.ce)})` : '')}${row('Travail', `${s.answers} questions · ${s.exams} examen${s.exams > 1 ? 's' : ''}${s.last_exam ? ` · dernier ${s.last_exam.score}/699` : ''}`)}
      ${row('Rythme', [esc(p.hours), (p.days || []).map((x) => ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][x]).join(', '), esc(p.moment)].filter(Boolean).join(' · '))}${row('À travailler', esc({ co: 'Compréhension orale', ce: 'Compréhension écrite', ee: 'Expression écrite', eo: 'Expression orale' }[p.worry] || ''))}
      ${row('Lieu', [esc(p.city), esc(p.country)].filter(Boolean).join(', '))}${row('Langue', esc(p.nativeLang))}${row('Inscrit', rel(new Date(s.created_at)))}${row('Son pourquoi', p.why ? '« ' + esc(p.why) + ' »' : '')}</dl>
    ${p.gift ? `<div class="drawer__sec"><h3>Correction offerte · ${p.gift.status === 'corrigee' ? 'corrigée' : 'à corriger'}</h3><p class="note-small">Envoyée ${rel(new Date(p.gift.at))} · ${p.gift.words} mots</p><p style="white-space:pre-wrap">${esc(p.gift.text)}</p></div>` : ''}
    ${p.plan ? `<div class="drawer__sec"><h3>Formule</h3><p>${esc(planById(p.plan.id)?.name || p.plan.name)} · ${esc(p.plan.price || '')} ${esc(p.plan.per || '')}</p>${ME.perms.formules ? `<select data-plan-status="${s.id}" aria-label="Statut de la formule">${Object.entries(PLAN_STATUS).map(([k, [l]]) => `<option value="${k}"${k === st ? ' selected' : ''}>${l}</option>`).join('')}</select>` : `<span class="pill ${PLAN_STATUS[st][1]}">${PLAN_STATUS[st][0]}</span>`}</div>` : ''}
    <div class="drawer__sec"><h3>Notes de suivi</h3>${ME.perms.notes ? `<form id="note-form" class="note-form"><textarea id="note" rows="2" maxlength="2000" placeholder="Ex. : appelé le 12, veut commencer en janvier" required></textarea><button class="btn btn--sm" type="submit">Ajouter</button></form>` : ''}
      <ul class="notes">${notes.length ? notes.map((n) => `<li><p>${esc(n.body)}</p><small>${esc(n.author_email)} · ${rel(new Date(n.created_at))}</small></li>`).join('') : '<li class="note-small">Aucune note pour l’instant.</li>'}</ul></div></div>`;
  d.showModal ? d.showModal() : d.setAttribute('open', '');
  d.querySelector('[data-close]').addEventListener('click', () => d.close());
  d.querySelector('#note-form')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = d.querySelector('#note').value.trim(); if (!v) return;
    await rpc('staff_add_note', { student: id, note: v }); openStudent(id);
  });
}


/* ---------------- Corrections (écrit et oral) ---------------- */
function toast(m) { const t = document.createElement('div'); t.className = 'toast is-ok'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
const TASK_NAMES = { eo: { 1: 'Oral · Tâche 1 · Entretien', 2: 'Oral · Tâche 2 · Interaction', 3: 'Oral · Tâche 3 · Point de vue' }, ee: { 1: 'Écrit · Tâche 1', 2: 'Écrit · Tâche 2', 3: 'Écrit · Tâche 3' } };
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
async function loadSubs() {
  const [list, profs] = await Promise.all([staffList().catch(() => []), canDispatch() ? rpc('staff_correctors').catch(() => []) : []]);
  PROFS = profs || [];
  return list;
}
const studentName = (x) => x.first_name || (STUDENTS.find((s) => s.id === x.user_id)?.name) || (x.email ? x.email.split('@')[0] : 'Élève');
function corrections() {
  const disp = canDispatch(), open = SUBS.filter((x) => !isDone(x));
  const lists = { todo: disp ? open.filter((x) => !x.assigned_to) : open, given: disp ? open.filter((x) => x.assigned_to) : [], done: SUBS.filter(isDone) };
  if (!disp && corrTab === 'given') corrTab = 'todo';
  const list = lists[corrTab];
  const tabs = [['todo', disp ? 'À répartir' : 'À corriger'], ...(disp ? [['given', 'Confiées']] : []), ['done', 'Corrigées']];
  const empty = { todo: disp ? 'Aucun envoi à répartir pour l’instant.' : 'Aucune correction ne vous est confiée pour l’instant.', given: 'Aucune correction en cours chez un professeur.', done: 'Aucune correction envoyée pour l’instant.' };
  return `<div class="page-head fade-in"><span class="eyebrow-sm">Correction humaine</span><h1>Corrections</h1><p>${disp ? `Chaque envoi arrive ici. ${ME.perms.corrections ? 'Corrigez-le vous-même ou confiez-le' : 'Confiez-le'} à un professeur : il ne voit que ce que vous lui confiez.` : 'Les corrections que l’équipe vous confie. Écoutez ou lisez la production, puis répondez par un message vocal et/ou écrit. L’élève reçoit votre retour dans son espace, et votre NCLC estimé alimente sa jauge.'}</p></div>
  <div id="push-cta" class="push-slot"></div>
  <div class="seg" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-ctab="${k}" aria-selected="${corrTab === k}">${l} <b>${lists[k].length}</b></button>`).join('')}</div>
  ${list.length ? `<div class="corr-list">${list.map(corrCard).join('')}</div>` : `<div class="card empty-card"><p>${empty[corrTab]}</p></div>`}`;
}
function corrCard(x) {
  const late = x.status !== 'corrigee' && Date.now() - new Date(x.created_at) > 48 * 3600000;
  const open = corrOpen === x.id;
  return `<article class="card corr ${open ? 'is-open' : ''}" data-sub="${esc(x.id)}">
    <div class="corr__top"><span class="avatar avatar--sm">${initial(studentName(x))}</span>
      <div class="corr__who"><b>${esc(studentName(x))}</b><small>${esc(TASK_NAMES[x.kind]?.[x.task] || x.kind)} · envoyé ${rel(new Date(x.created_at))}${x.goal ? ` · objectif NCLC ${x.goal}` : ''}</small></div>
      ${x.status === 'corrigee' ? `<span class="pill pill--ok">Corrigé${x.nclc ? ` · NCLC ${x.nclc}` : ''}</span>` : late ? '<span class="pill pill--red">Plus de 48 h</span>' : `<span class="pill pill--amber">${canDispatch() && !x.assigned_to ? 'À répartir' : 'À corriger'}</span>`}</div>
    <p class="corr__subject"><span>Sujet</span>${esc(x.subject)}</p>
    ${x.kind === 'ee' ? `<div class="corr__text">${esc(x.body || '')}<small>${(String(x.body || '').trim().match(/\S+/g) || []).length} mots</small></div>`
      : `<div class="corr__audio">${x.audio_path ? `<button type="button" class="btn btn--sm btn--outline" data-listen="${esc(x.audio_path)}">${icon('play')} Écouter l’élève${x.duration ? ` · ${mmss(x.duration)}` : ''}</button>` : '<span class="note-small">Enregistrement d’exemple (pas d’audio dans l’aperçu).</span>'}</div>`}
    ${x.status === 'corrigee' ? `<div class="corr__fb"><small>${x.reviewer === ME.email ? 'Votre retour' : `Retour de ${esc(x.reviewer === x.assigned_to ? x.assigned_name : x.reviewer || '')}`}</small>${x.feedback_audio_path ? `<button type="button" class="btn btn--sm btn--outline" data-listen="${esc(x.feedback_audio_path)}">${icon('play')} Réécouter le retour vocal</button>` : ''}${x.feedback_text ? `<p>${esc(x.feedback_text)}</p>` : ''}</div>`
      : open ? corrForm(x) : corrActions(x)}
  </article>`;
}
/* Confier à un professeur, changer de professeur, reprendre ou corriger soi-même */
function corrActions(x) {
  const mine = x.assigned_to === ME.email, others = PROFS.filter((p) => p.email !== ME.email && p.email !== x.assigned_to);
  const fix = (label, cls) => (ME.perms.corrections ? `<button type="button" class="btn btn--sm ${cls}" data-correct="${esc(x.id)}">${label}</button>` : '');
  if (!canDispatch()) return `<p class="corr-given">${icon('users')}<span>Confié par l’équipe${x.assigned_at ? ` ${rel(new Date(x.assigned_at))}` : ''}</span></p>${fix('Corriger', '')}`;
  const prof = PROFS.find((p) => p.email === x.assigned_to);
  return `${x.assigned_to ? `<p class="corr-given">${icon('users')}<span>Confié à <b>${mine ? 'vous' : esc(x.assigned_name)}</b> ${rel(new Date(x.assigned_at))}${prof && !prof.ready && !mine ? ' · il ne s’est pas encore connecté' : ''}</span></p>` : ''}
    ${others.length ? `<form class="corr-assign" data-assign="${esc(x.id)}"><label class="corr-lbl" for="as-${esc(x.id)}">${x.assigned_to ? 'Changer de professeur' : 'Confier à un professeur'}</label>
      <div class="corr-row"><select id="as-${esc(x.id)}" required><option value="">Choisir…</option>${others.map((p) => `<option value="${esc(p.email)}">${esc(p.name)}${p.waiting ? ` · ${p.waiting} en cours` : ''}${p.ready ? '' : ' · pas encore connecté'}</option>`).join('')}</select><button type="submit" class="btn btn--sm">Confier</button></div></form>`
      : !x.assigned_to ? `<p class="note-small">Aucun professeur n’a encore d’accès.${ME.perms.equipe ? ' <a href="#team">Donner un accès</a>' : ' Demandez à l’administrateur d’en ajouter un.'}</p>` : ''}
    <div class="corr-row">${fix(mine ? 'Corriger' : 'Corriger moi-même', mine ? '' : 'btn--outline')}${x.assigned_to ? `<button type="button" class="cx-link" data-unassign="${esc(x.id)}">${mine ? 'Remettre à répartir' : 'Reprendre l’envoi'}</button>` : ''}</div>
    <p class="lt-error" data-as-err hidden role="alert"></p>`;
}
const ASSIGN_ERR = { 'deja corrige': 'Cet envoi vient d’être corrigé. Rechargez la page.', 'professeur introuvable': 'Ce professeur n’a plus d’accès. Rechargez la page.', 'envoi introuvable': 'Cet envoi n’existe plus. Rechargez la page.' };
async function assign(id, email) {
  const card = document.querySelector(`[data-sub="${CSS.escape(id)}"]`), btns = card.querySelectorAll('button,select'), err = card.querySelector('[data-as-err]');
  btns.forEach((b) => { b.disabled = true; }); err.hidden = true;
  try { await rpc('staff_assign', { sid: id, member_email: email }); }
  catch (x) { btns.forEach((b) => { b.disabled = false; }); err.textContent = ASSIGN_ERR[x.message] || x.message; err.hidden = false; return; }
  const name = PROFS.find((p) => p.email === email)?.name;
  card.classList.add('is-leaving');
  const [subs] = await Promise.all([loadSubs(), new Promise((ok) => setTimeout(ok, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280))]);
  SUBS = subs; toast(email ? `Correction confiée à ${name}.` : 'Envoi remis dans « À répartir ».'); render();
}
function corrForm(x) {
  return `<form class="corr-form" data-form="${esc(x.id)}">
    <div class="corr-rec"><button type="button" class="corr-rec__btn" id="fb-rec"${recorderSupported() ? '' : ' disabled'}>${icon('mic')}<span>Enregistrer mon retour vocal</span></button><span class="corr-rec__time" id="fb-time"></span><div class="corr-rec__out" id="fb-out"></div></div>
    <label class="corr-lbl" for="fb-text">Commentaire écrit <small>(facultatif si vous envoyez un vocal)</small></label>
    <textarea id="fb-text" rows="4" maxlength="4000" placeholder="Points forts, points à travailler, conseil pour la prochaine fois…"></textarea>
    <div class="corr-row"><label class="corr-lbl" for="fb-nclc">NCLC estimé</label><select id="fb-nclc"><option value="">—</option>${[4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}">NCLC ${n}${n === 10 ? '+' : ''}</option>`).join('')}</select></div>
    <p class="lt-error" id="fb-err" hidden role="alert"></p>
    <div class="corr-row"><button type="button" class="btn btn--sm btn--outline" data-cancel>Annuler</button><button type="submit" class="btn btn--sm btn--blue" id="fb-send">Envoyer la correction</button></div>
  </form>`;
}
function wireCorrections(main) {
  main.querySelectorAll('[data-ctab]').forEach((b) => b.addEventListener('click', () => { corrTab = b.dataset.ctab; corrOpen = null; render(); }));
  main.querySelectorAll('[data-listen]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; const a = document.createElement('audio'); a.controls = true; a.className = 'corr-player'; a.src = (await audioUrl(b.dataset.listen)) || ''; b.replaceWith(a); a.play().catch(() => {}); }));
  main.querySelectorAll('[data-correct]').forEach((b) => b.addEventListener('click', () => { corrOpen = b.dataset.correct; render(); document.querySelector(`[data-sub="${CSS.escape(corrOpen)}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }));
  main.querySelectorAll('[data-assign]').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); const v = f.querySelector('select').value; if (v) assign(f.dataset.assign, v); }));
  main.querySelectorAll('[data-unassign]').forEach((b) => b.addEventListener('click', () => assign(b.dataset.unassign, null)));
  const form = main.querySelector('.corr-form');
  if (!form) return;
  const sub = SUBS.find((x) => String(x.id) === form.dataset.form);
  let rec = null, blob = null, t = 0, timer = null;
  const btn = form.querySelector('#fb-rec'), time = form.querySelector('#fb-time'), out = form.querySelector('#fb-out');
  btn.addEventListener('click', async () => {
    if (rec) { clearInterval(timer); const r = await rec.stop(); rec = null; blob = r.blob; btn.classList.remove('is-rec'); btn.querySelector('span').textContent = 'Refaire le vocal'; out.innerHTML = `<audio controls src="${URL.createObjectURL(blob)}" class="corr-player"></audio>`; return; }
    try { rec = await startRecorder(); } catch (e) { out.innerHTML = '<span class="lt-error">Micro refusé : autorisez-le dans le navigateur.</span>'; return; }
    blob = null; out.innerHTML = ''; t = 0; time.textContent = '0:00'; btn.classList.add('is-rec'); btn.querySelector('span').textContent = 'Arrêter';
    timer = setInterval(() => { t += 1; time.textContent = mmss(t); if (t >= 300) btn.click(); }, 1000);
  });
  form.querySelector('[data-cancel]').addEventListener('click', async () => { if (rec) { clearInterval(timer); await rec.stop(); } corrOpen = null; render(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = form.querySelector('#fb-text').value, nclc = Number(form.querySelector('#fb-nclc').value) || null, err = form.querySelector('#fb-err'), send = form.querySelector('#fb-send');
    if (rec) { err.textContent = 'Arrêtez d’abord l’enregistrement.'; err.hidden = false; return; }
    if (!blob && !text.trim()) { err.textContent = 'Ajoutez un retour vocal ou un commentaire écrit.'; err.hidden = false; return; }
    send.disabled = true; send.textContent = 'Envoi…';
    try {
      await staffCorrect(sub, { text, blob, nclc }); SUBS = await loadSubs();
      corrOpen = null; toast('Correction envoyée à l’élève.'); render();
    } catch (ex) { send.disabled = false; send.textContent = 'Envoyer la correction'; err.textContent = ex.message || 'Envoi impossible.'; err.hidden = false; }
  });
}

/* ---------------- Rendu et événements ---------------- */
function render() {
  const home = ME.perms.eleves || !EXAMS ? 'overview' : 'seances';
  view = (location.hash.slice(1) || home);
  if (home === 'seances' && ['overview', 'students', 'plans'].includes(view)) view = home;
  if (view === 'seances' && !EXAMS) view = 'overview';
  if ((view === 'team' && !ME.perms.equipe) || (view === 'plans' && isProf())) view = 'overview';
  shell();
  mountBell(document.querySelector('#adm-side .side__me-top'), { staff: true });
  mountBell(document.getElementById('adm-top'), { staff: true });
  const main = document.getElementById('adm-main');
  if (view === 'corrections' && !canCorr()) view = 'overview';
  main.innerHTML = { overview, students, plans, team, corrections, seances: seancesView }[view]?.() ?? overview();
  main.focus({ preventScroll: true });
  wire(main);
  if (view === 'seances') mountSeances({ rpc, toast, refresh: () => shellOnly() });
  if (view === 'corrections') { wireCorrections(main); pushCTA(main.querySelector('#push-cta'), { staff: true }); }
}

function shellOnly() {
  shell();
  mountBell(document.querySelector('#adm-side .side__me-top'), { staff: true });
  mountBell(document.getElementById('adm-top'), { staff: true });
}

function wire(main) {
  const rerenderList = () => { const tb = main.querySelector('tbody'); if (tb) { main.innerHTML = students(); wire(main); main.querySelector('#f-q')?.focus(); const i = main.querySelector('#f-q'); i.setSelectionRange(i.value.length, i.value.length); } };
  main.querySelector('#f-q')?.addEventListener('input', (e) => { filters.q = e.target.value; rerenderList(); });
  main.querySelector('#f-status')?.addEventListener('change', (e) => { filters.status = e.target.value; rerenderList(); });
  main.querySelector('#f-plan')?.addEventListener('change', (e) => { filters.plan = e.target.value; rerenderList(); });
  main.querySelectorAll('[data-open]').forEach((el) => {
    el.addEventListener('click', (e) => { if (!e.target.closest('a,select,button:not([data-open])')) openStudent(el.dataset.open); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') openStudent(el.dataset.open); });
  });
  const inv = main.querySelector('#invite');
  if (inv) {
    const role = inv.querySelector('#inv-role');
    const pick = inv.querySelector('#inv-ex'), nameF = inv.querySelector('#inv-name-f');
    const sync = () => { const prof = role.value === 'professeur'; inv.querySelector('#inv-prof').hidden = !prof; inv.querySelector('#inv-perms').hidden = prof; inv.querySelectorAll('[data-perm]').forEach((c) => { c.checked = !!ROLE_PERMS[role.value][c.dataset.perm]; }); };
    role.addEventListener('change', sync); sync();
    pick.addEventListener('change', () => { nameF.hidden = pick.value !== 'new'; if (!nameF.hidden) nameF.querySelector('input').focus(); });
    main.querySelectorAll('[data-link]').forEach((b) => b.addEventListener('click', () => { inv.querySelector('#inv-email').value = b.dataset.link; role.value = 'professeur'; sync(); inv.scrollIntoView({ block: 'start', behavior: 'smooth' }); pick.focus({ preventScroll: true }); }));
    inv.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = inv.querySelector('#inv-email').value.trim().toLowerCase(), err = inv.querySelector('#inv-err');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Adresse e-mail invalide.'; err.hidden = false; return; }
      const prof = role.value === 'professeur', name = inv.querySelector('#inv-name').value.trim(), btn = inv.querySelector('[type=submit]');
      if (prof && !pick.value) { err.textContent = 'Choisissez la fiche du professeur, ou « Nouveau professeur ».'; err.hidden = false; pick.focus(); return; }
      if (prof && pick.value === 'new' && name.length < 2) { err.textContent = 'Indiquez le nom du professeur.'; err.hidden = false; return; }
      const perms = {}; inv.querySelectorAll('[data-perm]').forEach((c) => { perms[c.dataset.perm] = c.checked; });
      btn.disabled = true; err.hidden = true;
      try {
        if (prof) { await rpc('team_add_professor', { member_email: email, p_examiner: pick.value === 'new' ? null : pick.value, p_name: name || null }); EXAMS = await loadExams(rpc); }
        else await rpc('team_upsert', { member_email: email, member_role: role.value, member_perms: perms });
        TEAM = await rpc('team_list'); render(); share(email);
      }
      catch (x) { btn.disabled = false; err.textContent = { 'fiche deja reliee': 'Cette fiche est déjà reliée à une autre adresse.', 'nom invalide': 'Le nom doit avoir entre 2 et 40 lettres.', 'adresse invalide': 'Adresse e-mail invalide.' }[x.message] || x.message; err.hidden = false; }
    });
  }
  main.querySelectorAll('[data-share]').forEach((b) => b.addEventListener('click', () => share(b.dataset.share)));
  main.querySelectorAll('[data-dispatch]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await rpc('team_set_dispatch', { member_email: b.dataset.dispatch, allowed: !!b.dataset.on }); TEAM = await rpc('team_list'); toast(b.dataset.on ? 'Il voit maintenant tous les envois et peut les confier.' : 'Il ne voit plus que les corrections confiées.'); render(); } catch (x) { b.disabled = false; alert(x.message); }
  }));
  main.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm(`Retirer l’accès de ${b.dataset.remove} ?`)) return;
    try { await rpc('team_remove', { member_email: b.dataset.remove }); EXAMS = await loadExams(rpc); TEAM = await rpc('team_list'); render(); } catch (x) { alert(x.message); }
  }));
}

/* Message prêt à envoyer au nouveau membre (copie, WhatsApp, e-mail) */
function share(email) {
  const box = document.getElementById('share'); if (!box) return;
  const link = new URL('admin.html', location.href).href;
  const card = cardOf(email);
  const msg = `Bonjour${card ? ' ' + card.name : ''}, je vous ai donné accès à ${card ? 'votre espace professeur' : 'l’espace équipe'} TCF Club. Connectez-vous avec l’adresse ${email} (avec Google ou le code reçu par e-mail) ici : ${link}`;
  box.hidden = false;
  box.innerHTML = `<h2>Accès donné à ${esc(email)}</h2><p class="note-small">Envoyez-lui ce message :</p><p class="share__msg">${esc(msg)}</p>
    <div class="plan-row__actions"><button type="button" class="btn btn--sm" id="copy">Copier le message</button><a class="btn btn--sm btn--outline" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a><a class="btn btn--sm btn--outline" href="mailto:${esc(email)}?subject=${encodeURIComponent('Votre accès à l’espace équipe TCF Club')}&body=${encodeURIComponent(msg)}">Envoyer par e-mail</a></div>`;
  box.querySelector('#copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(msg); box.querySelector('#copy').textContent = 'Copié ✓'; } catch (e) { /* copie refusée */ } });
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

document.addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-plan-status]'); if (!sel) return;
  try { await rpc('staff_set_plan_status', { student: sel.dataset.planStatus, new_status: sel.value }); const s = STUDENTS.find((x) => x.id === sel.dataset.planStatus); if (s?.p.plan) s.p.plan.status = sel.value; }
  catch (x) { alert(x.message); }
});
document.addEventListener('click', async (e) => { if (e.target.closest('[data-logout]')) { await signOut(); location.href = 'index.html'; } });
window.addEventListener('hashchange', render);

/* ---------------- Démarrage ---------------- */
(async () => {
  if (!LIVE) { app.innerHTML = `<main class="screen"><div class="empty"><h1>Serveur non configuré</h1><p>L’espace équipe fonctionne uniquement avec la vraie base de données.</p></div></main>`; return; }
  let user = null;
  try { user = await getUser(); } catch (e) { user = null; }
  if (!user) { location.replace('connexion.html?next=admin.html'); return; }
  try { ME = await rpc('staff_me'); }
  catch (e) {
    if (/fetch|network|Failed/i.test(e.message)) {
      app.innerHTML = `<main class="screen"><div class="empty"><h1>Connexion au serveur impossible</h1><p>Vérifiez votre connexion internet, puis réessayez.</p><button type="button" class="btn btn--blue" onclick="location.reload()">Réessayer</button></div></main>`;
      return;
    }
    ME = null;
  }
  if (!ME) {
    app.innerHTML = `<main class="screen"><div class="empty"><h1>Accès réservé à l’équipe</h1><p>Votre adresse n’a pas encore reçu d’accès. Demandez à l’administrateur de TCF Club de l’ajouter, puis reconnectez-vous avec cette même adresse.</p><a class="btn" href="tableau-de-bord.html">Aller à mon espace élève</a></div></main>`;
    return;
  }
  STUDENTS = (await rpc('staff_students').catch(() => [])).map(enrich);
  EXAMS = await loadExams(rpc);
  if (ME.perms.equipe) TEAM = await rpc('team_list').catch(() => []);
  if (canCorr()) SUBS = await loadSubs();
  render();
})();
