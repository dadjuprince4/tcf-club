/* ==========================================================================
   Page de réservation (publique) : examinateur → jour → heure → confirmation
   La connexion n'est demandée qu'au moment de confirmer ; le choix est gardé
   dans l'adresse (?e=…&s=…&go=1). Report d'une séance : ?r=<identifiant>.
   ========================================================================== */
import { T, esc, TZ, tzCity, catalog, book, reschedule, mine, waitStatus, waitJoin, maybeLogged, errorText, errorCode, dayLong, weekday, dayNum, monthName, hour24, time, dayKeyOf, face, titleOf, googleURL, downloadICS } from './data.js';

const root = document.getElementById('rs');
const Q = new URLSearchParams(location.search);
const NOTE = 'tcfclub.exam.note';
const store = { get: () => { try { return sessionStorage.getItem(NOTE) || ''; } catch (e) { return ''; } }, set: (v) => { try { sessionStorage.setItem(NOTE, v); } catch (e) { /* rien */ } } };
const ic = { left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>', right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>', video: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h13v12H3zM16 10l5-3v10l-5-3"/></svg>', clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16zM12 8v4l3 2"/></svg>', cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>', check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' };

let C = null, moving = null, upcoming = null;
const sel = { who: '', day: '', start: '', ex: '' };
const by = (id) => C.examiners.find((e) => e.id === id);
const list = () => (sel.who ? [by(sel.who)] : C.examiners);
/* { jour → { heure ISO → [examinateurs libres] } } */
function agenda() {
  const out = new Map();
  list().forEach((e) => e.slots.forEach((s) => {
    const t = new Date(s).toISOString(), k = dayKeyOf(t);
    if (!out.has(k)) out.set(k, new Map());
    const d = out.get(k); if (!d.has(t)) d.set(t, []); d.get(t).push(e);
  }));
  return new Map([...out].sort((a, b) => a[0].localeCompare(b[0])));
}
function days() {
  const out = [], n = C.rules.days;
  for (let i = 0; i <= n; i += 1) { const d = new Date(Date.now() + i * 86400000); out.push([dayKeyOf(d), d]); }
  return out;
}
const canMove = () => !!upcoming && new Date(upcoming.starts_at) - Date.now() > C.rules.change_h * 3600000;
const total = () => C.examiners.reduce((n, e) => n + e.slots.length, 0);

/* ---------------- Morceaux ---------------- */
function whoHTML() {
  return `<div class="rs-who" role="radiogroup" aria-label="${T('Choisir un examinateur', 'Choose an examiner')}">
    <button type="button" class="rs-chip" role="radio" data-who="" aria-checked="${!sel.who}"><span class="rs-stack">${C.examiners.slice(0, 3).map((e) => face(e, 'is-xs')).join('')}</span><span><b>${T('Peu importe', 'Anyone')}</b><small>${T('le plus de choix', 'most choice')}</small></span></button>
    ${C.examiners.map((e) => `<button type="button" class="rs-chip" role="radio" data-who="${esc(e.id)}" aria-checked="${sel.who === e.id}"${e.slots.length ? '' : ' data-empty'}>${face(e, 'is-sm')}<span><b data-noi18n>${esc(e.name)}</b><small>${e.slots.length ? T(`${e.slots.length} créneau${e.slots.length > 1 ? 'x' : ''}`, `${e.slots.length} slot${e.slots.length > 1 ? 's' : ''}`) : T('complet', 'fully booked')}</small></span></button>`).join('')}
  </div>${sel.who && by(sel.who).bio ? `<p class="rs-bio" data-noi18n>${esc(by(sel.who).bio)}</p>` : ''}`;
}
function daysHTML(A) {
  return `<div class="rs-days"><button type="button" class="rs-nav" data-scroll="-1" aria-label="${T('Jours précédents', 'Previous days')}">${ic.left}</button>
    <div class="rs-strip" id="strip" role="radiogroup" aria-label="${T('Choisir un jour', 'Choose a day')}">${days().map(([k, d]) => { const n = A.get(k)?.size || 0; return `<button type="button" class="rs-day" role="radio" data-day="${k}" aria-checked="${sel.day === k}"${n ? '' : ' disabled'} aria-label="${esc(dayLong(d))} : ${n ? T(`${n} horaires`, `${n} times`) : T('aucun horaire', 'no times')}"><small>${esc(weekday(d).replace('.', ''))}</small><b>${dayNum(d)}</b><i>${n || '–'}</i></button>`; }).join('')}</div>
    <button type="button" class="rs-nav" data-scroll="1" aria-label="${T('Jours suivants', 'Next days')}">${ic.right}</button></div>`;
}
function timesHTML(A) {
  const d = A.get(sel.day);
  if (!d) return `<p class="rs-none">${T('Aucun horaire libre avec cet examinateur pour le moment. Essayez « Peu importe ».', 'No free times with this examiner for now. Try “Anyone”.')}</p>`;
  const all = [...d].sort((a, b) => a[0].localeCompare(b[0]));
  const G = [[T('Matin', 'Morning'), (h) => h < 12], [T('Après-midi', 'Afternoon'), (h) => h >= 12 && h < 18], [T('Soir', 'Evening'), (h) => h >= 18]];
  return `<h3 class="rs-date">${esc(dayLong(all[0][0]))}</h3>${G.map(([l, ok]) => { const L = all.filter(([t]) => ok(hour24(t))); return L.length ? `<div class="rs-group"><p>${l}</p><div class="rs-times">${L.map(([t, who]) => `<button type="button" class="rs-time" data-start="${t}" aria-pressed="${sel.start === t}"><b>${esc(time(t))}</b>${sel.who ? '' : `<span class="rs-stack">${who.slice(0, 3).map((e) => face(e, 'is-xs')).join('')}</span><span class="sr-only">${who.map((e) => esc(e.name)).join(', ')}</span>`}</button>`).join('')}</div></div>` : ''; }).join('')}`;
}
function sideHTML(A) {
  const free = sel.start ? A.get(sel.day)?.get(sel.start) || [] : [];
  const e = sel.ex ? by(sel.ex) : null;
  const endAt = sel.start ? new Date(new Date(sel.start).getTime() + C.rules.minutes * 60000) : null;
  return `<h2>${moving ? T('Nouvel horaire', 'New time') : T('Votre séance', 'Your session')}</h2>
    ${moving ? `<p class="rs-old">${T('Actuellement', 'Currently')} : <s>${esc(dayLong(moving.starts_at))}, ${esc(time(moving.starts_at))}</s></p>` : ''}
    ${e ? `<div class="rs-sum">${face(e)}<div><b data-noi18n>${esc(e.name)}</b><small>${esc(titleOf(e))}</small></div></div>
      ${free.length > 1 ? `<fieldset class="rs-pick"><legend>${T('Libres à cette heure', 'Free at this time')}</legend>${free.map((x) => `<button type="button" data-ex="${esc(x.id)}" aria-pressed="${x.id === e.id}">${face(x, 'is-xs')}<span data-noi18n>${esc(x.name)}</span></button>`).join('')}</fieldset>` : ''}
      <ul class="rs-facts"><li>${ic.cal}<span><b>${esc(dayLong(sel.start))}</b></span></li><li>${ic.clock}<span><b>${esc(time(sel.start))} – ${esc(time(endAt))}</b><small>${T('heure de', 'time in')} ${esc(tzCity())}</small></span></li><li>${ic.video}<span>${T('En visio, lien dans « Mes séances »', 'By video, link in “My sessions”')}</span></li></ul>`
      : `<p class="rs-hint">${T('Choisissez un jour, puis une heure.', 'Choose a day, then a time.')}</p>
      <ul class="rs-facts"><li>${ic.clock}<span>${T('40 minutes en visio', '40 minutes by video')}</span></li><li>${ic.check}<span>${T('Deux simulations de l’épreuve orale', 'Two simulations of the speaking test')}</span></li><li>${ic.check}<span>${T('Retour détaillé et NCLC estimé', 'Detailed feedback and estimated CLB')}</span></li></ul>`}
    ${moving || upcoming || !e ? '' : `<label class="rs-note" for="note">${T('Un message pour votre examinateur', 'A message for your examiner')} <small>(${T('facultatif', 'optional')})</small><textarea id="note" rows="3" maxlength="600" placeholder="${T('Ex. : je bloque sur la tâche 3.', 'E.g. I struggle with task 3.')}">${esc(store.get())}</textarea></label>`}
    <p class="lt-error" id="err" role="alert" hidden></p>
    ${upcoming && !moving
      ? (canMove() ? `<button type="button" class="btn btn--lg btn--block" id="swap"${e ? '' : ' disabled'}>${T('Déplacer ma séance ici', 'Move my session here')}</button>` : `<a class="btn btn--lg btn--block" href="mes-seances.html">${T('Voir ma séance', 'See my session')}</a>`)
      : `<button type="button" class="btn btn--lg btn--block" id="go"${e ? '' : ' disabled'}>${moving ? T('Déplacer ma séance', 'Move my session') : T('Confirmer ma séance', 'Confirm my session')}</button>`}
    <p class="rs-rule">${sel.start && new Date(sel.start) - Date.now() < 24 * 3600000 ? T('Cette séance commence dans moins de 24 h : vous ne pourrez plus la déplacer ni l’annuler.', 'This session starts in less than 24 h: you will not be able to move or cancel it.') : T('Report ou annulation possible jusqu’à 24 h avant.', 'Reschedule or cancel up to 24 h before.')}</p>`;
}

const bannerHTML = () => `${upcoming && !moving ? `<div class="rs-banner">${face(upcoming.examiner, 'is-sm')}<p><b>${T('Vous avez déjà une séance', 'You already have a session')}</b> ${esc(dayLong(upcoming.starts_at))}, ${esc(time(upcoming.starts_at))}.</p><a class="btn btn--sm btn--outline" href="mes-seances.html">${T('Voir ma séance', 'See my session')}</a></div>` : ''}`;

/* ---------------- Rendu ---------------- */
function render(focusTimes) {
  const A = agenda();
  if (!A.has(sel.day)) { sel.day = [...A.keys()][0] || ''; sel.start = ''; sel.ex = ''; }
  if (sel.start && !A.get(sel.day)?.has(sel.start)) { sel.start = ''; sel.ex = ''; }
  if (sel.start) { const fr = A.get(sel.day).get(sel.start); if (!fr.some((x) => x.id === sel.ex)) sel.ex = fr[0].id; }
  const left = document.getElementById('strip')?.scrollLeft;
  const whoLeft = root.querySelector('.rs-who')?.scrollLeft || 0;
  root.innerHTML = `<div class="rs-head"><h1>${moving ? T('Déplacer votre séance', 'Move your session') : T('Réservez votre examen blanc oral', 'Book your mock speaking test')}</h1>
      <p>${T('En visio, avec un examinateur. Choisissez l’horaire qui vous arrange.', 'By video, with an examiner. Choose the time that suits you.')}${C.demo ? ` <span class="demo-badge">${T('Horaires d’exemple', 'Sample times')}</span>` : ''}</p></div>
    ${bannerHTML()}
    <div class="rs-grid"><section class="rs-main" aria-label="${T('Horaires', 'Times')}">
      ${whoHTML()}
      <div class="rs-month"><b id="month"></b><span>${T('Heure de', 'Time in')} ${esc(tzCity())}</span></div>
      ${daysHTML(A)}
      <div class="rs-slots" id="slots">${timesHTML(A)}</div>
    </section><aside class="rs-side" id="side" aria-live="polite">${sideHTML(A)}</aside></div>
    ${sel.start ? `<div class="rs-bar"><span><b>${esc(time(sel.start))}</b><small>${esc(dayLong(sel.start))} · ${esc(by(sel.ex).name)}</small></span><button type="button" class="btn btn--sm" id="bar-go">${T('Continuer', 'Continue')}</button></div>` : ''}`;
  document.body.classList.toggle('has-bar', !!sel.start);
  const strip = document.getElementById('strip');
  if (left != null) strip.scrollLeft = left; else strip.querySelector('[aria-checked="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  root.querySelector('.rs-who').scrollLeft = whoLeft;
  /* Mois affiché(s) selon les jours visibles */
  const cells = [...strip.children];
  const months = () => {
    const L = strip.scrollLeft, R = L + strip.clientWidth, v = cells.filter((c) => c.offsetLeft + c.offsetWidth / 2 > L && c.offsetLeft + c.offsetWidth / 2 < R);
    if (!v.length) return;
    const at = (c) => monthName(c.dataset.day + 'T12:00:00Z', 'UTC'), a = at(v[0]), z = at(v.at(-1));
    document.getElementById('month').textContent = a === z ? a : `${a.replace(a.slice(-4) === z.slice(-4) ? / \d{4}$/ : /$^/, '')} – ${z}`;
  };
  strip.addEventListener('scroll', () => requestAnimationFrame(months), { passive: true }); months();
  if (focusTimes) root.querySelector(focusTimes)?.focus({ preventScroll: true });
  wire();
}
function wire() {
  const on = (q, fn) => root.querySelectorAll(q).forEach((b) => b.addEventListener('click', () => fn(b)));
  on('[data-who]', (b) => { sel.who = b.dataset.who; if (sel.who) sel.ex = ''; render(`[data-who="${sel.who}"]`); url(); });
  on('[data-day]', (b) => { sel.day = b.dataset.day; sel.start = ''; sel.ex = ''; render(`[data-day="${sel.day}"]`); url(); });
  on('[data-start]', (b) => { sel.start = b.dataset.start; sel.ex = sel.who || ''; render(`[data-start="${sel.start}"]`); url(); });
  on('[data-ex]', (b) => { sel.ex = b.dataset.ex; render(`[data-ex="${sel.ex}"]`); url(); });
  on('[data-scroll]', (b) => document.getElementById('strip').scrollBy({ left: Number(b.dataset.scroll) * 320, behavior: 'smooth' }));
  document.getElementById('note')?.addEventListener('input', (e) => store.set(e.target.value));
  document.getElementById('go')?.addEventListener('click', confirm);
  document.getElementById('swap')?.addEventListener('click', () => { moving = upcoming; render('#go'); url(); });
  document.getElementById('bar-go')?.addEventListener('click', () => document.getElementById('side').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  const bar = root.querySelector('.rs-bar'), go = document.getElementById('go') || document.getElementById('swap');
  if (bar && go && 'IntersectionObserver' in window) new IntersectionObserver(([x]) => bar.classList.toggle('is-off', x.isIntersecting)).observe(go);
}
function url(extra = {}) {
  const p = new URLSearchParams();
  const e = by(sel.ex) || by(sel.who);
  if (e) p.set('e', e.slug);
  if (sel.start) p.set('s', sel.start);
  if (moving) p.set('r', moving.id);
  Object.entries(extra).forEach(([k, v]) => p.set(k, v));
  const u = 'reserver.html' + (p.toString() ? '?' + p : '');
  if (!extra.go) history.replaceState(null, '', u);
  return u;
}

async function confirm() {
  const btn = document.getElementById('go'), err = document.getElementById('err');
  const pick = { ex: sel.ex, start: sel.start };
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = moving ? T('Déplacement…', 'Moving…') : T('Réservation…', 'Booking…'); err.hidden = true;
  try {
    const { getUser } = await import('../app/auth.js');
    if (!(await getUser())) { location.href = 'connexion.html?next=' + encodeURIComponent(url({ go: '1' })); return; }
    let id = moving?.id;
    if (moving) await reschedule(id, pick.ex, pick.start); else id = await book(pick.ex, pick.start, store.get().trim());
    store.set('');
    const b = (await mine()).find((x) => x.id === id);
    done(b || { id, starts_at: pick.start, ends_at: new Date(new Date(pick.start).getTime() + C.rules.minutes * 60000).toISOString(), examiner: by(pick.ex) });
  } catch (e) {
    if (errorCode(e) === 'creneau_indisponible') { try { C = await catalog(); } catch (x) { /* on garde l'ancien */ } sel.start = ''; sel.ex = ''; render(); }
    const b2 = document.getElementById('go'), e2 = document.getElementById('err');
    b2.textContent = label; b2.disabled = !sel.start; e2.textContent = errorText(e); e2.hidden = false; e2.scrollIntoView({ block: 'nearest' });
  }
}

function done(b) {
  document.body.classList.remove('has-bar');
  history.replaceState(null, '', 'reserver.html');
  root.innerHTML = `<section class="rs-done"><div class="rs-done__mark" aria-hidden="true"><svg viewBox="0 0 220 185"><path pathLength="1" d="M52 18H163C181 18 195 32 195 50V108C195 126 181 140 163 140H100L57 169V140H52C34 140 20 126 20 108V50C20 32 34 18 52 18Z"/><path pathLength="1" class="is-check" d="M74 80l26 26 48-52"/></svg></div>
    <h1 tabindex="-1">${moving ? T('Votre séance est déplacée', 'Your session has been moved') : T('Votre séance est réservée', 'Your session is booked')}</h1>
    <p class="rs-done__when"><b>${esc(dayLong(b.starts_at))}</b>, ${esc(time(b.starts_at))} <small>(${T('heure de', 'time in')} ${esc(tzCity())})</small></p>
    <div class="rs-sum">${face(b.examiner)}<div><b data-noi18n>${esc(b.examiner.name)}</b><small>${esc(titleOf(b.examiner))}</small></div></div>
    <div class="rs-done__act"><a class="btn btn--lg" href="mes-seances.html">${T('Voir ma séance', 'See my session')}</a><a class="btn btn--outline" href="${esc(googleURL(b))}" target="_blank" rel="noopener">${T('Google Agenda', 'Google Calendar')}</a><button type="button" class="btn btn--outline" id="ics">${T('Autre agenda (.ics)', 'Other calendar (.ics)')}</button></div>
    <div id="push" class="rs-done__push"></div>
    <div class="rs-tips"><h2>${T('Pour bien vous préparer', 'How to prepare')}</h2><ul><li>${T('Testez votre micro et votre caméra la veille.', 'Test your microphone and camera the day before.')}</li><li>${T('Installez-vous au calme, avec une bonne connexion.', 'Find a quiet place with a good connection.')}</li><li><a href="expression-orale.html">${T('Entraînez-vous sur une tâche d’expression orale', 'Practise a speaking task')}</a></li></ul></div></section>`;
  root.querySelector('h1').focus({ preventScroll: true }); scrollTo(0, 0);
  document.getElementById('ics').addEventListener('click', () => downloadICS(b));
  import('../app/notify.js').then((m) => m.pushCTA(document.getElementById('push'), { text: T('Recevez un rappel la veille et une heure avant votre séance.', 'Get a reminder the day before and one hour before your session.') })).catch(() => {});
}

function emptyState() {
  const n = C.examiners.length;
  root.innerHTML = `<div class="rs-head"><h1>${T('Réservez votre examen blanc oral', 'Book your mock speaking test')}</h1></div>${bannerHTML()}
  <section class="rs-empty rs-soon">
    <div class="rs-soon__cal" aria-hidden="true"><span></span><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="rs-stack is-big">${C.examiners.map((e, k) => `<span style="--k:${k}">${face(e)}</span>`).join('')}</div>
    <h2>${upcoming ? T('De nouveaux horaires arrivent bientôt', 'New times are coming soon') : T('Les premiers horaires arrivent bientôt', 'The first times are coming soon')}</h2>
    <p>${n ? T(`${n} examinateur${n > 1 ? 's' : ''} prépare${n > 1 ? 'nt' : ''} leur agenda.`, `${n} examiner${n > 1 ? 's are' : ' is'} setting up their calendar.`) + ' ' : ''}${T('Laissez-nous vous prévenir dès qu’une séance est réservable.', 'Let us tell you as soon as a session can be booked.')}</p>
    <div class="rs-soon__act" id="wl"><button type="button" class="btn btn--lg" id="wl-go" disabled>${T('Me prévenir', 'Notify me')}</button></div>
    <ul class="rs-facts rs-soon__facts"><li>${ic.clock}<span>${T('40 minutes en visio', '40 minutes by video')}</span></li><li>${ic.check}<span>${T('Deux simulations de l’épreuve orale', 'Two simulations of the speaking test')}</span></li><li>${ic.check}<span>${T('Retour détaillé et NCLC estimé', 'Detailed feedback and estimated CLB')}</span></li></ul>
    <a class="rs-soon__alt" href="expression-orale.html">${T('En attendant, s’entraîner à l’oral', 'Meanwhile, practise speaking')} →</a>
  </section>`;
  const box = document.getElementById('wl');
  const paint = (on) => {
    box.innerHTML = on
      ? `<p class="rs-soon__ok" role="status"><span aria-hidden="true">✓</span>${T('C’est noté : vous recevrez une notification dès l’ouverture.', 'Done: you will get a notification as soon as it opens.')}</p><button type="button" class="cx-btn" id="wl-off">${T('Ne plus me prévenir', 'Stop notifying me')}</button>`
      : `<button type="button" class="btn btn--lg" id="wl-go">${T('Me prévenir', 'Notify me')}</button>`;
    box.querySelector('#wl-go')?.addEventListener('click', join);
    box.querySelector('#wl-off')?.addEventListener('click', async () => { try { await waitJoin(false); paint(false); } catch (e) { /* rien */ } });
  };
  const join = async () => {
    const b = box.querySelector('#wl-go'); b.disabled = true;
    try {
      const { getUser } = await import('../app/auth.js');
      if (!(await getUser())) { location.href = 'connexion.html?next=' + encodeURIComponent('reserver.html?wl=1'); return; }
      await waitJoin(true); paint(true); box.nextElementSibling?.classList.contains('rs-done__push') && box.nextElementSibling.remove();
      import('../app/notify.js').then((m) => { const d = document.createElement('div'); d.className = 'rs-done__push'; box.after(d); m.pushCTA(d, { text: T('Activez les notifications sur ce téléphone pour être prévenu tout de suite.', 'Turn on notifications on this phone to hear right away.') }); }).catch(() => {});
    } catch (e) {
      b.disabled = false; box.querySelector('.lt-error')?.remove();
      b.insertAdjacentHTML('afterend', `<p class="lt-error" role="alert">${esc(errorText(e))}</p>`);
    }
  };
  (async () => { const on = maybeLogged() ? await waitStatus() : false; if (!on && Q.get('wl') === '1' && maybeLogged()) { history.replaceState(null, '', 'reserver.html'); await join.call(null).catch(() => {}); return; } paint(on); })();
}

/* ---------------- Démarrage ---------------- */
(async () => {
  try { C = await catalog(); } catch (e) {
    root.innerHTML = `<section class="rs-empty"><h1>${T('Horaires indisponibles', 'Times unavailable')}</h1><p>${esc(errorText(e))}</p><button type="button" class="btn" onclick="location.reload()">${T('Réessayer', 'Try again')}</button></section>`; return;
  }
  if (maybeLogged()) {
    try {
      const L = await mine(), up = L.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) > new Date());
      upcoming = up.at(-1) || null;
      if (Q.get('r')) moving = up.find((b) => b.id === Q.get('r')) || null;
    } catch (e) { /* visiteur non connecté */ }
  }
  if (!total()) { emptyState(); return; }
  const e = C.examiners.find((x) => x.slug === Q.get('e'));
  if (e && (e.slots.length || !Q.get('s'))) sel.who = e.id; else if (moving && by(moving.examiner.id)?.slots.length) sel.who = moving.examiner.id;
  const s = Q.get('s') && !Number.isNaN(Date.parse(Q.get('s'))) ? new Date(Q.get('s')).toISOString() : '';
  if (s) { sel.start = s; sel.day = dayKeyOf(s); sel.ex = sel.who; }
  render();
  if (s && sel.start !== s) { const x = document.getElementById('err'); x.textContent = errorText('creneau_indisponible'); x.hidden = false; }
  else if (s && Q.get('go') === '1' && maybeLogged() && !(upcoming && !moving)) confirm();
})();
