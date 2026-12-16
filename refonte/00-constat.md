# Helio — Constat visuel et d'expérience (phase 2)

> Version 1 du 16/12/2026. Méthode : `.claude/skills/refonte-visuelle-helio/`, appliquée en **passe sobre** à la demande de l'utilisateur (budget de tokens).
> Rien n'est corrigé : ce document constate et propose des pistes. La vision viendra en phase 3, après la porte G1 (§11).

## 0. Ce qui a été fait, et ce qui ne l'a pas été

| Fait | Source |
|---|---|
| 91 captures de base (360×780, sombre et clair, jeu `regulier` ; jeu `vide` pour S01), avec états pressés, feuilles et pleines pages | `refonte/captures/` (`node scripts/design-capture.mjs --quick`, 2 min) |
| 4 planches contact lues : séance, feuilles et premier contact, hors séance, thème clair | `captures/planche-A…D-*.png` |
| Mesures automatiques sur chaque capture : styles de texte, contraste, cibles, troncatures, débordements | `captures/mesures.json`, `index.md` |
| Inventaires tirés du code : retours (vibrations, sons, voix, animations), textes, navigation | `refonte/inventaires/*.md` |

**Non couvert dans cette passe :**
- **Écrans non capturés :** S00 (icône, lancement), S21 (reprise) et S24 (pré-permission micro). Leurs constats viennent du code seulement.
- **Mouvement et fluidité :** pas de bandes de mouvement ni de mesures d'images par seconde. Le mouvement est jugé d'après l'inventaire `retours.md`, ses notes sont marquées `~`.
- **Variantes :** 412 px, jeux `veteran` et `retour`, paysage, police agrandie, deutéranopie. La deutéranopie et la police agrandie produisaient de toute façon une image identique à la capture nette : variantes défectueuses, à réparer si on les veut.
- **Regards :** il n'y a pas eu de regards croisés par des agents neufs. Un seul regard, celui du pilote, a passé la grille complète. Les biais possibles sont signalés au §11.

## 1. Verdict en 10 points

1. **L'identité tient, mais elle crie partout.** La bande jaune et noire de chantier, les titres condensés en capitales de 40 à 48 px et les étiquettes en mono capitales espacées sont cohérents. Mais ils ont le même volume en séance et hors séance. La Bibliothèque, les Réglages ou une question de Progrès sont aussi bruyants qu'une série. **Il manque deux registres : calme hors séance, tableau d'affichage en séance.**
2. **Trop de styles de texte.** Il y a 3 familles (condensée, grotesque, mono) et de 9 à 14 styles de texte par écran en séance, pour un seuil de 5 (S10 : 14, S26 : 12, S08 et S14 : 11). Le mono sert à écrire des phrases (« 5 semaines au rythme », consignes, « 16 → 20 kg : ajoute 2 kg de chaque côté »), ce qui gêne la lecture.
3. **Le bleu du coach est partout, donc il ne signifie plus rien.** Dans les listes de S02 et S03, chaque valeur est en bleu à 28 px avec un `◆`, plus grosse que le nom de l'exercice. L'œil lit « 2 × 16 kg, 20 kg, 20 kg, 30 s… » avant de lire les exercices.
4. **La hiérarchie s'inverse en repos et en transition.** Le bandeau Annuler est une barre claire pleine largeur. C'est l'élément le plus lumineux de S07, S23 et S11, plus que le minuteur ou l'action principale.
5. **Des chiffres et des textes sont coupés à 360 px**, alors que le téléphone de l'utilisateur fait cette largeur :
   - S07P coupe le minuteur géant (« 2:0 ») ;
   - S05 coupe son titre, sa consigne « …dis « sto » et sa barre basse « …POUR VALIDE » ;
   - S02 et S01 (étape 4) coupent le dimanche de la bande de jours.
6. **Le vide et le trop-plein ne sont pas composés.** Il y a un vide mort de ~130 px en S04 entre « Dernière fois » et le dock, un écran à moitié vide en S11 et dans les étapes 1 et 2 de S01. À l'inverse, S07 empile 8 groupes et S23 en empile 7.
7. **Les grands moments sont plats.** Le bilan n'a ni célébration, ni action de fin claire, et il affiche « 0 RECORD ». Le record n'a ni son ni vibration : `record` est défini, mais jamais appelé. La série validée n'a qu'une coche. Il n'y a aucune animation de sortie (feuille, toast, bandeau).
8. **La plupart des taps sont muets.** Seul `Button` a un état pressé (1 px de décalage). Les onglets, la flèche retour, les cartes de l'onboarding, les ± de correction, les lignes des feuilles, les segments des Réglages et la poignée de S03 n'en ont pas (`inventaires/retours.md` §2).
9. **Les textes manquent d'unité :**
   - **Anglicismes :** `Full body A`, `reps`, `record`, `GO`/`STOP`.
   - **Jargon :** réserve, appris, barreau, « P = 71 % », « Force estimée », « Chargement », qu'on peut confondre avec un téléchargement.
   - **Verbes rivaux :** Démarrer, On y va, C'est parti et Commencer ; et 4 façons de « Finir » qui ne font pas la même chose.
   - **Formats :** 5 formats de date, et l'espace insécable n'est pas utilisée partout.
