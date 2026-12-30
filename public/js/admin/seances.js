/* ==========================================================================
   Espace équipe : séances en visio
   Un responsable (droit « équipe ») voit tous les professeurs ; un professeur
   ne voit que ses propres séances, horaires et fiche (vérifié côté serveur).
   ========================================================================== */
import { TZ, tzCity, dayLong, dayKeyOf, time, untilText, face } from '../exam/data.js';
import { resizeImage } from '../app/auth.js';
import { icon } from '../app/icons.js';
import { pushCTA } from '../app/notify.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const hh = (t) => t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '');
const wa = (p) => (p ? 'https://wa.me/' + p.replace(/[^\d]/g, '') : null);

let S = null, ctx = null, tab = 'agenda', who = '', open = null, shareMail = '';
export async function loadExams(rpc) {
  try { S = await rpc('staff_exam_state'); } catch (e) { return S; /* réseau coupé : on garde les dernières données connues */ }
  /* Un professeur qui ouvre son espace : son fuseau suit son appareil. Ses créneaux gardent le même moment réel. */
  const m = S.me && !dirty.has(S.me) && !saving ? ex(S.me) : null;
  if (m?.id && m.timezone !== TZ && zoneOf(m.id) === TZ) {
    const rows = toZone(m, TZ);
    try { await rpc('staff_exam_availability_tz', { p_examiner: m.id, p_rows: rows, p_tz: TZ }); m.availability = rows; m.timezone = TZ; delete drafts[m.id]; } catch (e) { /* réessayé à la prochaine ouverture */ }
  }
  return S;
}
export const examTodo = () => (S ? S.bookings.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) < new Date()).length : 0);
export const examNext = () => (S ? S.bookings.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) > new Date()) : []);
const ex = (id) => S.examiners.find((e) => e.id === id) || {};
const say = (e) => ({ 'lien ou contenu invalide': 'Lien refusé : collez un lien Google Meet, Zoom ou Teams qui commence par https://.', 'adresse deja utilisee': 'Cette adresse est déjà celle d’un autre professeur.', 'adresse invalide': 'Adresse e-mail invalide.', 'horaires invalides': 'Le serveur a refusé ces horaires. Réessayez dans un instant ; si le message revient, prévenez l’administrateur.', 'retour vide': 'Écrivez un retour pour l’élève.' }[Object.keys({ 'lien ou contenu invalide': 1, 'adresse deja utilisee': 1, 'adresse invalide': 1, 'horaires invalides': 1, 'retour vide': 1 }).find((k) => e.message.includes(k))] || e.message);
/* ---------------- Horaires : enregistrement automatique ----------------
   Un brouillon par professeur. Les envois partent l'un après l'autre : changer d'onglet
   ou de professeur juste après un clic ne perd jamais une modification. */
const drafts = {}, dirty = new Set();
let saveT = null, saving = false, saveErr = '', savedOnce = false, undo = null, day = 0;
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const slot = (weekday, m) => ({ weekday, start: clock(m), end: clock(m + S.rules.minutes) });
/* Un brouillon = une liste de créneaux. Une ancienne plage de 3 h est découpée en créneaux. */
const slotsOf = (e) => (e.availability || []).flatMap((a) => {
  const out = []; for (let m = mins(a.start); m + S.rules.minutes <= mins(a.end); m += S.rules.step) out.push(slot(a.weekday, m)); return out;
});
/* Fuseaux : chacun règle les horaires à l'heure de l'endroit où il se trouve (heure de l'appareil).
   Les créneaux sont traduits d'un fuseau à l'autre, donc le moment réel de la séance ne bouge pas. */
