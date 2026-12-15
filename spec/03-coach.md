# 03 — Coach adaptatif

> Fait autorité sur : toute valeur proposée par Helio (charge, reps, séries, repos, exercices, forme du jour).
> Les sources de données sont décrites dans [05-capteurs.md](05-capteurs.md) ; l'affichage dans [01-ecrans.md](01-ecrans.md).

## Philosophie

Un moteur **hybride, déterministe et explicable** : des règles d'entraînement éprouvées (double progression, autorégulation par la réserve, gestion du volume et de la fatigue) dont les **paramètres sont personnalisés** par des estimateurs statistiques simples. Pas de réseau de neurones : chaque sortie doit pouvoir s'expliquer en une phrase de moins de 25 mots, et chaque calcul doit pouvoir être rejoué à l'identique à partir du journal d'événements.

Le moteur tourne **sur l'appareil**. Il ne dépend d'aucun serveur : ni pour calculer, ni pour apprendre.

## Données d'entrée

| Donnée | Source | Obligatoire | Usage principal |
|---|---|---|---|
| Charge, reps, durée (isométrique) | Saisie préremplie (tap, voix) | Oui | Force estimée |
| Réserve (RIR) | Pastilles, voix | Non (déduite sinon) | Effort réel |
| Horodatages des séries | Automatique | Oui | Repos réel, durée des séances, habitudes |
| Acceptation, modification, refus des suggestions | Automatique | Oui | Tolérance à la progression |
| Remplacements et motifs | Feuille S10 | Oui (motif facultatif) | Préférences, matériel, prudence |
| Ressenti de séance | Bilan | Non | Fatigue globale |
| Forme du jour confirmée | S02 | Non | Ajustement de la séance |
| Sommeil, FC au repos, VFC | Health Connect (coque Android) | Non | Préremplissage de la forme du jour |
| Pas, activités enregistrées | Health Connect | Non | Fatigue des jambes liée à une autre activité |
| FC pendant la séance | Ceinture Bluetooth | Non | Repos piloté par la récupération cardiaque |
| Lieu | Position, NFC, choix manuel | Non | Matériel disponible |

## Estimateurs

| Estimateur | Méthode | Sortie | Mis à jour |
|---|---|---|---|
| **Force par exercice** | 1RM estimé à partir de (charge, reps, réserve) ; lissage de type filtre de Kalman | Valeur + incertitude | Après chaque série |
| **Réponse** | Pente du 1RM estimé sur les 6 dernières séances | Progresse / stable / baisse | Après chaque séance |
| **Fatigue par muscle** | Volume pondéré par l'intensité avec décroissance exponentielle (demi-vie de 24 à 72 h selon la taille du muscle) | Récupération 0–100 % (affichée en 3 niveaux) | Continu |
| **Charge globale** | Rapport charge aiguë (7 j) / chronique (28 j) | Normal / élevé | Quotidien |
| **Forme du jour** | Écarts au **profil personnel** (moyenne sur 30 j) du sommeil, de la FC au repos et de la VFC, pondérés ; poids ajustés quand l'utilisateur corrige la proposition | En forme / Normal / Fatigué + sources | Au lancement de l'app |
| **Biais de réserve** | Comparaison entre la réserve déclarée et les reps réellement atteintes aux séries suivantes | Correction personnelle (ex. « annonce 1 de réserve de trop ») | Après chaque séance |
| **Seuil de récupération cardiaque** | FC au début des séries réussies, par exercice | Seuil « prêt » en bpm | Après chaque séance avec ceinture |
| **Repos utile** | Repos réellement pris + chute de performance entre séries | Durée par exercice | Après chaque séance |
| **Habitudes** | Jours, heures, durée réelle des séances | Créneaux probables | Hebdomadaire |
| **Préférences** | Affinité par exercice (fait, remplacé, passé, motif) | Score par exercice | Après chaque séance |

## Décisions

### Charge : deux stratégies

Choix par exercice (réglage global par défaut, modifiable dans S14).

