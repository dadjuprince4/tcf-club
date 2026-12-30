/* ==========================================================================
   Branchement de la base de données (Supabase · projet « TCF Club », Paris)
   Clé « publishable » : faite pour être publique (les règles RLS protègent les données).
   Si le serveur est injoignable (aperçu hors ligne, réseau bloqué), l'espace élève
   repasse automatiquement en MODE PROTOTYPE (données gardées dans le navigateur).
   ========================================================================== */
export const SUPABASE_URL = 'https://kwysrmvelcpbtzozwbsk.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_chBbvXG_8r62CrhU4P7Ehw_bODiNnzD';
const CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY);

/* Où tourne le site ?
   - En ligne (Cloudflare, futur nom de domaine) : TOUJOURS le vrai serveur. Pas de repli en mode
     prototype, même si le réseau est lent au premier chargement (sinon un élève sur une connexion
     mobile lente se retrouverait avec ses données gardées dans son navigateur seulement).
   - Aperçu (claude.ai, ordinateur local) : on vérifie que le serveur répond ; sinon mode prototype. */
const HOST = (typeof location !== 'undefined' && location.hostname) || '';
const PREVIEW = !HOST || HOST === 'localhost' || HOST === '127.0.0.1' || /claude|anthropic|usercontent/i.test(HOST);

/* Vérifie une seule fois que le serveur répond (aperçu uniquement) */
async function reachable() {
  if (!CONFIGURED) return false;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(SUPABASE_URL + '/auth/v1/health', { headers: { apikey: SUPABASE_KEY }, signal: ctl.signal });
    clearTimeout(t);
    return r.ok;
  } catch (e) { return false; }
}
let cached = null;
try { cached = sessionStorage.getItem('tcfclub.live'); } catch (e) { /* rien */ }
/* L'espace équipe (et sa page de connexion) travaille TOUJOURS sur les vraies données, même dans l'aperçu */
const PATH = (typeof location !== 'undefined' && location.pathname + location.search) || '';
export const STAFF_PAGE = /\/admin(\.html)?(\?|$)|next=admin/.test(PATH);
export const LIVE = (!PREVIEW || STAFF_PAGE) ? CONFIGURED : (cached === null ? await reachable() : cached === '1');
try { if (PREVIEW && !STAFF_PAGE) sessionStorage.setItem('tcfclub.live', LIVE ? '1' : '0'); else sessionStorage.removeItem('tcfclub.live'); } catch (e) { /* rien */ }
if (CONFIGURED && !LIVE) console.info('TCF Club : serveur injoignable ici, mode prototype.');
