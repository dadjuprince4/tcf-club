/* ==========================================================================
   Notifications : cloche dans l'en-tête (élève et équipe) + alertes push
   sur le téléphone ou l'ordinateur (même application fermée).
   - Envoi : la base crée une notification (nouvel envoi à corriger, correction
     reçue) et la fonction « push » la pousse vers chaque appareil abonné.
   - Sur iPhone, les alertes demandent d'ajouter le site à l'écran d'accueil (iOS 16.4+).
   ========================================================================== */
import { LIVE } from './backend-config.js';
import { supabase, getUser } from './auth.js';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a1.9 1.9 0 0 0 3.4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ago = (iso) => { const m = Math.floor((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; };
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

let reg = null;
export function pushSupported() { return LIVE && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
async function swReg() {
  if (reg) return reg;
  if (!('serviceWorker' in navigator)) return null;
  try { reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); return reg; } catch (e) { return null; }
}
export async function pushState() {
  if (!LIVE) return 'preview';
  if (isIOS && !standalone) return 'ios-install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const r = await swReg(); const sub = r && (await r.pushManager.getSubscription());
  return sub ? 'on' : 'off';
}
export async function enablePush() {
  const r = await swReg(); if (!r) throw new Error('Service indisponible sur ce navigateur.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications refusées. Vous pouvez les autoriser dans les réglages du navigateur.');
  const sb = await supabase();
  const { data: key, error } = await sb.rpc('push_public_key');
  if (error || !key) throw new Error('Clé de notification introuvable.');
  const sub = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
  const j = sub.toJSON(); const u = await getUser();
  const ins = await sb.from('push_subscriptions').upsert({ user_id: u.uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
  if (ins.error) throw ins.error;
  r.showNotification('TCF Club', { body: 'Alertes activées sur cet appareil ✓', icon: '/assets/brand/favicon-192.png' });
}
export async function disablePush() {
  const r = await swReg(); const sub = r && (await r.pushManager.getSubscription());
  if (!sub) return;
  const sb = await supabase();
  await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

export async function listNotifs() {
  if (!LIVE) return [];
  const sb = await supabase();
  const { data } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(20);
  return data || [];
}
async function markAllRead() {
  if (!LIVE) return;
  const sb = await supabase();
  await sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
}

/* Bloc « activer les alertes », réutilisable (profil, oral, corrections) */
export async function pushCTA(el, { staff = false, text = '' } = {}) {
  if (!el) return;
  const st = await pushState();
  const txt = text || (staff ? 'Recevez une alerte sur ce téléphone à chaque production envoyée par un élève.' : 'Recevez une alerte sur ce téléphone dès que votre correction arrive.');
  const map = {
    preview: '<p class="note-small">Les alertes sur téléphone fonctionnent sur le site en ligne (pas dans l’aperçu).</p>',
    unsupported: '<p class="note-small">Ce navigateur ne permet pas les alertes. Essayez Chrome sur Android, ou Safari sur iPhone.</p>',
    'ios-install': `<p class="note-small"><b>Sur iPhone :</b> touchez <b>Partager</b> puis <b>« Sur l’écran d’accueil »</b>, ouvrez TCF Club depuis l’icône, puis activez les alertes ici.</p>`,
    denied: '<p class="note-small">Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur, puis revenez ici.</p>',
    on: '<p class="push-on">✓ Alertes activées sur cet appareil <button type="button" class="cx-link push-off">Désactiver</button></p>',
    off: `<div class="push-cta"><span>${BELL}</span><p>${txt}</p><button type="button" class="btn btn--sm btn--blue push-go">Activer les alertes</button></div>`
  };
  el.innerHTML = map[st] || '';
  el.querySelector('.push-go')?.addEventListener('click', async (e) => {
    e.target.disabled = true; e.target.textContent = 'Activation…';
    try { await enablePush(); } catch (err) { el.insertAdjacentHTML('beforeend', `<p class="lt-error">${esc(err.message)}</p>`); }
    pushCTA(el, { staff, text });
  });
  el.querySelector('.push-off')?.addEventListener('click', async () => { await disablePush(); pushCTA(el, { staff, text }); });
}

/* Cloche avec compteur et liste */
export function mountBell(host, { staff = false } = {}) {
  if (!host || host.querySelector('.bell')) return;
  const w = document.createElement('div');
  w.className = 'bell';
  w.innerHTML = `<button type="button" class="bell__btn" aria-label="Notifications" aria-expanded="false">${BELL}<b class="bell__n" hidden></b></button><div class="bell__panel" hidden></div>`;
  if (host.classList.contains('app-top') || host.classList.contains('side__me-top')) host.append(w); else host.prepend(w);
  const btn = w.querySelector('.bell__btn'), n = w.querySelector('.bell__n'), panel = w.querySelector('.bell__panel');
  let items = [];
  const refresh = async () => { items = await listNotifs().catch(() => []); const u = items.filter((x) => !x.read_at).length; n.hidden = !u; n.textContent = u > 9 ? '9+' : u; };
  const draw = async () => {
    panel.innerHTML = `<div class="bell__head"><b>Notifications</b>${items.some((x) => !x.read_at) ? '<button type="button" class="cx-link" data-read>Tout marquer comme lu</button>' : ''}</div>
      ${items.length ? `<ul class="bell__list">${items.map((x) => `<li class="${x.read_at ? '' : 'is-new'} ${x.urgent ? 'is-urgent' : ''}"><a href="${esc(x.url || '#')}"><b>${esc(x.title)}</b><span>${esc(x.body || '')}</span><small>${ago(x.created_at)}</small></a></li>`).join('')}</ul>`
        : `<p class="bell__empty">${LIVE ? 'Aucune notification pour l’instant.' : 'Les notifications apparaissent ici sur le site en ligne.'}</p>`}
      <div class="bell__push"></div>`;
    pushCTA(panel.querySelector('.bell__push'), { staff });
    panel.querySelector('[data-read]')?.addEventListener('click', async () => { await markAllRead(); await refresh(); draw(); });
  };
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) { await draw(); }
  });
  document.addEventListener('click', (e) => { if (!w.contains(e.target)) { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
  refresh();
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
}
swReg();
