# Investigation — transitions entre écrans et états de séance

Périmètre : lecture seule. Jetons : `--d-1..5` = 80/120/200/320/600 ms, `--d-stamp` 280, `--d-ripple` 360 (`tokens.css:104-114`) ; `--e-out`, `--e-inout`, `--e-spring`. Sous reduced-motion `--d-4` et `--d-5` valent 120 ms (`tokens.css:188`).

## 1. Inventaire actuel

### 1.1 Navigation de routes

| Changement | Aujourd'hui | Fichier:ligne |
|---|---|---|
| Onglets Aujourd'hui / Progrès / Plan | Aucune (coupe sèche). `.m-fade` (M-12) jamais posée | `(tabs)/+layout.svelte:28-40` ; `motion.css` `.m-fade` |
| Push vers détail (Progrès > détail, historique, exercice, réglages, matériel, bibliothèque, journal-coach) | Aucune. `.m-slide` (24 px, `--d-3`) définie, jamais posée | `motion.css` `.m-slide` ; `retours.md` §3 |
| Retour (`goBack` -> `history.back()`) | Aucune ; le retour programmatique et le geste Android sont identiques (aucune direction connue) | `nav/back.ts:57` ; `TopBar.svelte:12` |
| Aujourd'hui / Préparer / Reprise -> `/seance` | Aucune (`goto`) | `aujourdhui/+page.svelte:51` ; `preparer:103` ; `reprise:39` |
| Séance -> bilan (`/seance/bilan`) | Aucune ; seul le tampon `celebrate('record')` sur le bilan | `bilan/+page.svelte:77` |
| Onboarding -> plan -> aujourd'hui (`replaceState`) | Aucune | `onboarding/+page.svelte:86` |
| `onNavigate`, `startViewTransition` côté routes | Absents du code (grep) | — |

### 1.2 Boucle de séance (un seul `+page.svelte`, `{#if ctrl.phase}`)

| Transition | Aujourd'hui | Durée / easing | Fichier:ligne |
|---|---|---|---|
| Série -> Repos -> Série (changement de phase) | `withTransition` (VT same-document) via le contrôleur, garde 800 ms. Noms : `counter` (SetInHand:365, SetPosed:183), `timer` (RestScreen:243), `exercise-title` (SetInHand:287, SetPosed:159, RestPosed:90, HoldScreen:129, TransitionScreen:117) | groupe : `--d-4` + `--e-inout` | `controller.svelte.ts:895-912`, `:50` ; `motion.css:237` |
| Repos -> écran « Transition » (nouvel exercice) | Contenu remplacé dans le même `RestScreen` par `{#if ctrl.inTransition}` ; titre `exercise-title` partagé ; pas de morph de la carte « Ensuite » | idem | `RestScreen.svelte:129-130` |
| Main <-> posée (posture) | `withTransition` ; le corps `hand-body` et le dock `hand-dock` sortent de 16 px vers le bas et en fondu ; compteur `counter` 120 -> 240 px partagé (M-05) | sortie `--d-3` `--e-out` ; morph `--d-4` | `live.svelte.ts:299` ; `SetScreen.svelte:31-55` |
| Fin de repos | Voile `--bone` 8 % -> 0 | 160 ms linéaire (en dur) | `seance/+layout.svelte:97,156` |
| Série validée | `celebrate('set')` : tampon 1,8 -> 1 | `--d-stamp` `--e-spring` | `Toast.svelte:45` |
| Compteur (rep comptée) | `m-pulse` / `m-count-pop` | `--d-2` / `--d-4` | `VoiceCounter.svelte:115` |
| Sablier de repos | `transform` en paliers de 10 % ; anneau `stroke-dashoffset` 1 s linéaire | `--hgf-step` ; 1 s | `HourglassFill.svelte:56` ; `RestRing.svelte:105` |
| Fond posé (posture) | `background-color` | `--d-4` `--e-inout` | `Posture.svelte:21` |
| Série -> Isométrique (`hold_ready`/`hold`) | `{#if}` sec ; `exercise-title` partagé seulement | idem | `seance/+page.svelte:38` |
| Bandeau voix | Sortie `exitDrop` (`--d-2`, 8 px) ; entrée `.m-rise` non vérifiée comme posée | `Banner.svelte:27` |

