# 06 — Architecture technique

> Fait autorité sur : les choix techniques. High-level : pas de code d'implémentation.
> Découpage en lots de développement : [PLAN-DEV.md](../PLAN-DEV.md).

## Contraintes structurantes

| Contrainte | Conséquence |
|---|---|
| Un seul utilisateur, aucune contrainte commerciale | Pas de comptes, pas de multi-tenant, pas d'analytique, pas de conformité de store |
| Hébergement **statique, sans serveur Python** (Vercel, Hetzner…) | PWA entièrement statique ; **aucun backend** |
| Internet généralement disponible | Web Speech (en ligne) acceptable ; le hors ligne reste assuré pour tout le reste, sans effort particulier, grâce au stockage local |
| Micro et service worker | HTTPS obligatoire (fourni par les deux hébergeurs) |
| Développement par agents | Modules aux frontières nettes, contrats TypeScript figés tôt, tests automatisables sans appareil |

## Vue d'ensemble

```
┌─────────────────────────── PWA (statique) ────────────────────────────┐
│  UI SvelteKit (SPA)                                                    │
│    │ ▲ requêtes réactives                                              │
│    ▼ │                                                                 │
│  Journal d'événements — IndexedDB (Dexie)  ──▶  vues dérivées          │
│    │                                                                   │
│    ├─▶ Worker « Coach »    : suggestions + explications                │
│    ├─▶ Module Voix         : VoiceEngine ─▶ Lexique ─▶ Compteur ─▶ Phases│
│    │        moteurs : WebSpeechEngine | VoskEngine (modèle à la demande)│
│    └─▶ Module Appareil     : posture, maintien de l'écran, sons, vibration│
│  Service worker : précache de l'app, cache du modèle vocal             │
└────────────────────────────────────────────────────────────────────────┘
```

## Stack

| Couche | Choix | Justification (une phrase) |
|---|---|---|
| Framework | **SvelteKit + Svelte 5**, `adapter-static`, mode SPA | Runtime minimal, réactivité fine : compteur et minuteurs fluides |
| Langage | **TypeScript** strict | Unités et états de séance typés ; contrats clairs entre agents |
| Stockage | **IndexedDB via Dexie.js** (`liveQuery`) | Requêtes réactives, fiable sur Chrome Android |
| Données | **Journal d'événements append-only** + vues dérivées | Coach rejouable, corrections tracées, aucune perte en cours de séance |
| Coach | TypeScript pur dans un **Web Worker** | Déterministe, testable sans interface, ne bloque jamais l'UI |
| Voix | Module en couches (moteur → lexique → compteur → phases) | Le moteur se remplace sans toucher au reste |
| Moteur vocal (défaut) | **Vosk** en WebAssembly (`vosk-browser`), grammaire fermée, modèle `vosk-model-small-fr` auto-hébergé, téléchargé une fois et mis en cache | Vocabulaire réellement restreint, hors ligne, aucune relance donc aucun bip |
| Moteur vocal (repli) | **Web Speech** (`fr-FR`, une phrase par écoute) | Éprouvé dans MealPrep, disponible avant le téléchargement du modèle |
| PWA | `@vite-pwa/sveltekit` (Workbox), manifest, raccourci « Démarrer la séance » | Installation, précache, mises à jour maîtrisées |
| Polices | Auto-hébergées (WOFF2 latin), précachées | Rendu identique partout |
| Graphiques | SVG écrits à la main | Trois types de courbes, aucune dépendance |
| Tests | **Vitest** (lexique, compteur, coach, vues) ; **Playwright** avec un faux `SpeechRecognition` injecté (parcours de séance vocale de bout en bout) | Tout se vérifie sans téléphone ; le téléphone sert à la recette finale |
| Qualité | ESLint, Prettier, `svelte-check`, CI GitHub Actions (si dépôt distant) | Garde-fous identiques pour tous les agents |

## Organisation du code

```
src/
  lib/
    domain/        types, unités, événements (contrats partagés, figés au lot 1)
    db/            Dexie, journal, vues dérivées
    catalog/       exercices (JSON), matériel, chaînes de variantes
    coach/         estimators/ (modèle bayésien, ml/MODELE.md), decisions/, explain/, worker
    voice/         engines/ (webspeech, vosk, fake), lexicon, counter, phases, controller
    device/        posture, wakelock, audio, haptics
    ui/            composants du design system, tokens.css (thèmes), motion.ts (withTransition),
                   theme.ts (Sombre · Clair · Système), strings.fr.ts (textes L-xx)
  routes/          écrans (S01…S26, S07P)
tests/
  unit/            vitest (fixtures de transcriptions, scénarios coach)
  e2e/             playwright (faux moteur vocal)
```

## Données

| Événement | Contenu clé |
|---|---|
| `SessionStarted` / `SessionEnded` / `SessionAbandoned` | Plan, forme du jour |
| `SetLogged` | Exercice, mode, charge, reps ou durée, réserve, tempo ou variante, canal (tap, voix comptée, voix annoncée) |
| `SetCorrected` | Série d'origine, nouvelles valeurs, canal |
| `RestEnded` | Durée réelle |
| `SuggestionShown` / `SuggestionResolved` | Valeurs, version du moteur, accepté / modifié / refusé |
| `ExerciseSwapped` / `ExerciseSkipped` | Motif, alternative |
| `CautionReported` | Zone |
| `EquipmentChanged` | Nouvel inventaire |
| `SettingChanged` | Clé, valeur |

Écriture transactionnelle à chaque série. Les vues (records, estimations, volume par muscle, rythme) sont recalculées de façon incrémentale et entièrement reconstructibles depuis le journal.

## Sauvegarde

| Niveau | Mécanisme |
|---|---|
| Unique | Export et import d'un fichier JSON (journal complet) depuis les réglages, via le partage Android ou un téléchargement ; rappel d'export mensuel. Aucun serveur. |

## Hébergement

| Élément | Vercel | Hetzner |
|---|---|---|
| PWA | Déploiement statique | Caddy (HTTPS automatique) servant le dossier `build/` |
| Modèle Vosk | Fichier statique ; vérifier la limite de taille par fichier, sinon le découper | Fichier statique |

**En-têtes** : `no-cache` sur `service-worker.js` et `index.html` ; cache immuable sur les fichiers versionnés ; `Permissions-Policy: microphone=(self)` ; CSP stricte.

## Budgets

| Mesure | Cible |
|---|---|
| JavaScript initial (compressé) | 150 Ko ou moins (hors modèle vocal) |
| Interactif au lancement | Moins de 1,5 s (PWA installée) |
| Latence d'interaction | Moins de 100 ms |
| Mise à jour du compteur après un résultat vocal | Moins de 16 ms (une image) |
| Recalcul léger du coach | Moins de 20 ms |
