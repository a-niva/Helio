# Correctif « espacements, encombrement, hiérarchie » (conception, sans code)

> 18/12/2026. Source : la revue Sonnet `refonte/investigations/revue-visuelle.md`, vérifiée par le pilote sur les planches `refonte/captures/revue-1-seance.png`, `revue-2-jour-donnees.png` et `revue-3-calmes.png`.
> Les écrans de repos S07 et S07P sont en cours de refonte dans le lot L10 (`refonte/08-repos.md`), et ils n'apparaissent ici que pour la cohérence.

## 1. Vérification des critiques

**Confirmées** (les planches les montrent) :
- **Bandes mortes avant le dock :** S04, S05, S22, S11 et S20 (environ 340 px vides sur S20).
- **Bandeau Annuler par-dessus le dock :** sur S04 et S22, il recouvre la rangée « Régler · ⋯ », qui devient inaccessible pendant 5 s.
- **Titres coupés :** S05, S07P, S10, S03.
- **Accent « Ê » qui touche la ligne au-dessus :** S25 « PRÊT ».
- **Cinq façons différentes de montrer une sélection**, dont un contour **bleu** sur la réserve choisie (S07, S23).
- **Bouton secondaire répété sur chaque ligne :** « Passer » ×5 sur S10, boutons du journal S14.
- **Bleu utilisé en texte ou en valeur de 28 px :** phrase du coach sur S02, valeurs sur S21 et S09.
- **Étiquettes de moins de 13 px dans les mini-graphiques :** S12 équilibre ; puces de charge de 22 px sur S18.
- **Doublon de régularité sur S12** : « 5/6 sem. » à côté de « 5 semaines d'affilée ».
- **Données du Pourquoi ? en mono, alignées à droite, sur 2 ou 3 lignes :** S14.
- **« PROGRESSION PAR » collé au bord droit :** S13.
- **Contenus coupés net sous le dock, sans signe de défilement :** S01 étape 3, S25, S14, S03.
- **Zone du coach trop dense sur S02** : 5 blocs et 4 filets en 280 px, étiquette sur 2 lignes.
- **S06 non capturé** : défaut du banc, à réparer.

**Écartées :**
- **« Couleurs hors palette »** : les pastilles vert, rose et sarcelle sont les **teintes des muscles** (jetons `--m-*`, toujours accompagnées du nom du muscle), et le triangle ambre est `--caution` accompagné de son libellé. Les deux sont voulus.
- **« Rouge partout »** sur S17 et le détail de S12 : c'est un **artefact du jeu fictif**, qui bat un record à chaque séance. Avec de vraies données, les records sont rares.
- **Filets de liste sur S19 et S16** : un filet entre les lignes d'une liste est le motif normal d'une liste. On ne le retire pas. On retire en revanche les filets **autour d'éléments isolés**.
- **Bulle qui couvre la courbe** (S12, détail) : c'est l'état de lecture au doigt capturé en plein geste, conforme au design.
- **« Terminer la séance » destructif** (S26) : il termine proprement en passant par le bilan, et n'a rien de destructif.

## 2. Règles système (à appliquer partout)