### 1.3 Surcouches

| Élément | Entrée | Sortie | Fichier:ligne |
|---|---|---|---|
| Feuille (Pause, Plan, Correction) | `transform` `--d-3` `--e-spring` + `height` `--d-3` | `out:exitSheet` `--d-3` inout ; scrim `out:exitScrim` | `Sheet.svelte:111-115,179` |
| Toast | `m-rise` + tampon | `out:exitDrop\|global` `--d-2` (0 ms si remplacé) | `Toast.svelte:42` |

Note : `retours.md` §3 dit « aucune sortie animée » ; c'est périmé, `exitDrop/exitSheet/exitScrim` existent.

## 2. Problèmes

| # | Problème | Gravité | Preuve |
|---|---|---|---|
| P1 | Navigation de routes totalement sèche : onglets, push, retour, entrée en séance, bilan. M-12 spécifié (24 px + fondu / fondu) mais jamais câblé | Haute | §1.1 |
| P2 | Pas de notion de direction : `goBack` = `history.back()` et geste Android ne se distinguent pas du push ; `trackNavDepth` connaît la profondeur mais personne ne s'en sert | Haute | `back.ts` |
| P3 | Le « partage » compteur -> minuteur (M-03) n'existe pas : `counter` (phase série) et `timer` (repos) ont des noms différents, donc aucune paire. Le compteur disparaît en fondu, le minuteur apparaît | Haute | `SetInHand:365` vs `RestScreen:243` |
| P4 | `exercise-title` posé dans 5 composants ; si deux sont montés dans la même vue (RestPosed + TransitionScreen), nom dupliqué : Chrome annule toute la transition (silencieux) | Moyenne (à tester) | grep |
| P5 | Carte « Ensuite » -> en-tête de la série suivante : aucune continuité ; l'écran Transition est un `{#if}` dans le repos | Moyenne | `RestScreen:129` |
| P6 | Snapshot VT = bitmap de la page entière : écran noir pur, grandes surfaces de texte, `::view-transition-group(*)` applique `--d-4` à tous les groupes, y compris `root` et les groupes sans nom | Moyenne (perf) | `motion.css:237` |
| P7 | Pendant une VT l'écran est gelé (le DOM ne reçoit pas d'entrées visibles) : si `count(n)` arrive pendant les 320 ms, le chiffre est en retard. Garde 800 ms trop longue pour une boucle d'effort | Moyenne | `controller:50` |
| P8 | Valeurs en dur : voile 160 ms linéaire et 8 % (`+layout:156`), `hand-out` 16 px, `transition: height` de la feuille (anime une propriété de layout) | Moyenne | `+layout:156` ; `Sheet:179` |
| P9 | Reduced-motion : voile masqué (OK), mais `hand-out` neutralisé par la requête locale (OK) ; `drain` du toast, `body` background (`tokens.css:209`), `MicIndicator` restent animés (`retours.md` §4) | Basse | §4 |
| P10 | Sablier : `RestRing` 1 s linéaire + `HourglassFill` : deux animations continues pendant tout le repos (repaint permanent) ; GhostDigits : calque « 88 » plein écran à ne pas animer en filtre/ombre | Basse (à profiler) | `RestRing:105` |
| P11 | Série validée -> repos : `celebrate()` (tampon 280 ms) tourne dans le Toast pendant que la VT de phase dure 320 ms : deux mouvements simultanés qui se disputent l'attention | Moyenne | `Toast:45` + `controller:905` |
| P12 | Dette : `VT_NAMES` et `durationToken` non utilisés ; noms écrits en dur | Basse | `retours.md` §3 |