const WEEK = 7 * 1440;
const offset = (tz, d = new Date()) => {
  const q = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute) - d.getTime()) / 60000);
};
function toZone(e, tz) {
  if (e.timezone === tz) return slotsOf(e);
  const gap = offset(tz) - offset(e.timezone);
  return slotsOf(e).map((r) => { const t = (((r.weekday * 1440 + mins(r.start) + gap) % WEEK) + WEEK) % WEEK; return slot(Math.floor(t / 1440), t % 1440); });
}
/* L'heure de l'appareil, sauf : fiche d'un professeur déjà connecté (son heure à lui), ou créneau qui passerait minuit */
function zoneOf(id) {
  const e = ex(id); if (e.connected && id !== S.me) return e.timezone;
  return toZone(e, TZ).some((r) => mins(r.start) + S.rules.minutes >= 1440) ? e.timezone : TZ;
}
const zones = {};
const draftOf = (id) => { if (!drafts[id]) { zones[id] = zoneOf(id); drafts[id] = toZone(ex(id), zones[id]); } return drafts[id]; };
function stateHTML() {
  const n = draftOf(who).length, count = n ? `${n} créneau${n > 1 ? 'x' : ''} par semaine` : 'Aucun créneau';
  if (saveErr) return `<span class="hz-state is-err" role="alert">${esc(saveErr)} <button type="button" class="cx-btn" id="hz-retry">Réessayer</button></span>`;
  if (saving || dirty.size) return '<span class="hz-state is-busy" role="status">Enregistrement…</span>';
  return savedOnce ? `<span class="hz-state is-ok" role="status"><span class="hz-ok">✓</span> Enregistré · ${count}</span>` : `<span class="hz-state" role="status">${count}</span>`;
}
function paintState() {
  const x = document.getElementById('hz-state'); if (!x) return;
  x.innerHTML = stateHTML(); x.querySelector('#hz-retry')?.addEventListener('click', () => flush());
}
function queueSave(id) { dirty.add(id); saveErr = ''; clearTimeout(saveT); saveT = setTimeout(flush, 500); paintState(); }
async function flush() {
  clearTimeout(saveT); if (saving || !dirty.size) return;
  const id = [...dirty][0], tz = zones[id], rows = draftOf(id).map(({ weekday, start, end }) => ({ weekday, start, end }));
  dirty.delete(id); saving = true; saveErr = ''; paintState();
  try { await ctx.rpc('staff_exam_availability_tz', { p_examiner: id, p_rows: rows, p_tz: tz }); Object.assign(ex(id), { availability: rows, timezone: tz }); savedOnce = true; }
  catch (e) { dirty.add(id); saveErr = /fetch|network|load failed/i.test(e.message) ? 'Pas de connexion : horaires non enregistrés.' : 'Horaires non enregistrés.'; }
  saving = false; paintState();
  if (saveErr) return;
  if (dirty.size) flush(); else { paintNext(); ctx.refresh(); }
}
window.addEventListener('beforeunload', (e) => { if (dirty.size || saving) { flush(); e.preventDefault(); } });
async function reload() { await loadExams(ctx.rpc); draw(); ctx.refresh(); }

