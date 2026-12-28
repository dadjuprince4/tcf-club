import { getLang } from '../i18n.js';
import { autoTour, helpButton } from './tour.js';
const EN = getLang() === 'en';
/* ==========================================================================
   Lecteur de série : mode entraînement / mode examen
   URL : test.html?serie=co-1&mode=entrainement|examen
   ========================================================================== */
import { injectIcons, icon } from './icons.js';
import { loadSeries } from './series/index.js';
import { getProgress, setProgress, clearProgress, addAttempt, setLast, markMistake } from './store.js';
import { boot } from './session.js';
import { scoreSeries, nclcFor, nclcLabel, POINTS } from './scoring.js';
import { liveMarkup, attachLive } from './live-transcript.js';
import { logActivity } from './engage.js';
import * as Say from './read-aloud.js';

/* Règle à valider avec l'équipe : true = comme la maquette (« 0 retour » : une
   question validée est fermée) ; false = navigation libre + questions à revoir. */
const EXAM_STRICT = false;

injectIcons();
const root = document.getElementById('pl');
const params = new URLSearchParams(location.search);
const serieId = params.get('serie') || 'co-1';
const S = { mode: params.get('mode') === 'examen' ? 'examen' : 'entrainement', i: 0, answers: {}, flags: new Set(), played: {}, remaining: 0, timer: null, started: 0, review: null };
const LETTERS = ['A', 'B', 'C', 'D'];

