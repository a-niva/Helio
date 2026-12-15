# 01 — Écrans

> Fait autorité sur : ce que voit et touche l'utilisateur.
> Renvoie à : [coach](03-coach.md) pour toute valeur suggérée, [voix](04-assistant-vocal.md) pour le vocabulaire et le comptage, [design system](08-design-system.md) pour les composants.

## Conventions

- **Voies** : **Tap** (tap ou geste) · **Voix** · **Auto** (capteur de mouvement ou coach). Toute action en Voix ou Auto a un équivalent Tap.
- **États standard** : chaque écran définit *nominal*, *vide*, *erreur* ; les données sont locales et s'affichent en moins de 100 ms, sans indicateur de chargement.
- **Couleurs de sens** : bleu `--coach` = proposé par Helio ; blanc os = choisi ou réalisé par l'utilisateur ; jaune = action principale ; rouge = record ou prudence.

## Navigation

```
Onboarding ─▶ ┌──────────── Onglets ─────────────┐     Avatar ─▶ Réglages · Mon matériel
              │ Aujourd'hui │ Progrès │ Plan    │               Test de la voix · Historique
              └──────┬──────┴────┬────┴────┬─────┘
                     │           │         └─▶ Bibliothèque
                     ▼           └─▶ Fiche exercice ─▶ Pourquoi ? / Journal
               Préparer ─▶ MODE SÉANCE (plein écran)
                            ├─ Série · en main  ⇄  Série · posée (comptage vocal)
                            ├─ Isométrique (go / stop)
                            ├─ Repos
                            ├─ Feuilles : Chargement · Remplacer/Passer · Plan de séance
                            └─ Bilan ─▶ Aujourd'hui
```

Trois onglets, car chaque onglet supplémentaire rétrécit les cibles. Le mode séance masque les onglets et affiche la bande hachurée ; on n'en sort qu'en terminant ou en mettant en pause. Les actions secondaires de séance sont des **feuilles basses**, qui restent dans la zone du pouce.

## Inventaire

| ID | Écran | Maquette | Fréquence |
|---|---|---|---|
| S01 | Onboarding | `01-onboarding.html` | Une fois |
| S02 | Aujourd'hui | `02-aujourdhui.html` | Chaque séance |
| S03 | Préparer | `03-preparer.html` | Chaque séance (facultatif) |
| S04 | Série — en main | `04-serie-main.html`, `prototype.html` | ~20 par séance |
| S05 | Série — posée, comptage vocal | `05-serie-posee.html`, `prototype.html` | ~20 par séance |
| S06 | Isométrique | `07-isometrique.html` | Selon le plan |
| S07 | Repos | `06-repos.html`, `prototype.html` | ~20 par séance |
| S08 | Feuille Chargement | dans `06-repos.html` | Fréquent |
| S09 | Feuille Remplacer / Passer | `08-remplacer.html` | Occasionnel |
| S10 | Feuille Plan de séance | — | Occasionnel |
| S11 | Bilan | `09-bilan.html` | Fin de séance |
| S12 | Progrès | `10-progres.html` | Hebdomadaire |
| S13 | Fiche exercice | — | Occasionnel |
| S14 | Pourquoi ? et Journal | `11-pourquoi.html` | À la demande |
| S15 | Plan | — | Mensuel |
| S16 | Bibliothèque | — | Occasionnel |
| S17 | Historique | — | Occasionnel |
| S18 | Mon matériel | — | Rare |
| S19 | Réglages | — | Rare |
| S20 | Test de la voix | `12-test-voix.html` | Première utilisation, puis au besoin |
| S21 | Reprise après absence | `13-reprise.html` | Après 10 jours ou plus |
| S22 | Surcouche vocale (états) | dans `05-serie-posee.html` | Pendant la séance si la voix est active |

---

## S01 — Onboarding

**Objectif :** un plan crédible en moins de 2 minutes, sans permission demandée.

