/* Coquille de l'espace élève : barre latérale (ordinateur), barre du haut +
   onglets + feuille « Plus » (mobile). La page déclare sa rubrique : <body data-page="tests"> */
import { injectIcons, icon } from './icons.js';
import { NAV, TABS } from './data.js';
import { signOut } from './auth.js';
import { mountBell } from './notify.js';
import { streakChip } from './engage.js';
import { setProfile } from './store.js';

const brand = `<a class="brand" href="index.html" aria-label="TCF Club : retour au site"><img class="brand__logo" src="assets/brand/tcf-club-horizontal-compact.svg" alt="TCF Club" width="152" height="34"><img class="brand__sym" src="assets/brand/tcf-club-symbole.svg" alt="" aria-hidden="true" width="40" height="34"></a>`;
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const initials = (n) => (n || '?').trim().slice(0, 1).toUpperCase();

/* Date et heure de l'examen (null si l'élève n'est pas encore inscrit) */
export function examAt(profile) {
  if (!profile?.examDate) return null;
  const d = new Date(`${profile.examDate}T${profile.examTime || '09:00'}`);
  return Number.isNaN(d.getTime()) ? null : d;
}
export const daysLeft = (profile) => { const d = examAt(profile); return d ? Math.max(0, Math.ceil((d - new Date()) / 86400000)) : null; };

function navHTML(page) {
  return `<nav class="side__nav" aria-label="Espace élève">${NAV.map((g) => `
    <div class="side__group"><p>${g.group}</p>${g.items.map((it) => `
      <a class="side__link" href="${it.href}"${it.id === page ? ' aria-current="page"' : ''}>${icon(it.icon)}<span>${it.label}</span></a>`).join('')}
    </div>`).join('')}
    <div class="side__group"><p>Mon compte</p>
      <a class="side__link" href="profil.html"${page === 'profil' ? ' aria-current="page"' : ''}>${icon('users')}<span>Mon profil</span></a>
      <a class="side__link" href="formule.html"${page === 'formule' ? ' aria-current="page"' : ''}>${icon('flag')}<span>Ma formule</span></a>
      <button type="button" class="side__link side__logout" data-logout>${icon('arrow')}<span>Se déconnecter</span></button>
    </div></nav>`;
}

/* Les deux gros boutons Orale / Écrite des pages Compréhensions et Expressions */
export function skillTabs(items, cur, label) {
  return `<div class="sk-tabs" role="tablist" aria-label="${label}">${items.map(([id, ic, name, sub]) => `<button type="button" role="tab" id="sk-${id}" data-sk="${id}" aria-selected="${id === cur}" aria-controls="sk-panel" tabindex="${id === cur ? 0 : -1}"><span class="sk-tabs__ic">${icon(ic)}</span><span><b>${name}</b><small>${sub}</small></span></button>`).join('')}</div>`;
}
export function wireSkillTabs(root, pick) {
  const all = [...root.querySelectorAll('[data-sk]')];
  const go = async (b) => { if (b.getAttribute('aria-selected') === 'true') return; await pick(b.dataset.sk); document.getElementById(b.id)?.focus({ preventScroll: true }); };
  all.forEach((b, i) => {
    b.addEventListener('click', () => go(b));
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(all[(i + 1) % all.length]); } });
  });
}

const av = (profile, name) => (profile.photo ? `<img src="${esc(profile.photo)}" alt="">` : esc(initials(name)));
let wired = false;

