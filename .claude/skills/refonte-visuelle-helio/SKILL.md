---
name: refonte-visuelle-helio
description: Audit systématique de l'expérience Helio telle qu'elle est rendue (captures réelles de tous les écrans, états, thèmes, postures, jeux de données, parcours, mouvement, fluidité, textes affichés et parlés, sons, vibrations), puis nouvelle vision de design cohérente et refonte écran par écran, avec validation de l'utilisateur à chaque étape. Utiliser pour juger ou élever la beauté, la hiérarchie, les espacements, les couleurs, les animations, les retours, la fluidité, la navigation ou les textes de l'app construite. Pour un audit de la spec ou des maquettes, utiliser audit-ux-helio.
---

# Refonte visuelle et d'expérience Helio — méthode

## Pourquoi cette skill existe
Les lots ont été validés pour leur **conformité** : tests verts, écrans proches des maquettes. Être conforme ne suffit pas pour être beau, fluide ou mémorable. Les audits précédents avaient six angles morts :
1. Ils regardaient des maquettes, pas l'app rendue.
2. Ils cherchaient des défauts, sans proposer de vision.
3. Ils ne voyaient qu'un état, un thème et une taille d'écran, sans le mouvement ni la fluidité.
4. Ils jugeaient chaque écran seul, jamais les parcours ni la navigation.
5. Un seul regard jugeait, toujours le même.
6. La spec n'était jamais remise en question.

Cette skill traite les six. **Règle d'or : 3/5 = conforme. Le but est 4 ou 5.**

## Périmètre : tout ce que l'utilisateur voit, entend ou sent
- **Écrans S01 à S26** (`spec/01-ecrans.md`), feuilles, toasts, bandeaux.
- **Identité** (S00) : icône, écran de lancement, couleur de la barre système, bandeau de mise à jour, mode installé ou navigateur.
- **Parcours et navigation :** carte des écrans, onglets, profondeur, retour Android, impasses, nombre de taps.
- **Mouvement et fluidité :** transitions, micro-interactions, états pressés, images par seconde, saccades, démarrage à froid.
- **Retours non visuels :** vibrations (`src/lib/device/haptics.ts`), sons (`sounds.ts`), phrases parlées (`speaker.ts`), états de la voix (S22).
- **Textes :** affichés et parlés, erreurs, états vides, nombres, unités, dates (`src/lib/ui/strings.fr.ts`, `format.ts`).
- **Contenu :** chaque information affichée se justifie au moment où elle apparaît, et aucune ne manque.
- **Temps long :** l'app au premier jour, à 6 semaines, à 100 séances, et au retour d'une absence.
- **Contextes :** 360 et 412 px, paysage pour les écrans posés, police système agrandie, zones sûres, lumière forte, 1,5 m de distance.

## Livrables (dossier `refonte/` à la racine ; `refonte/captures/` ignoré par git)
| Fichier | Contenu |
|---|---|
| `refonte/captures/` | Captures PNG, planches, bandes de mouvement, films de parcours, `mesures.json`, `index.md` |
| `refonte/00-constat.md` | Carte de navigation critiquée, parcours, notes par écran et par axe (`grille.md`), défauts transversaux, synthèse des regards |
| `refonte/01-vision.md` | Concept, langage v4, décisions, écarts assumés à la spec |
| `refonte/maquettes/` | `tokens-v4.css`, directions de la phase 3, une maquette HTML v4 par écran (ne jamais modifier `mockups/`) |
| `refonte/fiches/NN-*.md` | Une fiche par écran (`fiche-ecran.md`) |
| `refonte/02-lots.md` | Lots exécutables (forme de `AUDIT-UX.md` §2) et ordre d'exécution |

## Garde-fous
- **Données fictives uniquement.** Ne jamais utiliser un export réel de l'utilisateur (la recette L17 en produit) dans une capture, une requête, une maquette ou une recherche. Aucun secret.
- Pas de code applicatif avant la phase 5. Les phases 1 à 4 ne produisent que le banc de capture et les maquettes HTML.
- `mockups/` et `spec/` ne changent qu'en phase 5, quand la vision validée les remplace.
- **Contraintes dures** (non négociables) :
  - un seul utilisateur, à la maison ;
  - lisible à 1,5 m, essoufflé, mains moites ;
  - le doigt suffit toujours, la voix est un plus ;
  - fonctionne hors ligne ;
  - 150 Ko de JS initial ;
  - aucun backend ;
  - jamais culpabilisant ;
  - le coach reste explicable.
