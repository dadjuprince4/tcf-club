/* ==========================================================================
   Corrections humaines : l'élève envoie un enregistrement (oral) ou un texte (écrit),
   l'équipe répond par un message vocal et/ou écrit, avec un NCLC estimé.
   - Mode réel : table « submissions » + espace privé « recordings » (Supabase).
   - Aperçu hors ligne : tout reste dans ce navigateur (audio en data URL).
   ========================================================================== */
import { LIVE } from './backend-config.js';
import { supabase, getUser } from './auth.js';

const LOCAL = 'tcfclub.subs';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch (e) { return []; } };
const writeLocal = (v) => { try { localStorage.setItem(LOCAL, JSON.stringify(v)); return true; } catch (e) { return false; } };
const toDataURL = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(blob); });
const ext = (blob) => (blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mpeg') ? 'mp3' : 'webm');
const uid4 = () => Math.random().toString(36).slice(2, 10);

/* ---------- Élève ---------- */
export async function listMine() {
  if (!LIVE) { const u = await getUser(); return readLocal().filter((s) => s.user_id === u?.uid).sort((a, b) => b.created_at.localeCompare(a.created_at)); }
  const sb = await supabase();
  const { data, error } = await sb.from('submissions').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function submit({ kind, task, subject, body = null, blob = null, duration = null }) {
  const u = await getUser();
  if (!u) throw new Error('Session expirée : reconnectez-vous.');
  if (!LIVE) {
    const row = { id: uid4(), user_id: u.uid, first_name: (JSON.parse(localStorage.getItem('tcfclub.u.' + u.uid) || '{}').profile || {}).firstName || '', kind, task, subject, body, duration, status: 'envoyee', created_at: new Date().toISOString(),
      audio_path: blob ? await toDataURL(blob) : null };
    const all = readLocal(); all.push(row);
    if (!writeLocal(all)) throw new Error('Enregistrement trop lourd pour l’aperçu hors ligne.');
    return row;
  }
  const sb = await supabase();
  let audio_path = null;
  if (blob) {
    audio_path = `${u.uid}/${kind}-t${task}-${Date.now()}.${ext(blob)}`;
    const up = await sb.storage.from('recordings').upload(audio_path, blob, { contentType: blob.type || 'audio/webm', upsert: false });
    if (up.error) throw up.error;
  }
  const { data, error } = await sb.from('submissions').insert({ user_id: u.uid, kind, task, subject, body, audio_path, duration }).select().single();
  if (error) throw error;
  return data;
}

/* Lien d'écoute (lien signé d'une heure en mode réel) */
export async function audioUrl(path) {
  if (!path) return null;
  if (path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('assets/')) return path;
  const sb = await supabase();
  const { data, error } = await sb.storage.from('recordings').createSignedUrl(path, 3600);
  return error ? null : data.signedUrl;
}

/* ---------- Équipe ---------- */
export async function staffList() {
  if (!LIVE) return readLocal().sort((a, b) => (a.status === 'corrigee') - (b.status === 'corrigee') || a.created_at.localeCompare(b.created_at));
  const sb = await supabase();
  const { data, error } = await sb.rpc('staff_submissions');
  if (error) throw new Error(error.message.includes('acces refuse') ? 'Vous n’avez pas le droit de corriger.' : error.message);
  return data || [];
}

export async function staffCorrect(sub, { text = '', blob = null, nclc = null }) {
  if (!LIVE) {
    const all = readLocal(); const s = all.find((x) => x.id === sub.id);
    if (s) Object.assign(s, { status: 'corrigee', feedback_text: text.trim() || null, feedback_audio_path: blob ? await toDataURL(blob) : null, nclc, reviewer: 'vous@tcfclub.ca', corrected_at: new Date().toISOString() });
    writeLocal(all); return;
  }
  const sb = await supabase();
  let fb = null;
  if (blob) {
    fb = `feedback/${sub.user_id}/${sub.id}-${Date.now()}.${ext(blob)}`;
    const up = await sb.storage.from('recordings').upload(fb, blob, { contentType: blob.type || 'audio/webm', upsert: false });
    if (up.error) throw up.error;
  }
  const { error } = await sb.rpc('staff_correct', { sid: sub.id, fb_text: text, fb_audio: fb, est_nclc: nclc });
  if (error) throw new Error(error.message.includes('acces refuse') ? 'Vous n’avez pas le droit de corriger.' : error.message);
}

/* ---------- Enregistreur (élève et équipe) ---------- */
export function recorderSupported() { return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder); }
export async function startRecorder({ onLevel } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let ctx, raf;
  if (onLevel && (window.AudioContext || window.webkitAudioContext)) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser(); an.fftSize = 256; ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); onLevel(Math.min(1, m / 64)); raf = requestAnimationFrame(loop); };
    loop();
  }
  const started = Date.now();
  rec.start(1000);
  return {
    stop: () => new Promise((ok) => {
      rec.onstop = () => { cancelAnimationFrame(raf); ctx?.close(); stream.getTracks().forEach((t) => t.stop()); ok({ blob: new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), duration: Math.round((Date.now() - started) / 1000) }); };
      rec.state !== 'inactive' ? rec.stop() : rec.onstop();
    })
  };
}
