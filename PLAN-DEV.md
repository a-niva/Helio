# Helio — Plan de développement

> Découpage en lots pour des agents Sonnet travaillant chacun dans son worktree.
> Référence fonctionnelle : [SPEC.md](SPEC.md) et `spec/`. Référence visuelle : `mockups/`.
> **Audit UI/UX v3** : [AUDIT-UX.md](AUDIT-UX.md) donne, lot par lot, les changements à appliquer (en delta si le lot est déjà livré). Tout agent d'un lot d'interface lit `AUDIT-UX.md` §1 puis sa fiche §2.x.

## Principes du découpage

1. **Contrats d'abord.** Les types du domaine, les événements du journal et les interfaces entre modules (`VoiceEngine`, API du coach, capacités de l'appareil) sont figés au lot L1. Ensuite, les agents travaillent en parallèle sans se marcher dessus.
2. **Logique pure séparée de l'interface.** Lexique, compteur vocal, coach et vues dérivées sont du TypeScript sans DOM, testé par Vitest. Le risque principal (la voix) est démontré **avant** de construire les écrans qui en dépendent.
3. **Un lot = un dossier.** Chaque lot possède des dossiers précis ; il ne modifie rien ailleurs, sauf les fichiers d'assemblage désignés (`routes/+layout.svelte`, `lib/ui/index.ts`), modifiés uniquement par ajout de lignes.
4. **Chaque lot se termine vert.** `npm run check && npm run lint && npm test` passent ; les tests d'acceptation du lot sont écrits et passent ; l'application démarre.
5. **Le téléphone ne sert qu'à la recette.** Tout est vérifiable sans appareil grâce à un faux moteur vocal (`FakeEngine`) qui rejoue des transcriptions, et à un faux capteur de posture.
6. **Petits lots.** Chaque lot vise une à trois journées de travail d'agent et moins de 1 500 lignes de diff, tests compris.

## Vue d'ensemble

```
Vague 0   L0 Socle
            │
Vague 1   L1 Contrats & journal
            │
Vague 2   ├── L2 Catalogue & matériel
          ├── L3 Design system
          ├── L4 Voix — cœur (lexique + compteur)
          └── L5 Coach — moteur
            │
Vague 2b  ├── D1 Spec & maquettes v3 (audit UX, intégré)
          └── L3b Révision du design system (jetons, thèmes, composants)  ← D1, L3
            │
Vague 3   ├── L6 Boucle de séance (tap)          ← L2, L3b
          ├── L7 Voix — moteurs & contrôleur      ← L4
          └── L8 Appareil (posture, écran, sons)  ← L1
            │
Vague 4   ├── L9  Séance mains libres            ← L6, L7, L8
          ├── L10 Aujourd'hui, Préparer, Plan     ← L5, L6
          └── L11 Onboarding, Matériel, Réglages, Test voix ← L2, L3, L7
            │
Vague 5   ├── L12 Progrès, Historique, Fiche, Bibliothèque ← L5, L6
          ├── L13 Pourquoi, Journal du coach, Remplacer    ← L5, L6
          └── L14 Engagement & reprise                    ← L10
            │
Vague 6   L15 PWA, hors ligne, déploiement statique
            │
Vague 7   L17 Recette sur le téléphone + réglage de la voix
```

