/* ==========================================================================
   Tableau de bord — uniquement les données réelles de l'élève connecté
   ========================================================================== */
import { readiness } from './readiness.js';
import { stats, logActivity, dayKey, BADGES } from './engage.js';
import { loadSeries } from './series/index.js';
import { listMine, submit, audioUrl } from './corrections.js';
import { initShell, trendSVG, examAt } from './shell.js';
import { icon } from './icons.js';
import { boot } from './session.js';
import { load, getProgress, setProfile, toggleWeek, clearProgress, reviewDue, getReview, markMistake } from './store.js';
const markMistakeSafe = (id, i) => { try { markMistake(id, i); } catch (e) { /* rien */ } };
import { NCLC_MIN, nclcFor, nclcLabel } from './scoring.js';
import { loadManifest } from './series/index.js';
import { mountTour } from './tour.js';
import { planById } from '../plans.js';
import { mine as mySessions, T, face, dayLong, time as hourOf, untilText } from '../exam/data.js';

const session = await boot();
initShell(session);
const { profile: P, user } = session;
const D = load();
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOURS = { '2 à 4 h': 3, '5 à 7 h': 6, '8 à 10 h': 9, 'Plus de 10 h': 12 };
const SKILL = { co: 'Compréhension orale', ce: 'Compréhension écrite', ee: 'Expression écrite', eo: 'Expression orale' };
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const manifest = await loadManifest();
const manifestCE = await loadManifest('ce');
let SUBS = []; try { SUBS = await listMine(); } catch (e) { SUBS = []; }
let SESSIONS = []; try { SESSIONS = await mySessions(); } catch (e) { SESSIONS = []; }
/* Le NCLC donné par un professeur en séance compte comme une évaluation de l'oral */
SESSIONS.filter((x) => x.status === 'terminee' && x.nclc).forEach((x) => SUBS.push({ kind: 'eo', status: 'corrigee', nclc: x.nclc, corrected_at: x.ends_at }));
function sessionHTML() {
  const b = SESSIONS.filter((x) => x.status === 'confirmee' && new Date(x.ends_at) > new Date()).at(-1);
  if (b) return `<a class="card ms-dash fade-in" style="--d:1" href="mes-seances.html">${face(b.examiner)}<span><small>${T('Séance avec', 'Session with')} ${esc(b.examiner.name)} · ${esc(untilText(b.starts_at))}</small><b>${esc(dayLong(b.starts_at))}, ${esc(hourOf(b.starts_at))}</b></span>${icon('chevron')}</a>`;
  return `<a class="card ms-dash fade-in" style="--d:1" href="reserver.html"><span class="ms-empty__ic">${icon('video')}</span><span><b>${T('Passez l’oral avec un professeur', 'Take the speaking test with a teacher')}</b><small>${T('50 minutes en visio, avec un retour détaillé', '50 minutes by video, with detailed feedback')}</small></span>${icon('chevron')}</a>`;
}
const GIFT_TASK = 'Vous venez d’emménager dans une nouvelle ville. Écrivez un message à un ami pour lui décrire votre logement et votre quartier.';
const giftSub = SUBS.find((x) => x.kind === 'ee' && x.subject === GIFT_TASK);
const lastNclc = (k) => (SUBS.filter((x) => x.kind === k && x.status === 'corrigee' && x.nclc).sort((a, b) => String(b.corrected_at).localeCompare(String(a.corrected_at)))[0] || {}).nclc ?? null;

/* ---------------- Niveau actuel : dernier examen par épreuve, sinon test de niveau ---------------- */
const exams = D.attempts.filter((a) => a.mode === 'examen').sort((a, b) => a.date.localeCompare(b.date));
const lastBy = (sk) => exams.filter((a) => a.skill === sk).at(-1);
const levelOf = (sk) => { const a = lastBy(sk); if (a) return nclcFor(sk, a.score) ?? 3; return P.levelTest?.[sk + 'Nclc'] ?? null; };
const nCo = levelOf('co'), nCe = levelOf('ce');
const known = [nCo, nCe].filter((v) => v !== null);
const nNow = known.length ? Math.min(...known) : null;
const gap = nNow === null ? null : Math.max(0, P.goal - nNow);
const perWeek = HOURS[P.hours] || 6;
const need = gap === null ? null : Math.ceil((gap * 20) / perWeek);
const exam = examAt(P);
const weeksLeft = exam ? Math.max(0, Math.floor((exam - new Date()) / (7 * 86400000))) : null;

/* ---------------- Activité ---------------- */
const answered = Object.values(D.progress).reduce((n, a) => n + Object.keys(a).length, 0);
const started = Object.keys(D.progress).filter((k) => Object.keys(D.progress[k]).length).length;