/* ---------------- Séances ---------------- */
function card(b) {
  const e = ex(b.examiner_id), now = new Date(), past = new Date(b.ends_at) < now, todo = b.status === 'confirmee' && past, live = b.status === 'confirmee' && !past;
  const P = { terminee: ['pill--ok', 'Terminée'], absent: ['pill--grey', 'Élève absent'], annulee: ['pill--grey', b.cancelled_by === 'eleve' ? 'Annulée par l’élève' : 'Annulée'] }[b.status] || (todo ? ['pill--amber', 'Retour à écrire'] : ['pill--blue', untilText(b.starts_at)]);
  return `<article class="card sx" data-bk="${esc(b.id)}"><div class="sx__top"><div class="sx__time"><b>${esc(time(b.starts_at))}</b><small>${esc(time(b.ends_at))}</small></div>
      <div class="sx__who"><b>${esc(b.student)}</b><small>${[S.manager ? `avec ${esc(e.name)}` : '', b.goal ? `objectif NCLC ${esc(b.goal)}` : '', b.exam_date ? `examen le ${esc(new Date(b.exam_date + 'T12:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }))}` : ''].filter(Boolean).join(' · ')}</small></div>
      <span class="pill ${P[0]}">${P[1]}</span></div>
    ${b.note ? `<p class="ms-note"><small>Message de l’élève</small>${esc(b.note)}</p>` : ''}
    ${b.status === 'terminee' ? `<p class="ms-fb">${b.nclc ? `<b>NCLC estimé : ${b.nclc}</b>\n` : ''}${esc(b.feedback_text)}</p>` : ''}
    ${b.cancel_reason ? `<p class="note-small">Motif : ${esc(b.cancel_reason)}</p>` : ''}
    ${live ? `<div class="sx__act">${e.meeting_url ? `<a class="btn btn--sm btn--blue" href="${esc(e.meeting_url)}" target="_blank" rel="noopener">${icon('video')} Rejoindre</a>` : '<span class="lt-error">Lien de visio manquant : ajoutez-le dans la fiche.</span>'}${wa(b.phone) ? `<a class="btn btn--sm btn--outline" href="${wa(b.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${b.email ? `<a class="btn btn--sm btn--outline" href="mailto:${esc(b.email)}">E-mail</a>` : ''}<button type="button" class="cx-btn is-danger" data-act="cancel">Annuler</button></div>` : ''}
    ${open === b.id + ':cancel' ? `<form class="sx-form" data-form="cancel"><label for="sx-r">Motif envoyé à l’élève <small>(facultatif)</small></label><textarea id="sx-r" rows="2" maxlength="300"></textarea><p class="lt-error" hidden role="alert"></p><div class="sx__act"><button type="submit" class="btn btn--sm">Annuler la séance</button><button type="button" class="cx-btn" data-act="close">Garder la séance</button></div></form>` : ''}
    ${todo ? (open === b.id + ':report' ? `<form class="sx-form" data-form="report"><label for="sx-t">Retour pour l’élève</label><textarea id="sx-t" rows="6" maxlength="4000" placeholder="Points forts, points à travailler, conseil avant l’examen…"></textarea>
        <label for="sx-n">NCLC estimé</label><select id="sx-n" class="cx-select"><option value="">Ne pas indiquer</option>${[4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}">NCLC ${n}${n === 10 ? ' et plus' : ''}</option>`).join('')}</select><p class="lt-error" hidden role="alert"></p>
        <div class="sx__act"><button type="submit" class="btn btn--sm btn--blue">Envoyer le retour</button><button type="button" class="cx-btn" data-act="close">Fermer</button></div></form>`
      : `<div class="sx__act"><button type="button" class="btn btn--sm" data-act="report">Écrire le retour</button><button type="button" class="cx-btn" data-act="absent">L’élève n’est pas venu</button></div>`) : ''}</article>`;
}
function agendaHTML() {
  const B = S.bookings.filter((b) => !who || b.examiner_id === who), now = new Date();
  const todo = B.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) < now), next = B.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) >= now), old = B.filter((b) => b.status !== 'confirmee').reverse();
  const groups = {}; next.forEach((b) => { (groups[dayKeyOf(b.starts_at)] ||= []).push(b); });
  const missing = S.examiners.filter((e) => e.active && (!e.meeting_url || !e.availability.length));
  return `${missing.length ? `<div class="sx-warn"><b>À compléter avant les réservations</b><ul>${missing.map((e) => `<li><span>${esc(e.name)} : ${[e.availability.length ? '' : 'horaires', e.meeting_url ? '' : 'lien de visio'].filter(Boolean).join(' et ')}</span><button type="button" class="cx-btn" data-fix="${esc(e.id)}" data-to="${e.availability.length ? 'fiche' : 'horaires'}">Compléter</button></li>`).join('')}</ul></div>` : ''}
    <div id="sx-push" class="push-slot"></div>
    ${todo.length ? `<h2 class="ms-h">Retours à écrire</h2><div class="sx-list">${todo.map(card).join('')}</div>` : ''}
    <h2 class="ms-h">Séances à venir</h2>${next.length ? Object.values(groups).map((g) => `<h3 class="sx-day">${esc(dayLong(g[0].starts_at))}</h3><div class="sx-list">${g.map(card).join('')}</div>`).join('') : '<div class="card empty-card"><p>Aucune séance réservée pour l’instant.</p></div>'}
    ${old.length ? `<details class="sx-old"><summary>Séances passées et annulées (${old.length})</summary><div class="sx-list">${old.map((b) => `<h3 class="sx-day">${esc(dayLong(b.starts_at))}</h3>${card(b)}`).join('')}</div></details>` : ''}`;
}