10. **La navigation est cassée :**
    - **Flèches retour :** elles vont vers un parent fixe, ce qui crée des boucles d'historique.
    - **Impasses :** l'écran de démo après « Abandonner », le bilan dont on ne peut pas sortir par le retour.
    - **Réglages :** on n'y accède que par le `⋯` d'Aujourd'hui.
    - **Routes `/dev` :** elles sont en production.
    - **Pendant une séance :** des liens en sortent sans prévenir.

## 2. Notes par écran

Axes de `grille.md` §4 : A Intention · B Hiérarchie · C Rythme · D Typographie · E Couleur et matière · F Cohésion · G Mouvement · H Retour · I Texte · J Caractère.
Repères : 3 = conforme sans plus · 4 = cible · 5 = référence. « ✗ 1,5 m » = échec au test de situation (T7).

| Écran | A | B | C | D | E | F | G~ | H | I | J | Moy. | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| S04 Série en main | 4 | 3 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3,0 | Vide mort au centre |
| S05 Série posée | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 3 | 2,8 | ✗ 1,5 m : coupures |
| S06 Isométrique | 4 | 4 | 3 | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3,3 | Le meilleur écran de séance |
| S07 Repos en main | 2 | 2 | 2 | 3 | 2 | 3 | 3 | 3 | 2 | 3 | 2,5 | 8 groupes, bandeau dominant |
| S07P Repos posé | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 2,9 | ✗ 1,5 m : minuteur coupé |
| S08 Chargement | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2,9 | Feuille presque vide |
| S22 Voix | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 2,9 | « ÉCOUTE » en 13 px, rien d'entendu affiché |
| S23 Transition | 3 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 3,0 | Minuteur relégué en haut à droite |
| S11 Bilan | 2 | 2 | 1 | 3 | 2 | 3 | 2 | 1 | 2 | 1 | 1,9 | **Le plus faible** |
| S02 Aujourd'hui | 2 | 2 | 3 | 2 | 3 | 3 | 2 | 2 | 2 | 3 | 2,4 | La séance n'occupe que 40 % de l'écran |
| S03 Préparer | 3 | 2 | 2 | 3 | 3 | 3 | 2 | 2 | 3 | 2 | 2,5 | Durée réglable de 3 façons à la fois |
| S01 Onboarding | 4 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 3 | 3 | 2,9 | Pas de retour entre étapes |
| S25 Ton plan | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3,1 | — |
| S20 Test voix | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3,1 | Titre de 4 lignes |
| S12 Progrès | 3 | 2 | 3 | 2 | 3 | 3 | 2 | 2 | 3 | 3 | 2,6 | 4 questions en capitales rivales |
| S13 Fiche exercice | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 2 | 2 | 2,6 | « Barreau actuel : Charge » |
| S14 Pourquoi ? | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 3 | 2,8 | Jargon statistique |
| S14 Journal | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 2,7 | — |
| S09 Remplacer | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2,8 | — |
| S10 La séance | 3 | 3 | 3 | 2 | 3 | 3 | 3 | 2 | 3 | 2 | 2,7 | 18 liens soulignés en capitales |
| S26 Pause | 4 | 4 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 3,1 | — |
| S15 Plan | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 3 | 2,9 | — |
| S16 Bibliothèque | 4 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2,9 | — |
| S17 Historique | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 2,7 | Des records à chaque séance |
| S18 Matériel | 3 | 3 | 2 | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2,7 | — |
| S19 Réglages | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 3 | 2 | 2,8 | Ressemble à un panneau développeur |

**Moyenne de l'app : 2,8.** Aucun écran n'atteint 4. Les groupes 1 (séance) et 2 (fin et retour), qui devront atteindre 4 partout, sont à 2,7 et 2,3.

## 3. Défauts transversaux (système)

### 3.1 Typographie
- **Trop de styles :** 3 familles et 9 à 14 styles par écran en séance, pour un seuil de 5 (`mesures.json`, `textStyles`).
- **Capitales condensées sur tous les titres :** titres d'écran de 40 à 48 px, mais aussi questions de Progrès, noms de séance, boutons. Sans variation, rien ne ressort.
- **Mono partout :** en étiquettes capitales espacées (`CHARGE · PAR HALTÈRE`, `TA FORME AUJOURD'HUI · FACULTATIF`) et en phrases (consignes S06, ligne « Ensuite » de S07, chargement S23, sous-titres S16 et S17). Le mono devrait se limiter aux chiffres alignés.
- **Noms d'exercice en titre de 48 px, sur 2 ou 3 lignes**, en S04 et S22 : ~20 % de la hauteur, coupés en S05 et S07P. Le nom est connu après la 1re série, il n'a pas besoin d'être géant.

