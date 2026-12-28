import { pushCTA } from './notify.js';
import { autoTour, helpButton } from './tour.js';
/* ==========================================================================
   Mon profil : photo, identité, projet, rythme, préférences, sécurité
   Tout est enregistré dans le profil de l'élève (Supabase en mode réel).
   ========================================================================== */
import { initShell } from './shell.js';
import { icon } from './icons.js';
import { boot } from './session.js';
import { setProfile, getProfile } from './store.js';
import { uploadAvatar, removeAvatar, changeEmail, signOut, signOutEverywhere, lastSignIn, isEmail } from './auth.js';
import { LIVE } from './backend-config.js';
import { planById } from '../plans.js';

const session = await boot();
initShell(session);
const { user } = session;
let P = { ...getProfile() };
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const main = document.getElementById('main');

const COUNTRIES = ['Cameroun', 'Côte d’Ivoire', 'Sénégal', 'Maroc', 'Algérie', 'Tunisie', 'RD Congo', 'Gabon', 'Bénin', 'Togo', 'Burkina Faso', 'Mali', 'Guinée', 'Madagascar', 'Haïti', 'France', 'Belgique', 'Suisse', 'Liban', 'Canada', 'Autre pays'];
const LANGS = ['Français', 'Anglais', 'Arabe', 'Espagnol', 'Portugais', 'Lingala', 'Wolof', 'Ewondo', 'Bassa', 'Douala', 'Fulfulde', 'Swahili', 'Créole haïtien', 'Autre'];
const PROGRAMS = [['ee', 'Entrée express (résidence permanente)'], ['peq', 'Québec (PEQ, Arrima)'], ['pcp', 'Programme d’une province'], ['cit', 'Citoyenneté canadienne'], ['pt', 'Permis d’études ou de travail'], ['nsp', 'Je ne sais pas encore']];
const SKILLS = [['co', 'Compréhension orale'], ['ce', 'Compréhension écrite'], ['ee', 'Expression écrite'], ['eo', 'Expression orale']];
const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const ZONES = ['Africa/Douala', 'Africa/Abidjan', 'Africa/Dakar', 'Africa/Casablanca', 'Africa/Algiers', 'Africa/Tunis', 'Africa/Kinshasa', 'Africa/Lagos', 'Indian/Antananarivo', 'America/Port-au-Prince', 'Europe/Paris', 'Europe/Brussels', 'Asia/Beirut', 'America/Toronto', 'America/Montreal', 'America/Vancouver'];
if (!P.timezone) P.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Douala';
if (!P.notify) P.notify = { email: true, whatsapp: false };

/* Champs utiles comptés dans la jauge « profil complété » */
const FIELDS = [['photo', 'Photo'], ['firstName', 'Prénom'], ['lastName', 'Nom'], ['phone', 'WhatsApp'], ['country', 'Pays'], ['city', 'Ville'], ['nativeLang', 'Langue maternelle'], ['program', 'Programme'], ['examDate', 'Date d’examen'], ['hours', 'Heures par semaine'], ['why', 'Mon pourquoi']];
const filled = () => FIELDS.filter(([k]) => (Array.isArray(P[k]) ? P[k].length : String(P[k] ?? '').trim())).length;

