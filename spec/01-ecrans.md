# 01 — Écrans

> Fait autorité sur : ce que voit et touche l'utilisateur.
> Renvoie à : [coach](03-coach.md) pour toute valeur suggérée, [voix](04-assistant-vocal.md) pour la grammaire, [capteurs](05-capteurs.md) pour les sources de données, [design system](08-design-system.md) pour les composants.

## Conventions

- **Voies** : **Tap** (tap ou geste) · **Voix** · **Auto** (capteur ou coach). Toute action listée en Voix ou Auto possède un équivalent Tap (principe P1).
- **États standard** : chaque écran définit *nominal*, *vide*, *chargement*, *erreur* et *hors ligne*. Une donnée locale s'affiche en moins de 100 ms ; aucun écran n'affiche de spinner pour des données locales.
- **Valeur du coach** : affichée en bleu `--coach`. Une valeur choisie ou figée par l'utilisateur est en blanc os.

## Navigation

```
Onboarding ─▶ ┌──────────── Onglets ─────────────┐      Profil (avatar)
              │ Aujourd'hui │ Progrès │ Plan    │ ───▶ Réglages · Lieux & matériel
              └──────┬──────┴────┬────┴────┬─────┘      Capteurs & confidentialité · Historique
                     │           │         └─▶ Bibliothèque
                     ▼           └─▶ Fiche exercice ─▶ Pourquoi ? / Journal
               Préparer ─▶ MODE SÉANCE (plein écran)
                            ├─ Série · posture en main  ⇄  Série · posture posée
                            ├─ Repos (+ écran verrouillé / montre)
                            ├─ Feuilles : Disques · Remplacer/Passer · Plan de séance · Note
                            └─ Bilan ─▶ Aujourd'hui
```

- Trois onglets, car chaque onglet de plus réduit la taille des cibles et la clarté.
- Le mode séance masque les onglets et affiche la bande hachurée ; on n'en sort qu'en terminant ou en mettant en pause, car c'est un état qu'on ne doit pas quitter par erreur.
- Toutes les actions secondaires de séance sont des **feuilles basses**, car elles restent dans la zone du pouce et se ferment d'un glissement vers le bas.

## Inventaire

| ID | Écran | Maquette | Fréquence |
|---|---|---|---|
| S01 | Onboarding | `01-onboarding.html` | Une fois |
| S02 | Aujourd'hui | `02-aujourdhui.html` | Chaque visite |
| S03 | Préparer la séance | `03-preparer.html` | Chaque séance |
| S04 | Série — posture en main | `04-serie-main.html`, `prototype.html` | ~20 par séance |
| S05 | Série — posture posée | `05-serie-posee.html`, `prototype.html` | ~20 par séance |
| S06 | Repos | `06-repos.html`, `prototype.html` | ~20 par séance |
| S07 | Notification de séance (Android) | `07-ecran-verrouille.html` | En arrière-plan |
| S08 | Modes de saisie spéciaux | — | Selon l'exercice |
| S09 | Feuille Disques | dans `06-repos.html` | Fréquent |
| S10 | Feuille Remplacer / Passer | `08-remplacer.html` | Occasionnel |
| S11 | Feuille Plan de séance | — | Occasionnel |
| S12 | Bilan | `09-bilan.html` | Fin de séance |
| S13 | Progrès | `10-progres.html` | Hebdomadaire |
| S14 | Fiche exercice | — | Occasionnel |
| S15 | Pourquoi ? et Journal du coach | `11-pourquoi.html` | À la demande |
| S16 | Plan | — | Mensuel |
| S17 | Bibliothèque | — | Occasionnel |
| S18 | Historique | — | Occasionnel |
| S19 | Lieux et matériel | — | Rare |
| S20 | Réglages | — | Rare |
| S21 | Capteurs et confidentialité | `12-capteurs.html` | Rare |
| S22 | Reprise après absence | `13-reprise.html` | Après 10 jours ou plus |
| S23 | Surcouche vocale | dans `05-serie-posee.html` | En continu si activée |

---

## S01 — Onboarding

**Objectif :** arriver à la première série en moins de 90 s, sans demander une seule permission (P9).

