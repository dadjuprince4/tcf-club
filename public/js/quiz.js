/* ==========================================================================
   Question du jour : lecteur audio + choix de réponse + explication
   ========================================================================== */
import { QUESTION } from './config.js';
import { t } from './strings.js';

const fmt = (s) => {
  if (!Number.isFinite(s)) return '0:00';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

export function initQuiz() {
  const card = document.getElementById('qd');
  if (!card) return;

  const audio = card.querySelector('#qd-audio');
  const player = card.querySelector('#player');
  const playBtn = card.querySelector('#qd-play');
  const seek = card.querySelector('#qd-seek');
  const cur = card.querySelector('#qd-cur');
  const dur = card.querySelector('#qd-dur');
  const options = [...card.querySelectorAll('.option')];
  const feedback = card.querySelector('#qd-feedback');
  const verdict = card.querySelector('#qd-verdict');
  const retry = card.querySelector('#qd-retry');

  /* ---------- Lecteur audio ---------- */
  const setLabel = () => playBtn.setAttribute('aria-label', t(audio.paused ? 'audio.play' : 'audio.pause'));
  const setPct = () => seek.style.setProperty('--pct', (seek.max > 0 ? (seek.value / seek.max) * 100 : 0) + '%');

  const ready = () => {
    if (!Number.isFinite(audio.duration)) return;
    seek.max = audio.duration;
    seek.disabled = false;
    dur.textContent = fmt(audio.duration);
  };
  audio.addEventListener('loadedmetadata', ready);
  audio.addEventListener('durationchange', ready);
  if (audio.readyState >= 1) ready();

  audio.addEventListener('play', () => { player.classList.add('is-playing'); setLabel(); });
  audio.addEventListener('pause', () => { player.classList.remove('is-playing'); setLabel(); });
  audio.addEventListener('ended', () => { player.classList.remove('is-playing'); audio.currentTime = 0; seek.value = 0; cur.textContent = '0:00'; setPct(); setLabel(); });
  audio.addEventListener('timeupdate', () => {
    if (document.activeElement !== seek || audio.paused) seek.value = audio.currentTime;
    cur.textContent = fmt(audio.currentTime);
    setPct();
  });
  audio.addEventListener('error', () => { playBtn.disabled = true; playBtn.style.opacity = '.5'; });

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      const p = audio.play();
      if (p && p.catch) p.catch(() => { /* lecture refusée par le navigateur : l'utilisateur peut réessayer */ });
    } else {
      audio.pause();
    }
  });
  seek.addEventListener('input', () => { audio.currentTime = Number(seek.value); cur.textContent = fmt(audio.currentTime); setPct(); });
  setLabel();

  /* ---------- Réponses ---------- */
  let answered = false;

  function answer(index) {
    if (answered) return;
    answered = true;
    const ok = index === QUESTION.answer;
    options.forEach((btn, i) => {
      const mark = btn.querySelector('.option__mark');
      btn.disabled = true;
      if (i === QUESTION.answer) { btn.classList.add('is-correct'); mark.textContent = '✓'; }
      else if (i === index) { btn.classList.add('is-wrong'); mark.textContent = '✗'; }
      else btn.classList.add('is-dim');
    });
    verdict.textContent = t(ok ? 'quiz.ok' : 'quiz.ko');
    feedback.classList.toggle('is-ok', ok);
    feedback.classList.toggle('is-ko', !ok);
    feedback.hidden = false;
  }

  function reset() {
    answered = false;
    options.forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-wrong', 'is-dim');
      btn.querySelector('.option__mark').textContent = '';
    });
    feedback.hidden = true;
    options[0].focus({ preventScroll: true });
  }

  options.forEach((btn) => btn.addEventListener('click', () => answer(Number(btn.dataset.i))));
  retry.addEventListener('click', reset);
}