/* ---------------- Horaires ---------------- */
/* Débuts proposés : toutes les heures de 6 h à 22 h. « Autre heure » ajoute les demi-heures. */
const PARTS = [['Matin', 360, 720], ['Après-midi', 720, 1080], ['Soir', 1080, 1440]];
const GRID = Array.from({ length: 17 }, (_, i) => 360 + i * 60);
const EXTRA = Array.from({ length: 37 }, (_, i) => 300 + i * 30).filter((m) => !GRID.includes(m));
/* Ce qu'il manque encore pour que la séance puisse avoir lieu */
function nextHTML() {
  const e = ex(who);
  if (!(e.availability || []).length || e.meeting_url) return '';
  return `<div class="sx-warn hz-next"><b>Vos horaires sont en ligne. Il manque le lien de visio.</b><p>Sans lien Google Meet, Zoom ou Teams, l’élève ne pourra pas rejoindre la séance.</p><button type="button" class="btn btn--sm btn--blue" id="hz-link">Ajouter le lien</button></div>`;
}
function paintNext() {
  const x = document.getElementById('hz-next'); if (!x) return;
  x.innerHTML = nextHTML(); x.querySelector('#hz-link')?.addEventListener('click', () => { tab = 'fiche'; draw(); document.getElementById('p-url')?.focus(); });
}
const zoneNote = (e) => (e.connected && e.id !== S.me ? ` : l’heure de ${esc(e.name)}, pas la vôtre.` : ' : c’est dans cette heure que ces créneaux sont enregistrés.');
function weekHTML(fresh = '') {
  const e = ex(who), rows = draftOf(who), of = (k) => rows.filter((r) => r.weekday === k), mine = of(day).map((r) => mins(r.start));
  const all = [...new Set([...GRID, ...mine])].sort((a, b) => a - b), name = DAYS[day].toLowerCase();
  const chip = (m) => { const on = mine.includes(m), a = hh(clock(m)), b = hh(clock(m + S.rules.minutes)); return `<button type="button" class="hz-chip hz-slot${fresh === String(m) ? ' is-new' : ''}" data-slot="${m}" aria-pressed="${on}" aria-label="${DAYS[day]}, ${a} à ${b}">${a}<small>à ${b}</small></button>`; };
  return `<div class="card__head"><h2 id="hz">Semaine habituelle</h2><span id="hz-state">${stateHTML()}</span></div>
      <p class="note-small">Touchez les créneaux où vous êtes disponible. Un créneau = une séance de ${S.rules.minutes} minutes avec un élève. </p>
      <p class="hz-tz">${icon('clock')}<span><b>Heure de ${esc(tzCity(zones[who]))}</b>${zones[who] === TZ ? ', détectée sur votre appareil. Chaque élève voit vos créneaux à son heure à lui.' : zoneNote(e)}</span></p>
      <div class="hz-days" role="tablist" aria-label="Jour de la semaine">${DAYS.map((d, k) => { const n = of(k).length; return `<button type="button" role="tab" data-day="${k}" aria-selected="${k === day}" aria-label="${d}, ${n} créneau${n > 1 ? 'x' : ''}"><span>${d.slice(0, 3)}</span><b>${n || '–'}</b></button>`; }).join('')}</div>
      <div class="hz-panel" role="tabpanel" aria-label="${DAYS[day]}">${PARTS.map(([l, a, b]) => `<div class="hz-part"><h3>${l}</h3><div class="hz-grid">${all.filter((m) => (l === 'Matin' ? m < b : m >= a && m < b)).map(chip).join('')}</div></div>`).join('')}
        <div class="hz-more"><label for="hz-extra">Autre heure de début</label><select id="hz-extra">${EXTRA.map((m) => `<option value="${m}"${m === 570 ? ' selected' : ''}>${hh(clock(m))} à ${hh(clock(m + S.rules.minutes))}</option>`).join('')}</select><button type="button" class="btn btn--sm btn--outline" id="hz-add">Ajouter</button></div></div>
      <div class="sx__act">${mine.length ? `<button type="button" class="btn btn--sm btn--outline" id="hz-copy">${day < 5 ? `Copier ${name} du lundi au vendredi` : `Copier ${name} sur ${DAYS[11 - day].toLowerCase()}`}</button><button type="button" class="cx-btn is-danger" id="hz-clear">Vider ${name}</button>` : ''}${undo?.id === who ? '<button type="button" class="cx-btn" id="hz-undo">Annuler</button>' : ''}</div>`;
}
/* Redessine seulement la semaine : la démo ne redémarre pas et le bouton touché garde le focus */
function paintWeek(fresh, focus) {
  const x = document.getElementById('hz-week'); if (!x) return;
  x.innerHTML = weekHTML(fresh); wireWeek(x);
  if (focus) x.querySelector(focus)?.focus({ preventScroll: true });
}
function wireWeek(x) {
  const id = who, rows = draftOf(id), on = (q, fn) => x.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => fn(b)));
  const done = (fresh, focus, keepUndo) => { if (!keepUndo) undo = null; queueSave(id); paintWeek(fresh, focus); };
  const remember = () => { undo = { id, rows: rows.map((r) => ({ ...r })) }; };
  /* Ajouter un créneau retire ceux du même jour qu'il chevauche (9 h 30 remplace 9 h et 10 h) */
  const put = (m) => { drafts[id] = [...rows.filter((r) => r.weekday !== day || Math.abs(mins(r.start) - m) >= S.rules.minutes), slot(day, m)]; done(String(m), `[data-slot="${m}"]`); };
  on('[data-day]', (b) => { day = Number(b.dataset.day); paintWeek('', `[data-day="${day}"]`); });
  on('[data-slot]', (b) => {
    const m = Number(b.dataset.slot);
    if (b.getAttribute('aria-pressed') === 'false') { put(m); return; }
    drafts[id] = rows.filter((r) => r.weekday !== day || mins(r.start) !== m); done('', `[data-slot="${m}"]`);
  });
  on('#hz-add', () => put(Number(x.querySelector('#hz-extra').value)));
  on('#hz-copy', () => {
    remember(); const to = day < 5 ? [0, 1, 2, 3, 4].filter((d) => d !== day) : [11 - day], m = rows.filter((r) => r.weekday === day);
    drafts[id] = [...rows.filter((r) => !to.includes(r.weekday)), ...to.flatMap((d) => m.map((r) => ({ ...r, weekday: d })))];
    done('', '#hz-undo', true);
  });
  on('#hz-clear', () => { remember(); drafts[id] = rows.filter((r) => r.weekday !== day); done('', '#hz-undo', true); });
  on('#hz-undo', () => { drafts[id] = undo.rows; done('', `[data-day="${day}"]`); });
  on('#hz-retry', () => flush());
}
function hoursHTML() {
  const e = ex(who);
  const help = (() => { try { return localStorage.getItem('tcfclub.hzHelp') !== '0'; } catch (x) { return true; } })();
  return `${help ? `<section class="card hz-demo" aria-labelledby="hzd"><button type="button" class="hz-demo__x" id="hzd-x" aria-label="Masquer l’aide">${icon('close')}</button>
      <div class="hz-demo__txt"><span class="eyebrow-sm">Mode d’emploi</span><h2 id="hzd">Vos horaires en 3 gestes</h2>
        <ol><li><b>Choisissez un jour.</b> Le chiffre indique combien de créneaux y sont ouverts.</li><li><b>Touchez vos créneaux.</b> Chacun dure ${S.rules.minutes} minutes et reçoit un seul élève. Touchez-le encore pour le retirer.</li><li><b>C’est tout.</b> Chaque changement s’enregistre tout seul et apparaît aussitôt aux élèves.</li></ol></div>
      <div class="hz-demo__scene" aria-hidden="true"><div class="hz-demo__day"><b>Lundi</b><div class="hz-demo__chips"><span class="c1">9 h<small>à 9 h 50</small></span><span class="c2">10 h<small>à 10 h 50</small></span><span>11 h<small>à 11 h 50</small></span></div></div>
        <div class="hz-demo__day hz-demo__copy"><b>Mar → Ven</b><div class="hz-demo__chips"><span class="c3">9 h</span><span class="c3">10 h</span></div></div>
        <span class="hz-demo__saved">✓ Enregistré</span><span class="hz-demo__hand"></span></div></section>` : '<button type="button" class="cx-btn hz-help" id="hzd-on">Voir le mode d’emploi</button>'}
    <div id="hz-next">${nextHTML()}</div>
    <section class="card" aria-labelledby="hz" id="hz-week">${weekHTML()}</section>
    <section class="card" style="margin-top:14px" aria-labelledby="of"><h2 id="of">Jours d’absence</h2><p class="note-small">Aucune nouvelle réservation ces jours-là. Les séances déjà réservées restent à annuler une par une.</p>
      <form class="sx-off" id="off"><input type="date" id="off-d" min="${dayKeyOf(new Date(), e.timezone)}" required aria-label="Jour d’absence"><button type="submit" class="btn btn--sm btn--outline">Ajouter</button></form>
      ${e.time_off.length ? `<ul class="sx-offs">${e.time_off.map((d) => `<li>${esc(dayLong(d + 'T12:00:00Z', 'UTC'))}<button type="button" class="hz__del" data-on="${esc(d)}" aria-label="Retirer">${icon('close')}</button></li>`).join('')}</ul>` : ''}</section>`;
}

