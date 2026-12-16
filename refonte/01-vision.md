# Helio — Vision v4 « Tableau d'affichage »

> Fixée le 16/12/2026 d'après les choix de l'utilisateur sur `refonte/maquettes/choix-v1.html` : **1B 2A 3B 4A 5C 6A 7A (avec du 7C) 8C 9C 10C 11C 12B 13C 14A**.
> Elle sert de référence à tous les lots des vagues 2 et 3. En cas de conflit avec `spec/` ou `AUDIT-UX.md`, **ce document prévaut**.
> Priorité explicite de l'utilisateur : des **data-visualisations** propres, léchées, sobres mais claires, et riches quand on creuse (interaction).

## 1. Concept

**Un panneau de stade dans le salon.**
- **Fond :** noir pur.
- **Zones :** fixes, séparées par des filets, sans cartes flottantes.
- **Chiffres :** condensés, énormes, posés sur leur « fantôme » de segments éteints.
- **Couleur :** une seule couleur pour agir (jaune), une pour le coach (bleu, en pastille), une pour les records (rouge).
- **Moments forts :** festifs.

L'interface reste nette hors séance et devient brutalement lisible en séance.

## 2. Arbitrages entre les choix

| Tension | Décision | Raison |
|---|---|---|
| 1B montrait des chiffres **ambrés** et un orange d'action ; 4A garde le **jaune** pour agir | Chiffres en **blanc os**, jamais ambrés. Le jaune reste réservé à l'action. Le caractère « panneau » vient des zones, des filets, des capitales condensées et des **segments fantômes** derrière les grands chiffres | L'ambre et le jaune voisins brouilleraient le sens du jaune |
| 3B montrait une barre d'avancement jaune | Barre d'avancement **remplie en os**, sur un rail `--slab-2` | Jaune = action seulement |
| 10C montrait un en-tête de carte jaune **et** un bouton Démarrer jaune | **La carte est le bouton** : un seul bloc jaune, toute la carte démarre la séance | Une seule action jaune par écran |
| 7A (tout visible) contre 7C (remplissage plein écran) | **Entre-deux** : les informations de 7A restent, réorganisées. Le fond se remplit de bas en haut comme un sablier, et le minuteur géant domine (§5.3) | Valeur de 7A, lecture sans lire de 7C |
| 9C « Bien joué » en jaune | Titre en os. Le rouge est réservé au chiffre des records | Jaune = action |

## 3. Jetons v4 (sombre par défaut, 14A ; le thème clair reste disponible)

| Jeton | Sombre | Clair | Rôle |
|---|---|---|---|
| `--floor` | `#000000` | `#f4f2ec` | Fond (noir pur) |
| `--slab` | `#0e0e0c` | `#ffffff` | Zone pleine (rare) |
| `--slab-2` | `#1b1a17` | `#e6e2d8` | Rails, remplissage du sablier, boutons tonaux |
| `--line` | `#2c2a26` | `#cfcabe` | Filets des zones, contours (6A) |
| `--bone` | `#f5f1e8` | `#11110f` | Texte et chiffres |
| `--dust` | `#9d988e` | `#5b574f` | Texte secondaire (au moins 4,5 sur `--floor`) |
| `--ghost` | `#16140f` | `#ebe8df` | Segments éteints derrière les grands chiffres |
| `--action` | `#ffc21a` | `#e0a400` | Action principale seulement (4A) |
| `--coach` | `#7fb2ff` | `#1f5fd0` | Pastille du coach (5C) |
| `--pr` | `#ff4b2b` | `#d42a10` | Records |
| `--ok` | `#5bc27a` | `#23864a` | Objectif atteint |

- **Rayons (6A) :** zones 0 ; boutons et puces `--r-1: 2px`. Aucune carte arrondie.
- **Contours :** 2 px `--line` pour les boutons secondaires et les puces ; 1 px `--line` pour les filets de zone.
- **Ombres :** aucune, sauf le liseré bas des boutons pressables (existant).

## 4. Typographie (2A : capitales condensées partout)

| Style | Valeur | Usage |
|---|---|---|
| Écran | Big Shoulders 900, 48/0.92, capitales | Titre d'écran, nom de séance |
| Section | Big Shoulders 800, 28/1, capitales | Questions de Progrès, titres de zone |
| Chiffres | Big Shoulders 800 : géant (min(240 px, 50cqi)), 120, 88, 40, 28 | Toujours tabulaires |
| Texte | Archivo 500, 17/1.45 | Phrases, noms d'exercice dans les listes (600) |
| Petit | Archivo 500, 15/1.4 | Secondaire |
| Étiquette | JetBrains Mono 600, 12, capitales, approche 0.1em | Étiquettes de zone, axes, données tabulaires |

