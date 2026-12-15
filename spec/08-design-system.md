# 08 — Design system

> Fait autorité sur : l'apparence et la sensation (couleurs, typographie, composants, mouvement, son, haptique).
> Implémentation de référence : [`mockups/style.css`](../mockups/style.css).

## Direction artistique : « Fonte & Craie »

L'univers emprunte au matériel de musculation : disques olympiques calibrés, signalétique industrielle peinte au pochoir, tickets de pesée, craie sur tapis de caoutchouc. **Réévaluée pour un usage à la maison, elle est conservée** pour trois raisons : le code couleur des disques est immédiatement lisible, son contraste sert la lecture à distance de la posture posée, et ses formes simples restent lisibles en mouvement.

**Volontairement absents :** dégradés décoratifs, verre dépoli, ombres portées décoratives, émojis, illustrations 3D, cartes empilées uniformes, mise en page de tableau de bord SaaS.

## Couleurs

Les couleurs fonctionnelles reprennent le code international des disques de compétition.

| Jeton | Sombre (seul thème livré) | Clair (réservé, non livré) | Rôle |
|---|---|---|---|
| `--floor` | `#11110F` | `#F4F1EA` | Fond |
| `--slab` / `--slab-2` | `#1B1A17` / `#25231F` | `#E8E3D8` / `#DCD6C9` | Surfaces, champs |
| `--line` | `#34312B` | `#B9B2A4` | Filets |
| `--bone` | `#F2EDE3` | `#11110F` | Texte principal (≈ 16:1) |
| `--dust` | `#A39D92` | `#4A463F` | Texte secondaire (≥ 7:1) |
| `--plate` | `#FFC21A` | `#E0A800` (fond) + texte `#11110F` | Action principale (disque 15 kg) |
| `--coach` | `#7FB2FF` | `#1D5FD0` | Valeurs et voix du coach (disque 20 kg) |
| `--pr` | `#FF4B2B` | `#C92A10` | Records, prudence (disque 25 kg) |
| `--ok` | `#5BC27A` | `#1F7A3E` | Réussite, objectif atteint (disque 10 kg) |
| `--posed` | `#000000` | — | Fond de la posture posée (OLED) |

**Thèmes :** seul le thème sombre est livré. Toute couleur d'un composant passe par une variable `--*` (jamais de valeur en dur, jamais de `rgba()` calculé hors jetons) ; les jetons sont déclarés sur `:root` et pourront être redéfinis sous `[data-theme="clair"]` sans toucher aux composants. Les valeurs claires ci-dessus servent de point de départ.

**Règles :** le bleu signifie toujours « proposé par Helio » (valeur, voix, explication) ; le rouge est réservé aux records et à la prudence ; une couleur n'est jamais le seul porteur d'information (toujours accompagnée d'un libellé ou d'une forme).

**Muscles :** 8 teintes désaturées, attribuées dans un ordre fixe (jamais réattribuées par un filtre), utilisées seulement sur la carte de récupération, la bibliothèque et les barres de volume.

## Typographie

| Usage | Police | Tailles | Pourquoi |
|---|---|---|---|
| Chiffres, titres | **Big Shoulders Display** 800–900 | 40 / 56 / 96 / 180 px | Condensée : des chiffres énormes qui tiennent en largeur |
| Texte | **Archivo** 400–700 | 13 / 15 / 17 px | Grotesque robuste, lisible en petit |
| Étiquettes, données | **JetBrains Mono** 500–700 | 11 / 12 / 14 px | Chiffres tabulaires, effet « ticket de pesée » |

**Auto-hébergement :** sous-ensembles WOFF2 précachés ; `font-display: swap` ; polices de repli avec `size-adjust` et `ascent-override` réglés pour que le remplacement ne décale pas la mise en page.

## Postures

| | En main (S04) | Posée (S05) |
|---|---|---|
| Distance de lecture | 30–40 cm | 1,5–2,5 m |
| Chiffres | 96 px | 160–180 px |
| Cibles | Steppers 64 px, bouton principal 88 px, tiers inférieur | Écran entier = une cible (tap = valider, glisser vers le bas = annuler) |
| Information | Tableau des séries, rappel, actions secondaires | Exercice, charge, compteur de reps, cible, numéro de série, état vocal |
| Fond | `--floor` | `--posed` (noir pur) |
| Commande principale | Pouce | Voix |

