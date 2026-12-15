# Scénarios d'acceptation par lot (Playwright)

> À transcrire en tests Playwright dans `tests/e2e/` par le lot indiqué. Chaque scénario complète les critères de `PLAN-DEV.md` et de `AUDIT-UX.md` §2.x.
> Sélecteurs : `data-testid` de la table finale (convention commune à tous les lots). Faux moteur vocal : `FakeEngine` (L7) ; faux capteur de posture : celui de L8.
> Textes attendus : identifiants `L-xx` de `src/lib/ui/strings.fr.ts` (ne jamais recopier le texte en dur dans un test, importer la chaîne).
> Viewport par défaut : 390 × 844, `hasTouch: true`, thème sombre ; les scénarios marqués **[2 thèmes]** tournent aussi avec `data-theme="light"`.

## L3b — Design system

| # | Scénario | Attendu |
|---|---|---|
| 3b-1 | Ouvrir `/dev/ui` **[2 thèmes]** | Chaque composant de §2.2 apparaît dans chacun de ses états ; capture comparée à la référence (±4 px) |
| 3b-2 | Calculer le contraste des paires de `check-contrast.mjs` depuis les styles calculés **[2 thèmes]** | Toutes les paires au-dessus de leur minimum |
| 3b-3 | Parcourir tous les nœuds texte de `/dev/ui` | Aucune `font-size` calculée sous 13 px |
| 3b-4 | `HoldToConfirm` : appui de 200 ms | Aucun événement `confirm` |
| 3b-5 | `HoldToConfirm` : appui de 300 ms | Un événement `confirm` ; anneau visible pendant l'appui |
| 3b-6 | `HoldToConfirm` avec `disabledUntil` = maintenant + 1,5 s, appui de 400 ms | Aucun `confirm` |
| 3b-7 | `HoldToConfirm` : focus puis Entrée | `confirm` immédiat |
| 3b-8 | `setTheme('system')` puis émulation `prefers-color-scheme: light` | `data-theme="light"` posé sans rechargement |
| 3b-9 | `emulateMedia({ reducedMotion: 'reduce' })` puis `withTransition` | Aucune transformation animée (fondu seul) |
| 3b-10 | Grep CI sur `src/` hors `tokens.css` | Aucune couleur `#xxxxxx` en dur dans les composants |

## L6 — Boucle de séance au tap

| # | Scénario | Attendu |
|---|---|---|
| 6-1 | Démarrer une séance de fixture (3 exercices × 3 séries), série 1 en main | `session-rail` a 9 segments ; le 1er est `aria-current="step"` ; pas de défilement vertical de `set-hand` |
| 6-2 | Toucher `set-done` sans rien modifier | Repos affiché ; bandeau `toast` avec L-08 ; segment 1 marqué fait |
| 6-3 | Dans les 5 s, toucher `toast-undo` | Retour à la série 1 avec la valeur précédente ; segment 1 de nouveau en cours |
| 6-4 | En repos, toucher `rest-fix-plus` deux fois | Le total de la série précédente augmente de 2 ; après 10 s, les `±` disparaissent |
| 6-5 | Ordre visuel du repos | `rest-timer` est au-dessus de `rest-next`, lui-même au-dessus de `rir-chips` |
| 6-6 | Réserve proposée par le coach | La pastille proposée a la classe d'état « proposé » (contour `--coach`) et n'est pas sélectionnée |
| 6-7 | Fin de la dernière série d'un exercice | `transition-screen` (S23) : nom du suivant, matériel à prendre, repos + 30 s |
| 6-8 | Toucher `pause` | Feuille `pause-sheet` (L-16) ; le chrono de séance ne bouge plus pendant 5 s |
| 6-9 | Dans la pause, `pause-abandon` puis `toast-undo` | La séance est toujours en cours, au même endroit |
| 6-10 | Recharger la page en pleine séance, revenir après plus de 30 min (horloge simulée) | Message L-18 ; « Reprendre » restaure l'état exact |
| 6-11 | Série unilatérale : `set-done` sur le côté gauche | `side-switch` affiché (décompte 5 s), pas de repos ; après le côté droit, une seule série journalisée avec 2 valeurs |
| 6-12 | Bilan : toucher `feel-ok` | La séance est terminée (1 tap) ; bandeau Annuler 5 s |
| 6-13 | `+` de charge au maximum du matériel | Le bouton est `aria-disabled` ; un tap affiche l'infobulle L-19 |
| 6-14 | Espionner `document.startViewTransition` | Appelé à chaque changement de phase (série → repos → série) |

