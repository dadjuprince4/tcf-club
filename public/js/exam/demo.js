/* Données d'EXEMPLE pour l'aperçu hors ligne : mêmes règles que le serveur, gardées dans ce navigateur. */
const KEY = 'tcfclub.demo.exam.v1';
const RULES = { minutes: 50, step: 60, notice_h: 12, days: 28, change_h: 24, max_upcoming: 1 };
const H = 3600000, DAY = 86400000, OFF = 1 * H; /* Douala = UTC+1 toute l'année */
const R = (days, start, end) => days.map((weekday) => ({ weekday, start, end }));
const fresh = () => {
  const ex = [['adrien', 'Adrien', [...R([0, 2, 4], '09:00', '12:00'), ...R([1, 3], '17:00', '21:00')]], ['emmanuel', 'Emmanuel', [...R([0, 1, 2, 3], '14:00', '18:00'), ...R([5], '09:00', '13:00')]], ['durel', 'Durel', R([1, 3, 5], '10:00', '15:00')], ['ulrich', 'Ulrich', [...R([0, 2, 4], '18:00', '22:00'), ...R([6], '14:00', '18:00')]], ['elohim', 'Elohim', R([2, 4, 5, 6], '08:00', '11:00')]]
    .map(([slug, name, availability], i) => ({ id: 'ex-' + slug, slug, name, title: 'Professeur d’expression orale', bio: '', photo: null, email: null, meeting_url: 'https://meet.google.com/exemple-tcf-club', timezone: 'Africa/Douala', active: true, sort: i + 1, availability, time_off: [], connected: false }));
  return { ex, bk: [] };
};
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { S = null; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible */ } };
const uid = () => { try { return JSON.parse(localStorage.getItem('tcfclub.session') || 'null')?.uid || null; } catch (e) { return null; } };
const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const dayStart = (k) => Date.parse(k + 'T00:00:00Z') - OFF;
const keyAt = (ms) => new Date(ms + OFF).toISOString().slice(0, 10);

function slots(e) {
  const out = new Set(), now = Date.now();
  if (!e.active) return [];
  for (let i = 0; i <= RULES.days; i += 1) {
    const k = keyAt(now + i * DAY);
    if (e.time_off.includes(k)) continue;
    const wd = (new Date(k + 'T00:00:00Z').getUTCDay() + 6) % 7;
    e.availability.filter((a) => a.weekday === wd).forEach((a) => {
      for (let m = mins(a.start); m + RULES.minutes <= mins(a.end); m += RULES.step) {
        const t = dayStart(k) + m * 60000;
        if (t > now + RULES.notice_h * H && t < now + RULES.days * DAY && !S.bk.some((b) => b.examiner_id === e.id && b.status === 'confirmee' && Math.abs(Date.parse(b.starts_at) - t) < RULES.minutes * 60000)) out.add(t);
      }
    });
  }
  return [...out].sort((a, b) => a - b).map((t) => new Date(t).toISOString());
}
if (!S) {
  S = fresh();
  /* Quelques séances d'exemple pour l'espace équipe */
  const add = (i, n, student, goal, note, status = 'confirmee', extra = {}) => { const e = S.ex[i]; const s = n < 0 ? new Date(dayStart(keyAt(Date.now() + n * DAY)) + 15 * H).toISOString() : slots(e)[n]; if (s) S.bk.push({ id: `demo-${S.bk.length}`, user_id: 'exemple', examiner_id: e.id, starts_at: s, ends_at: new Date(Date.parse(s) + RULES.minutes * 60000).toISOString(), status, student, goal, note, nclc: null, feedback_text: null, email: 'eleve@exemple.com', phone: null, exam_date: null, ...extra }); };
  add(0, 1, 'Amina (exemple)', 7, 'Je bloque sur la tâche 3.'); add(3, 2, 'Joseph (exemple)', 9, ''); add(1, -1, 'Clarisse (exemple)', 7, 'Mon examen est en février.');
  add(2, -5, 'Marc (exemple)', 8, '', 'terminee', { nclc: 7, feedback_text: 'Bonne fluidité. Structurez davantage la tâche 3 : une idée, un exemple.' });
  save();
}
const fail = (m) => { throw new Error(m); };
const ex = (id) => S.ex.find((e) => e.id === id) || fail('introuvable');
const free = (id, start) => slots(ex(id)).some((s) => Date.parse(s) === Date.parse(start));
const own = (id) => S.bk.find((b) => b.id === id && b.user_id === uid() && b.status === 'confirmee') || fail('introuvable');
const late = (b) => { if (Date.parse(b.starts_at) < Date.now() + RULES.change_h * H) fail('trop_tard'); };
const end = (s) => new Date(Date.parse(s) + RULES.minutes * 60000).toISOString();