/* ---------------- Compte à rebours (unités adaptées, mis à jour chaque seconde) ---------------- */
function parts(to) {
  const now = new Date();
  if (to <= now) return null;
  let y = to.getFullYear() - now.getFullYear(), m = to.getMonth() - now.getMonth();
  let anchor = new Date(now); anchor.setFullYear(now.getFullYear() + y); anchor.setMonth(now.getMonth() + m);
  while (anchor > to) { m -= 1; anchor = new Date(now); anchor.setFullYear(now.getFullYear() + y); anchor.setMonth(now.getMonth() + m); }
  if (m < 0) { y -= 1; m += 12; }
  let rest = Math.floor((to - anchor) / 1000);
  const w = Math.floor(rest / 604800); rest -= w * 604800;
  const d = Math.floor(rest / 86400); rest -= d * 86400;
  const h = Math.floor(rest / 3600); rest -= h * 3600;
  const mi = Math.floor(rest / 60); const s = rest - mi * 60;
  const all = [['an', 'ans', y], ['mois', 'mois', m], ['semaine', 'semaines', w], ['jour', 'jours', d], ['heure', 'heures', h], ['minute', 'minutes', mi], ['seconde', 'secondes', s]];
  const first = all.findIndex((u) => u[2] > 0);
  return all.slice(Math.min(first === -1 ? 6 : first, 3));
}
function countdownHTML() {
  if (!exam) return `<div class="cd-empty"><p>Ajoutez la date de votre examen pour lancer votre compte à rebours et caler votre plan.</p>
    <form class="cd-form" id="date-form"><input type="date" id="d-in" min="${new Date().toISOString().slice(0, 10)}" required aria-label="Date de l’examen"><button class="btn btn--sm" type="submit">Enregistrer</button></form></div>`;
  const p = parts(exam);
  if (!p) return '<p class="cd-done">C’est le jour J. Bonne chance, vous êtes prêt !</p>';
  return `<div class="countdown cd" role="timer" aria-live="off" aria-label="Temps restant avant l’examen">${p.map(([one, many, v], i) => `<div class="cd__u" data-u="${i}"><b>${String(v).padStart(i >= p.length - 3 ? 2 : 1, '0')}</b><span>${v > 1 ? many : one}</span></div>`).join('')}</div>`;
}
function tick() {
  const box = document.querySelector('.cd');
  if (!box || !exam) return;
  const p = parts(exam);
  if (!p) { box.outerHTML = '<p class="cd-done">C’est le jour J. Bonne chance, vous êtes prêt !</p>'; return; }
  if (p.length !== box.children.length) { box.outerHTML = countdownHTML(); return; }
  p.forEach(([one, many, v], i) => {
    const u = box.children[i], b = u.querySelector('b'), txt = String(v).padStart(i >= p.length - 3 ? 2 : 1, '0');
    if (b.textContent !== txt) { b.textContent = txt; u.querySelector('span').textContent = v > 1 ? many : one; if (!reduce) { u.classList.remove('is-tick'); void u.offsetWidth; u.classList.add('is-tick'); } }
  });
}

/* ---------------- « Reprendre là où je me suis arrêté » ---------------- */
function resumeHTML() {
  const L = D.last;
  if (!L) {
    return `<div class="resume resume--start"><div><span class="eyebrow-sm">Votre prochaine étape</span><h2>Votre première série d’écoute</h2><p>39 questions de A1 à C2, avec la transcription en direct et l’explication de chaque réponse.</p></div>
      <div class="resume__actions"><a class="btn" href="test.html?serie=co-1&mode=entrainement">Commencer la série 1 ${icon('arrow')}</a></div></div>`;
  }
  const when = new Date(L.at).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long' });
  if (L.mode === 'examen' && L.result) {
    return `<div class="resume"><div><span class="eyebrow-sm">Dernier examen · ${when}</span><h2>${esc(L.title)}</h2>
      <p><b>${L.result.score} / 699</b> · ${nclcLabel(nclcFor(L.skill, L.result.score))} estimé · ${L.result.good} bonnes réponses sur ${L.result.total}</p></div>
      <div class="resume__actions"><a class="btn" href="test.html?serie=${L.id}&mode=entrainement">Revoir en entraînement ${icon('arrow')}</a><a class="btn btn--outline" href="test.html?serie=${L.id}&mode=examen">Repasser l’examen</a></div></div>`;
  }
  const done = Object.keys(getProgress(L.id)).length;
  if (L.mode !== 'examen' && L.total && done >= L.total) {
    return `<div class="resume"><div><span class="eyebrow-sm">Votre prochaine étape</span><h2>${esc(L.title)} : entraînement terminé ✓</h2>
      <p>Passez maintenant la même série en conditions réelles : chronomètre, pas de correction avant la fin, score sur 699.</p></div>
      <div class="resume__actions"><a class="btn" href="test.html?serie=${L.id}&mode=examen">Passer l’examen ${icon('arrow')}</a><a class="btn btn--outline" href="tests.html">Voir les séries</a></div></div>`;
  }
  const pct = Math.round((done / (L.total || 39)) * 100);
  return `<div class="resume"><div><span class="eyebrow-sm">Votre prochaine étape · reprendre en ${L.mode === 'examen' ? 'mode examen' : 'mode entraînement'}</span><h2>${esc(L.title)}</h2>
    <p>Arrêté à la question ${L.i + 1} sur ${L.total} · ${done} réponse${done > 1 ? 's' : ''} donnée${done > 1 ? 's' : ''}</p>
    <div class="bar" aria-label="${pct} % de la série"><i style="--v:${pct}%"></i></div></div>
    <div class="resume__actions"><a class="btn" href="test.html?serie=${L.id}&mode=${L.mode}&q=${L.i}">Continuer ${icon('arrow')}</a><button type="button" class="btn btn--outline" id="restart" data-id="${L.id}" data-mode="${L.mode}">Recommencer</button></div></div>`;
}

