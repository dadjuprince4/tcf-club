/* ==========================================================================
   Données de l'élève connecté : profil, résultats d'examen, progression,
   dernière activité. Cache local par utilisateur ; en mode réel, chaque
   écriture est aussi envoyée à Supabase (tables du fichier supabase/schema.sql).
   ========================================================================== */
import { LIVE } from './backend-config.js';
import { supabase } from './auth.js';

let UID = null;
const key = () => 'tcfclub.u.' + (UID || 'anon');
const empty = () => ({ profile: null, attempts: [], progress: {}, last: null, week: {} });

export function useUser(uid) { UID = uid; }
export function load() {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key()) || '{}') }; } catch (e) { return empty(); }
}
export function save(d) { try { localStorage.setItem(key(), JSON.stringify(d)); } catch (e) { /* stockage indisponible */ } }
const patch = (fn) => { const d = load(); fn(d); save(d); return d; };

/* ---------- Envoi vers Supabase (mode réel), sans bloquer l'interface ---------- */
async function remote(fn) {
  if (!LIVE || !UID) return;
  try { const sb = await supabase(); await fn(sb); } catch (e) { console.warn('Synchronisation différée', e); }
}

/* Au démarrage d'une page (mode réel) : récupérer les données du serveur dans le cache */
export async function pull() {
  if (!LIVE || !UID) return;
  try {
    const sb = await supabase();
    const [p, a, g] = await Promise.all([
      sb.from('profiles').select('*').eq('id', UID).maybeSingle(),
      sb.from('attempts').select('*').eq('user_id', UID).order('created_at'),
      sb.from('progress').select('*').eq('user_id', UID)
    ]);
    patch((d) => {
      if (p.data) d.profile = p.data.data;
      if (p.data?.last) d.last = p.data.last;
      if (a.data) d.attempts = a.data.map((r) => ({ skill: r.skill, serie: r.serie, mode: r.mode, score: r.score, good: r.good, total: r.total, date: r.created_at }));
      if (g.data) g.data.forEach((r) => { d.progress[r.serie_id] = r.answers; });
    });
  } catch (e) { console.warn('Lecture distante impossible', e); }
}

/* ---------- Profil ---------- */
export const getProfile = () => load().profile;
export function setProfile(profile) {
  const d = patch((x) => { x.profile = { ...x.profile, ...profile, updatedAt: new Date().toISOString() }; });
  remote((sb) => sb.from('profiles').upsert({ id: UID, data: d.profile, last: d.last, updated_at: new Date().toISOString() }));
  return d.profile;
}

/* ---------- Examens ---------- */
export function addAttempt(a) {
  const row = { ...a, date: new Date().toISOString() };
  patch((d) => { d.attempts.push(row); });
  remote((sb) => sb.from('attempts').insert({ user_id: UID, skill: a.skill, serie: a.serie, mode: a.mode, score: a.score, good: a.good, total: a.total }));
}

/* ---------- Entraînement ---------- */
export function getProgress(id) { return load().progress[id] || {}; }
export function setProgress(id, answers) {
  patch((d) => { d.progress[id] = answers; });
  remote((sb) => sb.from('progress').upsert({ user_id: UID, serie_id: id, answers, updated_at: new Date().toISOString() }));
}
export function clearProgress(id) {
  patch((d) => { delete d.progress[id]; });
  remote((sb) => sb.from('progress').delete().eq('user_id', UID).eq('serie_id', id));
}

/* ---------- Dernière activité (pour « Reprendre ») ---------- */
export function setLast(last) {
  const d = patch((x) => { x.last = { ...last, at: new Date().toISOString() }; });
  remote((sb) => sb.from('profiles').update({ last: d.last }).eq('id', UID));
}

/* ---------- Plan de la semaine : cases cochées ---------- */
export function toggleWeek(weekKey, day) {
  return patch((d) => { d.week[weekKey] = d.week[weekKey] || {}; d.week[weekKey][day] = !d.week[weekKey][day]; }).week[weekKey];
}

/* ---------- Carnet d'erreurs (répétition espacée) ----------
   Chaque question ratée revient 3 jours plus tard, puis 7, puis 14.
   Trois bonnes réponses d'affilée au bon moment = question acquise.
   Rangé dans le profil (synchronisé avec Supabase sans table supplémentaire). */
export const REVIEW_STEPS = [3, 7, 14];
const DAY = 86400000;
export function getReview() { const p = load().profile || {}; return { items: p.review || {}, mastered: p.reviewMastered || 0 }; }
export function markMistake(serieId, idx) {
  const { items } = getReview();
  [].concat(idx).forEach((i) => {
    const k = `${serieId}#${i}`;
    items[k] = { s: serieId, i, step: 0, due: new Date(Date.now() + REVIEW_STEPS[0] * DAY).toISOString(), added: items[k]?.added || new Date().toISOString() };
  });
  setProfile({ review: items });
}
export function reviewAnswer(k, correct) {
  const { items, mastered } = getReview();
  const it = items[k]; if (!it) return null;
  let done = false;
  if (correct) {
    it.step += 1;
    if (it.step >= REVIEW_STEPS.length) { delete items[k]; done = true; }
    else it.due = new Date(Date.now() + REVIEW_STEPS[it.step] * DAY).toISOString();
  } else { it.step = 0; it.due = new Date(Date.now() + REVIEW_STEPS[0] * DAY).toISOString(); }
  setProfile({ review: items, reviewMastered: mastered + (done ? 1 : 0) });
  return done ? 'mastered' : it;
}
export function reviewDue(now = Date.now()) {
  const { items } = getReview();
  return Object.entries(items).filter(([, v]) => new Date(v.due).getTime() <= now).map(([k, v]) => ({ k, ...v })).sort((a, b) => a.due.localeCompare(b.due));
}