/* ---- Lecture à voix haute (compréhension écrite, entraînement uniquement) ---- */
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" fill="currentColor" stroke="none"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/></svg>';
const canSay = () => Say.SUPPORTED && series.skill === 'ce' && isTraining();
const sayLabel = (what, on) => (on ? (EN ? 'Stop' : 'Arrêter') : EN ? { doc: 'Listen to the text', q: 'Listen to the question', o: 'Listen to this answer' }[what] : { doc: 'Écouter le texte', q: 'Écouter la question', o: 'Écouter cette réponse' }[what]);
function sayBtn(id, what, cls = '') {
  return `<button type="button" class="say-btn ${cls}" data-say="${id}" aria-label="${sayLabel(what, false)}" title="${sayLabel(what, false)}" data-noi18n>${SPEAKER}${what === 'doc' ? `<span>${sayLabel('doc', false)}</span>` : ''}</button>`;
}
function sayTools() {
  if (!canSay()) return '';
  const slow = Say.getRate() < 1;
  return `<div class="say-tools" data-noi18n>${sayBtn('doc', 'doc', 'say-btn--doc')}<button type="button" class="say-rate" data-say-rate aria-pressed="${slow}">${EN ? 'Slow' : 'Lent'}</button></div>`;
}
function paintSay() {
  document.querySelectorAll('[data-say]').forEach((b) => {
    const id = b.dataset.say, on = Say.isSpeaking(id), what = id === 'doc' ? 'doc' : id === 'q' ? 'q' : 'o';
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-label', sayLabel(what, on)); b.title = sayLabel(what, on);
    b.innerHTML = (on ? STOP_ICON : SPEAKER) + (what === 'doc' ? `<span>${sayLabel('doc', on)}</span>` : '');
  });
}
function docHTML(q) {
  const reveal = isTraining() && (S.answers[S.i] !== undefined || !!S.review);
  return reveal ? mark(q.text, q.highlight) : esc(q.text);
}
function sayDoc(q) {
  const el = document.getElementById('q-doc-text');
  const parts = [], html = [];
  String(q.text || '').split(/\n+/).forEach((ln) => {
    html.push(Say.sentences(ln).map((s) => `<span class="say-s" data-s="${parts.push(s) - 1}">${esc(s)}</span>`).join(' '));
  });
  if (q.title) parts.unshift(q.title);
  const off = q.title ? 1 : 0;
  el.innerHTML = html.join('\n');
  Say.speak('doc', parts, {
    onPart: (k) => { el.querySelectorAll('.say-s').forEach((s) => s.classList.toggle('is-reading', Number(s.dataset.s) === k - off)); },
    onStop: () => { const d = document.getElementById('q-doc-text'); if (d && Q[S.i] === q) d.innerHTML = docHTML(q); paintSay(); }
  });
  paintSay();
}
function onSayClick(e) {
  const r = e.target.closest('[data-say-rate]');
  if (r) {
    Say.setRate(Say.getRate() < 1 ? 1 : 0.8);
    r.setAttribute('aria-pressed', String(Say.getRate() < 1));
    if (Say.isSpeaking('doc')) sayDoc(Q[S.i]);
    return;
  }
  const b = e.target.closest('[data-say]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const id = b.dataset.say, q = Q[S.i];
  if (Say.isSpeaking(id)) { Say.stop(); return; }
  if (id === 'doc') return sayDoc(q);
  const text = id === 'q' ? (q.prompt || DEFAULT_PROMPT) : (q.options[Number(id.slice(1))] || '');
  Say.speak(id, Say.sentences(text).length ? Say.sentences(text) : [text], { onStop: paintSay });
  paintSay();
}
Say.onVoices((ok) => document.documentElement.classList.toggle('no-say', !ok));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mark = (text, hl) => {
  const t = esc(text);
  return hl && t.includes(esc(hl)) ? t.replace(esc(hl), `<mark>${esc(hl)}</mark>`) : t;
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let series, Q, back;

(async function start() {
  await boot();
  series = await loadSeries(serieId);
  back = `tests.html?skill=${serieId.split('-')[0] === 'ce' ? 'ce' : 'co'}`;
  if (!series) {
    root.innerHTML = `<div class="screen"><div class="empty"><h1>Série à venir</h1><p>Le contenu de cette série n’est pas encore en ligne.</p><a class="btn btn--blue" href="${back}">Retour aux séries</a></div></div>`;
    return;
  }
  Q = series.questions;
  document.title = `${series.title} · ${S.mode === 'examen' ? 'Mode examen' : 'Mode entraînement'} | TCF Club`;
  if (S.mode === 'entrainement') {
    S.answers = getProgress(series.id);
    const firstOpen = Q.findIndex((_, i) => S.answers[i] === undefined);
    const asked = Number(params.get('q'));
    S.i = Number.isInteger(asked) && params.has('q') && asked >= 0 && asked < Q.length ? asked : (firstOpen === -1 ? 0 : firstOpen);
    layout();
  } else if (Q.some((q) => !hasKey(q))) {
    root.innerHTML = `${topBar(false)}<div class="screen"><div class="empty"><h1>Mode examen bientôt disponible</h1><p>Cette série n’est pas encore complète (audios et corrigés). Vous pouvez déjà vous entraîner.</p><a class="btn btn--blue" href="test.html?serie=${series.id}&mode=entrainement">Mode entraînement</a></div></div>`;
  } else {
    intro();
  }
})();

/* ---------- Écran d'introduction du mode examen ---------- */
function intro() {
  const co = series.skill === 'co';
  root.innerHTML = `${topBar(false)}
  <div class="screen fade-in">
    <span class="eyebrow-sm">${series.title}${series.demo ? ' · démo' : ''}</span>
    <h1>Vous passez la série dans les conditions du jour de l’examen.</h1>
    <p>Les questions vont du plus facile (A1) au plus difficile (C2). Le chronomètre démarre dès que vous cliquez sur « Commencer ».</p>
    <div class="rules">
      <div class="rule"><b>${Q.length}</b><span>questions à choix multiple, une seule bonne réponse</span></div>
      <div class="rule"><b>${series.minutes} min</b><span>chronométrées, le test se termine seul à 0:00</span></div>
      ${co ? '<div class="rule"><b>1 écoute</b><span>chaque document passe une seule fois</span></div>' : '<div class="rule"><b>A1 → C2</b><span>des textes de plus en plus longs</span></div>'}
      <div class="rule"><b>${EXAM_STRICT ? '0 retour' : 'À revoir'}</b><span>${EXAM_STRICT ? 'une question validée est fermée' : 'marquez les questions douteuses, la correction vient à la fin'}</span></div>
    </div>
    <div><button type="button" class="btn btn--lg" id="go">Commencer le test (${series.minutes} min) ${icon('arrow')}</button></div>
    <p class="note-small">${co ? 'Mettez votre casque et choisissez un endroit calme. ' : ''}Pas encore prêt ? <a href="test.html?serie=${series.id}&mode=entrainement">M’entraîner avec les explications</a>.</p>
  </div>`;
  document.getElementById('go').addEventListener('click', () => {
    S.remaining = series.minutes * 60;
    S.started = Date.now();
    layout();
    S.timer = setInterval(tickTimer, 1000);
  });
}

function tickTimer() {
  const now = Date.now();                                        // chrono en pause pendant la visite guidée
  if (document.documentElement.classList.contains('tour-open') && S.lastTick) S.started += now - S.lastTick;
  S.lastTick = now;
  S.remaining = Math.max(0, series.minutes * 60 - Math.floor((Date.now() - S.started) / 1000));
  const t = document.getElementById('timer');
  if (t) { t.querySelector('span').textContent = fmt(S.remaining); t.classList.toggle('is-low', S.remaining <= 60); }
  if (S.remaining === 0) finish();
}

/* ---------- Mise en page du lecteur ---------- */
function topBar(withQuestions = true) {
  const exam = S.mode === 'examen';
  return `<header class="pl-top${exam && withQuestions && !S.review ? ' is-exam' : ''}">
    <a class="pl-top__back" href="${back}" aria-label="Retour aux séries">${icon('arrow')}</a>
    <div class="pl-top__title"><strong>${series.title}</strong><span>${exam ? 'Mode examen' : 'Mode entraînement'}${series.demo ? ' · démo' : ''}</span></div>
    ${withQuestions ? `<button type="button" class="icon-btn qnav-toggle" id="qnav-toggle" aria-expanded="false" aria-controls="qnav">${icon('list')}<span id="q-count">${S.i + 1}/${Q.length}</span></button>` : ''}
    ${exam && withQuestions && !S.review ? `<span class="timer" id="timer" role="timer" aria-label="Temps restant">${icon('clock')}<span>${fmt(S.remaining)}</span></span><button type="button" class="icon-btn" id="end">Terminer</button>` : ''}
    ${withQuestions ? '<div class="pl-progress"><i id="pl-bar"></i></div>' : ''}
  </header>`;
}

function layout() {
  root.innerHTML = `${topBar()}
  <div class="pl-body">
    <aside class="qnav" id="qnav" aria-label="Liste des questions"></aside>
    <main class="pl-main" id="pl-main" tabindex="-1"></main>
  </div>
  <div class="pl-foot" id="pl-foot"></div>
  <dialog class="modal" id="confirm" aria-labelledby="confirm-t"></dialog>`;
  const nav = document.getElementById('qnav');
  const tg = document.getElementById('qnav-toggle');
  tg.addEventListener('click', () => { const open = !nav.classList.contains('is-open'); nav.classList.toggle('is-open', open); tg.setAttribute('aria-expanded', String(open)); });
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { go(Number(b.dataset.go)); nav.classList.remove('is-open'); tg.setAttribute('aria-expanded', 'false'); } });
  document.getElementById('end')?.addEventListener('click', confirmEnd);
  renderAll();
}