| Étape | Question | Forme | Pourquoi |
|---|---|---|---|
| 1 | Objectif : Force · Muscle · Forme | 3 grands choix plein écran | Détermine les fourchettes de reps et le RIR cible |
| 2 | Expérience : moins d'1 an · 1–3 ans · 3 ans et plus | 3 choix | Fixe le volume de départ et la prudence |
| 3 | Où t'entraînes-tu ? Salle complète · Maison · Les deux | 3 choix illustrés au trait | Crée le ou les premiers **lieux** avec un inventaire type, modifiable plus tard |
| 4 | Rythme : jours (L–D) et durée type (30/45/60/90 min) | Pastilles | Base du plan et du rythme hebdomadaire |

- **Tap** Un tap par réponse fait avancer ; « Passer » est visible à chaque étape.
- **Rien n'est demandé sur l'identité** (nom, date de naissance, taille) : le poids de corps n'est demandé que si le plan contient des exercices au poids du corps, et au moment où ils apparaissent. Jim demandait ces informations d'emblée ; elles n'améliorent pas la première séance.
- **Sortie :** plan généré, puis invitation non bloquante à installer l'app. Les permissions (micro, capteurs) seront proposées plus tard, au moment où elles servent (voir [capteurs](05-capteurs.md#moments-de-demande)).
- **États :** tout passé → plan « Full body 3 jours » dans un lieu « Salle complète ».
- **Critères :** médiane du temps jusqu'à la première série inférieure à 90 s ; 0 demande de permission.

## S02 — Aujourd'hui

**Objectif :** répondre à « qu'est-ce que je fais aujourd'hui, et dans quel état suis-je ? » et lancer la séance en un tap.

**Contenu, de haut en bas :**
1. Date, rythme hebdomadaire (pastilles de la semaine), avatar.
2. **Bandeau « Forme du jour »** : une ligne de sources (`Sommeil 6 h 10 · FC repos +4`) et une proposition (`Séance un peu allégée`). **Tap** Trois pastilles **En forme · Normal · Fatigué** : celle déduite des capteurs est présélectionnée ; un tap corrige. Sans capteur : pastilles sans présélection, facultatives.
3. **Carte de récupération** : silhouette avant/arrière simplifiée, muscles colorés selon 3 niveaux (prêt, en cours, à reposer) ; tap sur un muscle → infobulle avec la dernière séance qui l'a sollicité.
4. **Séance proposée** : nom, durée estimée, lieu détecté (`Salle · Salle du centre` ou `Maison`), 4 à 6 exercices avec leur charge.
5. Note du coach (une ligne) + « Pourquoi ? ».
6. Boutons : **Démarrer** (principal, 88 px) et **Préparer** (secondaire), dans la zone du pouce.

**Interactions :** **Tap** Démarrer → S04 (ou S05 si le téléphone est déjà posé). **Voix** « Démarre la séance ». **Auto** Coque Android : notification géorepérée à l'arrivée au lieu (« Tu es à la salle. Bas du corps A ? »), facultative.

**États :**
- *Jour de repos* : « Récupération » + prochaine séance + « M'entraîner quand même ».
- *Séance interrompue* : le bouton principal devient « Reprendre — Squat, série 3/4 ».
- *Lieu inconnu* : chip « Où es-tu ? » qui ouvre le choix du lieu.
- *Hors ligne* : aucun changement visible (tout est local) ; un point gris discret sur l'avatar signale une synchronisation en attente.
- *Après 10 jours sans séance* : remplacé par S22.

**Critères :** démarrer une séance prend 1 tap ; la forme du jour se corrige en 1 tap ; aucune donnée de santé brute (heures exactes de sommeil, FC) n'apparaît sans que l'utilisateur ait activé la source.

## S03 — Préparer la séance

**Objectif :** ajuster la séance proposée au temps et au matériel réels, en comprenant les conséquences. Remplace la « séance IA » et le score de qualité de Jim.

