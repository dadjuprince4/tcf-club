/* ==========================================================================
   Test de niveau gratuit — parcours en 3 marches
   1. Profil (objectif NCLC + date d'examen), sans compte
   2. Test rapide (6 questions) → premier résultat « autour de B1 »
   3. Compte gratuit → suite du test → résultat complet, plan, cadeau
   Le compte est un PROTOTYPE (aucune donnée envoyée) : à brancher sur Supabase.
   Les étapes sont tracées dans window.dataLayer pour mesurer le tunnel.
   ========================================================================== */
import { FREE, MORE, LEVELS, NCLC_OF, HOURS_PER_NCLC_STEP, HOURS_PER_WEEK, estimate } from './level-test-data.js';
import { getUser } from './app/auth.js';
import { useUser, pull, getProfile, setProfile } from './app/store.js';

const USER = await getUser();
if (USER) { useUser(USER.uid); await pull(); }

const KEY = 'tcfclub.testniveau.v1';
const root = document.getElementById('lt');
const LETTERS = ['A', 'B', 'C', 'D'];
const ALL = [...FREE, ...MORE];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Mesure du tunnel (Google Analytics, Plausible… liront window.dataLayer) */
window.dataLayer = window.dataLayer || [];
const track = (event, data = {}) => window.dataLayer.push({ event: 'test_niveau_' + event, ...data });

/* ---------- État (gardé dans le navigateur, pour reprendre après un rechargement) ---------- */
const params = new URLSearchParams(location.search);
const fresh = { step: 'profile', goal: Number(params.get('objectif')) || 7, when: params.get('horizon') ? 'h' + params.get('horizon') : '', date: '', i: 0, answers: {}, account: false };
let S;
try { S = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { S = { ...fresh }; }
if (params.get('objectif')) { S.goal = fresh.goal; S.when = fresh.when || S.when; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ } };

function weeksLeft() {
  if (S.when === 'date' && S.date) return Math.max(0, Math.round((new Date(S.date) - new Date()) / (7 * 86400000)));
  if (S.when && S.when.startsWith('h')) return Math.round(Number(S.when.slice(1)) * 4.33);
  return null;
}

/* ---------- Barre d'étapes ---------- */
function steps(active) {
  const list = ['Votre objectif', 'Test rapide', 'Votre résultat'];
  document.getElementById('lt-steps').innerHTML = list.map((l, k) => `<li class="${k < active ? 'is-done' : k === active ? 'is-active' : ''}"${k === active ? ' aria-current="step"' : ''}><span>${k < active ? '✓' : k + 1}</span>${l}</li>`).join('');
}