const isTraining = () => S.mode === 'entrainement' || S.review;
const answered = () => Object.keys(S.answers).length;

function renderNav() {
  const list = S.review ? S.review : Q.map((_, i) => i);
  document.getElementById('qnav').innerHTML = `<div class="qnav__head"><strong>${S.review ? 'Vos erreurs' : 'Questions'}</strong><span>${answered()}/${Q.length} répondues</span></div>
  <ol>${list.map((i) => {
    const q = Q[i], a = S.answers[i];
    let cls = '';
    if (a !== undefined) cls = isTraining() && hasKey(q) ? (a === q.answer ? 'is-right' : 'is-wrong') : 'is-answered';
    return `<li><button type="button" class="qbtn ${cls}" data-go="${i}"${i === S.i ? ' aria-current="true"' : ''}><span class="qbtn__state" aria-hidden="true"></span>Q${i + 1} <span class="lvl lvl--${q.level}">${q.level}</span>${S.flags.has(i) ? `<span class="qbtn__flag" aria-label="à revoir">${icon('flag').replace('<svg', '<svg width="14" height="14"')}</span>` : ''}</button></li>`;
  }).join('')}</ol>`;
  const c = document.getElementById('q-count'); if (c) c.textContent = `${S.i + 1}/${Q.length}`;
  const bar = document.getElementById('pl-bar'); if (bar) bar.style.setProperty('--v', `${(answered() / Q.length) * 100}%`);
}

