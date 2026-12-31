/* ==========================================================================
   Visites guidées : une par page (tableau de bord, tests, série, oral…)
   - Chaque visite se lance seule la première fois que l'élève arrive sur la page
     (mémorisé dans profile.tours[id]).
   - Relançable avec le bouton « Visite guidée » (tableau de bord) ou le bouton « ? ».
   - Textes en français ou en anglais selon la langue de la page.
   - Bulles animées : projecteur sur l'élément, mascotte, points de progression.
   Clavier : → / Entrée = suivant, ← = précédent, Échap = quitter.
   ========================================================================== */
import { load, setProfile } from './store.js';
import { celebrate } from './engage.js';

const EN = () => document.documentElement.lang === 'en';
const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
const pick = (sels) => { for (const s of sels) { const el = [...document.querySelectorAll(s)].find(visible); if (el) return el; } return null; };

/* Chaque étape : cibles possibles (la première visible gagne : ordinateur puis mobile), emoji, textes FR/EN.
   only: 'co' | 'ce' → étape montrée seulement pour cette épreuve. */
const TOURS = {
  dashboard: [
  { at: null, e: '👋',
    fr: ['Bienvenue sur TCF Club !', 'En une minute, je vous montre où tout se trouve. Vous pourrez relancer cette visite quand vous voulez.'],
    en: ['Welcome to TCF Club!', 'In one minute, I’ll show you where everything is. You can replay this tour anytime.'] },
  { at: ['#today .today__streak'], e: '🔥',
    fr: ['Votre série de jours', 'Travaillez un peu chaque jour pour faire grandir la flamme. Une seule question suffit pour la garder.'],
    en: ['Your daily streak', 'Study a little every day to grow the flame. One question is enough to keep it alive.'] },
  { at: ['#today .today__daily'], e: '🎯',
    fr: ['Le défi du jour', 'Une question surprise d’une minute, chaque jour. Parfait pour s’échauffer !'],
    en: ['The daily challenge', 'A one-minute surprise question every day. Perfect to warm up!'] },
  { at: ['.resume-card'], e: '🧭',
    fr: ['Votre prochaine étape', 'Pas besoin de réfléchir : ce bouton vous emmène toujours vers la bonne activité.'],
    en: ['Your next step', 'No need to think: this button always takes you to the right activity.'] },
  { at: ['.ready-card'], e: '📈',
    fr: ['Prêt pour l’examen ?', 'Cette jauge se remplit avec vos résultats, compétence par compétence. Visez le vert partout !'],
    en: ['Ready for the exam?', 'This gauge fills up with your results, skill by skill. Aim for green everywhere!'] },
  { at: ['.side__link[href="tests.html"]', '.tab[href="tests.html"]'], e: '🎧',
    fr: ['Compréhensions', 'Les séries de compréhension orale et écrite, en mode entraînement (avec explications) ou examen (chronométré).'],
    en: ['Comprehension', 'Listening and reading series, in practice mode (with explanations) or exam mode (timed).'] },
  { at: ['.side__link[href="expression-orale.html"]', '.tab[href="expression-orale.html"]'], e: '🎙️',
    fr: ['Expressions', 'Parlez ou écrivez comme le jour J. Un professeur vous répond.'],
    en: ['Speaking and writing', 'Speak or write like on exam day. A teacher replies to you.'] },
  { at: ['.side__link[href="revision.html"]', '#more-btn'], e: '🧠',
    fr: ['Carnet d’erreurs', 'Vos erreurs reviennent au bon moment pour ne plus jamais les refaire.'],
    en: ['Mistakes notebook', 'Your mistakes come back at the right time so you never make them again.'] },
  { at: ['#app-side .bell', '#app-top .bell', '.bell'], e: '🔔',
    fr: ['Vos notifications', 'Les corrections de votre professeur arrivent ici. Activez les alertes dans votre profil pour les recevoir sur votre téléphone.'],
    en: ['Your notifications', 'Your teacher’s corrections arrive here. Turn on alerts in your profile to get them on your phone.'] },
  { at: ['.lang-switch'], e: '🌍',
    fr: ['Langue et thème', 'Passez de l’anglais au français, et du mode clair au mode sombre pour réviser le soir.'],
    en: ['Language and theme', 'Switch between English and French, and between light and dark mode for evening study.'] },
  { at: null, e: '🚀', last: true,
    fr: ['C’est parti !', 'Commencez par le défi du jour : une minute, et votre série démarre.'],
    en: ['Let’s go!', 'Start with the daily challenge: one minute, and your streak begins.'] }
],

  tests: [
    { at: null, e: '🎧',
      fr: ['Les compréhensions', 'C’est ici que vous vous entraînez à l’écoute et à la lecture. Je vous montre comment ça marche.'],
      en: ['Comprehension tests', 'This is where you practise listening and reading. Let me show you how it works.'] },
    { at: ['.sk-tabs'], e: '🔀',
      fr: ['Orale ou écrite', 'Choisissez l’épreuve : compréhension orale (écoute) ou compréhension écrite (lecture).'],
      en: ['Listening or reading', 'Pick the test: listening comprehension or reading comprehension.'] },
    { at: ['.serie.is-demo', '.series .serie:not(.is-empty)'], e: '▶️',
      fr: ['Choisissez une série', 'Touchez une série pour la commencer. Pas sûr ? Essayez d’abord la démo.'],
      en: ['Choose a series', 'Tap a series to start it. Not sure? Try the demo first.'] },
    { at: ['.legend'], e: '🎨',
      fr: ['Les couleurs', 'Vert : série faite en examen. Orange : série commencée, vous reprenez où vous en étiez.'],
      en: ['The colours', 'Green: series done in exam mode. Orange: series in progress, you’ll pick up where you left off.'] },
    { at: ['.dash-grid .card'], e: '📊',
      fr: ['Vos résultats', 'Vos 5 derniers examens blancs s’affichent ici, avec le score à viser pour votre objectif.'],
      en: ['Your results', 'Your last 5 mock exams show up here, with the score to aim for.'] },
    { at: null, e: '💡', last: true,
      fr: ['Deux modes', 'Entraînement : sans chrono, avec la correction et la transcription. Examen : chronométré, comme le jour J. Commencez par l’entraînement !'],
      en: ['Two modes', 'Practice: no timer, with corrections and the transcript. Exam: timed, like the real day. Start with practice!'] }
  ],
  'player-train': [
    { at: null, e: '📘',
      fr: ['Mode entraînement', 'Prenez votre temps : ici, chaque réponse est corrigée et expliquée tout de suite.'],
      en: ['Practice mode', 'Take your time: every answer is corrected and explained right away.'] },
    { at: ['.player'], e: '🔊', only: 'co',
      fr: ['Le lecteur audio', 'Appuyez sur lecture. La transcription apparaît en dessous, mot par mot, avec la traduction anglaise. Touchez un mot pour réécouter à partir de là.'],
      en: ['The audio player', 'Press play. The transcript appears below, word by word, with the English translation. Tap a word to replay from there.'] },
    { at: ['.q-doc'], e: '📄', only: 'ce',
      fr: ['Le document', 'Lisez le document. Après votre réponse, le passage qui donne la réponse sera surligné.'],
      en: ['The document', 'Read the document. After you answer, the passage with the answer gets highlighted.'] },
    { at: ['.say-btn--doc'], e: '🔊', only: 'ce',
      fr: ['Écoutez le texte', 'Touchez le haut-parleur pour entendre le document lu à voix haute, phrase par phrase. « Lent » ralentit la voix. Chaque réponse a aussi son petit haut-parleur.'],
      en: ['Listen to the text', 'Tap the speaker to hear the document read aloud, sentence by sentence. “Slow” slows the voice down. Each answer has its own small speaker too.'] },
    { at: ['#q-opts'], e: '👆',
      fr: ['Répondez', 'Touchez A, B, C ou D. La correction s’affiche aussitôt, avec l’explication et les mots importants.'],
      en: ['Answer', 'Tap A, B, C or D. The correction appears at once, with the explanation and key words.'] },
    { at: ['#qnav-toggle'], e: '🗂️',
      fr: ['Toutes les questions', 'Ouvrez la liste pour sauter à n’importe quelle question et voir vos bonnes et mauvaises réponses.'],
      en: ['All questions', 'Open the list to jump to any question and see your right and wrong answers.'] },
    { at: ['#next'], e: '➡️',
      fr: ['Question suivante', 'Passez à la suivante quand vous êtes prêt. Votre progression est sauvegardée : vous pouvez partir et revenir.'],
      en: ['Next question', 'Move on when you’re ready. Your progress is saved: you can leave and come back.'] },
    { at: null, e: '🧠', last: true,
      fr: ['Vos erreurs ne sont pas perdues', 'Chaque question ratée part dans votre carnet d’erreurs et reviendra au bon moment. Bonne série !'],
      en: ['Your mistakes aren’t lost', 'Every missed question goes to your mistakes notebook and comes back at the right time. Enjoy!'] }
  ],
  'player-exam': [
    { at: null, e: '⏱️',
      fr: ['Mode examen', 'Comme le jour J : chronométré, et la correction n’arrive qu’à la fin.'],
      en: ['Exam mode', 'Like the real day: timed, and the correction only comes at the end.'] },
    { at: ['#timer'], e: '⏳',
      fr: ['Le chrono', 'Le temps restant s’affiche ici. À zéro, l’examen se termine tout seul.'],
      en: ['The timer', 'Time left shows here. At zero, the exam ends on its own.'] },
    { at: ['.player'], e: '🎧', only: 'co',
      fr: ['Une seule écoute', 'Comme à l’examen, chaque document ne s’écoute qu’une fois. Concentrez-vous !'],
      en: ['One listen only', 'Like the real exam, each recording plays only once. Stay focused!'] },
    { at: ['#q-opts'], e: '👆',
      fr: ['Votre réponse', 'Choisissez une réponse. Vous pouvez la changer tant que vous restez sur la question.'],
      en: ['Your answer', 'Pick an answer. You can change it while you’re on the question.'] },
    { at: ['#flag'], e: '🚩',
      fr: ['À revoir', 'Un doute ? Marquez la question pour la retrouver facilement dans la liste.'],
      en: ['Flag for review', 'Not sure? Flag the question to find it easily in the list.'] },
    { at: ['#end'], e: '🏁', last: true,
      fr: ['Terminer', 'Quand vous avez fini, terminez l’examen pour voir votre score et votre NCLC estimé. Bonne chance !'],
      en: ['Finish', 'When you’re done, end the exam to see your score and estimated CLB. Good luck!'] }
  ],
  oral: [
    { at: null, e: '🎙️',
      fr: ['L’expression orale', 'Ici, vous vous enregistrez et un professeur vous répond par message vocal.'],
      en: ['Speaking', 'Here you record yourself and a teacher replies with a voice message.'] },
    { at: ['.sk-tabs'], e: '🔀',
      fr: ['Orale ou écrite', 'Choisissez avec ces deux boutons : parler ou écrire.'],
      en: ['Speaking or writing', 'Choose with these two buttons: speak or write.'] },
    { at: ['.or-tasks .or-task'], e: '1️⃣',
      fr: ['Les 3 tâches', 'Ce sont les 3 tâches de l’examen. Commencez par la tâche 1 : deux minutes, sans préparation.'],
      en: ['The 3 tasks', 'These are the 3 exam tasks. Start with task 1: two minutes, no preparation.'] },
    { at: ['[data-task="1"]'], e: '▶️',
      fr: ['Lancez-vous', 'Ce bouton ouvre la tâche avec un sujet. Vous pouvez changer de sujet avant de commencer.'],
      en: ['Get started', 'This button opens the task with a topic. You can change the topic before you start.'] },
    { at: ['#or-m'], e: '📬',
      fr: ['Vos enregistrements', 'Vos envois et les réponses vocales du professeur arrivent ici. Vous êtes prévenu dès qu’une correction est prête.'],
      en: ['Your recordings', 'Your submissions and the teacher’s voice replies arrive here. You’re notified as soon as a correction is ready.'] }
  ],
  ecrit: [
    { at: ['.sk-tabs'], e: '🔀',
      fr: ['Orale ou écrite', 'Choisissez avec ces deux boutons : parler ou écrire.'],
      en: ['Speaking or writing', 'Choose with these two buttons: speak or write.'] },
    { at: ['.or-tasks .or-task'], e: '✍️',
      fr: ['Les 3 tâches', 'Ce sont les 3 tâches de l’examen. Commencez par la tâche 1 : 60 mots suffisent. Votre brouillon se garde tout seul.'],
      en: ['The 3 tasks', 'These are the 3 exam tasks. Start with task 1: 60 words are enough. Your draft is saved automatically.'] },
    { at: ['#ec-m'], e: '📬', last: true,
      fr: ['Vos textes', 'Vos envois et les réponses du professeur arrivent ici.'],
      en: ['Your texts', 'Your submissions and the teacher’s replies arrive here.'] }
  ],
  'oral-rec': [
    { at: ['.or-subject'], e: '📝',
      fr: ['Votre sujet', 'Lisez bien le sujet. Il ne vous plaît pas ? Changez-le avant de commencer.'],
      en: ['Your topic', 'Read the topic carefully. Don’t like it? Change it before you start.'] },
    { at: ['#mic'], e: '🎤',
      fr: ['Le micro', 'Appuyez pour commencer à parler, et encore une fois pour arrêter. Autorisez le micro si votre navigateur le demande.'],
      en: ['The microphone', 'Press to start speaking, and again to stop. Allow the microphone if your browser asks.'] },
    { at: ['#clock'], e: '⏱️', last: true,
      fr: ['Le temps', 'Le chrono vous montre le temps qui reste. Ensuite, vous réécoutez et vous envoyez au professeur.'],
      en: ['Time', 'The timer shows the time left. Afterwards, you listen back and send it to the teacher.'] }
  ],
  revision: [
    { at: ['.rv-lead'], e: '🧠',
      fr: ['Le carnet d’erreurs', 'Vos questions ratées reviennent après 3 jours, puis 7, puis 14. C’est la meilleure façon de ne plus les rater.'],
      en: ['The mistakes notebook', 'Missed questions come back after 3 days, then 7, then 14. It’s the best way to stop missing them.'] },
    { at: ['.rv-stats'], e: '📊',
      fr: ['Où vous en êtes', 'À revoir aujourd’hui, en attente, et acquises : regardez ce dernier chiffre grandir !'],
      en: ['Where you stand', 'Due today, waiting, and mastered: watch that last number grow!'] },
    { at: ['#go', '.rv-empty .btn', '.rv-empty'], e: '▶️', last: true,
      fr: ['Révisez', 'Quand des questions sont prêtes, lancez la révision ici. Quelques minutes suffisent.'],
      en: ['Review', 'When questions are ready, start your review here. A few minutes is enough.'] }
  ],
  jourj: [
    { at: ['.jj-steps'], e: '🗓️',
      fr: ['La répétition du jour J', 'Les épreuves enchaînées comme le matin de l’examen. Idéal la semaine d’avant.'],
      en: ['Exam-day rehearsal', 'The tests back to back, like on exam morning. Ideal the week before.'] },
    { at: ['.jj-hero .btn--lg'], e: '🚀',
      fr: ['Lancez-la', 'Prévoyez 1 h 35 au calme, casque sur les oreilles.'],
      en: ['Start it', 'Plan 1 h 35 somewhere quiet, with headphones on.'] },
    { at: ['.jj-check'], e: '✅',
      fr: ['La liste de la veille', 'Cochez au fur et à mesure pour ne rien oublier le jour J.'],
      en: ['The night-before list', 'Tick items as you go so you forget nothing on the day.'] },
    { at: ['.breath', '#breath'], e: '🌬️', last: true,
      fr: ['Respirez', 'Un exercice de respiration pour arriver calme. À faire juste avant d’entrer dans la salle.'],
      en: ['Breathe', 'A breathing exercise to stay calm. Do it just before you go in.'] }
  ],
  profil: [
    { at: ['#pf', '.pf-photo'], e: '👤',
      fr: ['Votre profil', 'Vos informations servent à construire votre plan : objectif, date d’examen, jours de travail.'],
      en: ['Your profile', 'Your details build your plan: goal, exam date, study days.'] },
    { at: ['#push-cta', '#n-rem'], e: '🔔',
      fr: ['Les alertes', 'Activez les alertes pour être prévenu sur votre téléphone quand le professeur vous répond.'],
      en: ['Alerts', 'Turn on alerts to be told on your phone when the teacher replies.'] },
    { at: ['#n-goal'], e: '🎯',
      fr: ['Votre objectif du jour', 'Choisissez combien de questions faire chaque jour. Mieux vaut peu mais tous les jours.'],
      en: ['Your daily goal', 'Choose how many questions to do each day. Little but often works best.'] },
    { at: ['#save'], e: '💾', last: true,
      fr: ['Enregistrez', 'N’oubliez pas d’enregistrer vos changements.'],
      en: ['Save', 'Don’t forget to save your changes.'] }
  ]
};