Le moteur vocal est décidé (Vosk par défaut, Web Speech en repli, voir [04 § Moteurs](spec/04-assistant-vocal.md#moteurs)) : l'ancien essai S1 est supprimé, la mesure sur téléphone se fait en recette (L17).

## Lots

Format de chaque lot : objectif, spec à lire, dossiers possédés, livrables, tests d'acceptation, dépendances.

### L0 — Socle du dépôt

- **Objectif :** projet prêt à accueillir tous les autres lots.
- **Spec :** [06-architecture](spec/06-architecture.md) (stack, organisation, budgets).
- **Possède :** racine (`package.json`, configs), `src/app.html`, `src/routes/+layout.*`, `static/fonts/`, `.github/`.
- **Livrables :** SvelteKit + Svelte 5 + TypeScript strict, `adapter-static` en SPA (`fallback: index.html`), Vitest, Playwright (configuré sur le navigateur Edge installé, `channel: 'msedge'`, sans téléchargement de navigateurs), ESLint, Prettier, `svelte-check` ; polices Big Shoulders Display, Archivo, JetBrains Mono en WOFF2 auto-hébergées ; `src/lib/ui/tokens.css` avec les jetons de [08-design-system](spec/08-design-system.md#couleurs-et-thèmes) ; page d'accueil vide sur fond `--floor` ; scripts `dev`, `build`, `preview`, `check`, `lint`, `test`, `test:e2e` ; CI si un dépôt distant existe.
- **Acceptation :** `npm run build` produit un dossier statique ; un test Vitest et un test Playwright factices passent ; aucune requête vers Google Fonts.
- **Dépend de :** rien.

### L1 — Contrats du domaine et journal

- **Objectif :** figer les types partagés et la persistance.
- **Spec :** [06-architecture § Données](spec/06-architecture.md#données), [03-coach § Données d'entrée](spec/03-coach.md#données-dentrée), [04-assistant-vocal § Moteurs](spec/04-assistant-vocal.md#moteurs).
- **Possède :** `src/lib/domain/`, `src/lib/db/`.
- **Livrables :**
  - Types : unités (kg, lb), `Exercise`, `Equipment`, `SetMode` (charge, poids du corps, isométrique, unilatéral), `PlannedSet`, `LoggedSet` (avec `channel`: `tap | voice-counted | voice-announced`), `Session`, `Suggestion`.
  - Événements du journal (liste de la spec) en union discriminée, versionnés.
  - Interfaces : `VoiceEngine` (`start`, `stop`, `onPartial`, `onFinal`, `onError`, `onEnd`), `CoachApi` (messages du Worker), `DeviceCaps` (posture, wake lock, audio, haptique).
  - Dexie : base, table `events` append-only, écriture transactionnelle, `liveQuery` ; vues dérivées de base (séance en cours, dernière performance par exercice).
- **Acceptation :** tests de sérialisation aller-retour de chaque événement ; rejeu d'un journal de fixture qui reconstruit la séance en cours ; écriture d'une série en moins de 10 ms (fake-indexeddb).
- **Dépend de :** L0.

### L2 — Catalogue d'exercices maison et matériel

- **Objectif :** environ 80 exercices faisables à la maison, avec chaînes de variantes.
- **Spec :** [01-ecrans § S16, S18](spec/01-ecrans.md#s16--bibliothèque), [03-coach § Progression sans charge supplémentaire](spec/03-coach.md#progression-sans-charge-supplémentaire).
- **Possède :** `src/lib/catalog/`.
- **Livrables :** `exercises.json` (id, nom, muscles principaux et secondaires, schéma moteur, matériel requis, mode, chaîne de variantes plus facile ↔ plus difficile, repos par défaut) ; modèle de matériel (haltères fixes ou réglables avec pas et max, banc, barre de traction, élastiques par résistance, kettlebells, lest) ; fonctions `feasibleExercises(equipment)`, `achievableLoads(equipment, exercise)`, `nextHarderVariant(id)`.
- **Acceptation :** avec l'inventaire d'exemple (haltères réglables jusqu'à 24 kg par pas de 2, banc, barre de traction, élastiques), 60 exercices faisables ou plus ; aucune variante orpheline ; toutes les charges renvoyées sont réalisables.
- **Dépend de :** L1.

### L3 — Design system

- **Objectif :** composants Svelte conformes aux maquettes.
- **Spec :** [08-design-system](spec/08-design-system.md), `mockups/style.css`, maquettes 01–13.
- **Possède :** `src/lib/ui/`, route `src/routes/dev/ui/` (catalogue de composants).
- **Livrables (révisés par L3b) :** Button (primary, ghost, xl), Stepper (appui long), Pastilles de réserve, Compteur vocal (impulsion de 120 ms, gris → blanc → vert), Anneau de repos, Feuille glissante, Toast avec annulation et barre de temps, Indicateur micro (S22), Liste de séries, Bandeau d'état, Graphique de ligne SVG ; posture `posed` (fond noir, tailles agrandies).
- **Acceptation :** la page `dev/ui` reproduit visuellement 04, 05, 06 et 07 à ±4 px près (capture Playwright comparée à une capture de référence) ; contraste des textes principaux ≥ 7:1 ; jeu de chaînes de test de la spec sans débordement.
- **Dépend de :** L0 (L1 pour les types affichés).

### D1 — Spec et maquettes v3

- **Objectif :** intégrer l'audit UI/UX dans la spec et les maquettes avant que les lots de code s'y réfèrent.
- **Spec :** `AUDIT-UX.md` §2.1.
- **Possède :** `SPEC.md`, `spec/`, `mockups/`, `ml/`, `PLAN-DEV.md`, `AUDIT-UX.md`.
- **Livrables :** intégrés le 15/12/2026 (commit `5c2d25a`) : docs v3 dans `SPEC.md` et `spec/`, 26 maquettes et prototype dans `mockups/`, modèle du coach dans `ml/`, scénarios d'acceptation dans `acceptance/`, jetons et lexique dans `src/lib/ui/`.
- **Acceptation :** `mockups/index.html` affiche les 26 écrans dans les deux thèmes ; `node acceptance/prototype.test.mjs` passe (Chrome requis).
- **Dépend de :** rien. **Bloque :** L3b.

### L3b — Révision du design system

- **Objectif :** jetons v3 (dont thème clair), composants partagés et mouvement, avant les lots d'interface.
- **Spec :** `AUDIT-UX.md` §1 et §2.2, [08-design-system](spec/08-design-system.md).
- **Possède :** `src/lib/ui/`, `src/routes/dev/ui/`.
- **Livrables :** `tokens.css` (fourni), `theme.ts`, `motion.ts` (`withTransition`), `strings.fr.ts` (depuis le lexique fourni), composants `SessionHeader`, `SessionRail`, `RangeGauge`, `HoldToConfirm`, `CoachValue`, `Stepper`, `Sheet`, `Banner`, `ExerciseRow`, `Skeleton`, `PosedLayout`, `RestRing`, `Toast`, `RecordStamp`, `Chip` ; test de contraste (porté de `check-contrast.mjs`).
- **Acceptation :** voir `AUDIT-UX.md` §2.2.
- **Dépend de :** D1, L3.

### L4 — Voix : cœur (lexique, analyseur, compteur)

- **Objectif :** la partie difficile de la voix, sans micro, prouvée par tests.
- **Spec :** [04-assistant-vocal](spec/04-assistant-vocal.md) en entier, en particulier [Compteur](spec/04-assistant-vocal.md#compteur) et [Vocabulaire et effets par phase](spec/04-assistant-vocal.md#vocabulaire-et-effets-par-phase). Référence exécutable : `mockups/prototype.html` (fonctions `words`, `parse`, `apply`).
- **Possède :** `src/lib/voice/lexicon.ts`, `parser.ts`, `counter.ts`, `phases.ts`, `tests/unit/voice/`.
- **Livrables :** table des nombres 0–100 (formes françaises, belges et suisses tolérées : septante, nonante, huitante), mots-clés et variantes, mots faibles, table personnelle injectable ; `parse(text, expected)` ; machine à états des phases (série, correction, repos, isométrique) qui consomme les éléments analysés et émet des intentions (`count(n)`, `validate`, `correct(n)`, `undo`, `skipRest`, `start`, `stopHold`).
- **Fixtures :** au moins 60 transcriptions de référence (`tests/unit/voice/fixtures/*.json`) : comptages normaux, résultats provisoires cumulés, chiffres collés, nombres manqués, homophones, bruit (« oui », « de la », phrases de télévision), « douze stop » relu, corrections, annulations.
- **Acceptation :** 100 % des fixtures ; idempotence vérifiée en rejouant chaque séquence provisoire deux fois ; analyse d'une phrase en moins de 1 ms. Le lexique exporte aussi la **liste des mots** (formes écrites telles que Vosk les produit) qui servira de grammaire fermée à Vosk.
- **Dépend de :** L1.

### L5 — Coach : moteur

- **Objectif :** suggestions déterministes et explicables dans un Worker.
- **Spec :** [03-coach](spec/03-coach.md) en entier et [ml/MODELE.md](ml/MODELE.md) (équations, a priori, implémentation de référence, banc d'essai).
- **Possède :** `src/lib/coach/`, `tests/unit/coach/`.
- **Livrables :** estimateurs (force, capacité poids du corps, réponse, fatigue par muscle, charge globale, biais de réserve, repos utile, habitudes, préférences) ; décisions (charge fixe/variable, ajustement en séance, échelle à charge plafonnée, isométrique, volume, forme du jour, génération et ordre de séance, remplacements, signaux de prudence, allègement) ; gabarits d'explication ; worker et client typé ; version du moteur.
- **Acceptation :** scénarios rejoués sur 6 mois synthétiques (progression, charge plafonnée, plateau, douleur, vacances) avec des sorties attendues figées ; 0 charge irréalisable ; à charge maximale, aucune hausse de charge proposée ; recalcul léger en moins de 20 ms.
- **Dépend de :** L1, L2 (pour les charges réalisables et les variantes ; peut commencer avec un catalogue simulé).
- **Modèle v3 :** porter `ml/reference/coach-model.mjs` en TypeScript (estimateurs), brancher les décisions sur les probabilités, porter les 17 tests et le banc d'essai (critères de `ml/MODELE.md` §9). Si L5 est déjà livré : remplacer l'intérieur des estimateurs derrière la même API.

### L6 — Boucle de séance au tap

- **Objectif :** une séance complète sans voix ni capteur.
- **Spec :** [01-ecrans § S04, S06, S07, S08, S10, S11](spec/01-ecrans.md#s04--série-en-main), [02-parcours § J3](spec/02-parcours.md#j3--séance-téléphone-en-main-sans-voix).
- **Possède :** `src/routes/seance/`, `src/lib/session/` (contrôleur de séance).
- **Livrables :** contrôleur de séance (série courante, validation, annulation 5 s, repos, enchaînement, fin) branché sur le journal ; écrans S04 (en main), S06 (isométrique au tap), S07 (repos), S08 (chargement d'haltère), S10 (plan de séance), S11 (bilan) ; la séance utilise des valeurs prévues fournies par une séance de fixture (le coach est branché en L10).
- **Acceptation :** test Playwright d'une séance de 3 exercices × 3 séries au tap avec annulation, correction et repos passé ; reprise exacte après rechargement de la page en pleine séance ; aucune boîte de confirmation.
- **Dépend de :** L1, L2, L3.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.3 (en delta si le lot est déjà livré).

### L7 — Voix : moteurs et contrôleur

- **Objectif :** brancher le cœur vocal sur un vrai micro.
- **Spec :** [04-assistant-vocal § Boucle d'écoute](spec/04-assistant-vocal.md#boucle-découte), [§ Écoute](spec/04-assistant-vocal.md#écoute). Référence : `MealPrepApp/assets/js/voice.js` et `mockups/prototype.html`.
- **Possède :** `src/lib/voice/engines/`, `src/lib/voice/controller.ts`, `src/lib/voice/tts.ts`, `src/lib/voice/log.ts`.
- **Livrables :** `VoskEngine` (défaut : `vosk-browser` dans un Worker, grammaire fermée issue du lexique de L4, `partialResult` = provisoire, `result` = final, flux micro continu via `getUserMedia` + AudioWorklet, modèle `vosk-model-small-fr` servi depuis `static/models/` et mis en cache, téléchargement avec progression et reprise) ; script `scripts/fetch-vosk-model.mjs` qui télécharge et reconditionne le modèle au format attendu par `vosk-browser` (le modèle n'est pas commité, `.gitignore`) ; `WebSpeechEngine` (repli : une phrase par écoute, provisoires, relance à 150 ms, gestion `not-allowed`/`network`/`no-speech`) ; sélection automatique (Vosk si modèle prêt, sinon Web Speech) ; `FakeEngine` (rejoue des fixtures avec délais) ; contrôleur (démarrage/arrêt, mute pendant la synthèse + 300 ms, pause après 3 min sans parole hors série, relance au retour au premier plan, état exposé pour S22) ; synthèse vocale courte ; journal vocal (200 événements).
- **Acceptation :** avec `FakeEngine`, les 60 fixtures de L4 produisent les mêmes intentions via le contrôleur ; aucun résultat traité pendant une annonce ; relances comptées et journalisées.
- **Dépend de :** L4.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.4 (en delta si le lot est déjà livré).

### L8 — Appareil

- **Objectif :** posture, écran allumé, sons, vibration.
- **Spec :** [05-appareil](spec/05-appareil.md), [08-design-system § Langage sonore et haptique](spec/08-design-system.md#langage-sonore-et-haptique).
- **Possède :** `src/lib/device/`.
- **Livrables :** détecteur de posture (10 Hz, seuils et verrou de la spec, faux capteur pour les tests) ; wake lock avec redemande ; sons Web Audio préchargés (« tac » de mot-clé, fin de repos, décompte isométrique, record) ; vibrations ; `navigator.storage.persist()`.
- **Acceptation :** tests unitaires du détecteur sur traces d'accéléromètre enregistrées (posé, repris, posé sur un banc qui bouge) : moins de 2 % de bascules non voulues ; chaque capacité désactivable.
- **Dépend de :** L1.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.5 (en delta si le lot est déjà livré).

### L9 — Séance mains libres

- **Objectif :** le cœur du produit : poser le téléphone, compter, dire « stop ».
- **Spec :** [01-ecrans § S05, S06, S22](spec/01-ecrans.md#s05--série-posée-comptage-vocal-écran-central), [02-parcours § J1, J2, J8](spec/02-parcours.md#j2--séance-type-téléphone-posé-voix).
- **Possède :** `src/routes/seance/posee/`, `src/lib/session/voice-bridge.ts`.
- **Livrables :** S05 (compteur géant piloté par les intentions vocales), S06 à la voix (« go », décompte, « stop »), S22 (états de la surcouche), bascule automatique S04 ⇄ S05, fenêtre de correction de 10 s dans S07, « stop » pour passer le repos, annonce de la série suivante, demande de permission micro juste avant la première série (J1), bandeau « Voix indisponible » et repli tactile.
- **Acceptation :** test Playwright de bout en bout avec `FakeEngine` : une séance de 4 séries comptées à la voix dont une avec un nombre manqué, une corrigée (« non onze ») et une annulée ; mise à jour du compteur en moins de 16 ms après l'intention ; aucun son pendant une série.
- **Dépend de :** L6, L7, L8.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.6 (en delta si le lot est déjà livré).

### L10 — Aujourd'hui, Préparer, Plan

- **Spec :** [01-ecrans § S02, S03, S15](spec/01-ecrans.md#s02--aujourdhui), [03-coach § Forme du jour](spec/03-coach.md#forme-du-jour), [§ Choix et ordre des exercices](spec/03-coach.md#choix-et-ordre-des-exercices).
- **Possède :** `src/routes/(tabs)/aujourdhui/`, `src/routes/preparer/`, `src/routes/(tabs)/plan/`, `src/routes/(tabs)/+layout.svelte` (barre d'onglets), `src/lib/today/`.
- **Livrables :** S02 (forme du jour facultative, carte de récupération, séance du jour, Démarrer), S03 (temps disponible, ordre glissable, vérifications en phrases), S15 ; branchement du coach sur la séance (valeurs prévues, ajustements en séance).
- **Acceptation :** changer le temps disponible de 45 à 30 min régénère une séance qui tient en 30 min ± 3 ; les valeurs du coach apparaissent en bleu ; démarrage d'une séance en 1 tap depuis S02.
- **Dépend de :** L5, L6.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.7 (en delta si le lot est déjà livré).

### L11 — Onboarding, Mon matériel, Réglages, Test de la voix

- **Spec :** [01-ecrans § S01, S18, S19, S20](spec/01-ecrans.md#s01--onboarding), [07-engagement-reglages § Réglages](spec/07-engagement-reglages.md#réglages).
- **Possède :** `src/routes/onboarding/`, `src/routes/reglages/`, `src/routes/materiel/`, `src/routes/test-voix/`, `src/lib/settings/`.
- **Livrables :** S01 en 4 étapes sans demande de permission ; S18 ; S19 (tous les réglages de la table) ; S20 (comptage 1–20, grille de résultats, délai médian, relances, apprentissage des correspondances personnelles injectées dans le lexique de L4).
- **Acceptation :** onboarding terminé en moins de 60 s au tap ; un réglage modifié est un événement du journal ; S20 avec `FakeEngine` détecte un « cette » pour 7 et propose la correspondance.
- **Dépend de :** L2, L3, L7.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.8 (en delta si le lot est déjà livré).

### L12 — Progrès, Historique, Fiche exercice, Bibliothèque

- **Spec :** [01-ecrans § S12, S13, S16, S17](spec/01-ecrans.md#s12--progrès).
- **Possède :** `src/routes/(tabs)/progres/`, `src/routes/historique/`, `src/routes/exercice/`, `src/routes/bibliotheque/`.
- **Acceptation :** les 4 questions de S12 répondues en une phrase avant chaque graphique ; graphique des reps pour les exercices au poids du corps ; historique éditable (correction = événement `SetCorrected`).
- **Dépend de :** L5, L6.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.9 (en delta si le lot est déjà livré).

### L13 — Pourquoi ?, Journal du coach, Remplacer

- **Spec :** [01-ecrans § S09, S14](spec/01-ecrans.md#s14--pourquoi--et-journal), [03-coach § Explicabilité et contrôle](spec/03-coach.md#explicabilité-et-contrôle), [§ Remplacements](spec/03-coach.md#remplacements).
- **Possède :** `src/routes/seance/remplacer/`, `src/lib/ui/sheets/why/`, `src/routes/journal-coach/`.
- **Acceptation :** chaque valeur bleue ouvre son explication en 1 tap ; l'échelle de progression est affichée pour un exercice à charge maximale ; le motif « Douleur » crée un `CautionReported` et réduit la suggestion suivante.
- **Dépend de :** L5, L6.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.10 (en delta si le lot est déjà livré).

### L14 — Engagement et reprise

- **Spec :** [07-engagement-reglages § Engagement](spec/07-engagement-reglages.md#engagement), [01-ecrans § S21](spec/01-ecrans.md#s21--reprise-après-absence), [02-parcours § J7](spec/02-parcours.md#j7--absence-et-reprise).
- **Possède :** `src/lib/engagement/`, `src/routes/reprise/`.
- **Acceptation :** rythme hebdomadaire et jokers calculés depuis le journal ; S21 proposée après 10 jours, charges à 90 % ; aucun texte culpabilisant (liste de mots interdits vérifiée par test).
- **Dépend de :** L10.
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.11 (en delta si le lot est déjà livré).

### L15 — PWA, hors ligne, déploiement

- **Spec :** [06-architecture § Hébergement](spec/06-architecture.md#hébergement), [§ Budgets](spec/06-architecture.md#budgets).
- **Possède :** `vite.config.ts` (section PWA), `static/manifest.webmanifest`, `deploy/` (Caddyfile, `vercel.json`).
- **Livrables :** service worker Workbox (précache, mise à jour proposée hors séance), manifest et raccourci « Démarrer la séance », en-têtes (`Permissions-Policy`, CSP, cache) pour Vercel et Caddy, cache du modèle Vosk si retenu.
- **Acceptation :** Lighthouse PWA installable ; séance complète en mode avion (Playwright `offline`) ; JavaScript initial ≤ 150 Ko compressés.
- **Dépend de :** L9 à L14 terminés (fin de chaîne).
- **Audit UX v3 :** appliquer `AUDIT-UX.md` §1 et §2.12 (en delta si le lot est déjà livré).

### L16 — Sauvegarde

- **Spec :** [06-architecture § Sauvegarde](spec/06-architecture.md#sauvegarde).
- **Possède :** `src/lib/backup/`.
- **Livrables :** export JSON versionné (Web Share API avec fichier, sinon téléchargement), import validé avec aperçu, rappel d'export mensuel. Aucun serveur.
- **Acceptation :** export puis import sur base vide reproduit toutes les vues ; fichier corrompu ou de version future refusé sans rien modifier.
- **Dépend de :** L1.

### L17 — Recette sur le téléphone

- **Avec l'utilisateur.** 5 séances réelles avec le journal vocal activé ; mesure des critères de [04-assistant-vocal](spec/04-assistant-vocal.md#critères-dacceptation) et [07-engagement-reglages](spec/07-engagement-reglages.md#critères-de-qualité) ; ajout des transcriptions réelles ratées aux fixtures de L4 ; réglage des seuils (comblement, mots faibles, délais).

## Briefs pour les agents

Chaque agent reçoit ce gabarit, complété par le lot :

```
Tu développes le lot <Lx — titre> de Helio, PWA SvelteKit (Svelte 5, TypeScript strict).
Travaille dans ton worktree, branche lot/<lx-slug>, à partir de main à jour.

Lis d'abord : SPEC.md (contexte d'usage), PLAN-DEV.md (ton lot), puis les sections de spec listées.
Contrats : src/lib/domain/ est figé. Si un type manque, ajoute-le dans un fichier séparé
src/lib/domain/ext-<lx>.ts et signale-le dans ton rapport ; ne modifie pas les types existants.

Tu possèdes uniquement : <dossiers>. Ne modifie rien d'autre, sauf ajout de lignes dans
les fichiers d'assemblage (routes/+layout.svelte, lib/ui/index.ts).

Méthode : tests d'abord (Vitest pour la logique, Playwright pour les parcours),
puis implémentation, puis npm run check && npm run lint && npm test.
Pas de dépendance nouvelle sans justification d'une ligne dans le rapport.
Textes de l'interface en français, ton direct, sans culpabilisation.

Termine par : un commit par étape logique, et un rapport : ce qui est fait,
tests ajoutés, écarts à la spec et pourquoi, questions ouvertes.
```

Revue avant fusion : le pilote (Opus) vérifie le rapport, relance les tests, compare aux maquettes pour les lots d'interface, et contrôle qu'aucun fichier hors périmètre n'a été modifié (`git diff --stat dev`). Une revue de code par un agent Sonnet relecteur est ajoutée pour les lots à logique dense (L1, L4, L5, L7).

### Conventions git

- Branche d'intégration : `dev`. `main` n'est mis à jour que par l'utilisateur.
- Le pilote crée pour chaque lot un worktree `.claude/worktrees/lot-<lx>` sur la branche `lot/<lx>` à partir de `dev` à jour, y installe les dépendances, puis confie le chemin à l'agent.
- L'agent travaille et commite uniquement dans ce worktree, sans changer de branche, sans fusionner, sans pousser.
- Le pilote fusionne `lot/<lx>` dans `dev` après revue, puis supprime le worktree.

## Ordre conseillé et parallélisme

| Vague | Lots | Agents en parallèle |
|---|---|---|
| 0 | L0 | 1 |
| 1 | L1 | 1 |
| 2 | L2, L3, L4, L5 | 4 |
| 2b | D1, puis L3b (+ deltas L7, L8 si déjà livrés) | 1 à 3 |
| 3 | L6, L7, L8, L16 | 4 |
| 4 | L9, L10, L11 | 3 |
| 5 | L12, L13, L14 | 3 |
| 6 | L15 | 1 |
| 7 | L17 | utilisateur + 1 |

**Premier jalon utilisable** à la fin de la vague 4 : séance complète au tap et à la voix, avec coach, sur le téléphone en `npm run preview` ou déployée.

## Statut des lots

À tenir à jour à chaque fin de lot. Règle : **un lot n'est travaillé que sur une seule machine à la fois** ; avant de commencer, vérifier ce tableau.

| Lot | Machine | État | Date | Remarque |
|---|---|---|---|---|
| L0 – L4, L6, L8, L16 | principale | Livré, intégré sur `dev` | 15/12/2026 | Deltas v3 faits pour L3 (L3b), L6 et L8 |
| L3b | principale | Livré | 15/12/2026 | Non fait : M-11 (FLIP de liste), M-04b ; comparaison pixel ±4 px non automatisée |
| L5 | principale | Livré + delta v3 (modèle bayésien `ml/MODELE.md`) | 15/12/2026 | Banc §9 conforme (39,8 % dans la cible, 1,3 % d'échecs). `DurationModel` porté mais non branché sur S03 |
| L7 | principale | Livré + delta v3 + parade bruit | 15/12/2026 | Vosk réel testé (10/10). Parade : « stop » exige ≥ 1 rep, correction exige « non ». Reste : de l'anglais ambiant peut encore valider une série après un faux comptage, à mesurer en L17 |
| D1 | secondaire → principale | Intégré | 15/12/2026 | Fusion manuelle de PLAN-DEV, spec/07, spec/08 (Vosk par défaut, export seul conservés) |
| L6 (delta v3) | principale | Livré | 15/12/2026 | P0 et P1 faits ; E04-07 (Mode posé dans ⋯) attend L9. Pause et réordonnancement sans événement de journal (pause en mémoire ; « Y aller » = saut + ré-ajout). Unilatéral : `SetResultExt.sides` (`ext-l6.ts`). Bouchon `WhySheet` en attendant S14 (L13) |
| L11 | principale | Livré | 15/12/2026 | S01, S18, S19 (sauvegarde : import vide bloqué, `lastExportAt`, `appVersion`), S20, S25. Thème en localStorage (pas de champ dans `Settings`). Jours préférés : `SettingChanged` `engagement.days` (`ext-l11.ts`, `preferredDays`). `needsOnboarding(events)` exporté pour la redirection de `/` (L10). lb enregistré mais non affiché |
| L9 | secondaire | Livré | 15/12/2026 | P0 et P1 faits ; non fait : E05-10 (P2), animation M-04b (le bridge expose `filled`). S24 mémorisé dans localStorage (`helio.mic`) : tout e2e qui démarre une séance appelle `laterMic`. Pas de `±` sur S07P ; un `±` posé ne recale pas le compteur vocal. Moteurs réels et posture réelle non testés sur téléphone (L17) |
| L10 | secondaire | Livré | 15/12/2026 | S02, S03, S15, onglets `(tabs)/+layout.svelte`, `/` → onboarding ou Aujourd'hui ; logique dans `src/lib/today/` (nouveau dossier possédé par L10). `SuggestionShown` écrits au démarrage, `DeloadDecision` (proposé : bandeau ; automatique : écrit par l'app). Ajustements en séance : option `adjust` du contrôleur (`src/lib/session/adjust.ts`), recalculés depuis le journal, blocs du coach seulement (série bonus ignorée). « Séance libre » : livrée le 20/12/2026 (voir `SEANCE-LIBRE.md`). Non fait : E02-07 (P2), carte récap du lundi et rythme en semaines (L14), ◆ sans S14 (L13). `(tabs)/progres/` : page d'attente que L12 remplace |
| L12 | secondaire | Livré | 15/12/2026 | S12, S13 (`/exercice?id=`), S16, S17 ; logique dans `src/lib/progress/`. Suppression d'une séance = `SetUndone` sur chaque série (pas d'événement dédié : début et fin restent au journal). Non fait faute d'événement : création d'exercice, favoris, « Repartir de zéro », stratégie par exercice ; correction de la charge d'une série. Cible de séries par muscle choisie par l'agent (6 / 8 / 10 selon l'expérience) |
| L13 | secondaire | Livré | 15/12/2026 | S14 (`WhySheet` dans `$lib/ui`, ouvert depuis S02, S03, S04 ; résolution seulement une fois la séance démarrée), `/journal-coach`, S09 `/seance/remplacer` ; logique dans `src/lib/coach-view/`. Remplacement écrit `BlockAdded` + `ExerciseSwapped` + `ExerciseSkipped` (car `ExerciseSwapped` ne porte pas les valeurs de départ) : double pénalité d'affinité, ancien bloc « Passé » dans S10. Non fait : « Pas envie » ×3 au bilan ; libellés S14 hors lexique |
| L14 | secondaire | Livré | 15/12/2026 | Rythme en semaines (joker mensuel, allègement neutre) dans `src/lib/engagement/`, source unique aussi pour S12 ; récap du lundi en S02 ; S21 `/reprise` (une fois par retour, `localStorage` `helio.reprise`) ; test des mots interdits. « Reprendre là où j'en étais » = retour à S02 (le coach garde 90 %). Rappels non programmés. Pas d'événement de pause déclarée |
| L15 | secondaire | Livré | 15/12/2026 | Manifest et icônes, service worker écrit à la main (`src/lib/pwa/sw.ts`, plugin `LegacySvelteKitPWA`), mise à jour proposée hors séance, `storage.persist()` après la 1re séance, `deploy/` (Caddy, Vercel, CSP, Permissions-Policy). JS initial 136 Ko gzip (`npm run budget`). À vérifier une fois déployé : Lighthouse, en-têtes, Vosk sous la CSP, limite de taille Vercel pour le modèle de 40 Mo. L15-01 (deux `theme-color`) non fait : une balise mise à jour par `theme.ts` |
| L17 | — | À faire (avec l'utilisateur) | | Recette téléphone : voix réelle, bip, posture, appui maintenu, thème clair |

**Points ouverts transmis par les agents :** événements manquants au domaine (suppression de séance, favori, exercice personnalisé, valeurs de départ dans `ExerciseSwapped`, pause déclarée) : à grouper dans un petit lot domaine si besoin ; nouveaux sons v3 (série validée, non compris, tic 10 s, annulation) à ajouter à `SoundId` ; `HoldToConfirm` non verrouillé au clavier ; pastilles de réserve en S04 ou S07 ; alternatives 3 ou 5 ; « verbosité complète » absente de `Settings` (L6 déclenche le tic des 10 s si `voice.nextSetAnnouncement === 'voice'`) ; « Ton plan » propose à un débutant au poids du corps des exercices difficiles (choix du coach à revoir) ; « Réinitialiser le coach » sans événement ; Playwright ne réutilise plus de serveur existant (`reuseExistingServer: false`) ; worktrees en parallèle : `PW_PORT=<port> npm run test:e2e`.

**Méthode d'intégration :** un agent par lot dans son propre worktree (branche `worktree-agent-*`) ; le pilote vérifie le périmètre (`git diff --name-only`), reprend les commits par `cherry-pick` sur `dev`, relance check, lint, test et test:e2e. `main` n'est mis à jour que par l'utilisateur (`git merge dev`).

## Risques

| Risque | Effet | Parade |
|---|---|---|
| Vosk trop lent ou imprécis sur le téléphone | Comptage en retard | Mesure en L17 ; repli Web Speech déjà implémenté ; réglage du moteur dans S19 |
| Bip de Chrome Android à chaque relance (repli Web Speech) | Voix pénible tant que le modèle n'est pas téléchargé | Téléchargement du modèle proposé dès l'onboarding |
| Homophones propres à la voix de l'utilisateur | Comptage faux | Mots faibles + table personnelle S20 + fixtures réelles en L17 |
| Contrats L1 incomplets | Conflits entre agents | Revue de L1 par le pilote avant la vague 2 ; extensions en fichiers séparés |
| Coach trop ambitieux pour un lot | L5 déborde | Découper L5 en L5a (estimateurs) et L5b (décisions) si le premier rapport dépasse 1 500 lignes |
| Écarts visuels cumulés | Interface éloignée des maquettes | Captures de référence dans L3, comparées à chaque lot d'interface |
| Travail sur deux machines | Lots faits deux fois, conflits | Tableau « Statut des lots » ; un seul canal de synchronisation (dépôt distant ou archive complète avec `.git`) ; hors de la machine principale, uniquement des fichiers nouveaux |
