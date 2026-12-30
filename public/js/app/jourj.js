/* ==========================================================================
   Répétition du jour J : les deux épreuves de compréhension d'affilée,
   la liste de la veille, et une minute de respiration guidée contre le stress.
   ========================================================================== */
import { initShell, examAt } from './shell.js';
import { icon } from './icons.js';
import { boot } from './session.js';
import { load, setProfile } from './store.js';
import { loadManifest } from './series/index.js';
import { nclcFor, nclcLabel } from './scoring.js';
import { autoTour, helpButton } from './tour.js';

const session = await boot();
initShell(session);
const main = document.getElementById('main');
const D = load();
const P = D.profile;
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const [mCO, mCE] = await Promise.all([loadManifest('co'), loadManifest('ce')]);
const exams = D.attempts.filter((a) => a.mode === 'examen');
const fresh = (man, sk) => (man.find((m) => m.ready && !exams.some((a) => a.skill === sk && a.serie === m.n)) || man.filter((m) => m.ready).at(-1) || { n: 1 }).n;
const nCO = fresh(mCO, 'co'), nCE = fresh(mCE, 'ce');
const exam = examAt(P);
const days = exam ? Math.ceil((exam - new Date()) / 86400000) : null;
const lastOf = (sk) => exams.filter((a) => a.skill === sk).sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1);

const CHECK = [
  ['id', 'Ma pièce d’identité valide est prête (la même qu’à l’inscription).'],
  ['conv', 'J’ai ma convocation et l’adresse exacte du centre.'],
  ['route', 'J’ai repéré le trajet et je prévois d’arriver en avance.'],
  ['sleep', 'Je me couche tôt la veille : pas de révision tard le soir.'],
  ['food', 'Repas léger et une bouteille d’eau pour le matin.'],
  ['rehearsal', 'J’ai fait une répétition générale cette semaine.']
];

function render() {
  const ticks = P.jourj || {};
  const doneN = CHECK.filter(([k]) => ticks[k]).length;
  const lc = lastOf('co'), le = lastOf('ce');
  main.innerHTML = `
  <section class="jj-hero fade-in">
    <div class="jj-hero__txt"><span class="eyebrow-sm">${days !== null && days >= 0 ? (days === 0 ? 'C’est aujourd’hui' : `Examen dans ${days} jour${days > 1 ? 's' : ''}`) : 'Avant l’examen'}</span>
      <h1>La répétition du jour J</h1>
      <p>Les deux épreuves de compréhension d’affilée, chronométrées, comme le matin de l’examen. Idéalement la semaine d’avant : vous saurez comment vous tenez sur la durée, et il n’y aura plus de surprise.</p></div>
    <ol class="jj-steps">
      <li><span>1</span><div><b>Compréhension orale</b><small>Série ${nCO} · 35 min · une seule écoute</small></div></li>
      <li><span>2</span><div><b>Pause de 2 minutes</b><small>Eau, respiration, on repart</small></div></li>
      <li><span>3</span><div><b>Compréhension écrite</b><small>Série ${nCE} · 60 min</small></div></li>
      <li><span>4</span><div><b>Expression orale</b><small><a class="jj-link" href="expression-orale.html">Enregistrez vos 3 tâches</a>, corrigées par le professeur</small></div></li>
    </ol>
    <a class="btn btn--lg" href="test.html?serie=co-${nCO}&amp;mode=examen&amp;then=ce-${nCE}">Lancer la répétition (1 h 35) ${icon('arrow')}</a>
    <p class="note-small">Choisissez un moment calme, casque sur les oreilles, téléphone en mode avion. Vos erreurs iront dans votre carnet.</p>
  </section>

  <div class="jj-grid">
    <section class="card fade-in" style="--d:1" aria-labelledby="jj-c">
      <div class="card__head"><h2 id="jj-c">La liste de la veille</h2><span class="pill ${doneN === CHECK.length ? 'pill--ok' : ''}">${doneN}/${CHECK.length}</span></div>
      <ul class="jj-check">${CHECK.map(([k, t]) => `<li><button type="button" class="tick" data-k="${k}" aria-pressed="${!!ticks[k]}">${icon('check')}</button><span>${t}</span></li>`).join('')}</ul>
      <p class="note-small">Les consignes exactes (pièces acceptées, heure d’arrivée) figurent sur votre convocation : c’est elle qui fait foi.</p>
    </section>

    <section class="card jj-breath fade-in" style="--d:2" aria-labelledby="jj-b">
      <div class="card__head"><h2 id="jj-b">Une minute pour faire baisser le stress</h2></div>
      <p class="note-small">Avant une épreuve, ou quand une question vous bloque : inspirez 4 secondes, retenez 4 secondes, soufflez 6 secondes.</p>
      <div class="breath" id="breath" aria-live="polite"><div class="breath__ring"><div class="breath__core"><b id="breath-word">Prêt ?</b><small id="breath-sec"></small></div></div></div>
      <button type="button" class="btn btn--sm btn--blue" id="breath-go">Commencer (1 min)</button>
    </section>

    <section class="card fade-in" style="--d:3" aria-labelledby="jj-r">
      <div class="card__head"><h2 id="jj-r">Vos derniers examens blancs</h2></div>
      <div class="jj-last">
        <div><span>Compréhension orale</span><b>${lc ? `${lc.score} / 699` : '–'}</b><small>${lc ? nclcLabel(nclcFor('co', lc.score)) : 'Pas encore passé'}</small></div>
        <div><span>Compréhension écrite</span><b>${le ? `${le.score} / 699` : '–'}</b><small>${le ? nclcLabel(nclcFor('ce', le.score)) : 'Pas encore passé'}</small></div>
      </div>
      <a class="card__link" href="tableau-de-bord.html">Voir ma jauge « Prêt pour l’examen »</a>
    </section>
  </div>`;

  main.querySelectorAll('.jj-check .tick').forEach((b) => b.addEventListener('click', () => {
    const t = { ...(P.jourj || {}) }; t[b.dataset.k] = !t[b.dataset.k];
    Object.assign(P, setProfile({ jourj: t })); render();
  }));
  document.getElementById('breath-go').addEventListener('click', breathe);
}

/* Respiration guidée 4-4-6, cinq cycles (≈ 1 min) */
let breathing = null;
function breathe() {
  const box = document.getElementById('breath'), word = document.getElementById('breath-word'), sec = document.getElementById('breath-sec'), btn = document.getElementById('breath-go');
  if (breathing) { clearInterval(breathing); breathing = null; box.className = 'breath'; word.textContent = 'Prêt ?'; sec.textContent = ''; btn.textContent = 'Commencer (1 min)'; return; }
  const PH = [['in', 'Inspirez', 4], ['hold', 'Retenez', 4], ['out', 'Soufflez', 6]];
  let cycle = 0, p = 0, left = PH[0][2];
  btn.textContent = 'Arrêter';
  const show = () => { box.className = 'breath is-' + PH[p][0]; box.style.setProperty('--dur', PH[p][2] + 's'); word.textContent = PH[p][1]; sec.textContent = left; };
  show();
  breathing = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      p += 1;
      if (p >= PH.length) { p = 0; cycle += 1; }
      if (cycle >= 5) { clearInterval(breathing); breathing = null; box.className = 'breath is-done'; word.textContent = 'Bravo'; sec.textContent = ''; btn.textContent = 'Recommencer'; return; }
      left = PH[p][2];
    }
    show();
  }, 1000);
}

render();
helpButton('jourj');
autoTour('jourj');