let root = null, idx = 0, steps = [], onKey = null, onMove = null, tourId = '';

function build() {
  root = document.createElement('div');
  root.className = 'tour';
  root.setAttribute('data-noi18n', '');
  root.innerHTML = `<div class="tour__shade"></div><div class="tour__spot" aria-hidden="true"></div>
    <div class="tour__bubble" role="dialog" aria-modal="true" aria-live="polite">
      <span class="tour__arrow" aria-hidden="true"></span>
      <div class="tour__mascot" aria-hidden="true"></div>
      <button type="button" class="tour__x" data-t="skip"></button>
      <h2 class="tour__title"></h2><p class="tour__text"></p>
      <div class="tour__foot"><div class="tour__dots" aria-hidden="true"></div>
        <div class="tour__btns"><button type="button" class="tour__prev" data-t="prev"></button><button type="button" class="btn btn--red tour__next" data-t="next"></button></div></div>
    </div>`;
  document.body.append(root);
  document.documentElement.classList.add('tour-open');
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]')?.dataset.t;
    if (t === 'next') go(idx + 1); else if (t === 'prev') go(idx - 1); else if (t === 'skip') end(false);
  });
  onKey = (e) => {
    if (e.key === 'Escape') end(false);
    else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest?.('button'))) go(idx + 1);
    else if (e.key === 'ArrowLeft') go(idx - 1);
  };
  onMove = () => place(false);
  document.addEventListener('keydown', onKey);
  addEventListener('resize', onMove);
  addEventListener('scroll', onMove, { passive: true });
}