**Règle :** le mono ne sert **jamais** à écrire une phrase. Une phrase est en Archivo. 5 styles au plus par écran, chiffres géants exclus.

## 5. Écrans

### 5.1 En-tête de séance (3B)
- **La bande de chantier disparaît.**
- L'en-tête mesure 56 px : Pause (56 px) · barre d'avancement de 6 px (exercices faits / total, remplie en `--bone`) · « Exo 2/9 » en étiquette.
- L'état du micro n'apparaît que s'il est anormal (coupé ou refusé alors que la voix est activée), à la manière d'un cockpit sombre.

### 5.2 Compteur posé (8C)
- Le chiffre est à gauche, en géant, sur ses segments fantômes « 88 » (`--ghost`). À droite, une **colonne** de 44 px :
  - rail `--slab-2`, remplissage `--bone` proportionnel à `compte / max` ;
  - deux traits de 3 px qui débordent de 10 px, aux hauteurs de min et max, avec leur valeur en étiquette ;
  - au-delà du max, le remplissage passe en `--ok`.
- Avant le comptage, le chiffre montre la valeur prévue, avec la mention « prévu » (règle : ce qui est affiché est ce qui sera enregistré).

### 5.3 Repos : entre-deux 7A et 7C
- **Le fond se remplit de bas en haut** en `--slab-2`, proportionnellement au temps écoulé. Le minuteur géant (Big Shoulders 800, 150 px, segments fantômes) est centré dans le tiers supérieur. On voit de loin où l'on en est, sans lire.
- **Les informations de 7A restent toutes**, dans cet ordre, sur le fond :
  1. **Correction :** ligne « Série 1 · 10 reps » avec − et + (56 px), en haut.
  2. **Minuteur**, et sous lui « repos habituel 2:00 » en `--dust`.
  3. **Ensuite :** une ligne pleine largeur entre deux filets, étiquette « ENSUITE · SÉRIE 2/3 », puis la valeur en chiffres de 28 px. Une pastille du coach si la valeur change.
  4. **Réserve :** « Il t'en restait combien ? » et 5 puces en contour (48 px de haut, 56 px de cible).
  5. **Charge :** uniquement si elle change (le schéma des disques de S23 en petit).
  6. **Bandeau Annuler :** fond `--slab-2`, texte os ; plus jamais une barre claire.
  7. **Dock :** −15 s · +30 s · Passer, tous en contour (aucune action jaune pendant le repos).
