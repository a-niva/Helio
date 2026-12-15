# HELIO — Spécification produit high-level

> PWA de suivi d'entraînement de musculation. Trois piliers : **ergonomie en salle**, **engagement sans culpabilité**, **propositions adaptatives explicables**.
> Version 0.1 — décembre 2026 — maquettes dans [`mockups/`](mockups/README.md).

---

## Sommaire

1. [Vision produit](#1-vision-produit)
2. [Principes de design](#2-principes-de-design)
3. [Direction artistique](#3-direction-artistique)
4. [Stack technique](#4-stack-technique)
5. [Architecture de navigation](#5-architecture-de-navigation)
6. [Écrans](#6-écrans)
7. [Parcours utilisateur type](#7-parcours-utilisateur-type)
8. [Modèle adaptatif](#8-modèle-adaptatif)
9. [Engagement](#9-engagement)
10. [Réglages](#10-réglages)
11. [Données, vie privée, accessibilité](#11-données-vie-privée-accessibilité)
12. [Indicateurs de succès](#12-indicateurs-de-succès)
13. [Hors périmètre v1 et questions ouvertes](#13-hors-périmètre-v1-et-questions-ouvertes)
14. [Skills utilisées](#14-skills-utilisées)

---

## 1. Vision produit

**Promesse :** « Tu poses la barre, Helio s'occupe du reste. » Pendant une séance, l'utilisateur ne fait qu'une chose : confirmer ce qu'il vient de soulever. Helio a déjà prérempli la charge et les répétitions, lance le repos, prépare la série suivante et apprend de chaque écart.

**Pour qui :** pratiquants de 6 mois à 5 ans d'expérience, qui suivent (ou veulent suivre) un programme structuré, s'entraînent 2 à 5 fois par semaine, en salle commerciale, téléphone dans une main, souvent avec de la craie ou des gants.

**Ce qui rend Helio distinctif :**

| Différenciateur | Ce que font les apps courantes | Ce que fait Helio |
|---|---|---|
| Saisie | Formulaire par série (charge, reps, valider) | **Série en un tap** : valeurs préremplies, un seul bouton géant |
| Intelligence | Progression linéaire fixe ou boîte noire | Modèle qui apprend, **chaque suggestion a son « Pourquoi ? »** |
| Engagement | Streak quotidien qui punit l'absence | **Rythme hebdomadaire** avec jokers, reprise en douceur sans reproche |
| Contexte salle | UI de bureau rétrécie | Contrôles 64–88 px, zone du pouce, contraste AAA sur les chiffres |
| Fiabilité | Dépend du réseau | **Local-first** : tout marche en sous-sol sans réseau |

---

## 2. Principes de design

Chaque principe s'accompagne de sa justification (une phrase).

1. **Un tap par série.** Entre deux séries, l'utilisateur est essoufflé et pressé ; toute saisie évitable est une friction qui pousse à abandonner le suivi.
2. **La zone du pouce est sacrée.** Toutes les actions de séance vivent dans le tiers inférieur de l'écran, car le téléphone est tenu d'une main, souvent l'autre sur une barre ou une gourde.
3. **Les chiffres d'abord.** Charge et répétitions s'affichent en 56–96 px, car on lit l'écran à bout de bras, posé sur un banc, sous des néons ou en contre-jour.
4. **Corriger plutôt que saisir.** On ajuste une valeur proposée (±, glisser) au lieu de taper au clavier, car le clavier masque la moitié de l'écran et exige de la précision.
5. **Feedback immédiat et multisensoriel.** Chaque validation produit un retour visuel, haptique (Android) et sonore optionnel, car l'utilisateur ne regarde souvent pas l'écran au moment du tap.
6. **Annuler, jamais confirmer.** Pas de boîte « Êtes-vous sûr ? » : l'action s'exécute et un bandeau « Annuler » reste 5 s, car les confirmations ralentissent 100 % des cas pour protéger 2 %.
7. **Le coach propose, l'utilisateur dispose.** Toute suggestion est modifiable, explicable et désactivable, car la confiance dans un modèle naît du contrôle qu'on garde sur lui.
8. **Zéro culpabilité.** Aucun message ne reproche une absence ; l'app parle de reprise, pas d'échec, car la honte est le premier facteur d'abandon d'une app de sport.
9. **Sombre par défaut, lisible partout.** Fond quasi noir et texte os, car c'est confortable en salle sombre et économe sur OLED, avec un mode « plein soleil » à fort contraste.
10. **Hors ligne n'est pas un mode, c'est l'état normal.** Les salles sont souvent des sous-sols ; le réseau est un bonus de synchronisation, jamais une condition.

---

## 3. Direction artistique

**Nom : « Fonte & Craie ».** L'univers visuel emprunte au matériel réel de la salle : disques olympiques calibrés, signalétique industrielle peinte au pochoir, tickets de pesée, craie sur caoutchouc. Pas de dégradés, pas de verre dépoli, pas d'illustrations 3D.

### Palette

Les couleurs fonctionnelles reprennent le code couleur international des disques de compétition, ce qui les rend immédiatement signifiantes pour un pratiquant.

| Jeton | Valeur | Rôle | Pourquoi |
|---|---|---|---|
| `--floor` | `#11110F` | Fond | Noir chaud de sol caoutchouc, moins agressif qu'un noir pur |
| `--slab` / `--slab-2` | `#1B1A17` / `#25231F` | Surfaces, champs | Profondeur par la valeur, pas par l'ombre portée |
| `--line` | `#34312B` | Séparateurs | Structure discrète, style gravure |
| `--bone` | `#F2EDE3` | Texte principal | Blanc cassé, contraste ~16:1 sans éblouir |
| `--dust` | `#A39D92` | Texte secondaire | ~7:1, reste lisible en AAA |
| `--plate` | `#FFC21A` | Action principale | Jaune du disque de 15 kg, le plus visible en périphérie de vision |
| `--pr` | `#FF4B2B` | Records, alertes | Rouge du 25 kg, réservé aux moments forts |
| `--coach` | `#7FB2FF` | Tout ce qui vient du modèle | Bleu du 20 kg : signale « ceci est une suggestion » |
| `--ok` | `#5BC27A` | Série réussie, repos fini | Vert du 10 kg |

### Typographie

| Usage | Police | Pourquoi |
|---|---|---|
| Chiffres, titres | **Big Shoulders Display** (800) | Condensée, inspirée de la signalétique industrielle : des chiffres énormes qui tiennent en largeur |
| Texte courant | **Archivo** (400–700) | Grotesque robuste, lisible en petit, loin des polices système par défaut |
| Étiquettes, données | **JetBrains Mono** (500) | Chiffres tabulaires alignés, effet « ticket de pesée » |

### Formes, iconographie, mouvement

- **Angles vifs** (rayon 4 px maximum, 2 px sur les petits éléments) : esthétique d'acier découpé, à l'opposé des cartes arrondies génériques.
- **Hiérarchie par la taille et la couleur, pas par l'empilement de cartes** : les listes sont des lignes séparées par des filets, comme un carnet d'entraînement.
- **Motif signature :** la bande hachurée jaune et noire (marquage au sol) signale les zones d'action critiques et le mode séance.
- **Icônes :** trait de 2 px, terminaisons carrées, jeu restreint (une vingtaine), aucune émoji décorative.
- **Mouvement :** court et mécanique (120–200 ms, courbe « ressort amorti ») ; le seul mouvement long est l'anneau de repos qui se vide.
- **Haptique :** impulsion courte à la validation, double impulsion à la fin du repos, motif long pour un record (Android uniquement, l'API Vibration n'existant pas sur iOS).

---

## 4. Stack technique

Le format PWA impose quatre contraintes qui orientent tous les choix : **bundle léger** (téléphones milieu de gamme, 4G faible), **stockage local robuste**, **service worker maîtrisé**, et **contournement des limites iOS** (notifications, haptique).

### Choix retenus

| Couche | Choix | Justification (une phrase) |
|---|---|---|
| Framework UI | **SvelteKit + Svelte 5** (`adapter-static`, mode SPA) | Runtime quasi nul et réactivité fine : interactions instantanées même sur un Android d'entrée de gamme |
| Langage | **TypeScript** strict | Le modèle adaptatif manipule des unités (kg, lb, RIR) où une erreur de type coûte une blessure |
| État | **Runes Svelte** + requêtes réactives sur la base locale | La base locale est la source de vérité ; l'UI s'abonne aux requêtes sans couche de cache intermédiaire |
| Stockage local | **IndexedDB via Dexie.js** (`liveQuery`) | Supporté partout y compris Safari iOS, API simple, requêtes réactives intégrées |
| Modèle de données | **Journal d'événements append-only** (série réalisée, suggestion acceptée, etc.) | Les séries passées sont immuables, ce qui rend la synchronisation sans conflit et l'historique du modèle rejouable |
| Service worker | **Workbox** via `vite-plugin-pwa` (precache + runtime cache + Background Sync) | Précache versionné de l'app shell et file d'envoi rejouée au retour du réseau |
| Installabilité | Manifest complet, icônes maskables, `display: standalone`, raccourcis (« Démarrer la séance ») | L'installation est indispensable sur iOS pour les notifications push et le stockage persistant |
| Persistance | `navigator.storage.persist()` demandé après la 1re séance | Évite qu'iOS ou Chrome purgent l'historique en cas de pression disque |
| Écran actif | **Screen Wake Lock API** pendant la séance | L'écran ne doit pas s'éteindre pendant le repos |
| Fin de repos | Son Web Audio + vibration (Android) + **Web Push planifié** si l'app passe en arrière-plan | Aucune API PWA ne programme de notification locale ; le serveur envoie la notification au bon moment |
| Notifications | **Web Push (VAPID)** | Seul canal standard ; sur iOS ≥ 16.4, fonctionne une fois l'app installée |
| Moteur adaptatif | **TypeScript côté client, dans un Web Worker** | Fonctionne hors ligne, garde les données sur l'appareil, ne bloque jamais l'UI |
| Backend (optionnel) | **Supabase** (Auth, Postgres, Edge Functions) | Comptes, sauvegarde, sync multi-appareils et envoi de push sans maintenir de serveur |
| Synchronisation | Push/pull des événements par horodatage logique, fusion par union | Données majoritairement append-only, donc un protocole maison simple suffit sans CRDT complet |
| Graphiques | **SVG fait main** (+ uPlot pour les longues séries) | Trois types de courbes seulement ; une librairie générique pèserait plus que l'app |
| Hébergement | **Cloudflare Pages** | CDN mondial, en-têtes de cache maîtrisés pour le service worker, coût nul au démarrage |
| Tests | Vitest (moteur), Playwright (parcours, mode hors ligne simulé) | Le moteur se teste par scénarios rejoués ; l'offline se teste en coupant le réseau dans Playwright |

### Alternatives écartées

| Option | Pour | Contre | Verdict |
|---|---|---|---|
| React + Vite | Écosystème, recrutement | Runtime plus lourd, re-rendus à surveiller sur les timers | Viable, moins adapté |
| SolidJS | Performances proches de Svelte | Écosystème PWA et UI plus réduit | Viable |
| SQLite WASM + OPFS | Requêtes SQL puissantes | +1 Mo de WASM, OPFS récent sur iOS | À reconsidérer si les analyses deviennent lourdes |
| PowerSync / ElectricSQL | Sync clé en main | Dépendance et coût pour un besoin simple | Pas en v1 |
| Moteur adaptatif serveur | Modèles plus riches | Casse l'offline, données sensibles hors appareil | Rejeté ; le serveur fournit au plus des a priori agrégés (v2) |
| LLM pour les explications | Texte naturel varié | Latence, coût, hors ligne impossible, risque d'inexactitude | Rejeté : explications par gabarits déterministes |

### Schéma d'ensemble

```
┌──────────────── Appareil ────────────────┐        ┌──── Supabase (optionnel) ────┐
│ UI SvelteKit ⇄ Dexie (IndexedDB)         │  sync  │ Auth · Postgres (événements) │
│        ▲            │                    │ ─────▶ │ Edge Fn : push fin de repos, │
│        │      Web Worker « Coach »       │ ◀───── │ rappels, sauvegarde          │
│        └── suggestions + explications    │        └──────────────────────────────┘
│ Service worker : precache, BG Sync, push │
└──────────────────────────────────────────┘
```

---

## 5. Architecture de navigation

- **Trois onglets en bas** : `Aujourd'hui` · `Progrès` · `Programme`. Trois seulement, car chaque onglet supplémentaire réduit la taille des cibles et la clarté.
- **Réglages** : accessibles par l'avatar en haut à droite de `Aujourd'hui`, car on y va rarement.
- **Mode séance** : plein écran, barre d'onglets masquée, bande hachurée en haut ; on n'en sort qu'en terminant ou en mettant en pause, car c'est un état à part qui ne doit pas être quitté par erreur.
- **Feuilles modales (bottom sheets)** pour les actions secondaires en séance (disques, substitution, note), car elles restent dans la zone du pouce et se ferment d'un glissement.
- **Gestes** : glisser à gauche sur une série pour la modifier, à droite pour la dupliquer ; appui long sur un chiffre pour la saisie clavier. Tout geste a un équivalent bouton visible, pour l'accessibilité.

---

## 6. Écrans

### Vue d'ensemble

| # | Écran | Objectif | Fréquence | Maquette |
|---|---|---|---|---|
| E1 | Onboarding | Profil minimal + calibration | Une fois | `01-onboarding.html` |
| E2 | Aujourd'hui | Savoir quoi faire et démarrer en un tap | Chaque visite | `02-aujourdhui.html` |
| E3 | Séance — série active | Réaliser et valider une série | ~20 fois par séance | `03-seance.html` |
| E4 | Séance — repos | Récupérer, préparer la série suivante | ~20 fois par séance | `04-repos.html` |
| E5 | Calculateur de disques | Savoir quoi charger sur la barre | Fréquent | (feuille, dans `04-repos.html`) |
| E6 | Substitution d'exercice | Remplacer une machine occupée | Occasionnel | — |
| E7 | Bilan de séance | Clore, célébrer, recueillir le ressenti | Fin de séance | `05-bilan.html` |
| E8 | Progrès | Visualiser la progression | Hebdomadaire | `06-progres.html` |
| E9 | Pourquoi ? (explication coach) | Comprendre et contrôler une suggestion | À la demande | `07-pourquoi.html` |
| E10 | Programme | Voir et modifier le plan | Mensuel | — |
| E11 | Bibliothèque d'exercices | Chercher, ajouter, créer un exercice | Occasionnel | — |
| E12 | Historique | Retrouver une séance passée | Occasionnel | — |
| E13 | Réglages | Personnaliser | Rare | `08-reglages.html` |
| E14 | Reprise (état spécial de E2) | Revenir après une absence sans culpabilité | Après 10+ jours | — |

### E1 — Onboarding

- **Objectif :** atteindre la première séance en moins de 90 secondes, avec juste assez d'informations pour des suggestions crédibles.
- **Contenu (4 étapes, une question par écran) :**
  1. Objectif principal : Force · Muscle · Forme générale (gros choix plein écran).
  2. Expérience : moins d'1 an · 1–3 ans · 3 ans et plus.
  3. Disponibilité : jours habituels (sélection de pastilles L–D) et durée type (30 / 45 / 60 / 90 min).
  4. Matériel : salle complète · haltères seuls · poids du corps ; unité kg/lb détectée selon la langue.
- **Interactions :** un tap par réponse avance automatiquement ; « Passer » visible partout, car on peut tout compléter plus tard.
- **Pas de saisie de 1RM :** la calibration se fait pendant la première séance via le ressenti (RIR), car la plupart des gens ne connaissent pas leur 1RM et une valeur inventée fausse tout.
- **Sortie :** programme généré (ex. Haut/Bas 3 jours) + invitation à installer l'app (bannière, pas de popup bloquante).
- **États :** erreur de génération impossible (moteur local) ; si l'utilisateur passe tout, programme « Full body 3 jours » par défaut.

### E2 — Aujourd'hui

- **Objectif :** répondre à « qu'est-ce que je fais aujourd'hui ? » et lancer la séance en un tap.
- **Contenu clé :**
  - En-tête : date, rythme hebdomadaire (pastilles de la semaine), avatar.
  - **Bloc séance du jour** : nom (« Bas du corps A »), durée estimée, liste compacte des exercices avec la charge proposée pour chacun ; les valeurs suggérées par le modèle sont marquées en bleu `--coach`.
  - Note coach, une ligne : « Squat +2,5 kg : tes 3 dernières séries étaient à RIR 3. » avec lien « Pourquoi ? ».
  - **Bouton « Démarrer »** pleine largeur, 72 px, dans la zone du pouce.
  - Accès secondaire : « Autre séance », « Séance libre ».
- **Logique d'adaptation :** ordre et contenu ajustés selon la fatigue estimée et le temps disponible (« Tu as 40 min ? Version courte : 4 exercices »), proposés en option, jamais imposés.
- **États :**
  - *Vide* (jour de repos) : « Jour de récupération » + prochaine séance prévue + option « M'entraîner quand même ».
  - *Chargement* : squelette avec la forme finale, jamais plus de 100 ms (données locales).
  - *Erreur* : impossible côté local ; si la sync échoue, simple point gris discret sur l'avatar.
  - *Séance en cours non terminée* : le bouton devient « Reprendre — Squat, série 3/4 ».

### E3 — Séance, série active *(écran le plus important)*

- **Objectif :** valider une série en **un seul tap** dans 80 % des cas.
- **Contenu clé (de haut en bas) :**
  - Bande hachurée fine + chronomètre de séance + bouton pause/menu.
  - Nom de l'exercice + progression dans la séance (exercice 2/6) + cible (« 4 × 6–8 @ RIR 2 »).
  - Tableau des séries : séries faites (cochées, en `--dust`), **série active surlignée**, séries à venir en contour.
  - **Charge** et **répétitions** en très grand (96 px), chacune avec des boutons `−` / `+` de 64 px ; le pas de charge suit le matériel (2,5 kg barre, 2 kg haltères, configurable).
  - Mention discrète de la dernière fois : « Mardi : 100 × 7 ».
  - **Bouton « Série faite »** jaune, pleine largeur, 88 px.
- **Interactions :**
  - Tap sur « Série faite » : enregistre les valeurs affichées, haptique, lance le repos (E4).
  - Glisser horizontalement sur un chiffre : ajustement continu (scrub) ; appui long : clavier numérique.
  - Après validation, **question RIR facultative** en une ligne de 5 pastilles (0 · 1 · 2 · 3 · 4+) en haut du repos ; ignorée = le modèle infère à partir des reps réalisées.
  - Menu de l'exercice (feuille) : disques, substituer, note, échauffement auto, ignorer l'exercice.
- **Logique d'adaptation :** si les reps réalisées dépassent la fourchette haute, la série suivante est ajustée en direct (+charge) avec un badge bleu « ajusté » ; si échec, baisse proposée immédiatement.
- **États :** série d'échauffement (style atténué, pas de RIR demandé) ; superset (deux exercices alternés, couleur de bordure différente) ; exercice sans charge (poids du corps : seul le compteur de reps reste).

### E4 — Séance, repos

- **Objectif :** récupérer sans toucher le téléphone, puis savoir exactement quoi faire ensuite.
- **Contenu :** anneau de repos géant façon disque qui se vide, temps restant en 96 px, boutons `−15 s` / `+30 s`, aperçu de la série suivante (« Série 3 · 100 kg × 7 »), sélecteur RIR de la série précédente, accès au calculateur de disques.
- **Interactions :** « Passer » pour enchaîner ; à la fin du repos : double vibration + son + passage automatique en E3.
- **Logique d'adaptation :** la durée de repos est apprise (repos réellement pris par exercice) et allongée si la performance chute entre séries.
- **E5 — Calculateur de disques (feuille) :** dessin de la barre avec les disques par côté aux couleurs officielles, barre réglable (20/15/10 kg), inventaire de disques de la salle mémorisé.

### E6 — Substitution d'exercice

- **Objectif :** remplacer en 2 taps une machine occupée.
- **Contenu :** 3 alternatives classées (même muscle, même schéma moteur, matériel disponible), avec charge de départ estimée.
- **Logique :** le modèle retient les substitutions répétées et propose de rendre l'échange permanent (« Tu remplaces souvent la presse par le hack squat. L'intégrer au programme ? »).

### E7 — Bilan de séance

- **Objectif :** clore sur une note positive et recueillir un signal de ressenti en un tap.
- **Contenu :** durée, volume (tonnage), séries, **records du jour** (tampon rouge « RECORD » façon tampon encreur), mise à jour du rythme hebdomadaire, ressenti global en 3 choix (Facile · Correct · Dur), note libre facultative.
- **Logique d'adaptation :** le ressenti module la fatigue estimée et la prochaine séance ; un résumé « Ce que Helio ajuste pour la prochaine fois » liste 1 à 3 changements.
- **États :** séance écourtée = bilan normal, sans mention négative ; aucune série = la séance n'est pas enregistrée.

### E8 — Progrès

- **Objectif :** rendre la progression visible et motivante sur plusieurs semaines.
- **Contenu :**
  - Sélecteur d'exercice principal (squat, développé couché, etc.) et période (3 mois par défaut).
  - **Courbe du 1RM estimé** avec bande d'incertitude et points de records.
  - Volume hebdomadaire par groupe musculaire (barres horizontales, avec repère de volume cible).
  - **Mur des records** : liste chronologique, style tickets.
  - Rythme : grille des semaines actives des 6 derniers mois.
- **États :** *vide* (moins de 3 séances) : « Ta courbe apparaît après 3 séances » avec silhouette de courbe en pointillé ; données insuffisantes pour un exercice : affichage du meilleur set brut seulement.

### E9 — Pourquoi ? (explication du coach)

- **Objectif :** rendre chaque suggestion compréhensible, contestable et réglable.
- **Contenu :** la suggestion (« 102,5 kg × 6–8 »), la raison principale en une phrase, les **données utilisées** (3 dernières séries avec RIR), le niveau de confiance, et les actions : `Accepter` · `Garder l'ancienne charge` · `Choisir moi-même` · `Ne plus ajuster cet exercice`.
- **Journal « Ce que Helio a appris »** accessible depuis cet écran : liste horodatée des ajustements du modèle (« Ton repos idéal au squat : 2 min 45 s »).
- **Logique :** chaque refus est un signal d'apprentissage (préférence de progression plus prudente), affiché comme tel.

### E10 — Programme

- **Objectif :** voir la structure de la semaine/du cycle et la modifier simplement.
- **Contenu :** semaine type (jours × séances), cycle en cours (« Semaine 3/5, puis allègement »), liste des exercices par séance, réordonnancement par glisser.
- **Logique :** le modèle propose des changements de fréquence si l'adhérence réelle diverge (« Tu t'entraînes en général 2 fois, pas 4. Passer à un full body 2 jours ? »).

### E11 — Bibliothèque d'exercices

- Recherche instantanée (locale), filtres par muscle et matériel, fiche avec consigne courte et historique personnel, création d'exercice personnalisé (nom, muscle principal, type de charge).

### E12 — Historique

- Liste chronologique des séances (date, nom, durée, records), détail en lecture, modification a posteriori d'une série (événement correctif, jamais d'effacement silencieux).

### E13 — Réglages

Détail en [section 10](#10-réglages).

### E14 — Reprise après absence

- **Déclencheur :** 10 jours ou plus sans séance.
- **Contenu (remplace le bloc de E2) :** « Content de te revoir. On reprend à environ 90 % pour que tes articulations suivent. » + séance de reprise pré-allégée + option « Reprendre là où j'en étais ».
- **Pas** de compteur de jours manqués, pas de rythme « cassé » mis en avant.

---

## 7. Parcours utilisateur type

| Étape | Moment | Ce que vit l'utilisateur | Ce que fait Helio | Taps clés |
|---|---|---|---|---|
| 1. Découverte | Lien partagé | Ouvre la PWA dans le navigateur | Chargement < 1,5 s en 4G, aucun compte exigé | 0 |
| 2. Onboarding | J0 | 4 questions | Génère un programme et la première séance | 4–6 |
| 3. Installation | Fin onboarding | Bannière « Ajouter à l'écran d'accueil » | Explique le gain (notifications, hors ligne) ; guide iOS en 2 images | 2 |
| 4. Première séance | J0 ou J1 | Démarre, fait ses séries | Séries de calibration : charge prudente, RIR demandé, ajustements en direct | 1 par série |
| 5. Bilan | Fin S1 | Voit ses premiers « records » (toute première série en est un) | Demande le ressenti, annonce les ajustements | 2 |
| 6. Routine | Semaines 1–4 | Ouvre l'app en salle, démarre, enchaîne | Progression de charge, repos appris, rappels aux heures habituelles | ~1 par série |
| 7. Progression | Semaine 4–6 | Consulte Progrès, voit la courbe monter | Récapitulatif hebdomadaire, allègement planifié présenté comme une étape | — |
| 8. Plateau | Mois 2–3 | Une charge stagne | Propose variante, changement de fourchette de reps ou allègement, avec « Pourquoi ? » | 1–2 |
| 9. Absence | Vacances | Ne s'entraîne pas 2 semaines | Un seul message bienveillant après le jour habituel manqué, puis silence | 0 |
| 10. Réengagement | Retour | Ouvre l'app | Écran Reprise (E14), séance allégée, rythme repart sans reproche | 1 |

**Moments de vérité :** la première série (doit être plus rapide qu'un carnet papier), le premier bilan (doit donner envie de revenir), la première absence (ne doit pas faire honte).

---

## 8. Modèle adaptatif

### 8.1 Philosophie

Un **modèle hybride, déterministe et explicable** : des règles d'entraînement éprouvées (double progression, autorégulation par RIR, gestion du volume et de la fatigue) dont les **paramètres sont personnalisés** par des estimateurs statistiques simples qui apprennent du comportement. Pas de réseau de neurones opaque : chaque sortie doit pouvoir s'expliquer en une phrase.

### 8.2 Données collectées

| Donnée | Source | Collecte | Usage |
|---|---|---|---|
| Charge, reps de chaque série | Saisie (préremplie) | Automatique | Estimation de force (1RM estimé) |
| RIR (répétitions en réserve) | Pastilles après série | Facultative | Calibrer l'effort réel |
| Repos réellement pris | Horodatage | Automatique | Repos idéal par exercice |
| Acceptation / modification / refus des suggestions | Interactions | Automatique | Tolérance à la progression, confiance |
| Substitutions, exercices ignorés | Interactions | Automatique | Préférences, matériel disponible |
| Jours et heures d'entraînement | Horodatage | Automatique | Rappels, fréquence réaliste |
| Durée réelle des séances | Horodatage | Automatique | Taille des séances proposées |
| Ressenti de séance (Facile/Correct/Dur) | Bilan | Facultative | Fatigue globale |
| Poids de corps | Réglage | Facultative | Exercices au poids du corps, contexte |

Aucune donnée de santé sensible, de localisation ou de contacts n'est collectée.

### 8.3 Estimateurs internes

- **Force par exercice :** 1RM estimé à partir de (charge, reps, RIR), lissé par un filtre de type Kalman qui produit une valeur et une incertitude ; l'incertitude diminue avec les séances.
- **Réponse à l'entraînement :** pente de progression par exercice, pour distinguer « progresse vite » et « plateau ».
- **Fatigue :** charge aiguë (7 jours) rapportée à la charge chronique (28 jours) par groupe musculaire, modulée par le ressenti et les échecs.
- **Profil d'adhérence :** jours et créneaux probables, durée de séance typique, fréquence réelle.
- **Profil de préférences :** score d'affinité par exercice (fait, substitué, ignoré), tolérance à la progression (taux d'acceptation des hausses).

### 8.4 Variables ajustées

| Variable | Règle de base | Personnalisation | Garde-fous |
|---|---|---|---|
| **Charge** | Double progression : haut de fourchette atteint au RIR cible, alors +1 pas | Taille du pas selon la pente de progression ; ajustement intra-séance selon RIR | Hausse ≤ 5 % par séance ; jamais de hausse après un échec |
| **Reps** | Fourchette du programme (ex. 6–8) | Décalage de fourchette en cas de plateau | Fourchette dans les bornes de l'objectif choisi |
| **Volume** (séries/muscle/semaine) | Démarre au volume minimal efficace selon le niveau | +1 série/semaine tant que performance et ressenti suivent | Plafond par niveau ; plafond utilisateur |
| **Fréquence** | Celle choisie à l'onboarding | Alignée sur la fréquence réelle observée sur 3 semaines | Toujours proposée, jamais appliquée seule |
| **RIR cible** | 2–3 en début de cycle, 1–2 en fin de cycle | Correction si le RIR déclaré est systématiquement biaisé (reps réalisées vs annoncées) | Pas de RIR 0 sur les exercices polyarticulaires lourds par défaut |
| **Repos** | Selon type d'exercice (90 s à 3 min) | Repos réellement pris + chute de perf entre séries | Bornes 45 s – 5 min |
| **Exercices** | Programme de base | Substitution apprise, variante en cas de plateau (3 séances sans progrès) | Même groupe musculaire, matériel disponible |
| **Allègement** | Toutes les 4–6 semaines | Anticipé si fatigue élevée + baisse de perf ; retardé si tout progresse | Annoncé une séance à l'avance, refusable |

### 8.5 Démarrage à froid

- Charges de départ tirées d'a priori par niveau/sexe déclaré facultatif/poids de corps, volontairement prudentes.
- Première séance de **calibration** : 1 à 2 séries par exercice avec RIR demandé, correction immédiate en séance.
- Après 3 séances, l'incertitude passe sous le seuil et les badges « calibrage » disparaissent.

### 8.6 Explicabilité et contrôle

- **Chaque valeur issue du modèle est marquée en bleu** `--coach` ; une valeur saisie ou figée par l'utilisateur est en blanc os.
- **« Pourquoi ? »** disponible partout (E9) : raison principale, données utilisées, confiance.
- **Trois niveaux d'autonomie** (réglage global, surchargeable par exercice) :
  - *Carnet* : aucune suggestion, l'app reprend la dernière performance.
  - *Coach* (défaut) : suggestions préremplies, un tap pour les modifier.
  - *Pilote* : ajustements de volume et d'allègement appliqués automatiquement, notifiés dans le journal.
- **Verrouillage** d'un exercice (charge figée), **réinitialisation** de l'apprentissage par exercice ou globale, **journal** consultable et **export** complet (JSON/CSV).
- **Les refus sont un signal**, pas une erreur : trois refus de hausse sur un exercice divisent le pas de progression par deux, et Helio le dit.

### 8.7 Où tourne le moteur

Entièrement sur l'appareil, dans un Web Worker, recalculé après chaque série (léger) et après chaque séance (complet). Le serveur ne reçoit que les événements bruts pour la sauvegarde ; il n'entraîne rien en v1.

---

## 9. Engagement

| Mécanique | Description | Pourquoi ça marche sans manipuler |
|---|---|---|
| **Rythme hebdomadaire** | Compte les semaines où l'objectif (ex. 3 séances) est atteint, pas les jours | Une absence ponctuelle ne détruit rien ; aligné sur la vraie physiologie |
| **Jokers** | 1 joker par mois, utilisé automatiquement ; les semaines d'allègement et de vacances déclarées ne cassent jamais le rythme | Supprime l'angoisse de perte qui pousse à abandonner après une rupture |
| **Rappels intelligents** | Envoyés 1 h avant le créneau habituel détecté, maximum 1 par jour ; après 2 rappels ignorés, fréquence divisée par deux | Utile plutôt qu'insistant ; l'app se fait discrète si on ne répond pas |
| **Micro-récompenses** | Tampon « RECORD » au bilan, vibration longue, son de disque qui tombe (désactivable) | Célèbre un vrai progrès mesuré, jamais une simple ouverture d'app |
| **Records multiples** | Record de charge, de reps à une charge, de 1RM estimé, de volume | Il y a presque toujours un progrès quelque part, même en période difficile |
| **Progression visible** | Courbe de 1RM estimé, mur des records, grille de rythme | Le progrès lent devient tangible |
| **Récap hebdo** | Le lundi, une carte : séances, records, ce que Helio ajuste | Boucle de réflexion courte, sans surcharge |
| **Jalons** | « 10e séance », « 1 an avec Helio », « 100 kg au squat » | Marqueurs symboliques, rares, donc précieux |
| **Reprise en douceur** | Écran E14 après une absence | Le retour est accueilli, pas jugé |

**Interdits :** compteur de jours manqués, notifications culpabilisantes (« Tu nous manques… »), badges pour simple ouverture, classements publics en v1.

---

## 10. Réglages

| Groupe | Réglage | Valeurs | Impact sur l'expérience |
|---|---|---|---|
| **Coach** | Niveau d'autonomie | Carnet · Coach · Pilote | Détermine si les valeurs sont suggérées, préremplies ou appliquées |
| | Agressivité de progression | Prudente · Standard · Ambitieuse | Taille des pas de charge et rythme de hausse du volume |
| | Demander le RIR | Toujours · Exercices principaux · Jamais | Précision du modèle contre nombre de taps |
| | Allègements | Automatiques · Proposés · Jamais | Gestion de la fatigue |
| | Journal d'apprentissage / Réinitialiser | — | Transparence et droit à l'erreur du modèle |
| **Séance** | Repos par défaut | Auto (appris) · Durée fixe | Minuteur |
| | Passage auto à la série suivante | Oui · Non | Un tap de moins par série |
| | Échauffement automatique | Oui · Non | Génère des séries de montée en charge |
| | Écran toujours allumé | Oui · Non | Wake Lock pendant la séance |
| **Matériel** | Unité | kg · lb | Toutes les valeurs et pas |
| | Barres et disques disponibles | Inventaire | Calculateur de disques, pas de charge réalisables |
| | Pas minimal par type | Barre, haltères, machine | Arrondi des suggestions |
| **Retours** | Sons | Oui · Non · Seulement fin de repos | Feedback sonore |
| | Vibrations | Oui · Non | Haptique (Android) |
| **Notifications** | Rappels de séance | Intelligents · Heure fixe · Désactivés | Fréquence et moment des rappels |
| | Fin de repos en arrière-plan | Oui · Non | Push planifié quand l'app n'est pas au premier plan |
| | Récap hebdomadaire | Oui · Non | Message du lundi |
| **Engagement** | Objectif hebdomadaire | 1 à 6 séances | Base du rythme |
| | Célébrations | Complètes · Discrètes | Intensité des récompenses |
| **Affichage** | Thème | Sombre (défaut) · Plein soleil · Système | Lisibilité selon l'éclairage |
| | Taille des chiffres | Standard · Grande · Énorme | Lecture à distance |
| | Main dominante | Droite · Gauche | Position des boutons ± et du menu |
| | Réduire les animations | Oui · Non | Suit `prefers-reduced-motion` par défaut |
| **Données** | Compte et sauvegarde | Local seul · Synchronisé | Active le backend |
| | Export | JSON · CSV | Portabilité |
| | Supprimer toutes les données | — | Effacement local et serveur |

---

## 11. Données, vie privée, accessibilité

- **Local-first et sans compte par défaut** : l'app est complète sans inscription ; le compte n'ajoute que la sauvegarde et la sync.
- **RGPD** : données minimales, export et suppression en un écran, aucun traceur publicitaire, mesure d'audience anonyme et agrégée.
- **Accessibilité** : contraste ≥ 7:1 pour les chiffres et textes principaux, cibles ≥ 56 px en séance (≥ 44 px ailleurs), focus visible, libellés ARIA sur les steppers (« Charge, 100 kilogrammes, augmenter de 2,5 »), annonces vocales des fins de repos via région live, respect de `prefers-reduced-motion` et du zoom système.
- **Robustesse** : écriture locale transactionnelle à chaque série (aucune perte si l'app est tuée), reprise de séance à l'identique au redémarrage.

---

## 12. Indicateurs de succès

| Indicateur | Cible v1 | Pourquoi |
|---|---|---|
| Temps médian de saisie d'une série | < 2 s | Mesure directe du principe « un tap par série » |
| Séries validées sans modification | > 75 % | Qualité des suggestions |
| Taux d'acceptation des hausses de charge | 60–85 % | Trop bas : modèle trop agressif ; trop haut : trop prudent |
| Rétention semaine 4 | > 40 % | Engagement réel |
| Retour après une absence de 14 jours ou plus | > 30 % | Efficacité de la reprise sans culpabilité |
| Taux d'installation (PWA) | > 50 % des utilisateurs actifs | Condition des notifications et de la persistance |

---

## 13. Hors périmètre v1 et questions ouvertes

**Hors périmètre v1 :** social et classements, cardio et course, nutrition, vidéos de technique, montres connectées (l'API Web Bluetooth étant limitée sur iOS), coach humain.

**Questions ouvertes :**
- Faut-il une version « plein soleil » claire complète, ou un simple renforcement de contraste suffit-il ? À tester en salle.
- Les a priori de démarrage à froid doivent-ils être affinés par des données agrégées anonymes (v2, consentement explicite) ?
- Monétisation : gratuit complet en local, abonnement pour la sync et les analyses avancées ?

---

## 14. Skills utilisées

| Skill | Usage dans ce livrable |
|---|---|
| `product-skills:ui-design-system` | Structuration des jetons (couleurs, typo, espacements), vérification des contrastes WCAG et des tailles de cibles tactiles pour la direction « Fonte & Craie » |
| `superpowers:using-git-worktrees` (via l'outil worktree) | Isolation du travail dans une branche dédiée |

**Skills recommandées pour la suite :** `product-skills:ux-researcher-designer` (tests d'utilisabilité en salle réelle), `product-skills:experiment-designer` (A/B tests sur les rappels et le niveau d'autonomie par défaut), `product-skills:product-analytics` (instrumentation des indicateurs de la section 12), `engineering-skills:senior-frontend` (implémentation SvelteKit).
