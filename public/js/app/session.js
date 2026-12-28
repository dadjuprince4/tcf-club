/* Démarrage commun des pages de l'espace élève : connecté + profil rempli, sinon redirection */
import { requireUser } from './auth.js';
import { useUser, pull, getProfile } from './store.js';

export async function boot() {
  const user = await requireUser();
  useUser(user.uid);
  await pull();
  const profile = getProfile();
  if (!profile || !profile.done) {
    location.replace('connexion.html?etape=profil&next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
    return new Promise(() => {});
  }
  return { user, profile };
}
