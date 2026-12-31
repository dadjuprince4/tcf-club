/* ==========================================================================
   Expression écrite : les 3 tâches du TCF Canada (60 minutes en tout à l'examen).
   L'élève écrit, le brouillon se garde tout seul sur l'appareil, puis il envoie
   son texte au professeur. Sujets rédigés par TCF Club (à valider par l'équipe).
   ========================================================================== */
import { icon } from './icons.js';
import { submit, audioUrl } from './corrections.js';
import { pushCTA } from './notify.js';
import { logActivity } from './engage.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = (fr, en) => (document.documentElement.lang === 'en' ? en : fr);
const words = (t) => (t.trim().match(/\S+/g) || []).length;
const dt = (iso) => new Date(iso).toLocaleDateString(T('fr-CA', 'en-CA'), { day: 'numeric', month: 'long' });

const TASKS = {
  1: { name: ['Message', 'Message'], min: 60, max: 120, time: 10,
    what: ['Écrivez un message à une personne précise : décrire, raconter, inviter ou expliquer.', 'Write a message to a specific person: describe, tell, invite or explain.'],
    tips: [['Commencez par saluer la personne.', 'Répondez à chaque point de la consigne.', 'Terminez par une formule simple et votre prénom.'], ['Start by greeting the person.', 'Cover every point in the instructions.', 'End with a simple closing and your first name.']],
    subjects: [
      'Vous organisez une fête pour vos 30 ans. Écrivez un message à vos amis pour les inviter : précisez le lieu, la date, le programme et ce qu’ils peuvent apporter.',
      'Un collègue vient d’arriver dans votre entreprise. Écrivez-lui un message pour lui présenter l’équipe, les horaires et les bons endroits pour déjeuner.',
      'Vous cherchez une personne pour garder votre chat pendant vos vacances. Écrivez un message à votre voisine : expliquez les dates, les habitudes de l’animal et ce qu’il faut faire.',
      'Vous vendez votre vélo sur un site d’annonces. Un acheteur vous demande des détails. Répondez-lui : décrivez le vélo, son état, son prix et proposez un rendez-vous.',
      'Un ami veut s’inscrire dans votre salle de sport. Écrivez-lui un message pour décrire le lieu, les activités, les prix et l’ambiance.',
      'Vous ne pourrez pas venir à un repas de famille. Écrivez un message à votre cousin pour vous excuser, expliquer la raison et proposer une autre date.'
    ] },
  2: { name: ['Récit ou article', 'Story or article'], min: 120, max: 150, time: 20,
    what: ['Racontez une expérience à plusieurs lecteurs, avec vos impressions et vos commentaires.', 'Tell several readers about an experience, with your impressions and comments.'],
    tips: [['Dites où, quand et avec qui dès le début.', 'Racontez au passé, dans l’ordre.', 'Ajoutez ce que vous avez ressenti et votre avis.'], ['Say where, when and with whom from the start.', 'Tell the story in the past, in order.', 'Add how you felt and your opinion.']],
    subjects: [
      'Vous avez participé à une journée de nettoyage dans votre quartier. Racontez cette expérience sur le site de votre ville et dites pourquoi il faut la renouveler.',
      'Vous avez passé une semaine sans téléphone portable. Racontez cette expérience sur votre blogue et donnez votre avis.',
      'Vous avez assisté à un festival de musique ou de cinéma. Écrivez un article pour le journal de votre école : racontez la journée et donnez vos impressions.',
      'Vous avez changé de métier il y a un an. Racontez ce changement sur un forum et expliquez ce qu’il vous a apporté.',
      'Vous avez suivi un cours de cuisine avec des inconnus. Racontez cette soirée sur un site de loisirs et dites si vous la recommandez.',
      'Vous avez voyagé en train pendant plusieurs jours. Racontez ce voyage sur un site de voyageurs et partagez vos conseils.'
    ] },
  3: { name: ['Comparer deux points de vue', 'Compare two points of view'], min: 120, max: 180, time: 30,
    what: ['Lisez deux avis opposés. Résumez-les en 40 à 60 mots, puis donnez votre position en 80 à 120 mots.', 'Read two opposing opinions. Sum them up in 40 to 60 words, then give your position in 80 to 120 words.'],
    tips: [['Première partie : résumez les deux avis avec vos propres mots, sans donner le vôtre.', 'Deuxième partie : donnez votre position avec deux raisons et un exemple.', 'Séparez bien les deux parties.'], ['Part one: sum up both opinions in your own words, without giving yours.', 'Part two: give your position with two reasons and an example.', 'Keep the two parts clearly separate.']],
    subjects: [
      { t: 'Le télétravail : une bonne solution ?', a: 'Travailler chez soi évite les longs trajets. On gagne du temps pour sa famille, on dépense moins et on se concentre mieux, loin du bruit des bureaux.', b: 'À la maison, on finit par travailler tout le temps. On voit moins ses collègues, l’esprit d’équipe disparaît et certaines personnes se sentent très seules.' },
      { t: 'Faut-il interdire le téléphone à l’école ?', a: 'Sans téléphone, les élèves écoutent mieux et recommencent à se parler pendant les pauses. C’est aussi un moyen de limiter les moqueries en ligne.', b: 'Le téléphone est un outil utile pour chercher une information ou joindre ses parents. L’école devrait apprendre à bien s’en servir au lieu de l’interdire.' },
      { t: 'Vivre en ville ou à la campagne ?', a: 'En ville, tout est proche : le travail, les médecins, les écoles et les spectacles. On peut se passer de voiture et rencontrer des gens très différents.', b: 'À la campagne, on respire un air plus pur et les logements sont plus grands. Les voisins se connaissent et les enfants jouent dehors en sécurité.' },
      { t: 'Les achats en ligne', a: 'Acheter en ligne fait gagner du temps. On compare les prix facilement et on reçoit ses achats chez soi, même quand on habite loin des magasins.', b: 'Les achats en ligne font fermer les petits commerces et multiplient les emballages. En magasin, on essaie le produit et on reçoit de vrais conseils.' }
    ] }
};
const title = (x) => (typeof x === 'string' ? x : x.t);
/* Texte enregistré avec la copie : le professeur voit la consigne entière */
const fullSubject = (x) => (typeof x === 'string' ? x : `${x.t} Document 1 : ${x.a} Document 2 : ${x.b}`);