## Composants

| Composant | Spécification |
|---|---|
| Bouton principal | 72 ou 88 px de haut, pleine largeur, `--plate`, libellé en Big Shoulders capitales, liseré inférieur sombre de 4 px (effet « marche ») |
| Bouton secondaire | 56 px, contour de 2 px `--line` |
| Stepper | Carré de 64 px, `--slab-2` ; appui long = répétition accélérée (300 ms, puis 80 ms) |
| Pastilles | 56 px de haut ; état actif plein `--plate` ; état proposé par le coach : contour `--coach` |
| Ligne de liste | 56 px minimum, filet inférieur ; jamais de carte |
| Note du coach | Filet gauche de 3 px `--coach`, texte 15 px |
| Feuille basse | Poignée de 44 × 4 px ; fermeture par glissement ; 85 % de hauteur maximum |
| Bandeau d'annulation | Bas d'écran, 5 s, barre de temps qui se vide, « Annuler » en `--plate` |
| Anneau de repos | Anneau de 18 px façon disque, graduations intérieures, centre en Big Shoulders 88 px |
| Anneau vocal | 6 états (voir S22) ; diamètre 64 px en posture posée, 20 px dans l'en-tête en main ; pulsation pilotée par le niveau sonore du micro |
| Compteur vocal | Big Shoulders 180 px ; gris tant que rien n'est compté, blanc dès le premier nombre, vert au-delà de la cible ; impulsion de 120 ms à chaque nombre ; défilement rapide des nombres comblés |
| Tampon record | Cadre double `--pr`, rotation -5°, Big Shoulders capitales |
| Bande hachurée | Diagonales `--plate` / `--floor` de 9 px, 6 px de haut : signale le mode séance |
| Carte de récupération | Silhouette au trait de 2 px, muscles remplis selon 3 niveaux |

## Textes longs et unités

- Noms d'exercice : 2 lignes maximum, puis réduction de la taille jusqu'à 80 %, puis troncature avec nom complet à l'appui long.
- Charges : jusqu'à 6 caractères (`2 × 24`) sans réduction ; au-delà, réduction automatique.
- **Jeu de chaînes de test obligatoire** : « Développé couché incliné aux haltères prise neutre », `2 × 22,5 kg`, `1:30`, compteur à 3 chiffres (100 reps).

## Mouvement

| Usage | Durée | Courbe |
|---|---|---|
| Retour de tap | 120 ms | Sortie rapide |
| Série validée (ligne qui « tombe ») | 160 ms | Ressort amorti |
| Bascule de posture | 300 ms (fondu + mise à l'échelle des chiffres) | Entrée-sortie |
| Feuille basse | 200 ms | Ressort amorti |
| Anneau de repos | Continu, linéaire | — |

Avec `prefers-reduced-motion` : fondus seulement, aucune translation.

## Langage sonore et haptique

| Événement | Son | Vibration (Android) |
|---|---|---|
| Série validée | « Clac » sec (disque posé), 80 ms | 20 ms |
| Commande vocale comprise | « Tac » grave, 60 ms | 15 ms |
| Commande non comprise | Deux notes descendantes | — |
| Nombre compté | Aucun son : le chiffre suffit, un son par rep deviendrait pénible | — |
| Relance du micro | Aucun son : la relance est invisible | — |
| Repos : 10 s restantes | Tic discret (verbosité complète) | — |
| Fin de repos | Deux coups métalliques | 2 × 60 ms |
| Décompte isométrique (3-2-1) | Trois tics, le dernier plus aigu | — |
| Record | Disque qui tombe + résonance, 600 ms | 40-80-120 ms croissant |
| Annulation | Glissement inversé | 10 ms |

Les sons sont courts, percussifs et métalliques (timbre distinct de la voix et de la plupart des musiques), et tous désactivables. Chaque annonce vocale est précédée d'un son pour attirer l'attention.

## Iconographie

Trait de 2 px, extrémités carrées, grille de 24 px, jeu restreint d'environ 30 icônes ; aucune icône n'est utilisée sans libellé dans la boucle de séance.
