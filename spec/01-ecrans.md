# 01 — Écrans

> Fait autorité sur : ce que voit et touche l'utilisateur.
> Renvoie à : [coach](03-coach.md) pour toute valeur suggérée, [voix](04-assistant-vocal.md) pour le vocabulaire et le comptage, [design system](08-design-system.md) pour les composants, les jetons et les textes d'interface (`L-xx`).
> Version 3.0 : intègre l'audit UI/UX (`AUDIT-UX.md`).

## Conventions

- **Voies** : **Tap** (tap ou geste) · **Voix** · **Auto** (capteur de mouvement ou coach). Toute action en Voix ou Auto a un équivalent Tap.
- **États standard** : chaque écran définit *nominal*, *vide*, *erreur* ; les données sont locales et s'affichent en moins de 100 ms, sans indicateur de chargement.
- **Couleurs de sens** : bleu `--coach` = proposé par Helio ; `--bone` = choisi ou réalisé par l'utilisateur ; jaune `--action` = action principale, et rien d'autre ; rouge = record ou prudence. Une seule action principale par écran.
- **Valeurs** : toujours avec unité (`24 kg`, `× 15`, `45 s`) ; une valeur du coach porte le glyphe `◆` qui ouvre S14.
- **Textes** : les identifiants `L-xx` renvoient aux textes de référence (design system § Textes d'interface).
- **Thèmes** : chaque écran fonctionne en sombre et en clair.

## Navigation

```
Onboarding ─▶ Ton plan ─▶ ┌──────────── Onglets ─────────────┐     Avatar ─▶ Réglages · Mon matériel
                          │ Aujourd'hui │ Progrès │ Plan    │               Test de la voix · Historique
                          └──────┬──────┴────┬────┴────┬─────┘
                                 │           │         └─▶ Bibliothèque
                                 ▼           └─▶ Fiche exercice ─▶ Pourquoi ? / Journal
                           Préparer ─▶ MODE SÉANCE (plein écran)
                                        ├─ Pré-permission micro (1re série seulement)
                                        ├─ Série · en main  ⇄  Série · posée
                                        ├─ Isométrique · Unilatéral
                                        ├─ Repos · en main  ⇄  Repos · posé
                                        ├─ Transition d'exercice
                                        ├─ Feuilles : Chargement · Remplacer/Passer · Plan de séance · Pause
                                        └─ Bilan ─▶ Aujourd'hui
```

Trois onglets, car chaque onglet supplémentaire rétrécit les cibles. Le mode séance masque les onglets et affiche l'en-tête de séance (bande hachurée, Pause, chrono, rail, état de la voix) ; on n'en sort qu'en terminant ou par la feuille Pause. Les actions secondaires de séance sont des **feuilles basses**.

## Inventaire

| ID | Écran | Maquette | Fréquence |
|---|---|---|---|
| S01 | Onboarding (4 étapes) | `01-onboarding.html` | Une fois |
| S02 | Aujourd'hui | `02-aujourdhui.html` | Chaque séance |
| S03 | Préparer | `03-preparer.html` | Chaque séance (facultatif) |
| S04 | Série — en main | `04-serie-main.html`, `prototype.html` | ~20 par séance |
| S05 | Série — posée, comptage vocal | `05-serie-posee.html`, `prototype.html` | ~20 par séance |
| S06 | Isométrique | `07-isometrique.html` | Selon le plan |
| S07 | Repos — en main | `06-repos.html`, `prototype.html` | ~20 par séance |
| S07P | Repos — posé | `14-repos-pose.html`, `prototype.html` | ~20 par séance |
| S08 | Chargement (carte du repos) | dans `06-repos.html`, `15-transition.html` | Fréquent |
| S09 | Feuille Remplacer / Passer | `08-remplacer.html` | Occasionnel |
| S10 | Feuille Plan de séance | `19-plan-seance.html` | Occasionnel |
| S11 | Bilan | `09-bilan.html` | Fin de séance |
| S12 | Progrès | `10-progres.html` | Hebdomadaire |
| S13 | Fiche exercice | `20-fiche-exercice.html` | Occasionnel |
| S14 | Pourquoi ? et Journal | `11-pourquoi.html` | À la demande |
| S15 | Plan | `21-plan.html` | Mensuel |
| S16 | Bibliothèque | `22-bibliotheque.html` | Occasionnel |
| S17 | Historique | `23-historique.html` | Occasionnel |
| S18 | Mon matériel | `24-materiel.html` | Rare |
| S19 | Réglages | `25-reglages.html` | Rare |
| S20 | Test de la voix | `12-test-voix.html` | Première utilisation, puis au besoin |
| S21 | Reprise après absence | `13-reprise.html` | Après 10 jours ou plus |
| S22 | Surcouche vocale (états) | dans `05-serie-posee.html` | Pendant la séance si la voix est active |
| S23 | Transition d'exercice | `15-transition.html` | À chaque changement d'exercice |
| S24 | Pré-permission micro | `16-permission-micro.html` | Une fois, avant la 1re série |
| S25 | Ton plan | `18-ton-plan.html` | Une fois, après S01 |
| S26 | Feuille Pause | `17-pause.html` | Occasionnel |
| S27 | Sélecteur d'exercice | — (voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md)) | Séance libre, ajout, remplacement |
| S28 | Choisir la suite (séance libre) | — (voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md)) | Entre deux exercices d'une séance libre |
| — | Série unilatérale (variante de S04/S05) | `26-unilateral.html` | Selon le plan |