## L7 — Voix : moteurs et contrôleur

| # | Scénario | Attendu |
|---|---|---|
| 7-1 | `FakeEngine` émet une erreur `network` | `available === false`, `reason === 'offline'` |
| 7-2 | Puis événement `online` | Écoute relancée automatiquement, sans son joué |
| 7-3 | Test de la voix rejoué (fixture 1–20 avec « cette » pour 7) | Mesures exposées : reconnus 19/20, délai médian, relances, mot appris « cette » → 7 |

## L8 — Appareil

| # | Scénario | Attendu |
|---|---|---|
| 8-1 | Trace « posé » rejouée dans le faux capteur | `lastPostureChangeAt` mis à jour au moment de la bascule |
| 8-2 | 20 pas de stepper en 500 ms | Au plus 7 appels à `navigator.vibrate` (1 toutes les 80 ms) |
| 8-3 | Volume réglé sur Faible | Gain appliqué de 0,4 à tous les sons |

## L9 — Séance mains libres

| # | Scénario | Attendu |
|---|---|---|
| 9-1 | Faux capteur : poser le téléphone | `set-posed` affiché en moins de 600 ms ; `counter` à 240 px ; `range-gauge` visible |
| 9-2 | Appui de 400 ms sur l'écran moins de 1,5 s après la bascule | Aucune validation |
| 9-3 | Après 1,5 s, appui de 200 ms | Aucune validation |
| 9-4 | Appui de 300 ms (hors `posed-minus` / `posed-plus`) | Série validée ; `toast` en variante posée (88 px de haut) |
| 9-5 | Appui sur `posed-plus` | Compteur + 1, aucune validation |
| 9-6 | `FakeEngine` : « un deux trois », « quatre cinq six huit » | Compteur à 8 ; jauge remplie à 8 / (haut + 3) |
| 9-7 | `FakeEngine` : « cette » quand 9 est attendu | Ignoré |
| 9-8 | Dépasser le haut de la fourchette | Compteur et jauge en `--ok`, aucun son |
| 9-9 | « stop » | Libellé L-07 visible 1 s ; repos posé `rest-posed` (S07P) avec temps restant en `--t-giant` |
| 9-10 | « non onze » pendant les 10 s | Total corrigé, repos inchangé ; L-09 disparaît après 10 s |
| 9-11 | « go » | Série suivante |
| 9-12 | Coupure réseau simulée en pleine série | `voice-banner` avec L-12 ; état vocal « VOIX COUPÉE » ; l'appui maintenu valide toujours |
| 9-13 | Retour réseau | L-13 pendant 2 s, puis bandeau masqué |
| 9-14 | Première série de la première séance | `mic-preprompt` (S24) avant toute demande système ; « Plus tard, au doigt » → aucune demande, jamais redemandée en séance |
| 9-15 | Premier usage de S05 | Consigne L-05 visible, effacée au premier nombre ; absente à la séance suivante |
| 9-16 | Glissement vers le bas sur S05 | Aucun effet (le geste n'existe plus) |

## L10 — Aujourd'hui, Préparer, Plan

| # | Scénario | Attendu |
|---|---|---|
| 10-1 | S02 **[2 thèmes]** | Chaque `exercise-row` affiche une valeur avec unité (regex `kg|×|s$`) |
| 10-2 | Toucher `form-tired` | Liste recomposée sans rechargement (réserve +1, une série de moins) ; animation FLIP |
| 10-3 | Valeur du coach : toucher `coach-why` | Feuille S14 ouverte |
| 10-4 | S03 : pastille 30 min | Séance de 30 ± 3 min ; ligne retirée avec bouton `restore` |
| 10-5 | S03 : `restore` | L'exercice revient ; durée recalculée |
| 10-6 | Semaine | 7 cases du lundi au dimanche |

## L11 — Onboarding, Matériel, Réglages, Test de la voix

| # | Scénario | Attendu |
|---|---|---|
| 11-1 | Onboarding au tap, du début à S25 | Moins de 60 s ; aucune saisie clavier ; aucune demande de permission |
| 11-2 | Étape matériel : haltères Fixes | Choix de paires en pastilles ; le compteur d'exercices faisables change |
| 11-3 | S25 | Aucun exercice infaisable avec le matériel coché |
| 11-4 | Réglages : Thème Clair, puis recharger | `data-theme="light"` conservé |
| 11-5 | Réglages : Taille du compteur Grande | Compteur posé à 180 px |
| 11-6 | S20 avec fixture « cette » | Verdict L-27 « learned » ; correspondance supprimable |

## L12 — Progrès, Historique, Fiche, Bibliothèque

| # | Scénario | Attendu |
|---|---|---|
| 12-1 | Toutes les cibles tactiles de S12, S13, S16, S17 | Aucune sous 44 × 44 px |
| 12-2 | Graphique de S12 en niveaux de gris (filtre CSS) | Les records restent identifiables (forme `◆`) |
| 12-3 | S17 sans séance | `Skeleton` + texte d'état vide |

## L13 — Pourquoi ?, Journal, Remplacer

| # | Scénario | Attendu |
|---|---|---|
| 13-1 | S09 : toucher la 1re alternative sans motif | Remplacement effectué en 2 taps au total ; la série démarre |
| 13-2 | S09 : Douleur → Épaule → alternative | 4 taps ; événement `CautionReported` ; suggestion suivante allégée |
| 13-3 | `coach-why` depuis S02, S03, S04 | S14 ouverte en 1 tap à chaque fois |
| 13-4 | S14 pour un exercice à charge maximale | Échelle affichée, barreau en cours en `--current` |

## L14 — Engagement et reprise

| # | Scénario | Attendu |
|---|---|---|
| 14-1 | Parcourir tous les textes de `strings.fr.ts` et des écrans | Aucun mot de `rules.forbidden` |
| 14-2 | Journal de fixture avec 12 jours sans séance | S21 proposée ; charges à 90 % ; valeurs avec unités |
| 14-3 | Lundi | Carte récap en tête de S02 |

## L15 — PWA

| # | Scénario | Attendu |
|---|---|---|
| 15-1 | Lire `<meta name="viewport">` | Contient `viewport-fit=cover` |
| 15-2 | Thème forcé Clair | `theme-color` = `#F4F1EA` |

## Conventions `data-testid`

| testid | Élément |
|---|---|
| `session-header`, `session-rail`, `pause` | En-tête de séance, rail, bouton Pause |
| `set-hand`, `set-posed`, `counter`, `range-gauge` | Série en main, série posée, compteur, jauge |
| `set-done`, `posed-minus`, `posed-plus`, `hold-zone` | Validation au tap, `±` posés, zone d'appui maintenu |
| `rest-hand`, `rest-posed`, `rest-timer`, `rest-next`, `rest-fix-minus`, `rest-fix-plus`, `rest-skip` | Repos |
| `rir-chips` | Pastilles de réserve |
| `toast`, `toast-undo` | Bandeau d'annulation |
| `voice-state`, `voice-banner` | État de la voix, bandeau voix coupée |
| `transition-screen`, `side-switch` | S23, changement de côté |
| `pause-sheet`, `pause-resume`, `pause-plan`, `pause-finish`, `pause-abandon` | S26 |
| `mic-preprompt`, `mic-accept`, `mic-later` | S24 |
| `feel-easy`, `feel-ok`, `feel-hard`, `finish-no-feel` | Bilan |
| `exercise-row`, `coach-why`, `form-fit`, `form-normal`, `form-tired`, `restore` | S02, S03 |
| `why-sheet`, `replace-sheet`, `pain-zone-<zone>` | S14, S09 |
