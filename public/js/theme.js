/* Mode clair / sombre
   - Par défaut : suit le réglage du téléphone ou de l'ordinateur.
   - Le bouton soleil/lune force un choix, mémorisé (localStorage tcfclub.theme).
   Le thème initial est posé par un petit script dans <head> (pas de flash blanc). */
const KEY = 'tcfclub.theme';
const mq = matchMedia('(prefers-color-scheme: dark)');
const stored = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
const current = () => document.documentElement.dataset.theme || (mq.matches ? 'dark' : 'light');
const EN = () => document.documentElement.lang === 'en';

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.6A8.3 8.3 0 0 1 9.4 3.8a8.3 8.3 0 1 0 10.8 10.8Z"/></svg>';

/* Logos : version claire (texte blanc) en mode sombre */
const SWAP = [['tcf-club-horizontal-compact.svg', 'tcf-club-horizontal-compact-sombre.svg'], ['tcf-club-symbole.svg', 'tcf-club-symbole-blanc.svg']];
function logos() {
  const dark = current() === 'dark';
  document.querySelectorAll('img.brand__logo, img.brand__sym').forEach((img) => {
    const src = img.getAttribute('src') || '';
    for (const [light, alt] of SWAP) {
      if (dark && src.endsWith(light)) img.setAttribute('src', src.slice(0, -light.length) + alt);
      else if (!dark && src.endsWith(alt)) img.setAttribute('src', src.slice(0, -alt.length) + light);
    }
  });
}
function apply(t) {
  document.documentElement.dataset.theme = t;
  logos();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === 'dark' ? '#0C1520' : '#174A7E';
  document.querySelectorAll('.theme-btn').forEach(paint);
}
function paint(b) {
  const dark = current() === 'dark';
  b.innerHTML = dark ? SUN : MOON;
  const label = dark ? (EN() ? 'Switch to light mode' : 'Passer en mode clair') : (EN() ? 'Switch to dark mode' : 'Passer en mode sombre');
  b.setAttribute('aria-label', label); b.title = label;
}
function button() {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'theme-btn'; b.setAttribute('data-noi18n', '');
  b.addEventListener('click', () => {
    const t = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, t); } catch (e) { /* stockage indisponible */ }
    document.documentElement.classList.add('theme-anim');
    apply(t);
    setTimeout(() => document.documentElement.classList.remove('theme-anim'), 400);
  });
  paint(b);
  return b;
}
/* Emplacements : juste après le bouton de langue ; dans l'espace équipe (sans bouton de langue), dans l'en-tête */
function place() {
  logos();
  document.querySelectorAll('.lang-switch').forEach((ls) => {
    if (ls.nextElementSibling?.classList.contains('theme-btn')) return;
    ls.after(button());
  });
  document.querySelectorAll('#adm-top .app-top__right, #adm-side .side__brand').forEach((h) => {
    if (h.querySelector('.theme-btn')) return;
    h.prepend(button());
  });
}

apply(current());
mq.addEventListener?.('change', (e) => { if (!stored()) apply(e.matches ? 'dark' : 'light'); });
let queued = false;
new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; place(); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place); else place();