**Contenu :**
- **Budget de temps** : curseur 20–90 min ; la liste se recompose en direct (exercices retirés en dernier : isolation, puis séries de fin). Une phrase du coach indique ce qui change (« -2 exercices d'isolation, volume des ischios sous la cible cette semaine »).
- **Liste ordonnée** des exercices : poignée de glissement (cible de 48 px), charge proposée, séries × reps, pastille de muscle.
- **Vérifications du coach** (à la place d'un score) : 2 à 4 lignes avec icône d'état : `✓ Quadriceps récupérés` · `! Ischios sollicités hier : volume réduit` · `✓ Tout est faisable avec le matériel de la salle`.
- Actions : **Régénérer** (nouvelle proposition, même budget), **Séance libre** (liste vide), **Démarrer**.

**Interactions :** **Tap** glisser pour réordonner (le coach signale un conflit, par ex. deux exercices lourds sur le même muscle d'affilée, sans l'empêcher) ; tap sur un exercice → S10 (remplacer). **Voix** « J'ai trente minutes », « enlève le leg curl ».

**États :** *régénération* : animation de fondu ligne par ligne (150 ms) ; *aucun exercice faisable* (matériel insuffisant) : proposition d'exercices au poids du corps + lien vers S19.

**Critères :** changer le budget recompose la liste en moins de 200 ms ; aucune vérification n'est formulée en note chiffrée.

## S04 — Série, posture en main *(écran central)*

**Objectif :** valider une série en un geste dans 80 % des cas.

**Contenu, de haut en bas :**
1. Bande hachurée, chrono de séance, indicateur micro (si activé), bouton pause.
2. Nom de l'exercice (titre condensé, 2 lignes max), cible (`4 × 6–8 · réserve 2`), position (`1/5`).
3. Tableau des séries : faites (atténuées, avec réserve), **active** (surlignée), à venir.
4. **Charge** (96 px) avec `−` / `+` de 64 px ; bascule `total ⇄ par côté` par glissement horizontal sur l'étiquette.
5. **Répétitions** (96 px) avec `−` / `+`.
6. Rappel de la dernière fois (`Mardi : 100 × 7`).
7. Rangée secondaire : Disques · Remplacer · ⋯ (56 px).
8. Bouton **Série faite** (88 px, pleine largeur).

**Interactions :**
- **Tap** — **Série faite** enregistre les valeurs affichées, vibre, affiche le bandeau « Annuler » 5 s, ouvre S06.
- **Tap** Appui long sur `±` : défilement accéléré. Glisser horizontalement sur un chiffre : ajustement continu. Double tap : clavier numérique.
- **Voix** « Huit », « huit à cent deux et demi », « série faite », « réserve deux » (voir [grammaire](04-assistant-vocal.md#grammaire)).
- **Auto** Poser le téléphone à plat et immobile plus de 1,5 s → bascule vers S05 (si la posture automatique est activée).
- **Auto** Si les reps réalisées dépassent la fourchette, la série suivante est réajustée en direct, avec un badge bleu `◆ ajusté`.

**Micro-interactions :** à la validation, la ligne de la série « tombe » dans le tableau (translation de 160 ms) et le bouton passe au vert 300 ms ; vibration de 20 ms ; son « clac » (disque posé) si activé.

**États :** *échauffement* (style atténué, aucune réserve demandée) ; *superset* (deux exercices alternés, filet de couleur à gauche) ; *exercice terminé* (transition vers le suivant avec son nom en grand pendant 1 s) ; *séance restaurée après fermeture* (bandeau « Séance reprise » 3 s).

**Critères :** validation possible sans modifier aucune valeur ; toutes les cibles d'au moins 56 px dans le tiers inférieur ; un nom de 40 caractères et une charge de `1 102,5 lb` tiennent sans chevauchement.

## S05 — Série, posture posée

**Objectif :** lire la série à 2 m et la piloter sans toucher le téléphone.

**Contenu :** fond noir pur pour l'OLED ; nom de l'exercice ; **charge et reps sur toute la largeur** (180 px) ; numéro de série ; anneau d'état vocal en bas (voir S23) ; une zone tactile qui couvre tout l'écran pour « Série faite » (tap n'importe où = valider, glisser vers le bas = annuler).

**Interactions :**
- **Voix** Mode principal : « Série faite », « huit », « réserve un », « plus lourd », « c'est quoi la suite ? ».
- **Auto** Reprendre le téléphone → retour à S04 en conservant l'état.
- **Auto** Ceinture cardio connectée : la FC s'affiche en petit, sans interaction.

**États :** *voix indisponible* (hors ligne sans reconnaissance locale, permission refusée) : un bandeau indique « Voix hors service — touche l'écran pour valider » et la zone tactile pleine page reste active ; *veille* : l'écran reste allumé (Wake Lock), luminosité abaissée de 30 % après 20 s sans événement.

**Critères :** lisible à 2 m par une personne avec une acuité de 5/10 (chiffres d'au moins 160 px, contraste de 15:1 au moins) ; bascule automatique de posture avec moins de 2 % de faux positifs mesurés en salle.

## S06 — Repos

**Objectif :** récupérer sans regarder le téléphone, puis savoir exactement quoi faire.

**Contenu :**
- **Réserve de la série précédente** : 5 pastilles (0 · 1 · 2 · 3 · 4+), facultatives, en haut ; une réponse vocale les remplit.
- **Anneau de repos** façon disque, temps restant en 88 px, durée totale (`sur 2:45 · appris`).
- **FC en direct** sous l'anneau si une ceinture est connectée : valeur, tendance, et le seuil de « prêt » appris.
- Boutons `−15 s` · `+30 s` · **Passer**.
- **Aperçu de la série suivante** et feuille Disques (S09) repliée.

**Interactions :** **Voix** « plus trente », « passe », « combien de disques ? » (réponse parlée : « Par côté : vingt-cinq, quinze, un et quart »). **Auto** Fin de repos : double vibration + son + annonce « Série 4 : cent deux et demi, sept » + passage à S04/S05. **Auto** Avec une ceinture cardio : quand la FC passe sous le seuil appris, l'anneau devient vert (« Prêt ») même si le temps n'est pas écoulé ; rien ne démarre seul.

**États :** *app en arrière-plan* → S07 prend le relais ; *repos dépassé de plus de 3 min* : l'anneau reste plein en gris, le compteur affiche `+3:12`, aucune alerte supplémentaire.

**Critères :** fin de repos signalée à ±1 s près, app au premier plan ou non (coque Android) ; écart toléré de 5 s en PWA pure via Web Push.

## S07 — Notification de séance (Android)

**Objectif :** suivre et piloter le repos sans déverrouiller, depuis l'écran verrouillé ou une montre.

**Contenu (notification persistante, coque Android) :** titre `Repos · 1:42`, ligne `Ensuite : Squat 102,5 × 7`, barre de progression, actions **+30 s**, **Passer**, **Série faite**. Les notifications persistantes ne sont pas relayées sur Wear OS : la fin de repos est donc émise en plus comme notification ponctuelle, qui, elle, apparaît sur la montre. En PWA pure : notification Web Push en fin de repos uniquement, sans compte à rebours.

**Critères :** compte à rebours exact écran éteint ; les actions s'exécutent sans ouvrir l'app ; la notification disparaît à la fin de la séance.

## S08 — Modes de saisie spéciaux

| Mode | Affichage | Saisie | Coach |
|---|---|---|---|
| Charge externe | Charge + reps | Steppers ; total ou par côté | Charge et reps |
| Poids du corps | Reps + lest éventuel (`+10 kg`) | Steppers reps ; lest facultatif | Reps, puis lest quand la fourchette est dépassée |
| Isométrique | Minuteur de maintien (gros chiffres) | **Tap** Démarrer/arrêter ; **Auto** démarrage auto quand le téléphone est posé (après un décompte de 3 s) ; **Voix** « stop » | Durée cible |
| Unilatéral | Côté gauche, puis côté droit | Validation par côté ; le second côté reprend les valeurs du premier | Équilibre gauche/droite signalé si l'écart dépasse 15 % |

**Critères :** le mode est déduit de l'exercice et jamais demandé ; un exercice personnalisé choisit son mode à la création.

## S09 — Feuille Disques

**Contenu :** dessin de la barre chargée aux couleurs officielles des disques, valeur par côté, barre réglable (20/15/10 kg ou valeurs du lieu), **différence par rapport à la série précédente** (`+ 1 × 1,25 par côté`) pour ne pas tout décharger.
**Logique :** le coach privilégie les charges qui demandent le moins de changements de disques sur l'ensemble de la séance (voir [coach](03-coach.md#charges-réalisables-et-disques)).
**Critères :** un seul coup d'œil suffit à charger la barre ; l'affichage de la différence évite de décharger dans 100 % des enchaînements croissants.

## S10 — Feuille Remplacer / Passer

**Objectif :** remplacer une machine occupée en 2 taps, en donnant une raison qui sert au coach.

**Contenu :** 4 motifs en pastilles (**Occupé** · **Pas l'équipement** · **Douleur** · **Pas envie**), puis 3 alternatives classées (même muscle, même schéma moteur, faisables dans le lieu), chacune avec sa charge de départ estimée ; option **Garder, mais adapter** (charge -20 %, amplitude réduite) ; **Passer l'exercice** et **Reporter en fin de séance**.

**Logique :** « Occupé » → l'exercice est simplement reporté ou remplacé ; « Douleur » → zone corporelle à toucher sur la silhouette, puis prudence appliquée sur 2 semaines (voir [coach](03-coach.md#signaux-de-prudence)) ; « Pas envie », 3 fois → proposition de remplacement permanent.
**Critères :** remplacement en 2 taps (motif + alternative) ; **Voix** « remplace », « la machine est prise ».

## S11 — Feuille Plan de séance

Liste des exercices de la séance en cours : faits, actuel, à venir, passés. **Tap** Aller à un exercice, réordonner, reprendre un exercice passé, ajouter un exercice, ajouter une série bonus. L'état de l'exercice quitté est conservé.

## S12 — Bilan

**Objectif :** finir sur une note positive et recueillir un signal en un tap.

**Contenu :** durée, tonnage, séries ; **records du jour** (tampon « RECORD ») ; ressenti global (Facile · Correct · Dur) ; « Pour la prochaine fois » : 1 à 3 ajustements annoncés par le coach ; rythme hebdomadaire mis à jour ; note libre (texte ou **Voix** dictée).
**États :** séance écourtée = bilan normal, sans mention négative ; aucune série = séance non enregistrée.
**Critères :** bilan bouclé en 1 tap ; il y a toujours au moins un élément positif réel (record, régularité, volume) quand les données le permettent, et jamais d'élément inventé.

## S13 — Progrès

Organisé en **quatre questions**, une par section qu'on peut replier, chacune avec une réponse en une phrase avant tout graphique.

| Question | Réponse en tête | Visualisation |
|---|---|---|
| **Est-ce que je progresse ?** | « Squat : +11 kg de 1RM estimé en 12 semaines » | Courbe du 1RM estimé avec bande d'incertitude ; sélecteur d'exercice ; records marqués |
| **Suis-je équilibré ?** | « Ischios en dessous de la cible 3 semaines sur 4 » | Barres horizontales séries/semaine par muscle avec repère de cible ; rapport gauche/droite pour l'unilatéral |
| **Suis-je régulier ?** | « 7 semaines au rythme, 1 joker utilisé » | Grille des semaines (6 mois), sans compte de jours manqués |
| **Le coach a-t-il raison ?** | « 82 % de mes suggestions acceptées telles quelles » | Taux d'acceptation, de modification et de refus par exercice ; lien vers le journal |

**États :** *moins de 3 séances* : silhouettes de graphiques en pointillé et « Ta courbe apparaît après 3 séances ». **Interactions :** toucher une courbe affiche un curseur avec la valeur et la date ; chaque graphique a une vue en tableau.
**Critères :** aucune visualisation sans phrase-réponse ; aucun graphique de type Sankey, sunburst ou Gantt.

## S14 — Fiche exercice

Historique personnel (meilleures séries, 1RM estimé), consigne courte, muscles, matériel, faisabilité par lieu ; **réglages du coach pour cet exercice** : stratégie (fixe/variable), pas de charge, verrouillage, réinitialisation de l'apprentissage, favori.

## S15 — Pourquoi ? et Journal du coach

**Contenu :** la suggestion en grand ; la raison principale en une phrase ; **les données utilisées** (séries, réserve, forme du jour, FC si présente) ; la confiance (5 segments + nombre de séances) ; actions **Accepter** · **Garder l'ancienne valeur** · **Choisir moi-même** · **Ne plus ajuster cet exercice** ; lien vers le **Journal** (chronologie de tout ce que le coach a appris et changé, chaque ligne étant réversible).
**Critères :** toute raison tient en 25 mots ; chaque donnée citée est vérifiable dans l'historique ; **Voix** « pourquoi ? » lit la raison principale.

## S16 — Plan

Semaine type (jours × séances), cycle en cours (`Semaine 3/5, puis allègement`), objectif hebdomadaire, muscles prioritaires, jours et heures préférés. Le coach propose des changements de fréquence quand la pratique réelle diverge (« Tu t'entraînes 2 fois par semaine, pas 4. Passer en full body 2 jours ? »), jamais appliqués sans accord.

## S17 — Bibliothèque

Environ 200 exercices ; recherche instantanée locale ; filtres par muscle, par matériel **et par lieu** (faisable ici) ; favoris ; code couleur par muscle (même code que la carte de récupération) ; création d'exercice (nom, muscle principal, mode de saisie, matériel).

## S18 — Historique

Séances par ordre chronologique (date, nom, lieu, durée, records) ; détail en lecture ; correction d'une série a posteriori (événement correctif, jamais d'effacement silencieux) ; suppression d'une séance avec annulation pendant 5 s.

## S19 — Lieux et matériel

Liste des lieux (Salle, Maison…), chacun avec : nom ; position facultative (pour la reconnaissance automatique) ; étiquette NFC facultative ; inventaire en **divulgation progressive** (préréglage « salle complète », puis barres, disques, haltères, machines, bancs, élastiques, kettlebells) ; aperçu des **charges réalisables** ; nombre d'exercices faisables.
**Critères :** créer un lieu « Maison » avec haltères réglables prend moins de 60 s.

## S20 — Réglages

Voir [réglages](07-engagement-reglages.md#réglages).

## S21 — Capteurs et confidentialité

**Objectif :** voir et contrôler chaque capteur au même endroit.

**Contenu :** une ligne par source (Micro, Mouvement, Ceinture cardio, Position, NFC, Health Connect : sommeil, FC au repos, VFC, pas) avec : état (actif / inactif / non disponible sur cet appareil), **ce que Helio en fait** en une phrase, dernière utilisation, interrupteur. En bas : « Rien ne quitte ton téléphone » (ou la liste exacte de ce qui est synchronisé si un compte est actif), export et suppression.
**Critères :** chaque source se coupe en 1 tap ; désactiver une source retire immédiatement son influence sur le coach, et le journal l'indique.

## S22 — Reprise après absence

**Déclencheur :** 10 jours ou plus sans séance. **Contenu (remplace S02) :** « Content de te revoir. On reprend à environ 90 % pour que tes articulations suivent. » ; séance de reprise pré-allégée ; option « Reprendre là où j'en étais » ; aucun compteur de jours, aucun rythme « cassé » mis en avant.

## S23 — Surcouche vocale

États de l'anneau vocal, visibles en S04 (petit indicateur) et S05 (anneau en bas d'écran) :

| État | Visuel | Son |
|---|---|---|
| Inactif | Anneau gris fin | — |
| À l'écoute | Anneau bleu qui pulse au rythme de la voix | Court « tic » montant à l'ouverture |
| Compris | Transcription normalisée en blanc os (`8 reps · 102,5 kg`) pendant 2 s, puis l'action s'exécute | « Tac » grave |
| Ambigu | Deux propositions en pastilles (`8` / `18`), à choisir au tap ou à la voix | Double tic |
| Non compris | « Je n'ai pas compris » + 3 exemples de commandes | Tic descendant |
| Indisponible | Micro barré + raison (« hors ligne », « permission ») | — |

**Critères :** voir [assistant vocal](04-assistant-vocal.md#critères-dacceptation).
