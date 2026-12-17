# Lot L8 — Notifications Android

> 17/12/2026. **État actuel : rien n'existe.** Il y a seulement un interrupteur « Rappels » dans Réglages › Engagement (`engagement.reminders`), qu'aucun code n'utilise.
> **Cadre fixé par la spec :**
> - notifications facultatives, locales, sans serveur (`spec/05-appareil.md`) ;
> - rappels **désactivés par défaut**, au plus un par jour, à l'heure habituelle apprise (`spec/07-engagement-reglages.md`) ;
> - rien pendant une absence (`spec/02-parcours.md`) ;
> - pas de Web Push, ni de notification persistante sur l'écran verrouillé (`SPEC.md` hors périmètre) ;
> - jamais de culpabilisation.

## 1. Ce que permet une PWA Android sans serveur

| Besoin | Moyen | Fiabilité |
|---|---|---|
| Notifier pendant que l'app est ouverte ou en arrière-plan | `registration.showNotification()` | Bonne. Le minuteur de la page est seulement aligné à la seconde pendant les 5 premières minutes en arrière-plan. |
| Ouvrir l'app au tap sur la notification | Événement `notificationclick` dans le service worker | Bonne |
| Notifier quand l'app est fermée (rappel du jour) | **Periodic Background Sync** (Chrome Android, app installée) : le service worker est réveillé selon le rythme choisi par Chrome, au mieux quelques fois par jour | **Approximative.** L'heure exacte n'est pas garantie : le rappel part dans une fenêtre autour de l'heure habituelle, ou pas du tout ce jour-là. À dire honnêtement dans les Réglages. |
| Programmer une heure précise sans serveur | Notification Triggers | **Abandonné par Chrome.** Indisponible. |

## 2. Les notifications retenues

Le texte est **mot pour mot**. Titre de 40 caractères au plus, texte de 80 au plus, tutoiement, pas de point d'exclamation, pas de compte de jours.

| # | Moment | Condition | Titre | Texte | Tap |
|---|---|---|---|---|---|
| N1 | **Fin du repos, app en arrière-plan** (Sam a ouvert sa musique) | Séance active, repos terminé, `document.visibilityState === 'hidden'`, réglage « Pendant la séance » actif | `Repos terminé` | `Série {n} sur {N} · {exercice} · {valeur}` (ex. « Série 2 sur 3 · Développé couché · 16 kg × 10 ») | Revient à la séance |
| N2 | **Séance laissée en arrière-plan** | Séance active, app cachée depuis 15 min, **une seule fois par séance**, même réglage | `Séance en pause` | `{séance} · tout est gardé, reprends quand tu veux.` | Revient à la séance |
| N3a | **Rappel du jour**, avec un changement du coach | Réglage « Rappels » actif, jour prévu, aucune séance aujourd'hui, dans la fenêtre de l'heure habituelle, avant 22 h | `{séance} · {durée} min` (ex. « Corps entier A · 44 min ») | `{changement du jour}.` (la ligne déjà calculée pour Aujourd'hui, ex. « Plus lourd : Squat gobelet, +2 kg. ») | Ouvre Aujourd'hui |
| N3b | Rappel du jour, sans changement | idem | idem | `La séance est prête quand tu veux.` | Ouvre Aujourd'hui |
| N3c | Rappel du jour, allègement proposé | idem | idem | `Semaine plus légère proposée : moins de séries.` | Ouvre Aujourd'hui |

**Règles du rappel du jour (N3) :**
- **Une seule par jour** (étiquette `reminder`).
- **Fenêtre :** de l'heure habituelle −30 min à l'heure habituelle +2 h. En dehors, rien ce jour-là.
- **Jamais entre 22 h et 7 h.**
- **Heure habituelle :** `typicalHour` (`src/lib/coach/estimators/habits.ts`), sinon 18 h 30 par défaut.
- **Pause automatique :** après **3 rappels de suite sans séance le même jour**, les rappels se mettent en pause jusqu'à la prochaine séance. Pas de relance, pas de « tu nous manques ».
- **Absence :** pas de rappel pendant une pause déclarée, ni au-delà de 10 jours sans séance (c'est alors l'écran Reprise qui accueille).

**Écartées, et pourquoi :**
- relance après une absence ou série de jours : culpabilisant, et interdit par la spec ;
- records, encouragements, motivation : Sam est déjà dans l'app à ce moment-là, et il a fui les applis bavardes ;
- récapitulatif hebdomadaire et rappel d'export : la carte d'Aujourd'hui suffit ;
- notification persistante de séance : hors périmètre ;
- Web Push : demande un serveur.

## 3. Autorisation et réglages

- **On ne demande jamais l'autorisation au lancement.** On la demande seulement quand Sam active un des deux réglages (Android 13 et plus l'exigent), après une feuille d'explication.
- **Réglages › Engagement › « Rappels »** (existant, désactivé par défaut). Sous-ligne :
  - `Vers {18 h 30} les jours prévus · au plus 1 par jour` ;
  - sans heure apprise : `Vers 18 h 30 (ajusté après quelques séances) · au plus 1 par jour` ;
  - en pause : `En pause jusqu'à ta prochaine séance.` ;
  - Periodic Background Sync indisponible : `Les rappels demandent Helio installé sur l'écran d'accueil.` (interrupteur désactivé).
