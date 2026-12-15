# 06 — Architecture technique

> Fait autorité sur : les choix techniques. Reste volontairement high-level : pas de code d'implémentation.

## Contraintes structurantes

| Contrainte | Conséquence |
|---|---|
| Salles en sous-sol, réseau absent | Local-first : la base de l'appareil est la source de vérité |
| Capteurs Android (Health Connect, géorepérage, notification persistante) inaccessibles au web | Un seul code web, empaqueté dans une **coque Android** pour ces capacités |
| **Hébergement sans serveur Python** (Vercel, Hetzner ou équivalent) | Front statique ; backend facultatif en **TypeScript**, sans état, portable |
| Téléphones milieu de gamme | Budget JavaScript strict, rendu sans à-coups pendant les minuteurs |
| Vie privée | Calculs sur l'appareil ; le serveur ne voit que ce qui est synchronisé |

## Vue d'ensemble

```
┌────────────────────────── Appareil ──────────────────────────┐
│  UI SvelteKit (SPA statique)                                  │
│    │  ▲ requêtes réactives                                    │
│    ▼  │                                                       │
│  Journal d'événements (IndexedDB / Dexie)                     │
│    │                                                          │
│    ├─▶ Web Worker « Coach » ─▶ suggestions + explications      │
│    ├─▶ Module Voix (reconnaissance, grammaire, synthèse)      │
│    └─▶ SensorHub (mouvement, BLE, position, NFC, plateforme)  │
│  Service worker : précache, file de synchronisation, push     │
│  Coque Android (facultative) : Health Connect, géorepérage,   │
│    notification persistante, boutons média, voix native      │
└───────────────┬───────────────────────────────────────────────┘
                │ HTTPS (facultatif)
┌───────────────▼─────────── Backend TypeScript (facultatif) ──┐
│  API Hono : comptes, synchronisation, abonnements push        │
│  Tâches différées : push de fin de repos, rappels             │
│  Postgres : événements synchronisés                           │
└───────────────────────────────────────────────────────────────┘
```

## Stack

| Couche | Choix | Justification (une phrase) |
|---|---|---|
| Framework UI | **SvelteKit + Svelte 5**, `adapter-static` en mode SPA | Runtime minimal et réactivité fine : minuteurs et animations fluides sur un téléphone d'entrée de gamme |
| Langage | **TypeScript** strict, partout (front, moteur, backend) | Un seul langage ; les unités (kg, lb, réserve) sont typées, car une erreur d'unité peut coûter une blessure |
| Stockage local | **IndexedDB via Dexie.js** (`liveQuery`) | Disponible partout, y compris Safari et la WebView Android, avec des requêtes réactives |
| Modèle de données | **Journal d'événements append-only** | Synchronisation sans conflit, historique du coach rejouable, corrections tracées |
| Moteur | TypeScript pur dans un **Web Worker** | Hors ligne, déterministe, sans bloquer l'interface |
| PWA | `@vite-pwa/sveltekit` (Workbox) : précache versionné, Background Sync, manifest, raccourcis | Mise à jour maîtrisée et file d'envoi rejouée au retour du réseau |
| Polices | **Auto-hébergées**, sous-ensembles WOFF2 (latin), précachées | Rendu identique hors ligne ; la v0.1 dépendait de Google Fonts |
| Coque Android | **Capacitor**, même build que la PWA | Accès aux API natives sans réécrire l'interface |
| Graphiques | SVG écrits à la main | Trois types de graphiques seulement ; aucune bibliothèque ne se justifie |
| Backend | **Hono** (TypeScript), sans état | Même code déployable en fonctions Vercel ou en service Node/Bun sur un serveur Hetzner |
| Base serveur | **Postgres** (géré, ou auto-hébergé sur Hetzner) | Standard, portable, adapté à un journal d'événements |
| Authentification | Clés d'accès (passkeys) + lien magique par e-mail, via une bibliothèque d'authentification TypeScript auto-hébergée | Aucun mot de passe à retenir, aucune dépendance à un fournisseur d'identité |
| Push web | Standard Web Push (VAPID) | Seul canal d'arrière-plan disponible sur le web |
| Tests | Vitest (moteur, grammaire), Playwright (parcours, mode avion), banc vocal (corpus audio rejoué), scénarios de coach rejoués | Chaque module a sa preuve |

## Web d'abord, coque Android ensuite

**Un seul code.** La coque Capacitor charge le même build statique. Une interface `Platform` expose les capacités disponibles ; l'interface s'adapte à ce qu'elle trouve, jamais au nom de la plateforme.