## 3. Système proposé

### 3.1 Modèle de navigation

| Type | Mouvement | Distance | Durée / easing | Classe VT |
|---|---|---|---|---|
| Onglet <-> onglet | Fondu croisé, pas de translation (même niveau) | 0 | `--d-2`, `linear` (cible : tout nouveau contenu < 150 ms) | `nav-tab` |
| Push (liste -> détail, accueil -> réglages, Aujourd'hui -> Préparer) | Nouvelle page entre par la droite + fondu ; ancienne recule de 25 % en fondu (parallaxe) | 24 px (M-12) pour la nouvelle ; -8 px / opacité 0 pour l'ancienne | `--d-3`, `--e-out` | `nav-push` |
| Retour (bouton ou geste) | Inverse : ancienne sort vers la droite 24 px, la nouvelle revient de -8 px | idem | `--d-3`, `--e-out` | `nav-back` |
| Entrée en séance (`/seance`) | Fondu `--d-3` depuis noir (pas de slide : changement de monde) ; le titre de l'exercice morphe depuis la carte du jour si nom partagé | 0 | `--d-3` | `nav-enter` |
| Séance -> bilan | Fondu `--d-4` + compteur de records qui prend la main (le festif est dans `celebrate`, pas dans la route) | 0 | `--d-4` | `nav-enter` |
| `replaceState` (onboarding, reprise) | Aucune animation (instantané) | 0 | 0 | — |

Direction : déterminée dans `onNavigate` par `navigation.type` (`popstate` = back, `link`/`goto` = push), la profondeur de `trackNavDepth` départageant tab (profondeur 0 -> 0, chemin `(tabs)`) ; le geste retour Android est ainsi traité comme `popstate` : même animation que le bouton. Pour le geste prédictif d'Android, ne rien faire de spécial (pas de contrôle de progression en Chrome).

Règles : ne translater que `transform`/`opacity` des pseudo-éléments `::view-transition-*` (compositeur). Barre d'onglets et `SessionHeader` : `view-transition-name: tabbar` / `header` pour rester immobiles pendant la transition (sinon ils glissent avec la page).

### 3.2 Continuité dans la boucle de séance

| Passage | Choréographie | Durée | Nom(s) VT |
|---|---|---|---|
| Série validée -> repos | Le compteur géant devient le minuteur : même nom, même boîte (échelle + position), chiffre cross-fade dans le groupe ; l'anneau/sablier se dessine ensuite (`--d-4` après le morph, pas en même temps). Le tampon `celebrate` démarre à la fin du morph, ou en retard de `--d-3`, jamais simultané (P11) | morph `--d-4` `--e-inout` | **unifier `counter` et `timer` en un seul nom de rôle `hero-number`** (un seul élément à l'écran à la fois) |
| Repos -> série suivante | Même `hero-number` : le minuteur redevient compteur (inverse). Voile de fin de repos conservé, passé sur jetons | `--d-4` | `hero-number` |
| Carte « Ensuite » -> en-tête de la série suivante | La carte (nom + prescription) porte `exercise-title`, le titre de la série future le même : le texte monte à sa place d'en-tête | `--d-4` | `exercise-title` (déjà), ajouter `next-meta` pour la prescription |
| Repos -> Transition (nouvel exercice, S23) | Dans l'écran Transition, le titre agrandi (h1) est le même nom : morph de taille + position depuis la carte ; les lignes secondaires fondent `--d-2` avec 40 ms de décalage | `--d-4` | `exercise-title` |
| Main <-> posée | Conserver M-05 (compteur 120 -> 240 px ; le corps main sort de 16 px) ; ajouter `view-transition-class: hand` pour une règle CSS unique | `--d-3` sortie / `--d-4` morph | `hero-number`, `hand-body`, `hand-dock` |
| Série -> hold | Compteur de série -> chrono d'isométrique : `hero-number` | `--d-4` | `hero-number` |
| Série -> bilan | Route `nav-enter` (voir 3.1) | `--d-4` | — |