/* ---------------- Plan de la semaine (jours choisis + épreuve à travailler) ---------------- */
const monday = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; })();
const weekKey = monday.toISOString().slice(0, 10);
const today = (new Date().getDay() + 6) % 7;
function planTasks() {
  const focus = ['co', 'ce'].includes(P.worry) ? P.worry : (nCo !== null && nCe !== null && nCe < nCo ? 'ce' : 'co');
  const other = focus === 'co' ? 'ce' : 'co';
  const coNext = (manifest.find((m) => m.ready && !D.attempts.some((a) => a.skill === 'co' && a.serie === m.n)) || { n: 1 }).n;
  const pool = [
    { t: `${SKILL[focus]} : 1 série en mode entraînement`, href: focus === 'co' ? `test.html?serie=co-${coNext}&mode=entrainement` : 'test.html?serie=ce-1&mode=entrainement' },
    { t: `${SKILL[other]} : 1 série en mode entraînement`, href: other === 'co' ? `test.html?serie=co-${coNext}&mode=entrainement` : 'test.html?serie=ce-1&mode=entrainement' },
    { t: 'Revoir vos erreurs de la semaine', href: 'tests.html' },
    { t: `${SKILL[focus]} : 2e série, sans regarder la transcription`, href: focus === 'co' ? `test.html?serie=co-${coNext}&mode=entrainement` : 'tests.html?skill=ce' }
  ];
  const days = [...P.days].sort();
  return days.map((d, i) => ({ d, ...(i === days.length - 1 && days.length > 1 ? { t: 'Examen blanc chronométré (35 min)', href: `test.html?serie=co-${coNext}&mode=examen` } : pool[i % pool.length]) }));
}


/* ---------------- Correction offerte (promise à la fin du test de niveau) ---------------- */
const words = (t) => (t.trim().match(/[^\s]+/g) || []).length;
function giftHTML() {
  if (!P.levelTest && !P.gift) return '';
  if (P.gift || giftSub) {
    const g = giftSub || {}, done = g.status === 'corrigee' || P.gift?.status === 'corrigee';
    const at = new Date(g.created_at || P.gift.at).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' });
    return `<section class="card gift-card fade-in" style="--d:1" id="correction" aria-labelledby="g-t"><div class="card__head"><h2 id="g-t">Votre correction offerte</h2><span class="pill ${done ? 'pill--ok' : 'pill--amber'}">${done ? 'Corrigée' : 'Envoyée'}</span></div>
      <p>Texte envoyé le ${esc(at)} (${P.gift?.words || words(g.body || '')} mots). ${done ? '' : 'Stéphane vous répond ici sous 48 h.'}</p>
      ${done ? `<div class="or-fb"><div class="or-fb__head"><span class="or-fb__av">S</span><div><b>Retour du professeur</b><small>${g.nclc ? `NCLC estimé : ${g.nclc}` : ''}</small></div></div>
        ${g.feedback_audio_path ? `<button type="button" class="btn btn--sm" data-fbplay="${esc(g.feedback_audio_path)}">${icon('play')} Écouter le retour vocal</button>` : ''}
        ${g.feedback_text || P.gift?.feedback ? `<p class="or-fb__txt">${esc(g.feedback_text || P.gift.feedback)}</p>` : ''}</div>` : ''}</section>`;
  }
  return `<section class="card gift-card fade-in" style="--d:1" id="correction" aria-labelledby="g-t">
    <div class="card__head"><h2 id="g-t">Votre correction offerte</h2><span class="pill pill--blue">Offert</span></div>
    <p class="gift-task"><b>Tâche 1 d’expression écrite.</b> ${GIFT_TASK} <span class="note-small">60 à 120 mots.</span></p>
    <form id="gift-form"><textarea id="gift-text" rows="6" maxlength="2000" placeholder="Écrivez votre texte ici…" required></textarea>
      <div class="gift-row"><span class="note-small" id="gift-count">0 mot</span><button class="btn" type="submit" id="gift-send" disabled>Envoyer à Stéphane ${icon('arrow')}</button></div></form>
  </section>`;
}

