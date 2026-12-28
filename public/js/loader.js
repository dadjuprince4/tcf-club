/* TCF Club — écran d'ouverture.
   Affiché une fois par visite (première page ouverte), le temps que le site charge :
   la bulle du logo se dessine, les trois points rebondissent, puis tout s'efface.
   Script classique placé dans <head> : il apparaît avant le reste de la page. */
(function () {
  var KEY = 'tcfclub.loader';
  try { if (sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1'); } catch (e) { /* navigation privée : on affiche quand même */ }

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var en = false;
  try { var l = localStorage.getItem('tcfclub.lang'); en = l ? l === 'en' : !(navigator.language || 'fr').toLowerCase().startsWith('fr'); } catch (e) { /* rien */ }

  var css = '' +
    '#tcf-loader{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#fff;transition:opacity .45s ease,visibility .45s ease}' +
    '#tcf-loader.is-out{opacity:0;visibility:hidden}' +
    '#tcf-loader .ld{display:flex;flex-direction:column;align-items:center;gap:18px;transform:translateY(-4%)}' +
    '#tcf-loader svg{width:132px;height:auto;overflow:visible}' +
    '#tcf-loader .ld-bubble{stroke-dasharray:640;stroke-dashoffset:640;animation:ldDraw 1s cubic-bezier(.65,0,.35,1) .1s forwards}' +
    '#tcf-loader .ld-accent{stroke-dasharray:130;stroke-dashoffset:130;animation:ldDraw .55s cubic-bezier(.65,0,.35,1) .85s forwards}' +
    '#tcf-loader .ld-dot{transform-box:fill-box;transform-origin:center;opacity:0;animation:ldPop .3s ease-out forwards,ldBounce 1.1s ease-in-out infinite}' +
    '#tcf-loader .ld-dot:nth-of-type(1){animation-delay:1.15s,1.45s}' +
    '#tcf-loader .ld-dot:nth-of-type(2){animation-delay:1.25s,1.6s}' +
    '#tcf-loader .ld-dot:nth-of-type(3){animation-delay:1.35s,1.75s}' +
    '#tcf-loader .ld-word{font:800 26px/1 "Plus Jakarta Sans",system-ui,sans-serif;letter-spacing:.02em;color:#174A7E;opacity:0;transform:translateY(8px);animation:ldUp .5s ease-out 1.1s forwards}' +
    '#tcf-loader .ld-word b{color:#C8202F;font-weight:800}' +
    '#tcf-loader .ld-sub{font:600 11px/1 "Open Sans",system-ui,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#64748B;opacity:0;animation:ldUp .5s ease-out 1.3s forwards}' +
    '@keyframes ldDraw{to{stroke-dashoffset:0}}' +
    '@keyframes ldPop{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}' +
    '@keyframes ldBounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-14px)}}' +
    '@keyframes ldUp{to{opacity:1;transform:none}}' +
    '@media (prefers-reduced-motion: reduce){#tcf-loader *{animation:none!important;stroke-dashoffset:0!important;opacity:1!important;transform:none!important}}';

  var html = '' +
    '<div class="ld" role="status" aria-live="polite">' +
      '<svg viewBox="0 0 220 185" aria-hidden="true">' +
        '<path class="ld-bubble" d="M52 22H163C181 22 195 36 195 54V112C195 130 181 144 163 144H100L57 173V144H52C34 144 20 130 20 112V54C20 36 34 22 52 22Z" fill="none" stroke="#174A7E" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path class="ld-accent" d="M116 22H163C181 22 195 36 195 54V82" fill="none" stroke="#C8202F" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle class="ld-dot" cx="84" cy="84" r="8" fill="#C8202F"/>' +
        '<circle class="ld-dot" cx="112" cy="84" r="8" fill="#C8202F"/>' +
        '<circle class="ld-dot" cx="140" cy="84" r="8" fill="#C8202F"/>' +
      '</svg>' +
      '<div class="ld-word">TCF <b>CLUB</b></div>' +
      '<div class="ld-sub">' + (en ? 'TCF Canada preparation' : 'Préparation TCF Canada') + '</div>' +
    '</div>';

  var st = document.createElement('style'); st.textContent = css;
  var el = document.createElement('div'); el.id = 'tcf-loader'; el.innerHTML = html;
  var root = document.documentElement;
  root.appendChild(st); root.appendChild(el);

  var start = Date.now(), MIN = reduce ? 300 : 1900, MAX = 4500, done = false;
  function hide() {
    if (done) return; done = true;
    var wait = Math.max(0, MIN - (Date.now() - start));
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); st.remove(); }, 500);
    }, wait);
  }
  if (document.readyState === 'complete') hide(); else window.addEventListener('load', hide);
  setTimeout(hide, MAX);
})();