| Capacité | Implémentation web | Implémentation coque |
|---|---|---|
| Reconnaissance vocale | Web Speech | `SpeechRecognizer` natif, hors ligne |
| Synthèse vocale + baisse de la musique | `speechSynthesis` | TTS natif + focus audio transitoire |
| Notifications de séance | Web Push (fin de repos) | Notification persistante de service de premier plan + notifications ponctuelles |
| Lieux | Position au premier plan | Géorepérage système |
| Données de santé | — | Health Connect (lecture et écriture) |
| Ceinture cardio | Web Bluetooth | Bluetooth natif (reconnexion automatique) |
| Boutons d'écouteurs | Media Session (partiel) | Récepteur de boutons média |

**Distribution :** PWA par URL (toutes plateformes) ; coque Android via Google Play. La coque embarque les fichiers web : elle fonctionne hors ligne dès l'installation ; ses mises à jour suivent les versions publiées.

## Données

### Événements principaux

| Événement | Contenu clé |
|---|---|
| `SessionStarted` / `SessionEnded` / `SessionAbandoned` | Lieu, plan, forme du jour confirmée |
| `SetLogged` | Exercice, mode, charge, reps ou durée, réserve, canal (tap, voix, auto) |
| `SetCorrected` | Référence à la série d'origine, nouvelles valeurs |
| `RestEnded` | Durée réelle, FC de fin si disponible |
| `SuggestionShown` / `SuggestionResolved` | Valeurs, version du moteur, accepté / modifié / refusé |
| `ExerciseSwapped` / `ExerciseSkipped` | Motif, alternative choisie |
| `CautionReported` | Zone, source (feuille ou note dictée) |
| `ReadinessComputed` | Sources utilisées, proposition, choix final |
| `PlaceDetected` | Lieu, méthode (position, NFC, manuel) |
| `SettingChanged` | Clé, valeur |

- Les événements sont **immuables** ; une correction est un nouvel événement.
- Des **vues matérialisées** locales (records, 1RM, volume par muscle) sont recalculées de façon incrémentale.
- Écriture **transactionnelle à chaque série** : aucune perte si l'app est tuée en pleine séance.

### Synchronisation (facultative)

- Sans compte : tout reste sur l'appareil ; export et import manuels (JSON).
- Avec compte : envoi des événements par lots, horodatage logique par appareil, fusion par union ; les vues sont recalculées localement après réception.
- Aucune donnée brute de capteur n'est synchronisée (voir [capteurs](05-capteurs.md#critères-dacceptation)).

## Notifications

| Cas | Web | Coque |
|---|---|---|
| Fin de repos, app en arrière-plan | Le client demande au backend un push différé (délai = repos restant) ; le backend l'envoie à l'heure prévue ; annulation si le repos est modifié | Notification locale programmée, exacte à la seconde |
| Rappels de séance | Tâche planifiée côté backend, aux créneaux habituels appris | Notification locale planifiée sur l'appareil |
| Récapitulatif hebdomadaire | Tâche planifiée côté backend | Notification locale |

**Push différé selon l'hébergement :**

| Hébergement | Mécanisme |
|---|---|
| **Vercel** | Fonction qui dépose un message avec délai dans une file gérée (service de file HTTP à délai) ; la file rappelle une fonction d'envoi à l'échéance ; tâches planifiées par le cron de la plateforme |
| **Hetzner** | Service Hono sur Node ou Bun, planificateur en mémoire adossé à une table Postgres pour survivre aux redémarrages ; tâches planifiées par le système |

Sans backend, la PWA fonctionne pleinement ; seules la fin de repos en arrière-plan et les rappels nécessitent la coque Android ou le backend.

## Hébergement

| Élément | Vercel | Hetzner |
|---|---|---|
| Front (fichiers statiques) | CDN de la plateforme | Caddy ou Nginx, avec un CDN devant si nécessaire |
| API | Fonctions (Node) | Service Node ou Bun derrière Caddy |
| Base | Postgres géré | Postgres auto-hébergé, sauvegardes quotidiennes chiffrées |
| Coût de départ | Nul à faible | Un petit serveur |

**En-têtes obligatoires :** `Cache-Control: no-cache` sur `service-worker.js` et `index.html` ; cache immuable sur les fichiers versionnés ; en-tête `Permissions-Policy` limitant micro, Bluetooth et capteurs à l'origine de l'app ; politique CSP stricte.

## Budgets de performance

| Mesure | Cible |
|---|---|
| JavaScript initial (compressé) | 120 Ko ou moins |
| Interactif sur un téléphone milieu de gamme en 4G | Moins de 2 s ; moins de 1 s au second lancement |
| Latence d'interaction (INP) | Moins de 100 ms |
| Recalcul léger du coach | Moins de 20 ms |
| Animation des minuteurs | 60 images/s sans perte |

## Sécurité et confidentialité

- Données chiffrées en transit ; isolation par utilisateur au niveau des lignes de la base.
- Aucun traceur tiers ; mesure d'audience anonyme et agrégée, hébergée avec l'app.
- Suppression de compte : effacement serveur sous 24 h, effacement local immédiat.
