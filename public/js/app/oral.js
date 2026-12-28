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
      'Vous voulez inscrire votre enfant à un club de sport. L’examinateur est le responsable du club. Posez-lui des questions : horaires, prix, matériel, encadrement.',
      'Vous cherchez un appartement à louer. L’examinateur est le propriétaire. Informez-vous sur le logement, le quartier, le loyer et les conditions.',
      'Vous souhaitez suivre un cours de cuisine. L’examinateur est l’organisateur. Posez des questions sur le programme, la durée, le prix et le niveau.',
      'Vous voulez acheter un vélo d’occasion. L’examinateur est le vendeur. Renseignez-vous sur l’état du vélo, son histoire et le prix.',
      'Vous arrivez dans une nouvelle entreprise. L’examinateur est un collègue. Posez-lui des questions sur l’équipe, les horaires et les habitudes.',
      'Vous voulez faire du bénévolat dans une association. L’examinateur en est le responsable. Informez-vous sur les missions, le temps demandé et la formation.'
    ] },
  3: { name: 'Tâche 3 · Point de vue', prep: 0, rec: 270, what: 'Vous donnez votre opinion sur un sujet et vous la défendez avec des arguments et des exemples.',
    subjects: [
      'Le télétravail devrait-il devenir la règle pour tous les métiers qui le permettent ? Donnez votre avis.',
      'Selon vous, les réseaux sociaux rapprochent-ils ou éloignent-ils les gens ? Justifiez.',
      'Faut-il interdire les voitures dans le centre des grandes villes ? Qu’en pensez-vous ?',
      'Apprendre une langue étrangère dès l’école primaire : bonne ou mauvaise idée ?',
      'Vaut-il mieux vivre en ville ou à la campagne pour élever des enfants ? Donnez votre point de vue.',
      'Les jeunes devraient-ils faire une année de service civique avant leurs études ? Défendez votre position.'
    ] }
};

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
  <section class="card fade-in" style="--d:4" aria-labelledby="or-m">
    <div class="card__head"><h2 id="or-m">Mes enregistrements</h2>${open ? `<span class="pill pill--amber">${open} en attente de correction</span>` : ''}</div>
    ${mine.filter((m) => m.kind === 'eo').length ? `<ul class="or-list">${mine.filter((m) => m.kind === 'eo').map(itemHTML).join('')}</ul>` : '<p class="trend-empty">Aucun enregistrement pour l’instant. Commencez par la tâche 1 : deux minutes suffisent.</p>'}
  </section>`;
  main.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => startTask(+b.dataset.task)));
  pushCTA(document.getElementById('push-cta'));
  wireList();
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
  S = { n, t, i, subject: t.subjects[i], phase: t.prep ? 'prep' : 'ready', left: t.prep || t.rec, rec: null, blob: null, duration: 0, timer: null, url: null };
  session_();
}

function session_() {
  const { t, n } = S;
  const total = S.phase === 'prep' ? t.prep : t.rec;
  const pct = S.phase === 'prep' || S.phase === 'rec' ? (1 - S.left / total) * 100 : S.phase === 'done' ? 100 : 0;
  main.innerHTML = `<section class="or-sess fade-in" aria-labelledby="or-t">
    <div class="or-sess__top"><button type="button" class="rv-quit" id="back">${icon('chevron')} Retour</button><span class="pill pill--blue">${esc(t.name)}</span></div>
    <div class="card or-subject"><span class="eyebrow-sm">Votre sujet</span><p id="or-t" data-noi18n>${esc(S.subject)}</p>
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
  document.getElementById('other')?.addEventListener('click', () => { clearInterval(S.timer); startTask(n, (S.i + 1) % t.subjects.length); });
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
