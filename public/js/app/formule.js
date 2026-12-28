/* ==========================================================================
   Choix de formule : sélection → connexion si besoin → enregistrement dans le profil
   Pas de paiement en ligne pour l'instant : l'équipe recontacte l'élève.
   ========================================================================== */
import { PLANS, planById } from '../plans.js';
import { getUser } from './auth.js';
import { useUser, pull, getProfile, setProfile } from './store.js';

const root = document.getElementById('fm');
const params = new URLSearchParams(location.search);
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
window.dataLayer = window.dataLayer || [];
const track = (e, d = {}) => window.dataLayer.push({ event: 'formule_' + e, ...d });

const user = await getUser();
if (user) { useUser(user.uid); await pull(); }
const profile = user ? getProfile() : null;
let chosen = params.get('f') && planById(params.get('f')) && !planById(params.get('f')).pending ? params.get('f') : (profile?.plan?.id || '');

function render(done = false) {
  const current = profile?.plan?.id;
  if (done) {
    const p = planById(chosen);
    root.innerHTML = `<section class="lt-card fade-in" aria-labelledby="ok-t">
      <span class="eyebrow-sm">Formule enregistrée</span>
      <h1 id="ok-t">Merci${profile?.firstName ? ' ' + esc(profile.firstName) : ''} ! Vous avez choisi « ${esc(p.name)} ».</h1>
      <p class="lt-lead">${esc(p.price)} ${esc(p.per)}. Le paiement en ligne arrive bientôt : notre équipe vous contacte${profile?.phone ? ' sur WhatsApp' : ' par e-mail'} pour finaliser votre inscription.</p>
      ${profile?.phone ? '' : '<p class="note-small">Pour être recontacté plus vite, ajoutez votre numéro WhatsApp dans votre profil.</p>'}
      <a class="btn btn--lg btn--block" href="tableau-de-bord.html">Aller à mon espace élève</a>
      ${profile?.phone ? '' : '<a class="btn btn--block btn--outline" href="profil.html">Ajouter mon numéro WhatsApp</a>'}
    </section>`;
    return;
  }
  root.innerHTML = `<section class="fm-wrap fade-in" aria-labelledby="fm-t">
    <div class="fm-head"><span class="eyebrow-sm">Parcours et tarifs</span><h1 id="fm-t">Choisissez votre formule</h1><p class="lt-lead">Sans engagement. Vous pouvez changer de formule chaque mois.</p></div>
    <div class="fm-list" role="radiogroup" aria-label="Formules">
      ${PLANS.map((p) => `<button type="button" class="fm-plan${p.featured ? ' is-featured' : ''}" role="radio" aria-checked="${chosen === p.id}" data-id="${p.id}"${p.pending ? ' disabled aria-disabled="true"' : ''}>
        <span class="fm-plan__radio" aria-hidden="true"></span>
        <span class="fm-plan__body"><span class="fm-plan__name">${esc(p.name)}${p.featured ? ' <em>La plus complète</em>' : ''}${p.pending ? ' <em class="is-soon">Bientôt</em>' : ''}${current === p.id ? ' <em class="is-current">Votre formule</em>' : ''}</span><span class="fm-plan__text">${esc(p.text)}</span></span>
        <span class="fm-plan__price">${p.price ? `<b>${esc(p.price)}</b><small>${esc(p.per)}</small>` : '<small>Tarif bientôt disponible</small>'}</span>
      </button>`).join('')}
    </div>
    <div class="fm-foot">
      <button type="button" class="btn btn--lg btn--block" id="go"${chosen ? '' : ' disabled'}>${!chosen ? 'Choisissez une formule' : user ? (current === chosen ? 'Garder cette formule' : 'Confirmer mon choix') : 'Continuer : créer mon compte'}</button>
      <p class="note-small lt-center">Aucun paiement maintenant. Prix affichés en « $ » : devise à confirmer.</p>
    </div>
  </section>`;
  root.querySelectorAll('.fm-plan:not([disabled])').forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.id; render(); root.querySelector(`[data-id="${chosen}"]`).focus(); }));
  document.getElementById('go').addEventListener('click', () => {
    if (!chosen) return;
    track('choisie', { formule: chosen, connecte: !!user });
    if (!user) { location.href = 'connexion.html?next=' + encodeURIComponent('formule.html?f=' + chosen + '&confirmer=1'); return; }
    const p = planById(chosen);
    setProfile({ plan: { id: p.id, name: p.name, price: p.price, per: p.per, chosenAt: new Date().toISOString(), status: 'a_finaliser' } });
    render(true);
  });
}

/* Retour de la connexion avec ?confirmer=1 : on enregistre directement le choix */
if (user && params.get('confirmer') && chosen && profile) {
  const p = planById(chosen);
  setProfile({ plan: { id: p.id, name: p.name, price: p.price, per: p.per, chosenAt: new Date().toISOString(), status: 'a_finaliser' } });
  track('choisie', { formule: chosen, connecte: true });
  render(true);
} else render();
