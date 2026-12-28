/* Tests de compréhension : courbe, grille des séries, choix du mode */
import { initShell, trendSVG } from './shell.js';
import { icon } from './icons.js';
import { SERIES_COUNT } from './data.js';
import { boot } from './session.js';
import { load, getProgress } from './store.js';
import { NCLC_MIN, nclcFor, nclcLabel } from './scoring.js';
import { hasContent, loadManifest } from './series/index.js';
import { autoTour, helpButton } from './tour.js';

const session = await boot();
initShell(session);
const LEARNER = session.profile;
const params = new URLSearchParams(location.search);
let skill = params.get('skill') === 'ce' ? 'ce' : 'co';
const NAMES = { co: 'Compréhension orale', ce: 'Compréhension écrite' };
const FORMAT = { co: { min: 35, extra: 'une seule écoute' }, ce: { min: 60, extra: 'textes de A1 à C2' } };
const main = document.getElementById('main');

let man = [];
async function render() {
  man = await loadManifest(skill);
  const all = [...load().attempts].filter((a) => a.skill === skill && a.mode === 'examen').sort((a, b) => a.date.localeCompare(b.date));
  const best = {};
  all.forEach((a) => { best[a.serie] = Math.max(best[a.serie] || 0, a.score); });
  const pts = all.slice(-5).map((a) => ({ score: a.score, label: `Série ${a.serie}`, short: `S${a.serie}` }));
  const last = all.at(-1);
  const goal = (NCLC_MIN[skill].find(([n]) => n === LEARNER.goal) || [])[1];

  /* Seules les séries jouables sont montrées : prêtes, commencées ou déjà faites */
  const playable = (n) => !!man.find((x) => x.n === n && x.ready);
  const shown = Array.from({ length: SERIES_COUNT }, (_, i) => i + 1).filter((n) => {
    const id = `${skill}-${n}`;
    return best[n] !== undefined || Object.keys(getProgress(id)).length || playable(n, id);
  });
  const cards = shown.map((n) => {
    const id = `${skill}-${n}`;
    const prog = Object.keys(getProgress(id)).length;
    const done = best[n] !== undefined;
    const state = done ? 'done' : prog ? 'progress' : 'todo';
    const status = { done: '<span class="pill pill--ok">Faite</span>', progress: '<span class="pill pill--amber">En cours</span>', todo: '<span class="pill pill--ok">Prête</span>' }[state];
    const sub = done ? `<b>${best[n]}</b> / 699 · ${nclcLabel(nclcFor(skill, best[n]))}` : prog ? `${prog} réponse${prog > 1 ? 's' : ''} en entraînement` : 'Prête à jouer';
    return `<button type="button" class="serie is-${state}" data-serie="${n}"><span class="serie__top"><span class="serie__n">Série ${n}</span>${status}</span><span class="serie__score">${sub}</span></button>`;
  }).join('');
  const soonCard = `<div class="serie is-empty" aria-hidden="true"><span class="serie__top"><span class="serie__n">Séries suivantes</span></span><span class="serie__score">En préparation</span></div>`;

  main.innerHTML = `
  <div class="page-head fade-in"><span class="eyebrow-sm">S’entraîner</span><h1>Tests de compréhension</h1><p>Choisissez une série, puis votre mode : entraînement avec explications, ou examen chronométré.</p></div>
  <div class="tests-head">
    <div class="seg" role="tablist" aria-label="Épreuve">
      <button type="button" role="tab" data-skill="co" aria-selected="${skill === 'co'}">Orale</button>
      <button type="button" role="tab" data-skill="ce" aria-selected="${skill === 'ce'}">Écrite</button>
    </div>
    <div class="legend"><span><i style="background:#CDEBD9"></i>Faite en examen</span><span><i style="background:#F3D6A2"></i>En cours</span></div>
  </div>
  <div class="dash-grid">
    <section class="card fade-in" style="--d:1" aria-labelledby="tr-t">
      <div class="card__head"><h2 id="tr-t">${NAMES[skill]} · vos 5 derniers examens</h2></div>
      ${trendSVG(pts, goal)}
    </section>
    <section class="card fade-in" style="--d:2" aria-labelledby="lr-t">
      <div class="card__head"><h2 id="lr-t">Dernier résultat</h2></div>
      ${last ? `<div class="last-result"><b>${last.score} <small>/ 699</small></b><span class="pill ${nclcFor(skill, last.score) >= LEARNER.goal ? 'pill--ok' : 'pill--amber'}">${nclcLabel(nclcFor(skill, last.score))} estimé${nclcFor(skill, last.score) >= LEARNER.goal ? ' · objectif atteint' : ''}</span><span class="note-small">Série ${last.serie}</span></div>` : '<p class="trend-empty">Aucun examen passé pour l’instant.</p>'}
    </section>
  </div>
  <section style="margin-top:16px" aria-labelledby="series-t">
    <div class="card__head"><h2 id="series-t">Séries disponibles · ${shown.length}</h2></div>
    <div class="series">${skill === 'co' ? `<button type="button" class="serie is-demo" data-serie="0"><span class="serie__top"><span class="serie__n">Démo</span><span class="pill pill--blue">Essayez</span></span><span class="serie__score">Transcription en direct FR / EN</span></button>` : ''}${cards}${soonCard}</div>
    <p class="tests-note">Ces tests sont des sujets d’entraînement écrits et enregistrés par l’équipe TCF Club. Les vrais sujets du TCF sont confidentiels.</p>
  </section>`;
}