### 3.2 Couleur et matière
- **La bande jaune et noire en haut de chaque écran de séance** utilise le jaune hors action, ce qui contredit le principe P14 « jaune = action ». C'est du bruit permanent en haut de l'écran.
- **Le soulignement jaune de l'onglet actif** est lui aussi du jaune hors action.
- **Le bleu du coach est trop présent :** toutes les valeurs des listes, le chiffre des reps en S04, la ligne « Ensuite », les plaques du chargement, l'explication. Il faudrait réserver le bleu au fait que **le coach a changé quelque chose**, pas à toute valeur proposée.
- **Le rouge des records en losange** marque chaque point du graphique de S12 et chaque séance de S17 (« ◆ 6 RECORDS »). Le record devient banal.
- **Surfaces :** un fond, une dalle, des contours de 2 px partout (boutons fantômes, puces, cartes, steppers). Il n'y a pas de profondeur, tout est encadré au même niveau.
- **Thème clair :** propre, mais le jaune y devient moutarde, et le chiffre du compteur posé (S05) est gris foncé, pas noir. À 1,5 m en pleine lumière, c'est moins net qu'il ne faudrait.

### 3.3 Rythme et composition
- **Les écrans ne sont pas composés pour leur hauteur.** Le contenu s'empile depuis le haut et le dock est collé en bas :
  - en S04 et S11, il reste des trous ;
  - en S07 et S23, tout est tassé ;
  - en S02, la séance commence sous la ligne de flottaison ; on n'en voit qu'un exercice.
- **Les écarts sont plutôt réguliers** : 0 espacement hors échelle hors S18 et S19. Mais les groupes ne se lisent pas par la proximité. Les filets de séparation font le travail que l'espace devrait faire.

### 3.4 Retours et mouvement (d'après le code)
- **États pressés :** seul `Button` en a un. Plus de 35 actions n'ont aucun retour (`retours.md` §2).
- **Définis mais jamais utilisés :**
  - vibrations : `record`, `tap`, `slider`, `hold_end`, `refused` ;
  - sons : `record`, `not_understood` ;
  - animations : `m-flash-coach` (la valeur modifiée ne clignote pas), `m-strike`, `m-fade` pour les onglets.
- **Pas d'animation de sortie :** feuilles, toasts et bandeaux disparaissent sèchement.
- **Deux vibrations ignorent le réglage Vibrations :** `HoldToConfirm` et `preparer`.
- **La voix parle très peu :** une seule phrase, annonce de la série suivante, avec « 1 secondes ». Elle n'annonce jamais un record, la fin de séance ou une perte de la voix.
- **Mouvement réduit incomplet :** `hand-out`, `veil`, la barre du toast et `MicIndicator` animent encore.

### 3.5 Textes (détail : `inventaires/textes.md` §18)
- **Anglais et code visibles :**
  - `Full body A/B`, `reps`, `record(s)`, `GO`/`STOP`/`ANNULE` ;
  - `undefined · cible 30 s` sur un isométrique sans consigne ;
  - l'identifiant de l'exercice affiché s'il est introuvable ;
  - le réglage `lb`, qui n'est appliqué nulle part.
- **Jargon :**
  - « réserve 3 », « réserve +2 », « appris », « barreau actuel », « Force estimée 22,8 kg · +11,5 % par sem. · P = 71 % » ;
  - « 71 % de chances de tenir 8 reps » ;
  - « Chargement » ;
  - « Rien à changer » ;
  - « (recette sur téléphone) » dans les Réglages.
- **Un même verbe, plusieurs sens :** 4 « Finir » qui font des choses différentes ; Reprendre ×6 ; Passer pour 5 actions ; Démarrer, On y va, C'est parti et Commencer.
- **Phrases trop longues en séance :** L-02 (12 mots), L-04, L-12 et la pré-permission micro dépassent la règle des 8 mots du lexique.
- **Formats :** 5 formats de date, apostrophes droites et courbes mêlées, espaces insécables irrégulières, « 50,5 » comme graduation de graphique.

### 3.6 Accessibilité et mesures
- **Contraste insuffisant :**
  - « Monter / Descendre » désactivés en S03 (1,88) ;
  - « Séance libre · bientôt » (2,62) ;
  - « COUPÉ » dans l'en-tête de séance (3,26 en 13 px) ;
  - nom de l'exercice courant dans S09 (2,92).