/* ---------------- Rendu ---------------- */


/* ---------------- Aujourd'hui : série, objectif, défi du jour, niveau ---------------- */
const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
async function dailyQuestion() {
  const k = dayKey(), h = hash(k);
  const pool = [...manifestCE.filter((m) => m.ready).map((m) => `ce-${m.n}`), ...manifest.filter((m) => m.ready).map((m) => `co-${m.n}`)];
  if (!pool.length) return null;
  const id = pool[h % pool.length];
  const sr = await loadSeries(id); if (!sr) return null;
  const idx = 4 + (h % Math.min(25, sr.questions.length - 4));
  const q = sr.questions[idx];
  return q && q.answer != null ? { id, idx, q, skill: sr.skill, audio: sr.skill === 'co' ? (q.start != null && sr.audio ? sr.audio : q.audio) : null } : null;
}
let DAILY = null;
function todayHTML() {
  const st = stats();
  const pct = Math.min(100, Math.round((st.today.q / st.goal) * 100));
  const C = 2 * Math.PI * 30;
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); const k = dayKey(d); return { k, on: !!(((load().profile || {}).game || {}).days || {})[k], l: (document.documentElement.lang === 'en' ? ['S', 'M', 'T', 'W', 'T', 'F', 'S'] : ['D', 'L', 'M', 'M', 'J', 'V', 'S'])[d.getDay()] }; });
  const got = Object.keys(st.badges);
  return `<section class="card today fade-in" id="today" aria-labelledby="td-t" style="--d:1">
    <h2 id="td-t" class="sr-only">Aujourd’hui</h2>
    <div class="today__streak ${st.alive ? 'is-on' : st.streak ? 'is-risk' : ''}">
      <div class="today__flame" aria-hidden="true">🔥</div>
      <div><b>${st.streak}</b><span>${st.streak > 1 ? 'jours d’affilée' : 'jour d’affilée'}</span></div>
      <ol class="today__week" aria-label="7 derniers jours" data-noi18n>${week.map((d) => `<li class="${d.on ? 'is-on' : ''}"><i></i><small>${d.l}</small></li>`).join('')}</ol>
      <p class="today__hint">${st.alive ? 'Série du jour validée ✓' : st.streak ? 'Une question suffit pour garder votre série.' : 'Répondez à une question pour lancer votre série.'}</p>
    </div>
    <div class="today__goal">
      <div class="today__ring"><svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="30" class="ready__track"/><circle cx="36" cy="36" r="30" class="today__val" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - pct / 100)).toFixed(1)}"/></svg><b>${st.today.q}<small>/${st.goal}</small></b></div>
      <div><span class="eyebrow-sm">Objectif du jour</span><p>${st.today.q >= st.goal ? 'Atteint. Tout ce que vous faites en plus, c’est du bonus.' : `Encore ${st.goal - st.today.q} question${st.goal - st.today.q > 1 ? 's' : ''}.`}</p></div>
    </div>
    <div class="today__daily" id="daily">${st.dailyDone ? `<span class="eyebrow-sm">Défi du jour</span><p class="today__done">${st.daily.ok ? '✓ Réussi' : '✗ Raté'} · revenez demain pour le prochain.</p>` : `<span class="eyebrow-sm">Défi du jour · 1 minute</span><p>Une question tirée au sort, la même pour tous les élèves aujourd’hui.</p><button type="button" class="btn btn--sm" id="daily-go">Relever le défi ${icon('arrow')}</button>`}</div>
    <div class="today__level">
      <div class="today__lvl-top"><span><b>Niveau ${st.level}</b> · ${esc(st.levelName)}</span><span>${st.xp} XP</span></div>
      <div class="ready__bar"><i style="--v:${st.levelPct}%"></i></div>
      <small>${st.nextName ? `Encore ${st.toNext} XP pour « ${esc(st.nextName)} »` : 'Niveau maximum atteint'}</small>
      <ul class="today__badges">${Object.entries(BADGES).map(([id, [e, n, how]]) => `<li class="${got.includes(id) ? 'is-on' : ''}" title="${esc(n)} : ${esc(how)}"><span aria-hidden="true">${e}</span><span class="sr-only">${esc(n)}${got.includes(id) ? ' (obtenu)' : ''}</span></li>`).join('')}</ul>
    </div>
  </section>`;
}
async function openDaily() {
  const box = document.getElementById('daily');
  box.innerHTML = '<p class="note-small">Chargement…</p>';
  DAILY = DAILY || await dailyQuestion();
  if (!DAILY) { box.innerHTML = '<p class="note-small">Défi indisponible aujourd’hui.</p>'; return; }
  const { q, skill, audio } = DAILY;
  const L = ['A', 'B', 'C', 'D'];
  box.classList.add('is-open');
  box.innerHTML = `<span class="eyebrow-sm">Défi du jour · ${skill === 'co' ? 'écoute' : 'lecture'} · ${esc(q.level)}</span>
    ${skill === 'co' ? `${q.image ? `<img class="daily__img" src="${esc(q.image)}" alt="">` : ''}<audio controls preload="metadata" src="${esc(audio)}" class="or-player"></audio>` : `<div class="daily__doc" data-noi18n><b>${esc(q.title || '')}</b><p>${esc(q.text)}</p></div>`}
    <p class="daily__q" data-noi18n>${esc(q.prompt || 'Écoutez le document et choisissez la bonne réponse.')}</p>
    <div class="daily__opts" data-noi18n>${(q.options || []).map((o, k) => `<button type="button" class="option" data-dk="${k}"><span class="option__letter">${L[k]}</span><span class="option__text" data-noi18n>${esc(o || 'Réponse ' + L[k])}</span></button>`).join('')}</div>`;
  box.querySelectorAll('[data-dk]').forEach((b) => b.addEventListener('click', () => {
    const k = +b.dataset.dk, ok = k === q.answer;
    box.querySelectorAll('[data-dk]').forEach((x) => { x.disabled = true; const n = +x.dataset.dk; x.classList.add(n === q.answer ? 'is-correct' : n === k ? 'is-wrong' : 'is-dim'); });
    Object.assign(P, setProfile({ daily: { date: dayKey(), ok } }));
    if (!ok) markMistakeSafe(DAILY.id, DAILY.idx);
    logActivity({ q: 1, xp: ok ? 15 : 3, kind: ok ? 'daily' : 'question' });
    const ex = q.explanation_en && document.documentElement.lang === 'en' ? q.explanation_en : q.explanation;
    box.insertAdjacentHTML('beforeend', `<div class="rv-fb ${ok ? 'is-ok' : 'is-ko'}"><p class="rv-fb__v">${ok ? '✓ Bien joué ! +15 XP' : `✗ La bonne réponse était ${L[q.answer]}. Elle part dans votre carnet d’erreurs.`}</p>${ex ? `<p class="rv-fb__ex" data-noi18n>${esc(ex)}</p>` : ''}<button type="button" class="btn btn--sm btn--outline" id="daily-close">Continuer</button></div>`);
    document.getElementById('daily-close').addEventListener('click', () => render());
  }));
}