function toast(msg, ok = true) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast ' + (ok ? 'is-ok' : 'is-ko'); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200);
}
const field = (id, label, input, hint = '') => `<div class="pf-field"><label for="${id}">${label}</label>${input}${hint ? `<p class="note-small">${hint}</p>` : ''}</div>`;
const select = (id, opts, val, ph = 'Choisir…') => `<select id="${id}" class="cx-select"><option value="">${ph}</option>${opts.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}"${val === v ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const chips = (name, opts, val) => `<div class="chips chips--wrap">${opts.map(([v, l]) => `<button type="button" class="chip" data-f="${name}" data-v="${esc(v)}" aria-pressed="${String(val) === String(v)}">${esc(l)}</button>`).join('')}</div>`;

function render() {
  const pct = Math.round((filled() / FIELDS.length) * 100);
  const missing = FIELDS.filter(([k]) => !(Array.isArray(P[k]) ? P[k].length : String(P[k] ?? '').trim())).map(([, l]) => l);
  const name = P.firstName || user.email;
  const plan = P.plan && planById(P.plan.id);
  main.innerHTML = `
  <div class="page-head fade-in"><span class="eyebrow-sm">Mon compte</span><h1>Mon profil</h1><p>Ces informations servent à personnaliser votre plan et à votre professeur pour mieux vous suivre.</p></div>

  <section class="card pf-hero fade-in" aria-label="Photo et avancement du profil">
    <div class="pf-photo">
      <span class="pf-avatar">${P.photo ? `<img src="${esc(P.photo)}" alt="Votre photo de profil">` : esc(name.slice(0, 1).toUpperCase())}</span>
      <div class="pf-photo__actions">
        <label class="btn btn--sm btn--blue pf-upload">${P.photo ? 'Changer la photo' : 'Ajouter une photo'}<input type="file" id="photo" accept="image/jpeg,image/png,image/webp" hidden></label>
        ${P.photo ? '<button type="button" class="cx-link" id="photo-del">Retirer</button>' : ''}
        <p class="note-small">JPG, PNG ou WebP. Recadrée en carré automatiquement.</p>
      </div>
    </div>
    <div class="pf-meter">
      <div class="lvl-row__top"><span>Profil complété</span><b>${pct} %</b></div>
      <div class="bar"><i style="--v:${pct}%"></i></div>
      <p class="note-small">${missing.length ? 'Il manque : ' + missing.slice(0, 4).join(', ') + (missing.length > 4 ? '…' : '') : 'Votre profil est complet. Merci !'}</p>
    </div>
  </section>

  <form id="pf" novalidate>
  <section class="card pf-sec fade-in" aria-labelledby="s1"><h2 id="s1">Identité et contact</h2>
    <div class="pf-grid">
      ${field('firstName', 'Prénom', `<input id="firstName" autocomplete="given-name" value="${esc(P.firstName)}" required>`)}
      ${field('lastName', 'Nom', `<input id="lastName" autocomplete="family-name" value="${esc(P.lastName)}">`)}
      ${field('email', 'Adresse e-mail', `<div class="pf-inline"><input id="email" type="email" value="${esc(user.email)}" readonly><button type="button" class="cx-link" id="email-edit">Modifier</button></div>`, user.provider === 'google' ? 'Connecté avec Google.' : 'Vérifiée par code.')}
      ${field('phone', 'Numéro WhatsApp', `<input id="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+237 6 XX XX XX XX" value="${esc(P.phone)}">`, 'Facultatif. Pour les rappels de cours et le suivi de votre professeur.')}
      ${field('nativeLang', 'Langue maternelle', select('nativeLang', LANGS, P.nativeLang))}
    </div>
  </section>

  <section class="card pf-sec fade-in" aria-labelledby="s2"><h2 id="s2">Localisation</h2>
    <div class="pf-grid">
      ${field('country', 'Pays de résidence', select('country', COUNTRIES, P.country))}
      ${field('city', 'Ville', `<input id="city" autocomplete="address-level2" value="${esc(P.city)}" placeholder="Ex. : Douala">`)}
      ${field('timezone', 'Fuseau horaire', select('timezone', ZONES.includes(P.timezone) ? ZONES : [P.timezone, ...ZONES], P.timezone), 'Vos cours et votre compte à rebours suivent ce fuseau.')}
    </div>
  </section>

  <section class="card pf-sec fade-in" aria-labelledby="s3"><h2 id="s3">Mon projet</h2>
    <div class="pf-field"><span class="pf-label">Programme visé</span>${select('program', PROGRAMS, P.program)}</div>
    <div class="pf-field"><span class="pf-label">Objectif</span>${chips('goal', [[5, 'NCLC 5'], [7, 'NCLC 7'], [9, 'NCLC 9']], P.goal)}</div>
    <div class="pf-grid">
      ${field('examDate', 'Date de l’examen', `<input id="examDate" type="date" value="${esc(P.examDate)}">`, 'Laissez vide si vous n’êtes pas encore inscrit.')}
      ${field('examTime', 'Heure', `<input id="examTime" type="time" value="${esc(P.examTime || '09:00')}">`)}
      ${field('examCenter', 'Centre d’examen', `<input id="examCenter" value="${esc(P.examCenter)}" placeholder="Ex. : Alliance française de Douala">`)}
    </div>
    <div class="pf-field"><span class="pf-label">Déjà passé le TCF ou le TEF ?</span>${chips('before', [['non', 'Non, jamais'], ['tcf', 'Oui, le TCF'], ['tef', 'Oui, le TEF']], P.before)}</div>
    <div class="pf-field"><span class="pf-label">Épreuve qui m’inquiète le plus</span>${chips('worry', SKILLS, P.worry)}</div>
  </section>

  <section class="card pf-sec fade-in" aria-labelledby="s4"><h2 id="s4">Mon rythme</h2>
    <div class="pf-field"><span class="pf-label">Heures par semaine</span>${chips('hours', ['2 à 4 h', '5 à 7 h', '8 à 10 h', 'Plus de 10 h'].map((v) => [v, v]), P.hours)}</div>
    <div class="pf-field"><span class="pf-label">Jours disponibles</span><div class="cx-days">${DAYS.map((d, i) => `<button type="button" class="chip" data-day="${i}" aria-pressed="${(P.days || []).includes(i)}">${d}</button>`).join('')}</div></div>
    <div class="pf-field"><span class="pf-label">Moment préféré</span>${chips('moment', [['matin', 'Le matin'], ['midi', 'Le midi'], ['soir', 'Le soir']], P.moment)}</div>
  </section>

  <section class="card pf-sec fade-in" aria-labelledby="s5"><h2 id="s5">Ma motivation et mes rappels</h2>
    ${field('why', 'Mon pourquoi', `<textarea id="why" rows="3" maxlength="240" placeholder="Ex. : rejoindre ma sœur à Montréal avec mes enfants">${esc(P.why)}</textarea>`, 'Affiché sur votre tableau de bord.')}
    <div class="pf-switches">
      <div class="push-slot" id="push-cta"></div>
      <label class="pf-switch"><input type="checkbox" id="n-rem"${P.notify.reminders !== false ? ' checked' : ''}><span>Un petit rappel par jour sur mon téléphone, seulement si je n’ai pas encore travaillé</span></label>
      <label class="pf-field pf-goal"><span class="pf-label">Objectif du jour</span><select id="n-goal">${[5, 10, 15, 20, 30].map((n) => `<option value="${n}"${(P.dailyGoal || 10) === n ? ' selected' : ''}>${n} questions</option>`).join('')}</select></label>
      <label class="pf-switch"><input type="checkbox" id="n-email"${P.notify.email ? ' checked' : ''}><span>Recevoir mes rappels et mon bilan de la semaine par e-mail</span></label>
      <label class="pf-switch"><input type="checkbox" id="n-wa"${P.notify.whatsapp ? ' checked' : ''}><span>Recevoir mes rappels de cours sur WhatsApp</span></label>
    </div>
  </section>

  <div class="pf-save"><button type="submit" class="btn btn--lg" id="save">Enregistrer mes informations</button></div>
  </form>

  <section class="card pf-sec fade-in" aria-labelledby="s6"><h2 id="s6">Ma formule</h2>
    ${plan ? `<p><b>${esc(plan.name)}</b> · ${esc(plan.price || '')} ${esc(plan.per)} · choisie le ${new Date(P.plan.chosenAt).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })}</p><p class="note-small">Statut : en attente de finalisation. Notre équipe vous contacte pour le paiement.</p>` : '<p>Vous n’avez pas encore choisi de formule.</p>'}
    <a class="btn btn--sm btn--outline" href="formule.html">${plan ? 'Changer de formule' : 'Choisir une formule'}</a>
  </section>

  <section class="card pf-sec fade-in" aria-labelledby="s7"><h2 id="s7">Connexion et sécurité</h2>
    <dl class="facts">
      <div><dt>Méthode</dt><dd>${user.provider === 'google' ? 'Compte Google' : 'E-mail et code de vérification'}</dd></div>
      <div><dt>Dernière connexion</dt><dd id="last-in">…</dd></div>
      <div><dt>Données</dt><dd>${LIVE ? 'Enregistrées sur nos serveurs sécurisés (Europe)' : 'Prototype : gardées dans ce navigateur'}</dd></div>
    </dl>
    <div class="pf-actions">
      <button type="button" class="btn btn--sm btn--outline" id="out">Se déconnecter</button>
      <button type="button" class="btn btn--sm btn--outline" id="out-all">Se déconnecter de tous les appareils</button>
    </div>
    <details class="pf-danger"><summary>Supprimer mon compte</summary>
      ${P.deletionRequestedAt ? `<p>Votre demande a été enregistrée le ${new Date(P.deletionRequestedAt).toLocaleDateString('fr-CA')}. L’équipe vous confirmera la suppression par e-mail.</p>`
        : '<p>Vos résultats, votre progression et votre profil seront effacés. Cette action ne peut pas être annulée.</p><button type="button" class="btn btn--sm pf-del" id="del">Demander la suppression</button>'}
    </details>
  </section>`;
  wire();
}

function readForm() {
  const v = (id) => document.getElementById(id)?.value ?? '';
  Object.assign(P, {
    firstName: v('firstName').trim(), lastName: v('lastName').trim(), phone: v('phone').trim(), nativeLang: v('nativeLang'),
    country: v('country'), city: v('city').trim(), timezone: v('timezone'), program: v('program'),
    examDate: v('examDate'), examTime: v('examTime') || '09:00', examCenter: v('examCenter').trim(), why: v('why').trim(),
    notify: { email: document.getElementById('n-email').checked, whatsapp: document.getElementById('n-wa').checked, reminders: document.getElementById('n-rem').checked },
    dailyGoal: Number(document.getElementById('n-goal').value) || 10
  });
  P.examStatus = P.examDate ? 'date' : 'none';
}

function wire() {
  pushCTA(document.getElementById("push-cta"));
  main.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
    readForm(); const f = b.dataset.f; P[f] = f === 'goal' ? Number(b.dataset.v) : b.dataset.v; render();
  }));
  main.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
    const d = Number(b.dataset.day); const days = P.days || [];
    P.days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
    b.setAttribute('aria-pressed', String(P.days.includes(d)));
  }));
  document.getElementById('pf').addEventListener('submit', (e) => {
    e.preventDefault(); readForm();
    if (!P.firstName) { toast('Le prénom est obligatoire.', false); document.getElementById('firstName').focus(); return; }
    if (P.phone && !/^\+?[\d\s.-]{8,18}$/.test(P.phone)) { toast('Vérifiez le numéro WhatsApp (ex. : +237 6 12 34 56 78).', false); return; }
    if (!(P.days || []).length) { toast('Choisissez au moins un jour disponible.', false); return; }
    P = setProfile(P); toast('Vos informations sont enregistrées.'); render();
  });
  document.getElementById('photo').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast('Image trop lourde (8 Mo maximum).', false); return; }
    toast('Envoi de la photo…');
    try { readForm(); P.photo = await uploadAvatar(user.uid, f); P = setProfile(P); toast('Photo enregistrée.'); render(); initShell({ user, profile: P }); }
    catch (x) { toast(x.message, false); }
  });
  document.getElementById('photo-del')?.addEventListener('click', async () => {
    await removeAvatar(user.uid); readForm(); P.photo = ''; P = setProfile(P); toast('Photo retirée.'); render(); initShell({ user, profile: P });
  });
  document.getElementById('email-edit').addEventListener('click', async () => {
    const next = prompt('Nouvelle adresse e-mail :', user.email);
    if (!next || next === user.email) return;
    if (!isEmail(next)) { toast('Adresse e-mail invalide.', false); return; }
    try { await changeEmail(next); toast('Un lien de confirmation a été envoyé aux deux adresses.'); }
    catch (x) { toast(x.message, false); }
  });
  document.getElementById('out').addEventListener('click', async () => { await signOut(); location.href = 'index.html'; });
  document.getElementById('out-all').addEventListener('click', async () => { await signOutEverywhere(); location.href = 'index.html'; });
  document.getElementById('del')?.addEventListener('click', () => {
    P = setProfile({ deletionRequestedAt: new Date().toISOString() }); toast('Demande de suppression enregistrée.'); render();
  });
  lastSignIn().then((d) => { const el = document.getElementById('last-in'); if (el) el.textContent = d ? new Date(d).toLocaleString('fr-CA', { dateStyle: 'long', timeStyle: 'short' }) : 'Cet appareil'; });
}

render();
helpButton('profil');
autoTour('profil');