export function createEcrit({ main, head, wireHead, reload, uid }) {
  let mine = [];
  const key = (n, i) => `tcfclub.ecrit.${uid}.${n}-${i}`;
  const draft = (n, i) => { try { return localStorage.getItem(key(n, i)) || ''; } catch (e) { return ''; } };
  const keep = (n, i, v) => { try { if (v.trim()) localStorage.setItem(key(n, i), v); else localStorage.removeItem(key(n, i)); return true; } catch (e) { return false; } };
  const range = (t) => T(`${t.min} à ${t.max} mots`, `${t.min} to ${t.max} words`);

  function item(m) {
    const done = m.status === 'corrigee';
    return `<li class="or-item ${done ? 'is-done' : ''}">
      <div class="or-item__top"><b>${T('Tâche', 'Task')} ${m.task} · ${esc(T(...(TASKS[m.task]?.name || ['', ''])))}</b><span class="pill ${done ? 'pill--ok' : 'pill--amber'}">${done ? T('Corrigé', 'Marked') : T('En attente', 'Pending')}</span></div>
      <p class="or-item__sub" data-noi18n>${esc(String(m.subject).split(' Document 1 : ')[0])}</p>
      <p class="note-small">${T('Envoyé le', 'Sent on')} ${esc(dt(m.created_at))} · ${words(m.body || '')} ${T('mots', 'words')}</p>
      <details class="ec-text"><summary>${T('Relire mon texte', 'Read my text again')}</summary><p data-noi18n>${esc(m.body)}</p></details>
      ${done ? `<div class="or-fb"><div class="or-fb__head"><span class="or-fb__av">${icon('check')}</span><div><b>${T('Retour du professeur', 'Teacher’s feedback')}</b><small>${esc(dt(m.corrected_at))}${m.nclc ? ` · ${T('NCLC estimé', 'Estimated CLB')} : ${m.nclc}` : ''}</small></div></div>
        ${m.feedback_audio_path ? `<button type="button" class="btn btn--sm" data-play="${esc(m.feedback_audio_path)}">${icon('play')} ${T('Écouter le retour vocal', 'Listen to the voice feedback')}</button>` : ''}
        ${m.feedback_text ? `<p class="or-fb__txt" data-noi18n>${esc(m.feedback_text)}</p>` : ''}</div>` : `<p class="note-small">${T('Correction sous 48 h. Vous la retrouverez ici.', 'Marked within 48 hours. You will find it here.')}</p>`}
    </li>`;
  }

  function home(msg = '') {
    const list = mine.filter((m) => m.kind === 'ee'), open = list.filter((m) => m.status === 'envoyee').length;
    main.innerHTML = `${head('ecrit')}
    <div id="sk-panel" role="tabpanel" aria-labelledby="sk-ecrit">
    <section class="or-hero fade-in">
      <div><span class="eyebrow-sm">${T('Correction humaine', 'Human feedback')}</span><h2>${T('Expression écrite', 'Writing')}</h2>
        <p>${T('Écrivez un texte sur une des trois tâches de l’examen. Notre professeur le lit et vous dit ce qui va, ce qui coince et quoi travailler.', 'Write a text on one of the three exam tasks. Our teacher reads it and tells you what works, what doesn’t and what to practise.')}</p></div>
      <ul class="or-promise"><li>${icon('pen')}<span>${T('Le nombre de mots compté en direct', 'Live word count')}</span></li><li>${icon('check')}<span>${T('Votre brouillon gardé automatiquement', 'Your draft saved automatically')}</span></li><li>${icon('target')}<span>${T('Un NCLC estimé pour votre jauge', 'An estimated CLB for your gauge')}</span></li></ul>
    </section>
    ${msg ? `<p class="toast-inline" role="status">${esc(msg)}</p><div class="push-slot" id="push-cta"></div>` : ''}
    <section class="or-tasks" aria-label="${T('Les 3 tâches', 'The 3 tasks')}">${Object.entries(TASKS).map(([n, t]) => { const d = t.subjects.findIndex((x, i) => draft(n, i)); return `<article class="card or-task fade-in" style="--d:${n}">
      <span class="or-task__n">${n}</span><h2>${T(...t.name)}</h2><p>${T(...t.what)}</p>
      <p class="or-task__time">${icon('clock')}${range(t)} · ${T('environ', 'about')} ${t.time} min</p>
      <button type="button" class="btn btn--sm btn--blue" data-write="${n}" data-i="${d}">${d >= 0 ? T('Reprendre mon brouillon', 'Resume my draft') : T('Écrire sur cette tâche', 'Write on this task')} ${icon('arrow')}</button></article>`; }).join('')}</section>
    <section class="card fade-in" style="--d:4" aria-labelledby="ec-m"><div class="card__head"><h2 id="ec-m">${T('Mes textes', 'My texts')}</h2>${open ? `<span class="pill pill--amber">${open} ${T('en attente de correction', 'awaiting feedback')}</span>` : ''}</div>
      ${list.length ? `<ul class="or-list">${list.map(item).join('')}</ul>` : `<p class="trend-empty">${T('Aucun texte pour l’instant. Commencez par la tâche 1 : 60 mots suffisent.', 'No texts yet. Start with task 1: 60 words are enough.')}</p>`}</section></div>`;
    wireHead(); pushCTA(document.getElementById('push-cta'));
    main.querySelectorAll('[data-write]').forEach((b) => b.addEventListener('click', () => { const n = +b.dataset.write, i = +b.dataset.i; write(n, i >= 0 ? i : Math.floor(Math.random() * TASKS[n].subjects.length)); window.scrollTo({ top: 0 }); }));
    main.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true; const a = document.createElement('audio'); a.controls = true; a.className = 'or-player'; a.src = (await audioUrl(b.dataset.play)) || ''; b.replaceWith(a); a.play().catch(() => {});
    }));
  }

  function write(n, i) {
    const t = TASKS[n], x = t.subjects[i];
    main.innerHTML = `<section class="or-sess ec-sess fade-in" aria-labelledby="ec-t">
      <div class="or-sess__top"><button type="button" class="rv-quit" id="back">${icon('chevron')} ${T('Retour', 'Back')}</button><span class="pill pill--blue">${T('Tâche', 'Task')} ${n} · ${T(...t.name)}</span></div>
      <div class="card or-subject"><span class="eyebrow-sm">${T('Votre sujet', 'Your topic')}</span><p id="ec-t" data-noi18n>${esc(title(x))}</p>
        ${x.a ? `<div class="ec-docs" data-noi18n><blockquote><b>Document 1</b>${esc(x.a)}</blockquote><blockquote><b>Document 2</b>${esc(x.b)}</blockquote></div>` : ''}
        <button type="button" class="cx-link" id="other">${T('Changer de sujet', 'Change topic')}</button></div>
      <details class="card ec-tips"><summary>${T('Conseils pour cette tâche', 'Tips for this task')}</summary><ol>${T(...t.tips).map((c) => `<li>${esc(c)}</li>`).join('')}</ol></details>
      <form class="card ec-form" id="ec-form"><label for="ec-in">${T('Votre texte', 'Your text')} <small>${range(t)}</small></label>
        <textarea id="ec-in" rows="12" maxlength="4000" lang="fr" spellcheck="false" autocomplete="off" autocorrect="off" placeholder="${T('Écrivez votre texte ici…', 'Write your text here…')}">${esc(draft(n, i))}</textarea>
        <div class="ec-bar" aria-hidden="true"><i></i></div>
        <div class="gift-row"><span class="note-small" id="ec-count" role="status"></span><button type="submit" class="btn btn--blue" id="ec-send">${T('Envoyer au professeur', 'Send to the teacher')} ${icon('arrow')}</button></div>
        <p class="lt-error" id="ec-err" hidden role="alert"></p></form></section>`;
    const $ = (id) => document.getElementById(id), input = $('ec-in'), send = $('ec-send'), bar = main.querySelector('.ec-bar');
    const paint = () => {
      const w = words(input.value), kept = keep(n, i, input.value);
      bar.style.setProperty('--v', `${Math.min(100, (w / t.max) * 100)}%`); bar.className = `ec-bar ${w > t.max ? 'is-over' : w >= t.min ? 'is-ok' : ''}`;
      $('ec-count').textContent = `${w} ${w === 1 ? T('mot', 'word') : T('mots', 'words')}${w && w < t.min ? T(` · encore ${t.min - w}`, ` · ${t.min - w} to go`) : w > t.max ? T(` · ${w - t.max} de trop`, ` · ${w - t.max} too many`) : w ? T(' · bonne longueur', ' · good length') : ''}${w && kept ? T(' · brouillon gardé', ' · draft saved') : ''}`;
      send.disabled = w < t.min || w > t.max;
    };
    input.addEventListener('input', paint); paint();
    $('back').addEventListener('click', () => { home(); window.scrollTo({ top: 0 }); });
    $('other').addEventListener('click', () => write(n, (i + 1) % t.subjects.length));
    $('ec-form').addEventListener('submit', async (e) => {
      e.preventDefault(); if (send.disabled) return;
      const err = $('ec-err'); err.hidden = true; send.disabled = true; input.readOnly = true; send.textContent = T('Envoi…', 'Sending…');
      try { await submit({ kind: 'ee', task: n, subject: fullSubject(x), body: input.value.trim() }); }
      catch (ex) { input.readOnly = false; send.disabled = false; send.textContent = T('Réessayer l’envoi', 'Try again'); err.textContent = T('Envoi impossible. Vérifiez votre connexion : votre texte est toujours là.', 'Could not send. Check your connection: your text is still here.'); err.hidden = false; return; }
      keep(n, i, ''); logActivity({ xp: 30, kind: 'ecrit' });
      mine = await reload(); home(T('Envoyé ! Le professeur vous répondra ici, sous 48 h.', 'Sent! The teacher will reply here within 48 hours.')); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  return { home: (list, msg) => { mine = list; home(msg); } };
}
