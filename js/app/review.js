/* ==========================================================================
   Carnet d'erreurs : les questions ratées reviennent toutes seules
   (3 jours, puis 7, puis 14). Trois bonnes réponses au bon moment = acquise.
   ========================================================================== */
import { initShell } from './shell.js';
import { icon } from './icons.js';
import { boot } from './session.js';
import { getReview, reviewDue, reviewAnswer, REVIEW_STEPS } from './store.js';
import { loadSeries } from './series/index.js';
import { getLang } from '../i18n.js';
import { logActivity } from './engage.js';
import { autoTour, helpButton } from './tour.js';

const session = await boot();
initShell(session);
const EN = getLang() === 'en';
const main = document.getElementById('main');
const LETTERS = ['A', 'B', 'C', 'D'];
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mark = (text, hl) => { const t = esc(text); return hl && t.includes(esc(hl)) ? t.replace(esc(hl), `<mark>${esc(hl)}</mark>`) : t; };
const NAMES = { co: 'Compréhension orale', ce: 'Compréhension écrite' };
const cache = {};
const getSeries = async (id) => (cache[id] ??= await loadSeries(id));
const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' });

let queue = [], pos = 0, stats = { ok: 0, ko: 0, mastered: 0 };

function header() {
  const { items, mastered } = getReview();
  const all = Object.values(items);
  const due = reviewDue().length;
  return `<section class="rv-head fade-in">
    <div><span class="eyebrow-sm">Révision intelligente</span>
    <h1>Carnet d’erreurs</h1>
    <p class="rv-lead">Chaque question ratée revient toute seule : 3 jours plus tard, puis 7, puis 14. Trois bonnes réponses au bon moment, et elle est acquise.</p></div>
    <div class="rv-stats">
      <div><b>${due}</b><span>à revoir aujourd’hui</span></div>
      <div><b>${all.length - due}</b><span>en attente</span></div>
      <div><b>${mastered}</b><span>acquises</span></div>
    </div>
  </section>`;
}

function home() {
  const due = reviewDue();
  const { items } = getReview();
  const next = Object.values(items).map((v) => v.due).sort()[0];
  main.innerHTML = header() + (due.length
    ? `<section class="card rv-start fade-in" style="--d:1"><div><h2>${due.length} question${due.length > 1 ? 's' : ''} à revoir</h2><p class="note-small">Environ ${Math.max(1, Math.round(due.length * 1.5))} minutes. Vos réponses font avancer chaque question vers « acquise ».</p></div>
       <button class="btn btn--blue" id="go" type="button">Commencer la révision ${icon('arrow')}</button></section>`
    : `<section class="card rv-empty fade-in" style="--d:1"><div class="rv-empty__ic">${icon('check')}</div>
       <h2>${Object.keys(items).length ? 'Rien à revoir aujourd’hui' : 'Votre carnet est vide'}</h2>
       <p>${Object.keys(items).length ? `Prochaine révision le <b>${esc(fmtDate(next))}</b>. Continuez vos séries en attendant.` : 'Les questions que vous ratez en entraînement ou en examen blanc arriveront ici automatiquement.'}</p>
       <a class="btn btn--sm" href="tests.html">Faire une série</a></section>`);
  document.getElementById('go')?.addEventListener('click', () => { queue = due; pos = 0; stats = { ok: 0, ko: 0, mastered: 0 }; show(); });
}