function go(step) { S.step = step; save(); render(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }

/* ---------- 1. Profil ---------- */
function profile() {
  steps(0);
  const today = new Date().toISOString().slice(0, 10);
  root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="p-t">
    <span class="eyebrow-sm">Gratuit · sans inscription · 3 minutes</span>
    <h1 id="p-t">Où en êtes-vous pour le TCF Canada ?</h1>
    <p class="lt-lead">Deux réponses pour personnaliser votre résultat, puis 6 questions d’écoute et de lecture.</p>
    <fieldset class="lt-field"><legend>Votre objectif</legend>
      <div class="chips">${[[5, 'NCLC 5', 'environ B1'], [7, 'NCLC 7', 'environ B2'], [9, 'NCLC 9', 'environ C1']].map(([v, l, s]) => `<button type="button" class="chip chip--tall" data-goal="${v}" aria-pressed="${S.goal === v}"><b>${l}</b><small>${s}</small></button>`).join('')}</div>
      <p class="note-small">Pas sûr ? Le NCLC 7 est par exemple le minimum demandé aux travailleurs qualifiés (fédéral). Vérifiez le seuil de votre programme sur canada.ca.</p>
    </fieldset>
    <fieldset class="lt-field"><legend>Votre examen</legend>
      <div class="chips chips--wrap">
        ${[['h1', 'Dans 1 mois'], ['h3', 'Dans 3 mois'], ['h6', 'Dans 6 mois'], ['date', 'J’ai une date'], ['none', 'Pas encore inscrit']].map(([v, l]) => `<button type="button" class="chip" data-when="${v}" aria-pressed="${S.when === v}">${l}</button>`).join('')}
      </div>
      <label class="lt-date" ${S.when === 'date' ? '' : 'hidden'}>Date de l’examen <input type="date" id="exam-date" min="${today}" value="${esc(S.date)}"></label>
    </fieldset>
    <button type="button" class="btn btn--lg btn--block" id="start"${S.when ? '' : ' disabled'}>Commencer le test</button>
    <p class="note-small lt-center">Aucune carte bancaire. Aucun compte pour commencer.</p>
  </section>`;
  root.querySelectorAll('[data-goal]').forEach((b) => b.addEventListener('click', () => { S.goal = Number(b.dataset.goal); save(); profile(); }));
  root.querySelectorAll('[data-when]').forEach((b) => b.addEventListener('click', () => { S.when = b.dataset.when; save(); profile(); if (S.when === 'date') document.getElementById('exam-date').focus(); }));
  document.getElementById('exam-date').addEventListener('change', (e) => { S.date = e.target.value; save(); });
  document.getElementById('start').addEventListener('click', () => {
    if (S.when === 'date' && !S.date) { document.getElementById('exam-date').focus(); return; }
    track('profil', { objectif: S.goal, examen: S.when });
    S.i = 0; go('free');
  });
}

/* ---------- 2. Questions ---------- */
function quiz(list, offset, label) {
  const k = S.i, q = list[k], gi = offset + k, a = S.answers[gi];
  steps(1);
  const lettersOnly = q.options.every((o) => !o);
  root.innerHTML = `<section class="lt-card lt-quiz" aria-labelledby="q-t">
    <div class="lt-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${k}" aria-label="${label}"><i style="--v:${(k / list.length) * 100}%"></i></div>
    <div class="q-meta"><span class="pill">${label} · ${k + 1} / ${list.length}</span><span class="pill ${q.skill === 'co' ? 'pill--red' : 'pill--blue'}">${q.skill === 'co' ? 'Écoute' : 'Lecture'}</span></div>
    ${q.audio ? `<div class="player" id="player"><audio id="audio" preload="metadata" src="${q.audio}"></audio>
      <button type="button" class="player__btn" id="play" aria-label="Écouter le document"><svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg></button>
      <div class="player__track"><span class="player__label">Écoutez le document</span><input class="seek" id="seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Position de lecture"><div class="player__time"><span id="cur">0:00</span><span id="dur">0:00</span></div></div></div>`
      : `<div class="q-doc"><p class="q-doc__title">${esc(q.title)}</p><p class="q-doc__text">${esc(q.text)}</p></div>`}
    <p class="q-text" id="q-t">${esc(q.prompt)}</p>
    <div class="options${lettersOnly ? ' options--letters' : ''}" role="group" aria-labelledby="q-t">${q.options.map((o, j) => `<button type="button" class="option${a === j ? ' is-picked' : ''}" data-opt="${j}" aria-pressed="${a === j}"><span class="option__letter">${LETTERS[j]}</span><span class="option__text">${esc(o || 'Réponse ' + LETTERS[j])}</span></button>`).join('')}</div>
    <div class="lt-nav"><button type="button" class="btn btn--outline" id="prev"${k === 0 ? ' disabled' : ''}>Précédente</button><button type="button" class="btn btn--blue" id="next"${a === undefined ? ' disabled' : ''}>${k === list.length - 1 ? 'Voir mon résultat' : 'Suivante'}</button></div>
    <p class="note-small lt-center">La correction détaillée est dans votre espace, après le test.</p>
  </section>`;
  root.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
    S.answers[gi] = Number(b.dataset.opt); save();
    root.querySelectorAll('[data-opt]').forEach((x) => { const on = x === b; x.classList.toggle('is-picked', on); x.setAttribute('aria-pressed', String(on)); });
    document.getElementById('next').disabled = false;
  }));
  document.getElementById('prev').addEventListener('click', () => { S.i -= 1; save(); render(); });
  document.getElementById('next').addEventListener('click', () => {
    if (k < list.length - 1) { S.i += 1; save(); render(); return; }
    if (list === FREE) { track('test_rapide_fini', { estimation: estimate(FREE, S.answers) }); go('teaser'); }
    else { track('test_complet_fini'); go('result'); }
  });
  if (q.audio) wireAudio();
}

function wireAudio() {
  const audio = document.getElementById('audio'), player = document.getElementById('player');
  const seek = document.getElementById('seek'), cur = document.getElementById('cur'), dur = document.getElementById('dur');
  audio.addEventListener('loadedmetadata', () => { dur.textContent = fmt(audio.duration); seek.max = audio.duration; });
  audio.addEventListener('timeupdate', () => { cur.textContent = fmt(audio.currentTime); seek.value = audio.currentTime; seek.style.setProperty('--pct', `${(audio.currentTime / (audio.duration || 1)) * 100}%`); });
  audio.addEventListener('play', () => player.classList.add('is-playing'));
  audio.addEventListener('pause', () => player.classList.remove('is-playing'));
  document.getElementById('play').addEventListener('click', () => (audio.paused ? audio.play().catch(() => {}) : audio.pause()));
  seek.addEventListener('input', () => { audio.currentTime = Number(seek.value); });
}

/* ---------- Premier résultat (avant compte) ---------- */
function teaser() {
  steps(2);
  const lvl = estimate(FREE, S.answers);
  const good = FREE.filter((q, i) => S.answers[i] === q.answer).length;
  track('apercu_vu', { estimation: lvl });
  root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="t-t">
    <span class="eyebrow-sm">Votre premier résultat</span>
    <h1 id="t-t">${lvl === 'none' ? 'Vous débutez : on part des bases.' : `Vous semblez autour du niveau <span class="lt-level">${lvl}</span>`}</h1>
    <p class="lt-lead">${good} bonnes réponses sur ${FREE.length}. C’est une première estimation sur 6 questions : votre résultat complet est prêt dans votre espace.</p>
    <div class="locked" aria-label="Contenu réservé au compte gratuit">
      <div class="locked__grid" aria-hidden="true">
        <div class="lk"><small>Compréhension orale</small><b>B?</b></div>
        <div class="lk"><small>Compréhension écrite</small><b>B?</b></div>
        <div class="lk"><small>Écart avec NCLC ${S.goal}</small><b>? palier</b></div>
        <div class="lk"><small>Semaines nécessaires</small><b>?? sem.</b></div>
      </div>
      <div class="locked__over"><span class="locked__icon" aria-hidden="true">🔒</span><p>Votre niveau par épreuve, votre écart avec l’objectif et votre plan semaine par semaine</p></div>
    </div>
    <button type="button" class="btn btn--lg btn--block" id="unlock">Voir mon résultat complet, gratuitement</button>
    <p class="note-small lt-center">Création du compte en 10 secondes · sans carte bancaire</p>
  </section>`;
  document.getElementById('unlock').addEventListener('click', () => go('account'));
}

/* ---------- Compte gratuit : vraie connexion (Google ou e-mail vérifié) ---------- */
function account() {
  if (USER) { S.account = true; S.i = 0; save(); return go('more'); }
  steps(2);
  track('compte_vu');
  root.innerHTML = `<section class="lt-card lt-account fade-in" aria-labelledby="a-t">
    <span class="eyebrow-sm">Compte gratuit</span>
    <h1 id="a-t">Gardez votre résultat et finissez le test</h1>
    <ul class="lt-perks">
      <li>Votre niveau estimé en écoute et en lecture</li>
      <li>Le nombre de semaines qu’il vous faut avant l’examen</li>
      <li>La 1<sup>re</sup> semaine de votre plan, offerte</li>
      <li>Une correction d’écrit par notre professeur, offerte</li>
    </ul>
    <a class="btn btn--lg btn--block" href="connexion.html?next=test-niveau.html" id="go-account">Créer mon compte gratuit</a>
    <p class="note-small lt-center">Avec Google ou votre e-mail · 1 minute · sans carte bancaire. Vos réponses sont gardées.</p>
  </section>`;
  document.getElementById('go-account').addEventListener('click', () => track('vers_connexion'));
}

/* ---------- Résultat complet ---------- */
function result() {
  steps(3);
  const bySkill = (sk) => {
    const items = [], ans = {};
    ALL.forEach((q, i) => { if (q.skill !== sk) return; if (S.answers[i] !== undefined) ans[items.length] = S.answers[i]; items.push(q); });
    return estimate(items, ans);
  };
  const co = bySkill('co'), ce = bySkill('ce');
  const nco = NCLC_OF[co], nce = NCLC_OF[ce], now = Math.min(nco, nce);
  const gap = Math.max(0, S.goal - now);
  const need = Math.ceil((gap * HOURS_PER_NCLC_STEP) / HOURS_PER_WEEK);
  const left = weeksLeft();
  const weak = nco <= nce ? 'co' : 'ce';
  const pct = (l) => ((LEVELS.indexOf(l) + 1) / LEVELS.length) * 100;
  const lbl = (n) => (n >= 10 ? 'NCLC 10+' : n <= 3 ? 'NCLC < 4' : 'NCLC ' + n);
  let verdict, tone;
  if (!gap) { verdict = `Vous visez NCLC ${S.goal} et vous y êtes déjà, d’après ce test. Il reste à le confirmer en conditions réelles, avec l’écrit et l’oral.`; tone = 'ok'; }
  else if (left === null) { verdict = `Pour atteindre NCLC ${S.goal}, comptez environ <b>${need} semaines</b> à ${HOURS_PER_WEEK} h par semaine. Nous vous conseillons de réserver votre examen dans ${need + 2} semaines environ.`; tone = 'info'; }
  else if (need <= left) { verdict = `Il vous faut environ <b>${need} semaines</b> à ${HOURS_PER_WEEK} h par semaine, et il vous en reste <b>${left}</b>. C’est faisable, à condition de commencer maintenant.`; tone = 'ok'; }
  else { verdict = `Il vous faut environ <b>${need} semaines</b> à ${HOURS_PER_WEEK} h par semaine, mais il ne vous en reste que <b>${left}</b>. Il faudra un rythme plus soutenu, ou décaler votre date.`; tone = 'warn'; }
  const plan = weak === 'co'
    ? ['Écoute : 1 série en mode entraînement, avec la transcription en direct', 'Méthode : repérer la question avant d’écouter le document', 'Écrit : rédiger votre tâche 1 et l’envoyer pour correction']
    : ['Lecture : 1 série en mode entraînement, passage clé surligné', 'Méthode : lire la question d’abord, puis chercher l’indice', 'Écrit : rédiger votre tâche 1 et l’envoyer pour correction'];
  track('resultat_vu', { co, ce, objectif: S.goal, ecart: gap });
  S.levelResult = { co, ce, coNclc: nco, ceNclc: nce, nclc: now, date: new Date().toISOString() };
  save();
  if (USER && getProfile()) setProfile({ levelTest: S.levelResult });
  root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="r-t">
    <span class="eyebrow-sm">Votre résultat complet</span>
    <h1 id="r-t">Votre niveau estimé : <span class="lt-level">${lbl(now)}</span></h1>
    <div class="lt-skills">
      ${[['Compréhension orale', co, nco, 'red'], ['Compréhension écrite', ce, nce, 'blue']].map(([n, l, nc, c]) => `<div class="lt-skill"><div class="lt-skill__top"><span>${n}</span><b>${l === 'none' ? '< A1' : l} · ${lbl(nc)}</b></div><div class="bar bar--${c}"><i style="--v:${l === 'none' ? 4 : pct(l)}%"></i></div></div>`).join('')}
    </div>
    <div class="lt-verdict is-${tone}"><p>${verdict}</p></div>
    <div class="lt-plan"><h2>Votre 1<sup>re</sup> semaine, offerte</h2><ol>${plan.map((p) => `<li>${p}</li>`).join('')}</ol></div>
    <div class="lt-gift">
      <span class="lt-gift__tag">Offert</span>
      <h2>Une correction de votre écrit par Stéphane, professeur formé au TCF et au TEF</h2>
      <p>Rédigez la tâche 1 d’expression écrite (60 à 120 mots). Vous recevez sous 48 h une correction détaillée et une note sur 20, faite par un humain, pas par une machine.</p>
      <a class="btn btn--lg btn--block" href="tableau-de-bord.html#correction" data-cta="correction">Recevoir ma correction offerte</a>
      <a class="btn btn--block btn--ghost-light" href="tableau-de-bord.html" data-cta="espace">Ouvrir mon espace élève</a>
    </div>
    <div class="lt-next"><a class="btn btn--outline btn--block" href="index.html#formules" data-cta="formules">Voir les formules d’accompagnement</a></div>
    <p class="note-small">Estimation indicative sur ${ALL.length} questions d’écoute et de lecture : ce n’est pas un résultat officiel du TCF Canada. L’expression écrite et orale sont évaluées à part.</p>
    <button type="button" class="lt-restart" id="restart">Refaire le test</button>
  </section>`;
  root.querySelectorAll('[data-cta]').forEach((a) => a.addEventListener('click', () => track('clic_' + a.dataset.cta)));
  document.getElementById('restart').addEventListener('click', () => { S = { ...fresh, goal: S.goal, when: S.when, date: S.date }; go('profile'); });
}

function render() {
  if (S.step === 'free') return quiz(FREE, 0, 'Test rapide');
  if (S.step === 'teaser') return teaser();
  if (S.step === 'account') return S.account ? (S.step = 'more', render()) : account();
  if (S.step === 'more') return S.account ? quiz(MORE, FREE.length, 'Suite du test') : account();
  if (S.step === 'result') return result();
  return profile();
}

track('page_vue');
render();
