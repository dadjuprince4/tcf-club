/* ==========================================================================
   Espace équipe : séances en visio
   Un responsable (droit « équipe ») voit tous les examinateurs ; un examinateur
   ne voit que ses propres séances, horaires et fiche (vérifié côté serveur).
   ========================================================================== */
import { TZ, tzCity, dayLong, dayKeyOf, time, untilText, face } from '../exam/data.js';
import { resizeImage } from '../app/auth.js';
import { icon } from '../app/icons.js';
import { pushCTA } from '../app/notify.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const ZONES = [['Africa/Douala', 'Cameroun, Afrique centrale'], ['Africa/Abidjan', 'Côte d’Ivoire, Sénégal'], ['Africa/Casablanca', 'Maroc'], ['Europe/Paris', 'France, Belgique'], ['America/Halifax', 'Halifax, Moncton'], ['America/Toronto', 'Montréal, Toronto'], ['America/Winnipeg', 'Winnipeg'], ['America/Edmonton', 'Calgary, Edmonton'], ['America/Vancouver', 'Vancouver']];
const HOURS = Array.from({ length: 37 }, (_, i) => `${String(5 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
const hh = (t) => t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '');
const opts = (cur) => [...new Set([...HOURS, cur])].sort().map((h) => `<option value="${h}"${h === cur ? ' selected' : ''}>${hh(h)}</option>`).join('');
const wa = (p) => (p ? 'https://wa.me/' + p.replace(/[^\d]/g, '') : null);

let S = null, ctx = null, tab = 'agenda', who = '', open = null, shareMail = '';
export async function loadExams(rpc) { try { S = await rpc('staff_exam_state'); } catch (e) { /* réseau coupé : on garde les dernières données connues */ } return S; }
export const examTodo = () => (S ? S.bookings.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) < new Date()).length : 0);
export const examNext = () => (S ? S.bookings.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) > new Date()) : []);
const ex = (id) => S.examiners.find((e) => e.id === id) || {};
const say = (e) => ({ 'lien ou contenu invalide': 'Lien refusé : collez un lien Google Meet, Zoom ou Teams qui commence par https://.', 'adresse deja utilisee': 'Cette adresse est déjà celle d’un autre examinateur.', 'adresse invalide': 'Adresse e-mail invalide.', 'horaires invalides': 'Le serveur a refusé ces horaires. Réessayez dans un instant ; si le message revient, prévenez l’administrateur.', 'retour vide': 'Écrivez un retour pour l’élève.' }[Object.keys({ 'lien ou contenu invalide': 1, 'adresse deja utilisee': 1, 'adresse invalide': 1, 'horaires invalides': 1, 'retour vide': 1 }).find((k) => e.message.includes(k))] || e.message);
/* ---------------- Horaires : enregistrement automatique ----------------
   Un brouillon par examinateur. Les envois partent l'un après l'autre : changer d'onglet
   ou d'examinateur juste après un clic ne perd jamais une modification. */
const drafts = {}, dirty = new Set();
let saveT = null, saving = false, saveErr = '', savedOnce = false, undo = null;
const draftOf = (id) => (drafts[id] ||= (ex(id).availability || []).map((a) => ({ ...a })));
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
function weekCount(rows) {
  const starts = new Set();
  rows.forEach((r) => { for (let m = mins(r.start); m + S.rules.minutes <= mins(r.end); m += S.rules.step) starts.add(r.weekday + ':' + m); });
  return starts.size;
}
function stateHTML() {
  const n = weekCount(draftOf(who)), count = n ? `${n} séance${n > 1 ? 's' : ''} par semaine` : 'Aucune séance';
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
  const id = [...dirty][0], rows = draftOf(id).filter((r) => r.end > r.start).map(({ weekday, start, end }) => ({ weekday, start, end }));
  dirty.delete(id); saving = true; saveErr = ''; paintState();
  try { await ctx.rpc('staff_exam_availability', { p_examiner: id, p_rows: rows }); ex(id).availability = rows; savedOnce = true; }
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
const PRE = [['Matin', '09:00', '12:00'], ['Après-midi', '14:00', '17:00'], ['Soir', '18:00', '21:00']];
const isPre = (r) => PRE.some(([, a, b]) => r.start === a && r.end === b);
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
function weekHTML(fresh = '') {
  const e = ex(who), rows = draftOf(who);
  return `<div class="card__head"><h2 id="hz">Semaine habituelle</h2><span id="hz-state">${stateHTML()}</span></div>
      <p class="note-small">Heure de ${esc(tzCity(e.timezone))}. Chaque séance dure ${S.rules.minutes} minutes ; une nouvelle peut commencer toutes les heures.</p>
      <ul class="hz">${DAYS.map((d, k) => { const R = rows.map((r, i) => ({ ...r, i })).filter((r) => r.weekday === k), custom = R.filter((r) => !isPre(r)); return `<li${R.length ? ' class="is-open"' : ''}><b>${d}${R.length ? '' : '<small>Fermé</small>'}</b>
        <div class="hz__r"><div class="hz__chips">${PRE.map(([l, a, b]) => { const on = R.some((r) => r.start === a && r.end === b), key = `${k}|${a}|${b}`; return `<button type="button" class="hz-chip${fresh === key ? ' is-new' : ''}" data-pre="${key}" aria-pressed="${on}" aria-label="${d}, ${l.toLowerCase()}, ${hh(a)} à ${hh(b)}">${on ? '✓ ' : ''}${l}<small>${hh(a)} – ${hh(b)}</small></button>`; }).join('')}<button type="button" class="hz-chip is-plus" data-add="${k}" aria-label="Ajouter une autre plage le ${d.toLowerCase()}">+ Autre plage</button></div>
        ${custom.map((r) => `<span class="hz__x${fresh === 'x' + r.i ? ' is-new' : ''}"><select data-i="${r.i}" data-k="start" aria-label="${d}, début">${opts(r.start)}</select><em>à</em><select data-i="${r.i}" data-k="end" aria-label="${d}, fin">${opts(r.end)}</select><button type="button" class="hz__del" data-del="${r.i}" aria-label="Retirer cette plage du ${d.toLowerCase()}">${icon('close')}</button></span>`).join('')}</div></li>`; }).join('')}</ul>
      <div class="sx__act">${rows.some((r) => r.weekday === 0) ? '<button type="button" class="btn btn--sm btn--outline" id="hz-copy">Copier lundi du mardi au vendredi</button>' : ''}${undo?.id === who ? '<button type="button" class="cx-btn" id="hz-undo">Annuler la copie</button>' : ''}</div>`;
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
  const add = (t, m) => { const v = Math.min(23 * 60, Math.max(5 * 60, mins(t) + m)); return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
  on('[data-pre]', (b) => {
    const [k, start, end] = b.dataset.pre.split('|'), weekday = Number(k), i = rows.findIndex((r) => r.weekday === weekday && r.start === start && r.end === end);
    if (i >= 0) rows.splice(i, 1); else rows.push({ weekday, start, end });
    done(b.dataset.pre, `[data-pre="${b.dataset.pre}"]`);
  });
  on('[data-add]', (b) => {
    const k = Number(b.dataset.add), last = rows.filter((r) => r.weekday === k).map((r) => r.end).sort().at(-1) || '08:00', start = last < '22:00' ? last : '08:00';
    rows.push({ weekday: k, start, end: add(start, 60) }); const i = rows.length - 1;
    done('x' + i, `select[data-i="${i}"][data-k="start"]`);
  });
  on('[data-del]', (b) => { const k = rows[Number(b.dataset.del)].weekday; rows.splice(Number(b.dataset.del), 1); done('', `[data-add="${k}"]`); });
  on('#hz-copy', () => {
    undo = { id, rows: rows.map((r) => ({ ...r })) };
    const m = rows.filter((r) => r.weekday === 0);
    drafts[id] = [...rows.filter((r) => r.weekday === 0 || r.weekday > 4), ...[1, 2, 3, 4].flatMap((d) => m.map((r) => ({ ...r, weekday: d })))];
    done('', '#hz-undo', true);
  });
  on('#hz-undo', () => { drafts[id] = undo.rows; done('', '#hz-copy'); });
  on('#hz-retry', () => flush());
  x.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => {
    const r = rows[Number(s.dataset.i)]; r[s.dataset.k] = s.value;
    /* Fin toujours après le début : l'autre heure se décale toute seule */
    if (r.end <= r.start) { if (s.dataset.k === 'start') r.end = add(r.start, 60); else r.start = add(r.end, -60); }
    if (r.end <= r.start) { r.start = '22:00'; r.end = '23:00'; }
    done('', `select[data-i="${s.dataset.i}"][data-k="${s.dataset.k}"]`);
  }));
}
function hoursHTML() {
  const e = ex(who);
  const help = (() => { try { return localStorage.getItem('tcfclub.hzHelp') !== '0'; } catch (x) { return true; } })();
  return `${help ? `<section class="card hz-demo" aria-labelledby="hzd"><button type="button" class="hz-demo__x" id="hzd-x" aria-label="Masquer l’aide">${icon('close')}</button>
      <div class="hz-demo__txt"><span class="eyebrow-sm">Mode d’emploi</span><h2 id="hzd">Vos horaires en 3 gestes</h2>
        <ol><li><b>Touchez une plage</b> sous le jour : Matin, Après-midi ou Soir. Touchez-la encore pour la retirer.</li><li><b>Besoin d’autres heures ?</b> « Autre plage », puis choisissez le début et la fin.</li><li><b>C’est tout.</b> Chaque changement s’enregistre tout seul et apparaît aussitôt aux élèves.</li></ol></div>
      <div class="hz-demo__scene" aria-hidden="true"><div class="hz-demo__day"><b>Lundi</b><div class="hz-demo__chips"><span class="c1">Matin<small>9 h – 12 h</small></span><span class="c2">Après-midi<small>14 h – 17 h</small></span><span>Soir<small>18 h – 21 h</small></span></div></div>
        <div class="hz-demo__day hz-demo__copy"><b>Mar → Ven</b><div class="hz-demo__chips"><span class="c3">Matin</span><span class="c3">Après-midi</span></div></div>
        <span class="hz-demo__saved">✓ Enregistré</span><span class="hz-demo__hand"></span></div></section>` : '<button type="button" class="cx-btn hz-help" id="hzd-on">Voir le mode d’emploi</button>'}
    <div id="hz-next">${nextHTML()}</div>
    <section class="card" aria-labelledby="hz" id="hz-week">${weekHTML()}</section>
    <section class="card" style="margin-top:14px" aria-labelledby="of"><h2 id="of">Jours d’absence</h2><p class="note-small">Aucune nouvelle réservation ces jours-là. Les séances déjà réservées restent à annuler une par une.</p>
      <form class="sx-off" id="off"><input type="date" id="off-d" min="${dayKeyOf(new Date(), e.timezone)}" required aria-label="Jour d’absence"><button type="submit" class="btn btn--sm btn--outline">Ajouter</button></form>
      ${e.time_off.length ? `<ul class="sx-offs">${e.time_off.map((d) => `<li>${esc(dayLong(d + 'T12:00:00Z', 'UTC'))}<button type="button" class="hz__del" data-on="${esc(d)}" aria-label="Retirer">${icon('close')}</button></li>`).join('')}</ul>` : ''}</section>`;
}

/* ---------------- Fiche ---------------- */
function profileHTML() {
  const e = ex(who), Z = ZONES.some(([z]) => z === e.timezone) ? ZONES : [...ZONES, [e.timezone, tzCity(e.timezone)]];
  return `<form class="card sx-prof" id="prof" novalidate><div class="sx-photo">${face(e)}<div><label class="btn btn--sm btn--outline" for="ph">${e.photo ? 'Changer la photo' : 'Ajouter une photo'}</label><input type="file" id="ph" accept="image/*" class="sr-only">${e.photo ? '<button type="button" class="cx-btn is-danger" id="ph-del">Retirer</button>' : ''}<small>Visage bien visible, fond simple.</small></div></div>
    ${S.manager ? `<div class="pf-field"><label for="p-title">Titre affiché</label><input id="p-title" maxlength="80" value="${esc(e.title)}"></div>` : ''}
    <div class="pf-field"><label for="p-bio">Présentation</label><textarea id="p-bio" rows="4" maxlength="600" placeholder="Expérience, façon de travailler, langues parlées…">${esc(e.bio)}</textarea></div>
    <div class="pf-field"><label for="p-url">Lien de visio</label><input id="p-url" type="url" inputmode="url" placeholder="https://meet.google.com/…" value="${esc(e.meeting_url)}"><small class="note-small">Google Meet, Zoom ou Teams. Visible seulement par les élèves qui ont réservé.</small></div>
    <div class="pf-field"><label for="p-tz">Fuseau horaire</label><select id="p-tz" class="cx-select">${Z.map(([z, l]) => `<option value="${esc(z)}"${z === e.timezone ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    ${S.manager ? `<div class="pf-field"><label for="p-mail">Adresse e-mail de l’examinateur</label><input id="p-mail" type="email" placeholder="prenom@gmail.com" value="${esc(e.email)}"><small class="note-small">${e.connected ? 'Il s’est déjà connecté.' : 'Elle lui donne accès à ses séances, ses horaires et sa fiche, rien d’autre.'}</small></div>
    <label class="pf-switch"><input type="checkbox" id="p-on"${e.active ? ' checked' : ''}><span>Visible sur le site et ouvert aux réservations</span></label>` : ''}
    <p class="lt-error" id="p-err" hidden role="alert"></p><div class="sx__act"><button type="submit" class="btn btn--blue">Enregistrer la fiche</button></div></form>
    ${shareMail && shareMail === e.email ? (() => { const link = new URL('admin.html#seances', location.href).href, m = `Bonjour ${e.name}, votre espace examinateur TCF Club est prêt. Connectez-vous avec l’adresse ${e.email} (Google ou code reçu par e-mail) ici : ${link}. Ajoutez vos horaires et votre lien de visio.`; return `<div class="card share" style="margin-top:14px"><h2>Prévenez ${esc(e.name)}</h2><p class="share__msg">${esc(m)}</p><div class="plan-row__actions"><button type="button" class="btn btn--sm" id="cp">Copier le message</button><a class="btn btn--sm btn--outline" href="https://wa.me/?text=${encodeURIComponent(m)}" target="_blank" rel="noopener">Envoyer sur WhatsApp</a></div></div>`; })() : ''}`;
}

/* ---------------- Rendu ---------------- */
function draw() {
  const box = document.getElementById('sx'); if (!box) return;
  if (tab !== 'agenda' && !who) who = S.me || S.examiners[0]?.id || '';
  box.innerHTML = `<div class="page-head"><span class="eyebrow-sm">Examens blancs en visio</span><h1>Séances</h1><p>${S.manager ? 'Les réservations, les horaires et la fiche de chaque examinateur.' : 'Vos réservations, vos horaires et votre fiche.'} Heure de ${esc(tzCity(TZ))}.</p></div>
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
    e.preventDefault(); const v = (q) => $(q).value.trim(), p = { bio: v('#p-bio'), meeting_url: v('#p-url'), timezone: v('#p-tz') }, old = ex(who).email || '';
    if (S.manager) { Object.assign(p, { title: v('#p-title') || 'Examinateur d’expression orale', active: $('#p-on').checked }); const m = v('#p-mail').toLowerCase(); if (m !== old) p.email = m; }
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true;
    try { if (p.email) shareMail = p.email; await save(p, 'Fiche enregistrée.'); } catch (x) { shareMail = ''; btn.disabled = false; perr(x); }
  });
  on('#cp', async (b) => { try { await navigator.clipboard.writeText(box.querySelector('.share__msg').textContent); b.textContent = 'Copié ✓'; } catch (e) { /* copie refusée */ } });
}
export const seancesView = () => '<div id="sx"></div>';
export function mountSeances(c) { ctx = c; draw(); }
