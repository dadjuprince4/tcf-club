/* Espace élève : prochaine séance (lien, report, annulation) et retours des séances passées */
import { boot } from '../app/session.js';
import { initShell } from '../app/shell.js';
import { icon } from '../app/icons.js';
import { pushCTA } from '../app/notify.js';
import { T, esc, mine, cancel, errorText, dayLong, time, tzCity, untilText, face, titleOf, googleURL, downloadICS } from './data.js';

initShell(await boot());
const main = document.getElementById('main'), dlg = document.getElementById('ms-dialog');
let L = [];

const late = (b) => new Date(b.starts_at) - Date.now() < 24 * 3600000;
function nextHTML(b) {
  return `<section class="card ms-next fade-in" aria-labelledby="nx">
    <div class="ms-next__who">${face(b.examiner)}<div><span class="eyebrow-sm">${T('Prochaine séance', 'Next session')}</span><h2 id="nx">${esc(dayLong(b.starts_at))}, ${esc(time(b.starts_at))}</h2><p>${T('Avec', 'With')} <b data-noi18n>${esc(b.examiner.name)}</b> · ${Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / 60000)} min · ${T('heure de', 'time in')} ${esc(tzCity())}</p></div><span class="pill pill--blue" id="until">${esc(untilText(b.starts_at))}</span></div>
    <div class="ms-next__act">${b.meeting_url ? `<a class="btn" href="${esc(b.meeting_url)}" target="_blank" rel="noopener">${icon('video')} ${T('Rejoindre la visio', 'Join the video call')}</a>` : `<p class="note-small">${T('Le lien de la visio apparaîtra ici avant la séance.', 'The video link will appear here before the session.')}</p>`}
      <a class="btn btn--outline btn--sm" href="${esc(googleURL(b))}" target="_blank" rel="noopener">${T('Google Agenda', 'Google Calendar')}</a><button type="button" class="btn btn--outline btn--sm" id="ics">.ics</button></div>
    ${b.note ? `<p class="ms-note"><small>${T('Votre message', 'Your message')}</small><span data-noi18n>${esc(b.note)}</span></p>` : ''}
    <div class="ms-next__foot">${late(b) ? `<p class="note-small">${T('Il reste moins de 24 h : l’horaire ne peut plus être modifié.', 'Less than 24 h left: the time can no longer be changed.')}</p>` : `<a class="cx-btn" href="reserver.html?r=${esc(b.id)}">${T('Déplacer', 'Reschedule')}</a><button type="button" class="cx-btn is-danger" id="cancel">${T('Annuler la séance', 'Cancel the session')}</button>`}</div>
  </section><div id="push" class="ms-push"></div>`;
}
const PILL = { confirmee: ['pill--amber', 'Retour en préparation', 'Feedback coming'], terminee: ['pill--ok', 'Terminée', 'Completed'], absent: ['pill--grey', 'Séance manquée', 'Missed'], annulee: ['pill--grey', 'Annulée', 'Cancelled'] };
function pastHTML(b) {
  const [c, fr, en] = PILL[b.status];
  return `<li class="card ms-past"><div class="ms-past__top">${face(b.examiner, 'is-sm')}<div><b>${esc(dayLong(b.starts_at))}</b><small>${T('Avec', 'With')} ${esc(b.examiner.name)}</small></div>${b.nclc ? `<span class="ms-nclc"><small>${T('NCLC estimé', 'Estimated CLB')}</small><b>${b.nclc}</b></span>` : `<span class="pill ${c}">${T(fr, en)}</span>`}</div>
    ${b.feedback_text ? `<p class="ms-fb" data-noi18n>${esc(b.feedback_text)}</p>` : ''}${b.status === 'annulee' && b.cancelled_by === 'equipe' ? `<p class="note-small">${T('Annulée par l’équipe', 'Cancelled by the team')}${b.cancel_reason ? ` : <span data-noi18n>${esc(b.cancel_reason)}</span>` : '.'}</p>` : ''}</li>`;
}
function render() {
  const now = new Date(), up = L.filter((b) => b.status === 'confirmee' && new Date(b.ends_at) > now).sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  const past = L.filter((b) => b !== up);
  main.innerHTML = `<div class="page-head fade-in"><span class="eyebrow-sm">${T('Examens blancs en visio', 'Mock tests by video')}</span><h1>${T('Mes séances', 'My sessions')}</h1></div>
    ${up ? nextHTML(up) : `<section class="card ms-empty fade-in"><span class="ms-empty__ic">${icon('video')}</span><div><h2>${T('Passez l’oral avec un professeur', 'Take the speaking test with a teacher')}</h2><p>${T('50 minutes en visio : deux simulations, un retour détaillé et votre NCLC estimé.', '50 minutes by video: two simulations, detailed feedback and your estimated CLB.')}</p></div><a class="btn" href="reserver.html">${T('Choisir un horaire', 'Choose a time')} ${icon('arrow')}</a></section>`}
    ${past.length ? `<h2 class="ms-h">${T('Séances passées', 'Past sessions')}</h2><ul class="ms-list">${past.map(pastHTML).join('')}</ul>` : ''}`;
  if (!up) return;
  document.getElementById('ics').addEventListener('click', () => downloadICS(up));
  document.getElementById('cancel')?.addEventListener('click', () => ask(up));
  pushCTA(document.getElementById('push'), { text: T('Recevez un rappel la veille et une heure avant votre séance.', 'Get a reminder the day before and one hour before your session.') });
}
function ask(b) {
  dlg.innerHTML = `<div class="modal__inner"><div class="modal__head"><h2>${T('Annuler cette séance ?', 'Cancel this session?')}</h2><p>${esc(dayLong(b.starts_at))}, ${esc(time(b.starts_at))} · <span data-noi18n>${esc(b.examiner.name)}</span></p></div>
    <p>${T('Votre place sera proposée à un autre élève. Vous pouvez aussi choisir un autre horaire.', 'Your place will be offered to another student. You can also choose another time.')}</p><p class="lt-error" id="d-err" role="alert" hidden></p>
    <a class="btn btn--blue btn--block" href="reserver.html?r=${esc(b.id)}">${T('Choisir un autre horaire', 'Choose another time')}</a><button type="button" class="btn btn--outline btn--block" id="d-yes">${T('Annuler la séance', 'Cancel the session')}</button><button type="button" class="modal__close" id="d-no">${T('Garder ma séance', 'Keep my session')}</button></div>`;
  dlg.showModal();
  dlg.querySelector('#d-no').addEventListener('click', () => dlg.close());
  dlg.querySelector('#d-yes').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await cancel(b.id); L = await mine(); dlg.close(); render(); } catch (x) { const r = dlg.querySelector('#d-err'); r.textContent = errorText(x); r.hidden = false; e.target.disabled = false; }
  });
}
main.innerHTML = '<div class="rs-load" role="status"><i></i><i></i></div>';
try { L = await mine(); render(); } catch (e) { main.innerHTML = `<div class="empty"><h1>${T('Mes séances', 'My sessions')}</h1><p>${esc(errorText(e))}</p><button type="button" class="btn" onclick="location.reload()">${T('Réessayer', 'Try again')}</button></div>`; }
setInterval(() => { const u = document.getElementById('until'), b = L.find((x) => x.status === 'confirmee' && new Date(x.ends_at) > new Date()); if (u && b) u.textContent = untilText(b.starts_at); }, 30000);