function place(animate = true) {
  const s = steps[idx]; if (!s) return;
  const bubble = root.querySelector('.tour__bubble');
  const spot = root.querySelector('.tour__spot');
  const el = s.el;
  const vw = innerWidth, vh = innerHeight, m = 12;
  if (!el) {
    root.classList.add('is-center');
    spot.style.cssText = `top:${vh / 2}px;left:${vw / 2}px;width:0;height:0`;
    bubble.style.cssText = '';
    return;
  }
  root.classList.remove('is-center');
  const r = el.getBoundingClientRect(), pad = 8;
  spot.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  const bw = Math.min(340, vw - m * 2), bh = bubble.offsetHeight || 200;
  let side = 'bottom', top, left;
  if (el.closest('#app-side') && r.right + 16 + bw < vw - m) { side = 'right'; top = Math.max(m, Math.min(vh - bh - m, r.top + r.height / 2 - bh / 2)); left = r.right + pad + 16; }
  else if (r.bottom + pad + 16 + bh < vh - m) { top = r.bottom + pad + 16; }
  else if (r.top - pad - 16 - bh > m) { side = 'top'; top = r.top - pad - 16 - bh; }
  else if (r.right + 16 + bw < vw - m) { side = 'right'; top = Math.max(m, Math.min(vh - bh - m, r.top + r.height / 2 - bh / 2)); left = r.right + pad + 16; }
  else { side = 'top'; top = Math.max(m, vh - bh - m); }
  if (left === undefined) left = Math.max(m, Math.min(vw - bw - m, r.left + r.width / 2 - bw / 2));
  bubble.dataset.side = side;
  bubble.style.cssText = `top:${top}px;left:${left}px;width:${bw}px`;
  const arrowX = Math.max(22, Math.min(bw - 22, r.left + r.width / 2 - left));
  const arrowY = Math.max(22, Math.min(bh - 22, r.top + r.height / 2 - top));
  bubble.style.setProperty('--ax', `${arrowX}px`);
  bubble.style.setProperty('--ay', `${arrowY}px`);
}