export function initShell({ user, profile }) {
  injectIcons();
  const page = document.body.dataset.page;
  const name = profile.firstName || user.email;
  const left = daysLeft(profile);
  /* Le fuseau suit l'appareil : les rappels arrivent à la bonne heure locale, même après un déménagement */
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone && profile.updatedAt && profile.timezone !== zone) { profile.timezone = zone; setProfile({ timezone: zone }); }

  document.getElementById('app-side').innerHTML = `
    <div class="side__brand">${brand}</div>
    <div class="side__me">
      <div class="side__me-top"><span class="avatar" aria-hidden="true">${av(profile, name)}</span>
        <div><strong>${esc(name)}</strong><small>Objectif NCLC ${profile.goal}</small></div></div>
      ${streakChip()}<div class="side__exam"><span>${left === null ? 'Date d’examen' : 'Examen dans'}</span><b>${left === null ? 'à choisir' : `J-${left}`}</b></div>
    </div>
    ${navHTML(page)}`;

  document.getElementById('app-top').innerHTML = `${brand}
    <div class="app-top__right">${streakChip()}${left !== null ? `<span class="pill pill--red">J-${left}</span>` : ''}<a class="avatar" href="profil.html" aria-label="Mon profil">${av(profile, name)}</a></div>`;

  mountBell(document.querySelector('#app-top .app-top__right'));
  mountBell(document.querySelector('#app-side .side__me-top'));

  const tabbar = document.getElementById('tabbar');
  tabbar.innerHTML = TABS.map((t) => `<a class="tab" href="${t.href}"${t.id === page ? ' aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`).join('')
    + `<button type="button" class="tab" id="more-btn" aria-haspopup="dialog" aria-controls="sheet" aria-expanded="false">${icon('grid')}<span>Plus</span></button>`;

  if (!wired) document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-logout]')) return;
    await signOut();
    location.href = 'index.html';
  });

  wired = true;
  /* Feuille « Plus » */
  const sheet = document.getElementById('sheet');
  sheet.innerHTML = `<div class="sheet__panel" role="dialog" aria-modal="true" aria-label="Toutes les rubriques"><div class="sheet__grip"></div>${navHTML(page)}</div>`;
  const more = document.getElementById('more-btn');
  const setOpen = (open) => {
    sheet.classList.toggle('is-open', open);
    more.setAttribute('aria-expanded', String(open));
    sheet.inert = !open;
    document.documentElement.classList.toggle('no-scroll', open);
    if (open) sheet.querySelector('a')?.focus();
  };
  setOpen(false);
  more.addEventListener('click', () => setOpen(true));
  sheet.addEventListener('click', (e) => { if (e.target === sheet) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('is-open')) { setOpen(false); more.focus(); } });
}

/* Courbe des scores en SVG (aucune bibliothèque) */
export function trendSVG(points, goal, { height = 150 } = {}) {
  if (!points.length) return '<p class="trend-empty">Pas encore de résultat. Passez une série en mode examen pour voir votre courbe.</p>';
  const W = 360, H = height, pad = { l: 30, r: 8, t: 16, b: 22 };
  const vals = points.map((p) => p.score).concat(goal ? [goal] : []);
  const min = Math.max(0, Math.floor((Math.min(...vals) - 30) / 50) * 50);
  const max = Math.min(699, Math.ceil((Math.max(...vals) + 30) / 50) * 50);
  const x = (i) => pad.l + 10 + (points.length === 1 ? (W - pad.l - pad.r - 20) / 2 : i * (W - pad.l - pad.r - 20) / (points.length - 1));
  const y = (v) => pad.t + (1 - (v - min) / (max - min || 1)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${H - pad.b} L${x(0).toFixed(1)},${H - pad.b} Z`;
  const steps = [0, 1, 2, 3].map((k) => Math.round(min + k * (max - min) / 3));
  const grid = steps.map((v) => `<line class="trend__grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 4}">${v}</text>`).join('');
  const g = goal ? `<line class="trend__goal" x1="${pad.l}" x2="${W - pad.r}" y1="${y(goal)}" y2="${y(goal)}"/><text class="trend__goal-label" x="${W - pad.r}" y="${y(goal) - 6}" text-anchor="end">Objectif ${goal}</text>` : '';
  const pts = points.map((p, i) => `<circle class="trend__pt" cx="${x(i)}" cy="${y(p.score)}" r="5"><title>${p.label} : ${p.score} / 699</title></circle>`).join('');
  const labels = points.map((p, i) => `<text x="${x(i)}" y="${H - 4}" text-anchor="middle">${p.short}</text>`).join('');
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution des scores : ${points.map((p) => p.score).join(', ')} sur 699">
    <defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#174A7E" stop-opacity=".18"/><stop offset="1" stop-color="#174A7E" stop-opacity="0"/></linearGradient></defs>
    ${grid}${g}<path class="trend__area" d="${area}"/><path class="trend__line" d="${line}"/>${pts}${labels}</svg>`;
}