/* ---------------- Prêt pour l'examen ? ---------------- */
const pl = (n, one, many) => `${n} ${n > 1 ? many : one}`;
function readyHTML() {
  const R = readiness({ attempts: D.attempts, levelTest: P.levelTest, goal: P.goal, perWeek, weeksLeft, expr: { ee: lastNclc('ee'), eo: lastNclc('eo') } });
  const C = 2 * Math.PI * 52, off = C * (1 - R.compPct / 100);
  const tone = R.verdict === 'ready' ? 'ok' : R.verdict === 'tight' ? 'warn' : R.verdict === 'unknown' ? 'idle' : 'blue';
  let h, d;
  if (R.verdict === 'unknown') { h = 'On ne peut pas encore le dire.'; d = 'Faites le test de niveau, puis un examen blanc : la jauge se remplit avec vos vrais résultats.'; }
  else if (R.verdict === 'estimate') { h = 'Première estimation, à confirmer.'; d = 'Cette jauge vient de votre test de niveau. Passez un examen blanc pour une mesure fiable.'; }
  else if (R.verdict === 'ready') { h = 'En compréhension, vous êtes prêt.'; d = `Vos derniers examens blancs atteignent le NCLC ${R.goal}. ${R.skills.find((x) => x.id === 'eo').status === 'pending' ? 'Prochaine étape : faites évaluer votre expression orale.' : 'Continuez à faire corriger votre expression.'}`; }
  else if (R.verdict === 'tight') { h = 'Votre date est serrée.'; d = `Il vous faudrait environ ${pl(R.weeksNeeded, 'semaine', 'semaines')} à ${R.perWeek} h par semaine, il vous en reste ${R.weeksLeft}. ${R.hoursIfTight ? `Passez à ${R.hoursIfTight} h par semaine, ou envisagez une date plus tard.` : 'Envisagez une date plus tard.'}`; }
  else { h = R.weeksNeeded ? `Il vous manque environ ${pl(R.weeksNeeded, 'semaine', 'semaines')}.` : 'Vous y êtes presque.'; d = `À ${R.perWeek} h par semaine, pour atteindre le NCLC ${R.goal} en compréhension.${R.weeksLeft !== null ? ` Il vous reste ${pl(R.weeksLeft, 'semaine', 'semaines')} : c’est jouable.` : ''}`; }
  const ST = { ready: ['Prêt ✓', 'ok'], almost: ['Presque', 'amber'], work: ['À travailler', 'red'], unknown: ['Pas encore mesuré', 'grey'], pending: ['Pas encore évaluée', 'grey'] };
  const note = (s) => s.status === 'pending' ? (s.id === 'eo' ? 'Enregistrez une tâche pour la faire évaluer' : 'Faites corriger un texte pour l’évaluer') : s.source === 'human' ? `Évalué par le professeur · ${s.label}` : s.source === 'exam' ? `${pl(s.exams, 'examen blanc', 'examens blancs')} · ${s.label}` : s.source === 'test' ? `Test de niveau · ${s.label}` : 'Aucun résultat';
  let cta;
  if (R.verdict === 'unknown') cta = `<a class="btn btn--sm" href="test-niveau.html">Faire le test de niveau (3 min)</a>`;
  else if (R.verdict === 'estimate') cta = `<a class="btn btn--sm" href="tests.html">Passer un examen blanc</a>`;
  else if (R.weakest) {
    const sk = R.weakest.id, man = sk === 'co' ? manifest : manifestCE;
    const n = (man.find((m) => m.ready && !D.attempts.some((a) => a.skill === sk && a.serie === m.n && a.mode === 'examen')) || { n: 1 }).n;
    cta = `<a class="btn btn--sm" href="test.html?serie=${sk}-${n}&amp;mode=${R.weakest.source === 'exam' ? 'entrainement' : 'examen'}">${sk === 'co' ? 'Travailler la compréhension orale' : 'Travailler la compréhension écrite'} ${icon('arrow')}</a>`;
  } else cta = `<a class="btn btn--sm" href="expression-orale.html">Faire évaluer mon oral ${icon('arrow')}</a>`;
  return `<section class="card ready-card is-${tone} fade-in" style="--d:1" aria-labelledby="r-t">
    <div class="ready__gauge" role="img" aria-label="Compréhension : ${R.compPct} % prêt">
      <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="ready__track"/><circle cx="60" cy="60" r="52" class="ready__val" style="stroke-dasharray:${C.toFixed(1)};--off:${off.toFixed(1)};--c:${C.toFixed(1)}"/></svg>
      <div class="ready__num"><b>${R.compPct}</b><span>%</span></div>
      <span class="ready__cap">Compréhension</span>
    </div>
    <div class="ready__body">
      <span class="eyebrow-sm">Prêt pour l’examen ?</span>
      <h2 id="r-t">${h}</h2>
      <p class="ready__lead">${d}</p>
      <ul class="ready__skills">${R.skills.map((s) => `<li class="is-${s.status}"><div class="ready__row"><span class="ready__name">${(s.id === 'eo' || s.id === 'ee') && s.status === 'pending' ? `<a href="expression-orale.html${s.id === 'ee' ? '?type=ecrit' : ''}">${s.name}</a>` : s.name}</span><span class="pill pill--${ST[s.status][1]}">${ST[s.status][0]}</span></div>${s.pct !== null ? `<div class="ready__bar"><i style="--v:${s.pct}%"></i></div>` : ''}<span class="ready__note">${note(s)}</span></li>`).join('')}</ul>
      <div class="ready__foot">${cta}<span class="note-small">Mis à jour après chaque examen blanc. Une estimation, pas une garantie.</span></div>
    </div>
  </section>`;
}

