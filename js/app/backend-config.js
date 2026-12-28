/* ==========================================================================
   Branchement de la base de données (Supabase · projet « TCF Club », Paris)
   Clé « publishable » : faite pour être publique (les règles RLS protègent les données).
   Si le serveur est injoignable (aperçu hors ligne, réseau bloqué), l'espace élève
   repasse automatiquement en MODE PROTOTYPE (données gardées dans le navigateur).
   ========================================================================== */
export const SUPABASE_URL = 'https://kwysrmvelcpbtzozwbsk.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_chBbvXG_8r62CrhU4P7Ehw_bODiNnzD';
const CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_KEY);

/* Vérifie une seule fois que le serveur répond (3 s maximum) */
async function reachable() {
  if (!CONFIGURED) return false;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3000);
    const r = await fetch(SUPABASE_URL + '/auth/v1/health', { headers: { apikey: SUPABASE_KEY }, signal: ctl.signal });
    clearTimeout(t);
    return r.ok;
  } catch (e) { return false; }
}
/* Résultat gardé pour la session de navigation : la vérification ne coûte qu'une fois */
let cached = null;
try { cached = sessionStorage.getItem('tcfclub.live'); } catch (e) { /* rien */ }
export const LIVE = cached === null ? await reachable() : cached === '1';
try { sessionStorage.setItem('tcfclub.live', LIVE ? '1' : '0'); } catch (e) { /* rien */ }
if (CONFIGURED && !LIVE) console.info('TCF Club : serveur injoignable ici, mode prototype.');
