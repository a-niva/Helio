# Investigation dataviz Helio

Grille : skill `dataviz` (forme, marques, interaction, accessibilité, anti-patterns), paramètres de `tokens.css` et `01-vision.md` §3/§4/§5.7/§5.8. Lecture seule ; aucune capture ouverte, aucun test lancé. Les numéros de ligne viennent des greps de cette investigation, à revérifier avant d'éditer.

## 1. Revue de l'existant

Palette : le skill veut une palette catégorielle validée. Helio n'a **aucune** série catégorielle : bone / dust / line + `--pr` (record) + `--caution` + `--coach`. C'est cohérent et sobre. `validate_palette.js` ne s'applique qu'à la barre gardé/modifié/refusé (SegmentBar) : à lancer en `--mode dark` sur `#000` avec ses 3 teintes, avec texture ou libellé direct en secours.

| Composant | Juste | À corriger (fichier:ligne) | Anti-pattern du skill |
|---|---|---|---|
| **ChartPro** (`ui/chart/ChartPro.svelte`) | Slider ARIA complet (l.236-249), flèches/Début/Fin/Échap/Entrée, tableau alternatif, `aria-live`, haptique bridée à 80 ms, crosshair + bulle clampée, bande d'incertitude, tendance pointillée, losange `--pr`, grille discrète, axe Y rond à 3 graduations, valeur finale en direct-label, mouvement réduit | (a) **Hauteur fixe `H=220` (l.43)** et 3 graduations seulement : peu de lecture fine. (b) **Au plus 12 points** : `MAX_POINTS=12`, `slice(-12)` (`progress/series.ts:11,86`) : on perd l'historique, le « Tout » n'est donc pas tout. (c) Aucun zoom/pan, aucune comparaison de période. (d) Aucune annotation (deload, swap coach, reprise après pause). (e) Axe X : 2-3 dates seulement, pas de graduations ; l'axe X est temporel mais les points sont des séances sans repère de trou (3 semaines de pause = invisible). (f) Pas de repère « il y a 4 semaines » dans la bulle. (g) Points de données rendus 4 px (l.276), curseur 6 px : correct, mais la zone de hit n'est que `nearestIndex` sur toute la largeur (bon), sans seuil de distance : un tap loin d'un point sélectionne quand même | « Trop de graduations » : non ; « points sur chaque donnée » : évité ; « axe tronqué » : l'axe Y n'est pas à zéro (acceptable pour une ligne, mais l'écrire sur le chart : « axe non nul ») |
| **MiniLine** (l.24, 40, 64-76) | `role="img"` + label, 56 px, 2 px, dernier point 4 px | Aucune échelle, aucun min/max, aucun point de départ : « courbe décorative ». Échelle Y propre à chaque carte → deux cartes ne se comparent pas (légitime, mais le dire) | « sparkline sans repère de départ » |
| **MiniBalance** (l.22-79) | `<ul>` + `aria-label` par ligne, cible en trait, alerte avec icône (pas couleur seule), `--caution` | 56 px de haut pour jusqu'à ~8 muscles : lignes de 8 px, cibles tactiles minuscules (mais non interactives) ; le tri n'est pas par écart à la cible ; l'unité (séries/sem.) n'est écrite que dans l'aria | « Étiquette absente sur l'axe » |
| **WeekColumns** (l.66-111, 138-184) | Barres 2 px d'écart, ligne d'objectif en pointillé dust, slider clavier + `aria-live`, semaine incomplète vide, pas de culpabilisation (vision §7) | Mini = 56 px : une semaine à 0 est un « moignon » 2 px (l.87) à peine visible ; deload / joker **non distingués** dans le visuel alors que `engagement/rhythm.ts` les connaît (`deload: boolean`) ; mini-version non interactive (seul le détail l'est) | « Pas d'annotation de contexte » |
| **SegmentBar** (l.38-76) | Barre empilée avec écart, libellé en direct quand ça tient (>=48 px), légende + valeur, `role="img"` | La légende est `aria-hidden` (l.51) : un lecteur d'écran n'a que le `name` ; une courbe « running » existe (`trust.ts` `running[]`) mais **n'est jamais dessinée** ; aucune évolution dans le temps ni recoupement avec `mostChanged` | « Part-à-tout sans dénominateur » : le n total est dans la légende, ok |
| **Calendrier** (`routes/historique`, `progress/calendar.ts`) | Grille 7 col., `done` bone / `record` `--pr`, jour tapable, résumé du mois | Binaire (fait/record) : **aucune densité** (durée, nb de séries, volume) ; pas de vue année ; les semaines deload/pause ne sont pas marquées ; couleur `record` rouge vs bone = bon contraste mais pas de forme secondaire (un losange dans la case règle ça) | « Heatmap sans échelle » évité (pas d'échelle du tout) |
| **PeriodChips** | 3 puces cohérentes dans toutes les vues | Seulement 4 sem. / 3 mois / Tout : pas de plage libre ni de comparaison | — |

Bilan : base saine (interaction clavier + table + sobriété). Le manque principal est la **profondeur** : 12 points max, pas de zoom, pas d'annotations, pas de comparaison, pas de vue par muscle dans le temps.

## 2. Questions non servies

| Question du pratiquant | Servie ? | Donnée existante | Manque minimal |
|---|---|---|---|
| Suis-je plus fort **par groupe musculaire** ? | Non (une courbe par exercice) | `exerciseSeries` + `exerciseById(id).muscles`, `balance.ts` | Aucun : agrégat pur « force estimée normalisée (indice 100 = début de période) par muscle » |
| Quel exercice **stagne** ? | Non | `series.trend` (`progress/stable/decline`) et `weeklyChange` | Aucun : liste triée + mini-courbes |
| Effet d'un **deload** ? | Non | `rhythm.ts` connaît les semaines deload (événements acceptés) | Aucun : annotations sur ChartPro |
| Tendance **effort / RIR** | Non (le RIR n'est que dans le texte de bulle) | `SetResult` (réserve saisie, vue dans `detail` bulle) | Vérifier le champ exact ; sinon rien à ajouter |
| **Volume** semaine par muscle vs repères MEV/MAV | Partiel (moyenne 4 sem. vs cible `targetFor`/`targetUpper`) | `balance().rows[].weeks` | Aucun : l'historique par semaine existe déjà dans les rows |
| **Régularité vs objectif** à long terme | Partiel (8 semaines) | `regularity` (`GRID_WEEKS` = 6 mois) | Aucun : afficher les 26 semaines |
| **Justesse du coach** dans le temps | Non (point, pas courbe) | `trust.running[]` déjà calculé, `coachJournal` | Aucun |
| **Chronologie des records** | Partiel (losange sur la courbe d'un exercice) | `findRecords`, `recordSessionsOf` | Agrégat toutes exercices (liste + frise) |
| **Densité** de séance (séries/min, durée) | Non | durées de séance (bilan/historique), séries par séance | Vérifier que `SessionEnded` porte la durée |
| Charge totale **tonnage** | Non | `EffectiveSet.result` (charge × reps) | Aucun |

## 3. Améliorations proposées (gain / effort)

Conventions communes : couleurs uniquement par jetons ; marques 2 px (lignes), points >= 8 px de diamètre au toucher (zone de hit invisible 44 px) ; texte en `--bone`/`--dust`, jamais la couleur de la série ; étiquettes mono 12 px ; une seule échelle Y par graphique ; pas de double axe.

| # | Amélioration | Gain | Effort | Risque |
|---|---|---|---|---|
| A | Historique complet + fenêtre glissante (ChartPro) | Très élevé | M | Moyen (perf) |
| B | Couche d'annotations (deload, swap coach, pause, record) | Très élevé | M | Faible |
| C | Petits multiples par muscle (force indexée + volume) | Très élevé | L | Moyen |
| D | Zoom/brosse + comparaison de deux périodes | Élevé | M | Moyen (gestes) |
| E | Régularité 26 semaines, deload marqué, mini interactif | Élevé | S | Faible |
| F | Calendrier avec densité (volume du jour) + vue année | Élevé | M | Faible |
| G | Courbe de justesse du coach dans le temps | Moyen | S | Faible |
| H | Liste « Ça stagne » + tendance par exercice | Moyen | S | Faible |
| I | Frise des records (tous exercices) | Moyen | S | Faible |
| J | Volume hebdo par muscle (barres + zone cible) | Élevé | M | Faible |
| K | Accessibilité et états vides/épars transversaux | Élevé | S | Faible |

### A. Historique complet sans perdre la lisibilité
- **Quoi** : supprimer le plafond de 12 points (`series.ts:11,86`). Garder `maxPoints` seulement pour les minis. Le détail reçoit toutes les séances de la période.
- **Pourquoi** : « Tout » doit être tout ; un historique de 100+ séances est la matière de la profondeur.
- **Spec** : polyligne unique (`<polyline>`), points visibles seulement pour dernier/meilleur/survolé (déjà `markerIndices`). Axe X avec graduations par mois (`formatMonth`, mono 12 px, `--dust`) dès que plage > 10 semaines ; Y : 3 graduations conservées, 4-5 si H passe à 260. Bande de variation : décimée (voir perf). Au-delà de ~150 points, **décimation par seau** (min/max par colonne de pixel, LTTB) : fonction pure `decimate(points, maxPx)` dans `ui/chart.ts`.
- **Données** : `exerciseSeries(..., {maxPoints: Infinity})`.
- **Perf** : une seule polyline + une bande ; hit-test par `nearestIndex` en dichotomie (xs triés) ; aucun nœud par point ; viser < 4 ms de dérivation à 500 points.
- **Test** : Vitest `decimate` conserve min/max et dernier point ; e2e : jeu de 120 séances, glisser jusqu'au premier point, bulle correcte.

### B. Annotations : deloads, swaps du coach, pauses, records
- **Quoi** : bandes verticales et repères sur ChartPro, activables (puce « Repères »).
- **Spec** : deload = bande pleine hauteur `--slab-2` + étiquette mono « DELOAD » en `--dust` 12 px en haut ; pause > 14 j = coupure de ligne (trait interrompu, pas de point relié) + étiquette « PAUSE 3 SEM. » ; swap/remplacement accepté = trait vertical pointillé `--coach` 1 px + pastille 8 px (forme triangle pour ne pas dépendre de la couleur) ; record = losange `--pr` existant (toutes les séances record, pas que le meilleur). Dans la bulle : ligne « Coach : charge réduite (accepté) » avec la pastille `--coach`. Légende sous le graphe (icône + libellé, existant : `.cp-key`). Aucune étiquette sur chaque point.
- **Données** : deloads : `rhythm.ts` `deloadWeeks` (à exporter) ; décisions : `coachJournal()` (`kind`, `status`, `exerciseId`, `at`) filtré par exercice ; pauses : écarts entre `at` successifs.
- **Test** : Vitest `annotationsFor(series, journal, deloads)` ; e2e : la bande deload existe et la bulle cite la décision.

### C. Petits multiples par muscle
- **Quoi** : section « Plus fort par muscle » dans Progrès : une grille 2 colonnes de mini-courbes, une par muscle travaillé (même échelle Y indexée, base 100 au début de période), triées par variation.
- **Spec** : cellule 160 x 72 px, ligne 2 px bone, dernier point 4 px, valeur d'indice (`+8 %`) en chiffres 28 px, libellé muscle mono 12 px ; ligne de référence 100 en `--line` ; muscle en baisse = flèche triangle + `--caution` (icône + texte) ; tap = détail du muscle (liste des exercices + courbe ChartPro agrégée). Pas de couleur par muscle (le libellé suffit : > 8 séries interdit les teintes).
- **Données** : fonction pure `muscleStrength(ctx, sets, since)` : pour chaque exercice avec série, `y/y0`, puis médiane pondérée par le nombre de séries par muscle (`balance.ts` et `muscleExercises` donnent l'association).
- **Perf** : mémoïser par exercice ; 12 muscles x 12 points.
- **Test** : Vitest sur jeu fixe (deux exercices, un muscle commun) ; e2e : tri, tap, libellés a11y « Pectoraux : +8 % de force estimée sur 3 mois ».

### D. Zoom, brosse et comparaison
- **Quoi** : (1) pincer 2 doigts ou boutons +/- et défilement pour zoomer ; (2) puce « Comparer » : superpose la période précédente (même durée) décalée, en trait pointillé `--dust`.
- **Spec** : poignées de brosse (rails de 44 px) sous le graphe dans une mini-vue 32 px ; curseur à un doigt reste la lecture (`touch-action: pan-y` conservé) ; zoom à deux doigts (`pointer` events multiples). La bulle en comparaison affiche deux lignes (« 22 kg » / « avant : 20 kg », delta en mono). Une seule échelle Y obligatoire.
- **Test** : e2e pointer events ; Vitest `windowSeries` et `shiftPeriod`.
- **Risque** : conflit geste scroll vertical ; mitiger par boutons clavier et `Maj+flèches`.

### E. Régularité 26 semaines
- **Spec** : réutiliser `WeekColumns` en 26 colonnes (`GRID_WEEKS`) ; deload = colonne hachurée (motif 45° `--dust`) ; joker = contour pointillé ; objectif = trait. Au tap/flèche : lecture « sem. du 3 nov. : 3 séances sur 3, deload ». Semaine à 0 : cadre 2 px au lieu de moignon.
- **Données** : `regularity()` existant. **Test** : e2e `v4-donnees` étendu au mini.

### F. Calendrier : densité
- **Spec** : dans chaque case, remplissage `--bone` à 3 niveaux d'opacité selon nb de séries (règle visible en légende « peu / moyen / beaucoup », échelle séquentielle d'un seul ton) ; record = coin losange `--pr` 8 px ; deload = barre fine en bas. Vue année : 53 x 7 cases de 6 px, tap = mois. Compteur du mois : séries totales.
- **Données** : `buildHistory` + `calendarMonth` (champ `sets`). **Test** : Vitest niveaux, e2e snapshot du jour.

### G. Justesse du coach dans le temps
- **Spec** : sous la SegmentBar, courbe de `trust.running` (MiniLine, 56 px) avec trait à 100 % et points de décision en ticks ; tap = journal filtré. Légende SegmentBar rendue lisible (retirer `aria-hidden`, l.51 ; conserver `role="img"` avec valeurs complètes).
- **Test** : unité sur `running`, e2e a11y.

### H / I / J (résumé)
| # | Spec | Source | Test |
|---|---|---|---|
| H | Liste d'exercices, tri par `weeklyChange` croissant, ligne : nom, mini-courbe 96x24, badge « STABLE depuis N sem. » (texte + icône, pas la couleur seule) | `series.trend`, `weeklyChange` | tri + libellé |
| I | Frise horizontale des records sur 12 mois : losange `--pr` sur axe mensuel, scrub + tap vers la séance ; groupés par mois si > 40 | `findRecords` | densité, tap |
| J | Barres verticales par semaine pour un muscle, zone cible `[target, upper]` en bande `--slab-2`, ligne cible ; sélecteur de muscle (puces) ; la moyenne 4 sem. de `balance` reste le chiffre | `balance().rows[].weeks`, `targetFor`, `targetUpper` | bornes, a11y |

### K. Transversal
| Sujet | Règle |
|---|---|
| Clavier | tout graphe interactif : slider ARIA (déjà ChartPro/WeekColumns), `Début/Fin`, `Maj+flèche` = pas de 4, `Échap` |
| Tableau | « Voir en tableau » sur **tous** les détails (aujourd'hui seulement ChartPro) : composant `ChartTable` commun |
| Vide (0) | phrase Archivo + action (« Fais une séance de pompes pour voir ta courbe ») ; squelette gris `--ghost`, jamais de courbe fabriquée |
| Épars (1-2 pts) | 1 point : chiffre géant + date (existant) ; 2-3 pts : points tous visibles, pas de tendance ni bande, libellé « Trop tôt pour une tendance » |
| Mouvement réduit | pas de tracé animé ; fondu `--d-2` |
| Contraste | texte < 24 px en `--pr-text` ; tout état ok/alerte avec icône |
| Perf | `$derived` seulement ; décimation > 150 points ; pas de `{#each}` par point au-delà de 40 nœuds |
| Axe | « axe non nul » en note si Y ne démarre pas à 0 |

## 4. Lot recommandé (ordre)

| Ordre | Lot | Fichiers possédés | Tests | Acceptation |
|---|---|---|---|---|
| 1 | A historique complet + décimation | `ui/chart.ts`, `ChartPro.svelte`, `progress/series.ts`, `progress/chart-data.ts` | Vitest decimate/série longue ; e2e 120 séances | « Tout » montre la 1re séance ; 60 fps au scrub ; tableau complet |
| 2 | B annotations | `ChartPro.svelte`, `progress/annotations.ts` (nouveau), `engagement/rhythm.ts` (export seulement) | Vitest annotations ; e2e bulle + légende | Deload, pause, décision coach visibles et dans la bulle, activables |
| 3 | E régularité 26 sem. | `WeekColumns.svelte`, `progres/+page.svelte` | e2e étendu | deload hachuré, semaine vide encadrée |
| 4 | G courbe de justesse + a11y légende | `SegmentBar.svelte`, `progres/+page.svelte` | Vitest running ; e2e | courbe + libellé complet au lecteur d'écran |
| 5 | C petits multiples par muscle | `progress/muscle-strength.ts` (nouveau), `routes/(tabs)/progres/muscles/+page.svelte`, `ui/chart/SmallMultiples.svelte` | Vitest ; e2e | tri par variation, tap -> détail, 12 muscles sans collision |
| 6 | D comparaison de période (sans pincer d'abord) | `ChartPro.svelte`, `ui/chart/period.svelte.ts` | Vitest `shiftPeriod` ; e2e | superposition pointillée + deux lignes de bulle |
| 7 | F calendrier à densité | `routes/historique`, `progress/calendar.ts` | Vitest + e2e | 3 niveaux + légende, losange record |
| 8 | K tableau commun + états vides | `ui/chart/ChartTable.svelte` | e2e a11y | tableau sur chaque détail |

Hors lot (plus tard) : zoom au pincement, vue année, frise des records.

### Esquisse 1 : ChartPro enrichi (détail d'un exercice, 3 mois)
```
 PRESSE EPAULES        FORCE ESTIMEE            4 SEM.  [3 MOIS]  TOUT
 24 kg |                                      ______◆ 24,5
       |                         ▒▒▒▒▒    ___/  ▲
 22    |            ·····..  ___/▒DELOAD▒\_/   coach: charge -10 %
       |   ___/\___/             ▒▒▒▒▒                 ┊
 20    |__/                                            ┊ (scrub)
       +--------------------------------------------------------
        oct.        nov.   | PAUSE 3 SEM |   dec.
 LEGENDE  ◆ record   ▒ deload   ▲ décision coach   - - tendance
 [Voir en tableau]     14 déc. · 23 kg x 12 · 2 en réserve  ◆
```

### Esquisse 2 : petits multiples par muscle (indice 100)
```
 PLUS FORT PAR MUSCLE       3 MOIS (indice 100 = début)
 ---------------------------------------------------------
 PECTORAUX      +8 %   |  DOS           +5 %   
  ___/‾‾‾‾\__/ ·       |   __/‾‾‾/‾‾‾ ·
 ---- 100 ------        |  ---- 100 ------
 JAMBES         +1 %   |  EPAULES  ▲   -3 %  (à surveiller)
  ‾‾‾‾‾‾‾‾‾‾‾‾ ·        |  ‾‾‾\__/\___ ·
 ---- 100 ------        |  ---- 100 ------
 tap = exercices du muscle + courbe agrégée
```

## 5. À éviter

1. Introduire une bibliothèque de graphiques ou une palette catégorielle par muscle : 9+ teintes interdites, libellé direct suffit.
2. Double axe (force et volume sur un même graphe) : deux graphes alignés sur le même X (petits multiples).
3. Étiqueter chaque point, ou animer le tracé en continu : valeurs au scrub seulement.
4. Rouge/jaune pour autre chose que record/action : `--caution` + icône pour les alertes, jamais `--pr` pour une baisse.
5. Courbes « streak » ou comptes de séances manquées (tonalité culpabilisante interdite, vision §7) ; ne pas interpoler les pauses.
