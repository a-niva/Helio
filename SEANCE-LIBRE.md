# HELIO — Séance libre

> Spécification fonctionnelle, UI, ergonomie et design. Version 1.0 — 20 décembre 2026.
> S'insère dans [`SPEC.md`](SPEC.md) v3.0 : mêmes principes (P1–P18), même persona (Sam), même lexique (`L-xx`), même design system ([`spec/08-design-system.md`](spec/08-design-system.md)).
> Comble deux trous prévus mais jamais livrés : le lien « Séance libre » de S03 (désactivé en attente de L12, voir `PLAN-DEV.md`, ligne L10) et « + Exercice » de S10.

## 0. En bref

**La séance libre, c'est la même séance que d'habitude, sauf que Sam choisit l'exercice suivant au lieu de le recevoir.** Tout le reste ne change pas : écran de série, voix, posture posée, repos, chargement, coach, bilan.

Une seule pièce nouvelle : le **sélecteur d'exercice** (S27). Il sert à trois endroits :
- au démarrage d'une séance libre ;
- entre deux exercices d'une séance libre ;
- dans n'importe quelle séance, pour ajouter un exercice (S10 « + Exercice ») ou en remplacer un par un exercice choisi librement (S09 « Autre exercice »).

Aucun nouvel événement de domaine, aucune dépendance, `src/lib/domain/` inchangé.

## 1. Pourquoi

| Situation de Sam | Ce qui manque aujourd'hui |
|---|---|
| Jour de repos prévu, mais 15 minutes et l'envie de faire des tractions | La seule entrée est « S'entraîner quand même », qui lance la séance proposée en entier |
| Il veut tester un exercice vu dans la bibliothèque | Impossible de le faire sans attendre que le coach le propose |
| Séance proposée finie, il lui reste de l'énergie pour un exercice de bras | Seule la « Série bonus » existe : on ne peut pas ajouter un exercice |
| Le coach propose un remplacement, mais Sam en a un autre en tête | S09 ne montre que 3 alternatives, sans issue vers le reste du catalogue |

Jim avait une séance libre (choix « un par un pendant la séance », raccourci PWA) mais sans coach : charges vides, rien d'appris. **Helio garde la liberté du choix et garde le coach** : chaque exercice choisi arrive avec ses valeurs de départ, son `◆`, ses ajustements entre séries et sa place dans l'historique.

## 2. Principes d'intégration

| # | Règle | Conséquence |
|---|---|---|
| F1 | **Une séance libre est une séance.** Même contrôleur, mêmes écrans, même journal | Rien à réapprendre ; la voix, la posture, le repos, le bilan marchent d'office |
| F2 | **Un seul sélecteur** (S27), réutilisé partout | Un comportement, un jeu de tests, une seule chose à apprendre |
| F3 | **Choisir = un tap.** Le tap sur une ligne ajoute l'exercice et lance la série | Pas de confirmation (P5) ; une erreur se corrige par « Remplacer » ou « Passer » |
| F4 | **Le doigt suffit, le clavier n'est jamais nécessaire.** La recherche existe mais reste repliée | Respecte « pas de clavier en séance » : on choisit en 2 taps par les familles |
| F5 | **Le coach propose, Sam dispose.** Les propositions sont en bleu `--coach` et en tête, jamais imposées | Même code couleur que partout (P6, P18) |
| F6 | **On choisit pendant le repos.** Le choix peut se faire avant la fin du repos | Le repos sert à préparer le matériel (S08), comme en séance proposée |
| F7 | **Rien de nouveau dans le domaine.** Séance = `SessionStarted` avec un plan vide, puis des `BlockAdded` | Restauration après un kill, historique, coach et export fonctionnent sans changement de schéma |

## 3. Points d'entrée