- **Cibles trop petites en séance (seuil 56 px) :** Pause 48 px, Pourquoi ? 44 px, ± de correction en S07 48 px, Fermer 44 px.
- **Libellé fantôme :** l'annonce d'écran garde « Helio — remplacer » pendant toute la séance après un passage par Remplacer.

## 4. Architecture et parcours (`inventaires/navigation.md`)

| Constat | Effet sur Sam |
|---|---|
| Les flèches retour mènent à un parent fixe, sans `history.back`. Historique renvoie toujours à Progrès, Bibliothèque toujours à Plan. | Il revient ailleurs que d'où il venait, et l'historique tourne en boucle |
| Après « Abandonner », Sam reste sur `/seance`, qui affiche l'écran de démo « Aucune séance en cours » avec un seul bouton de démo | Impasse, et risque de lancer une fausse séance dans son journal |
| « Finir maintenant » mène au bilan, mais le retour navigateur ramène au bilan | Il est piégé tant qu'il n'a pas répondu |
| Les Réglages ne s'ouvrent que par le `⋯` d'Aujourd'hui | Introuvables depuis Progrès et Plan |
| En posture posée et en isométrique, il n'y a pas de menu d'actions | Remplacer ou passer un exercice demande Pause › Voir la séance |
| Les liens Journal du coach et Mon matériel sortent de la séance sans prévenir | Il perd le fil de sa séance |
| Les 3 « finir » se comportent différemment : S02 termine sans bilan, S26 et L-18 passent par le bilan | Le ressenti de fin est parfois perdu |
| Le raccourci « Démarrer la séance » de l'icône ouvre seulement Aujourd'hui | La promesse n'est pas tenue |
| `/dev/ui`, `/dev/voix` et `/seance` (démo) sont accessibles par URL | Écrans internes exposés |
| L'onboarding n'a pas de retour entre ses étapes ; S21 marque la reprise comme vue dès l'affichage | Impossible de corriger une réponse ; la reprise peut être manquée |

**Ruptures possibles (pour la phase 3) :**
- **Fusionner Préparer dans Aujourd'hui :** la durée et l'ordre se règlent sur place, et S03 disparaît.
- **Fusionner Repos, Chargement et Transition en un seul écran d'« entre-deux »**, avec un héros unique, le minuteur, et une carte « Ensuite ».
- **Ajouter un mini-lecteur de séance persistant** dans les onglets, pour reprendre la séance d'un tap, comme un lecteur audio.
- **Mettre les Réglages en en-tête** de chaque onglet.

## 5. Constats écran par écran

Format : défauts majeurs avec leur preuve (capture), contenu (utile, inutile, manquant), 3 idées, et une rupture.

### Groupe 1 — Cœur de séance

**S04 Série en main** (`S04-set-hand-dark-360-regulier.png`)
- **Défauts :**
  - Le titre condensé fait 2 lignes et 88 px de haut, et la mesure signale une troncature.
  - Un vide mort d'environ 130 px sépare « Dernière fois » du dock.
  - L'en-tête est saturé : pause, chrono, rail de traits illisible, état du micro.
  - Le bandeau de chantier occupe le haut.
  - « Chargement » est un bouton fantôme à côté de `⋯`, et le bouton « Série faite » est bien dominant.
- **Contenu :**
  - « Dernière fois » est utile mais minuscule (13 px gris).
  - Le rail de traits est inutile tel quel.
  - Il manque la cible de reps du coach explicitée comme cible, au lieu d'un 10 bleu ambigu : est-ce une proposition ou une saisie ?
- **Idées :**
  1. Noms d'exercice à 28 px sur une ligne, et un vrai « héros » : charge × reps cible sur une même ligne.
  2. Remplacer le rail par « Exercice 2/9 · Série 1/3 » et une barre unique.
  3. « Dernière fois » devient une comparaison visuelle, une petite flèche ↑ ou = à côté de la charge.
- **Rupture :** les steppers disparaissent par défaut et la valeur se modifie en la touchant. On ne garde qu'une ligne « 16 kg × 10 » et « Série faite ».

**S05 Série posée** (`S05-counting-dark-360-regulier.png`)
- **Défauts :**
  - Le titre est coupé net (« HALTI ») et la consigne aussi (« dis « sto »).
  - La barre basse est coupée (« POUR VALIDE ») et le bloc « − cible 8–12 + » déborde à droite.
  - Le compteur géant est **gris** (`--dust`) tant que rien n'est compté. À 1,5 m, on lit un 10 gris et on ne sait pas si c'est la cible ou le compte.
- **Contenu :** le repère 8 et 12 sur la jauge est bon. Il manque l'état du comptage : 0 tant que rien n'est entendu, la cible à côté.
- **Idées :**
  1. Afficher « 0 / 8–12 » au lieu de 10 gris, et faire monter le chiffre à chaque rep (animation signature).
  2. Une seule ligne d'aide en bas, 8 mots au plus.
  3. Dimensionner le chiffre géant sur la largeur réelle (`clamp`).