const API = {
  exam_catalog: () => ({ demo: true, rules: RULES, examiners: S.ex.filter((e) => e.active).map((e) => ({ id: e.id, slug: e.slug, name: e.name, title: e.title, bio: e.bio, photo: e.photo, slots: slots(e) })) }),
  exam_book: (a) => {
    const u = uid() || fail('connexion_requise');
    if (S.bk.some((b) => b.user_id === u && b.status === 'confirmee' && Date.parse(b.ends_at) > Date.now())) fail('deja_une_seance');
    if (!free(a.p_examiner, a.p_start)) fail('creneau_indisponible');
    let name = 'Vous'; try { name = JSON.parse(localStorage.getItem('tcfclub.u.' + u) || '{}').profile?.firstName || name; } catch (e) { /* rien */ }
    const id = 'loc-' + Date.now().toString(36);
    S.bk.push({ id, user_id: u, examiner_id: a.p_examiner, starts_at: a.p_start, ends_at: end(a.p_start), status: 'confirmee', note: a.p_note, student: name, nclc: null, feedback_text: null }); return id;
  },
  exam_reschedule: (a) => { const b = own(a.p_id); late(b); if (!free(a.p_examiner, a.p_start)) fail('creneau_indisponible'); Object.assign(b, { examiner_id: a.p_examiner, starts_at: a.p_start, ends_at: end(a.p_start) }); },
  exam_cancel: (a) => { const b = own(a.p_id); late(b); Object.assign(b, { status: 'annulee', cancelled_by: 'eleve' }); },
  exam_my_bookings: () => S.bk.filter((b) => b.user_id === uid()).map((b) => { const e = ex(b.examiner_id); return { ...b, meeting_url: b.status === 'confirmee' && Date.parse(b.ends_at) > Date.now() ? e.meeting_url : null, examiner: { id: e.id, slug: e.slug, name: e.name, title: e.title, photo: e.photo } }; }).sort((a, b) => b.starts_at.localeCompare(a.starts_at)),
  staff_exam_state: () => ({ manager: true, me: null, rules: RULES, examiners: S.ex, bookings: [...S.bk].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) }),
  staff_exam_save: (a) => { Object.assign(ex(a.p_examiner), a.p); },
  staff_exam_availability_tz: (a) => { Object.assign(ex(a.p_examiner), { availability: a.p_rows, timezone: a.p_tz }); },
  staff_exam_availability: (a) => { ex(a.p_examiner).availability = a.p_rows; },
  staff_exam_day_off: (a) => { const e = ex(a.p_examiner); e.time_off = e.time_off.filter((d) => d !== a.p_day); if (a.p_off) e.time_off.push(a.p_day); e.time_off.sort(); },
  staff_exam_cancel: (a) => { Object.assign(S.bk.find((b) => b.id === a.p_id), { status: 'annulee', cancelled_by: 'equipe', cancel_reason: a.p_reason }); },
  staff_exam_report: (a) => { Object.assign(S.bk.find((b) => b.id === a.p_id), { status: a.p_status, feedback_text: a.p_status === 'terminee' ? a.p_text : null, nclc: a.p_status === 'terminee' ? a.p_nclc : null }); }
};
export function call(name, args = {}) { const out = API[name](args); save(); return out === undefined ? null : JSON.parse(JSON.stringify(out)); }