/* ---------------- Fiche ---------------- */
function profileHTML() {
  const e = ex(who);
  return `<form class="card sx-prof" id="prof" novalidate><div class="sx-photo">${face(e)}<div><label class="btn btn--sm btn--outline" for="ph">${e.photo ? 'Changer la photo' : 'Ajouter une photo'}</label><input type="file" id="ph" accept="image/*" class="sr-only">${e.photo ? '<button type="button" class="cx-btn is-danger" id="ph-del">Retirer</button>' : ''}<small>Visage bien visible, fond simple.</small></div></div>
    ${S.manager ? `<div class="pf-field"><label for="p-title">Titre affiché</label><input id="p-title" maxlength="80" value="${esc(e.title)}"></div>` : ''}
    <div class="pf-field"><label for="p-bio">Présentation</label><textarea id="p-bio" rows="4" maxlength="600" placeholder="Expérience, façon de travailler, langues parlées…">${esc(e.bio)}</textarea></div>
    <div class="pf-field"><label for="p-url">Lien de visio</label><input id="p-url" type="url" inputmode="url" placeholder="https://meet.google.com/…" value="${esc(e.meeting_url)}"><small class="note-small">Google Meet, Zoom ou Teams. Visible seulement par les élèves qui ont réservé.</small></div>
    ${S.manager ? `<div class="pf-field"><label for="p-mail">Adresse e-mail du professeur</label><input id="p-mail" type="email" placeholder="prenom@gmail.com" value="${esc(e.email)}"><small class="note-small">${e.connected ? 'Il s’est déjà connecté.' : 'Elle lui donne accès à ses séances, ses horaires et sa fiche, rien d’autre.'}</small></div>
    <label class="pf-switch"><input type="checkbox" id="p-on"${e.active ? ' checked' : ''}><span>Visible sur le site et ouvert aux réservations</span></label>` : ''}
    <p class="lt-error" id="p-err" hidden role="alert"></p><div class="sx__act"><button type="submit" class="btn btn--blue">Enregistrer la fiche</button></div></form>
    ${shareMail && shareMail === e.email ? (() => { const link = new URL('admin.html#seances', location.href).href, m = `Bonjour ${e.name}, votre espace professeur TCF Club est prêt. Connectez-vous avec l’adresse ${e.email} (Google ou code reçu par e-mail) ici : ${link}. Ajoutez vos horaires et votre lien de visio.`; return `<div class="card share" style="margin-top:14px"><h2>Prévenez ${esc(e.name)}</h2><p class="share__msg">${esc(m)}</p><div class="plan-row__actions"><button type="button" class="btn btn--sm" id="cp">Copier le message</button><a class="btn btn--sm btn--outline" href="https://wa.me/?text=${encodeURIComponent(m)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a></div></div>`; })() : ''}`;
}