- **Tout le reste est révisable,** à condition de le signaler à l'utilisateur : palette, polices, bande jaune et noire, structure des onglets, mise en page posée, principes P13 à P18, existence ou fusion d'écrans.
- **Pas de changement pour le principe.** Un écran déjà à 4 sur un axe ne change sur cet axe que pour la cohésion.

## Budget par défaut : passe sobre
La passe complète (matrice entière, variantes, 9 regards) coûte trop cher pour ce qu'elle apporte. **Par défaut, faire la passe sobre :**
- `node scripts/design-capture.mjs --quick` : environ 90 captures en 2 min, qu'on ne lit pas une par une ;
- 4 planches contact de 10 écrans, lues par le pilote ;
- 2 ou 3 captures pleine résolution au plus, seulement si une planche ne suffit pas ;
- les mesures (`mesures.json`) et les inventaires lus en texte, par sections ;
- aucun regard délégué, ou au plus 1 regard neuf ciblé sur le groupe 1.

Les variantes, les jeux de données supplémentaires, les bandes de mouvement et les autres regards se font seulement sur demande, ou pour un point précis que la passe sobre n'a pas pu trancher.

## Phase 1 — Banc de capture (délégable à Sonnet)
Écrire `scripts/design-capture.mjs` : Playwright avec Edge, sans réseau, réutilisant les helpers de `tests/e2e/`.

**Jeux de données :** créer 4 scénarios fictifs dans `scripts/design-fixtures/`, obtenus en rejouant des événements du domaine.
- J1 : profil créé, aucune séance.
- Régulier : 6 semaines à 3 séances par semaine, un record récent.
- Vétéran : 100 séances, une décharge en cours, un exercice remplacé.
- Retour : 3 semaines sans séance.

**Matrice stockée** (tout est capturé) :

| Dimension | Valeurs |
|---|---|
| Écrans | S00 à S26 |
| États | ceux de `grille.md` §3 |
| Thèmes | sombre, clair |
| Tailles | 360×780, 412×915 |
| Jeux de données | les 4 ci-dessus |
| Écrans de séance seulement | posture main ou posée ; paysage |

Variantes calculées sur la vue de référence (360, sombre, Régulier) :
- floutée ;
- en niveaux de gris ;
- en deutéranopie (filtre SVG) ;
- avec la grille de 8 px superposée ;
- **à distance :** réduite à 27 % et légèrement floutée, ce qui simule 1,5 m au lieu de 40 cm ;
- **police agrandie :** `font-size` racine à 130 % et à 200 %.

**Mouvement et fluidité** :
- Ralentir les animations au dixième (CDP `Animation.setPlaybackRate`, 0,1) et prendre 8 images par transition : Série → Repos → Série, S23, ouverture et fermeture d'une feuille, validation, record, fin de séance, appui maintenu, changement d'onglet, retour arrière.
- Avec le processeur bridé ×4 (CDP `Emulation.setCPUThrottlingRate`), mesurer les images par seconde (compteur `requestAnimationFrame`), les tâches longues pendant chaque transition, le démarrage à froid jusqu'au premier écran utile, et l'INP des taps principaux.

**Parcours filmés :** une suite d'images à chaque tap, avec le nombre de taps, le temps et les écrans traversés. Les parcours sont :
- premier lancement → fin de la première séance ;
- séance habituelle ;
- retour après absence ;
- remplacer un exercice ;
- corriger une erreur de la voix ;
- consulter un progrès ;
- changer un réglage ;
- retour Android depuis chaque écran.

**Planches** (une page HTML de vignettes capturée par Playwright, sans dépendance ajoutée) :
1. tous les écrans par thème ;
2. chaque composant recadré dans tous ses usages ;
3. tous les textes affichés ;
4. un même écran dans les 4 jeux de données.

**Inventaires tirés du code :**
- événement → vibration → son → phrase parlée ;
- tous les textes de `strings.fr.ts` et ceux écrits en dur dans `src/routes`.

**Mesures automatiques** : la liste est dans `grille.md` §2.

**Acceptation :** `index.md` liste chaque capture et ses mesures hors seuil, sans aucune erreur console. Option : une passe sur le vrai téléphone avec l'utilisateur, capturée par `adb exec-out screencap -p`, pour l'écran OLED, la luminosité et le toucher réel.