/* Fenêtre « Comment voulez-vous vous entraîner ? » */
const examOk = (n) => { if (n === 0) return false; const m = man.find((x) => x.n === n); return !!(m && m.ready); };
const dlg = document.getElementById('mode-dialog');
function openModes(n) {
  const id = `${skill}-${n}`, f = FORMAT[skill];
  const url = (mode) => `test.html?serie=${id}&mode=${mode}`;
  dlg.innerHTML = `<div class="modal__inner">
    <div class="modal__head"><span class="eyebrow-sm">${NAMES[skill]} · ${n === 0 ? "Démo" : `Série ${n}`}</span><h2 id="mode-title">Comment voulez-vous vous entraîner ?</h2>
    ${hasContent(id) ? '' : '<p>Le contenu de cette série n’est pas encore en ligne.</p>'}</div>
    <a class="mode" href="${url('entrainement')}"><span class="mode__icon">${icon('book')}</span>
      <strong>Mode entraînement <span class="pill">Sans chrono</span></strong>
      <p>À votre rythme. Après chaque réponse : la bonne réponse, l’explication, ${skill === 'co' ? 'la transcription' : 'le passage clé'} et le vocabulaire.</p>
      <ul><li class="pill pill--ok">Correction immédiate</li><li class="pill">${skill === 'co' ? 'Réécoute libre' : 'Passage surligné'}</li></ul></a>
    ${examOk(n) ? `<a class="mode mode--exam" href="${url('examen')}"><span class="mode__icon">${icon('clock')}</span>
      <strong>Mode examen <span class="pill pill--red">${f.min} minutes</span></strong>
      <p>Comme le jour J : chronomètre, ${f.extra}, aucune correction avant la fin. Score sur 699 et NCLC estimé.</p>
      <ul><li class="pill">Compte à rebours</li><li class="pill">Questions à revoir</li></ul></a>` : `<div class="mode mode--exam is-off" aria-disabled="true"><span class="mode__icon">${icon('clock')}</span><strong>Mode examen <span class="pill">Bientôt</span></strong><p>Disponible dès que la série sera complète : ${f.min} minutes chronométrées, score sur 699 et NCLC estimé.</p></div>`}
    <button type="button" class="modal__close" data-close>Annuler</button></div>`;
  dlg.setAttribute('aria-labelledby', 'mode-title');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
}
dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });

main.addEventListener('click', (e) => {
  const s = e.target.closest('[data-skill]');
  if (s) { skill = s.dataset.skill; history.replaceState(null, '', `?skill=${skill}`); render(); return; }
  const c = e.target.closest('[data-serie]');
  if (c) openModes(Number(c.dataset.serie));
});
render().then(() => { helpButton('tests'); autoTour('tests'); });