function go(n) {
  if (n >= steps.length) return end(true);
  if (n < 0) return;
  idx = n;
  const s = steps[idx], en = EN(), [title, text] = en ? s.en : s.fr;
  const bubble = root.querySelector('.tour__bubble');
  bubble.classList.remove('is-in'); void bubble.offsetWidth; bubble.classList.add('is-in');
  root.querySelector('.tour__mascot').textContent = s.e;
  root.querySelector('.tour__title').textContent = title;
  root.querySelector('.tour__text').textContent = text;
  root.querySelector('.tour__x').textContent = en ? 'Skip' : 'Passer';
  root.querySelector('.tour__x').setAttribute('aria-label', en ? 'Skip the tour' : 'Passer la visite');
  const prev = root.querySelector('.tour__prev');
  prev.textContent = en ? 'Back' : 'Retour'; prev.hidden = idx === 0;
  root.querySelector('.tour__next').innerHTML = idx === 0 ? (en ? 'Show me →' : 'C’est parti →') : s.last ? (en ? 'Got it! 🎉' : 'J’ai compris ! 🎉') : (en ? 'Next →' : 'Suivant →');
  root.querySelector('.tour__dots').innerHTML = steps.map((_, i) => `<i class="${i === idx ? 'is-on' : i < idx ? 'is-past' : ''}"></i>`).join('');
  bubble.setAttribute('aria-label', title);
  if (s.el) {
    const r = s.el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 90) s.el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  place();
  setTimeout(() => place(false), 380);
  root.querySelector('.tour__next').focus({ preventScroll: true });
}