const srcFor = (q) => (q.start != null && series.audio ? series.audio : q.audio);
const hasKey = (q) => q.answer !== null && q.answer !== undefined;
const DEFAULT_PROMPT = 'Écoutez le document et choisissez la bonne réponse.';

function docBlock(q, i, reveal) {
  if (series.skill === 'co') {
    const once = S.mode === 'examen' && !S.review;
    const used = once && S.played[i];
    return `<div class="q-doc">
      ${q.image ? `<figure class="q-img"><img src="${esc(q.image)}" alt="Image de la question ${i + 1}" loading="lazy"></figure>` : ''}
      <div class="player" id="player">
        <audio id="audio" preload="metadata" src="${esc(srcFor(q))}"></audio>
        <button type="button" class="player__btn" id="play" aria-label="Écouter le document"${used ? ' disabled' : ''}>
          <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>
          <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>
        </button>
        <div class="player__track"><span class="player__label">${used ? 'Écoute terminée' : once ? 'Une seule écoute, comme le jour de l’examen' : 'Document audio · réécoute libre'}</span>
          <input class="seek" id="seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Position de lecture"${once ? ' disabled' : ''}>
          <div class="player__time"><span id="cur">0:00</span><span id="dur">0:00</span></div></div>
      </div>
      <p class="audio-missing" id="audio-missing" hidden>Audio pas encore ajouté · emplacement prévu : <code>${esc(srcFor(q))}</code></p>
      ${isTraining() ? liveMarkup(q) : ''}
    </div>`;
  }
  return `<div class="q-doc"><div class="q-doc__head"><p class="q-doc__title">${esc(q.title || '')}</p>${sayTools()}</div><p class="q-doc__text" id="q-doc-text">${esc(q.text)}</p></div>`;
}

function explainBlock(q, i) {
  const a = S.answers[i];
  const ok = a === q.answer;
  const tr = S.live && document.getElementById('live') ? '<p class="note-small">Le passage qui donne la réponse est surligné en jaune dans la transcription.</p>' : series.skill === 'co' && q.transcript?.length ? `<div><h3>Transcription</h3><div class="transcript">${q.transcript.map((l) => `<p>${l.who ? `<b>${esc(l.who)} :</b> ` : ''}${mark(l.t, q.highlight)}${l.en ? `<span class="transcript__en" lang="en">${esc(l.en)}</span>` : ''}</p>`).join('')}</div><p class="note-small">Surligné en jaune : le passage qui donne la réponse.</p></div>` : '';
  return `<section class="explain ${ok ? 'is-ok' : 'is-ko'}" aria-live="polite">
    <p class="explain__verdict">${ok ? '✓ Bonne réponse.' : a === undefined ? `Sans réponse. La bonne réponse est ${LETTERS[q.answer]}.` : `✗ Pas tout à fait. La bonne réponse est ${LETTERS[q.answer]}.`}</p>
    ${q.explanation ? `<div><h3>Pourquoi ?</h3><p data-noi18n>${esc(EN && q.explanation_en ? q.explanation_en : q.explanation)}</p></div>` : ''}
    ${tr}
    ${q.verified === true || series.verified === true ? '<p class="badge-ok">✓ Corrigé validé par un examinateur</p>' : '<p class="badge-wait">Corrigé en cours de validation par l’équipe pédagogique.</p>'}
    ${q.vocab?.length ? `<div><h3>Mots importants</h3><ul class="vocab">${q.vocab.map(([w, m, e]) => `<li data-noi18n><b>${esc(w)}</b> : ${esc(EN && e ? e : m)}</li>`).join('')}</ul></div>` : ''}
  </section>`;
}

