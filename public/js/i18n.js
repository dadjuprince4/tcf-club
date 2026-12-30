/* ==========================================================================
   TCF Club — langue de l'interface (français / anglais)
   Le site est écrit en français. En anglais, ce script traduit l'interface
   à la volée (textes, placeholders, aria-label, title) à partir de
   js/i18n-en.js, y compris le contenu ajouté plus tard par les scripts.
   Le contenu des tests (documents, questions, choix, transcriptions,
   explications) reste toujours en français : c'est l'examen.
   Choix : localStorage « tcfclub.lang », sinon langue du navigateur.
   ========================================================================== */
import { EN, PATTERNS } from './i18n-en.js';
import { EN_BOOKING } from './i18n-booking.js';
for (const k in EN_BOOKING) if (EN[k] === undefined) EN[k] = EN_BOOKING[k];

const KEY = 'tcfclub.lang';
export function getLang() {
  try { const v = localStorage.getItem(KEY); if (v === 'fr' || v === 'en') return v; } catch (e) { /* stockage indisponible */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch (e) { /* rien */ }
  location.reload();
}
const LANG = getLang();
document.documentElement.lang = LANG;

/* Zones jamais traduites : contenu pédagogique en français */
const SKIP = '[data-noi18n], script, style, svg, code, .q-doc, .q-text, #q-opts, .options, .transcript, .live, .lt-q, .lt-opts, .fb__why, .q-expl, .vocab, .lt-doc, .brand__name, .notes';
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const NUM = /\d+(?:[.,]\d+)?/g;
const norm = (s) => s.replace(/\s+/g, ' ').trim();

/* Mode collecte (outil interne) : window.__I18N_COLLECT = new Set() avant le chargement */
const COLLECT = window.__I18N_COLLECT;

function tr(raw) {
  const s = norm(raw);
  if (!s || !/[A-Za-zÀ-ÿ]/.test(s)) return null;
  const tpl = s.replace(NUM, '{#}');
  if (COLLECT) { COLLECT.add(tpl); return null; }
  let out = EN[s];
  if (out === undefined && tpl !== s && EN[tpl] !== undefined) {
    const nums = s.match(NUM) || [];
    let i = 0;
    out = EN[tpl].replace(/\{(\d)\}|\{#\}/g, (m, k) => (k !== undefined ? nums[+k] : nums[i++]) ?? '');
  }
  if (out === undefined) {
    for (const [re, rep] of PATTERNS) { if (re.test(s)) { out = s.replace(re, rep); break; } }
  }
  if (out === undefined) return null;
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + out + trail;
}

function skip(el) { return !el || (el.closest && el.closest(SKIP)); }

function doText(node) {
  if (skip(node.parentElement) || node.parentElement.tagName === 'TEXTAREA') return;
  const t = tr(node.nodeValue);
  if (t !== null && t !== node.nodeValue) node.nodeValue = t;
}
function doEl(el) {
  if (el.nodeType !== 1 || skip(el)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) { const t = tr(v); if (t !== null && t !== v) el.setAttribute(a, t); }
  }
  if (el.tagName === 'INPUT' && (el.type === 'submit' || el.type === 'button') && el.value) {
    const t = tr(el.value); if (t !== null) el.value = t;
  }
}
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1 || skip(root)) return;
  doEl(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
  });
  let n;
  while ((n = it.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
}

/* Bouton de langue : dans l'en-tête de chaque type de page */
const SLOTS = [['.header-actions', 'prepend'], ['.lt-top .lt-quit', 'before'], ['.site-header__bar', 'append'], ['.app-top__right', 'prepend'], ['.side__brand', 'append']];
function switchEl() {
  const w = document.createElement('div');
  w.className = 'lang-switch';
  w.setAttribute('data-noi18n', '');
  w.setAttribute('role', 'group');
  w.setAttribute('aria-label', LANG === 'en' ? 'Language' : 'Langue');
  w.innerHTML = ['en', 'fr'].map((l) => `<button type="button" data-lang="${l}" aria-pressed="${l === LANG}" lang="${l}">${l.toUpperCase()}</button>`).join('');
  w.addEventListener('click', (e) => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== LANG) setLang(b.dataset.lang); });
  return w;
}
function placeSwitch() {
  for (const [sel, how] of SLOTS) {
    document.querySelectorAll(sel).forEach((host) => {
      const parent = how === 'before' ? host.parentElement : host;
      if (parent.querySelector('.lang-switch') || parent.closest('.lang-switch-host')) return;
      parent.classList.add('lang-switch-host');
      const el = switchEl();
      if (how === 'prepend') host.prepend(el); else if (how === 'append') host.append(el); else host.before(el);
    });
  }
}

function start() {
  placeSwitch();
  if (LANG === 'en' || COLLECT) {
    walk(document.body);
    const t = tr(document.title); if (t) document.title = t;
  }
  document.documentElement.classList.remove('i18n-wait');
  new MutationObserver((muts) => {
    let added = false;
    for (const m of muts) {
      if (m.type === 'characterData') { if (LANG === 'en' || COLLECT) doText(m.target); continue; }
      if (m.type === 'attributes') { if (LANG === 'en' || COLLECT) doEl(m.target); continue; }
      m.addedNodes.forEach((n) => { added = true; if (LANG === 'en' || COLLECT) walk(n); });
    }
    if (added) placeSwitch();
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
setTimeout(() => document.documentElement.classList.remove('i18n-wait'), 1500);
