# Séance par horaire, montage de la barre, éditeur d'exercices

Conception, 30 décembre 2026. À valider avant le plan de développement.

## Pourquoi

Usage réel en production : « je veux taper un exercice et le faire ». Aujourd'hui la séance libre crée une séance avant toute série (carte « en cours » bloquante, bilan à 0), le choix est lent, la charge de la barre est figée et les plans ne se modifient presque pas.

## Objectifs

- Faire un exercice en deux gestes, sans ouvrir ni fermer de séance.
- Voir la barre se monter et connaître son poids réel.
- Modifier n'importe quelle liste d'exercices avec les mêmes gestes.

Hors périmètre : supersets, modèles de séance enregistrés, création d'exercices, édition du catalogue.
Contraintes : journal en ajout seul, `src/lib/domain/` inchangé, couleurs via `tokens.css`, aucune dépendance nouvelle, textes en français.

## 1. Une séance = un créneau de 3 h (option C)

**Règle :** toute série faite moins de 3 h après la première série d'une séance appartient à cette séance. Les exercices sont assemblés dans l'ordre réel, qu'ils viennent d'un plan, d'un choix libre ou d'un mélange. Au-delà de 3 h, une nouvelle séance commence.

- Sans série, rien n'apparaît : ni carte « en cours », ni historique, ni semaine.
- Plus aucune séance à fermer. « Terminer » reste possible : il range la carte et propose le bilan. Un exercice fait ensuite dans le créneau rejoint la même séance.
- Le ressenti est facultatif et jamais bloquant.
- La règle s'applique aussi à l'historique existant et aux séances passées ajoutées à la main.
- Nom : celui de la séance prévue s'il y en a une, sinon « Séance libre ».
- Objectif de la semaine : inchangé (1 série pour une séance prévue, 6 pour une séance libre seule).
- Les séances vides déjà présentes (dont celle qui bloque l'accueil) disparaissent de l'affichage.

Approches écartées : A (séance créée à la première série, fermée après 90 min d'inactivité) et B (séance ouverte, jetée si vide). C est retenue par l'utilisateur.

Comment : le journal ne change pas. Une seule fonction de regroupement à la lecture, par laquelle passent accueil, historique, progrès, coach et notifications.

## 1 bis. Repos dans un enchaînement

- Le repos part de chaque série validée et se calcule sur son heure : quitter l'écran, choisir un autre exercice ou fermer l'app ne le remet pas à zéro.
- Cible : le repos de l'exercice qu'on vient de faire (appris ou par défaut), + 30 s si le suivant est un autre exercice.
- La cible passée, le dépassement s'affiche (+0:42). Au-delà de 10 min, ce n'est plus un repos : le chrono disparaît.
- Le coach n'apprend que des repos de 10 min au plus.
- Durée d'une séance : somme des intervalles entre séries, chacun plafonné à 10 min. Une pause de 2 h ne fait pas une séance de 2 h.

## 2. Faire un exercice

- **Choisir :** champ de recherche ouvert avec le clavier, récents dessous, familles repliées. Un tap choisit.
- **Préparer :** charge et reps, bouton « Commencer ». Pas de bascule en mode posé avant.
- **Enchaîner :** séries sans total (« Série 4 »), mêmes valeurs reprises. Pendant le repos : « Autre exercice ».
- **Accueil :** la carte du créneau en cours n'apparaît qu'avec au moins une série, avec « Reprendre » et « Terminer ».

## 3. Montage de la barre

```
        BARRE COMPLÈTE   60 kg
   ║▌▌▌ ═══════  un seul côté, disques qui glissent en place
    20 kg de disques par côté

   [20] [15] [10] [5] [2,5] [2] [1,25]      toucher = ajouter
   Barre nue  [ − ]  20 kg  [ + ]
```

- Dessin SVG d'une extrémité : manchon, butée, disques. Hauteur et épaisseur selon le poids, une couleur par poids (nouveaux jetons `--plate-*`), valeur écrite sur le disque.
- Toucher un disque de la palette l'ajoute avec une animation de glissement ; toucher un disque posé le retire. Animation réduite : fondu.
- Total = barre nue + 2 × un côté, toujours visible.
- La palette ne propose que les disques possédés ; un disque épuisé est grisé.
- Barre nue : − / + au pas de 0,5 kg, raccourcis 7, 10, 15, 20. Le changement est enregistré dans le matériel.
- Matériel (poids de la barre, disques et quantités) : demandé à l'onboarding si « barre » est cochée, modifiable dans « Mon matériel ». Valeurs actuelles gardées par défaut.
- Le même dessin sert aux haltères à disques (poignée à la place de la barre).
- Ouvert depuis le champ charge sur les écrans de préparation, de série et d'édition.

## 4. Un seul éditeur d'exercices

Gestes, identiques partout :

| Geste | Effet |
|---|---|
| Glisser la poignée (toujours visible) | Changer l'ordre ou interchanger |
| Toucher une ligne | La déplier : charge et reps par série, « + Série », retirer une série |
| Balayer à gauche | Retirer (annulable) |
| « Remplacer » dans la ligne dépliée | Choisir un autre exercice |
| « + Exercice » en bas | Ajouter |

Chaque geste a un équivalent en bouton (accessibilité).

| Écran | Aujourd'hui | Après |
|---|---|---|
| Feuille « La séance » (avant de démarrer) | ordre, retirer, remplacer | éditeur complet |
| Feuille « La séance » (pendant) | passer, ajouter, série bonus | éditeur complet ; les séries faites sont verrouillées |
| Onglet Plan, aperçu d'un jour | lecture seule | éditeur complet |
| « Ajouter une séance passée » | séries, charge, retirer | même composant, avec ordre et remplacement |
| Historique, « Corriger » | charge et reps d'un exercice | inchangé |

Une modification dans l'onglet Plan ou avant de démarrer vaut pour la prochaine occurrence de ce jour seulement. Le coach reprend la main ensuite. (Proposition à confirmer.)

## Lots

1. Créneau de 3 h et « faire un exercice » (répare le blocage).
2. Montage de la barre et matériel.
3. Éditeur d'exercices.

Chaque lot est livrable seul. Fin de lot : `check`, `lint`, `test`, `test:e2e`, puis essai sur téléphone.

## Laissé au réalisateur

Découpage des composants, stockage de la modification d'un jour (`SettingChanged` convient), courbe d'animation, choix des teintes dans la palette du thème.

## Points connus

- Le blocage de l'accueil n'a pas été reproduit. Le lot 1 supprime la carte vide ; la cause reste à vérifier en premier.
- Deux séances réellement distinctes à moins de 3 h seront fondues en une.