function optionsHTML(q, i) {
  const a = S.answers[i];
  const reveal = isTraining() && (a !== undefined || !!S.review) && hasKey(q);
  return q.options.map((o, k) => {
    let cls = '', m = '';
    if (!o) o = `Proposition ${LETTERS[k]}`;
    if (reveal) { if (k === q.answer) { cls = 'is-correct'; m = '✓'; } else if (k === a) { cls = 'is-wrong'; m = '✗'; } else cls = 'is-dim'; }
    else if (a === k) cls = 'is-picked';
    const locked = reveal || (S.mode === 'examen' && EXAM_STRICT && a !== undefined);
    const btn = `<button type="button" class="option ${cls}" data-opt="${k}"${locked ? ' disabled' : ''} aria-pressed="${a === k}"><span class="option__letter">${LETTERS[k]}</span><span class="option__text">${esc(o)}</span><span class="option__mark" aria-hidden="true">${m}</span></button>`;
    return canSay() && q.options[k] ? `<div class="opt-row">${btn}${sayBtn('o' + k, 'o', 'say-btn--opt')}</div>` : btn;
  }).join('');
}

/* Met à jour réponses + explication SANS recréer le document (l'audio continue) */
function renderAnswer() {
  const i = S.i, q = Q[i], a = S.answers[i];
  const reveal = isTraining() && (a !== undefined || !!S.review);
  const opts = document.getElementById('q-opts');
  opts.classList.toggle('options--letters', q.options.every((o) => !o));
  opts.innerHTML = optionsHTML(q, i);
  let ex = isTraining() ? '<p class="note-small">Choisissez une réponse pour voir la correction.</p>' : '';
  if (reveal) ex = hasKey(q) ? explainBlock(q, i) : `<section class="explain is-pending" aria-live="polite"><p class="explain__verdict">Votre réponse : ${a === undefined ? 'aucune' : LETTERS[a]}</p><p>Le corrigé de cette question n’est pas encore disponible. Vous pouvez changer de réponse ou passer à la suivante.</p></section>`;
  document.getElementById('q-explain').innerHTML = ex;
  if (reveal && hasKey(q) && S.live) S.live.reveal();
  if (series.skill === 'ce' && !Say.isSpeaking('doc')) document.getElementById('q-doc-text').innerHTML = reveal ? mark(q.text, q.highlight) : esc(q.text);
  if (canSay()) paintSay();
}

function renderMain() {
  Say.stop();
  const i = S.i, q = Q[i];
  const main = document.getElementById('pl-main');
  main.innerHTML = `
    <div class="q-meta"><span class="pill">Question ${i + 1} / ${Q.length}</span><span class="lvl lvl--${q.level}">${q.level}</span><span class="pill pill--blue">${esc(q.type)}</span><span class="note-small">${POINTS[q.level]} pts</span></div>
    ${docBlock(q, i, false)}
    <p class="q-text" id="q-text">${esc(q.prompt || DEFAULT_PROMPT)}${canSay() ? ' ' + sayBtn('q', 'q', 'say-btn--q') : ''}</p>
    <div class="options" id="q-opts" role="group" aria-labelledby="q-text"></div>
    <div id="q-explain"></div>`;
  if (!main.dataset.sayWired) { main.dataset.sayWired = '1'; main.addEventListener('click', onSayClick, true); }
  document.getElementById('q-opts').addEventListener('click', (e) => { const b = e.target.closest('[data-opt]'); if (b && !b.disabled) choose(Number(b.dataset.opt)); });
  S.live = null;
  if (series.skill === 'co') wireAudio(i);
  renderAnswer();
}