/* ---------------- Rendu ---------------- */
function draw() {
  const box = document.getElementById('sx'); if (!box) return;
  if (tab !== 'agenda' && !who) who = S.me || S.examiners[0]?.id || '';
  box.innerHTML = `<div class="page-head"><span class="eyebrow-sm">Examens blancs en visio</span><h1>Séances</h1><p>${S.manager ? 'Les réservations, les horaires et la fiche de chaque professeur.' : 'Vos réservations, vos horaires et votre fiche.'} Heure de ${esc(tzCity(TZ))}.</p></div>
    <div class="seg" role="tablist">${[['agenda', 'Réservations'], ['horaires', 'Horaires'], ['fiche', S.manager ? 'Fiches' : 'Ma fiche']].map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    ${S.examiners.length > 1 ? `<div class="rs-who sx-who">${tab === 'agenda' ? `<button type="button" class="rs-chip is-all" data-who="" aria-checked="${!who}" role="radio"><span><b>Tous</b></span></button>` : ''}${S.examiners.map((e) => `<button type="button" class="rs-chip" role="radio" data-who="${esc(e.id)}" aria-checked="${who === e.id}">${face(e, 'is-sm')}<span><b>${esc(e.name)}</b>${e.active ? '' : '<small>masqué</small>'}</span></button>`).join('')}</div>` : ''}
    ${{ agenda: agendaHTML, horaires: hoursHTML, fiche: profileHTML }[tab]()}`;
  wire(box);
}
function wire(box) {
  const $ = (q) => box.querySelector(q), on = (q, fn) => box.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => fn(b)));
  on('[data-tab]', (b) => { flush(); savedOnce = false; tab = b.dataset.tab; open = null; if (tab === 'agenda') who = ''; draw(); });
  on('[data-who]', (b) => { flush(); savedOnce = false; who = b.dataset.who; draw(); });
  on('[data-fix]', (b) => { who = b.dataset.fix; tab = b.dataset.to; draw(); scrollTo(0, 0); });
  if (tab === 'agenda') pushCTA($('#sx-push'), { staff: true, text: 'Recevez une alerte sur ce téléphone à chaque réservation et avant chaque séance.' });
  box.querySelectorAll('[data-bk]').forEach((c) => {
    const id = c.dataset.bk;
    c.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
      const a = b.dataset.act;
      if (a === 'absent') { if (!window.confirm('Indiquer que l’élève n’est pas venu ?')) return; try { await ctx.rpc('staff_exam_report', { p_id: id, p_status: 'absent', p_text: null, p_nclc: null }); await reload(); } catch (e) { window.alert(say(e)); } return; }
      open = a === 'close' ? null : `${id}:${a}`; draw(); document.querySelector(`[data-bk="${CSS.escape(id)}"] textarea`)?.focus();
    }));
    c.querySelector('form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault(); const f = ev.target, err = f.querySelector('.lt-error'), btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try {
        if (f.dataset.form === 'cancel') await ctx.rpc('staff_exam_cancel', { p_id: id, p_reason: f.querySelector('#sx-r').value.trim() || null });
        else { const t = f.querySelector('#sx-t').value.trim(); if (!t) throw new Error('retour vide'); await ctx.rpc('staff_exam_report', { p_id: id, p_status: 'terminee', p_text: t, p_nclc: Number(f.querySelector('#sx-n').value) || null }); }
        ctx.toast(f.dataset.form === 'cancel' ? 'Séance annulée, l’élève est prévenu.' : 'Retour envoyé à l’élève.'); open = null; await reload();
      } catch (e) { err.textContent = say(e); err.hidden = false; btn.disabled = false; }
    });
  });
  /* Horaires */
  if (tab === 'horaires') { wireWeek($('#hz-week')); paintNext(); }
  on('#hzd-x', () => { try { localStorage.setItem('tcfclub.hzHelp', '0'); } catch (x) { /* rien */ } draw(); });
  on('#hzd-on', () => { try { localStorage.removeItem('tcfclub.hzHelp'); } catch (x) { /* rien */ } draw(); });
  const off = async (d, v) => { try { await ctx.rpc('staff_exam_day_off', { p_examiner: who, p_day: d, p_off: v }); await reload(); } catch (e) { window.alert(say(e)); } };
  $('#off')?.addEventListener('submit', (e) => { e.preventDefault(); const d = $('#off-d').value; if (d) off(d, true); });
  on('[data-on]', (b) => off(b.dataset.on, false));
  /* Fiche */
  const save = async (p, msg) => { await ctx.rpc('staff_exam_save', { p_examiner: who, p }); ctx.toast(msg); await reload(); };
  const perr = (e) => { const x = document.getElementById('p-err'); if (x) { x.textContent = say(e); x.hidden = false; } };
  $('#ph')?.addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try { const blob = await resizeImage(file, 320); const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); }); await save({ photo: url }, 'Photo enregistrée.'); } catch (x) { perr(x); }
  });
  on('#ph-del', () => save({ photo: '' }, 'Photo retirée.').catch(perr));
  $('#prof')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const v = (q) => $(q).value.trim(), p = { bio: v('#p-bio'), meeting_url: v('#p-url') }, old = ex(who).email || '';
    if (S.manager) { Object.assign(p, { title: v('#p-title') || 'Professeur d’expression orale', active: $('#p-on').checked }); const m = v('#p-mail').toLowerCase(); if (m !== old) p.email = m; }
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
    try { if (p.email) shareMail = p.email; await save(p, 'Fiche enregistrée.'); } catch (x) { shareMail = ''; btn.disabled = false; perr(x); }
  });
  on('#cp', async (b) => { try { await navigator.clipboard.writeText(box.querySelector('.share__msg').textContent); b.textContent = 'Copié ✓'; } catch (e) { /* copie refusée */ } });
}
export const seancesView = () => '<div id="sx"></div>';
export function mountSeances(c) { ctx = c; draw(); }
