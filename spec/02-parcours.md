# 02 — Parcours utilisateur

> Fait autorité sur : l'enchaînement des écrans dans le temps.
> Les identifiants `S..` renvoient à [01-ecrans.md](01-ecrans.md).

Huit parcours couvrent le cycle de vie complet. Chaque étape précise la voie utilisée (**Tap**, **Voix**, **Auto**) et son critère.

## Persona de référence

**Inès, 29 ans, 2 ans de pratique.** Trois séances par semaine, en salle le lundi et le vendredi, dans son garage (barre, disques, banc) le mercredi. Téléphone Android, écouteurs, parfois une ceinture cardio. Elle déteste remplir des formulaires entre deux séries et a abandonné deux apps après des vacances.

---

## J1 — Premier lancement → première série

| # | Moment | Inès | Helio | Voie | Critère |
|---|---|---|---|---|---|
| 1 | Lien reçu | Ouvre le lien dans Chrome | App chargée, aucun compte demandé | — | Interactif en moins de 2 s en 4G |
| 2 | S01 | 4 réponses | Crée « Salle » et « Maison » avec des inventaires types, génère un plan sur 3 jours | Tap | Moins de 90 s |
| 3 | Fin S01 | — | Bannière « Installer Helio » avec le gain (« écran verrouillé, hors ligne ») | Tap | Non bloquante |
| 4 | S02 | Touche Démarrer | Séance de **calibration** : charges prudentes | Tap | 1 tap |
| 5 | S04, 1re série | Fait 10 reps au lieu de 8 | Propose la réserve ; ajuste la série suivante (+5 %) avec `◆ ajusté` | Tap | Ajustement visible avant la série suivante |
| 6 | S06, 1er repos | Pose le téléphone sur le banc | **Premier moment de valeur pour la voix** : « Tu peux me parler pendant le repos. Activer le micro ? » | Tap | Demande de permission seulement à ce moment |
| 7 | S05 | Dit « huit » | Enregistre, confirme à l'écran et par un son | Voix | Moins de 1,5 s entre la fin de la parole et la confirmation |

**Moment de vérité :** la première série doit être plus rapide qu'un carnet papier.

## J2 — Séance type, téléphone en main

| # | Moment | Action | Voie | Critère |
|---|---|---|---|---|
| 1 | S02 | La forme du jour est préremplie (« Normal »), Inès ne touche rien | Auto | 0 tap si elle est d'accord |
| 2 | S02 → S04 | Démarrer | Tap | — |
| 3 | S04 × 17 | « Série faite » sans modification dans la plupart des cas | Tap | 80 % des séries validées sans modification |
| 4 | S06 | Ignore la réserve ; elle est déduite des reps réalisées | Auto | Aucune saisie obligatoire |
| 5 | S06 → S04 | Fin de repos : vibration, passage automatique | Auto | ±1 s |
| 6 | S12 | Touche « Correct », puis Terminer | Tap | 2 taps |

## J3 — Séance mains libres

Inès porte des écouteurs et une ceinture cardio ; le téléphone reste posé sur le banc.

| # | Moment | Action | Voie | Critère |
|---|---|---|---|---|
| 1 | Arrivée | La coque Android reconnaît la salle : notification « Bas du corps A ? » ; elle touche **Démarrer** sur la notification | Auto + Tap | Notification uniquement si le géorepérage est activé |
| 2 | Pose le téléphone | S05 s'affiche ; annonce « Squat, série 1 : soixante kilos, huit » | Auto | Bascule en moins de 600 ms |
| 3 | Fin de série | « Série faite, huit, réserve trois » | Voix | Une seule phrase suffit pour les trois informations |
| 4 | Repos | La FC descend ; à 108 bpm (seuil appris), un son « prêt » retentit à 1:50 au lieu de 2:30 | Auto | Rien ne démarre sans elle |
| 5 | « C'est quoi la suite ? » | « Série 2 : soixante-deux et demi, huit. Ajoute un et quart de chaque côté. » | Voix | Réponse en moins de 3 s |
| 6 | Erreur | Elle dit « dix-huit » au lieu de « huit » | Voix | Helio propose `8` / `18` (valeur improbable) ; « huit » corrige |
| 7 | Musique | Les annonces baissent la musique sans la couper | Auto | Musique rétablie en moins de 500 ms après l'annonce |

**Moment de vérité :** une séance entière sans toucher l'écran, sans une seule mauvaise saisie non rattrapée.

## J4 — Machine occupée

| # | Action | Voie |
|---|---|---|
| 1 | La presse est prise. S04 → Remplacer (ou « la machine est prise ») | Tap / Voix |
| 2 | S10 : motif « Occupé » présélectionné par la voix ; 3 alternatives faisables dans ce lieu | Auto |
| 3 | Choisit Hack squat, charge estimée 80 kg | Tap |
| 4 | Troisième fois en un mois : « Intégrer le hack squat au plan ? » au bilan | Auto |

**Critère :** remplacement en 2 taps ; la proposition de remplacement permanent n'arrive jamais pendant la séance.

## J5 — Mauvaise nuit

| # | Action | Voie |
|---|---|---|
| 1 | Health Connect : 5 h 20 de sommeil, FC au repos +6 bpm par rapport à sa moyenne sur 30 jours | Auto |
| 2 | S02 : forme du jour présélectionnée sur « Fatigué », séance proposée allégée (réserve cible +1, -1 série par exercice) | Auto |
| 3 | Inès se sent bien : touche « Normal » ; la séance d'origine revient | Tap |
| 4 | Le coach note l'écart ; si cela se répète, il réduit l'influence du sommeil dans son calcul de forme et l'indique dans le journal | Auto |

**Critère :** les capteurs ne décident jamais seuls ; le désaccord de l'utilisatrice sert à recalibrer le coach.

## J6 — Plateau

| # | Action | Voie |
|---|---|---|
| 1 | Développé couché : 3 séances sans progression du 1RM estimé | Auto |
| 2 | S02 : note du coach « Développé couché stable depuis 3 séances. Je propose de passer en 4 × 4–6 pendant 3 semaines. » + Pourquoi ? | Auto |
| 3 | S15 : Inès choisit « Choisir moi-même » et garde 3 × 6–8 | Tap |
| 4 | Le coach respecte le choix et ne repose pas la question avant 3 nouvelles séances sans progrès | Auto |

## J7 — Absence et reprise

| # | Jour | Helio |
|---|---|---|
| 1 | J+1 après le créneau habituel manqué | Un seul rappel bienveillant, uniquement si les rappels sont activés |
| 2 | J+2 à J+9 | Silence |
| 3 | J+10, ouverture | S22 : « Content de te revoir », séance à 90 % |
| 4 | Première séance de reprise | Le rythme repart ; la grille de régularité montre la pause comme une case vide, sans couleur d'alerte |

**Moment de vérité :** revenir ne doit coûter aucune honte.

## J8 — Salle et maison

| # | Moment | Helio |
|---|---|---|
| 1 | Mercredi, garage : Inès ouvre l'app | La position (au premier plan) ou l'étiquette NFC collée sur le rack sélectionne le lieu « Maison » |
| 2 | S02 | La séance remplace le leg curl par un soulevé de terre roumain, faute de machine ; le coach l'explique en une ligne |
| 3 | S09 | Les disques proposés sont ceux du garage : sans disques de 1,25 kg, les charges progressent par 5 kg et le coach adapte les reps en conséquence |

**Critère :** aucun exercice infaisable n'est jamais proposé dans un lieu connu.