function renderFoot() {
  const last = S.review ? S.review.indexOf(S.i) === S.review.length - 1 : S.i === Q.length - 1;
  const first = S.review ? S.review.indexOf(S.i) === 0 : S.i === 0;
  const exam = S.mode === 'examen' && !S.review;
  let nextLabel = '<span class="wide-only">Question suivante</span><span class="narrow-only">Suivante</span>';
  if (last) nextLabel = S.review ? 'Retour au bilan' : exam ? 'Terminer le test' : 'Voir mon bilan';
  document.getElementById('pl-foot').innerHTML = `
    <button type="button" class="btn btn--prev" id="prev" aria-label="Question précédente"${first || (exam && EXAM_STRICT) ? ' disabled' : ''}><span class="wide-only">Précédente</span><span class="narrow-only" aria-hidden="true">←</span></button>
    ${exam ? `<button type="button" class="icon-btn flag-btn" id="flag" aria-pressed="${S.flags.has(S.i)}">${icon('flag')}<span class="wide-only">À revoir</span></button>` : ''}
    <button type="button" class="btn btn--blue" id="next">${nextLabel} ${icon('arrow')}</button>`;
  document.getElementById('prev').addEventListener('click', () => step(-1));
  document.getElementById('next').addEventListener('click', () => (last ? (S.review ? results() : exam ? confirmEnd() : summary()) : step(1)));
  document.getElementById('flag')?.addEventListener('click', () => { S.flags.has(S.i) ? S.flags.delete(S.i) : S.flags.add(S.i); renderNav(); renderFoot(); });
}

let toured = false;
function renderAll() {
  renderNav(); renderMain(); renderFoot();
  const tid = `${S.mode === 'examen' ? 'player-exam' : 'player-train'}-${series.skill}`;
  helpButton(tid);
  if (!toured && !S.review) { toured = true; autoTour(tid, 700); }
  if (!S.review && S.mode === 'entrainement') setLast({ id: series.id, skill: series.skill, title: series.title, mode: S.mode, i: S.i, total: Q.length });
}
function go(i) { S.i = i; renderAll(); document.getElementById('pl-main').focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }
function step(d) {
  if (S.review) { const k = S.review.indexOf(S.i) + d; if (S.review[k] !== undefined) go(S.review[k]); return; }
  const n = S.i + d; if (n >= 0 && n < Q.length) go(n);
}

function choose(k) {
  if (S.review) return;
  S.answers[S.i] = k;
  if (S.mode === 'entrainement') {
    setProgress(series.id, S.answers);
    if (!series.demo && hasKey(Q[S.i]) && k !== Q[S.i].answer) markMistake(series.id, S.i);
    const first = !S.counted?.has(S.i); (S.counted ??= new Set()).add(S.i);
    if (first) logActivity({ q: 1, xp: hasKey(Q[S.i]) && k === Q[S.i].answer ? Math.max(1, Math.round((POINTS[Q[S.i].level] || 3) / 3)) : 1, badge: Object.keys(S.answers).length === Q.length && !series.demo ? 'first_series' : null });
  }
  renderNav(); renderAnswer(); renderFoot();
}

