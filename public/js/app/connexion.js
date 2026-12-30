/* ==========================================================================
   Connexion / inscription + questions d'accueil
   ?next=page.html   page à rejoindre ensuite (tableau de bord par défaut)
   ?etape=profil     reprendre directement les questions (utilisateur connecté)
   ?modifier=1       modifier son profil depuis le tableau de bord
   ========================================================================== */
import { getUser, sendCode, verifyCode, signInWithGoogle, isEmail } from './auth.js';
import { useUser, pull, getProfile, setProfile } from './store.js';
import { LIVE } from './backend-config.js';

const root = document.getElementById('cx');
const params = new URLSearchParams(location.search);
/* L'hébergeur retire « .html » des adresses : on le remet pour revenir à la bonne page */
const next = (params.get('next') || 'tableau-de-bord.html').replace(/^\/+/, '').replace(/^([a-z0-9-]+)(?=\?|$)/i, '$1.html');
const safeNext = /^[a-z0-9-]+\.html(\?[^#]*)?$/i.test(next) ? next : 'tableau-de-bord.html';
const forTeam = safeNext.startsWith('admin.html');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
window.dataLayer = window.dataLayer || [];
const track = (e, d = {}) => window.dataLayer.push({ event: 'compte_' + e, ...d });

/* Pré-remplissage depuis le test de niveau, s'il a été fait dans ce navigateur */
let fromTest = {};
try { fromTest = JSON.parse(localStorage.getItem('tcfclub.testniveau.v1') || '{}'); } catch (e) { /* rien */ }

const steps = (n, labels) => {
  document.getElementById('lt-steps').innerHTML = labels.map((l, k) => `<li class="${k < n ? 'is-done' : k === n ? 'is-active' : ''}"${k === n ? ' aria-current="step"' : ''}><span>${k < n ? '✓' : k + 1}</span>${l}</li>`).join('');
};

/* ============================ 1. Connexion ============================ */
function signin(error = '') {
  steps(0, ['Connexion', 'Vérification', 'Votre profil']);
  const fromLt = next.startsWith('test-niveau');
  root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="c-t">
    <span class="eyebrow-sm">${forTeam ? 'Espace équipe' : fromLt ? 'Votre résultat vous attend' : 'Espace élève'}</span>
    <h1 id="c-t">${forTeam ? 'Connexion de l’équipe' : fromLt ? 'Créez votre compte gratuit' : 'Connexion ou inscription'}</h1>
    <p class="lt-lead">Un seul compte pour votre test, vos séries et votre plan. ${fromLt ? 'Votre résultat complet s’affiche juste après.' : 'Pas encore inscrit ? Le compte se crée automatiquement.'}</p>
    <button type="button" class="btn btn--lg btn--block btn--google" id="google"><svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/></svg>Continuer avec Google</button>
    <div id="google-demo" hidden>
      <form class="lt-form" id="gform" novalidate><label for="gmail">Prototype : adresse de votre compte Google</label><input id="gmail" type="email" autocomplete="email" placeholder="vous@gmail.com" required><button class="btn btn--block btn--outline" type="submit">Continuer</button></form>
    </div>
    <div class="lt-or"><span>ou avec votre e-mail</span></div>
    <form class="lt-form" id="mform" novalidate>
      <label for="mail">Adresse e-mail</label>
      <input id="mail" type="email" autocomplete="email" inputmode="email" placeholder="vous@exemple.com" required>
      <p class="lt-error" id="err" ${error ? '' : 'hidden'} role="alert">${esc(error)}</p>
      <button type="submit" class="btn btn--lg btn--block btn--blue" id="send">Recevoir mon code de connexion</button>
    </form>
    <p class="note-small lt-center">Pas de mot de passe à retenir : nous vous envoyons un code à 6 chiffres pour vérifier votre adresse.</p>
    <p class="note-small lt-center">En continuant, vous acceptez les <a href="a-venir.html?page=conditions">conditions</a> et la <a href="a-venir.html?page=confidentialite">politique de confidentialité</a>.</p>
    ${LIVE ? '' : '<p class="lt-proto">Prototype : la base de données n’est pas encore branchée. Votre compte et vos données restent dans ce navigateur.</p>'}
  </section>`;
  const err = (m) => { const e = document.getElementById('err'); e.textContent = m; e.hidden = !m; };
  document.getElementById('google').addEventListener('click', async () => {
    track('google');
    if (LIVE) { try { await signInWithGoogle(safeNext); } catch (e) { err(e.message); } return; }
    document.getElementById('google-demo').hidden = false; document.getElementById('gmail').focus();
  });
  document.getElementById('gform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = document.getElementById('gmail').value;
    if (!isEmail(v)) { err('Entrez l’adresse de votre compte Google.'); return; }
    const u = await signInWithGoogle(safeNext, v); signedIn(u);
  });
  document.getElementById('mform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('mail').value.trim();
    if (!isEmail(email)) { err('Entrez une adresse e-mail valide, par exemple prenom@gmail.com.'); return; }
    const btn = document.getElementById('send'); btn.disabled = true; btn.textContent = 'Envoi du code…';
    try { const r = await sendCode(email); track('code_envoye'); code(email, r.demoCode); }
    catch (x) { btn.disabled = false; btn.textContent = 'Recevoir mon code de connexion'; err('Envoi impossible pour le moment. Réessayez dans un instant.'); }
  });
}

/* ============================ 2. Code ============================ */
function code(email, demoCode) {
  steps(1, ['Connexion', 'Vérification', 'Votre profil']);
  root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="v-t">
    <span class="eyebrow-sm">Vérification</span>
    <h1 id="v-t">Entrez le code reçu par e-mail</h1>
    <p class="lt-lead">Nous avons envoyé un code à 6 chiffres à <b>${esc(email)}</b>. Il est valable ${LIVE ? '1 heure' : '10 minutes'}.</p>
    ${demoCode ? `<p class="lt-proto">Prototype : en production, ce code arrive par e-mail. Votre code : <b class="cx-demo-code">${demoCode}</b></p>` : ''}
    <form class="lt-form" id="cform" novalidate>
      <label for="otp">Code de vérification</label>
      <input id="otp" class="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="••••••" required>
      <p class="lt-error" id="err" hidden role="alert"></p>
      <button type="submit" class="btn btn--lg btn--block btn--blue" id="ok">Vérifier et continuer</button>
    </form>
    <div class="cx-links"><button type="button" class="cx-link" id="resend" disabled>Renvoyer le code (30 s)</button><button type="button" class="cx-link" id="change">Changer d’adresse</button></div>
    <p class="note-small lt-center">Rien reçu ? Regardez dans vos courriers indésirables.</p>
  </section>`;
  const input = document.getElementById('otp');
  input.focus();
  input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); if (input.value.length === 6) document.getElementById('cform').requestSubmit(); });
  const err = (m) => { const e = document.getElementById('err'); e.textContent = m; e.hidden = !m; };
  document.getElementById('cform').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (input.value.length !== 6) { err('Le code contient 6 chiffres.'); return; }
    try { const u = await verifyCode(email, input.value); track('email_verifie'); signedIn(u); }
    catch (x) { err(x.message); input.select(); }
  });
  let t = 30; const rs = document.getElementById('resend');
  const timer = setInterval(() => { t -= 1; rs.textContent = t > 0 ? `Renvoyer le code (${t} s)` : 'Renvoyer le code'; if (t <= 0) { rs.disabled = false; clearInterval(timer); } }, 1000);
  rs.addEventListener('click', async () => { const r = await sendCode(email); code(email, r.demoCode); });
  document.getElementById('change').addEventListener('click', () => signin());
}

