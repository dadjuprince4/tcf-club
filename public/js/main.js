/* ==========================================================================
   TCF CLUB — point d'entrée de la page d'accueil
   ========================================================================== */
import { SITE } from './config.js';
import { t } from './strings.js';
import { initRoutes } from './routes.js';
import { initNav } from './nav.js';
import { initPlan } from './plan.js';
import { initQuiz } from './quiz.js';
import { initReveal } from './reveal.js';
import { initTimeline } from './timeline.js';
import { initAccountHeader } from './account-header.js';
import { initExaminers } from './exam/home.js';

const $ = (sel) => document.querySelector(sel);

/* Applique les valeurs de SITE (config.js) : n'affiche que ce qui est réellement renseigné */
function applySiteConfig() {
  if (SITE.sessionMonth) {
    $('#announce-text').textContent = t('announce').replace('{month}', ` en ${SITE.sessionMonth} ${SITE.sessionYear}`);
  }

  const preply = $('[data-config="preply"]');
  if (preply && SITE.preply.rating && SITE.preply.reviews) {
    $('[data-preply-rating]').textContent = SITE.preply.rating;
    $('[data-preply-reviews]').textContent = SITE.preply.reviews;
    preply.hidden = false;
  }

  /* Carte « Préparation à l'examen » : active seulement quand le prix est confirmé */
  const pending = $('[data-pending]');
  if (pending && SITE.priceNewPlan) {
    $('[data-price-new]').textContent = SITE.priceNewPlan;
    $('[data-price-new-per]').hidden = false;
    $('[data-pending-tag]').textContent = 'NOUVEAU';
    pending.classList.remove('is-pending');
    pending.removeAttribute('data-pending');
    pending.removeAttribute('aria-disabled');
    pending.removeAttribute('tabindex');
  }

  const wa = $('[data-contact="whatsapp"]');
  if (wa && SITE.contact.whatsapp) { wa.querySelector('[data-contact-value]').textContent = SITE.contact.whatsapp; wa.hidden = false; }
  const mail = $('[data-contact="email"]');
  if (mail && SITE.contact.email) {
    const a = mail.querySelector('[data-contact-value]');
    a.textContent = SITE.contact.email;
    a.href = 'mailto:' + SITE.contact.email;
    mail.hidden = false;
  }

  if (SITE.coachPhoto) {
    const img = $('#coach-photo');
    img.src = SITE.coachPhoto;
    img.alt = 'Stéphane, professeur formé au TCF et au TEF';
    $('#coach-badge').hidden = true;
  }

  /* Témoignages : la section n'apparaît que s'il existe de vrais avis.
     Aperçu de mise en page pour le développement : ajouter ?demo=temoignages à l'adresse
     (contenus fictifs, signalés comme tels, jamais affichés sans ce paramètre). */
  const section = $('#temoignages');
  let items = Array.isArray(SITE.testimonials) ? SITE.testimonials : [];
  const demo = new URLSearchParams(location.search).get('demo') === 'temoignages';
  if (demo && !items.length) {
    items = [1, 2, 3].map((n) => ({ text: "Texte d'exemple pour visualiser la mise en page d'un témoignage.", name: 'Prénom Nom', meta: 'Aperçu ' + n, result: 'NCLC 7' }));
    $('#quotes-demo').hidden = false;
  }
  if (section && items.length) {
    const initials = (n) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    const quotes = $('#quotes');
    quotes.replaceChildren(...items.map((q) => {
      const fig = document.createElement('figure');
      fig.className = 'quote';
      fig.setAttribute('role', 'listitem');
      if (q.result) { const b = document.createElement('span'); b.className = 'quote__badge'; b.textContent = q.result; fig.append(b); }
      const bq = document.createElement('blockquote');
      bq.textContent = q.text;
      const cap = document.createElement('figcaption');
      const av = document.createElement('span');
      av.className = 'quote__avatar';
      av.setAttribute('aria-hidden', 'true');
      if (q.avatar) { const img = document.createElement('img'); img.src = q.avatar; img.alt = ''; img.loading = 'lazy'; av.append(img); }
      else av.textContent = initials(q.name);
      const who = document.createElement('span');
      const name = document.createElement('strong'); name.textContent = q.name;
      const meta = document.createElement('small'); meta.textContent = q.meta || '';
      who.append(name, meta);
      cap.append(av, who);
      fig.append(bq, cap);
      return fig;
    }));
    section.hidden = false;
    document.querySelectorAll('[data-show-with="temoignages"]').forEach((el) => { el.hidden = false; });

    /* Points de repère du carrousel (mobile) */
    const dots = $('#quotes-dots');
    const cards = [...quotes.children];
    dots.replaceChildren(...cards.map(() => document.createElement('i')));
    const sync = () => {
      const c = quotes.getBoundingClientRect().left + quotes.clientWidth / 2;
      let best = 0, d = Infinity;
      cards.forEach((el, i) => { const r = el.getBoundingClientRect(); const dd = Math.abs(r.left + r.width / 2 - c); if (dd < d) { d = dd; best = i; } });
      [...dots.children].forEach((x, i) => x.classList.toggle('is-on', i === best));
    };
    quotes.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    sync();
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
}

applySiteConfig();
initRoutes();
initAccountHeader();
initNav();
initPlan();
initQuiz();
initReveal();
initTimeline();
initExaminers();