/* ---------- Audio : lecteur maison, une écoute en mode examen ---------- */
function wireAudio(i) {
  const audio = document.getElementById('audio');
  const player = document.getElementById('player');
  const btn = document.getElementById('play');
  const seek = document.getElementById('seek');
  const cur = document.getElementById('cur'), dur = document.getElementById('dur');
  const once = S.mode === 'examen' && !S.review;
  /* Extrait d'un audio de série : de q.start à q.end (en secondes) */
  const q = Q[i], seg = q.start != null && series.audio;
  const a0 = seg ? q.start : 0;
  const a1 = () => (seg && q.end != null ? q.end : audio.duration);
  const rel = () => Math.max(0, audio.currentTime - a0);
  audio.addEventListener('loadedmetadata', () => { if (seg) audio.currentTime = a0; dur.textContent = fmt(a1() - a0); seek.max = a1() - a0; });
  audio.addEventListener('timeupdate', () => {
    if (seg && audio.currentTime >= a1()) { audio.pause(); audio.currentTime = a1(); audio.dispatchEvent(new Event('ended')); }
    cur.textContent = fmt(rel()); seek.value = rel(); seek.style.setProperty('--pct', `${(rel() / ((a1() - a0) || 1)) * 100}%`);
  });
  audio.addEventListener('play', () => { player.classList.add('is-playing'); if (once) { S.played[i] = true; btn.disabled = true; } });
  audio.addEventListener('pause', () => player.classList.remove('is-playing'));
  audio.addEventListener('ended', () => { player.classList.remove('is-playing'); if (once) player.querySelector('.player__label').textContent = 'Écoute terminée'; });
  audio.addEventListener('error', () => { document.getElementById('audio-missing').hidden = false; btn.disabled = true; });
  btn.addEventListener('click', () => { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); });
  seek.addEventListener('input', () => { audio.currentTime = a0 + Number(seek.value); });
  S.live = isTraining() ? attachLive(q, audio, { getRel: rel, getDur: () => (Number.isFinite(a1()) ? a1() - a0 : 0), seekTo: (t) => { audio.currentTime = a0 + t; } }) : null;
}

/* ---------- Fin : bilan d'entraînement / résultat d'examen ---------- */
function summary() {
  const keyed = Q.filter(hasKey).length;
  const good = Q.filter((q, i) => hasKey(q) && S.answers[i] === q.answer).length;
  root.innerHTML = `${topBar(false)}<div class="screen fade-in">
    <span class="eyebrow-sm">Bilan · mode entraînement</span>
    <h1>${keyed ? `${good} bonnes réponses sur ${keyed}` : `${answered()} réponses données sur ${Q.length}`}</h1>
    ${keyed < Q.length ? `<p class="note-small">${Q.length - keyed} question${Q.length - keyed > 1 ? 's' : ''} sans corrigé pour l’instant.</p>` : ''}
    <p>Prêt pour les vraies conditions ? ${series.minutes} minutes${series.skill === 'co' ? ', une seule écoute' : ''}, la correction à la fin, avec votre score sur 699 et votre NCLC estimé.</p>
    <div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn" href="test.html?serie=${series.id}&mode=examen">Passer en mode examen ${icon('arrow')}</a>
    <button type="button" class="btn btn--outline" id="reset">Effacer mes réponses</button></div></div>`;
  document.getElementById('reset').addEventListener('click', () => { clearProgress(series.id); S.answers = {}; S.i = 0; layout(); });
}

function confirmEnd() {
  const left = Q.length - answered();
  const d = document.getElementById('confirm');
  d.innerHTML = `<div class="modal__inner"><div class="modal__head"><h2 id="confirm-t">Terminer le test ?</h2>
    <p>${left ? `Il reste ${left} question${left > 1 ? 's' : ''} sans réponse. ` : ''}${S.flags.size ? `${S.flags.size} question${S.flags.size > 1 ? 's' : ''} marquée${S.flags.size > 1 ? 's' : ''} « à revoir ». ` : ''}Vous ne pourrez plus modifier vos réponses.</p></div>
    <button type="button" class="btn" id="yes">Voir mon résultat</button><button type="button" class="modal__close" data-close>Continuer le test</button></div>`;
  d.showModal ? d.showModal() : d.setAttribute('open', '');
  d.querySelector('#yes').addEventListener('click', () => { d.close(); finish(); });
  d.querySelector('[data-close]').addEventListener('click', () => d.close());
}