| Où | Élément | Effet |
|---|---|---|
| S02 Aujourd'hui, feuille « La séance » | `TextAction` **« Séance libre »** avec l'icône `tune`, sous « Proposer une autre séance » | Démarre une séance libre (→ S28) |
| S02, état *jour de repos* | `TextAction` **« Séance libre »** sous « S'entraîner quand même » (`L-24.action`) | Idem. C'est l'entrée naturelle d'un jour de repos |
| Raccourci PWA (appui long sur l'icône) | 2e raccourci **« Séance libre »** → `aujourdhui?libre=1` | Aujourd'hui démarre une séance libre si aucune séance n'est en cours ; sinon il ouvre la séance en cours |
| S10 Feuille Plan de séance | **« + Exercice »** à côté de « + Série bonus » | Ouvre S27 en mode *ajout* (toute séance) |
| S09 Remplacer / Passer | Dernière ligne **« Autre exercice »** (chevron) sous les 3 alternatives | Ouvre S27 en mode *remplacement* |
| S13 Fiche exercice | Bouton secondaire **« Faire maintenant »** (hors séance) | Démarre une séance libre déjà ouverte sur cet exercice (S04 directement) |

Non retenu : un 4e onglet ou un gros bouton « Séance libre » sur la carte d'Aujourd'hui. La séance proposée reste l'action principale (P14) et la séance libre reste à un tap de plus.

## 4. Parcours J11 — Séance libre un jour de repos

1. **S02** jour de repos → tap **« Séance libre »**. Haptique 20 ms ; le mode séance s'ouvre (bande hachurée, `SessionHeader`, chrono à 0:00).
2. **S28** « Par quoi commences-tu ? » montre S27 en plein écran. Sam tape **Tractions** dans « Proposé ». Le titre de l'exercice glisse en place (élément partagé `exercise-title`).
3. **S04** Série 1/3, `× 6 ◆` proposé par le coach. Sam pose le téléphone (S05), compte à voix haute, « stop ».
4. **S07** repos normal. Après la 3e série, **S23 adapté** : « Ensuite : à toi de choisir » avec le bouton **Choisir** ; le temps de repos continue de tourner.
5. Sam tape **Choisir** pendant le repos → S27 en feuille. Il tape la famille **Bras**, puis **Curl marteau** → la feuille se ferme. S23 montre alors l'exercice suivant, le matériel à prendre et le chargement (S08), comme en séance proposée.
6. Fin du repos → S04 Curl marteau.
7. Après le dernier exercice, Sam reste sur S28 et tape **« Terminer la séance »** → **S11** Bilan, inchangé.

Variante : à l'étape 7, Sam ne touche plus à rien et range son téléphone. La séance reste *en cours* ; Aujourd'hui affiche ensuite la carte « Séance en cours » (S02 *interrompue*) avec **Terminer la séance**, comme pour toute séance.

## 5. Écrans

### S27 — Sélecteur d'exercice (nouveau)

**Objectif :** trouver et lancer l'exercice voulu en 1 tap dans 80 % des cas, en 2 taps sinon, sans clavier.

**Forme :**
- en plein écran dans S28, sous le `SessionHeader` ;
- en feuille basse `Sheet detent="full" column` partout ailleurs (S23, S10, S09).

```
┌──────────────────────────────────────┐
│ ▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚▚ │  bande hachurée (mode séance)
│ ❚❚  12:40   ▮▮▮▮▮▯▯▯ ┆┆        ◉ voix │  SessionHeader ; le rail finit en pointillé
│                                      │
│ PAR QUOI COMMENCES-TU ?          🔍  │  --t-h1 (L-32) · bouton Chercher 44 px
│                                      │
│ ◆ PROPOSÉ                            │  --t-label --coach
│ ⟋ Tractions          dos   × 6 ◆    │  ExerciseRow, valeur --coach
│ ⟋ Pompes inclinées   pecs  × 12     │
│ ⟋ Fentes haltères    cuisses 2×10 kg│
│                                      │
│ ↺ RÉCENTS                            │  --t-label --dust
│ ⟋ Curl marteau       bras  2×12 kg  │
│ ⟋ Rowing haltère     dos   1×18 kg  │
│                                      │
│ [Tout][Pousser][Tirer][Jambes][Abdos]│  pastilles familles, défilement horizontal
│ ⟋ …liste filtrée…                    │
│──────────────────────────────────────│
│        Terminer la séance            │  dock : bouton secondaire (S28 seulement)
└──────────────────────────────────────┘
```

**Contenu, de haut en bas :**

1. **Titre** `--t-h1`, 2 lignes max :
   - S28 avant le premier exercice : L-32 « Par quoi commences-tu ? » ;
   - S28 ensuite : L-33 « Exercice suivant ? » ;
   - mode ajout : L-34 « Ajouter un exercice » ;
   - mode remplacement : L-34 « Remplacer par… ».

   À droite, bouton **Chercher** (icône `search`, 44 px).
2. **Proposé** (`Zone` avec l'icône `coach`, étiquette `--coach`) : 3 exercices choisis par le coach (§6.3). C'est la seule section en bleu. Masquée en mode remplacement : S09 montre déjà les alternatives du coach.
3. **Récents** (`Zone` avec l'icône `history`) : les 5 derniers exercices distincts que Sam a faits, faisables avec son matériel, du plus récent au plus ancien. Un exercice déjà présent dans « Proposé » n'apparaît pas une 2e fois. Section masquée si l'historique est vide.
4. **Familles** : pastilles `Chip` de 56 px en séance, sur une rangée à défilement horizontal avec `scrollFade`.
   - Ordre : **Tout**, puis les 10 familles de `FAMILIES` (`src/lib/catalog/families.ts`), chacune avec son icône.
   - Les familles aimées à l'onboarding passent en tête ; les familles évitées passent à la fin, sans être cachées.
   - Aucune pastille n'est choisie par défaut ; tant qu'aucune ne l'est, la liste complète n'est pas affichée.
   - Toucher une pastille affiche sous la rangée tous les exercices faisables de la famille, triés par affinité puis par nom. Seule une famille est active à la fois ; retoucher la pastille active la désactive.
5. **Recherche** (repliée) : le bouton Chercher déplie un champ au-dessus des sections ; le clavier s'ouvre.
   - Même filtre que S16 (`filterLibrary`, faisable seulement).
   - Les résultats remplacent les sections pendant la saisie.
   - La croix vide le champ et le replie.
6. **Dock** (S28 uniquement) : **« Terminer la séance »**, bouton secondaire de 56 px.
   - Pas de bouton principal jaune : les lignes sont les actions (P14 tenu, aucun `--action`).
   - Avant le premier exercice, le libellé devient **« Annuler la séance »** : la séance vide est effacée sans bilan.

**Ligne d'exercice** (`ExerciseRow`, ≥ 56 px, cible = toute la ligne) :
- icône d'exercice (`exerciseIcon`), nom sur 2 lignes max ;
- sous-titre : muscle principal + mode (« dos · poids du corps »), via `MUSCLE_LABEL` et `modeText` ;
- à droite, la **valeur de départ** au format unique de S09 (`× 6`, `2 × 12 kg`, `45 s`), `--t-h2`, en `--coach` sans glyphe `◆` (le `◆` cohabite mal avec une ligne tappable ; il apparaît sur S04) ;
- si l'exercice a déjà été fait dans cette séance : sous-titre « Déjà fait · 3 séries » en `--dust`. Il reste choisissable.

**Interactions :**
- **Tap** sur une ligne : ajoute l'exercice (§7.2), ferme la feuille ou quitte S28, vibration de 20 ms, transition à élément partagé du nom vers le titre de S04 ou de S23.
- **Tap** sur une famille : déplie ou replie sa liste (recomposition FLIP de 200 ms).
- **Appui long** sur une ligne : ouvre S13 Fiche exercice en feuille, avec en bas « Choisir » pour l'ajouter. Facultatif, pour voir la consigne avant de choisir.
- **Voix** : aucune. Le vocabulaire fermé reste « nombres, stop, go, non, annule » ; on choisit téléphone en main.
- **Fermer** (feuille seulement) : aucun effet sur la séance.

**États :**
- *nominal* : décrit ci-dessus ;
- *famille vide* (rien de faisable avec le matériel) : L-35 + lien **« Mon matériel »** (→ S18) ;
- *recherche sans résultat* : « Aucun exercice ne correspond. » + « Effacer » ;
- *matériel non renseigné* : seuls les exercices au poids du corps apparaissent ; aucune erreur affichée.

**Critères :**
- l'exercice voulu est lancé en 1 tap s'il est proposé ou récent, en 2 taps sinon ;
- aucune saisie clavier n'est nécessaire ;
- moins de 100 ms entre l'ouverture et l'affichage (calcul local) ;
- aucun exercice infaisable avec le matériel ;
- le nom le plus long du jeu de chaînes de test tient sans défilement horizontal à 360 px.

### S28 — Choisir la suite (nouvelle phase de séance)

**Quand :** séance libre, aucun bloc restant (`position === null`), aucun repos en cours, fin non demandée.
**En main :** S27 en plein écran, comme le croquis ci-dessus.
**Posé** (téléphone à plat, `PosedLayout`) :
- haut : « SÉANCE LIBRE » en `--t-ctx` ;
- centre : chrono de séance en `--t-giant` ;
- bas : L-36 « Reprends le téléphone pour choisir. ».

Aucune action vocale. Choisir demande un écran, et la voix n'a pas de mots pour ça (F4).
**Critères :** aucun passage automatique au bilan ; reprendre le téléphone montre S27 en moins de 600 ms (P2).

### S23 — Transition d'exercice (variante séance libre)

Après la dernière série d'un exercice en séance libre, le repos de transition (+30 s, inchangé) affiche :
- **avant un choix** : « Ensuite » + L-37 « À toi de choisir » en `--t-h1` ; bouton secondaire **« Choisir »** (56 px, icône `add`) qui ouvre S27 en feuille ; dock inchangé : `+30 s` · **Passer**.
- **après un choix** : exactement S23 actuel. Nom de l'exercice, « Prends : … » (L-14), cible en `CoachValue`, S08 déplié.

« Passer » sans exercice choisi termine le repos et mène à S28.
En posture posée (S07P), la ligne « Ensuite » affiche L-37 ; rien d'autre ne change.

### S10 — Feuille Plan de séance (modifiée)

- « + Exercice » (`Button variant="text"`, icône `add`) à gauche de « + Série bonus ». Il ouvre S27 en mode *ajout* : l'exercice choisi se place **après l'exercice en cours**, ou en fin de séance si tout est fait.
- En séance libre, le groupe « À venir » contient au plus l'exercice choisi pendant le repos ; une ligne fantôme « Ensuite : à toi de choisir » (`--dust`, pointillé `--line`) termine la liste.

### S09 — Remplacer / Passer (modifiée)

- Sous les 3 alternatives : ligne **« Autre exercice »** (`ListRow`, icône `search`, chevron). Elle ouvre S27 en mode *remplacement*.
- Le motif choisi dans S09 (« Douleur », zones) reste appliqué : les prudences filtrent aussi S27.
- Le remplacement passe par le même chemin que les alternatives (`BlockAdded` + `ExerciseSwapped` + `ExerciseSkipped`), avec les séries restantes du bloc remplacé comme gabarit.

### S02 — Aujourd'hui (états)

- *séance libre interrompue* : la carte « Séance en cours » a pour titre « Séance libre » et pour sous-titre L-25 (exercice · série) ; si l'on est en S28, le sous-titre devient L-33 « Exercice suivant ? ».
- Une séance libre compte comme une séance de la semaine (cases, objectif, rythme, découpage du coach) à partir de **6 séries**. En dessous, la case porte un petit repère « séance courte » ; les séries comptent toujours pour le volume et la fatigue.

### S11 — Bilan

Inchangé : même titre d'encouragement que toute séance ; « Séance libre » apparaît dans l'en-tête. Les records, « Pour la prochaine fois » et le ressenti fonctionnent tels quels, car tous sont calculés depuis le journal.

### Progression de l'en-tête (`SessionProgress`)

En séance libre, la barre de progression est **ouverte** pendant toute la séance : piste en pointillé `--slab-2`, une case de plus que les exercices ajoutés (la barre ne paraît jamais pleine), libellé « Exo 3 » sans total. Libellé accessible : « 2 exercices terminés, suite à choisir ».

## 6. Coach

### 6.1 Valeurs de départ

Même calcul qu'une alternative de S09 (`swapRows` dans `src/lib/coach-view/swap.ts`) :
- `targetFor(env, ex, null, seed)` puis `applyGuards` ;
- `seed` = historique propre de l'exercice s'il existe, sinon `seedFrom` à partir d'un exercice proche (même famille, même muscle principal) déjà fait ; sinon départ à froid (`coldTarget`) ;
- valeur en `source: 'coach'` avec une `Suggestion` (`SuggestionShown` écrit à l'ajout) : le `◆` et « Pourquoi ? » marchent sur S04, et les ajustements entre séries (`adjust`) s'appliquent comme pour un bloc du coach.

Les prudences actives (« Douleur », allègement en cours) s'appliquent : charge plafonnée par les garde-fous, exercices de la zone signalée exclus de « Proposé » et marqués « Prudence » (`--caution` + triangle) dans les familles, sans être cachés.

### 6.2 Nombre de séries et repos

- **Séries** : celles du planificateur pour les exercices proposés ; sinon le nombre de séries de la dernière séance de l'exercice (entre 2 et 5), 3 par défaut. On ne choisit pas le nombre de séries dans S27, pour tenir le « 1 tap ». On en ajoute avec « Série bonus » (S07, S10) et on s'arrête avant avec « Passer ».
- **Repos** : repos appris de l'exercice (`rest.ts`), comme en séance proposée.

### 6.3 « Proposé »

Trois exercices faisables, différents de ceux de la séance en cours. Le coach les classe en réutilisant le score du planificateur (`plan.ts`), sans en écrire un nouveau. Il tient compte de :
1. la récupération par muscle (exercices sur des muscles prêts) ;
2. la complémentarité avec la séance en cours (muscles pas encore travaillés aujourd'hui, schéma moteur opposé au dernier exercice ; `opposing` dans `order.ts`) ;
3. les affinités et les familles aimées ou évitées (`preferencePriors`) ;
4. la diversité : une famille au plus par proposition.

Au démarrage (aucun exercice fait), le critère 2 tombe : le coach propose ce qu'il aurait mis en tête d'une séance du jour.

Chaque ligne proposée porte, en sous-titre et en `--coach`, la raison courte du planificateur (« muscles reposés », « complète le haut du corps »), 6 mots au plus.

### 6.4 Ce que le coach apprend

- **Choisir librement un exercice est un signal d'affinité positif**, au même titre que garder une suggestion. Le journal le porte déjà (`BlockAdded` avec `source: 'coach'` + `SuggestionShown`). Le seul changement est dans `habits.ts` : un bloc ajouté hors plan et réalisé augmente l'affinité.
- Les séries d'une séance libre alimentent le filtre de force, la fatigue musculaire et la régularité comme toute série.
- **Une séance libre ne décale pas le plan** : la séance proposée suivante tient compte de la fatigue créée (muscles travaillés), sans être « consommée ». Le compteur de semaine compte la séance libre (§5, S02).

## 7. Données et état

### 7.1 Démarrer

`startSession(plan)` avec le plan libre :

```ts
{ sessionId, name: 'Séance libre', blocks: [], estimatedMin: 0, checks: [] }
```

Démarrage depuis S13 « Faire maintenant » : même plan, suivi immédiatement de l'ajout de l'exercice (§7.2).

**Reconnaissance :** une séance est *libre* si son `SessionStarted` porte un plan **sans bloc**. Ajouter `free: boolean` à `SessionState` (vue dans `src/lib/db/views/session.ts`, pas dans le domaine). Une séance proposée n'a jamais zéro bloc au départ, donc pas de confusion possible.

### 7.2 Ajouter un exercice

Nouvelle méthode du contrôleur `addExercise(exerciseId, mode)` :
- `mode = 'next'` (séance libre et S10) ;
- `mode = { replace: blockId, reason }` (S09).

Elle écrit `SuggestionShown`, puis `BlockAdded`, avec :
- `blockId` : `x<n>`, `n` compté sur la séance ;
- `afterBlockId` : le bloc en cours, sinon le dernier bloc, sinon `null` (début).

En mode remplacement, elle réutilise le chemin de `swapExercise`.

### 7.3 Phases

`phase` du contrôleur (`src/lib/session/controller.svelte.ts`) :

```ts
if (!s) return 'idle';
if (this.#forceSummary) return 'summary';
if (!s.position) {
  if (!s.free) return 'summary';
  return this.#rest ? 'rest' : 'pick';
}
// … inchangé
```

`SessionPhase` gagne `'pick'`. `/seance/+page.svelte` rend `PickScreen.svelte` (S28) pour `'pick'`, et ne redirige vers le bilan que sur `'summary'`.

Pour le repos après la dernière série d'une séance libre, `#rest` doit exister même sans bloc suivant, avec `transition: true` (S23 variante).

### 7.4 Terminer

- **« Terminer la séance »** (S28) et **Pause › Finir maintenant** suivent le même chemin que la fin d'une séance proposée (`#forceSummary`, bandeau d'annulation de 5 s, S11).
- Une séance libre **sans aucune série** est abandonnée sans bilan : `SessionAbandoned` puis retour à Aujourd'hui, comme l'abandon actuel. Elle n'apparaît ni dans l'historique ni dans la semaine.

### 7.5 Restauration

Rien de neuf. Après un kill d'Android, `currentSession` reconstruit la séance depuis le journal :
- en S28 si aucun bloc n'est en attente ;
- en S04 sinon.

L'invite de retour après plus de 30 min (L-18) s'applique.

## 8. Textes (lexique)

À ajouter à `src/lib/ui/strings.fr.ts`. Le test de comptage passe de 31 à 37 entrées. Chaque texte de séance fait 8 mots au plus.

| ID | Texte | Où |
|---|---|---|
| L-32 | « Par quoi commences-tu ? » | S28, avant le 1er exercice |
| L-33 | « Exercice suivant ? » | S28 ensuite ; sous-titre S02 |
| L-34 | `{ add: 'Ajouter un exercice', replace: 'Remplacer par…', free: 'Séance libre', other: 'Autre exercice', end: 'Terminer la séance', cancel: 'Annuler la séance' }` | S27, S09, S10, S02 |
| L-35 | « Rien de faisable ici avec ton matériel. » | S27, famille vide |
| L-36 | « Reprends le téléphone pour choisir. » | S28 posé |
| L-37 | « À toi de choisir » | S23 variante, S07P, S10 |

Mots interdits respectés ; pas de point d'exclamation ; tutoiement.

## 9. Design

| Sujet | Décision |
|---|---|
| Couleurs | `--coach` réservé à « Proposé » et aux valeurs de départ ; `--bone` pour le reste ; **aucun `--action`** dans S27 et S28 (les lignes sont les actions) ; `--selected` pour la famille active ; `--caution` + triangle pour la prudence |
| Typographie | Titre `--t-h1` ; étiquettes de zone `--t-label` ; valeurs `--t-h2` tabulaires ; noms `--t-body` 600 |
| Espacements | Échelle `--s-*` uniquement ; zones séparées de `--s-6` (32 px) ; étiquette → contenu `--s-2` ; lignes ≥ 56 px ; gouttière `--pad` |
| Zone pouce | Familles et lignes dans la moitié basse dès que la liste défile ; « Terminer la séance » dans le dock ; seul Pause est actionnable dans les 120 px du haut |
| Icônes | MDI de `icons-mdi.ts` : `coach` (Proposé), `history` (Récents), `search`, `add`, `tune` (entrée Séance libre), une icône par famille (celles de `FamilyPicker`) ; aucune icône sans libellé |
| Mouvement | Ouverture de feuille : `--d-3` `--e-spring` ; dépliage d'une famille : FLIP 200 ms ; choix : nom partagé vers le titre de S04 ou S23 (`withTransition`, élément `exercise-title`) ; `prefers-reduced-motion` : fondu de 120 ms |
| Haptique | Choix d'une ligne : 20 ms (= série validée) ; pastille : 8 ms ; action refusée : 2 × 30 ms |
| Sons | Aucun dans S27 ou S28 (P7) |
| Thèmes | Sombre et clair ; contraste vérifié par le test existant |
| Accessibilité | Lignes = `button` avec `aria-label` « Choisir {nom}, {valeur} » ; familles en `role="radiogroup"` ; zone de résultats `aria-live="polite"` pour la recherche ; ordre de focus : titre, Chercher, Proposé, Récents, familles, dock |

Composants : `Sheet`, `Zone`, `ListRow`/`ExerciseRow`, `Chip`, `Button`, `TextAction`, `Icon`, `PosedLayout`, `scrollFade`. **Aucun nouveau composant de `$lib/ui`** ; S27 vit dans `src/routes/seance/ExercisePicker.svelte`, S28 dans `src/routes/seance/PickScreen.svelte`.

## 10. Hors périmètre

- Composer une séance complète à l'avance puis la lancer : c'est déjà le rôle de la feuille « La séance » (ordre, retrait, swipe).
- Enregistrer une séance libre comme modèle réutilisable.
- Supersets dans une séance libre.
- Choix à la voix (« tractions ») : le vocabulaire fermé reste fermé (spec voix).
- Créer un exercice absent du catalogue.
- Choisir le nombre de séries dans le sélecteur.

## 11. Critères d'acceptation

| # | Critère | Vérification |
|---|---|---|
| A1 | Depuis Aujourd'hui (repos ou non), une séance libre démarre en 2 taps maximum | e2e |
| A2 | Le premier exercice est lancé en 1 tap depuis « Proposé » ou « Récents » | e2e |
| A3 | Après la dernière série d'un exercice, aucun passage au bilan ; S23 affiche « À toi de choisir » | e2e + unitaire (phase) |
| A4 | Choisir pendant le repos fait afficher S23 standard (exercice, matériel, chargement) avant la fin du repos | e2e |
| A5 | « Terminer la séance » mène au bilan ; une séance libre sans série ne laisse aucune trace | e2e + unitaire |
| A6 | Kill pendant S28 puis réouverture : S02 « Séance en cours », puis S28 | e2e (rechargement) |
| A7 | S10 « + Exercice » insère l'exercice après l'exercice en cours, dans une séance proposée | e2e |
| A8 | S09 « Autre exercice » remplace le bloc en gardant les séries restantes et le motif | e2e |
| A9 | Aucun exercice infaisable ; prudences appliquées ; valeurs de départ = celles de S09 pour un même exercice | unitaire |
| A10 | Aucun `--action` dans S27/S28 ; cibles ≥ 56 px ; 360 px sans débordement ; sombre et clair | e2e (styles calculés) |
| A11 | Choisir un exercice librement augmente son affinité ; la séance proposée suivante tient compte de la fatigue | unitaire coach |
| A12 | `npm run check && npm run lint && npm test` + e2e complets verts | CI locale |

## 12. Plan d'implémentation

| Étape | Fichiers | Contenu |
|---|---|---|
| 1 | `src/lib/db/views/session.ts` | `SessionState.free` |
| 2 | `src/lib/session/controller.svelte.ts` | phase `'pick'`, repos de transition sans bloc suivant, `addExercise`, `startFree(exerciseId?)`, fin et abandon d'une séance libre vide |
| 3 | `src/lib/coach-view/pick.ts` (nouveau) | `pickRows(ctx, exerciseId)` (valeur de départ, séries, suggestion ; partage le cœur de `swapRows`), `proposedRows`, `recentRows`, `familyRows` |
| 4 | `src/lib/coach/estimators/habits.ts` | affinité + pour un bloc ajouté hors plan et réalisé |
| 5 | `src/routes/seance/ExercisePicker.svelte`, `PickScreen.svelte`, `+page.svelte` | S27, S28 |
| 6 | `RestScreen.svelte` (S23), `PlanSheet.svelte` (S10), `remplacer/+page.svelte` (S09), `SessionRail` | variantes et points d'entrée en séance |
| 7 | `src/lib/today/SessionSheet.svelte`, `aujourdhui/+page.svelte`, `today.ts`, `exercice/+page.svelte`, `static/manifest.webmanifest` | entrées hors séance, état interrompu, raccourci PWA |
| 8 | `src/lib/ui/strings.fr.ts`, `tests/unit/ui/strings.test.ts` | L-32 à L-37 |
| 9 | `tests/unit/…`, `tests/e2e/seance-libre.spec.ts` (nouveau) | A1–A12 |
| 10 | `spec/01-ecrans.md`, `spec/02-parcours.md`, `SPEC.md` | S27, S28, J11, renvois ; retirer « lien désactivé » de `PLAN-DEV.md` |
