/* ==========================================================================
   Estimation du plan (hero) + Traducteur de score
   Les deux composants partagent l'état « objectif NCLC » : choisir NCLC 9 dans
   la bannière met aussi à jour le traducteur, et inversement.
   ========================================================================== */
import { NCLC, SCORE_MAX, HOURS, WEEKS } from './config.js';
import { t } from './strings.js';
import { resolveRoute } from './routes.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Anime un nombre jusqu'à `to` (instantané si animations réduites) */
function tween(el, to) {
  const from = Number(el.textContent) || 0;
  if (reduceMotion || from === to) { el.textContent = to; return; }
  const start = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - start) / 450);
    el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initPlan() {
  const state = { goal: 7, horizon: 3 };
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const planLink = document.querySelector('[data-plan-link]');

  function render() {
    const goal = NCLC[state.goal];
    const weeks = WEEKS[state.horizon];
    const hours = Math.ceil(HOURS[state.goal] / weeks);
    const paceKey = hours > 15 ? 'pace.intense' : hours > 8 ? 'pace.steady' : 'pace.easy';

    $$('[data-goal]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.goal) === state.goal)));
    $$('[data-horizon]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.horizon) === state.horizon)));

    const res = document.querySelector('.plan-result');
    if (res && !reduceMotion) { res.classList.remove('is-updated'); void res.offsetWidth; res.classList.add('is-updated'); }
    $$('[data-out="weeks"]').forEach((el) => { el.textContent = weeks; });
    $$('[data-out="hours"]').forEach((el) => { el.textContent = hours; });
    $$('[data-out="pace"]').forEach((el) => { el.textContent = t(paceKey); });
    if (planLink) planLink.href = resolveRoute('/choix-niveau', { objectif: state.goal, horizon: state.horizon });

    $$('[data-out="goalLabel"]').forEach((el) => { el.textContent = 'NCLC ' + state.goal; });
    $$('[data-out="cefr"]').forEach((el) => { el.textContent = goal.cefr; });
    $$('[data-out="use"]').forEach((el) => { el.textContent = goal.use; });
    $$('[data-score]').forEach((tile) => {
      const key = tile.dataset.score;
      tween(tile.querySelector('[data-val]'), goal[key]);
      tile.querySelector('[data-val]').parentElement.querySelector('small').textContent = '/ ' + SCORE_MAX[key];
    });
  }

  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goal]');
    if (g) { state.goal = Number(g.dataset.goal); render(); return; }
    const h = e.target.closest('[data-horizon]');
    if (h) { state.horizon = Number(h.dataset.horizon); render(); }
  });
  render();
}