function end(done) {
  if (!root) return;
  document.removeEventListener('keydown', onKey);
  removeEventListener('resize', onMove);
  removeEventListener('scroll', onMove);
  root.classList.add('is-out');
  document.documentElement.classList.remove('tour-open');
  const r = root; root = null;
  setTimeout(() => r.remove(), 300);
  markSeen(tourId);
  if (done && tourId === 'dashboard') celebrate(EN() ? '🎉 You’re all set!' : '🎉 Vous êtes prêt !', EN() ? 'Have fun practising.' : 'Amusez-vous bien.', true);
  document.querySelector('[data-tour-start]')?.focus({ preventScroll: true });
}

const seenKey = (id) => `tcfclub.tour.${id}`;
function seen(id) {
  const p = load().profile || {};
  if (id === 'dashboard' && p.tourDone) return true;
  if ((p.tours || {})[id]) return true;
  try { return !!localStorage.getItem(seenKey(id)) || !!sessionStorage.getItem(seenKey(id)); } catch (e) { return false; }
}
function markSeen(id) {
  try { sessionStorage.setItem(seenKey(id), '1'); localStorage.setItem(seenKey(id), '1'); } catch (e) { /* stockage indisponible */ }
  try {
    const p = load().profile || {};
    const when = new Date().toISOString();
    setProfile({ ...p, tours: { ...(p.tours || {}), [id]: when }, ...(id === 'dashboard' ? { tourDone: when } : {}) });
  } catch (e) { /* hors ligne : la session s'en souvient quand même */ }
}