function finish() {
  if (S.finished) return;
  S.finished = true;
  clearInterval(S.timer);
  const r = scoreSeries(Q, S.answers);
  S.result = { ...r, used: Math.min(series.minutes * 60, Math.floor((Date.now() - S.started) / 1000)) };
  addAttempt({ skill: series.skill, serie: series.n, mode: 'examen', score: r.score, good: r.good, total: r.total });
  logActivity({ q: Object.keys(S.answers).length, xp: 50 + Math.round(r.score / 20), badge: series.demo ? null : 'first_exam', kind: 'exam' });
  if (!series.demo) { const wrong = Q.map((q, i) => i).filter((i) => hasKey(Q[i]) && S.answers[i] !== undefined && S.answers[i] !== Q[i].answer); if (wrong.length) markMistake(series.id, wrong); }
  setLast({ id: series.id, skill: series.skill, title: series.title, mode: 'examen', i: 0, total: Q.length, result: { score: r.score, good: r.good, total: r.total } });
  results();
}

function results() {
  S.review = null;
  const r = S.result, n = nclcFor(series.skill, r.score);
  const errs = Q.map((q, i) => i).filter((i) => S.answers[i] !== Q[i].answer);
  const byLvl = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => { const idx = Q.map((q, i) => i).filter((i) => Q[i].level === l); return idx.length ? `<span class="pill">${l} : ${idx.filter((i) => S.answers[i] === Q[i].answer).length}/${idx.length}</span>` : ''; }).join('');
  const then = params.get('then');
  const chain = then && /^c[oe]-\d+$/.test(then) ? `<div class="chain-card"><span class="eyebrow-sm">Répétition du jour J · étape 1 sur 2</span><h2>Prenez deux minutes, puis enchaînez.</h2><p>Le jour de l’examen, la compréhension écrite suit l’oral. Buvez un peu d’eau, respirez, et continuez dans les mêmes conditions.</p><a class="btn btn--blue" href="test.html?serie=${then}&amp;mode=examen&amp;rehearsal=1">Enchaîner : compréhension écrite (60 min) ${icon('arrow')}</a></div>` : params.get('rehearsal') ? `<div class="chain-card is-done"><span class="eyebrow-sm">Répétition du jour J terminée ✓</span><p>Vous avez tenu les deux épreuves d’affilée. Vos erreurs sont dans votre carnet, et votre jauge « Prêt pour l’examen » est à jour.</p><a class="btn btn--sm" href="tableau-de-bord.html">Voir ma jauge</a></div>` : '';
  root.innerHTML = `${topBar(false)}<div class="screen fade-in">
    ${chain}
    <div class="score-hero"><span>Votre score estimé · ${fmt(r.used)}</span><b>${r.score} <small>/ 699</small></b><p><strong>${nclcLabel(n)}</strong> estimé · ${r.good} bonnes réponses sur ${r.total}</p></div>
    <div class="q-meta">${byLvl}</div>
    <p class="note-small">Barème indicatif : une question difficile rapporte plus de points qu’une question facile (de 3 points en A1 à 33 points en C2). Équivalences NCLC d’IRCC pour le TCF Canada${series.demo ? ' · série de démonstration, ramenée sur 699' : ''}.</p>
    <section><div class="card__head"><h2>Vos erreurs (${errs.length})</h2></div>
    ${errs.length ? `<div class="errors">${errs.map((i) => `<div class="err"><span><b>Question ${i + 1}</b> · ${Q[i].level} · ${esc(Q[i].type)}</span><span>Votre réponse : ${S.answers[i] === undefined ? 'aucune' : LETTERS[S.answers[i]]} · Bonne réponse : <b>${LETTERS[Q[i].answer]}</b></span></div>`).join('')}</div>` : '<p>Aucune erreur. Bravo !</p>'}</section>
    <div style="display:flex;flex-wrap:wrap;gap:10px">${errs.length ? `<button type="button" class="btn" id="rev">Revoir mes erreurs avec les explications ${icon('arrow')}</button>` : ''}
    <a class="btn btn--outline" href="test.html?serie=${series.id}&mode=examen">Recommencer la série</a><a class="btn btn--outline" href="${back}">Retour aux séries</a></div></div>`;
  document.getElementById('rev')?.addEventListener('click', () => { S.review = errs; S.i = errs[0]; layout(); });
}
