# 02 — Parcours utilisateur

> Fait autorité sur : l'enchaînement des écrans dans le temps.
> Les identifiants `S..` renvoient à [01-ecrans.md](01-ecrans.md), les textes `L-xx` au [design system](08-design-system.md#textes-dinterface). Voies : **Tap**, **Voix**, **Auto**.
> Version 3.0 : intègre l'audit UI/UX (`AUDIT-UX.md`).

## Contexte d'usage

Un seul utilisateur, **à la maison** (persona : Sam, voir [`SPEC.md`](../SPEC.md#persona-de-référence)). Matériel type : haltères réglables, barre de traction, banc, élastiques, tapis. Le téléphone est le plus souvent **posé au sol ou sur le banc**, à 1 ou 2 m, écran vers le haut ; il est pris en main entre les exercices. Connexion internet disponible (wifi ou 4G/5G). Aucune contrainte commerciale : Helio n'a qu'un utilisateur à satisfaire.

Conséquences de conception :
- **Exercices au poids du corps fréquents** (pompes, tractions, fentes, gainage) : compter les reps à voix haute est naturel, c'est donc le cœur de la voix.
- **Charges plafonnées** par le matériel (ex. haltères de 24 kg maximum) : le coach doit savoir progresser autrement qu'en ajoutant du poids.
- **Pas de file d'attente pour une machine, pas de trajet** : le parcours se concentre sur la boucle série → repos.

---

## J1 — Premier lancement → première série

| # | Moment | Utilisateur | Helio | Voie | Critère |
|---|---|---|---|---|---|
| 1 | Ouverture | Ouvre l'URL, installe la PWA | App prête, aucun compte | Tap | Interactif en moins de 2 s |
| 2 | S01 | Objectif, expérience, **matériel** (cartes cochables), jours et durée | Génère un plan adapté au matériel | Tap | Moins de 2 min, sans clavier |
| 3 | S25 | Lit « Ton plan est prêt », touche **C'est parti** | Montre la semaine type et le matériel pris en compte | Tap | 1 tap |
| 4 | S02 | Touche Démarrer | Séance de **calibration** : charges et reps prudentes | Tap | 1 tap |
| 5 | S24, avant la 1re série | Lit L-01, L-02, voit la démonstration du compteur, touche **Activer le micro** | Demande système du micro, à ce moment seulement | Tap | Aucune demande de permission avant |
| 6 | S04 → S05 (pompes) | Pose le téléphone, compte à voix haute « un, deux… douze » | Bascule en posture posée ; le grand compteur et la jauge suivent chaque nombre | Auto puis Voix | Affichage à moins d'une rep de retard |
| 7 | « stop » | — | Série enregistrée (12), son « clac », le compteur rejoint le rail, repos posé (S07P), bandeau L-08 | Voix | Moins de 1 s entre « stop » et le début du repos |
| 8 | S07P | Corrige : « non, onze » | Total corrigé, le repos continue | Voix | La correction n'interrompt pas le repos |

**Moment de vérité :** la première série comptée à la voix doit fonctionner sans que l'utilisateur ait lu une seule consigne.

## J2 — Séance type, téléphone posé, voix

| # | Moment | Action | Voie | Critère |
|---|---|---|---|---|
| 1 | S02 | Forme du jour : touche « Normal » (facultatif) | Tap | 0 ou 1 tap |
| 2 | S02 → S05 | Démarrer, puis poser le téléphone : l'écran passe en lecture à distance | Tap + Auto | Bascule en moins de 600 ms |
| 3 | Série au poids du corps | Compte « un… quinze », puis « stop » | Voix | Compteur exact dans 95 % des séries |
| 4 | Série avec haltères | Compte, ou se tait et dit seulement « stop » : la valeur prévue est enregistrée | Voix | « stop » seul suffit |
| 5 | Repos (S07P) | Lit le temps restant à 1,5 m ; anneau de bord d'écran ; sons à 10 s et à 0 ; annonce « Série 3 : quinze » | Auto | Annonce de moins de 3 s ; aucun besoin de reprendre le téléphone |
| 5b | Changement d'exercice (S23) | Voit l'exercice suivant, le matériel à prendre et le réglage d'haltère | Auto | Repos allongé de 30 s |
| 6 | Gainage | « go » lance le chrono, « stop » l'arrête | Voix | Démarrage en moins de 500 ms après « go » |
| 7 | Fin | S11 : toucher un ressenti termine la séance | Tap | 2 taps en tout (Démarrer + ressenti) |

## J3 — Séance téléphone en main, sans voix

Même boucle au doigt : « Série faite » (88 px), `±` sur les reps, repos automatique, réserve facultative sous le minuteur, correction du total par `±` pendant 10 s. Le parcours doit être **aussi complet sans voix** : la voix est un confort, pas une dépendance. Taps : 1 par série (+1 facultatif pour la réserve).

## J4 — Charge plafonnée

| # | Action | Voie |
|---|---|---|
| 1 | Rowing haltère : 24 kg (maximum disponible) × 12, 12, 12 au haut de la fourchette | Auto |
| 2 | Le coach ne peut plus ajouter de charge. Il propose, dans l'ordre : reps supplémentaires (jusqu'à 15), puis **tempo** (3 s en descente), puis pause en bas de mouvement, puis variante plus difficile | Auto |
| 3 | Note du coach : « Rowing à 24 kg, ton maximum. On passe à 3 s en descente. » + Pourquoi ? | Auto |
| 4 | L'utilisateur peut indiquer un nouveau matériel (« J'ai maintenant 32 kg ») dans Mon matériel ; le coach repart sur la charge | Tap |

## J5 — Exercice remplacé

| # | Action | Voie |
|---|---|---|
| 1 | Épaule gênée au développé militaire : Remplacer → motif « Douleur » (facultatif) → zone « Épaule » sur la silhouette | Tap |
| 2 | 3 alternatives faisables avec le matériel (visibles dès l'ouverture de la feuille) ; choix : élévations latérales à l'élastique | Tap |
| 3 | Prudence appliquée 2 semaines sur les exercices qui sollicitent l'épaule | Auto |

## J6 — Plateau

Développé couché aux haltères stable depuis 3 séances : le coach propose un changement de fourchette ; l'utilisateur peut refuser, et le coach attend 3 nouvelles séances sans progrès avant de reposer la question.

## J7 — Absence et reprise

| # | Moment | Helio |
|---|---|---|
| 1 | Pendant l'absence | Rien (les rappels sont désactivés par défaut) |
| 2 | Retour après 10 jours ou plus | S21 : « Content de te revoir », séance à 90 % |
| 3 | Grille de régularité | La pause apparaît en case vide, sans couleur d'alerte |

## J8 — Voix difficile

| # | Situation | Comportement |
|---|---|---|
| 1 | Musique forte dans la pièce | Les nombres incohérents (saut en arrière, saut de plus de 3) sont ignorés ; le compteur reste juste |
| 2 | Deux nombres manqués (« six… neuf ») | Le compteur comble 7 et 8 avec une animation discrète |
| 3 | Rien n'est reconnu pendant une série | Le compteur affiche la valeur prévue en gris ; « stop » ou un tap valide |
| 4 | Plus d'internet | Avec Web Speech : bandeau L-12, micro barré, l'écran se valide par appui maintenu ; au retour du réseau, reprise silencieuse et L-13 pendant 2 s. Avec Vosk (si retenu après l'essai S1) : aucun changement |

**Critère :** aucune série perdue ou faussée sans possibilité de correction en 1 tap ou 1 mot.

## J9 — Pause et sortie de séance

| # | Situation | Comportement | Voie |
|---|---|---|---|
| 1 | Le téléphone sonne en pleine séance | Pause (en-tête) → S26 ; chrono gelé | Tap |
| 2 | Retour | **Reprendre** : retour exact à l'état d'avant | Tap |
| 3 | Plus le temps | **Finir maintenant** → S11 avec les séries faites | Tap |
| 4 | Séance ratée | **Abandonner** : sortie immédiate, sans bandeau | Appui maintenu |
| 5 | Application rouverte après plus de 30 min | L-18 : Reprendre ou Finir là | Tap |

**Critère :** aucune boîte de confirmation ; aucune série perdue.

## J10 — Série unilatérale

| # | Action | Voie |
|---|---|---|
| 1 | Fentes, `CÔTÉ GAUCHE` : compte jusqu'à 11, dit « stop » | Voix |
| 2 | « Change de côté » : décompte de 5 s, sans repos | Auto |
| 3 | `CÔTÉ DROIT` (rappel « Gauche : 11 ») : compte, dit « stop » | Voix |
| 4 | Une seule série journalisée (11 / 11), puis repos | Auto |

## J11 — Séance libre

Un jour de repos, Sam a 15 minutes et choisit ses exercices au fur et à mesure.

| # | Action | Voie |
|---|---|---|
| 1 | S02 (jour de repos) : **Séance libre** → S28 « Par quoi commences-tu ? » | Tap |
| 2 | Tape un exercice dans « Proposé » (ou une famille, puis l'exercice) → S04 | Tap |
| 3 | Après la dernière série, S23 : « À toi de choisir » ; **Choisir** pendant le repos, puis un exercice | Tap |
| 4 | Fin du repos → S04 de l'exercice choisi ; à la fin, S28 « Exercice suivant ? » | Auto |
| 5 | **Terminer la séance** → S11 | Tap |

**Critère :** aucun passage automatique au bilan. Détail : [`SEANCE-LIBRE.md`](../SEANCE-LIBRE.md) §4.

## J12 — Autour de la séance

| Moment | Helio |
|---|---|
| La séance du jour est finie | Aujourd'hui : « Fait pour aujourd'hui », prochaine séance visible, « M'entraîner encore » |
| Jour de repos | « Voir la prochaine séance » ; si un jour prévu reste ouvert, « La faire aujourd'hui » |
| Après une séance libre (48 h) | Une ligne dit ce que le coach a changé dans la suite |
| Entraînement sans l'app | Menu ou Historique : « Ajouter une séance passée » (14 jours) |
| Jours, durée, objectif, niveau changent | « Mon entraînement » |
| Gêne avant de commencer | Feuille « La séance » : « Une gêne quelque part ? » |
| Nouveau téléphone | Étape 1 de l'onboarding : « J'ai déjà une sauvegarde » |

**Critère :** aucun texte n'évoque un manque ; au plus un élément jaune par écran.