## Phase 2 — Constat sans œillères
1. **De loin d'abord.** Lire les planches, la carte de navigation et les films de parcours avant tout écran isolé, puis critiquer l'architecture. Questions :
   - Quels écrans fusionner ou supprimer ?
   - Quels taps économiser ?
   - Où se trouvent les impasses et les ruptures de contexte ?
   - Où le retour Android surprend-il ?
2. **Inventorier le contenu** de chaque écran : chaque information reçoit l'une des étiquettes « utile maintenant », « utile ailleurs », « inutile » ou « manquante ».
3. **Appliquer à chaque écran le protocole de `grille.md` §1**, dans l'ordre. Un test sans résultat s'écrit « RAS ».
4. **Noter les 10 axes** (`grille.md` §4). Toute note ≤ 3 cite la capture et l'élément ; toute note de 5 dit ce qui la justifie.
5. **Obligation de vision.** Chaque écran reçoit au moins 3 idées ambitieuses, et chaque groupe d'écrans au moins une **idée de rupture** : un écran supprimé ou fusionné, ou un autre modèle d'interaction.
6. **Pluralité des regards.** Les rôles sont dans `regards.md`.
   - Choisir 3 regards par groupe d'écrans, différents d'un groupe à l'autre.
   - Les confier à des agents neufs qui ne voient ni l'avis du pilote ni la spec, sauf les contraintes dures.
   - Le pilote fusionne leurs critiques, garde les désaccords visibles et tranche.
7. **Benchmark large.** Dresser 8 à 12 références hors des apps de sport, pour leur mécanique et jamais pour leur identité : tableaux d'affichage, signalétique, minuteurs, instruments, apps météo, lecteurs audio, objets industriels. Pour chacune, noter ce qu'on lui emprunte. Une recherche web est permise, sans aucune donnée de l'utilisateur.
8. Écrire `00-constat.md`.

**Porte G1 :** montrer à l'utilisateur les planches, les notes et les idées de rupture. Recueillir ensuite :
- ses irritants ;
- 3 apps ou objets qu'il trouve beaux, et 3 qu'il n'aime pas ;
- les écarts à la spec qu'il refuse d'emblée.

## Phase 3 — Vision
1. **Proposer 3 directions vraiment contrastées.** Elles diffèrent sur au moins trois des quatre curseurs suivants :
   - évolution ou rupture d'identité ;
   - dense ou épuré ;
   - calme ou énergique ;
   - voix typographique.

   **Au moins une direction vient d'un agent neuf qui n'a jamais vu l'app actuelle** : il ne reçoit que le persona, les contraintes dures, l'inventaire de contenu et les goûts de l'utilisateur. Le pilote rédige les autres.
2. **Format de chaque direction :** une phrase-concept et une maquette HTML de 3 écrans héros (S02, S05, S12), sur les mêmes données Régulier, en sombre et en clair. Y joindre un moment signature animé, puis la liste des écarts à la spec et le risque de faisabilité (JS, performance sur un Android moyen).
3. **Porte G2 :** l'utilisateur choisit ou combine des directions. Rien ne continue sans ce choix.
4. **Écrire `01-vision.md`.** Le document couvre neuf points :
   - 5 principes visuels au plus, chacun testable.
   - **Typographie :** une échelle à ratio constant, 6 niveaux au plus hors chiffres géants. Préciser la graisse, la casse, l'approche (espacement des lettres) et les chiffres tabulaires.
   - **Espacements :** l'écart à l'intérieur d'un groupe vaut au plus la moitié de l'écart entre groupes. Fixer les marges et le rythme des sections.
   - **Matière :** les surfaces et la profondeur, les proportions de couleur, les deux thèmes conçus ensemble, et la lisibilité en lumière forte.
   - **Composants canoniques et leurs états :** en-tête, titre de section, ligne, carte, boutons par niveau, état vide, feuille, toast, graphique.
   - **Mouvement :**
     - 3 durées et 2 courbes ;
     - une chorégraphie qui respecte la continuité spatiale ;
     - 4 moments signature au plus, chacun avec sa version réduite ;
     - le budget de performance.
   - **Son, vibration et voix :** une carte qui associe à chaque événement sa vibration, son son et sa phrase parlée.
   - **Ton :** règles d'écriture, longueurs maximales, mots bannis. Réécrire ou confirmer les `L-xx`, ainsi que les phrases parlées.
   - **Iconographie et identité :** le style d'icônes, l'icône de l'app et l'écran de lancement.

   Ajouter enfin la **carte de navigation cible** et les **écarts à la spec**, chacun validé.