---

## S01 — Onboarding

**Objectif :** un plan crédible en moins de 2 minutes, sans permission demandée, sans clavier.

| Étape | Question | Forme |
|---|---|---|
| 1 | Objectif : Gagner en force · Prendre du muscle · Être en forme | 3 cartes de 96 px ; un tap avance |
| 2 | Expérience : moins d'un an · 1 à 3 ans · plus de 3 ans | 3 cartes ; un tap avance |
| 3 | **Matériel** : haltères (segment Réglables · Fixes ; réglables : minimum, maximum, pas ; fixes : paires en pastilles), banc, barre de traction, élastiques (Légère · Moyenne · Forte), kettlebell, barre et disques | Une colonne de lignes cochables de 56 px (icône, nom, case à droite) ; cochée : en-tête rempli `--selected`, réglages dépliés dessous ; compteur « 64 exercices faisables » mis à jour à chaque coche ; « Continuer » |
| 4 | Rythme : jours (L à D) et durée type (20 / 30 / 45 / 60 min) | Pastilles ; « Continuer » |

- **Tap** : « Passer » en haut à droite à chaque étape ; à l'étape 3, « Rien de tout ça : poids du corps ».
- **États** : tout passé → plan « Full body poids du corps, 3 jours ».
- **Critères** : moins de 2 min (moins de 60 s au tap) ; le plan ne contient aucun exercice infaisable avec le matériel coché ; aucune demande de permission.

## S25 — Ton plan

**Objectif :** montrer que les réponses ont été prises en compte avant la première séance.
**Contenu :** L-26 ; semaine type (jour, séance, exercices) ; « Pris en compte » (matériel, première séance prudente) ; **C'est parti** (→ S02) ; « Modifier » (→ S01 étape 3).

## S02 — Aujourd'hui

**Objectif :** savoir quoi faire et démarrer en un tap.