| Stratégie | Principe | Pour qui | Exemple |
|---|---|---|---|
| **Fixe** (défaut) | Même charge pour toutes les séries ; on ajuste les reps ; on monte d'un pas quand toutes les séries atteignent le haut de la fourchette à la réserve cible | Ceux qui veulent un plan lisible et peu de changements de disques | 100 kg : 8, 8, 7, 7 → la prochaine fois 100 kg à nouveau ; 8, 8, 8, 8 → 102,5 kg |
| **Variable** | La charge de chaque série est recalculée selon la réserve de la précédente | Ceux qui s'autorégulent finement | Série 1 à 100 kg, réserve 4 → série 2 à 105 kg |

**Ajustement en séance (les deux stratégies) :** si une série dépasse la fourchette de plus de 2 reps, ou si elle échoue, la série suivante est corrigée immédiatement et marquée `◆ ajusté`.

### Charges réalisables et disques

- Toute charge proposée est **arrondie à une charge réalisable** dans le lieu courant (barres, disques par paires, haltères disponibles, pas de machine).
- Sur une séance, le moteur choisit parmi les charges équivalentes celle qui **minimise les changements de disques** (ordre des séries d'échauffement, réutilisation de la configuration précédente).
- Quand aucune charge réalisable ne correspond (ex. pas de petits disques), le moteur ajuste les reps plutôt que de proposer une charge impossible.

### Reps, volume, réserve, fréquence

| Variable | Règle de base | Personnalisation | Garde-fous |
|---|---|---|---|
| Reps | Fourchette selon l'objectif (force 3–6, muscle 6–12, forme 10–15) | Décalage de fourchette en cas de plateau | Bornes de l'objectif |
| Volume (séries / muscle / semaine) | Départ au volume minimal efficace selon l'expérience | +1 série/semaine tant que performance et ressenti suivent ; réduit si la fatigue par muscle reste haute | Plafond par niveau ; plafond utilisateur |
| Réserve cible | 3 en début de cycle → 1 en fin de cycle | Correction du biais de réserve | Jamais 0 sur les polyarticulaires lourds par défaut |
| Fréquence | Choix de l'onboarding | Alignée sur la pratique réelle (3 semaines) | Toujours proposée, jamais appliquée seule |
| Repos | 90 s (isolation) à 3 min (polyarticulaire lourd) | Repos utile appris ; signal « prêt » via la FC | Bornes 45 s – 5 min |

### Forme du jour

| Forme confirmée | Ajustement de la séance |
|---|---|
| En forme | Aucun ; le coach peut proposer une série bonus en fin d'exercice si les reps dépassent la fourchette |
| Normal | Aucun |
| Fatigué | Réserve cible +1 et -1 série par exercice ; isolation en dernier, éventuellement retirée |

La forme proposée n'est jamais appliquée sans être affichée ; l'utilisateur la corrige en 1 tap. Trois corrections dans le même sens réduisent le poids de la source concernée (et le journal l'indique).

### Choix et ordre des exercices

- **Génération de séance** (écran Préparer) : sélection sous contraintes : budget de temps, muscles récupérés, volume restant dans la semaine, matériel du lieu, préférences, variété sur 4 semaines.
- **Ordre** : polyarticulaires lourds d'abord ; pas deux exercices lourds consécutifs sur le même muscle principal ; alternance haut/bas en superset quand le temps est court. Résolution par recherche locale (quelques millisecondes pour 8 exercices) : la puissance d'un algorithme génétique, comme dans Jim, n'est pas nécessaire.
- **Vérifications** affichées à la place d'un score : récupération, équilibre, faisabilité, durée estimée. Chaque vérification est une phrase.

### Remplacements

Alternatives classées par : même muscle principal, même schéma moteur (poussée horizontale, charnière de hanche…), faisabilité dans le lieu, affinité. Charge de départ estimée à partir du 1RM de l'exercice d'origine et d'un coefficient de transfert, avec prudence (-10 %) tant que l'exercice n'a pas d'historique.

### Signaux de prudence

Helio n'est pas un dispositif médical et ne pose aucun diagnostic. Il réagit à trois signaux :

| Signal | Déclencheur | Réponse |
|---|---|---|
| **Douleur déclarée** | Motif « Douleur » + zone touchée (S10) ou note vocale « douleur à l'épaule » | Exercices sollicitant la zone : charge -20 % et réserve +2 pendant 2 semaines, alternatives proposées en premier. Au 3e signalement en 30 jours : « Si la douleur persiste, parles-en à un professionnel de santé. » |
| **Chute de performance** | 1RM estimé en baisse de plus de 7 % sur 2 séances consécutives, hors forme « Fatigué » | Proposition d'allègement anticipé |
| **Surcharge** | Rapport charge aiguë/chronique élevé + ressenti « Dur » 2 fois de suite | Proposition d'allègement ; volume gelé |

### Allègement

Planifié toutes les 4 à 6 semaines (-40 % de volume, réserve +2) ; anticipé par un signal de prudence ; retardé si tout progresse. Toujours annoncé une séance à l'avance et refusable.

## Démarrage à froid

1. Charges de départ prudentes, déduites de l'expérience et de l'objectif ; poids de corps utilisé seulement s'il a été donné.
2. Première séance de **calibration** : la réserve est demandée à chaque série et la correction s'applique dès la série suivante.
3. Après 3 séances, l'incertitude passe sous le seuil et les badges « calibrage » disparaissent.

## Explicabilité et contrôle

- **Marquage** : toute valeur du coach est en bleu `--coach` ; « Pourquoi ? » est accessible en un tap (S15) ou à la voix.
- **Raisons générées par gabarits** déterministes à partir des faits utilisés (« Tes 3 dernières séries de squat ont fini à 3 de réserve ; ta cible est 2 : on monte d'un pas »). Pas de modèle de langage : les explications doivent être exactes, instantanées et disponibles hors ligne.
- **Confiance** : 5 niveaux, dérivés de l'incertitude du 1RM et du nombre de séances.
- **Trois niveaux d'autonomie** (global, modifiable par exercice) :

| Niveau | Comportement |
|---|---|
| **Carnet** | Aucune suggestion ; reprend la dernière performance |
| **Coach** (défaut) | Valeurs préremplies, modifiables d'un geste |
| **Pilote** | Volume, allègements et réorganisations appliqués automatiquement, et notés dans le journal |

- **Les refus sont un signal** : 3 refus de hausse sur un exercice divisent son pas de progression par deux, et le coach le dit.
- **Journal** : chaque apprentissage ou changement est horodaté, lié à ses données et **réversible individuellement**.
- **Désactivation d'une source** (ex. sommeil) : son influence disparaît immédiatement des calculs suivants.

## Garde-fous

| Garde-fou | Valeur |
|---|---|
| Hausse de charge maximale par séance | 5 % (2,5 % au-delà de 3 ans de pratique) |
| Après un échec | Jamais de hausse à la séance suivante |
| Volume hebdomadaire | Plafond par niveau, jamais +2 séries/muscle d'une semaine à l'autre |
| Charge proposée | Toujours réalisable dans le lieu |
| Capteurs | Ne modifient qu'une proposition, jamais une donnée enregistrée |

## Exécution

- Moteur en TypeScript dans un **Web Worker**, pur et déterministe : mêmes événements en entrée, mêmes suggestions en sortie.
- Recalcul léger après chaque série (moins de 20 ms), complet après chaque séance.
- **Version du moteur** enregistrée avec chaque suggestion, pour que le journal reste juste après une mise à jour.
- Tests par **scénarios rejoués** : profils synthétiques sur 6 mois (progression, plateau, blessure, vacances, deux lieux).

## Critères d'acceptation

- 75 % ou plus des séries validées sans modification après 3 séances.
- Taux d'acceptation des hausses entre 60 et 85 % (en dessous, le coach est trop agressif ; au-dessus, trop prudent).
- 0 charge irréalisable proposée dans un lieu dont l'inventaire est renseigné.
- 100 % des suggestions ont une raison et des données consultables.
- Un rejeu complet du journal reproduit à l'identique toutes les suggestions affichées.