| # | Règle | Détail chiffré |
|---|---|---|
| R1 | **Écran en trois zones : tête, corps flexible, pied** | Le pied (dock et bandeau d'annulation) est **dans le flux**, jamais par-dessus. Le corps prend la hauteur restante (`flex: 1`) et **centre verticalement** son groupe principal quand il reste de la place. Plus aucune bande morte. |
| R2 | **Des chiffres qui profitent de la hauteur** | Valeurs des commandes ± en série : `clamp(96px, 13dvh, 132px)`. Compteur posé : il garde son plafond `cqi` en largeur (R2-1) et gagne en hauteur s'il y en a. |
| R3 | **Bandeau d'annulation dans un emplacement réservé** | Le bandeau s'insère entre le corps et le dock, et le corps rétrécit d'autant. Il ne recouvre jamais un bouton. Un seul composant, une seule hauteur (56 px en main, 72 px en posé). |
| R4 | **Les filets séparent des zones ou des lignes de liste, jamais un élément seul** | Au plus 3 filets de zone par écran, hors lignes de liste. Entre deux groupes : 24 px d'espace. Dans un groupe : 8 px. Pas de filets au-dessus et au-dessous d'une seule ligne (par exemple « Mercredi : … » sur S04). |
| R5 | **Une seule façon de montrer une sélection** | Fond `--bone`, texte `--floor`. Pas de coche, pas de contour épais, **jamais de bleu**. Vaut pour les puces, la réserve, les segments, les cartes de l'onboarding et les jours. Le contour de 2 px est réservé à « aujourd'hui » dans la bande des jours. |
| R6 | **Deux niveaux d'action secondaire** | (a) **Bouton en contour** : au plus un, dominant, par écran ou par feuille. (b) **Action texte** : Archivo 600, `--bone`, cible de 44 px (56 en séance), sans contour ni soulignement. Les actions répétées sur chaque ligne d'une liste sont **toujours** des actions texte. |
| R7 | **Le bleu ne sert qu'à la pastille** | Les valeurs proposées par le coach sont en `--bone`, avec une `CoachBadge` si quelque chose change. Aucune phrase ni valeur entière en bleu. **Exception** : la valeur principale de la feuille Pourquoi ?, dont c'est le sujet. |
| R8 | **Titres** | Pour les titres sur plusieurs lignes, l'interligne passe de 0,92 à **1,0**, ce qui laisse de la place aux accents (« PRÊT »). Le nom d'exercice en séance tient sur **2 lignes au plus**, et descend en 32 px s'il ne tient pas en 40 px, au lieu d'être coupé sur une ligne. En posé, même règle dans la zone de contexte. |
| R9 | **Signe de défilement** | Un fondu de 24 px (`--floor` vers transparent) au-dessus de tout dock collant, quand le contenu continue dessous. Un fondu de 24 px au bord droit des rangées de puces qui défilent. |
| R10 | **Lignes de liste dans une feuille** | Dans les feuilles (S03, S10, S09), le titre de ligne passe sur **2 lignes** (`wrap`) au lieu d'être coupé. La valeur à droite passe de 28 à **22 px**, pour que le nom reste devant. |
| R11 | **Rien sous 13 px, pas de phrase en mono** | Mini-graphiques : étiquettes de 13 px au moins, 4 lignes au plus, puis « +n ». Données du Pourquoi ? : date en étiquette au-dessus, valeurs en Archivo alignées à gauche. Résumé de l'historique en Archivo. |

## 3. Correctifs par écran (au-delà des règles)

| Écran | Correctif |
|---|---|
| S04 et S22 | R1, R2, R3. « Dernière fois » passe juste au-dessus du dock, sans filets (R4). Le losange `◆` après « 3 en réserve » devient une cible de 56 px, visible à 16 px. |
| S05 | R1 : le groupe compteur et colonne est centré verticalement, et la consigne est rattachée au pied (au-dessus de l'état du micro). R8 pour le titre. |
| S11 | R1 : le groupe chiffre et étiquettes est centré. « SÉRIES » se place sous le chiffre, aligné à gauche. « 1 MIN » devient « {durée} min » en Archivo, à côté. « Reprendre la séance » devient une action texte (R6). |
| S20 | R1 : le bloc pictogramme, titre et texte est centré dans le corps, et le pictogramme passe à 120 px. |
| S26 | « Reprendre la séance » en jaune, « Terminer la séance » en contour, « Voir la séance » en action texte (R6). |
| S10 | « Passer » et « Reprendre » deviennent des actions texte (R6), titres de ligne sur 2 lignes (R10). L'étiquette « EN COURS » passe sous le titre. |
| S09 | Valeurs en os (R7). La phrase « même mouvement, faisable avec ton matériel », répétée, devient une ligne d'en-tête unique de la zone. « Passer » en contour, « Reporter en fin » en action texte. |
| S02 | **Zone du coach simplifiée :** <ul><li>ligne du changement en os, avec une pastille (« +2 reps ») ;</li><li>« Semaine plus légère proposée » sur une ligne, suivie d'un chevron ;</li><li>« Ta forme » en étiquette, avec « facultatif » à droite (`aside`), sur une ligne ;</li><li>« Voir et ajuster la séance › ».</li></ul>2 filets au plus. Le bouton `⋯` passe à 44 px. |
| S03 | R10, R9, R5 pour les puces de durée (fin du chevron « ⌄ » qui fait croire à une liste déroulante). « Modifier l'ordre » devient une action texte. |
| S12 | Mini-graphique d'équilibre selon R11. Carte de régularité : le chiffre-réponse donne « 5/6 sem. », et la phrase donne l'objectif (« Objectif : 3 séances par semaine ») au lieu de répéter la régularité. |
| S12 équilibre | Zone cible en `--slab-2`, à la place du vert sombre invisible. |
| S13 | La grille des chiffres clés passe à une étiquette sur une ligne (« PROGRESSION » seul). Le graphique utilise toute la largeur. La légende tient sur une ligne. |
| S14 Pourquoi ? | R11 pour les données, R9. Les actions restent dans un dock collant de la feuille. |
| S14 journal | Les actions deviennent des actions texte alignées à droite (R6). « Remettre avant » devient « Remettre » quand la valeur n'est pas connue. |
| S17 | Résumé du mois en Archivo (R11). |
| S18 | Puces de charge de 36 px de haut au moins, avec un texte de 13 px. Si elles se touchent, 44 px. |
| S21 | Valeurs en os avec pastille (R7). « Plus tard » en action texte (R6). |
| S25, S01 étape 3 | R8 (accent) et R9 (fondu au-dessus du bouton). |
| S15 | Marge haute du titre racine alignée sur celle des autres écrans à onglets. |
| Banc | Réparer la capture de S06 : la séance du jour commence par un maintien, et le parcours capture désormais l'écran isométrique au premier exercice. |

## 4. Découpage pour le développement (plus tard, sur validation)

| Lot | Contenu | Fichiers principaux |
|---|---|---|
| E1 Système | R4, R5, R6 (composant `TextAction`), R8, R9 (composant `ScrollFade`), R10, R11, et l'emplacement du bandeau (R3) | `src/lib/ui/` (`Chip`, `RirPills`, `Segmented`, `ListRow`, `Button`, jetons, `motion.css`), `seance/+layout.svelte` |
| E2 Séance | R1 et R2 sur S04, S05, S22, S11, S23 et S26, plus S10 | `src/routes/seance/**` (après fusion de L10) |
| E3 Données et écrans calmes | R7 et les correctifs du §3 pour S02, S03, S09, S12, S13, S14, S17, S18, S20, S21, S25, S01 et S15, plus le banc S06 | `src/routes/(tabs)/**`, `src/lib/today/`, `src/lib/ui/chart/`, routes calmes, `scripts/design-capture.mjs` |

E1 part en premier, parce qu'il fournit les composants. E2 et E3 suivent en parallèle.