| Étape | Question | Forme |
|---|---|---|
| 1 | Objectif : Force · Muscle · Forme | 3 grands choix |
| 2 | Expérience : moins d'1 an · 1–3 ans · 3 ans et plus | 3 choix |
| 3 | **Ton matériel** : haltères (fixes ou réglables, charge max), barre et disques, banc, barre de traction, élastiques, kettlebell, rien (poids du corps) | Cases à cocher en grille ; une case cochée déplie 1 réglage (ex. « jusqu'à 24 kg, par pas de 2 kg ») |
| 4 | Rythme : jours (L–D) et durée type (20/30/45/60 min) | Pastilles |

- **Tap** : un tap par réponse avance (sauf l'étape 3, validée par « Continuer ») ; « Passer » partout.
- **États** : tout passé → plan « Full body poids du corps, 3 jours ».
- **Critères** : moins de 2 min jusqu'au plan ; le plan ne contient aucun exercice infaisable avec le matériel coché.

## S02 — Aujourd'hui

**Objectif :** savoir quoi faire et démarrer en un tap.

**Contenu :**
1. Date, rythme hebdomadaire (pastilles), avatar.
2. **Forme du jour** : 3 pastilles **En forme · Normal · Fatigué**, facultatives, aucune présélection. Toucher « Fatigué » allège la séance affichée en direct (voir [coach](03-coach.md#forme-du-jour)).
3. **Séance proposée** : nom, durée estimée, carte de récupération (silhouettes avant/arrière en blocs, 3 niveaux), liste des exercices avec charge ou reps cibles.
4. Note du coach (une ligne) + « Pourquoi ? ».
5. **Démarrer** (88 px, principal, à droite pour le pouce) et **Préparer** (secondaire).

**États :** *jour de repos* (« Récupération » + prochaine séance + « M'entraîner quand même ») ; *séance interrompue* (le bouton devient « Reprendre — Pompes, série 3/4 ») ; *après 10 jours d'absence* → S21.
**Critères :** 1 tap pour démarrer ; la forme du jour n'est jamais obligatoire.

## S03 — Préparer

**Objectif :** ajuster la séance au temps disponible et la comprendre.

**Contenu :** curseur **temps disponible** (15–90 min) qui recompose la liste en direct (isolation retirée d'abord) ; une phrase du coach sur ce qui change ; liste ordonnée avec poignées de glissement (48 px) ; **vérifications** du coach à la place d'un score (`✓ Jambes récupérées` · `! Dos sollicité avant-hier : -1 série au rowing` · `✓ ~28 min`) ; actions **Régénérer**, **Séance libre**, **Démarrer**.
**Critères :** recomposition en moins de 200 ms ; aucune note chiffrée.

## S04 — Série, en main

**Objectif :** valider une série en un geste.

**Contenu :** bande hachurée, chrono de séance, indicateur micro, pause ; nom de l'exercice (2 lignes max) et cible (`4 × 10–15 · réserve 2`) ; tableau des séries (faites, active, à venir) ; **charge** (si l'exercice est chargé ; 96 px, `±` 64 px, affichage par haltère ou total) ; **reps** (96 px, `±`) ; rappel de la dernière fois ; rangée secondaire **Chargement · Remplacer · ⋯** ; bouton **Série faite** (88 px).

**Interactions :**
- **Tap** — « Série faite » enregistre les valeurs affichées, vibre, affiche « Annuler » pendant 5 s, ouvre le repos.
- **Tap** — appui long sur `±` : défilement accéléré ; glisser sur un chiffre : réglage continu.
- **Auto** — poser le téléphone à plat et immobile 1,5 s : bascule vers S05.
- **Voix** — même vocabulaire qu'en S05 (le comptage fonctionne aussi téléphone en main).

**Critères :** validation sans modifier aucune valeur ; cibles d'au moins 56 px dans le tiers inférieur ; un nom de 40 caractères tient sur 2 lignes.

## S05 — Série, posée, comptage vocal *(écran central)*

**Objectif :** compter et valider la série sans toucher le téléphone, lisible à 2 m.

**Contenu :** fond noir pur ; nom de l'exercice, série `3/4`, charge éventuelle (`2 × 20 kg`) ; **compteur de reps** au centre (180 px) ; cible en petit sous le compteur (`cible 10–15`) ; anneau d'état vocal en bas (S22) ; consigne fantôme au premier usage (« Compte à voix haute, dis stop »).

**Comportement du compteur :**
- Avant le premier nombre : affiche la valeur prévue **en gris** (si l'utilisateur ne compte pas, « stop » enregistre cette valeur).
- Chaque nombre reconnu fait passer le compteur au blanc, avec une impulsion de mise à l'échelle (120 ms).
- Nombres manqués comblés (saut de 2 ou 3) avec un bref effet de défilement ; sauts incohérents ignorés (voir [voix](04-assistant-vocal.md#compteur)).
- Au-delà du haut de la fourchette : le chiffre passe au vert (objectif dépassé), sans son.

**Interactions :** **Voix** — nombres, « stop », « annule » ; **Tap** — toucher n'importe où valide, glisser vers le bas annule, `±` discrets en bas pour corriger ; **Auto** — reprendre le téléphone ramène à S04 sans perte d'état.

**États :** *voix indisponible* (hors ligne, micro refusé) : bandeau « Voix indisponible — touche l'écran pour valider » ; *veille* : écran maintenu allumé, luminosité réduite après 20 s sans événement.
**Critères :** chiffres de 160 px au moins, contraste de 15:1 au moins ; compteur à moins d'une rep de retard sur la voix.

## S06 — Isométrique

**Objectif :** chronométrer un maintien (gainage, chaise, suspension) sans toucher le téléphone.

**Contenu :** durée cible (`45 s`) ; chrono géant ; barre de progression qui se remplit vers la cible ; derniers maintiens.
**Interactions :** **Voix** « go » démarre (après un décompte sonore de 3 s, réglable), « stop » arrête ; **Tap** sur l'écran entier : démarrer, puis arrêter ; **Auto** — option « démarrer quand le téléphone est posé ».
**Critères :** démarrage moins de 500 ms après « go » ; temps enregistré à 0,5 s près.

## S07 — Repos

**Contenu :** réserve de la série précédente (pastilles 0 · 1 · 2 · 3 · 4+, facultatives) ; anneau de repos façon disque, temps restant (88 px), durée totale (`sur 1:30 · appris`) ; `−15 s` · `+30 s` · **Passer** ; aperçu de la série suivante et feuille Chargement (S08) repliée.
**Interactions :** **Voix** — un nombre dans les 10 s qui suivent la série corrige le total (« non, onze ») ; « stop » passe le repos. **Auto** — sons à 10 s et à 0, double vibration, annonce courte de la série suivante, puis passage à S04 ou S05.
**États :** *repos dépassé* : compteur `+1:12` en gris, aucune alerte de plus.
**Critères :** fin de repos à ±1 s ; l'annonce ne dépasse pas 3 s.

## S08 — Feuille Chargement

**Contenu :** pour les haltères réglables, dessin d'un haltère avec ses disques et la **différence** avec la série précédente (`20 → 22 kg : + 1 × 1 kg de chaque côté`) ; pour une barre, disques par côté ; pour un élastique, la couleur ou la résistance à prendre.
**Critères :** se lit d'un coup d'œil ; affiche « Rien à changer » quand c'est le cas.

## S09 — Feuille Remplacer / Passer

**Contenu :** motifs **Pas le matériel** · **Douleur** · **Pas envie** · **Trop dur** ; 3 alternatives faisables avec le matériel (même muscle, même schéma moteur), chacune avec sa charge ou ses reps de départ ; **Passer l'exercice** et **Reporter en fin de séance**.
**Logique :** « Douleur » → zone touchée sur une silhouette, prudence pendant 2 semaines ; « Pas envie », 3 fois → proposition de remplacement permanent au bilan.
**Critères :** remplacement en 2 taps.

## S10 — Feuille Plan de séance

Exercices faits, actuel, à venir, passés : aller à un exercice, réordonner, reprendre un exercice passé, ajouter un exercice ou une série bonus.

## S11 — Bilan

**Contenu :** durée, volume, séries, reps totales au poids du corps ; **records** (tampon « RECORD ») ; ressenti (Facile · Correct · Dur) ; « Pour la prochaine fois » (1 à 3 ajustements) ; rythme de la semaine ; note libre.
**Critères :** bilan bouclé en 1 tap ; jamais d'élément négatif ; jamais d'élément inventé.

## S12 — Progrès

Quatre questions, une réponse en une phrase avant tout graphique :

| Question | Visualisation |
|---|---|
| Est-ce que je progresse ? | Courbe par exercice : 1RM estimé (exercices chargés) ou meilleure série en reps (poids du corps), bande d'incertitude, records |
| Suis-je équilibré ? | Séries par muscle et par semaine, repère de cible |
| Suis-je régulier ? | Grille des semaines sur 6 mois, jokers visibles |
| Le coach a-t-il raison ? | Taux de suggestions acceptées, modifiées, refusées ; lien vers le journal |

**États :** moins de 3 séances : silhouettes de graphiques en pointillé. **Critères :** chaque graphique a une vue en tableau ; aucune visualisation sans phrase-réponse.

## S13 — Fiche exercice

Historique (meilleures séries, courbe), consigne courte, muscles, matériel ; **réglages du coach** pour cet exercice : stratégie (fixe ou variable), pas de charge, verrouillage, réinitialisation, favori.

## S14 — Pourquoi ? et Journal

La suggestion en grand ; la raison en une phrase (25 mots max) ; les **données utilisées** ; la confiance (5 segments) ; **Accepter** · **Garder l'ancienne valeur** · **Choisir moi-même** · **Ne plus ajuster cet exercice** ; lien vers le **Journal** du coach (chaque ligne réversible).

## S15 — Plan

Semaine type, cycle en cours (`Semaine 3/5, puis allègement`), objectif hebdomadaire, muscles prioritaires. Le coach propose un changement de fréquence si la pratique diverge ; jamais appliqué sans accord.

## S16 — Bibliothèque

Environ 80 exercices **réalisables à la maison** (poids du corps, haltères, élastiques, kettlebell, barre si cochée) ; recherche ; filtres par muscle et « faisable avec mon matériel » ; favoris ; création d'exercice (nom, muscle, mode : chargé, poids du corps, isométrique, unilatéral).

## S17 — Historique

Séances par date (nom, durée, records) ; détail ; correction d'une série a posteriori (événement correctif) ; suppression avec annulation pendant 5 s.

## S18 — Mon matériel

Liste du matériel avec réglages : haltères (fixes : liste des paires ; réglables : min, max, pas, disques disponibles), barre et disques, banc (plat, inclinable), barre de traction, élastiques (couleurs et résistances), kettlebells. Aperçu des **charges réalisables** et du nombre d'exercices faisables. Modifier le matériel recalcule immédiatement les propositions du coach.

## S19 — Réglages

Voir [réglages](07-engagement-reglages.md#réglages).

## S20 — Test de la voix

**Objectif :** régler la voix chez soi, une fois, en 30 s, et vérifier qu'elle est fluide.

**Contenu :** consigne « Pose le téléphone là où tu le mets d'habitude, puis compte de 1 à 20 à ton rythme » ; compteur en direct ; à la fin, **résultat** : nombres reconnus (ex. 19/20), nombre manqué (`7` : entendu « cette »), latence médiane ; le test ajoute automatiquement les mots mal entendus à la **table de correspondance personnelle** (ex. « cette » → 7, accepté seulement en comptage) ; second test pour « stop », « go », « annule ».
**Critères :** test bouclé en moins de 60 s ; chaque correspondance ajoutée est visible et supprimable.

## S21 — Reprise après absence

Déclencheur : 10 jours ou plus sans séance. « Content de te revoir. On reprend à environ 90 %. » ; séance pré-allégée ; option « Reprendre là où j'en étais » ; aucun compteur d'absence.

## S22 — Surcouche vocale

| État | Visuel | Son |
|---|---|---|
| Inactive | Anneau gris fin | — |
| À l'écoute | Anneau bleu, pulsation au rythme de la voix | — (aucun bip à chaque relance du micro) |
| Nombre compris | Le compteur change ; l'anneau clignote une fois | Aucun (le chiffre suffit) |
| Mot-clé compris | Libellé en clair 1 s (`STOP · 12 reps`) | « Tac » grave |
| Ignoré | Rien (un nombre incohérent est ignoré en silence) | — |
| Indisponible | Micro barré + raison | — |

**Critères :** voir [voix](04-assistant-vocal.md#critères-dacceptation).