- **Rupture :** passer en « tableau d'affichage » complet : chiffre, jauge et une ligne, sans en-tête du tout. Le mode avion du cockpit : on ne montre que ce qui est anormal.

**S06 Isométrique** (`S06-hold-running-dark-360-regulier.png`)
- **Défauts :**
  - « Série 1/2 » est perdu à droite du titre.
  - La consigne est en mono à 13 px.
  - La jauge de 4 px est trop fine pour 1,5 m.
  - Le texte `undefined · cible` apparaît quand il n'y a pas de consigne (code).
- **Idées :**
  1. Une jauge épaisse qui se remplit, avec la cible marquée.
  2. Un décompte final de 3 s en vibration et en son.
  3. La consigne en grotesque à 17 px.
- **Rupture :** un minuteur circulaire unique, partagé avec le repos, pour une seule grammaire du temps.

**S07 Repos en main** (`S07-rest-hand-dark-360-regulier.png`)
- **Défauts :** 8 groupes à l'écran. Dans l'ordre :
  1. correction « Série 1 · 10 reps − + » ;
  2. anneau ;
  3. « Ensuite » ;
  4. « Il t'en restait combien ? » avec 5 puces ;
  5. « Chargement · série 2 · RIEN À CHANGER » ;
  6. le bandeau Annuler en barre claire, l'élément le plus lumineux ;
  7. les boutons −15 s et +30 s ;
  8. « Passer », en blanc plein, qui ressemble à l'action principale sans être jaune.

  « appris » à côté de « sur 2:00 » ne veut rien dire pour Sam.
- **Contenu :**
  - Utiles : le minuteur, « Ensuite », la correction.
  - « Il t'en restait combien ? » est utile mais facultatif, donc secondaire.
  - « Rien à changer » est inutile : l'absence de chargement suffit.
- **Idées :**
  1. Le minuteur en héros, la carte « Ensuite » dessous, tout le reste replié.
  2. La question de réserve dans le bandeau Annuler (« 10 reps · il t'en restait ? 0 1 2 3 4+ »).
  3. Une hiérarchie des boutons du bas : Passer en contour, −15/+30 discrets.
- **Rupture :** S07, S08 et S23 fusionnent en un seul « entre-deux » qui se transforme sur place selon qu'on change d'exercice ou non.

**S07P Repos posé** (`S07P-rest-posed-dark-360-regulier.png`)
- **Défauts :**
  - **Le minuteur de 240 px est coupé (« 2:0 »)**, ainsi que la ligne « Pas 10 ? Dis « non » et le bo… ».
  - La barre basse claire « SÉRIE 1 · 10 REPS · ANNULER » pèse autant que le minuteur.
  - Un cadre de 1 px entoure l'écran, sans raison apparente.
- **Idées :**
  1. Une taille calculée pour 5 caractères à 360 px.
  2. La barre basse en texte clair sur fond sombre.
  3. Les 10 dernières secondes : le chiffre pulse et l'écran passe au clair (lisible de loin).
- **Rupture :** l'écran devient un fond progressif (remplissage de bas en haut) qu'on comprend sans lire.

**S08 Chargement** (`S08-loading-card-dark-360-regulier.png`)
- **Défauts :** la feuille est presque vide, avec une ligne bleue en mono 13 px, sur un écran de série grisé. Le mot « Chargement » est ambigu.
- **Idées :**
  1. Le schéma des disques de S23, réutilisé.
  2. Renommer en « Préparer l'haltère », ou mieux, un verbe.
  3. Intégrer le chargement à l'entre-deux et supprimer la feuille.

**S22 Voix (états)** (`S22-heard-dark-360-regulier.png`, `S22-listening`)
- **Défauts :**
  - L'écoute n'est signalée que par « ÉCOUTE » en 13 px et un anneau de 16 px en haut à droite.
  - Ce qui a été entendu n'est pas affiché (le 3 change, c'est tout).
  - Le son `not_understood` n'est jamais joué.
- **Idées :**
  1. Afficher le dernier mot entendu sous le chiffre pendant 1 s.
  2. Une respiration lumineuse du bord de l'écran quand le micro écoute.
  3. Un son distinct quand le mot n'est pas compris.

**S23 Transition** (`S23-transition-dark-360-regulier.png`)
- **Défauts :**
  - Le minuteur de repos (2:30) est relégué en haut à droite, en 40 px.
  - 7 groupes à l'écran, dont la question de réserve et le bandeau Annuler.
  - L'étiquette « HALTÈRE » est fixe, même pour un élastique (code).
