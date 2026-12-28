/* ==========================================================================
   Page d'accueil : remplace « Se connecter » par l'avatar de l'élève connecté.
   Lecture rapide de la session sans charger la bibliothèque Supabase ;
   celle-ci n'est chargée qu'au clic sur « Se déconnecter ».
   ========================================================================== */
const SB_KEY = 'sb-kwysrmvelcpbtzozwbsk-auth-token';
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

function currentUser() {
  const sb = read(SB_KEY);
  const u = sb?.user || sb?.currentSession?.user;
  if (u?.id) return { uid: u.id, email: u.email };
  const local = read('tcfclub.session');
  return local?.uid ? local : null;
}

export function initAccountHeader() {
  const user = currentUser();
  if (!user) return;
  document.documentElement.classList.add('is-logged');
  const profile = read('tcfclub.u.' + user.uid)?.profile || {};
  const name = profile.firstName || user.email.split('@')[0];
  const avatar = profile.photo
    ? `<img src="${esc(profile.photo)}" alt="" width="36" height="36">`
    : `<span>${esc(name.slice(0, 1).toUpperCase())}</span>`;

  /* Bureau : avatar + menu */
  const login = document.querySelector('.header-login');
  if (login) {
    const wrap = document.createElement('div');
    wrap.className = 'acct';
    wrap.innerHTML = `<button type="button" class="acct__btn" aria-haspopup="menu" aria-expanded="false" aria-controls="acct-menu" aria-label="Mon compte : ${esc(name)}">${avatar}</button>
      <div class="acct__menu" id="acct-menu" role="menu" hidden>
        <p class="acct__who"><strong>${esc(name)}</strong><small>${esc(user.email)}</small></p>
        <a role="menuitem" href="tableau-de-bord.html">Mon espace élève</a>
        <a role="menuitem" href="profil.html">Mon profil</a>
        <button role="menuitem" type="button" data-logout>Se déconnecter</button>
      </div>`;
    login.replaceWith(wrap);
    const btn = wrap.querySelector('.acct__btn'), menu = wrap.querySelector('.acct__menu');
    const set = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); set(menu.hidden); });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }

  /* « Commencer » devient « Mon espace » */
  document.querySelectorAll('.header-actions .btn--dot').forEach((a) => {
    a.setAttribute('href', 'tableau-de-bord.html');
    a.removeAttribute('data-route');
    a.firstChild.textContent = 'Mon espace ';
  });

  /* Menu mobile */
  const cta = document.querySelector('.mobile-menu__cta');
  if (cta) {
    cta.innerHTML = `<a class="m-acct" href="profil.html"><span class="m-acct__av">${avatar}</span><span><strong>${esc(name)}</strong><small>Voir mon profil</small></span></a>
      <a class="btn btn--lg btn--block" href="tableau-de-bord.html">Mon espace élève</a>
      <button type="button" class="btn btn--outline btn--block" data-logout>Se déconnecter</button>`;
  }

  document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-logout]')) return;
    const { signOut } = await import('./app/auth.js');
    await signOut();
    location.reload();
  });
}
