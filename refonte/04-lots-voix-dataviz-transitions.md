# Lots consolidés : voix, data-visualisation, transitions

> Passe critique du pilote (17/12/2026) sur `refonte/investigations/voix.md`, `dataviz.md` et `transitions.md`.
> Chaque idée est classée **gardée**, **resserrée** ou **écartée**, selon quatre critères :
> - la situation de Sam : essoufflé, à 1,5 m, mains moites ;
> - la vision v4 (`refonte/01-vision.md`) ;
> - l'ergonomie générale de l'app ;
> - le refus de toute UI ajoutée « pour le principe ».
>
> Les règles communes de `refonte/03-plan-correctifs.md` §0 s'appliquent à chaque lot.

## 0. Réponse : un simple calibrage ne règle-t-il pas 90 % des faux « stop » ?

**Non, pas 90 %.** Le calibrage règle bien les problèmes de **niveau** : voix trop faible à 1,5 m, bruit de fond constant. Le test de la voix le fait déjà en partie (L-27 « Difficile ici. Rapproche le téléphone. »). Mais le faux « stop » est d'abord un problème de **logique**, et pas de niveau :
- **Le « stop » est accepté à tout moment dès 1 rep comptée** (`phases.ts:116`), y compris 40 s plus tard. Une télé qui dit « stop » pendant une pause valide la série. Aucun seuil d'énergie ne distingue une télé à 3 m d'une voix à 1,5 m quand elles ont le même niveau.
- **La musique change d'une séance à l'autre** (une fois sur deux d'après le persona) : un calibrage fait une fois est périmé à la séance suivante.
- **La grammaire fermée plaque n'importe quel bruit sur un mot.** Seule la confiance par mot permet de rejeter un mot douteux, et ses seuils se calibrent sur des journaux réels.

**Ce qui règle la plus grande part du problème, pour 20 lignes de code et sans réglage :**
- une **garde de fraîcheur** : un « stop » n'est accepté que si une rep a été comptée il y a moins de 8 s ;
- un **temps mort de 800 ms** après chaque mot-clé.

Le calibrage devient ensuite utile pour **fixer le seuil de confiance**. On l'ajoutera quand les journaux de la recette l'auront chiffré, et pas avant.

## 1. Verdicts

### Voix (`investigations/voix.md`)

| Idée | Verdict | Raison |
|---|---|---|
| A1 « stop » robuste | **Resserrée** | Garder la fenêtre de fraîcheur (8 s) et le temps mort (800 ms). **Écarter** la confirmation sur deux partiels, qui coûte de la latence au cas normal (V3 vise moins de 1 s), et la règle spéciale du « top », qui est de la complexité sans preuve. |
| A2 mesure embarquée | **Resserrée** | Un résumé par série dans le journal vocal existant suffit : reps comptées à la voix, comblées, ignorées, total final, horodatages. **Pas** de page « statistiques » dans le test de la voix : on exporte, et le pilote analyse. |
| A3 retour de ce qui est compris | **Resserrée** | À 1,5 m, une ligne de transcription en petit texte est illisible, et une jauge de niveau fait doublon avec `MicIndicator`. Ne garder qu'un **signal visible de loin** : le nombre rejeté s'affiche 1 s à côté du compteur (« 14 ? »), en grand. Le son « pas compris » ne sonne plus sur un souffle. |
| A4 confiance par mot | **Gardée en observation seule** | On enregistre la confiance dans le journal, sans changer aucun comportement. Les seuils viendront après la recette. |
| A5 coach parlé | **Resserrée** | Une seule annonce, en fin de repos : exercice (s'il change), charge, reps, et « Dernière série » en tête de la dernière. **Écarter** « 14. Bien. », les formulations tournantes et les encouragements : Sam a fui les applis bavardes. Choisir automatiquement la meilleure voix française locale, et couper la parole au premier tap. |
| A6 grammaire dynamique | **Reportée** | À décider avec les mesures de la recette. |
| A7 réglage AGC / réduction de bruit | **Reportée** | Pas d'interface. On décide le défaut après la recette, à partir du journal. |
| A8 reprise après un trou de comptage | **Gardée** | 2 nombres consécutifs cohérents permettent de recaler le compteur. C'est le vrai problème de V1 (le compteur se bloque sans rien dire). |
| A9 énergie | **Reportée** | Mesurer avant. |
| A10 « répète » | **Écartée** | Zèle. L'écran montre déjà la série suivante. |

### Data-visualisation (`investigations/dataviz.md`)

| Idée | Verdict | Raison |
|---|---|---|
| A historique complet | **Resserrée** | Lever le plafond de 12 points dans les vues détaillées, avec des graduations mensuelles sur l'axe X au-delà de 10 semaines. **Écarter** la décimation LTTB : à 3 séances par semaine, une année fait 150 points, et une polyligne les porte sans peine. |
| B annotations | **Resserrée** | Bande d'allègement (étiquette « ALLÈGEMENT », jamais « DELOAD ») et coupure de ligne sur une pause de plus de 14 jours, **toujours affichées**, sans puce « Repères » à activer. Tous les records en losange. Les décisions du coach vont **seulement dans la bulle**, sans repère sur la courbe (bruit). |
| C petits graphiques « force par muscle » | **Écartée** | Un indice qui mélange charges, reps au poids du corps et maintiens donne un chiffre trompeur, pour un effort L. On le remplace par H. |
| D zoom, brosse, comparaison | **Écartée** | Des gestes fins sur téléphone et une UI de plus. Les puces de période suffisent. |
| E régularité sur 26 semaines | **Gardée**, dans la vue détaillée seulement | La carte garde ses 8 semaines. Une semaine à 0 est encadrée (et non réduite à un moignon de 2 px), et l'allègement est hachuré. |
| F calendrier avec densité, vue année | **Écartée** | Les séances ont presque toutes la même taille, donc la densité n'apprend rien. On garde seulement un **losange** dans les cases record, comme forme en plus de la couleur. |
| G justesse du coach dans le temps | **Gardée**, dans la vue détaillée du coach | On corrige aussi la légende cachée au lecteur d'écran (`SegmentBar` : `aria-hidden`). |
| H « ça progresse / ça stagne » | **Gardée** et promue | Elle répond à la vraie question (quel exercice stagne ?) avec les données existantes. Elle se place dans la vue détaillée de la progression. |
| I frise des records | **Écartée** | Fait doublon avec les losanges. |
| J volume hebdomadaire par muscle | **Gardée** en exploration | Toucher un muscle dans la vue détaillée de l'équilibre montre ses semaines et la zone cible. |
| K tableau et états vides | **Resserrée** | « Voir en tableau » sur chaque vue détaillée, et les états clairsemés. **Écarter** la note « axe non nul ». |

### Transitions (`investigations/transitions.md`)

| Idée | Verdict | Raison |
|---|---|---|
| A transitions de page avec direction | **Gardée** | C'est le plus gros gain ressenti. La barre d'onglets et l'en-tête restent immobiles. |
| B `hero-number` unique | **Gardée** | Tient la promesse P13 : le compteur devient le minuteur. |
| C « Ensuite » devient l'en-tête de S23 | **Gardée en second** | D'abord corriger le nom dupliqué `exercise-title` (5 composants : risque d'annulation silencieuse), ensuite le morph. |
| D célébration après le morph | **Gardée** | — |
| E garde de 800 à 400 ms | **Gardée et renforcée** | Le morph de phase passe aussi de `--d-4` à `--d-3` (320 à 200 ms) : l'écran reste gelé moins longtemps pendant l'effort. Ergonomie avant tout. |
| F feuille : de `height` à `transform` | **Reportée** | Les feuilles sont occasionnelles, avec des crans et un glissement au doigt : risque moyen pour un gain faible. |
| G noms stables (onglets, en-tête, toast) | **Gardée**, fondue dans A | — |
| H, I mouvement réduit et voile | **Gardées** | Vérifier ce que R3 a déjà fait avant de toucher quoi que ce soit. |
| J entrée en séance et bilan | **Gardée**, fondue dans A | — |
| K, L `types`, classes, repli `.m-fade` | **Écartées** | Chrome Android seulement : on utilise `dataset.nav`, et sans View Transitions il n'y a pas d'animation. |

## 2. Lots (agents Sonnet, en parallèle)

Les trois lots ont des fichiers presque disjoints. Le seul contact est `SetPosed.svelte` : la voix touche l'affichage du nombre rejeté, les transitions touchent le nom de transition du compteur. Leurs morceaux sont distincts, et le pilote fusionnera.

### §L5. Voix v2 — `rv/l5-voix`, worktree `rv-l5`, ports e2e 4281 et bench 4291

**Fichiers possédés :**
- `src/lib/voice/` (`phases.ts`, `counter.ts`, `engines/vosk.ts`, `log.ts`, `controller.svelte.ts`) ;
- `src/lib/session/voice-bridge.ts` ;
- `src/lib/session/spoken.ts` ;
- `src/lib/device/speaker.ts` ;
- `src/routes/seance/posee/live.svelte.ts` ;
- `src/routes/seance/posee/SetPosed.svelte` (l'affichage du nombre rejeté seulement) ;
- `tests/unit/voice/**` (fixtures comprises) ;
- les e2e voix.

`src/lib/domain/` est figé. Si un type manque, crée `src/lib/domain/ext-l5.ts`.

1. **Garde de fraîcheur et temps mort** (`phases.ts`) :
   - **Garde :** « stop » ne valide que si `counter.cur ≥ 1` **et** si la dernière rep a été comptée il y a moins de `STOP_FRESH_MS = 8000`. Sinon, le journal note `ignored: stop stale ({s} s)`.
   - **Temps mort :** pendant `KEYWORD_COOLDOWN_MS = 800` après un mot-clé exécuté, les autres mots-clés sont ignorés et journalisés.
   - **Fixtures nouvelles :**
     - un « stop » 20 s après la dernière rep : aucune validation ;
     - « stop stop » rapproché : une seule validation ;
     - un « annule » juste après un « stop » : ignoré ;
     - le cas normal : validation immédiate, sans latence ajoutée.
   - **Les fixtures existantes passent sans modification.**
2. **Résumé par série dans le journal vocal** (`log.ts`, `controller.svelte.ts`, `live.svelte.ts`) :
   - chaque rep comptée est horodatée ;
   - à la validation, on écrit un événement `set-summary` : `{ countedByVoice, filled, ignored, notUnderstood, final, firstCountAt, stopAt, validatedAt }` ;
   - l'export existant (Réglages › Données) le contient ;
   - aucune interface nouvelle ;
   - test unitaire par rejeu d'une fixture.
3. **Confiance par mot, en observation** (`engines/vosk.ts`) :
   - si l'API de `vosk-browser` le permet, active les mots avec leur confiance (`setWords(true)` ou l'équivalent ; vérifie dans `node_modules/vosk-browser`) et écris la confiance de chaque mot reconnu dans le journal ;
   - **aucun changement de comportement** ;
   - si l'API ne le permet pas, ne fais rien d'autre que le signaler dans le rapport.
4. **Recalage après un trou** (`counter.ts`, `phases.ts`) :
   - **Recalage :** si 2 nombres consécutifs sont rejetés parce que trop loin (au-delà du comblement de 3) mais forment une suite `n, n+1` avec `n > cur`, dans un délai de 4 s, le compteur se recale sur `n+1` et le journal note `resync`.
   - **Garde :** un nombre isolé lointain reste ignoré (cas de la télé).
   - **Fixtures :**
     - 5 puis 9, 10 donne 10 ;
     - 5 puis 9, puis 20 s de silence, puis 14 reste à 5 ;
     - les fixtures existantes passent sans modification.
5. **Nombre rejeté visible de loin** (`voice-bridge.ts`, `SetPosed.svelte`) :
   - **Affichage :** quand un nombre est rejeté, `bridgeState.rejected = { n, at }`. En posture posée, il s'affiche 1 s **à droite du compteur**, en Big Shoulders 800, 64 px, `--dust`, sous la forme « 14 ? », puis s'efface en fondu (`--d-2`).
   - **Contraintes :** aucun déplacement du compteur ni de la colonne ; e2e R2-1 vert ; mouvement réduit = apparition et disparition directes.
   - **Son :** `not_understood` ne sonne plus que si un **nombre** a été rejeté, et non plus sur tout énoncé non reconnu (souffle, bruit). On garde au plus un son toutes les 3 s.
6. **Annonce de fin de repos** (`spoken.ts`, `live.svelte.ts`, `speaker.ts`) :
   - **Phrase :** construite par une fonction pure `spokenNextSet` étendue. Préfixe « Dernière série. » sur la dernière série de l'exercice. Nom de l'exercice seulement s'il change. Charge s'il n'est pas au poids du corps. Exemples :
     - « Série 2 sur 3 : 16 kilos, 10 répétitions » ;
     - « Squat gobelet. Série 1 sur 3 : 20 kilos, 11 répétitions » ;
     - « Dernière série. 12 répétitions » ;
     - « Planche. Série 1 sur 2 : 30 secondes ».
   - **Voix :** `speaker.ts` choisit la meilleure voix française (une voix `fr-FR` avec `localService` en priorité, sinon la première `fr-FR`, sinon la première `fr*`), en tenant compte de `voiceschanged`.
   - **Interruption :** un tap pendant l'annonce l'arrête (`speechSynthesis.cancel()`).
   - **Limites :** pas de nouveau réglage, pas d'autre phrase, rien pendant une série.
   - Tests unitaires de la phrase et du choix de la voix (avec une liste simulée).

**Acceptation :**
- check, lint, unitaires (fixtures existantes intactes plus les nouvelles), e2e complets ;
- banc `--only S05,S22` ;
- 2 images au plus, dont le nombre rejeté.

### §L6. Data-visualisation v2 — `rv/l6-dataviz`, worktree `rv-l6`, ports e2e 4282 et bench 4292

**Fichiers possédés :**
- `src/lib/ui/chart/**` et `src/lib/ui/chart.ts` ;
- `src/lib/progress/**` ;
- `src/lib/engagement/rhythm.ts` (export des semaines d'allègement seulement) ;
- `src/routes/(tabs)/progres/**`, `src/routes/exercice/`, `src/routes/historique/` ;
- `tests/unit/progress/**`, `tests/unit/ui/chart*` et les e2e associés.

Charger la skill `dataviz` et respecter ses règles de marques. La vision v4 prévaut : jetons, typographie, aucun jaune hors action, rouge seulement pour les records.

1. **Historique complet dans les vues détaillées** :
   - `exerciseSeries` est appelé sans plafond pour `ChartPro`. Les mini-graphiques gardent leur plafond.
   - Axe X : au-delà de 10 semaines, une graduation par mois (format court, mono, `--dust`), au plus 6 libellés sans chevauchement.
   - Une **pause de plus de 14 jours** coupe la ligne (deux polylignes, pas de point relié). La bulle du premier point après la pause indique « après 3 sem. de pause ».
   - Vitest : séries longues (120 séances), coupure de pause, graduations mensuelles.
2. **Bande d'allègement** :
   - les semaines d'allègement acceptées (exportées depuis `rhythm.ts`) sont dessinées en bande pleine hauteur `--slab-2` derrière la courbe ;
   - l'étiquette mono 12 « ALLÈGEMENT » en `--dust`, en haut, n'apparaît que si la bande fait au moins 40 px ;
   - une entrée « allègement » est ajoutée à la légende seulement si une bande est visible ;
   - sur `WeekColumns` en vue détaillée : colonne hachurée à 45°, en `--dust`.
3. **Records et décisions du coach** :
   - sur `ChartPro` dans la vue détaillée progression et dans la fiche, **tous** les points record portent un losange `--pr` ;
   - dans la bulle, si le coach a pris une décision sur cet exercice ce jour-là (`coachJournal`), une ligne « Coach : {libellé court} ({accepté, modifié ou refusé}) » apparaît, avec la pastille `--coach` en clé de ligne ;
   - aucun repère sur la courbe ;
   - au calendrier, les cases record ajoutent un losange de 8 px, une forme en plus de la couleur.
4. **« Ça progresse / ça stagne »**, dans la vue détaillée progression, sous le graphique :
   - liste des exercices de la période, triés par variation hebdomadaire croissante (ceux qui stagnent en premier) ;
   - ligne : nom (Archivo 600), mini-courbe 96 × 24 (2 px, os, dernier point), variation en chiffres de 28 px, et un badge texte « STABLE DEPUIS {n} SEM. » quand c'est le cas (jamais la couleur seule) ;
   - un tap choisit cet exercice dans le graphique au-dessus ;
   - Vitest du tri et du calcul « stable depuis ».
5. **Régularité sur 26 semaines** dans la vue détaillée : `WeekColumns` en 26 colonnes, semaine à 0 encadrée (contour de 2 px `--line`), allègement hachuré, lecture au clavier et au toucher existante. La carte garde 8 semaines.
6. **Vue détaillée du coach** : courbe de `trust.running` (`MiniLine` de 56 px, trait de référence à 100 % en `--line`) sous la `SegmentBar`. La légende de `SegmentBar` n'est plus `aria-hidden`, et ses valeurs sont lisibles par le lecteur d'écran.
7. **Exploration de l'équilibre** : toucher un muscle dans la vue détaillée équilibre déplie ses semaines (`balance().rows[].weeks`) en colonnes, avec la zone cible `[target, upper]` en bande `--slab-2` et l'unité « séries / sem. » écrite. Un second tap replie.
8. **Tableaux et états clairsemés** :
   - un composant commun `ChartTable` donne « Voir en tableau » sur **chaque** vue détaillée ;
   - avec 2 ou 3 points, tous les points sont visibles, sans tendance ni bande, avec la mention « Trop tôt pour une tendance. » ;
   - avec 0 point, une phrase et l'action (« Fais une séance de {exercice} pour voir ta courbe. »).

**Acceptation :**
- check, lint, unitaires, e2e complets, dont les nouveaux e2e « Tout » sur 120 séances, bande d'allègement, liste qui stagne, exploration de l'équilibre, tableau ;
- banc `--only S12,S13,S17` ;
- 3 images au plus.

### §L7. Transitions — `rv/l7-transitions`, worktree `rv-l7`, ports e2e 4283 et bench 4293

**Fichiers possédés :**
- `src/lib/ui/nav-transition.ts` et `.css` (nouveaux) ;
- `src/routes/+layout.svelte` (ajout de lignes) ;
- `src/routes/(tabs)/+layout.svelte` ;
- `src/lib/ui/motion.ts`, `motion.css` ;
- `src/lib/session/controller.svelte.ts` (garde et transition de phase seulement) ;
- les noms de transition dans `src/routes/seance/**` et `src/lib/ui/SessionHeader.svelte`, `Toast.svelte` ;
- `src/routes/seance/+layout.svelte` (le voile seulement) ;
- les tests associés.

1. **Transitions de page** (`onNavigate` dans le layout racine, et le module pur `nav-transition.ts` testé) :
   - **Classification :** onglet ↔ onglet, push, retour (`popstate`), entrée (vers `/seance`, ou de `/seance` vers `/seance/bilan`), remplacement (aucune animation).
   - **Mouvements** (jetons seulement) :
     - onglets : fondu enchaîné en `--d-2` ;
     - push : la nouvelle page arrive de 24 px à droite en fondu, l'ancienne recule de −8 px en fondu, en `--d-3` avec `--e-out` ;
     - retour : l'inverse ;
     - entrée : fondu en `--d-3`.
   - **Éléments fixes :** `view-transition-name` stable sur la barre d'onglets et l'en-tête de séance, pour qu'ils ne glissent pas.
   - **Pas de transition :** si `startViewTransition` est absent, si le chemin ne change pas, si une transition de phase de séance est en cours (drapeau partagé avec `withTransition`), ou en mouvement réduit (fondu en `--d-2` seulement).
   - La direction s'expose dans `document.documentElement.dataset.nav`, nettoyé à la fin.
2. **Un seul grand chiffre partagé** : `counter` et `timer` deviennent un seul nom de rôle, `hero-number`, porté par un seul élément à la fois, dans la série en main, la série posée, le repos et l'isométrique.
   - **Noms :** une seule source pour les noms, `VT_NAMES` dans `motion.ts`, consommée par les composants.
   - **Correction du doublon :** `exercise-title` ne doit être porté que par **un** élément monté à la fois. Test e2e d'unicité des noms de transition dans le DOM à chaque phase : série, repos, transition S23, isométrique, posée.
3. **Réactivité pendant l'effort** (`controller.svelte.ts`, `motion.css`) :
   - le morph de phase passe à `--d-3` ;
   - la garde passe de 800 à 400 ms ;
   - pas de transition de phase si un comptage de rep est en attente ;
   - `celebrate()` démarre après `transition.finished`, jamais pendant ;
   - Vitest avec une horloge simulée.
4. **S23** : une fois l'item 2 en place, le nom de l'exercice dans la carte « Ensuite » et le titre de la série suivante partagent `exercise-title`. Le titre monte à sa place. Les lignes secondaires apparaissent en fondu `--d-2`.
5. **Mouvement réduit et voile** :
   - **Vérifier d'abord** ce que R3 a déjà neutralisé (barre du toast, `MicIndicator`, `hand-out`, voile), puis compléter ce qui reste (`body` notamment) ;
   - le voile de fin de repos utilise `--d-3` et `--e-out` au lieu de 160 ms en dur ;
   - e2e avec `reducedMotion: 'reduce'` : aucune animation de plus de 120 ms.

**Acceptation :**
- check, lint, unitaires, e2e complets, dont `dataset.nav` correct pour onglet, push et retour, l'unicité des noms par phase, et l'absence de décalage de mise en page ;
- pas de capture d'image : un mouvement ne se juge pas sur une image fixe.
- Le pilote vérifiera sur le téléphone en recette, avec la liste de contrôle manuelle de `investigations/transitions.md` §4.

## 3. Hors lots (décidés à la recette L17, avec les journaux de L5)

Seuils de confiance (A4), grammaire dynamique (A6), traitement du micro (A7), énergie (A9), feuille en `transform` (F), comparaison de périodes (D).