function render() {
  const tasks = planTasks();
  const ticks = (D.week || {})[weekKey] || {};
  const doneTasks = tasks.filter((t) => ticks[t.d]).length;
  const co = exams.filter((a) => a.skill === 'co').slice(-6).map((a) => ({ score: a.score, label: `Série ${a.serie}`, short: `S${a.serie}` }));
  const goalCO = (NCLC_MIN.co.find(([n]) => n === P.goal) || [])[1];
  let verdict = '';
  if (gap === 0) verdict = `<p class="lvl-verdict is-ok">Vous êtes au niveau visé. Il reste à le confirmer en conditions réelles.</p>`;
  else if (need !== null) verdict = `<p class="lvl-verdict ${weeksLeft !== null && need > weeksLeft ? 'is-warn' : ''}">Il vous faut environ <b>${need} semaine${need > 1 ? 's' : ''}</b> à ${perWeek} h par semaine${weeksLeft !== null ? `, il vous en reste <b>${weeksLeft}</b>` : ''}.</p>`;

  document.getElementById('main').innerHTML = `
  <section class="hello fade-in" aria-labelledby="hello">
    <div class="hello__text">
      <h1 id="hello">Bonjour ${esc(P.firstName)} !</h1>
      <p>${exam ? `Votre examen : <b>${exam.toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b> à ${(P.examTime || '09:00').replace(/^0?(\d+):(\d+)$/, '$1 h $2')}.` : 'Objectif : NCLC ' + P.goal + '.'} ${tasks.length ? `Cette semaine : ${doneTasks} séance${doneTasks > 1 ? 's' : ''} faite${doneTasks > 1 ? 's' : ''} sur ${tasks.length}.` : ''}</p>
    </div>
    ${countdownHTML()}
  </section>

  ${todayHTML()}

  <section class="card resume-card fade-in" style="--d:1" aria-label="Votre prochaine étape">${resumeHTML()}</section>

  ${sessionHTML()}

  ${readyHTML()}

  ${giftHTML()}

  <div class="kpis">
    <div class="kpi fade-in" style="--d:2"><span class="kpi__label">Niveau estimé</span><span class="kpi__value">${nNow === null ? '–' : nclcLabel(nNow).replace('NCLC ', '')}<small>${nNow === null ? '' : ' NCLC'}</small></span><span class="kpi__sub">Objectif NCLC ${P.goal}${gap === 0 ? ' · atteint ✓' : ''}</span></div>
    <div class="kpi fade-in" style="--d:3"><span class="kpi__label">Questions travaillées</span><span class="kpi__value">${answered}</span><span class="kpi__sub">${started} série${started > 1 ? 's' : ''} commencée${started > 1 ? 's' : ''}</span></div>
    <div class="kpi fade-in" style="--d:4"><span class="kpi__label">Examens blancs</span><span class="kpi__value">${exams.length}</span><span class="kpi__sub">${exams.length ? `Dernier : ${exams.at(-1).score} / 699` : 'Aucun pour l’instant'}</span></div>
  </div>

  <div class="dash-grid" style="margin-top:16px">
    <div class="grid">
      <section class="card fade-in" style="--d:2" aria-labelledby="w-t">
        <div class="card__head"><h2 id="w-t">Mon plan de la semaine</h2><span class="pill">${doneTasks}/${tasks.length}</span></div>
        ${tasks.length ? `<ol class="week week--check">${tasks.map((t) => `<li class="${t.d === today ? 'is-today' : ''} ${ticks[t.d] ? 'is-done' : ''}">
          <button type="button" class="tick" data-day="${t.d}" aria-pressed="${!!ticks[t.d]}" aria-label="Marquer ${DAYS[t.d]} comme fait">${icon('check')}</button>
          <span class="week__day">${DAYS[t.d].slice(0, 3)}</span><a class="week__task" href="${t.href}">${esc(t.t)}</a></li>`).join('')}</ol>` : '<p class="trend-empty">Choisissez vos jours dans votre profil pour recevoir un plan.</p>'}
        <p class="note-small">Calculé à partir de vos ${P.days.length} jour${P.days.length > 1 ? 's' : ''} et de vos ${P.hours || 'heures'} par semaine. <a href="profil.html">Modifier</a></p>
      </section>
    </div>

    <div class="grid">
      ${(() => { const due = reviewDue().length, all = Object.keys(getReview().items).length; return `<section class="card rv-card fade-in" style="--d:2" aria-labelledby="rv-t"><span class="rv-card__n ${due ? '' : 'is-zero'}">${due || '✓'}</span><div><h2 id="rv-t">Carnet d’erreurs</h2><p>${due ? `${due} question${due > 1 ? 's' : ''} à revoir aujourd’hui` : all ? 'Rien à revoir aujourd’hui' : 'Vos erreurs arriveront ici'}</p></div><a class="btn btn--sm ${due ? '' : 'btn--outline'}" href="revision.html">${due ? 'Réviser' : 'Ouvrir'}</a></section>`; })()}
      <section class="card fade-in" style="--d:3" aria-labelledby="t-t">
        <div class="card__head"><h2 id="t-t">Mes examens blancs · oral</h2>${co.length ? `<span class="pill pill--blue">${nclcLabel(nclcFor('co', co.at(-1).score))}</span>` : ''}</div>
        ${trendSVG(co, goalCO)}
        ${co.length ? `<p class="note-small">Score sur 699. Ligne rouge : le minimum pour NCLC ${P.goal}.</p>` : ''}
      </section>
      <section class="card fade-in" style="--d:4" aria-labelledby="f-t">
        <div class="card__head"><h2 id="f-t">Ma formule</h2><a class="card__link" href="formule.html">${P.plan ? 'Changer' : 'Voir les formules'}</a></div>
        ${P.plan && planById(P.plan.id) ? `<p class="fm-mine"><b>${esc(planById(P.plan.id).name)}</b> · ${esc(planById(P.plan.id).price)} ${esc(planById(P.plan.id).per)}</p><p class="note-small">En attente de finalisation : notre équipe vous contacte pour le paiement.</p>` : '<p class="note-small">Vous utilisez l’accès gratuit. Choisissez une formule pour débloquer les 40 séries, les corrections et les cours.</p><a class="btn btn--sm" href="formule.html">Choisir ma formule</a>'}
      </section>
      ${P.why ? `<section class="card why fade-in" style="--d:4" aria-label="Mon pourquoi"><span class="eyebrow-sm">Mon pourquoi</span><blockquote>« ${esc(P.why)} »</blockquote></section>` : ''}
      <section class="card fade-in" style="--d:5" aria-labelledby="p-t">
        <div class="card__head"><h2 id="p-t">Mon profil</h2><a class="card__link" href="profil.html">Modifier</a></div>
        <dl class="facts">
          <div><dt>Programme</dt><dd>${esc({ ee: 'Entrée express', peq: 'Québec (PEQ, Arrima)', pcp: 'Programme provincial', cit: 'Citoyenneté', pt: 'Permis d’études ou de travail', nsp: 'À préciser' }[P.program] || '–')}</dd></div>
          <div><dt>Rythme</dt><dd>${esc(P.hours)} · ${P.days.map((d) => DAYS[d].slice(0, 3)).join(', ')}${P.moment ? ' · ' + esc(P.moment) : ''}</dd></div>
          <div><dt>À travailler</dt><dd>${esc(SKILL[P.worry] || '–')}</dd></div>
          <div><dt>Compte</dt><dd>${esc(user.email)}</dd></div>
        </dl>
      </section>
    </div>
  </div>`;

  /* Interactions */
  document.querySelectorAll('.tick').forEach((b) => b.addEventListener('click', () => {
    const w = toggleWeek(weekKey, Number(b.dataset.day));
    D.week[weekKey] = w; render();
  }));
  document.getElementById('restart')?.addEventListener('click', (e) => {
    const { id, mode } = e.currentTarget.dataset;
    if (mode === 'entrainement') clearProgress(id);
    location.href = `test.html?serie=${id}&mode=${mode}`;
  });
  document.getElementById('daily-go')?.addEventListener('click', openDaily);
  mountTour(document.querySelector('.hello__text'));
  const gt = document.getElementById('gift-text');
  gt?.addEventListener('input', () => {
    const n = words(gt.value);
    document.getElementById('gift-count').textContent = `${n} mot${n > 1 ? 's' : ''}${n && n < 60 ? ' · encore ' + (60 - n) : n > 120 ? ' · ' + (n - 120) + ' de trop' : ''}`;
    document.getElementById('gift-send').disabled = n < 60 || n > 120;
  });
  document.getElementById('gift-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = gt.value.trim(), n = words(text);
    if (n < 60 || n > 120) return;
    const btn = document.getElementById('gift-send'); btn.disabled = true; btn.textContent = 'Envoi…';
    try { const row = await submit({ kind: 'ee', task: 1, subject: GIFT_TASK, body: text }); SUBS.unshift(row); logActivity({ xp: 30, kind: 'gift' }); }
    catch (err) { btn.disabled = false; btn.textContent = 'Réessayer'; return; }
    Object.assign(P, setProfile({ gift: { task: GIFT_TASK, text, words: n, at: new Date().toISOString(), status: 'envoyee' } }));
    location.reload();
  });
  document.querySelectorAll('[data-fbplay]').forEach((b) => b.addEventListener('click', async () => { const a = document.createElement('audio'); a.controls = true; a.className = 'or-player'; a.src = (await audioUrl(b.dataset.fbplay)) || ''; b.replaceWith(a); a.play().catch(() => {}); }));
  document.getElementById('date-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = document.getElementById('d-in').value;
    if (!v) return;
    setProfile({ examDate: v, examStatus: 'date' });
    location.reload();
  });
}

/* Une alerte « correction arrivée » mène ici : si elle concerne un autre texte que l'offert, on ouvre Expressions */
const lastText = SUBS.filter((x) => x.kind === 'ee' && x.status === 'corrigee').sort((a, b) => String(b.corrected_at).localeCompare(String(a.corrected_at)))[0];
if (location.hash === '#correction' && lastText && lastText !== giftSub) location.replace('expression-orale.html?type=ecrit');

render();
if (location.hash === "#daily") setTimeout(() => document.getElementById("daily-go")?.click(), 300);
if (location.hash === "#correction") document.getElementById("correction")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
setInterval(tick, 1000);