- **Forces :** le schéma des disques avec « +2 kg » en bleu est le meilleur élément visuel de l'app.
- **Idées :**
  1. Le minuteur en héros, comme en S07.
  2. Le schéma des disques plus grand, animé : les disques ajoutés glissent.
  3. « Prends : 1 haltère » devient une icône et un mot.

**S04 Unilatéral, changement de côté** (`S04-unilateral-switch-dark-360-regulier.png`)
- **Défauts :** le titre bleu « CHANGE DE CÔTÉ » est en bleu coach alors que ce n'est pas une décision du coach. La boîte encadrée est vide autour du 5.
- **Idée :** un décompte plein écran avec une flèche gauche → droite animée.

**S11 Bilan** (`S11-nominal-dark-360-regulier.png`)
- **Défauts :**
  - Aucune célébration, aucune action finale nette.
  - Les puces Facile, Correct, Dur sont collées en bas sous le bandeau Annuler, qui reste affiché après la fin.
  - « 0 RECORD » est affiché, une statistique nulle mise en valeur.
  - « Volume : 2 124 kg » ne parle pas à Sam.
  - « Reprendre la séance » est un lien bleu souligné.
  - Plus de la moitié de l'écran est vide.
  - Pas de vibration de record : `record` n'est jamais appelé.
- **Contenu :**
  - Utiles : durée, séries, records, ressenti.
  - Inutile tel quel : le volume en kg.
  - Manquants : ce qui a progressé (« Squat : +2 kg »), la prochaine séance, une phrase du coach.
- **Idées :**
  1. Le bilan comme un **ticket** : durée, séries, progrès en lignes, tampon « Record » animé s'il y en a un.
  2. Une seule question (le ressenti) et un bouton « Terminer » jaune.
  3. Le moment signature : son, vibration et tampon au record, sobre sinon.
- **Rupture :** le bilan devient la carte du jour, que l'on retrouve ensuite dans l'Historique : une même pièce, deux endroits.

### Groupe 2 — Fin et retour

**S02 Aujourd'hui** (`S02-nominal-dark-360-regulier.png`, `-full.png`)
- **Défauts :**
  - **La séance du jour n'occupe que 40 % de l'écran visible.** L'en-tête, la bande de jours, le bandeau d'allègement et ses 2 boutons, puis les silhouettes passent avant.
  - **Le message se contredit :** « Tous tes muscles sont récupérés » à côté d'une semaine d'allègement proposée.
  - « Accepter » et « Pas cette semaine » concurrencent « Démarrer ».
  - Les silhouettes sont rudimentaires (blocs) et leur légende sur 3 lignes est trop longue.
  - La bande de jours déborde : le dimanche est coupé.
  - « 5 semaines au rythme » et « 1 / 3 séances » sont écrits en mono.
  - L'explication du coach (« 71 % de chances… ») tombe en fin de liste, loin de son exercice.
- **Contenu :**
  - Utiles : la séance, la durée, Démarrer, l'allègement.
  - Peu utiles chaque jour : les silhouettes de récupération, sauf en cas de fatigue.
  - Manquant : ce qui change aujourd'hui (« plus lourd au squat ») en une phrase.
- **Idées :**
  1. **Réponse d'abord :** une phrase du coach en tête (« Séance A · 44 min · plus lourd au squat »), puis la liste des noms. Les valeurs passent en gris, et le bleu se limite à ce qui change.
  2. L'allègement devient un interrupteur dans la carte de séance, pas un bandeau d'alerte.
  3. Les silhouettes ne s'affichent qu'en cas de fatigue.
- **Rupture :** Aujourd'hui intègre Préparer (§4).

**S03 Préparer** (`S03-nominal-dark-360-regulier.png`)
- **Défauts :**
  - **La durée se règle de 3 façons à la fois** : « 45 min » géant, 4 puces et un curseur.
  - Chaque ligne a ses 3 boutons texte Monter, Descendre et Retirer, et « Monter » désactivé est à 1,88 de contraste.
  - La consigne « Glisser pour changer » est redondante avec ces boutons.
  - « Séance libre · bientôt » est une fonction annoncée qui n'existe pas.
- **Idées :**
  1. Une seule commande de durée (les puces).
  2. L'ordre par appui long et glisser, Retirer par balayage.
  3. Afficher l'effet de la durée sur la liste en direct (les exercices retirés se grisent).

### Groupe 3 — Premier contact

**S01 Onboarding** (planche B)
- **Défauts :**
  - Les étapes 1 et 2 laissent la moitié basse vide.
  - Pas de retour entre étapes.
  - L'étape 4 coupe le dimanche, et ses jours portent une coche dans une case de 44 px.
  - Il n'y a pas de bouton de validation aux étapes 1 et 2 : on valide en touchant la carte, mais rien ne réagit au toucher.
  - « Passer » est en haut à droite, en gris.