/* ============================ 3. Questions d'accueil ============================ */
async function signedIn(user) {
  useUser(user.uid);
  /* Membres de l'équipe : pas de questions d'élève, accès direct à l'espace équipe */
  if (safeNext.startsWith('admin.html')) { location.replace(safeNext); return; }
  await pull();
  const p = getProfile();
  if (p && p.done && !params.get('modifier')) { location.replace(safeNext); return; }
  profile(user);
}

const COUNTRIES = ['Cameroun', 'Côte d’Ivoire', 'Sénégal', 'Maroc', 'Algérie', 'Tunisie', 'RD Congo', 'Gabon', 'Bénin', 'Togo', 'Burkina Faso', 'Mali', 'Guinée', 'Madagascar', 'Haïti', 'France', 'Belgique', 'Suisse', 'Liban', 'Canada', 'Autre pays'];
const PROGRAMS = [['ee', 'Entrée express (résidence permanente)'], ['peq', 'Québec (PEQ, Arrima)'], ['pcp', 'Programme d’une province'], ['cit', 'Citoyenneté canadienne'], ['pt', 'Permis d’études ou de travail'], ['nsp', 'Je ne sais pas encore']];
const SKILLS = [['co', 'Compréhension orale'], ['ce', 'Compréhension écrite'], ['ee', 'Expression écrite'], ['eo', 'Expression orale']];
const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function profile(user) {
  const old = getProfile() || {};
  const ltWhen = fromTest.when || '';
  const P = {
    firstName: old.firstName || '', country: old.country || '', program: old.program || '',
    goal: old.goal || fromTest.goal || 7,
    examStatus: old.examStatus || (ltWhen === 'date' ? 'date' : ltWhen === 'none' ? 'none' : ltWhen ? 'horizon' : ''),
    examDate: old.examDate || (ltWhen === 'date' ? fromTest.date : ltWhen.startsWith('h') ? new Date(Date.now() + Number(ltWhen.slice(1)) * 30.4 * 86400000).toISOString().slice(0, 10) : ''),
    examTime: old.examTime || '09:00',
    hours: old.hours || '', days: old.days || [], moment: old.moment || '',
    worry: old.worry || '', before: old.before || '', why: old.why || '',
    email: user.email, provider: user.provider
  };
  let step = 0;
  const LABELS = ['Vous', 'Votre projet', 'Votre rythme', 'Ce qui compte'];

  function view() {
    steps(step, LABELS);
    const chip = (name, v, l, on) => `<button type="button" class="chip" data-f="${name}" data-v="${esc(v)}" aria-pressed="${on}">${l}</button>`;
    const body = [
      `<h1 id="o-t">Bienvenue ! Comment vous appelez-vous ?</h1>
       <p class="lt-lead">Votre professeur vous appellera par votre prénom.</p>
       <div class="lt-form"><label for="fn">Prénom</label><input id="fn" autocomplete="given-name" value="${esc(P.firstName)}" placeholder="Votre prénom" required></div>
       <div class="lt-form"><label for="ct">Pays où vous vivez</label><select id="ct" class="cx-select"><option value="">Choisir…</option>${COUNTRIES.map((c) => `<option${P.country === c ? ' selected' : ''}>${c}</option>`).join('')}</select>
       <p class="note-small">Il sert à caler vos cours et votre compte à rebours sur votre fuseau horaire.</p></div>`,
      `<h1 id="o-t">Votre projet au Canada</h1>
       <fieldset class="lt-field"><legend>Pour quel programme passez-vous le TCF ?</legend><div class="cx-list">${PROGRAMS.map(([v, l]) => chip('program', v, l, P.program === v)).join('')}</div></fieldset>
       <fieldset class="lt-field"><legend>Votre objectif</legend><div class="chips">${[5, 7, 9].map((v) => `<button type="button" class="chip chip--tall" data-f="goal" data-v="${v}" aria-pressed="${P.goal === v}"><b>NCLC ${v}</b><small>${{ 5: 'environ B1', 7: 'environ B2', 9: 'environ C1' }[v]}</small></button>`).join('')}</div></fieldset>
       <fieldset class="lt-field"><legend>Votre examen</legend><div class="chips chips--wrap">${chip('examStatus', 'date', 'J’ai ma date', P.examStatus === 'date')}${chip('examStatus', 'horizon', 'Date approximative', P.examStatus === 'horizon')}${chip('examStatus', 'none', 'Pas encore inscrit', P.examStatus === 'none')}</div>
       <div class="cx-date" ${P.examStatus === 'date' || P.examStatus === 'horizon' ? '' : 'hidden'}><label class="lt-date">${P.examStatus === 'horizon' ? 'Vers le' : 'Le'} <input type="date" id="ed" min="${new Date().toISOString().slice(0, 10)}" value="${esc(P.examDate)}"></label>${P.examStatus === 'date' ? `<label class="lt-date">À <input type="time" id="et" value="${esc(P.examTime)}"></label>` : ''}</div>
       ${P.examStatus === 'none' ? '<p class="note-small">Pas de souci : votre plan vous proposera une date réaliste.</p>' : ''}</fieldset>`,
      `<h1 id="o-t">Votre rythme</h1>
       <fieldset class="lt-field"><legend>Combien d’heures par semaine pouvez-vous y consacrer ?</legend><div class="chips chips--wrap">${['2 à 4 h', '5 à 7 h', '8 à 10 h', 'Plus de 10 h'].map((v) => chip('hours', v, v, P.hours === v)).join('')}</div></fieldset>
       <fieldset class="lt-field"><legend>Quels jours ?</legend><div class="cx-days">${DAYS.map((d, i) => `<button type="button" class="chip" data-day="${i}" aria-pressed="${P.days.includes(i)}">${d}</button>`).join('')}</div></fieldset>
       <fieldset class="lt-field"><legend>Plutôt…</legend><div class="chips chips--wrap">${[['matin', 'Le matin'], ['midi', 'Le midi'], ['soir', 'Le soir']].map(([v, l]) => chip('moment', v, l, P.moment === v)).join('')}</div></fieldset>`,
      `<h1 id="o-t">Ce qui compte pour vous</h1>
       <fieldset class="lt-field"><legend>Quelle épreuve vous inquiète le plus ?</legend><div class="cx-list cx-list--2">${SKILLS.map(([v, l]) => chip('worry', v, l, P.worry === v)).join('')}</div></fieldset>
       <fieldset class="lt-field"><legend>Avez-vous déjà passé le TCF ou le TEF ?</legend><div class="chips chips--wrap">${[['non', 'Non, jamais'], ['tcf', 'Oui, le TCF'], ['tef', 'Oui, le TEF']].map(([v, l]) => chip('before', v, l, P.before === v)).join('')}</div></fieldset>
       <div class="lt-form"><label for="why">Pourquoi ce projet compte pour vous ? <span class="cx-opt">(facultatif)</span></label><textarea id="why" rows="3" maxlength="240" placeholder="Ex. : rejoindre ma sœur à Montréal avec mes enfants">${esc(P.why)}</textarea>
       <p class="note-small">Nous vous le rappellerons les jours où la motivation baisse.</p></div>`
    ][step];
    root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="o-t">
      <span class="eyebrow-sm">Étape ${step + 1} sur 4 · 1 minute en tout</span>
      ${body}
      <p class="lt-error" id="err" hidden role="alert"></p>
      <div class="lt-nav">${step ? '<button type="button" class="btn btn--outline" id="prev">Retour</button>' : '<span></span>'}<button type="button" class="btn btn--blue" id="nextb">${step === 3 ? 'Accéder à mon espace' : 'Continuer'}</button></div>
    </section>`;
    root.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
      const f = b.dataset.f; P[f] = f === 'goal' ? Number(b.dataset.v) : b.dataset.v;
      if (f === 'examStatus' && P.examStatus === 'none') P.examDate = '';
      read(); view();
    }));
    root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
      const d = Number(b.dataset.day); P.days = P.days.includes(d) ? P.days.filter((x) => x !== d) : [...P.days, d].sort();
      b.setAttribute('aria-pressed', String(P.days.includes(d)));
    }));
    document.getElementById('prev')?.addEventListener('click', () => { read(); step -= 1; view(); });
    document.getElementById('nextb').addEventListener('click', () => {
      read();
      const miss = [
        () => (!P.firstName.trim() ? 'Indiquez votre prénom.' : !P.country ? 'Choisissez votre pays.' : ''),
        () => (!P.program ? 'Choisissez votre programme.' : !P.examStatus ? 'Dites-nous où vous en êtes avec l’examen.' : (P.examStatus !== 'none' && !P.examDate) ? 'Choisissez la date de votre examen.' : ''),
        () => (!P.hours ? 'Choisissez votre nombre d’heures.' : !P.days.length ? 'Choisissez au moins un jour.' : ''),
        () => (!P.worry ? 'Choisissez l’épreuve qui vous inquiète le plus.' : !P.before ? 'Dites-nous si vous avez déjà passé l’examen.' : '')
      ][step]();
      const e = document.getElementById('err'); e.textContent = miss; e.hidden = !miss;
      if (miss) return;
      if (step < 3) { step += 1; view(); window.scrollTo({ top: 0 }); return; }
      const lt = fromTest.levelResult;
      setProfile({ ...P, firstName: P.firstName.trim(), why: P.why.trim(), done: true, createdAt: old.createdAt || new Date().toISOString(), ...(lt && !old.levelTest ? { levelTest: lt } : {}) });
      track('profil_complet', { programme: P.program, objectif: P.goal });
      location.replace(params.get('modifier') ? 'tableau-de-bord.html' : safeNext);
    });
  }
  function read() {
    const v = (id) => document.getElementById(id)?.value;
    if (step === 0) { P.firstName = v('fn') ?? P.firstName; P.country = v('ct') ?? P.country; }
    if (step === 1) { P.examDate = v('ed') ?? P.examDate; P.examTime = v('et') ?? P.examTime; }
    if (step === 3) P.why = v('why') ?? P.why;
  }
  view();
}

/* ============================ Démarrage ============================ */
(async () => {
  const user = await getUser();
  if (user) return signedIn(user);
  if (params.get('etape') === 'profil') { signin(); return; }
  signin();
})();
