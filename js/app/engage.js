/* ==========================================================================
   Motivation : série de jours, objectif du jour, points (XP), niveaux et badges.
   Tout est rangé dans le profil (synchronisé avec Supabase), ce qui permet aussi
   au serveur d'envoyer le bon rappel au bon moment (série en danger, révisions).
   ========================================================================== */
import { load, setProfile } from './store.js';

export const DAILY_GOAL = 10;                     // questions par jour (modifiable dans le profil)
const LEVELS = [
  [0, 'Débutant motivé'], [150, 'Explorateur'], [400, 'Voyageur'], [800, 'Résident temporaire'],
  [1400, 'Futur résident'], [2200, 'Résident permanent'], [3200, 'Francophone aguerri'], [4500, 'Prêt pour le Canada']
];
export const BADGES = {
  first_answer: ['🎯', 'Première réponse', 'Répondre à une première question'],
  first_series: ['🏁', 'Première série', 'Terminer une série complète'],
  first_exam: ['⏱️', 'Premier examen blanc', 'Passer un examen chronométré'],
  streak_3: ['🔥', '3 jours d’affilée', 'Travailler 3 jours de suite'],
  streak_7: ['🌟', 'Une semaine pile', 'Travailler 7 jours de suite'],
  streak_30: ['🏆', 'Un mois sans lâcher', 'Travailler 30 jours de suite'],
  goal_1: ['✅', 'Objectif atteint', 'Atteindre son objectif du jour'],
  mastered_10: ['🧠', '10 erreurs vaincues', 'Acquérir 10 questions du carnet'],
  first_oral: ['🎙️', 'Première prise de parole', 'Envoyer un oral à l’examinateur'],
  daily_7: ['☀️', 'Fidèle au défi', 'Réussir 7 défis du jour']
};

const tz = () => { const p = load().profile || {}; return p.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone; };
export const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const prevDay = (k) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };

export function stats() {
  const p = load().profile || {};
  const g = p.game || {};
  const days = g.days || {};
  const today = dayKey();
  let k = days[today] ? today : prevDay(today), streak = 0, used = 0;
  // Un « joker » par tranche de 7 jours de série : un jour manqué ne casse pas tout.
  for (;;) {
    if (days[k]) { streak += 1; k = prevDay(k); continue; }
    if (streak > 0 && Math.floor(streak / 7) - used > 0 && days[prevDay(k)]) { used += 1; k = prevDay(k); continue; }
    break;
  }
  const xp = g.xp || 0;
  const lv = LEVELS.filter(([min]) => xp >= min).length - 1;
  const [cur, name] = LEVELS[lv], next = LEVELS[lv + 1];
  return {
    streak, best: Math.max(g.best || 0, streak), alive: !!days[today], today: days[today] || { q: 0, xp: 0 },
    goal: p.dailyGoal || DAILY_GOAL, xp, level: lv + 1, levelName: name,
    levelPct: next ? Math.round(((xp - cur) / (next[0] - cur)) * 100) : 100, toNext: next ? next[0] - xp : 0, nextName: next ? next[1] : null,
    badges: g.badges || {}, dailyDone: (p.daily || {}).date === today, daily: p.daily || null, dailyWins: g.dailyWins || 0
  };
}

/* Enregistrer une activité : q = questions répondues, xp = points gagnés */
export function logActivity({ q = 0, xp = 0, badge = null, kind = 'question' } = {}) {
  const p = load().profile || {};
  const g = { days: {}, xp: 0, badges: {}, ...(p.game || {}) };
  const today = dayKey();
  const before = stats();
  const d = g.days[today] || { q: 0, xp: 0 };
  d.q += q; d.xp += xp; g.days[today] = d;
  g.xp = (g.xp || 0) + xp;
  // ne garder que les 90 derniers jours
  Object.keys(g.days).sort().slice(0, -90).forEach((k) => delete g.days[k]);
  const earned = [];
  const give = (id) => { if (!g.badges[id]) { g.badges[id] = today; earned.push(id); } };
  if (badge) give(badge);
  if (kind === 'question' && q) give('first_answer');
  if (kind === 'daily') g.dailyWins = (g.dailyWins || 0) + 1;
  if (g.dailyWins >= 7) give('daily_7');
  setProfile({ game: g, lastActive: today });
  const after = stats();
  if (after.streak >= 3) give('streak_3');
  if (after.streak >= 7) give('streak_7');
  if (after.streak >= 30) give('streak_30');
  const goalHit = before.today.q < after.goal && after.today.q >= after.goal;
  if (goalHit) give('goal_1');
  g.best = Math.max(g.best || 0, after.streak);
  setProfile({ game: g });
  // Célébrations (sans bloquer)
  if (!before.alive && after.alive && after.streak > 1) celebrate(`🔥 ${after.streak} jours d’affilée !`, 'Votre série continue.');
  if (goalHit) celebrate('✅ Objectif du jour atteint !', `${after.goal} questions aujourd’hui. Bravo.`, true);
  if (after.level > before.level) celebrate(`⭐ Niveau ${after.level} : ${after.levelName}`, 'Vous progressez vraiment.', true);
  earned.filter((b) => b !== 'goal_1').forEach((b) => celebrate(`${BADGES[b][0]} Badge débloqué`, BADGES[b][1], b !== 'first_answer'));
  return after;
}

/* Petite célébration : bandeau + confettis discrets (respecte « réduire les animations ») */
let queue = Promise.resolve();
export function celebrate(title, sub = '', confetti = false) {
  queue = queue.then(() => new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'cele'; el.setAttribute('role', 'status');
    el.innerHTML = `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`;
    document.body.appendChild(el);
    if (confetti && !matchMedia('(prefers-reduced-motion: reduce)').matches) burst();
    setTimeout(() => { el.classList.add('is-out'); setTimeout(() => { el.remove(); done(); }, 350); }, 2600);
  }));
}
function burst() {
  const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
  const ctx = c.getContext('2d'), cols = ['#174A7E', '#C8202F', '#F2C94C', '#1F9D55', '#2A6AAE'];
  const P = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 11 - 3, s: 4 + Math.random() * 5, r: Math.random() * 6, c: cols[(Math.random() * cols.length) | 0] }));
  let t = 0;
  (function frame() {
    ctx.clearRect(0, 0, c.width, c.height);
    P.forEach((p) => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
    if ((t += 1) < 90) requestAnimationFrame(frame); else c.remove();
  })();
}

/* Pastille de série pour l'en-tête */
export function streakChip() {
  const s = stats();
  return `<a class="streak ${s.alive ? 'is-on' : s.streak ? 'is-risk' : ''}" href="tableau-de-bord.html#today" title="${s.alive ? 'Série du jour validée' : 'Faites une activité aujourd’hui pour garder votre série'}"><span aria-hidden="true">🔥</span><b>${s.streak}</b><span class="sr-only"> jours d’affilée</span></a>`;
}
