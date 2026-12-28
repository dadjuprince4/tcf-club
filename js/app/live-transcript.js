/* ==========================================================================
   Transcription en direct (mode entraînement, compréhension orale)
   - Un seul cadre : chaque réplique en français (mot par mot, synchronisée),
     avec sa traduction anglaise juste en dessous, en italique et plus discrète
   Données attendues dans chaque question :
     transcript: [{ who, t, en, start, end, words? }]
       start/end : secondes (dans l'extrait). Absents → répartis selon la longueur du texte.
       words     : [[mot, début, fin], …] facultatif (alignement précis, ex. Whisper).
                   Absent → mots répartis dans la durée de la phrase.
   ========================================================================== */
const PREF = 'tcfclub.live';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();

function readPref() {
  try { return { fr: true, en: true, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch (e) { return { fr: true, en: true }; }
}
function writePref(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) { /* stockage indisponible */ } }

/* Calcule les temps manquants (phrases puis mots) à partir de la durée de l'extrait */
function timeline(lines, duration) {
  const lead = Math.min(0.3, duration * 0.02);
  const span = Math.max(0.1, duration - lead * 2);
  const total = lines.reduce((n, l) => n + l.t.length, 0) || 1;
  let cursor = lead;
  return lines.map((l) => {
    const share = (l.t.length / total) * span;
    const start = l.start ?? cursor;
    const end = l.end ?? start + share;
    cursor = end;
    let words = l.words;
    if (!words) {
      const toks = l.t.split(/\s+/).filter(Boolean);
      const chars = toks.reduce((n, w) => n + w.length + 1, 0) || 1;
      let c = start;
      words = toks.map((w) => { const d = ((w.length + 1) / chars) * (end - start); const item = [w, c, c + d]; c += d; return item; });
    }
    return { ...l, start, end, words };
  });
}

export function liveMarkup(q) {
  if (!q.transcript?.length) return '';
  const hasEn = q.transcript.some((l) => l.en);
  const p = readPref();
  return `<div class="live" id="live" hidden>
    <div class="live__bar">
      <span class="live__title"><i class="live__dot" aria-hidden="true"></i>Transcription en direct</span>
      <div class="live__toggles" role="group" aria-label="Langues affichées">
        <button type="button" class="live__tg live__tg--fr" data-lang="fr" aria-pressed="${p.fr}">FR</button>
        ${hasEn ? `<button type="button" class="live__tg live__tg--en" data-lang="en" aria-pressed="${p.en}">EN</button>` : ''}
      </div>
    </div>
    <div class="live__card${p.fr ? '' : ' no-fr'}${hasEn && p.en ? '' : ' no-en'}"><div class="live__scroll" id="live-fr" aria-label="Transcription"></div></div>
  </div>`;
}

/* Branche la transcription sur l'élément audio. getRel() = temps écoulé dans l'extrait. */
export function attachLive(q, audio, { getRel, getDur, seekTo }) {
  const box = document.getElementById('live');
  if (!box) return { reveal() {} };
  const fr = document.getElementById('live-fr');
  let lines = null, raf = 0, lastLine = -1, revealed = false;

  function build() {
    lines = timeline(q.transcript, getDur() || 30);
    fr.innerHTML = lines.map((l, i) => `<div class="ln" data-i="${i}">${l.who ? `<b class="ln__who">${esc(l.who)}</b>` : ''}<p class="ln__fr">${l.words.map((w, k) => `<span class="w" data-l="${i}" data-k="${k}">${esc(w[0])}</span>`).join(' ')}</p>${l.en ? `<p class="ln__en" lang="en">${esc(l.en)}</p>` : ''}</div>`).join('');
  }

  function paint() {
    if (!lines) return;
    const t = getRel();
    let cur = -1;
    lines.forEach((l, i) => {
      if (t >= l.start - 0.05) cur = i;
      const p = fr.children[i];
      l.words.forEach((w, k) => {
        const el = p.querySelector(`[data-k="${k}"]`);
        el.classList.toggle('is-past', t >= w[2]);
        el.classList.toggle('is-now', t >= w[1] && t < w[2]);
      });
    });
    [...fr.children].forEach((p, i) => { p.classList.toggle('is-now', i === cur); p.classList.toggle('is-past', i < cur); });
    if (cur !== lastLine && cur > -1) {
      lastLine = cur;
      const p = fr.children[cur];
      fr.scrollTo({ top: Math.max(0, p.offsetTop - fr.offsetTop - 10), behavior: 'smooth' });
    }
  }
  const loop = () => { paint(); if (!audio.paused) raf = requestAnimationFrame(loop); };

  function show() { if (!lines) build(); box.hidden = false; paint(); }

  audio.addEventListener('play', () => { show(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });
  audio.addEventListener('pause', () => { cancelAnimationFrame(raf); paint(); });
  audio.addEventListener('seeked', paint);
  audio.addEventListener('loadedmetadata', () => { if (lines) { build(); if (revealed) api.reveal(); paint(); } });

  /* Cliquer sur un mot = reprendre l'écoute à cet endroit */
  fr.addEventListener('click', (e) => {
    const w = e.target.closest('.w');
    if (!w || !lines) return;
    seekTo(lines[w.dataset.l].words[w.dataset.k][1]);
    if (audio.paused) audio.play().catch(() => {});
  });

  /* Boutons FR / EN (préférence mémorisée) */
  box.querySelector('.live__toggles').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    box.querySelector('.live__card').classList.toggle(`no-${b.dataset.lang}`, !on);
    const pref = readPref(); pref[b.dataset.lang] = on; writePref(pref);
  });

  const api = {
    show,
    /* Après la réponse : surligne le passage clé (q.highlight) dans la bulle française */
    reveal() {
      if (!q.highlight && !q.keyRange) return;
      revealed = true;
      show();
      if (q.keyRange) {
        /* Indices de mots dans la transcription complète (calculés par tools/build_serie_co.py) */
        let g = 0;
        lines.forEach((l, i) => l.words.forEach((_, k) => {
          if (g >= q.keyRange[0] && g <= q.keyRange[1]) fr.children[i].querySelector(`[data-k="${k}"]`).classList.add('is-key');
          g += 1;
        }));
        return;
      }
      const key = norm(q.highlight).split(' ');
      lines.forEach((l, i) => {
        const ws = l.words.map((w) => norm(w[0]));
        for (let s = 0; s + key.length <= ws.length; s++) {
          if (key.every((k, j) => ws[s + j] === k)) {
            for (let j = 0; j < key.length; j++) fr.children[i].querySelector(`[data-k="${s + j}"]`).classList.add('is-key');
          }
        }
      });
    }
  };
  return api;
}
