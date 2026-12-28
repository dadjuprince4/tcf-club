/* ==========================================================================
   Navigation : ombre de l'en-tête, menu mobile, lien actif, barre collante
   ========================================================================== */
import { t } from './strings.js';

export function initNav() {
  const header = document.getElementById('header');
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('mobile-menu');
  const desktop = window.matchMedia('(min-width: 1180px)');

  /* --- Ombre de l'en-tête au défilement --- */
  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    header.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(3) : 0);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* --- Menu mobile --- */
  const setOpen = (open, { returnFocus = false } = {}) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', t(open ? 'menu.close' : 'menu.open'));
    menu.classList.toggle('is-open', open);
    /* hauteur exacte sous l'en-tête (le bandeau d'annonce peut être visible au-dessus) */
    if (open) menu.style.setProperty('--menu-h', Math.max(280, window.innerHeight - header.getBoundingClientRect().bottom) + 'px');
    document.documentElement.classList.toggle('no-scroll', open);
    /* `inert` : le menu fermé ne reçoit ni focus clavier ni lecteur d'écran */
    menu.inert = !open;
    if (!open && returnFocus) toggle.focus();
  };
  setOpen(false);
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  /* glisser le panneau vers le haut ne doit pas faire défiler la page derrière */
  document.getElementById('menu-backdrop')?.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setOpen(false, { returnFocus: true });
  });
  document.addEventListener('click', (e) => {
    if (toggle.getAttribute('aria-expanded') === 'true' && !header.contains(e.target)) setOpen(false);
  });
  const onBreakpoint = () => { if (desktop.matches) setOpen(false); };
  desktop.addEventListener ? desktop.addEventListener('change', onBreakpoint) : desktop.addListener(onBreakpoint);

  /* --- Lien actif selon la section visible --- */
  const links = [...document.querySelectorAll('.nav__link[data-nav], .m-link[data-nav]')];
  const sections = links.map((l) => document.getElementById(l.dataset.nav)).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((l) => { if (l.dataset.nav === en.target.id) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current'); });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    sections.forEach((s) => spy.observe(s));
    /* aucune section « active » quand on revient en haut de page */
    const hero = document.getElementById('hero');
    if (hero) new IntersectionObserver(([en]) => { if (en.isIntersecting) links.forEach((l) => l.removeAttribute('aria-current')); }, { rootMargin: '-40% 0px -55% 0px' }).observe(hero);
  }

  /* --- Barre d'action collante (mobile) : visible après le hero, masquée près de la conclusion --- */
  const bar = document.getElementById('sticky-cta');
  const hero = document.getElementById('hero');
  const end = [document.getElementById('cta-final'), document.querySelector('.site-footer')].filter(Boolean);
  if (bar && hero && 'IntersectionObserver' in window) {
    const link = bar.querySelector('a');
    let pastHero = false;
    let atEnd = false;
    const update = () => {
      const show = pastHero && !atEnd;
      bar.classList.toggle('is-shown', show);
      bar.setAttribute('aria-hidden', String(!show));
      link.tabIndex = show ? 0 : -1;
    };
    new IntersectionObserver(([en]) => { pastHero = !en.isIntersecting && en.boundingClientRect.top < 0; update(); }).observe(hero);
    const endState = new Map();
    const endObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => endState.set(en.target, en.isIntersecting));
      atEnd = [...endState.values()].some(Boolean);
      update();
    });
    end.forEach((el) => endObs.observe(el));
  }
}