Ce qui n'anime jamais : pendant l'effort (série en cours) aucune animation de layout, aucun mouvement de fond ; seul le chiffre compté a son `m-count-pop` (compositeur) ; pas de VT déclenchée par un comptage de rep ; pas de parallaxe ; GhostDigits ne s'anime jamais (le calque « 88 » est statique, seul le calque vivant change) ; les deux dernières secondes du repos ne démarrent aucune VT (le chiffre pulse `m-ending`).

### 3.3 Feuilles et toasts

| Élément | Règle |
|---|---|
| Feuille | Entrée/sortie `transform: translateY` uniquement. Remplacer `transition: height` (50 % <-> 90 %) par un `transform: translateY` entre crans (hauteur fixée à 90 %) ; scrim `opacity`. Sortie = inverse de l'entrée, mêmes jetons (`--d-3`). `will-change: transform` seulement pendant la transition |
| Toast | Entrée `m-rise` `--d-2`, sortie `exitDrop`. Si une VT de phase est en cours, retarder l'apparition du toast `--d-4` (sinon il est capturé dans le snapshot) ; sinon `view-transition-name: toast` pour qu'il reste stable dans la VT |
| Bandeau | idem toast |
| Festif | `celebrate()` hors VT : appelé dans `updateCallbackDone` / `finished` de la transition, jamais pendant |

### 3.4 Approche d'implémentation

1. `src/routes/+layout.svelte` (ajout de lignes) : un `onNavigate((nav) => ...)` :
   - sortir si `!document.startViewTransition`, si `prefersReducedMotion()` (fondu seul via CSS), ou si `nav.from.url.pathname === nav.to.url.pathname` ou `nav.to.route.id` sous `/seance` en cours d'effort ;
   - calculer `kind` (tab/push/back/enter) via `nav.type` + depth ; poser `document.documentElement.dataset.nav = kind` (variante portable) **et** passer `types: [kind]` si supporté (Chrome 125+ : `startViewTransition({ update, types })`, CSS `:active-view-transition-type(push)`). Utiliser `dataset` en repli ;
   - `return new Promise(resolve => { document.startViewTransition(async () => { resolve(); await nav.complete; }) })`, puis effacer le `dataset` dans `transition.finished.finally`.
2. Un module `src/lib/ui/nav-transition.ts` pur (classification, testé en Vitest) + CSS `nav-transition.css` importé dans le layout. `withTransition` reste l'API unique pour la boucle de séance : y ajouter un second paramètre `{ kind }` pour mettre `dataset.nav` et nettoyer.
3. Conflits : (a) une seule VT active à la fois : le navigateur saute la précédente ; `withTransition` ne doit pas lancer pendant qu'un `onNavigate` est en cours (drapeau `inNav`) ; (b) `in:/out:` Svelte (Toast, Sheet, Banner) : leurs nœuds sont capturés dans le snapshot ; la sortie `out:` ne s'exécute pas pendant le gel, d'où `view-transition-name` sur le toast ; ne jamais mettre `transition:` Svelte sur un élément qui a un `view-transition-name` ; (c) `celebrate()` : voir 3.3 ; (d) `{#key}` du voile de fin de repos : démarre après `finished`.
4. Noms : seule source `VT_NAMES` (étendre : `heroNumber`, `nextMeta`, `tabbar`, `header`, `toast`), consommée par les `<style>` via variable CSS ou classe utilitaire ; test d'unicité (voir §4) ; `view-transition-class` pour les règles de masse (`::view-transition-group(*.hand)`), repli sur noms explicites hors Chrome 125.
5. Repli : navigateurs sans VT => pas d'animation de route ; option M : `.m-slide`/`.m-fade` (déjà définies) posées via `afterNavigate` sur le conteneur de page (Svelte `transition:` non utilisé car les pages se démontent). Séance : le repli existe (appel direct).
6. Reduced-motion : routes = fondu `--d-2` seulement (aucune translation, pas de parallaxe) ; boucle de séance = déjà `animation:none` sur les groupes + fondu ; ajouter au même `@media` : voile, `drain`, `body`, `MicIndicator`.