**Contenu :**
1. Date, « 7 semaines au rythme », semaine du lundi au dimanche (7 cases ; faites pleines, aujourd'hui `--current`, prévues en pointillé).
2. *Le lundi* : carte « Ta semaine dernière » (séances, records, ajustements du coach), fournie par L14.
3. **Séance proposée** : nom, durée estimée, carte de récupération (`--recov-0/1/2` + phrase L-23, tap = détail par muscle), liste en `ExerciseRow` (muscle nommé, schéma, valeur avec unité).
4. Note du coach (une ligne) + `◆`.
5. Au-dessus du dock : **forme du jour** (En forme · Normal · Fatigué, 48 px, facultative, aucune présélection) ; un choix recompose la liste avec animation.
6. **Démarrer** (88 px, primaire, côté pouce) et **Préparer** (secondaire) ; dock inversé si la main dominante est la gauche.

**États :** *jour de repos* (L-24, avec le lien « Séance libre » sous « S'entraîner quand même ») ; *séance interrompue* (L-25 + « Finir cette séance » ; une séance libre s'y appelle « Séance libre » et affiche L-33 « Exercice suivant ? » quand elle attend son prochain exercice) ; *après 10 jours d'absence* → S21.
**Critères :** 1 tap pour démarrer ; la forme du jour n'est jamais obligatoire ; aucune valeur sans unité.

## S03 — Préparer

**Objectif :** ajuster la séance au temps disponible et la comprendre.

**Contenu :** temps disponible : pastilles 20 · 30 · 45 · 60 min + curseur 15–90 min à crans de 5 min (vibration à chaque cran), qui recompose la liste en direct (isolation retirée d'abord) ; note du coach sur ce qui change ; liste ordonnée en `ExerciseRow` avec poignées de 48 px ; exercice retiré : barré + L-28 « Remettre » ; **vérifications** en phrases (`✓` en `--ok`, avertissement en `--caution` avec triangle), jamais de note chiffrée ; liens « Régénérer » et « Séance libre » (→ S28, voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §3) sous la liste ; dock : **Démarrer** seul.
**Critères :** recomposition en moins de 200 ms, animée ; aucune note chiffrée.

## S04 — Série, en main

**Objectif :** valider une série en un geste.

**Contenu :** `SessionHeader` ; nom de l'exercice (2 lignes max) ; ligne « Série 2/3 · 10–12 reps · réserve 2 `◆` » ; **consigne de barreau** si le coach en prescrit une (L-21, avec barre visuelle facultative qui se vide pendant la descente, sans son) ; **charge** (si l'exercice est chargé ; `--t-value`, `±` 64 px, par haltère ou total) ; **reps** (`--t-value`, `±`) ; « Dernière fois · jeudi 24 kg × 11 » ; rangée secondaire **Chargement** (masqué si rien ne change, sinon badge « +2 kg ») · **Remplacer** · `⋯` (Plan de séance, Mode posé) ; bouton **Série faite** (88 px).

**Interactions :**
- **Tap** — « Série faite » enregistre les valeurs affichées, vibre, affiche le bandeau L-08 pendant 5 s, ouvre le repos (transition : le compteur rejoint son segment du rail).
- **Tap** — appui long sur `±` : défilement accéléré ; glisser sur un chiffre : réglage continu ; `+` désactivé à la charge max : infobulle L-19.
- **Auto** — poser le téléphone à plat et immobile 1,5 s : bascule vers S05.
- **Voix** — même vocabulaire qu'en S05.

**Critères :** validation sans modifier aucune valeur ; aucun défilement à 390 × 844 avec le nom le plus long ; cibles d'au moins 56 px dans le tiers inférieur.

## S05 — Série, posée, comptage vocal *(écran central)*

**Objectif :** compter et valider la série sans toucher le téléphone, lisible à 2 m.

**Contenu (`PosedLayout`) :** en haut, exercice et `2/4` en `--t-ctx` ; au centre, **compteur** `--t-giant` et **jauge de fourchette** dessous, puis `±` de 56 px de part et d'autre de « cible 10–15 » ; en bas, anneau vocal (S22), 3 derniers nombres entendus, L-06. Consigne L-05 au premier usage seulement, effacée au premier nombre.

**Comportement du compteur :**
- Avant le premier nombre : valeur prévue **en gris** (« stop » ou l'appui maintenu enregistre cette valeur).
- Chaque nombre reconnu : passage en `--bone`, impulsion de 120 ms.
- Nombres manqués comblés (saut de 2 ou 3) avec un bref défilement ; sauts incohérents ignorés (voir [voix](04-assistant-vocal.md#compteur)).
- Au-delà du haut de la fourchette : `--ok` (chiffre et jauge), sans son.

**Interactions :** **Voix** — nombres, « stop », « annule » ; **Tap** — **appui maintenu 300 ms** n'importe où (hors `±`) valide, bloqué pendant 1,5 s après une bascule de posture ; Entrée valide (clavier, lecteur d'écran) ; après validation, bandeau L-08 pleine largeur de 88 px pendant 5 s ; **Auto** — reprendre le téléphone ramène à S04 sans perte d'état. Il n'y a pas de geste de glissement.

**États :** *voix coupée* (hors ligne, micro refusé) : `Banner` L-12, l'écran reste validable par appui maintenu ; *veille* : écran maintenu allumé, voile sombre après 20 s sans événement.
**Critères :** chiffres de 180 px au moins, contraste de 15:1 au moins ; compteur à moins d'une rep de retard sur la voix ; aucune validation par un appui de moins de 300 ms.

## Série unilatérale (variante de S04 / S05)

Deux demi-séries : `CÔTÉ GAUCHE` puis `CÔTÉ DROIT` (`--t-ctx`, L-20). « Série faite », « stop » ou l'appui maintenu sur le 1er côté lance « Change de côté » (pause de 5 s réglable, décompte `--t-giant`) au lieu du repos ; le 2e côté affiche la valeur du 1er. Une seule série journalisée, avec deux valeurs.

## S06 — Isométrique

**Objectif :** chronométrer un maintien (gainage, chaise, suspension) sans toucher le téléphone.

**Contenu (`PosedLayout`) :** durée cible ; chrono `--t-giant` ; barre `--timer` avec cran de cible ; derniers maintiens.
**États :** *attente* (« Dis « go » » ou maintiens) · *décompte* 3-2-1 en `--t-giant` · *en cours* · *cible atteinte* (`--ok`, « Cible atteinte ») · *dépassement*.
**Interactions :** **Voix** « go » démarre (après le décompte, réglable), « stop » arrête ; **Tap** — appui maintenu : démarrer, puis arrêter ; **Auto** — option « démarrer quand le téléphone est posé ».
**Critères :** démarrage moins de 500 ms après « go » ; temps enregistré à 0,5 s près.

## S07 — Repos, en main

**Contenu, dans cet ordre :** ligne « Série 3 · 12 reps » avec `±` 48 px (correction pendant 10 s, ensuite depuis S10 ou S17) ; anneau de repos (`RestRing`), temps restant, « sur 1:30 · appris » ; « Ensuite · série 4 : × 14 » ; L-09 pendant 10 s ; réserve (L-11, pastilles 0 · 1 · 2 · 3 · 4+, facultatives ; la valeur proposée est en contour `--coach`, pleine seulement après tap) ; carte Chargement repliée sur une ligne (S08) ; dock `−15 s` · `+30 s` · **Passer** (plein `--bone`).
**Interactions :** **Voix** — « non » + nombre corrige le total pendant tout le repos ; « stop » ou « go » passe le repos (« go » démarre aussi l'isométrique qui suit). **Auto** — sons à 10 s et à 0, double vibration, voile bref, annonce de la série suivante, puis S04 ou S05.
**États :** *repos dépassé* : `+1:12` en `--dust`, anneau plein `--line`, aucune alerte de plus.
**Critères :** fin de repos à ±1 s ; l'annonce ne dépasse pas 3 s.

## S07P — Repos, posé

**Contenu (`PosedLayout`) :** en haut, exercice et prochaine série (`3/4`) ; au centre, temps restant `--t-giant`, « Ensuite × 14 · sur 1:30 », L-09 pendant 10 s ; en bas, anneau vocal + L-10 ; anneau de repos en trait de 8 px sur le bord de l'écran (`--ok` dans les 10 dernières secondes).
**Interactions :** « go » ou « stop » passe le repos (« go » démarre aussi l'isométrique qui suit) ; appui maintenu = passer ; « non » + nombre corrige pendant tout le repos ; reprendre le téléphone → S07.

## S08 — Chargement

**Contenu :** pour les haltères réglables, dessin d'un haltère : disques à ajouter en `--coach`, à retirer barrés en `--pr` ; texte L-15 (« 20 → 24 kg : ajoute 2 kg de chaque côté ») ; pour une barre, disques par côté ; pour un élastique, la couleur ou la résistance. Carte repliée dans S07, dépliée d'office si la charge change ; dépliée dans S23.
**Critères :** se lit d'un coup d'œil ; affiche « Rien à changer » quand c'est le cas.

## S23 — Transition d'exercice

**Quand :** repos qui suit la dernière série d'un exercice, allongé de 30 s (modifiable).
**Contenu :** temps restant ; « Ensuite » + nom de l'exercice `--t-h1` ; « Prends : 1 haltère · banc » (L-14) ; cible en `CoachValue` + consigne de barreau ; S08 déplié ; dock `+30 s` · **Passer**.
**Variante séance libre :** après la dernière série, « Ensuite » + L-37 « À toi de choisir » et un bouton **Choisir** qui ouvre S27 en feuille ; une fois l'exercice choisi, S23 est identique à celui d'une séance proposée. « Passer » sans choix mène à S28.

## S24 — Pré-permission micro

**Quand :** juste avant la première série de la première séance, jamais pendant l'onboarding.
**Contenu :** L-01, L-02, démonstration animée de 3 s du compteur (« un, deux, trois… » → `STOP · 3`), « Le micro ne sert que pendant tes séances. Rien n'est enregistré. » ; **Activer le micro** (→ demande système) · « Plus tard, au doigt ».
**États :** *refus* → L-04 une seule fois, jamais redemandé en séance (réactivation dans S19).

## S09 — Feuille Remplacer / Passer

**Contenu :** **alternatives faisables** affichées d'abord (3, même muscle, même schéma moteur), chacune avec sa valeur de départ au format unique (`élastique rouge × 12`, `2 × 14 kg`, `× 6`) ; au-dessus, motif facultatif **Pas le matériel** · **Douleur** · **Pas envie** · **Trop dur** ; « Douleur » déplie L-29 et une silhouette en 9 zones de 48 px (choix multiple) ; **Reporter en fin** · **Passer** ; bouton Fermer.
**Logique :** « Douleur » → prudence pendant 2 semaines sur la zone ; « Pas envie », 3 fois → proposition de remplacement permanent au bilan.
Sous les 3 alternatives, la ligne **« Autre exercice »** ouvre S27 en mode *remplacement* (le motif choisi reste appliqué ; voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §5).
**Critères :** remplacement en 2 taps sans motif, 4 avec douleur et zone.

## S10 — Feuille Plan de séance

Groupes **Fait** · **En cours** (`--current`) · **À venir** (poignées de 48 px, « Y aller ») · **Passé** (« Reprendre ») ; « + Série bonus » · « + Exercice » (ouvre S27 en mode *ajout* : l'exercice choisi se place après l'exercice en cours). En séance libre, une ligne fantôme « Ensuite : à toi de choisir » termine la liste quand aucun exercice n'est en attente. Ouverte depuis Pause › Voir la séance ou `⋯` dans S04.

## S26 — Feuille Pause

L-16 : **Reprendre** (primaire) · Voir la séance (S10) · Finir maintenant (→ S11 avec les séries faites) · Abandonner (appui maintenu, sortie immédiate ; les séries faites restent dans l'historique). Chrono de séance gelé. Retour au premier plan après plus de 30 min d'inactivité en séance → L-18.

## S11 — Bilan

**Contenu :** durée, séries, records (3 indicateurs ; volume en kg seulement si plus de la moitié des exercices sont chargés) ; **records** (`RecordStamp` animé, empilés à 120 ms d'écart) ; « Pour la prochaine fois » (1 à 3 ajustements du coach) ; rythme de la semaine ; « 13 séries comptées à la voix · 1 corrigée » ; dock : L-22, ressenti facultatif, puis « Terminer » : sortie immédiate, sans bandeau.
**Critères :** bilan bouclé en 1 tap ; jamais d'élément négatif ; jamais d'élément inventé.

## S12 — Progrès

Quatre questions ; chacune est une ligne entière tappable (56 px, chevron) qui montre, repliée, sa phrase-réponse et une mini-courbe :

| Question | Visualisation |
|---|---|
| Est-ce que je progresse ? | Courbe par exercice (sélecteur en pastilles de 44 px) : force estimée (exercices chargés) ou meilleure série en reps (poids du corps), bande d'incertitude, records marqués `◆` |
| Suis-je équilibré ? | Séries par muscle et par semaine, repère de cible |
| Suis-je régulier ? | Grille des semaines sur 6 mois, jokers visibles, pauses en cases vides |
| Le coach a-t-il raison ? | Suggestions gardées, modifiées, refusées ; lien vers le journal |

**États :** moins de 3 séances : `EmptyState` vers la séance du jour. **Critères :** chaque graphique a une vue en tableau (« Voir en tableau », 44 px) ; aucune visualisation sans phrase-réponse ; lisible en clair et en niveaux de gris.

## S13 — Fiche exercice

Nom, muscles (pastille + nom), matériel ; meilleure série, nombre de séances, barreau actuel ; consigne courte ; dernières séances (records `◆`) ; **réglages du coach** pour cet exercice : stratégie (Fixe · Variable), Ne plus ajuster, Repartir de zéro ; favori ; bouton secondaire **« Faire maintenant »** (hors séance) qui démarre une séance libre ouverte sur cet exercice (voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §3).

## S14 — Pourquoi ? et Journal

Feuille ouverte par le `◆` d'une valeur du coach. La suggestion en grand ; la raison en une phrase (25 mots max) ; l'échelle de progression (cases de 40 px, barreau en cours `--current`) ; les **données utilisées** ; la confiance (5 segments) ; **Accepter** · « Garder l'ancienne valeur » · « Choisir moi-même » (steppers dans la feuille) ; lignes de 48 px : **Journal du coach** (chaque ligne réversible) · « Ne plus ajuster cet exercice ».

## S15 — Plan

Cycle en cours (`Semaine 3 sur 5, puis allègement`, frise des semaines), semaine type, objectif hebdomadaire, muscles prioritaires, accès à la Bibliothèque. Le coach propose un changement de fréquence si la pratique diverge (note + « Oui » / « Garder ») ; jamais appliqué sans accord.

## S16 — Bibliothèque

Environ 80 exercices **réalisables à la maison** ; recherche ; filtres en pastilles de 44 px (« Faisable chez moi » actif par défaut, muscles, favoris) ; lignes en `ExerciseRow` avec mode (chargé, poids du corps, isométrique, unilatéral) ; création d'exercice. Le filtre de recherche est partagé avec S27.

## S17 — Historique

Séances par date (nom, durée, séries, records) ; détail ; « Corriger » une série a posteriori (événement correctif) ; suppression avec bandeau Annuler 5 s ; état vide : `EmptyState` + « Ajouter une séance »

## S18 — Mon matériel

Compteur d'exercices faisables (animé) ; haltères (segment Réglables · Fixes ; minimum, maximum, pas ; charges possibles affichées) ; banc, barre de traction, élastiques, kettlebells, barre et disques, lest (interrupteurs de 56 px) ; un matériel activé qui a des réglages forme avec eux une carte, dans les marges de la page. Toute modification recalcule immédiatement les propositions du coach.

## S19 — Réglages

Groupes repliés, lignes de 56 px. Voir [réglages](07-engagement-reglages.md#réglages) (dont Thème Sombre · Clair · Système, Volume des sons, Taille du compteur).

## S20 — Test de la voix

**Objectif :** régler la voix chez soi, une fois, en 30 s, et vérifier qu'elle est fluide.

**États :** *consigne* (illustration du téléphone posé, « Pose le téléphone là où tu le mets d'habitude », **Commencer**) · *en cours* (compteur `--t-giant`, grille 1–20 qui se remplit en direct) · *résultat* : verdict L-27 en titre, grille (nombres comblés encadrés `--coach`), reconnus (19/20) et délai médian, détails techniques repliés (relances, moteur), **mots appris** (« cette » → 7, accepté seulement quand 7 est attendu, « Retirer ») ; puis test de « stop », « go », « annule ».
**Critères :** test bouclé en moins de 60 s ; chaque correspondance ajoutée est visible et supprimable.

## S21 — Reprise après absence

Déclencheur : 10 jours ou plus sans séance. « Content de te revoir. On reprend plus léger. » ; séance pré-allégée (valeurs avec unités) ; **On y va** ; « Reprendre là où j'en étais » ; aucun compteur d'absence.

## S22 — Surcouche vocale

| État | Visuel | Son |
|---|---|---|
| Inactive | Anneau gris fin, « MICRO COUPÉ » | — |
| À l'écoute | Anneau bleu, pulsation au rythme de la voix, « ÉCOUTE » | — (aucun bip à chaque relance du micro) |
| Nombre compris | Le compteur change ; 3 derniers nombres affichés | Aucun |
| Mot-clé compris | L-07 en `--t-h2` pendant 1 s | « Tac » grave |
| Ignoré | Rien | — |
| Voix coupée | Micro barré, « VOIX COUPÉE », `Banner` L-12 ; au retour du réseau : L-13 pendant 2 s | — |

**Critères :** voir [voix](04-assistant-vocal.md#critères-dacceptation).

## S27 — Sélecteur d'exercice

**Objectif :** trouver et lancer l'exercice voulu en 1 tap s'il est proposé ou récent, en 2 taps sinon, sans clavier.
**Contenu :** titre (L-32 à L-34 selon le mode : démarrage, suite, ajout, remplacement) et bouton Chercher ; zone **Proposé** (3 exercices du coach, en `--coach`) ; zone **Récents** ; pastilles de **familles** de 56 px (une seule active, la liste de la famille se déplie dessous) ; recherche repliée. Chaque ligne (≥ 56 px) porte sa valeur de départ au format de S09 ; un tap ajoute l'exercice et lance la série.
**Formes :** plein écran dans S28 ; feuille basse depuis S23, S10 et S09.
**États :** *famille vide* (L-35 + « Mon matériel ») ; *recherche sans résultat* ; *matériel non renseigné* (poids du corps seulement).
**Critères :** aucun exercice infaisable ; aucun `--action` ; voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §5 et §6 pour le détail et le coach.

## S28 — Choisir la suite (séance libre)

**Quand :** séance libre, aucun exercice en attente, aucun repos en cours.
**Contenu :** S27 en plein écran sous l'en-tête de séance ; dock **Terminer la séance** (→ S11) ou, avant le premier exercice, **Annuler la séance** (séance vide effacée sans bilan). Posé : « SÉANCE LIBRE », chrono, L-36.
**Critères :** jamais de passage automatique au bilan ; voir [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §5.