- **S23** (changement d'exercice) et **S08** (charge) utilisent la même grille. La carte « Ensuite » s'agrandit avec le nom du nouvel exercice et le schéma des disques.
- **En posture posée (S07P) :** même fond qui se remplit, minuteur géant seul, et une ligne « Ensuite ».

### 5.4 Série en main (S04)
- Avec le nouvel en-tête, le nom de l'exercice passe en titre d'écran sur 2 lignes au plus, en 40 px.
- Les valeurs proposées par le coach sont neutres (os). Une **pastille** (5C) apparaît seulement si le coach a changé quelque chose : « ↑2 kg », « +1 rep ». Un tap sur la pastille ouvre Pourquoi ?.
- Le vide central est comblé par « Dernière fois » devenu une ligne de comparaison : « Jeudi : 18 kg × 11 ».

### 5.5 Bilan (9C)
- **Avec record :**
  - titre « BIEN JOUÉ » (écran, os) ;
  - le **nombre de records** en chiffres géants `--pr`, avec le tampon animé ;
  - la liste des records en lignes (« Squat gobelet · 22 kg × 12 ») ;
  - durée et séries en étiquette ;
  - puces de ressenti, et « Terminer » en jaune.
- **Sans record :** même structure, mais le chiffre géant est le **nombre de séries** en os, et le titre devient « SÉANCE COMPLÈTE ». Sobre, sans tampon.

### 5.6 Aujourd'hui (10C)
- **De haut en bas :**
  1. date et « 1/3 cette semaine » en étiquette ;
  2. bande des 7 jours ;
  3. espace flexible ;
  4. **la carte-bouton** ;
  5. espace flexible ;
  6. onglets.
- **La carte-bouton :**
  - un bloc `--action` pleine largeur, avec l'étiquette « PROCHAINE SÉANCE », le nom de séance en titre d'écran (48 px, `--on-action`), « 44 min · 9 exercices », puis la ligne « DÉMARRER ▶ » ;
  - sous le bloc, une zone `--slab` porte une ou deux lignes du coach : ce qui change (« Plus lourd au squat : +2 kg »), et la proposition d'allègement s'il y en a une, avec un lien « Voir ».
- **Toucher la zone du coach** ouvre la feuille « La séance » : liste complète, durée et ordre (Préparer y sera fusionné plus tard).
- **Jour de repos :** la carte est en contour, sans jaune (« Repos aujourd'hui · prochaine séance vendredi »).

### 5.7 Progrès (12B), avec un soin particulier pour la data-visualisation
- **Écran :** 4 cartes-réponses, posées en zones et séparées par des filets. Chaque carte donne une étiquette-question, **un chiffre-réponse** (40 px), une phrase courte et un **mini-graphique à l'échelle** :
  - progression : courbe avec le dernier point marqué ;
  - équilibre : barres par muscle, avec la cible en trait ;
  - régularité : 8 semaines en barres, avec l'objectif en trait ;
  - justesse du coach : barre empilée gardé / modifié / refusé.
- **Toucher une carte** ouvre la vue détaillée, avec un **graphique interactif** (composant partagé `ChartPro`) :
  - **Lecture au doigt :** glisser horizontalement déplace un curseur vertical. Une bulle donne la date, la valeur et le détail (séries de la séance, réserve), et une vibration `tap` marque chaque point franchi.
  - **Période :** puces « 4 sem. · 3 mois · Tout ».
  - **Repères :** une bande de variation habituelle (coach à 14 %), le meilleur point marqué d'un losange `--pr`, et la tendance sur 4 semaines en pointillé.
  - **Axes :** graduations rondes, étiquettes en mono tabulaire, grille horizontale à peine visible (`--line` à 50 %), sans cadre.
  - **Sous le graphique :** la liste des séances de la période, qu'on touche pour ouvrir la séance.
  - **Accessibilité :** un tableau équivalent est accessible (« Voir en tableau »), et la navigation au clavier se fait par les flèches.
- **La fiche exercice (S13)** reçoit le même `ChartPro` : charge × reps estimée dans le temps, records marqués.

### 5.8 Historique (13C)
- Un **calendrier mensuel** : grille de 7 colonnes, case carrée par jour.
  - séance faite : `--bone` ;
  - séance avec record : `--pr` ;
  - aujourd'hui : contour de 2 px ;
  - jour à venir prévu : contour pointillé.
- Les mois défilent par balayage horizontal et par flèches.
- **Toucher un jour** affiche sa séance sous la grille (nom, durée, séries, records, puis « Voir le détail » vers les séries corrigeables).
- **Sous la grille,** un résumé du mois : séances, records, régularité.

### 5.9 Écrans calmes (Plan, Bibliothèque, Réglages, Matériel)
Mêmes zones à filets, titres en capitales (2A), lignes de liste en Archivo, étiquettes en mono, contours de 2 px. Pas de recomposition dans cette vague, seulement les jetons.

## 6. Mouvement (11C : festif, mais seulement aux bons moments)

| Moment | Animation | Durée | Haptique et son |
|---|---|---|---|
| Rep comptée (posé) | Le nouveau chiffre arrive à l'échelle 1,4, rebondit à 0,92 puis 1,06 et se pose à 1. Une onde (anneau os de 6 px) s'étend de 0,6 à 1,25 en s'effaçant | 320 ms (`--e-spring`) | existant |
| Série validée | Coche et « Série enregistrée » en tampon : échelle 1,8 et −8° vers échelle 1 et −4° | 280 ms | `validate` |
| Record | Tampon « RECORD » `--pr` au même geste, plus une onde rouge | 360 ms | `record` (vibration et son) |
| Fin de séance (bilan avec record) | Le chiffre des records compte de 0 à N, puis tampon | 600 ms | `record` |
| Sablier du repos | Le fond monte en continu (sans saut) ; les 10 dernières secondes, le chiffre pulse une fois par seconde | continu | `rest_end` |
| Tout le reste | Fondus et glissements courts du catalogue existant | `--d-2`, `--d-3` | — |

**Mouvement réduit :** aucun rebond, aucune onde ; fondu `--d-2` ; le sablier se met à jour par paliers de 10 %.

## 7. Ce qui ne change pas
Le moteur du coach, le journal d'événements, la voix, les règles d'accessibilité (cibles de 56 px en séance, contraste) et le lexique (lot R4).
