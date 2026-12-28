/* ==========================================================================
   « Prêt pour l'examen ? » — une réponse honnête, épreuve par épreuve.
   Calculée uniquement sur les vrais résultats de l'élève :
   - examens blancs (mode examen) : la mesure fiable ;
   - test de niveau : une première estimation, jamais « prêt » à elle seule ;
   - expression écrite et orale : pas encore mesurées → on le dit.
   Règle « prêt » : les 2 derniers examens blancs de l'épreuve atteignent l'objectif
   (ou un seul examen avec une marge d'au moins un niveau).
   Hypothèse de rythme (à valider par l'équipe) : ~20 h de travail par niveau NCLC.
   ========================================================================== */
import { nclcFor, nclcLabel } from './scoring.js';

export const HOURS_PER_LEVEL = 20;
const SKILLS = [['co', 'Compréhension orale'], ['ce', 'Compréhension écrite'], ['ee', 'Expression écrite'], ['eo', 'Expression orale']];

export function readiness({ attempts = [], levelTest = null, goal = 7, perWeek = 6, weeksLeft = null, expr = {} }) {
  const exams = attempts.filter((a) => a.mode === 'examen').sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const skills = SKILLS.map(([id, name]) => {
    if (id === 'ee' || id === 'eo') {
      const n = expr[id];
      if (n == null) return { id, name, status: 'pending', pct: null, source: null };
      const gap = Math.max(0, goal - n);
      return { id, name, status: gap === 0 ? 'ready' : gap === 1 ? 'almost' : 'work', pct: Math.round(Math.max(0, Math.min(1, (n - 3) / Math.max(1, goal - 3))) * 100), source: 'human', now: n, gap, weeks: gap ? Math.ceil((gap * HOURS_PER_LEVEL) / perWeek) : 0, label: nclcLabel(n) };
    }
    const mine = exams.filter((a) => a.skill === id);
    const levels = mine.map((a) => nclcFor(id, a.score) ?? 3);
    let now = null, source = null, confirmed = 0;
    if (levels.length) {
      const last2 = levels.slice(-2);
      now = Math.round(last2.reduce((s, v) => s + v, 0) / last2.length);
      source = 'exam';
      confirmed = last2.filter((v) => v >= goal).length;
    } else if (levelTest && levelTest[id + 'Nclc'] != null) {
      now = levelTest[id + 'Nclc']; source = 'test';
    }
    if (now === null) return { id, name, status: 'unknown', pct: 0, source: null, now: null, exams: 0 };
    const gap = Math.max(0, goal - now);
    let status;
    if (source === 'exam' && (confirmed >= 2 || (levels.length === 1 && levels[0] >= goal + 1))) status = 'ready';
    else if (gap === 0 || gap === 1) status = 'almost';
    else status = 'work';
    let pct = Math.max(0, Math.min(1, (now - 3) / Math.max(1, goal - 3))) * 100;
    if (status === 'ready') pct = 100;
    else if (source === 'test') pct = Math.min(pct, 70);
    else pct = Math.min(pct, 95);
    const weeks = gap ? Math.ceil((gap * HOURS_PER_LEVEL) / perWeek) : (status === 'ready' ? 0 : 1);
    return { id, name, status, pct: Math.round(pct), source, now, gap, weeks, exams: levels.length, label: nclcLabel(now) };
  });

  const measured = skills.filter((s) => s.pct !== null && s.status !== 'unknown');
  const comp = skills.filter((s) => s.id === 'co' || s.id === 'ce');
  const compPct = Math.round(comp.reduce((s, x) => s + (x.pct || 0), 0) / comp.length);
  const weeksNeeded = Math.max(0, ...comp.map((s) => s.weeks || 0));
  const weakest = comp.filter((s) => s.status !== 'ready').sort((a, b) => (a.pct || 0) - (b.pct || 0))[0] || null;
  const tight = weeksLeft !== null && weeksNeeded > weeksLeft;
  const hoursIfTight = tight && weeksLeft > 0 ? Math.ceil((Math.max(...comp.map((s) => s.gap || 0)) * HOURS_PER_LEVEL) / weeksLeft) : null;
  let verdict;
  if (!measured.length) verdict = 'unknown';
  else if (comp.every((s) => s.status === 'ready')) verdict = 'ready';
  else if (comp.some((s) => s.source === 'exam')) verdict = tight ? 'tight' : 'progress';
  else verdict = 'estimate';
  return { skills, compPct, weeksNeeded, weeksLeft, tight, hoursIfTight, weakest, verdict, goal, perWeek };
}