### 3.5 Budget de performance (Android milieu de gamme)

| Règle | Détail |
|---|---|
| Compositeur seul | Uniquement `transform` et `opacity` sur les pseudo-éléments ; jamais `height/width/top/left`, `filter`, `box-shadow`, `backdrop-filter` |
| Durées | Route ≤ `--d-3` (200 ms) ; phase de séance ≤ `--d-4` (320 ms) ; jamais > `--d-4` hors bilan |
| Nombre de groupes | ≤ 6 noms par VT (chaque nom = une texture) ; ne pas nommer les listes longues (liste d'exercices, historique) |
| Surfaces | Pas de nom sur un élément plein écran ; les calques GhostDigits ne portent pas de nom (le conteneur du chiffre oui, pas le « 88 ») |
| Pas de VT sur | comptage de rep, tick de repos, scroll, drag de feuille |
| Garde | Abaisser `TRANSITION_GUARD_MS` de 800 à 400 ms ; la phase est appliquée dans tous les cas |
| Cible | 60 fps ; aucune tâche JS > 16 ms pendant la VT ; mesurer avec Performance panel (Remote debugging) |

## 4. Améliorations classées (gain / effort)

| # | Amélioration | Gain | Effort | Risque | Fichiers | Test |
|---|---|---|---|---|---|---|
| A | `onNavigate` + VT de routes : onglets fondu, push/retour avec direction | Très haut | M | Moyen : conflit avec `withTransition`, `{#if}` async de pages | `+layout.svelte` (ajout), nouveau `nav-transition.ts/.css` | Vitest classification ; e2e : `document.documentElement.dataset.nav` = `push`/`back` ; pas de décalage (CLS) |
| B | Unifier `counter`+`timer` en `hero-number` (M-03/M-07) | Très haut | S | Faible (renommer 4 CSS) | `SetInHand:365`, `SetPosed:183`, `RestScreen:243`, `HoldScreen`, `motion.ts` | Unit : un seul élément nommé par phase ; e2e : `getAnimations` sur `::view-transition-group(hero-number)` |
| C | Carte « Ensuite » -> en-tête (S23) : `exercise-title` + `next-meta` | Haut | M | Moyen : doublons de nom (P4) | `RestScreen`, `TransitionScreen`, `SetInHand`, `RestPosed` | Test d'unicité des noms dans le DOM par phase |
| D | Séquencer `celebrate()` après le morph | Moyen | S | Faible | `controller`, `Toast` | Unit : `celebrate` appelé après `updateCallbackDone` (mock) |
| E | Garde VT 800 -> 400 ms ; ne pas lancer de VT si un `count(n)` est en file | Moyen | S | Faible | `controller:50` | Vitest (horloge simulée) |
| F | Feuille : `height` -> `transform` | Moyen | M | Moyen (drag, crans) | `Sheet.svelte` | e2e : `getComputedStyle(sheet).height` constante pendant l'ouverture |
| G | `view-transition-name` stables pour barre d'onglets, en-tête de séance, toast | Moyen | S | Faible | `(tabs)/+layout`, `SessionHeader`, `Toast` | e2e : noms présents, uniques |
| H | Reduced-motion complet (voile, drain, body, MicIndicator) | Moyen | S | Nul | `+layout`, `Toast`, `tokens.css`, `MicIndicator` | Playwright `reducedMotion: 'reduce'` : aucune `Animation` > 120 ms |
| I | Voile de fin de repos sur jetons (`--d-3`, `--e-out`) | Bas | S | Nul | `seance/+layout.svelte:156` | grep : plus de `160ms` |
| J | Séance -> bilan et `/seance` : `nav-enter` | Moyen | S | Faible | `nav-transition.css` | e2e |
| K | `view-transition-class` + `types` (Chrome 125+) avec repli `dataset` | Bas | S | Faible | `nav-transition.ts` | Vitest (stub) |
| L | Pose de `.m-fade/.m-slide` en repli sans VT | Bas | M | Faible | `afterNavigate` | e2e Firefox/Safari non nécessaires (PWA Chrome) |

Test manuel téléphone (Chrome Android, appareil réel) : (1) onglet A->B->A, fondu sans flash blanc ; (2) push puis bouton retour, puis geste retour : même direction ; (3) série -> repos -> série : le chiffre se déplace sans saut ; (4) basculer main/posée pendant une série, compter pendant la transition ; (5) sortie du dernier repos : pas de toast figé ; (6) activer « réduire les animations » : tout est fondu ; (7) 5 min de séance : pas de saccade ni chauffe ; (8) Chrome DevTools > Rendering > Frame Rendering Stats.

## 5. Lot recommandé (ordre = dépendances)

| Item | Contenu | Fichiers possédés | Acceptation |
|---|---|---|---|
| T1 | Module `nav-transition` (classification, drapeau `inNav`) + CSS | `src/lib/ui/nav-transition.ts/.css`, `index.ts` (ajout) | Vitest : tab/push/back/enter/replace ; reduced -> `fade` |
| T2 | Câblage `onNavigate` dans le layout racine | `src/routes/+layout.svelte` | e2e : dataset `nav` correct sur chaque type ; retour = `back` ; aucun nom dupliqué |
| T3 | `hero-number` (B) + `VT_NAMES` source unique | `motion.ts`, 4 écrans de séance | e2e : paire de noms présente à chaque changement de phase |
| T4 | « Ensuite » -> en-tête + Transition S23 (C) | `RestScreen`, `TransitionScreen`, `RestPosed`, `SetInHand` | Test d'unicité des noms ; morph visible sur appareil |
| T5 | Séquencement `celebrate` + garde 400 ms (D, E) | `controller.svelte.ts`, `Toast.svelte` | Vitest (horloge simulée) |
| T6 | Feuille sans `height` (F) + noms stables (G) | `Sheet.svelte`, `(tabs)/+layout`, `SessionHeader` | e2e : pas de variation de hauteur ni de CLS |
| T7 | Reduced-motion complet + jetons du voile (H, I) | `+layout` séance, `Toast`, `tokens.css`, `MicIndicator` | e2e `reducedMotion` : animations <= 120 ms |
| T8 | Bilan/`/seance` `nav-enter` (J) | `nav-transition.css` | e2e |

Les 3 qui changent le plus la sensation : **(1) A/T2 — navigation de routes avec direction** (c'est aujourd'hui le plus abrupt) ; **(2) B/T3 — compteur qui devient minuteur** (promesse P13/M-03 tenue) ; **(3) C/T4 — « Ensuite » qui devient l'en-tête de la série suivante** (continuité de S23).

## 6. À éviter

- Animer `height`, `width`, `top`, `left`, `filter` ou `box-shadow` (repaint sur noir plein écran) ; compositeur uniquement.
- Lancer une VT depuis un comptage de rep, un tick de repos ou un drag ; ou pendant une autre VT.
- Mêler `transition:`/`out:` Svelte et `view-transition-name` sur le même élément ; deux éléments avec le même nom dans une vue.
- Slide pour les onglets, rebonds `--e-spring` sur la navigation, ou toute durée > `--d-4` : le festif reste réservé aux moments clés.
- Animer le calque GhostDigits « 88 » ou prévoir un repli JS (FLIP) pour la navigation : sans VT, rien (ou `.m-fade`).
