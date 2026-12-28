/* ==========================================================================
   Authentification : Google ou e-mail + code à 6 chiffres
   - Mode réel (Supabase) : signInWithOAuth / signInWithOtp + verifyOtp
   - Mode prototype : même parcours, tout reste dans ce navigateur
   ========================================================================== */
import { SUPABASE_URL, SUPABASE_KEY, LIVE } from './backend-config.js';

const SESSION = 'tcfclub.session';
const PENDING = 'tcfclub.pending-code';
const ls = {
  get(k, f = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } }
};

let client = null;
export async function supabase() {
  if (!LIVE) return null;
  if (!client) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
  }
  return client;
}

/* Identifiant stable dérivé de l'e-mail (prototype uniquement) */
const uidFor = (email) => 'local-' + [...email.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());

export async function getUser() {
  if (LIVE) {
    const sb = await supabase();
    const { data } = await sb.auth.getSession();
    const u = data.session?.user;
    return u ? { uid: u.id, email: u.email, provider: u.app_metadata?.provider || 'email' } : null;
  }
  return ls.get(SESSION);
}

/* Étape 1 (e-mail) : envoyer le code */
export async function sendCode(email) {
  email = email.trim().toLowerCase();
  if (LIVE) {
    const sb = await supabase();
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw new Error(error.message);
    return {};
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  sessionStorage.setItem(PENDING, JSON.stringify({ email, code, exp: Date.now() + 10 * 60000 }));
  return { demoCode: code };
}

/* Étape 2 (e-mail) : vérifier le code reçu */
export async function verifyCode(email, code) {
  email = email.trim().toLowerCase();
  code = String(code).replace(/\D/g, '');
  if (LIVE) {
    const sb = await supabase();
    const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) throw new Error('Code incorrect ou expiré.');
    return { uid: data.user.id, email, provider: 'email' };
  }
  let p = null;
  try { p = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch (e) { /* rien */ }
  if (!p || p.email !== email) throw new Error('Demandez un nouveau code.');
  if (Date.now() > p.exp) throw new Error('Ce code a expiré. Demandez-en un nouveau.');
  if (p.code !== code) throw new Error('Code incorrect. Vérifiez les 6 chiffres.');
  sessionStorage.removeItem(PENDING);
  const user = { uid: uidFor(email), email, provider: 'email' };
  ls.set(SESSION, user);
  return user;
}

/* Google : redirection OAuth (réel) ; en prototype, on demande l'adresse du compte */
export async function signInWithGoogle(next, demoEmail) {
  if (LIVE) {
    const sb = await supabase();
    const redirectTo = new URL('connexion.html?next=' + encodeURIComponent(next || 'tableau-de-bord.html'), location.href).href;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message);
    return null; /* la page part vers Google */
  }
  const email = demoEmail.trim().toLowerCase();
  const user = { uid: uidFor(email), email, provider: 'google' };
  ls.set(SESSION, user);
  return user;
}

export async function signOut() {
  if (LIVE) { const sb = await supabase(); await sb.auth.signOut(); }
  ls.del(SESSION);
}

/* Protège une page : renvoie l'utilisateur ou redirige vers la connexion */
export async function requireUser() {
  const u = await getUser();
  if (!u) {
    location.replace('connexion.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
    return new Promise(() => {}); /* la page s'arrête là */
  }
  return u;
}

/* ---------- Photo de profil ---------- */
/* Redimensionne l'image (carré 320 px, JPEG) pour qu'elle reste légère */
export function resizeImage(file, size = 320) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error('Image illisible'))), 'image/jpeg', 0.85);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error('Ce fichier n’est pas une image lisible.'));
    img.src = URL.createObjectURL(file);
  });
}

/* Envoie la photo ; renvoie son adresse publique (ou une image intégrée en prototype) */
export async function uploadAvatar(uid, file) {
  const blob = await resizeImage(file);
  if (LIVE) {
    const sb = await supabase();
    const path = `${uid}/avatar.jpg`;
    const { error } = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
    if (error) throw new Error('Envoi de la photo impossible : ' + error.message);
    return sb.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
  }
  return new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
}
export async function removeAvatar(uid) {
  if (LIVE) { const sb = await supabase(); await sb.storage.from('avatars').remove([`${uid}/avatar.jpg`]); }
}

/* ---------- Compte ---------- */
export async function changeEmail(email) {
  if (!LIVE) throw new Error('Disponible une fois la base de données branchée.');
  const sb = await supabase();
  const { error } = await sb.auth.updateUser({ email: email.trim().toLowerCase() });
  if (error) throw new Error(error.message);
}
export async function signOutEverywhere() {
  if (LIVE) { const sb = await supabase(); await sb.auth.signOut({ scope: 'global' }); }
  try { localStorage.removeItem('tcfclub.session'); } catch (e) { /* rien */ }
}
export async function lastSignIn() {
  if (!LIVE) return null;
  const sb = await supabase();
  const { data } = await sb.auth.getUser();
  return data.user?.last_sign_in_at || null;
}