async function show() {
  if (pos >= queue.length) return done();
  const it = queue[pos];
  const sr = await getSeries(it.s);
  const q = sr?.questions?.[it.i];
  if (!q || q.answer == null) { reviewAnswer(it.k, true); pos++; return show(); }
  const co = sr.skill === 'co';
  const audio = co ? (q.start != null && sr.audio ? sr.audio : q.audio) : null;
  main.innerHTML = `<section class="rv-q fade-in" aria-labelledby="rv-p">
    <div class="rv-q__top"><span class="pill">${pos + 1} / ${queue.length}</span><span class="pill pill--blue">${NAMES[sr.skill]}</span><span class="pill">${esc(q.level)}</span><span class="rv-steps" aria-label="Étape ${it.step + 1} sur ${REVIEW_STEPS.length}">${REVIEW_STEPS.map((_, k) => `<i class="${k < it.step ? 'is-on' : ''}"></i>`).join('')}</span>
      <button class="rv-quit" id="quit" type="button">Quitter</button></div>
    <div class="q-doc">${co
      ? `${q.image ? `<figure class="q-img"><img src="${esc(q.image)}" alt="" loading="lazy"></figure>` : ''}<audio class="rv-audio" controls preload="metadata" src="${esc(audio)}"></audio>`
      : `<p class="q-doc__title">${esc(q.title || '')}</p><p class="q-doc__text" id="rv-text">${esc(q.text)}</p>`}</div>
    <p class="q-text" id="rv-p">${esc(q.prompt || 'Écoutez le document et choisissez la bonne réponse.')}</p>
    <div class="options" id="rv-opts" role="group" aria-labelledby="rv-p">${(q.options || ['', '', '', '']).map((o, k) => `<button type="button" class="option" data-k="${k}"><span class="option__letter">${LETTERS[k]}</span><span class="option__text">${esc(o || 'Réponse ' + LETTERS[k])}</span></button>`).join('')}</div>
    <div id="rv-fb"></div>
  </section>`;
  document.getElementById('quit').addEventListener('click', home);
  document.querySelectorAll('#rv-opts .option').forEach((b) => b.addEventListener('click', () => answer(it, sr, q, +b.dataset.k), { once: true }));
}

function answer(it, sr, q, k) {
  const ok = k === q.answer;
  document.querySelectorAll('#rv-opts .option').forEach((b) => {
    const n = +b.dataset.k; b.disabled = true;
    if (n === q.answer) b.classList.add('is-correct'); else if (n === k) b.classList.add('is-wrong'); else b.classList.add('is-dim');
  });
  const res = reviewAnswer(it.k, ok);
  if (ok) stats.ok++; else stats.ko++;
  if (res === 'mastered') stats.mastered++;
  logActivity({ q: 1, xp: res === 'mastered' ? 25 : ok ? 5 : 1, badge: getReview().mastered >= 10 ? 'mastered_10' : null, kind: 'review' });
  if (sr.skill === 'ce' && q.highlight) document.getElementById('rv-text').innerHTML = mark(q.text, q.highlight);
  const when = res === 'mastered' ? 'Question acquise ✓ Elle sort de votre carnet.' : ok ? `Bien ! Elle reviendra dans ${REVIEW_STEPS[res.step]} jours.` : `Elle reviendra dans ${REVIEW_STEPS[0]} jours.`;
  const ex = EN && q.explanation_en ? q.explanation_en : q.explanation;
  document.getElementById('rv-fb').innerHTML = `<div class="rv-fb ${ok ? 'is-ok' : 'is-ko'} fade-in">
    <p class="rv-fb__v">${ok ? '✓ Bonne réponse.' : `✗ Pas tout à fait. La bonne réponse est ${LETTERS[q.answer]}.`} <span>${when}</span></p>
    ${ex ? `<p class="rv-fb__ex" data-noi18n>${esc(ex)}</p>` : ''}
    <button class="btn btn--blue" id="next" type="button">${pos + 1 < queue.length ? 'Question suivante' : 'Voir mon bilan'} ${icon('arrow')}</button></div>`;
  document.getElementById('next').addEventListener('click', () => { pos++; show(); window.scrollTo({ top: 0 }); });
  document.getElementById('next').focus({ preventScroll: true });
}

function done() {
  main.innerHTML = header() + `<section class="card rv-done fade-in" style="--d:1">
    <h2>Révision terminée</h2>
    <div class="rv-sum"><div><b>${stats.ok}</b><span>bonnes réponses</span></div><div><b>${stats.ko}</b><span>à retravailler</span></div><div><b>${stats.mastered}</b><span>nouvelles acquises</span></div></div>
    <p class="note-small">Les questions ratées reviendront dans ${REVIEW_STEPS[0]} jours. Revenez demain : votre carnet vous attend.</p>
    <div class="rv-actions"><a class="btn btn--sm" href="tableau-de-bord.html">Tableau de bord</a><a class="btn btn--sm btn--outline" href="tests.html">Faire une série</a></div></section>`;
}

home();
helpButton('revision');
autoTour('revision');