- **Réglages › Séance › « Prévenir en arrière-plan »** (nouveau, désactivé par défaut). Sous-ligne : `Fin du repos et séance en pause, si tu changes d'appli.`
- **Feuille d'explication avant l'autorisation** (un composant `Sheet`) :
  - **Rappels :** titre `Autoriser les notifications ?`, texte `Au plus un rappel par jour, vers {18 h 30}, les jours prévus. Jamais la nuit.` ;
  - **Séance :** même titre, texte `Helio te prévient à la fin du repos si tu changes d'appli.` ;
  - **boutons :** `Autoriser` (action principale) et `Plus tard`.
- **Autorisation refusée :** l'interrupteur revient sur Non, avec le toast `Notifications bloquées. Réactive-les dans Android › Applis › Helio › Notifications.`

## 4. Spécification technique (§L8 : Sonnet, `rv/l8-notifs`, worktree `rv-l8`, ports e2e 4284 et bench 4294)

**Fichiers possédés :**
- `src/lib/notify/` (nouveau) ;
- `src/lib/pwa/sw.ts` ;
- `src/lib/settings/definitions.ts` (ajouts) et la page `src/routes/reglages/` (les deux sous-lignes et la feuille) ;
- `src/lib/ui/strings.fr.ts` (nouveaux textes) ;
- le point d'accroche dans la séance (`src/routes/seance/posee/live.svelte.ts` ou `src/lib/session/`, au minimum) ;
- `src/lib/domain/ext-l8.ts` si un type de réglage manque (le domaine est figé) ;
- les tests associés.

1. **Module pur `src/lib/notify/policy.ts`**, testé :
   - `reminderDecision({ now, typicalHour, plannedToday, sessionToday, lastShownDay, ignoredStreak, paused, daysSinceLastSession })` renvoie `{ show: boolean; reason }` ;
   - `reminderText(view)` renvoie `{ title, body }` (variantes N3a, N3b, N3c) ;
   - `restText(...)` (N1) et `pausedText(...)` (N2) ;
   - les cas : fenêtre, nuit, 1 par jour, pause après 3 ignorés, absence de plus de 10 jours, jour non prévu.
2. **Affichage** (`show.ts`) : `registration.showNotification(title, { body, tag, icon: '/icons/icon-192.png', badge, data: { url }, renotify })`, avec l'étiquette `rest`, `paused` ou `reminder`. Une notification `rest` est fermée dès que la page redevient visible.
3. **Service worker** :
   - `notificationclick` : met au premier plan un client ouvert et le navigue vers `data.url`, sinon `clients.openWindow(data.url)` ;
   - `periodicsync` (étiquette `helio-reminder`) : lit un **plan de rappel** préparé par la page, appelle la même logique de décision, affiche et note `shownAt`.
   - Le service worker n'importe **ni Dexie ni le coach** : il lit seulement le plan.
4. **Plan de rappel** (page vers service worker) :
   - **Contenu :** à chaque ouverture de l'app, fin de séance ou changement de réglage, la page écrit un petit objet dans un store IndexedDB dédié (`helio-notify`, une clé) : `{ days: [{ day: 'YYYY-MM-DD', minutes, title, body }] pour les 7 prochains jours prévus, lastSessionDay, ignoredStreak, paused, enabled }`.
   - **Série de rappels ignorés :** elle est recalculée par la page, à partir de `shownAt` et des séances.
5. **Enregistrement** :
   - si les rappels sont actifs et l'autorisation accordée, `registration.periodicSync.register('helio-reminder', { minInterval: 6 * 3600 * 1000 })` ;
   - on désinscrit quand on désactive ;
   - `periodicSync` absent : sous-ligne « installé », interrupteur désactivé.
6. **N1 et N2 dans la séance** :
   - **N1 :** au passage en arrière-plan pendant un repos, programmer N1 à l'heure absolue de fin de repos.
   - **N2 :** programmer N2 à 15 min, une seule fois par séance.
   - **Retour au premier plan :** tout annuler, et fermer les notifications `rest` et `paused`.
   - **Garde-fous :** rien si le réglage est inactif, si l'autorisation n'est pas accordée ou si la page est visible.
7. **Réglages et feuille d'explication** (§3), et les textes dans `strings.fr.ts`. Sous-ligne des Rappels avec l'heure au format « 18 h 30 ».
8. **Tests :**
   - unitaires de la politique et des textes (longueurs maximales, pluriels, apostrophes `’`) ;
   - e2e avec `Notification` et `periodicSync` simulés par un script d'initialisation :
     - activer les Rappels ouvre la feuille, puis « Autoriser » laisse l'interrupteur sur Oui et enregistre le `periodicSync` ;
     - « Plus tard » remet l'interrupteur sur Non ;
     - un refus produit le toast ;
     - pendant une séance avec la page cachée (simuler `visibilityState`), la fin du repos appelle `showNotification` avec le bon titre et le bon texte.

**Acceptation :**
- check, lint, unitaires, e2e complets ;
- banc `--only S19` ;
- une capture de la feuille d'explication.
- **À vérifier sur le téléphone en recette :** la réception de N1, l'ouverture au tap, et le moment réel où le rappel du jour arrive.