## Phase 4 — Écran par écran
Pour chaque écran : une fiche (`fiche-ecran.md`) et une maquette v4 en HTML. La maquette utilise `refonte/maquettes/tokens-v4.css` et montre les deux thèmes, les états principaux et au moins deux jeux de données.

Ordre des groupes, de la fréquence la plus haute à l'émotion la plus forte :

| # | Groupe | Écrans |
|---|---|---|
| 1 | Cœur de séance | S04, S05, S07, S07P, S06, S08, S22, S23 |
| 2 | Fin et retour | S11, S02, S03 |
| 3 | Premier contact | S00, S24, S01, S25, S20 |
| 4 | Comprendre | S12, S13, S14, S17 |
| 5 | Organiser | S15, S16, S18, S19, S21, S09, S10, S26 |

Si la carte cible supprime ou fusionne des écrans, les groupes suivent cette carte.

Les maquettes d'un groupe sont délégables à Sonnet une fois les fiches écrites et `tokens-v4.css` figé. Le pilote les relit en captures, côte à côte avec l'existant et à distance simulée.

**Porte G3 :** l'utilisateur valide chaque groupe. Ses retours remontent dans la vision et s'appliquent aux groupes suivants.

## Phase 5 — Lots et mise en œuvre
- **Lot Socle v4** (pilote ou Opus) : jetons, composants canoniques, catalogue de mouvement, carte son et vibration, lexique, navigation cible. Il met aussi à jour `spec/`, `mockups/`, `tokens.css` et `strings.fr.ts`.
- **Un lot par groupe d'écrans** (Sonnet), parallélisables. Ils suivent le découpage des dossiers de `PLAN-DEV.md` et apportent fiches, maquettes et critères d'acceptation.
- **Fusion si :**
  1. check, lint, les tests unitaires et e2e passent ;
  2. le banc relancé n'a plus aucune mesure hors seuil, fluidité comprise ;
  3. la capture est équivalente à la maquette, côte à côte ;
  4. les bandes de mouvement sont conformes à la chorégraphie ;
  5. le budget JS est tenu.

## Phase 6 — Boucle de contrôle
Relancer le banc, les parcours et la notation. Deux regards neufs, différents de ceux de la phase 2, notent l'app livrée.

**Conditions pour clore la refonte :**
- tous les axes à 4 ou plus sur les groupes 1 et 2 ;
- les autres groupes à 3 ou plus sur chaque axe, avec au moins trois axes à 4 ou plus ;
- les parcours cibles tenus en nombre de taps ;
- aucune rupture de famille sur les planches.

**Porte G4 :** montrer l'avant et l'après, en images fixes et en mouvement. La recette L17 vient ensuite.

## Répartition du travail et maîtrise des tokens
- **Sonnet :** banc de capture, données fictives, mesures et inventaires ; maquettes une fois la vision figée ; lots d'écrans.
- **Opus :** regards critiques (agents neufs), direction non ancrée, lot Socle v4.
- **Pilote :** architecture, fusion des regards, vision, relectures visuelles, dialogue avec l'utilisateur.
- **Budget d'images.** La matrice est stockée en entier, mais on n'en regarde qu'une partie :
  - les planches en basse résolution ;
  - une vue de référence par écran en pleine résolution ;
  - les autres variantes seulement si une mesure ou un test l'exige.

  Ne jamais relire une capture déjà notée. Chaque regard ne reçoit que les captures de son groupe.
- Au plus 4 agents actifs à la fois. Aucune chaîne : chaque agent rend son travail au pilote.

## Contrôle final de chaque document
- Chaque critique cite une capture et un élément. Chaque proposition est chiffrée (px, ms, jeton ou texte exact).
- « Conforme à la spec » n'est pas un argument.
- Chaque écran a sa vision en une phrase, posée avant ses changements.
- Chaque écart à la spec est listé et validé par l'utilisateur.
- Aucun texte ne dépasse ce que Sam, essoufflé à 1,5 m, comprend en 2 s.
