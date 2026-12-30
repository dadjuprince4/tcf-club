/* ==========================================================================
   Séances en visio avec un examinateur : accès aux données + outils communs
   - Site en ligne : fonctions Supabase « exam_* » (règles vérifiées côté serveur)
   - Aperçu hors ligne : horaires d'EXEMPLE calculés dans ce navigateur (demo.js)
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY, LIVE } from '../app/backend-config.js';

export { LIVE };
export const isEN = () => document.documentElement.lang === 'en';
export const T = (fr, en) => (isEN() ? en : fr);
export const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Douala'; } catch (e) { return 'Africa/Douala'; } })();
export const tzCity = (tz = TZ) => tz.split('/').pop().replace(/_/g, ' ');

/* ---------------- Dates ---------------- */
const loc = () => (isEN() ? 'en-CA' : 'fr-CA');
const f = (o) => (d, tz = TZ) => new Intl.DateTimeFormat(loc(), { ...o, timeZone: tz }).format(new Date(d));
export const dayLong = f({ weekday: 'long', day: 'numeric', month: 'long' });
export const dayShort = f({ weekday: 'short', day: 'numeric', month: 'short' });
export const weekday = f({ weekday: 'short' });
export const dayNum = f({ day: 'numeric' });
export const monthName = f({ month: 'long', year: 'numeric' });
export const hour24 = (d, tz = TZ) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(new Date(d)));
export const time = (d, tz = TZ) => {
  if (isEN()) return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(d));
  const [h, m] = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }).format(new Date(d)).split(':');
  return `${Number(h)}\u00a0h\u00a0${m}`;
};
export const dayKeyOf = (d, tz = TZ) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz }).format(new Date(d));
export function untilText(iso) {
  const m = Math.round((new Date(iso) - Date.now()) / 60000);
  if (m <= 0) return T('en cours', 'in progress');
  if (m < 60) return T(`dans ${m} min`, `in ${m} min`);
  if (m < 1440) { const h = Math.floor(m / 60); return T(`dans ${h} h ${String(m % 60).padStart(2, '0')}`, `in ${h} h ${String(m % 60).padStart(2, '0')}`); }
  const d = Math.floor(m / 1440);
  return T(`dans ${d} jour${d > 1 ? 's' : ''}`, `in ${d} day${d > 1 ? 's' : ''}`);
}

/* ---------------- Affichage ---------------- */
const TONE = { adrien: 0, emmanuel: 2, durel: 1, ulrich: 0, elohim: 2 };
export const face = (e, cls = '') => `<span class="ex-face ${cls}" data-tone="${TONE[e.slug] ?? (e.slug || '').length % 3}" aria-hidden="true" data-noi18n>${e.photo ? `<img src="${esc(e.photo)}" alt="">` : esc((e.name || '?').slice(0, 1).toUpperCase())}</span>`;
const TITLE_EN = { 'Examinateur d’expression orale': 'Speaking examiner', 'Examinatrice d’expression orale': 'Speaking examiner' };
export const titleOf = (e) => (isEN() ? TITLE_EN[e.title] || e.title : e.title);

/* ---------------- Erreurs ---------------- */
const MSG = {
  connexion_requise: ['Connectez-vous pour réserver.', 'Sign in to book.'],
  deja_une_seance: ['Vous avez déjà une séance à venir. Vous pouvez la déplacer dans « Mes séances ».', 'You already have an upcoming session. You can move it in “My sessions”.'],
  creneau_indisponible: ['Ce créneau vient d’être pris. Choisissez-en un autre.', 'This slot was just taken. Please choose another one.'],
  trop_tard: ['Il reste moins de 24 h : la séance ne peut plus être déplacée ni annulée ici.', 'Less than 24 h left: the session can no longer be moved or cancelled here.'],
  introuvable: ['Cette séance est introuvable ou déjà annulée.', 'This session cannot be found or is already cancelled.']
};
export function errorText(e) {
  const k = Object.keys(MSG).find((x) => String(e?.message || e).includes(x));
  return k ? T(...MSG[k]) : T('Connexion au serveur impossible. Vérifiez votre réseau et réessayez.', 'Could not reach the server. Check your connection and try again.');
}
export const errorCode = (e) => Object.keys(MSG).find((x) => String(e?.message || e).includes(x)) || '';

/* ---------------- Appels ---------------- */
async function rpc(name, args) {
  if (!LIVE) return (await import('./demo.js')).call(name, args);
  const { supabase } = await import('../app/auth.js');
  const { data, error } = await (await supabase()).rpc(name, args);
  if (error) throw new Error(error.message);
  return data;
}
/* Catalogue public : simple requête, sans charger la bibliothèque Supabase */
export async function catalog() {
  if (!LIVE) return (await import('./demo.js')).call('exam_catalog');
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exam_catalog`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw new Error('catalogue ' + r.status);
  return r.json();
}
export const book = (examiner, start, note) => rpc('exam_book', { p_examiner: examiner, p_start: start, p_note: note || null, p_tz: TZ });
export const reschedule = (id, examiner, start) => rpc('exam_reschedule', { p_id: id, p_examiner: examiner, p_start: start });
export const cancel = (id) => rpc('exam_cancel', { p_id: id });
export const mine = () => rpc('exam_my_bookings');
/* Liste d'attente : prévenir l'élève dès que des horaires sont publiés */
async function wlTable() { const { supabase, getUser } = await import('../app/auth.js'); const u = await getUser(); if (!u) return null; return { db: (await supabase()).from('exam_waitlist'), u }; }
export async function waitStatus() { if (!LIVE) return false; try { const x = await wlTable(); if (!x) return false; const { data } = await x.db.select('user_id').eq('user_id', x.u.uid).maybeSingle(); return !!data; } catch (e) { return false; } }
export async function waitJoin(on = true) {
  if (!LIVE) return on;
  const x = await wlTable(); if (!x) throw new Error('connexion requise');
  const { error } = on ? await x.db.upsert({ user_id: x.u.uid }, { ignoreDuplicates: true }) : await x.db.delete().eq('user_id', x.u.uid);
  if (error) throw error; return on;
}

/* Un élève est-il connecté ? (lecture locale rapide, sans réseau) */
export function maybeLogged() {
  try {
    const sb = JSON.parse(localStorage.getItem('sb-kwysrmvelcpbtzozwbsk-auth-token') || 'null');
    if (sb?.user?.id) return true;
    return !LIVE && !!JSON.parse(localStorage.getItem('tcfclub.session') || 'null')?.uid;
  } catch (e) { return false; }
}

/* ---------------- Agenda ---------------- */
const stamp = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
const calInfo = (b) => ({ title: T(`Examen blanc oral avec ${b.examiner.name} · TCF Club`, `Mock speaking test with ${b.examiner.name} · TCF Club`), where: b.meeting_url || new URL('mes-seances.html', location.href).href });
export function googleURL(b) {
  const c = calInfo(b);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: c.title, dates: `${stamp(b.starts_at)}/${stamp(b.ends_at)}`, details: T('Lien et détails : ', 'Link and details: ') + new URL('mes-seances.html', location.href).href, location: c.where });
}
export function downloadICS(b) {
  const c = calInfo(b), x = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TCF Club//Seances//FR', 'BEGIN:VEVENT', `UID:${b.id}@tcfclub`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(b.starts_at)}`, `DTEND:${stamp(b.ends_at)}`, `SUMMARY:${x(c.title)}`, `LOCATION:${x(c.where)}`, 'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${x(c.title)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'seance-tcf-club.ics';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