- **Idées :**
  1. Des cartes plus grandes, centrées verticalement, avec une animation de sélection.
  2. Un point de progression cliquable pour revenir en arrière.
  3. Une phrase qui dit pourquoi chaque question est posée.

**S25 Ton plan** — l'écran est clair. « Full body A/B » est en anglais. La liste « Développé couché haltères, Squat gobelet, Rowing… » forme un paragraphe dense. L'étape « Première séance prudente » est coupée par le dock.

**S20 Test de la voix** — le titre fait 4 lignes en capitales (« POSE LE TÉLÉPHONE LÀ OÙ TU LE METS D'HABITUDE »), ce qui en fait une consigne criée. L'illustration est minuscule.

**S24 et S00** — non capturés. Ce que dit le code : S24 remplace l'écran sans croix ni en-tête, avec 64 caractères de petit texte. L'icône et l'écran de lancement restent à juger sur le téléphone.

### Groupe 4 — Comprendre

**S12 Progrès** (`S12-nominal-dark-360-regulier-full.png`)
- **Défauts :**
  - 4 questions en capitales de 40 px, chacune avec sa flèche ; aucune ne domine.
  - Les mini-courbes sont sans échelle ni repère : un trait plat pour « équilibré » ne veut rien dire.
  - Le graphique : chaque point est un losange rouge de record, les graduations sont 41 · 50,5 · 60, et la légende annonce une « bande bleue » invisible.
  - Les liens « Historique » et « Bibliothèque » sont soulignés, comme sur une page web.
  - Les puces d'exercice défilent hors écran sans indice visuel.
- **Contenu :** les questions sont une bonne idée. La réponse en une phrase, sous chaque question, est le bon niveau.
- **Idées :**
  1. Une page « réponses » : 4 cartes, chacune avec une phrase-réponse, un chiffre et un vrai mini-graphique légendé.
  2. Des points neutres, avec un seul marqueur pour le record.
  3. Des graduations rondes (40 · 50 · 60).
- **Rupture :** Progrès se résume à une seule question qui change selon la semaine (celle qui a le plus à dire).

**S13 Fiche exercice** — « 22 kg × 13 » passe à la ligne dans sa colonne. « Barreau actuel : Charge » est du jargon. La liste des séances est en mono, avec « ◆ RECORD » presque à chaque ligne. Pas de graphique alors que c'est l'endroit naturel pour en avoir un.

**S14 Pourquoi ? et Journal** — « 2 × 16 KG » en bleu à 48 px est bien. Mais « Données utilisées » est en mono, et « Force estimée 22,8 kg · +11,5 % par sem. · P = 71 % » ainsi que « Confiance 5/5 » sont du jargon. Le Journal utilise des boutons de libellés différents (« Accepter », « Garder avant ») pour des états proches (« Ancienne valeur gardée », « Accepté », « Modifié par toi »).

**S17 Historique** — chaque séance affiche « ◆ N RECORDS », ce qui banalise le record. Dans le détail, les noms s'écrasent sur 4 lignes dans une colonne étroite, à côté d'un « Corriger » répété.

### Groupe 5 — Organiser

**S15 Plan** — correct. La barre de cycle « semaine 6 sur 6, puis allègement » est lisible. « Bibliothèque d'exercices » est un bouton contour avec un texte souligné, double signal.

**S16 Bibliothèque** — la recherche et les filtres sont clairs. Les sous-titres sont en mono, et l'état vide affiche 3 lignes en pointillés, ce qui ressemble à un chargement.

**S18 Matériel** — l'écran est dense : interrupteurs, réglables ou fixes, 3 steppers et 11 puces de charges. « Moyenne » est coupé. L'interrupteur « Inclinable » grisé est ambigu.

**S19 Réglages** — 7 groupes repliés en mono capitales espacées : on dirait un panneau développeur. On n'y accède que depuis Aujourd'hui.

**S09 Remplacer, S10 La séance, S26 Pause** — S26 est clair. S10 aligne 18 liens soulignés en capitales (« Y ALLER · PASSER » ×9). S09 est correct mais générique.

## 6. Benchmark hors sport (mécaniques à emprunter, jamais l'identité)

| Référence | Mécanique | Pour |
|---|---|---|
| Tableau d'affichage de stade | Un chiffre par zone, contraste maximal, zones fixes | S05, S06, S07P |
| Afficheur à palettes (gare) | Le chiffre change avec un mouvement mécanique bref | Compteur de reps, minuteur : moment signature |
| Cockpit « sombre » (aviation) | Rien ne s'affiche quand tout est normal, seules les anomalies apparaissent | En-tête de séance, état du micro |
| Signalétique d'aéroport | Une couleur = une fonction, partout | Jaune réservé à l'action, suppression de la bande de chantier |
| Minuteur de cuisine (design industriel) | Une commande, une fonction, lisible d'un coup d'œil | Repos |
| Instruments de musique électronique compacts | Caractère par la retenue, un accent de couleur, des micro-interactions ludiques | Caractère général, états pressés |
| App météo | Une phrase-réponse d'abord, le détail ensuite, le fond reflète l'état | S02, S12 |
| Mini-lecteur audio persistant | Une activité en cours reste à un tap, avec continuité d'agrandissement | Reprendre une séance depuis les onglets |
| Gestionnaire de tâches soigné | Listes typographiques calmes, coche satisfaisante | S15, S16, S17, « Série faite » |
| Ticket de caisse | Résumé compact, total, tampon | S11 Bilan |
| Carnet d'entraînement papier | Grille séances × séries, progression d'un coup d'œil | S13, S17 |
| Métronome | Pulsation visuelle régulière | Comptage à la voix |

## 7. Bugs repérés au passage (hors design, à confier à un lot de correction)

1. S07P et S05 : chiffres et textes coupés à 360 px (§1.5).
2. Le bandeau Annuler reste affiché après la fin de séance, sur le bilan (`S11-nominal`).
3. L'annonce d'écran garde « Helio — remplacer » sur tout `/seance` (`mesures.json`, `truncated`).
4. S02 : « Tous tes muscles sont récupérés » s'affiche en même temps que la proposition d'allègement.
5. S12 : la légende annonce une « bande bleue » qui n'est pas dessinée. Toutes les mesures sont marquées record.
6. `undefined · cible` en S06 sans consigne. L'identifiant brut s'affiche si un exercice est introuvable.
7. Les deux vibrations brutes ignorent le réglage. Le réglage `lb` est appliqué nulle part.
8. Navigation : écran de démo après Abandonner, bilan dont on ne sort pas par le retour, `goto` qui empile `/seance/remplacer`, routes `/dev` en production (§4).

## 8. Ce qui marche (à garder)

- **Les bonnes intentions :**
  - une action jaune par écran ;
  - des valeurs du coach toujours contestables (`◆` vers Pourquoi ?) ;
  - des questions-titres en Progrès ;
  - le schéma des disques en S23 ;
  - la jauge 8–12 en S05 ;
  - la pause claire en S26 ;
  - la barre de cycle en S15.
- **Le système d'espacements** est respecté presque partout, et aucune couleur n'est hors charte.
- **Le thème clair** est réellement conçu, pas inversé.
- **L'isométrique (S06)** montre la bonne direction : un chiffre énorme, peu d'éléments.

## 9. Priorités pour la vision (phase 3)

1. **Deux registres :** calme hors séance (titres en casse normale, grotesque, plus d'air), tableau d'affichage en séance.
2. **Une grammaire du temps unique** pour le repos, l'isométrique, la transition et le chargement : un héros, une carte « Ensuite », rien d'autre.
3. **Des couleurs qui signifient :** le jaune pour l'action seulement, le bleu quand le coach change quelque chose, le rouge pour un vrai record rare.
4. **Typographie :** 2 familles, 5 styles par écran, le mono réservé aux chiffres alignés.
5. **Des moments signature :** rep comptée, série faite, record, fin de séance, chacun avec visuel, vibration et son.
6. **Des états pressés et des sorties animées partout.**
7. **Un lexique resserré :** un verbe = une action, zéro anglicisme, zéro jargon statistique.
8. **Une navigation réparée :** retour = d'où l'on vient, plus d'impasse, Réglages accessibles partout.

## 10. Biais et limites de cette passe

- **Un seul regard :** le pilote a lui-même intégré ces écrans, ce qui l'ancre. Le risque : sous-estimer ce qui « marche » et que l'on ne voit plus. Un regard neuf ciblé sur le groupe 1, une seule fois, serait le meilleur rapport coût / valeur si l'on veut le contrer.
- **Pas de jeux de données `veteran` ou `retour` :** les écrans S12, S13 et S17 avec 100 séances, et S21, ne sont pas vus.
- **Mouvement non observé :** il faudra filmer au moins les 4 transitions de séance avant d'écrire la chorégraphie.

## 11. Porte G1 — à demander à l'utilisateur

1. Tes irritants à toi, écran ou moment, qui ne figurent pas ici.
2. 3 applis ou objets que tu trouves beaux, et 3 que tu n'aimes pas.
3. Les écarts à la spec que tu refuses d'emblée. Ceux que ce constat propose :
   - supprimer la bande de chantier ;
   - passer les titres en casse normale hors séance ;
   - fusionner Préparer dans Aujourd'hui ;
   - fusionner Repos, Chargement et Transition ;
   - un mini-lecteur de séance dans les onglets.
4. L'identité actuelle, chantier et tableau d'affichage, est-elle à **faire évoluer** ou à **remettre en cause** ? Cela fixe l'écart entre les 3 directions de la phase 3.
