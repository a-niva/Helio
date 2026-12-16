# Carte de navigation — Helio

Lecture seule. SvelteKit `adapter-static` (fallback `index.html`), `ssr=false` (`src/routes/+layout.ts`). Aucun `hooks`, aucun `beforeNavigate`/`onNavigate`/`history.back()` dans `src/` (vérifié par recherche). Les redirections sont des `goto(..., { replaceState: true })` dans des `$effect`.
Barre d'onglets: uniquement dans le groupe `(tabs)` (`src/routes/(tabs)/+layout.svelte:22-35`) : Aujourd'hui, Progrès, Plan. Toute autre route n'a pas de barre d'onglets.
Boutons « Retour » (`src/lib/settings/TopBar.svelte:10`) = un lien `<a href>` vers un parent fixe (nouvelle entrée d'historique), jamais `history.back()`.

## 1. Routes

| Route | S-id | Comment on y arrive | Où elle mène | Action « retour » | Barre d'onglets | Garde / redirection | Fichier |
|---|---|---|---|---|---|---|---|
| `/` | — (boot « HELIO ») | URL de lancement (`start_url: "/"`), TopBar de Réglages (`backHref="/"`) | `goto('/onboarding')` si pas de profil, sinon `goto('/aujourdhui')` (replace) | — | non | `needsOnboarding(events)` après lecture IndexedDB | `+page.svelte:10-15` |
| `/onboarding` | S01 | `/` (pas de profil) ; redirections depuis Aujourd'hui, Plan, Préparer, Reprise, Ton plan si pas de profil ; bouton « Modifier » de S25 (`/onboarding?etape=3`) | Étapes 1→4 dans la même route (état local, pas d'URL par étape, sauf `?etape=`) ; fin → `goto('/onboarding/plan')` (push) | Aucun bouton retour entre étapes ; « Passer » avance ; retour navigateur quitte l'onboarding | non | Aucune garde si profil existant (re-jouable par URL) | `onboarding/+page.svelte:41-72,95` |
| `/onboarding/plan` | S25 | Fin de l'onboarding | « C'est parti » → `goto('/aujourdhui')` (push) ; « Modifier » → `goto('/onboarding?etape=3')` | Aucun bouton retour ; retour navigateur → S01 | non | `!profile` → `/onboarding` (replace) | `onboarding/plan/+page.svelte:27-29,74,81` |
| `/aujourdhui` | S02 | Onglet ; `/`; « C'est parti » (S25) ; TopBar de Préparer et du Journal ; `/` après bilan ; raccourci PWA « Démarrer la séance » | `Démarrer` → `goto('/seance')` ; `Reprendre…` (séance interrompue) → `goto('/seance')` ; lien `Préparer` → `/preparer` ; avatar ⋯ → feuille Menu → `/reglages` `/materiel` `/test-voix` `/historique` ; ligne d'exercice « Pourquoi ? » → feuille S14 ; `Finir cette séance` (écrit `SessionEnded` sans bilan) | Racine d'onglet | oui | `store.onboarding` → `/onboarding` (replace) ; `repriseDue` ≥ 10 jours → `/reprise` (replace) sauf séance interrompue | `(tabs)/aujourdhui/+page.svelte:38-47,62-64,80-85,209-238` |
| `/progres` | S12 | Onglet | Liens `Historique`, `Bibliothèque` (bas de page) ; lien `Journal du coach` (dans la 4e question dépliée) | Racine d'onglet | oui | aucune | `(tabs)/progres/+page.svelte:68-71,262,270-277` |
| `/plan` | S15 | Onglet | Lien `Bibliothèque d'exercices` → `/bibliotheque` | Racine d'onglet | oui | `!profile` → `/onboarding` | `(tabs)/plan/+page.svelte:59-62,135` |
| `/preparer` | S03 | Lien `Préparer` de S02 (visible seulement les jours d'entraînement, hors séance interrompue) | `Démarrer` → `goto('/seance')` | Flèche (TopBar) → `/aujourdhui` | non | `!profile` → `/onboarding` | `preparer/+page.svelte:29-32,102-104,112` |
| `/reprise` | S21 | **Uniquement** par redirection automatique depuis S02 (≥ 10 jours sans séance) | `On y va` → `store.start()` puis `goto('/seance')` ; `Reprendre là où j'en étais` → `goto('/aujourdhui')` (replace) | Pas de flèche ; le 2e bouton fait office de sortie | non | pas due / déjà vue → `/aujourdhui` (replace) ; `markSeen` écrit dès l'affichage (rechargement = redirection) | `reprise/+page.svelte:16-34,61-66` |
| `/seance` | S04 S05 S06 S07 S07P S08 S22 S23 S24 (+ idle démo) | S02 `Démarrer` / `Reprendre…` ; S03 `Démarrer` ; S21 `On y va` ; retour de `/seance/remplacer` ; redirection depuis `/seance/bilan` si séance rouverte ; URL directe | Phases dans la même route (série, isométrique, repos, transition). Phase `summary` → `goto('/seance/bilan')` (replace) ; `Plus d'actions` → feuille → `Remplacer` → `goto('/seance/remplacer')` | **Aucun bouton retour.** Seuls: bouton Pause de l'en-tête (feuille S26) ; retour navigateur/geste quitte la page sans garde (la séance reste active dans le journal ; S02 propose « Reprendre ») | non (en-tête de séance + `HazardBar`) | aucune garde ; sans séance affiche l'écran de démo « Aucune séance en cours » | `seance/+page.svelte:13-37`; `seance/+layout.svelte:40-66` |
| `/seance/bilan` | S11 | Redirection depuis `/seance` (phase `summary`, replace) ; feuille Pause › `Finir maintenant` (`goto`, push) | Ressenti (Facile/Correct/Dur) ou `Finir sans noter` → toast 5 s → `goto('/')` (replace) → `/aujourdhui` ; `Reprendre la séance` (si incomplète) → `/seance` (replace) | Pas de flèche ; retour navigateur depuis le bilan forcé revient sur `/seance` qui renvoie aussitôt au bilan (voir §4) | non | si pas en phase `summary` et pas `finishPending` → `/` (si `justFinished`) sinon `/seance` (replace) | `bilan/+page.svelte:34-47,86,100-109`; `PauseSheet.svelte:21-25` |
| `/seance/remplacer` | S09 (feuille plein-route) | `Plus d'actions` › `Remplacer` en mode « en main » uniquement | Choix d'une alternative / `Passer` / `Reporter en fin` → action puis `goto('/seance')` (push) | Fermer la feuille (croix, scrim, Échap, glisser) → `goto('/seance')` (push, pas `history.back`) | non | `ctrl.ready && !cur` → `/seance` ; page sans séance affiche rien | `remplacer/+page.svelte:49-98,105` |
| `/bibliotheque` | S16 | S15 `Bibliothèque d'exercices` ; S12 `Bibliothèque` | Ligne d'exercice → `goto('/exercice?id=…')` (push) | Flèche → `/plan` (même si on vient de Progrès) | non | aucune | `bibliotheque/+page.svelte:34-42` |
| `/exercice?id=` | S13 | Ligne de S16 uniquement | `Ne plus ajuster` (écrit un évènement) | Flèche → `/bibliotheque` | non | id inconnu → « Exercice introuvable » | `exercice/+page.svelte:70-76` |
| `/historique` | S17 | S02 menu ⋯ › `Historique` ; S12 lien `Historique` | Dépliage en place, feuille `Corriger les séries`, `Supprimer cette séance` (toast Annuler) | Flèche → `/progres` (même si on vient du menu d'Aujourd'hui) | non | aucune | `historique/+page.svelte:112` |
| `/materiel` | S18 | S02 menu › `Mon matériel` ; S19 ligne `Mon matériel` ; `LoadStepper` en séance (indice « {load} kg, c'est ton max… » › lien `Mon matériel`, `goto('/materiel')`) | Sauvegarde automatique (300 ms) | Flèche → `/reglages` (même depuis la séance ou le menu) | non | aucune | `materiel/+page.svelte:62`; `LoadStepper.svelte:56-59` |
| `/reglages` | S19 | S02 menu ⋯ › `Réglages` **uniquement** | Liens `Test de la voix`, `Journal du coach`, `Mon matériel` ; export / import / effacer (feuilles) | Flèche → `/` (puis redirection → `/aujourdhui`, éventuellement `/reprise`) | non | aucune | `reglages/+page.svelte:145,201-216`; `definitions.ts:129,250,251` |
| `/test-voix` | S20 | S19 ligne `Test de la voix` ; S02 menu › `Test de la voix` | Phases locales (consigne → comptage → résultat → mots-clés) | Flèche → `/reglages` (même depuis le menu) ; `Terminer`/`Refaire` = reset, ne quitte pas | non | aucune | `test-voix/+page.svelte:188,333-350` |
| `/journal-coach` | S14 (journal) | S12 (4e question › `Journal du coach`) ; S19 ligne `Journal du coach` ; feuille « Pourquoi ? » › `Journal du coach` (aussi depuis `/seance`, `/preparer`, S02) | `Rétablir` / `Garder avant` / `Accepter` (évènements) | Flèche → `/aujourdhui` (même depuis Progrès, Réglages ou la séance) | non | aucune | `journal-coach/+page.svelte:48`; `WhySheet.svelte:267-274` |
| `/dev/ui` | — (galerie composants) | aucun lien dans l'app ; URL directe | — | aucune | non | aucune garde `dev` ; livrée en production | `dev/ui/+page.svelte` |
| `/dev/voix` | — (banc voix) | aucun lien ; URL directe | — | aucune | non | idem | `dev/voix/+page.svelte` |

## 2. Feuilles, modales, états plein écran

| Élément | S-id | Ouverture | Contenu / sorties | Fermeture / retour | Fichier |
|---|---|---|---|---|---|
| Menu (avatar ⋯, aria « Menu ») | — | S02 bouton ⋯ | 4 liens (Réglages, Mon matériel, Test de la voix, Historique) | croix, scrim, Échap, glisser ; clic sur un lien ferme + navigue | `aujourdhui/+page.svelte:116-124,253-261` |
| Pourquoi ? | S14 | « ? » à côté d'une valeur coach (S02, S03, S04) | Accepter / Garder / Choisir moi-même / Ne plus ajuster / lien `Journal du coach` (ferme et navigue, y compris hors séance) | croix, scrim, Échap, glisser ; sans guard si ouvert en séance | `WhySheet.svelte:140-283` |
| Plus d'actions | — (menu S04) | bouton ⋯ du dock (mode en main seulement) | `Mode posé` · `Remplacer` (→ route) · `Passer l'exercice` | fermeture standard | `SetInHand.svelte:228-234` |
| Chargement | S08 | bouton `Chargement` du dock (S04) ; carte inline dans S07/S23 | schéma d'haltère | fermeture standard | `SetInHand.svelte:219-226` |
| Corriger la série | — | tap sur le message du toast « Série n · … » ; (S07 ± inline) | Steppers charge / reps ; fermée si la série disparaît | fermeture standard | `seance/+layout.svelte:30-35`; `CorrectionSheet.svelte` |
| Pause | S26 | bouton pause de l'en-tête (S04-S07) | `Reprendre` · `Voir la séance` (ouvre S10 par-dessus) · `Finir maintenant` (→ `/seance/bilan`) · `Abandonner` (toast 5 s) | fermer = reprendre (`bind:open` → `ctrl.resume()`) | `PauseSheet.svelte:11-46` |
| Plan de séance | S10 | Pause › `Voir la séance` **uniquement** | `Y aller`, `Passer`, `Reprendre`, `+ Série bonus` | fermeture standard (revient à Pause, qui reste ouverte dessous) | `PlanSheet.svelte:25-71` |
| Reprise après absence (L-18) | — | retour d'arrière-plan après > 30 min | `Reprendre` · `Finir là` (→ bilan forcé) | fermer = reprendre | `seance/+layout.svelte:68-83` |
| Pré-permission micro | S24 | s'insère à la place de la page `/seance` tant que `hf.promptDue` | `Activer le micro` · `Plus tard, au doigt` · (refus) `Continuer` | aucune croix ; seulement ses boutons ou retour navigateur | `seance/posee/MicPreprompt.svelte`; `seance/+layout.svelte:42-48` |
| Surcouche vocale | S22 | indicateur + bandeaux dans S05/S06/S07P | informatif, aucun lien | — | `VoiceFooter.svelte`; `VoiceBanner.svelte` |
| Corriger les séries (Historique) | — | S17 › `Corriger` | steppers + `Enregistrer` | fermeture standard | `historique/+page.svelte:174-195` |
| Restaurer ? / Tout effacer ? | — | S19 import / `Tout effacer` | `Restaurer` / `Garder mes données` ; `Tout effacer` (toast 10 s) | fermeture standard | `reglages/+page.svelte:297-321` |
| Mise à jour PWA | — | bandeau fixe, jamais sur `/seance*` ni pendant une séance en cours | `Mettre à jour` | pas de fermeture | `PwaUpdate.svelte:49-58`; `pwa/logic.ts:5-8` |
| Toast Annuler | — | série validée, passé, abandon, fin, séance supprimée, données effacées | `Annuler` | délai 5 s / 10 s | `Toast.svelte` |

## 3. Graphe

```mermaid
flowchart TD
  BOOT["/ boot HELIO"] -->|"pas de profil"| S01["S01 /onboarding (4 etapes)"]
  BOOT -->|"profil"| S02
  S01 -->|"derniere etape"| S25["S25 /onboarding/plan"]
  S25 -->|"C'est parti"| S02
  S25 -->|"Modifier"| S01

  subgraph TABS["Barre d'onglets"]
    S02["S02 /aujourdhui"]
    S12["S12 /progres"]
    S15["S15 /plan"]
  end
  S02 <-->|onglet| S12
  S12 <-->|onglet| S15
  S02 <-->|onglet| S15

  S02 -->|"auto, absence >= 10 j (replace)"| S21["S21 /reprise"]
  S21 -->|"Reprendre la ou j'en etais (replace)"| S02
  S21 -->|"On y va"| SEANCE
  S02 -->|"Preparer"| S03["S03 /preparer"]
  S03 -->|"fleche retour"| S02
  S03 -->|"Demarrer"| SEANCE
  S02 -->|"Demarrer / Reprendre"| SEANCE

  subgraph SESSION["Seance (sans onglets)"]
    SEANCE["/seance S04 S05 S06 S07 S07P S23 (S24 au debut)"]
    PAUSE["S26 feuille Pause"]
    PLAN["S10 feuille Plan"]
    MORE["feuille Plus d'actions"]
    REPL["S09 /seance/remplacer"]
    BILAN["S11 /seance/bilan"]
    IDLE["/seance idle: Aucune seance en cours (demo)"]
  end
  SEANCE -->|"bouton pause"| PAUSE
  PAUSE -->|"Voir la seance"| PLAN
  PAUSE -->|"Finir maintenant (push)"| BILAN
  PAUSE -->|"Abandonner (+5 s)"| IDLE
  SEANCE -->|"toutes series faites (replace)"| BILAN
  SEANCE -->|"main uniquement"| MORE
  MORE -->|"Remplacer"| REPL
  REPL -->|"swap / Passer / fermer (goto push)"| SEANCE
  BILAN -->|"Reprendre la seance (replace)"| SEANCE
  BILAN -->|"ressenti ou sans noter -> / (replace)"| S02
  SEANCE -.->|"retour navigateur, sans garde"| S02

  S02 -->|"avatar > Menu"| MENU(("Menu"))
  MENU --> S19["S19 /reglages"]
  MENU --> S18["S18 /materiel"]
  MENU --> S20["S20 /test-voix"]
  MENU --> S17["S17 /historique"]
  S19 --> S20
  S19 --> S18
  S19 --> S14J["S14 /journal-coach"]
  S19 -->|"fleche: / puis redirection"| S02
  S18 -->|fleche| S19
  S20 -->|fleche| S19
  S12 --> S17
  S12 --> S16["S16 /bibliotheque"]
  S12 -->|"4e question"| S14J
  S15 --> S16
  S17 -->|"fleche"| S12
  S16 -->|"fleche"| S15
  S16 --> S13["S13 /exercice?id="]
  S13 -->|"fleche"| S16
  S14J -->|"fleche"| S02
  SEANCE -->|"hint charge max > Mon materiel"| S18
  S02 -->|"? Pourquoi"| WHY["S14 feuille Pourquoi ?"]
  S03 -->|"? Pourquoi"| WHY
  SEANCE -->|"? Pourquoi"| WHY
  WHY -->|"Journal du coach"| S14J

  DEV1["/dev/ui"]:::orphan
  DEV2["/dev/voix"]:::orphan
  classDef orphan stroke-dasharray: 4 3
```

## 4. Constats

### 4.1 Impasses (aucune sortie hors retour navigateur)

| Écran | Constat | Fichier |
|---|---|---|
| `/seance` sans séance (après `Abandonner`) | `abandon()` supprime la séance après 5 s ; la route reste sur l'écran « Aucune séance en cours / Démarrer la séance de démonstration » : aucun lien vers Aujourd'hui, pas de barre d'onglets ; le seul bouton lance une séance de démo dans le vrai journal | `controller.svelte.ts:743-770`; `seance/+page.svelte:18-30` |
| `/seance/bilan` forcé (« Finir maintenant ») | Retour navigateur → `/seance` (phase `summary` forcée) → redirection immédiate vers le bilan : piège tant qu'on n'a pas choisi | `PauseSheet.svelte:21-25`; `seance/+page.svelte:13-15` |
| `/seance/remplacer` | Fermer / valider fait `goto('/seance')` (push) : l'historique devient `/seance › /seance/remplacer › /seance`; retour navigateur rouvre la feuille Remplacer | `remplacer/+page.svelte:53-55` |
| Écrans en mode posé (S05, S07P) et isométrique (S06) | Pas de bouton `Plus d'actions` : impossible de Remplacer / Passer l'exercice / Mode en main (sauf `En main` si forcé) sans passer par Pause › Voir la séance | `SetPosed.svelte`; `HoldScreen.svelte`; `RestPosed.svelte` |
| S24 Pré-permission micro | Remplace tout l'écran de séance, pas de croix ni d'en-tête : sortie seulement via `Activer` / `Plus tard` / retour navigateur | `seance/+layout.svelte:42-48` |
| S21 Reprise | Aucune flèche; deux boutons seulement ; `markSeen` écrit à l'affichage, donc recharger l'écran renvoie à Aujourd'hui sans l'avoir vu | `reprise/+page.svelte:22-26` |
| S01 Onboarding | Pas de retour entre étapes (la 1re réponse ne peut être corrigée sans quitter) | `onboarding/+page.svelte:91-96` |
| `/dev/*` | Aucune sortie dans l'UI | — |

### 4.2 Écrans atteignables par un seul chemin

| Écran | Unique accès |
|---|---|
| S19 Réglages | menu ⋯ d'Aujourd'hui seulement (absent de Progrès et Plan) |
| S03 Préparer | lien `Préparer` d'Aujourd'hui (caché les jours de repos et séance en cours) |
| S09 Remplacer | menu `Plus d'actions` de S04 (mode en main) |
| S10 Plan de séance | Pause › `Voir la séance` |
| S26 Pause | bouton de l'en-tête de séance |
| S13 Fiche exercice | liste de la Bibliothèque |
| S21 Reprise | redirection automatique |
| S25 Ton plan | fin de l'onboarding |
| S24 Pré-permission micro | avant la 1re série si micro `unknown` |
| S08 Chargement (feuille) | bouton `Chargement` du dock (carte inline en repos) |
| Corriger la série (S04/S07) | tap sur le message du toast (invisible comme action) |

### 4.3 Profondeur > 3 depuis un onglet

Aucune route ne dépasse 3 niveaux : profondeurs maximales = 2 par liens (Aujourd'hui › Réglages › Mon matériel / Test de la voix / Journal du coach ; Progrès/Plan › Bibliothèque › Exercice). Cumul avec feuilles: Aujourd'hui › Menu (feuille) › Réglages › Journal du coach = 3 ; en séance: Pause › Voir la séance (feuilles empilées, la Pause reste ouverte dessous) = 3 couches.

### 4.4 Redirections susceptibles de surprendre

| Redirection | Pourquoi surprenant | Fichier |
|---|---|---|
| Ouverture d'Aujourd'hui après ≥ 10 jours → `/reprise` (replace) | l'onglet affiché est remplacé sans action; pas déclenché depuis Progrès/Plan/Préparer | `aujourdhui/+page.svelte:43-47` |
| Flèche de Réglages → `/` → boot → `/aujourdhui` | double saut asynchrone (lecture IndexedDB, écran « HELIO »), et peut mener à `/reprise` | `reglages:145`; `+page.svelte:10-15` |
| `/seance` → `/seance/bilan` (replace) quand phase `summary` ; `bilan` → `/` ou `/seance` selon `justFinished` | la page visitée change selon l'état ; retour navigateur depuis Aujourd'hui peut retomber sur une ancienne entrée Aujourd'hui (doublon) | `bilan/+page.svelte:34-38` |
| `Abandonner` → rester sur `/seance` (écran de démo) | pas de retour vers Aujourd'hui | voir 4.1 |
| `Finir cette séance` (S02) écrit `SessionEnded` sans passer par le bilan (ressenti perdu) alors que `Finir maintenant` (S26) et `Finir là` passent par S11 | trois « finir » de comportements différents | `aujourdhui:66-68`; `PauseSheet.svelte:21`; `controller.svelte.ts:421` |
| Manifest : raccourci « Démarrer la séance » → `/aujourdhui` | ne démarre rien ; peut déclencher `/reprise` | `static/manifest.webmanifest:25-31` |
| Lien `Journal du coach` / `Mon matériel` pris pendant une séance | quitte `/seance` sans garde ni avertissement ; le retour mène à `/aujourdhui` / `/reglages` | `WhySheet.svelte:267-274`; `LoadStepper.svelte:58` |
| `/onboarding` accessible avec profil existant (pas de garde) | ré-écrit les évènements de profil si rejoué | `onboarding/+page.svelte:41-72` |
| `/seance` utilisable sans profil (démo) | crée une séance dans le journal avant onboarding | `seance/+page.svelte:22-27` |

### 4.5 Comportements de retour incohérents

| Cas | Comportement |
|---|---|
| Flèche TopBar | lien vers un parent fixe (push), pas `history.back` : Historique → toujours `/progres` (même depuis le menu d'Aujourd'hui), Bibliothèque → toujours `/plan` (même depuis Progrès), Matériel et Test de la voix → toujours `/reglages` (même depuis le menu ou la séance), Journal → toujours `/aujourdhui` (même depuis Progrès, Réglages, la séance) |
| Historique de navigation | chaque flèche ajoute une entrée : on tourne en boucle (Aujourd'hui › Historique › flèche › Progrès › retour navigateur › Historique) |
| Feuilles | fermer Pause = reprendre ; fermer L-18 = reprendre ; fermer Remplacer = navigation `goto` ; fermer Plan = revient à Pause ; Échap/scrim/glisser/croix équivalents |
| Séance | aucun bouton retour ; retour navigateur quitte sans confirmation ; la séance reste en cours (S02 la propose) ; mais l'écran de séance n'est pas protégé de `/materiel`, `/journal-coach` |
| Onboarding → Ton plan | `Modifier` va à l'étape 3 (pas à l'étape 1) ; `C'est parti` est un `goto` push, le retour navigateur ramène à « Ton plan » |
| Reprise | `Reprendre là où j'en étais` = aller à Aujourd'hui, alors que le libellé suggère de reprendre une séance |
| TopBar `aria-label="Retour"` | seul libellé de retour; les écrans S21/S25/S01 n'ont pas d'équivalent |

### 4.6 Routes sans point d'entrée (orphelines)

| Route | Constat |
|---|---|
| `/dev/ui`, `/dev/voix` | aucun lien dans l'app, mais expédiées dans le build (SPA `fallback: index.html`, routes dans les chunks JS, rien n'est exclu en production) : accessibles par URL aux utilisateurs. Contiennent du texte interne (« Intentions », « Journal vocal », galerie) |
| `/seance` idle (démo) | atteinte par URL ou après abandon : copie de développement (« Aucune séance en cours… séance de démonstration ») visible par l'utilisateur |
| `/onboarding?etape=n` | seul point d'entrée par paramètre : `Modifier` de S25 |
| `/seance/bilan` | pas de lien direct (toujours via redirection/Pause) |

### 4.7 Entrées dupliquées avec libellés différents

| Destination | Entrées et libellés |
|---|---|
| Bibliothèque | `Bibliothèque d'exercices` (S15) · `Bibliothèque` (S12) · titre `Bibliothèque` |
| Historique | `Historique` (menu S02) · `Historique` (S12) |
| Journal du coach | `Journal du coach` (S19, S12, S14) mais titre de page `Journal du coach`, et dans le menu d'Aujourd'hui il n'apparaît pas |
| Matériel | `Mon matériel` (menu, S19, L-19) ; titre de page `Mon matériel` ; étape onboarding `Qu'as-tu chez toi ?` |
| Test de la voix | `Test de la voix` (menu et S19) |
| Démarrer une séance | `Démarrer` (S02, S03) · `Reprendre la séance` / `Reprendre — {exo}, série n/m` (S02 interrompue) · `On y va` (S21) · `Démarrer la séance de démonstration` (idle) · raccourci PWA `Démarrer la séance` |
| Terminer | `Finir maintenant` (S26) · `Finir là` (L-18) · `Finir cette séance` (S02) · `Finir sans noter` (S11) |
| Passer l'exercice | `Passer l'exercice` (menu S04) · `Passer` (S09, S10) · `Reporter en fin` (S09) |
| Voir le plan de séance | `Voir la séance` (S26) → feuille `La séance` ; onglet `Plan` = semaine type, autre chose |
| Retour | `Retour` (TopBar) ; `Reprendre là où j'en étais` (S21) ; `Garder mes données` (feuilles S19) |