export function startTour(id = 'dashboard') {
  const base = TOURS[id] ? id : id.replace(/-(co|ce)$/, '');   // ex. player-train-ce → player-train
  if (root || !TOURS[base]) return;
  const skill = document.querySelector('.player') ? 'co' : document.querySelector('.q-doc') ? 'ce' : '';
  steps = TOURS[base].filter((s) => !s.only || s.only === skill).map((s) => ({ ...s, el: s.at ? pick(s.at) : null })).filter((s) => !s.at || s.el);
  if (steps.filter((s) => s.el).length === 0 && steps.length < 2) return;
  tourId = id; idx = 0;
  build();
  requestAnimationFrame(() => { root.classList.add('is-on'); go(0); });
}

/* Lance la visite de la page si l'élève ne l'a jamais vue. */
export function autoTour(id, delay = 900) {
  if (seen(id)) return;
  try { sessionStorage.setItem(seenKey(id), '1'); } catch (e) { /* stockage indisponible */ }
  setTimeout(() => { if (!document.querySelector('dialog[open]')) startTour(id); }, delay);
}

/* Petit bouton « ? » (à côté de la cloche) qui relance la visite de la page */
export function helpButton(id) {
  document.querySelectorAll('#app-top .app-top__right, #app-side .side__me-top, .pl-top').forEach((host) => {
    if (host.querySelector('.help-btn')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'help-btn'; b.setAttribute('data-noi18n', '');
    const label = EN() ? 'Guided tour of this page' : 'Visite guidée de cette page';
    b.setAttribute('aria-label', label); b.title = label; b.textContent = '?';
    b.addEventListener('click', () => startTour(typeof id === 'function' ? id() : id));
    const bell = host.querySelector('.bell');
    if (host.classList.contains('pl-top')) host.querySelector('.qnav-toggle, .pl-top__title')?.after(b);
    else if (bell) bell.before(b); else host.append(b);
  });
}

/* Tableau de bord : bouton « Visite guidée » + lancement automatique */
export function mountTour(btnHost) {
  if (btnHost && !btnHost.querySelector('[data-tour-start]')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tour-btn'; b.setAttribute('data-tour-start', '');
    b.innerHTML = '<span aria-hidden="true">🧭</span> <span>Visite guidée</span>';
    b.addEventListener('click', () => startTour('dashboard'));
    btnHost.append(b);
  }
  helpButton('dashboard');
  autoTour('dashboard');
}
