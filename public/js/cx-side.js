/* Panneau de la page de connexion : une petite conversation qui s'écrit en boucle.
   Les bulles reprennent le logo (trois points = quelqu'un écrit). */
(function () {
  var box = document.getElementById('cx-chat');
  if (!box) return;
  var en = document.documentElement.lang === 'en';
  var LINES = en ? [
    ['coach', 'Hi! What are you taking the TCF Canada for?'],
    ['me', 'Permanent residence. I need CLB 7.'],
    ['coach', 'Great. Let’s start with a 3-minute level test.'],
    ['me', 'Done! B1 in listening 🎧'],
    ['coach', 'Here’s your week-by-week plan to reach B2 ✅']
  ] : [
    ['coach', 'Bonjour ! Vous passez le TCF Canada pour quel projet ?'],
    ['me', 'La résidence permanente. Il me faut le NCLC 7.'],
    ['coach', 'Parfait. On commence par un test de niveau de 3 minutes.'],
    ['me', 'C’est fait : B1 en écoute 🎧'],
    ['coach', 'Voici votre plan semaine par semaine pour viser B2 ✅']
  ];
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function bubble(who, html) {
    var b = document.createElement('div');
    b.className = 'cx-msg cx-msg--' + who;
    b.innerHTML = html;
    box.appendChild(b);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    return b;
  }
  if (reduce) { LINES.slice(0, 4).forEach(function (l) { bubble(l[0], l[1]); }); return; }
  var i = 0;
  function step() {
    var l = LINES[i % LINES.length];
    var t = bubble(l[0], '<span class="cx-dots"><i></i><i></i><i></i></span>');
    t.classList.add('is-typing');
    setTimeout(function () {
      t.classList.remove('is-typing');
      t.textContent = l[1];
      i++;
      if (i % LINES.length === 0) setTimeout(function () { box.classList.add('is-fading'); setTimeout(function () { box.innerHTML = ''; box.classList.remove('is-fading'); step(); }, 500); }, 2600);
      else setTimeout(step, 1500);
    }, 1100);
  }
  setTimeout(step, 600);
})();
