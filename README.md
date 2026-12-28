# TCF Club — page d'accueil (v2, passe de finition)

HTML / CSS / JavaScript natif, sans build ni framework. Les modules JS exigent un serveur HTTP :

    python3 -m http.server 8123      # puis http://localhost:8123

## Structure
- `index.html` — la page (contenu statique, lisible sans JavaScript)
- `a-venir.html` — page temporaire « Cette page arrive bientôt »
- `css/styles.css` — styles (mobile-first ; points de rupture 640 · 768 · 1024 · 1180 · 1280)
- `js/config.js` — **toutes les données à valider/renseigner** (seuils NCLC, volumes d'heures, SITE)
- `js/routes.js` — table des routes ; passer `built: true` quand une page existe
- `js/timeline.js` (frise « Votre parcours »), `js/main.js`, `plan.js`, `quiz.js`, `nav.js`, `reveal.js`, `strings.js`, `coming-soon.js`
- `robots.txt` — `Disallow: /` (développement)

## À renseigner dans `js/config.js` → `SITE`
- `sessionMonth` / `sessionYear` : mois de la prochaine session (l'annonce l'affiche dès qu'il est rempli)
- `priceNewPlan` : prix de « Préparation à l'examen » → la carte « bientôt » devient une vraie offre
- `contact.whatsapp`, `contact.email`, `preply.rating`, `preply.reviews`
- `coachPhoto` : vraie photo (retire le badge « Photo provisoire »)
- `testimonials` : tableau de vrais témoignages `{ text, name, meta, avatar? }` → la section apparaît seule (champs : `text`, `name`, `meta`, `result` ex. « NCLC 7 », `avatar`). Aperçu de mise en page : ajouter `?demo=temoignages` à l'adresse (contenus fictifs signalés, jamais affichés sans ce paramètre)

## Avant la mise en ligne
1. Retirer `<meta name="robots" content="noindex, nofollow">` (index.html, a-venir.html) et remplacer `robots.txt` par `Allow: /`.
2. Ajouter canonical, `og:url`, `og:image` absolus (TODO dans l'en-tête).
3. Confirmer la **devise** des prix (« $ » non déduit), les seuils NCLC (barème IRCC) et les volumes d'heures (40/80/120 h, indicatifs).
4. Créer les pages Conditions et Confidentialité. Version anglaise : à traduire entièrement (sélecteur retiré).

## Espace élève (prototype, v3)
- `tableau-de-bord.html` — compte à rebours, plan de la semaine, NCLC estimé, parcours, courbe des scores, erreurs à retravailler
- `tests.html` — tests de compréhension (orale / écrite), 40 séries, choix du mode dans une fenêtre
- `test.html?serie=co-1&mode=entrainement|examen` — lecteur de série :
  - entraînement : correction immédiate, explication, transcription ou passage surligné, vocabulaire
  - examen : chronomètre, une seule écoute à l'oral, questions « à revoir », score sur 699 + NCLC estimé, puis relecture des erreurs
- `css/app.css`, `js/app/*` (shell, data, store, scoring, dashboard, tests, player, series/)

### À savoir
- Données de **démonstration** (`js/app/data.js`, badge « Démo ») : profil, plan, historique. À remplacer par Supabase.
- Résultats et progression gardés dans le navigateur (`localStorage`) en attendant la base de données.
- Contenu : `js/app/series/co-1.js` (oral) et `ce-1.js` (écrit) sont des séries de démo écrites pour TCF Club.
  Ajouter une série = créer `xx-N.js` au même format + l'inscrire dans `series/index.js`.
- Audios : déposer les fichiers aux chemins indiqués dans chaque question (ex. `assets/audio/co/serie-1/q01.mp3`).
  Un fichier manquant est signalé dans le lecteur. Vérifier les droits de chaque audio avant de le publier.
- Règle d'examen à valider : `EXAM_STRICT` dans `player.js` (false = navigation libre + « à revoir » ; true = « 0 retour » comme la maquette).
- Barème (3 pts en A1 → 33 pts en C2) et seuils NCLC dans `js/app/scoring.js` : à valider.

## Comptes élèves (v4)
- `connexion.html` : Google ou e-mail + code à 6 chiffres, puis 4 questions d'accueil (prénom, pays, programme, objectif, date et heure d'examen, heures et jours, épreuve qui inquiète, déjà passé le TCF, « mon pourquoi »).
- Pages protégées : tableau de bord, tests, lecteur (redirection vers la connexion si besoin).
- `js/app/auth.js`, `store.js`, `session.js`, `backend-config.js` : couche d'authentification et de données.
- **Mode prototype** (actuel) : tout reste dans le navigateur, le code s'affiche à l'écran.
- **Passer en réel** : créer un projet Supabase, exécuter `supabase/schema.sql`, activer Google (Authentication > Providers, avec un identifiant OAuth Google Cloud), ajouter l'adresse du site dans Authentication > URL Configuration, puis remplir `SUPABASE_URL` et `SUPABASE_KEY` dans `js/app/backend-config.js`.
