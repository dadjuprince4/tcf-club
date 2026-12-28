/* ==========================================================================
   Lecture à voix haute (compréhension écrite, mode entraînement)
   Utilise la synthèse vocale de l'appareil (gratuite, hors ligne) avec une voix
   française. Le texte est lu phrase par phrase : la phrase en cours est surlignée,
   et les longs textes ne sont pas coupés (limite de certains navigateurs).
   ========================================================================== */
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const SUPPORTED = !!(synth && typeof SpeechSynthesisUtterance !== 'undefined');
const RATE_KEY = 'tcfclub.readRate';

let voice = null;
const listeners = new Set();
function pickVoice() {
  if (!SUPPORTED) return null;
  const fr = synth.getVoices().filter((v) => /^fr\b|^fr[-_]/i.test(v.lang));
  if (!fr.length) return null;
  const score = (v) => (/natural|neural|premium|enhanced/i.test(v.name) ? 8 : 0)
    + (/google|microsoft|amélie|amelie|thomas|audrey|aurélie|denise|henri|sylvie|marie/i.test(v.name) ? 4 : 0)
    + (/fr[-_]FR/i.test(v.lang) ? 2 : /fr[-_]CA/i.test(v.lang) ? 1 : 0)
    + (v.localService ? 1 : 0);
  return fr.sort((a, b) => score(b) - score(a))[0];
}
/* Les voix arrivent parfois après le chargement : on prévient quand on sait */
export function onVoices(fn) {
  if (!SUPPORTED) { fn(false); return; }
  voice = pickVoice();
  if (voice || synth.getVoices().length) fn(!!voice);
  listeners.add(fn);
}
if (SUPPORTED) {
  synth.addEventListener?.('voiceschanged', () => { voice = pickVoice(); listeners.forEach((f) => f(!!voice)); });
}

export const getRate = () => { try { return Number(localStorage.getItem(RATE_KEY)) || 1; } catch (e) { return 1; } };
export const setRate = (r) => { try { localStorage.setItem(RATE_KEY, String(r)); } catch (e) { /* stockage indisponible */ } };

/* Découpe en phrases (garde la ponctuation, ignore les lignes vides) */
export function sentences(text) {
  const out = [];
  String(text || '').split(/\n+/).forEach((line) => {
    const parts = line.match(/[^.!?…]+(?:[.!?…]+|$)["»”)]*\s*/g) || [];
    parts.map((s) => s.trim()).filter(Boolean).forEach((s) => out.push(s));
  });
  return out;
}

let session = 0;
let active = null;           // { id, onStop }
export function stop() {
  session++;
  if (SUPPORTED) synth.cancel();
  const a = active; active = null;
  a?.onStop?.();
}
export const isSpeaking = (id) => !!active && active.id === id;

/* Lit une liste de morceaux. onPart(i) : morceau en cours ; onStop : fin ou arrêt. */
export function speak(id, parts, { onPart, onStop } = {}) {
  stop();
  if (!SUPPORTED || !parts.length) return;
  const mine = ++session;
  active = { id, onStop };
  const rate = getRate();
  let i = 0;
  const next = () => {
    if (mine !== session) return;
    if (i >= parts.length) { const a = active; active = null; a?.onStop?.(); return; }
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = voice?.lang || 'fr-FR';
    if (voice) u.voice = voice;
    u.rate = rate;
    const idx = i;
    u.onstart = () => { if (mine === session) onPart?.(idx); };
    u.onend = () => { i++; next(); };
    u.onerror = (e) => { if (e.error === 'interrupted' || e.error === 'canceled') return; i++; next(); };
    synth.speak(u);
  };
  next();
}

/* Arrêter la lecture si l'élève quitte la page ou change d'onglet */
if (SUPPORTED) {
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}
