# 03 — Coach adaptatif

> Fait autorité sur : toute valeur proposée par Helio (charge, reps, durée, séries, repos, tempo, variante, exercices).
> Affichage : [01-ecrans.md](01-ecrans.md).

## Philosophie

Un moteur **hybride, déterministe et explicable** : des règles d'entraînement éprouvées (double progression, autorégulation par la réserve, gestion du volume et de la fatigue) dont les **paramètres se personnalisent** avec l'historique. Pas de réseau de neurones : chaque sortie s'explique en une phrase de moins de 25 mots et se rejoue à l'identique à partir du journal d'événements. Le moteur tourne **sur l'appareil**.

Contrainte propre à la maison : **la charge est plafonnée par le matériel**. Le coach doit savoir progresser sans ajouter de poids.

## Données d'entrée

| Donnée | Source | Obligatoire | Usage |
|---|---|---|---|
| Charge, reps, durée (isométrique) | Saisie préremplie (tap ou voix) | Oui | Force estimée, progression |
| Canal de saisie (tap, voix comptée, voix annoncée) | Automatique | Oui | Fiabilité de la donnée (un total corrigé pèse moins) |
| Réserve (RIR) | Pastilles | Non (déduite sinon) | Effort réel |
| Horodatages | Automatique | Oui | Repos réel, durée, habitudes |
| Acceptation, modification, refus des suggestions | Automatique | Oui | Tolérance à la progression |
| Remplacements et motifs | S09 | Oui (motif facultatif) | Préférences, prudence |
| Ressenti de séance | Bilan | Non | Fatigue globale |
| Forme du jour | S02 | Non | Ajustement de la séance |
| Matériel | S01, S18 | Oui | Charges réalisables, exercices faisables |

## Estimateurs

| Estimateur | Méthode | Sortie |
|---|---|---|
| **Force (exercices chargés)** | 1RM estimé à partir de (charge, reps, réserve), lissé (filtre de type Kalman) | Valeur + incertitude |
| **Capacité (poids du corps)** | Meilleure série pondérée par la variante et la réserve, lissée | Reps estimées à réserve 0 |
| **Réponse** | Pente sur les 6 dernières séances | Progresse / stable / baisse |
| **Fatigue par muscle** | Volume pondéré avec décroissance exponentielle (24–72 h selon le muscle) | Récupération en 3 niveaux |
| **Charge globale** | Rapport 7 jours / 28 jours | Normal / élevé |
| **Biais de réserve** | Réserve déclarée comparée aux reps atteintes ensuite | Correction personnelle |
| **Repos utile** | Repos réellement pris et chute de performance entre séries | Durée par exercice |
| **Habitudes** | Jours, heures, durée réelle | Créneaux et durée probables |
| **Préférences** | Fait, remplacé, passé, motif | Affinité par exercice |

## Décisions

### Charge : deux stratégies

| Stratégie | Principe | Exemple |
|---|---|---|
| **Fixe** (défaut) | Même charge pour toutes les séries ; on monte d'un pas quand toutes atteignent le haut de la fourchette à la réserve cible | 20 kg : 12, 12, 11 → 20 kg à nouveau ; 12, 12, 12 → 22 kg |
| **Variable** | Charge de chaque série recalculée selon la réserve de la précédente | Série 1 à 20 kg, réserve 4 → série 2 à 22 kg |

**Ajustement en séance** : une série qui dépasse la fourchette de plus de 2 reps, ou qui échoue, corrige immédiatement la suivante (`◆ ajusté`).

### Charges réalisables

- Toute charge est **réalisable avec le matériel** : paires d'haltères existantes, pas des haltères réglables, disques disponibles, résistances d'élastiques.
- Entre deux charges équivalentes, le coach choisit celle qui **demande le moins de manipulations** sur la séance (ordre des exercices, réglage d'haltère précédent conservé).
- Sans charge réalisable adaptée (pas trop grand), le coach **ajuste les reps** plutôt que de proposer une charge impossible.

### Progression sans charge supplémentaire

Quand la charge est au maximum du matériel, ou pour un exercice au poids du corps, le coach suit une **échelle** et avance d'un barreau quand le haut de la fourchette est atteint à la réserve cible, deux séances de suite :

| Barreau | Exemple (rowing, haltère au max) | Exemple (pompes) |
|---|---|---|
| 1. Reps | Fourchette élargie jusqu'à 15 | Jusqu'à 15–20 |
| 2. Tempo | Descente en 3 s | Descente en 3 s |
| 3. Pause | 1 s en bas ou en haut | 1 s en bas |
| 4. Variante plus difficile | Rowing avec élastique en plus | Pieds surélevés → déclinées → archer |
| 5. Unilatéral ou amplitude | Rowing en déficit | Pompes sur une main assistées |

Chaque exercice de la bibliothèque déclare sa **chaîne de variantes** (plus facile ↔ plus difficile). Le barreau courant est affiché dans S14. Un nouveau matériel (S18) fait revenir l'exercice à la progression par la charge.

### Isométrique

Durée cible par série ; +5 s quand toutes les séries atteignent la cible ; au-delà de 60 s (gainage), passage à une variante plus difficile plutôt qu'à des maintiens de plus en plus longs.

### Reps, volume, réserve, fréquence, repos

| Variable | Règle de base | Personnalisation | Garde-fous |
|---|---|---|---|
| Reps | Selon l'objectif (force 4–6, muscle 8–15, forme 12–20) | Décalage en cas de plateau | Bornes de l'objectif |
| Volume (séries / muscle / semaine) | Minimum efficace selon l'expérience | +1 série/semaine tant que performance et ressenti suivent | Plafond par niveau |
| Réserve cible | 3 en début de cycle → 1 en fin | Correction du biais de réserve | Jamais 0 par défaut sur les exercices lourds |
| Fréquence | Choix de l'onboarding | Alignée sur la pratique réelle (3 semaines) | Proposée, jamais appliquée seule |
| Repos | 60 s (isolation) à 2 min 30 (polyarticulaire) | Repos utile appris | Bornes 30 s – 4 min |

### Forme du jour

| Forme | Ajustement |
|---|---|
| Non renseignée, Normal | Aucun |
| En forme | Série bonus proposée en fin d'exercice si la fourchette est dépassée |
| Fatigué | Réserve cible +1, −1 série par exercice, isolation en dernier |

### Choix et ordre des exercices

- **Génération** (S03) sous contraintes : temps disponible, récupération par muscle, volume restant dans la semaine, matériel, préférences, variété sur 4 semaines.
- **Ordre** : polyarticulaires d'abord ; pas deux exercices lourds consécutifs sur le même muscle ; regroupement des exercices qui partagent un réglage d'haltère ; supersets haut/bas quand le temps est court. Recherche locale, quelques millisecondes.
- **Vérifications** affichées en phrases, jamais en note.

### Remplacements

Alternatives classées par muscle principal, schéma moteur (poussée, tirage, charnière de hanche, flexion de genou…), faisabilité, affinité. Charge ou reps de départ estimées depuis l'exercice d'origine, avec 10 % de prudence sans historique.

### Signaux de prudence

Helio ne pose aucun diagnostic. Trois signaux :

| Signal | Déclencheur | Réponse |
|---|---|---|
| Douleur déclarée | Motif « Douleur » + zone (S09) | Exercices sollicitant la zone : charge ou variante −1 cran, réserve +2, pendant 2 semaines ; au 3e signalement en 30 jours, suggestion de consulter |
| Chute de performance | Baisse de plus de 7 % sur 2 séances, hors forme « Fatigué » | Proposition d'allègement anticipé |
| Surcharge | Rapport 7 j / 28 j élevé + ressenti « Dur » deux fois de suite | Proposition d'allègement ; volume gelé |

### Allègement

Toutes les 4 à 6 semaines (−40 % de volume, réserve +2), anticipé par un signal de prudence, retardé si tout progresse ; annoncé une séance à l'avance, refusable.

## Démarrage à froid

1. Charges et reps prudentes, d'après l'expérience, l'objectif et le matériel.
2. Première séance de **calibration** : réserve demandée à chaque série (au doigt), correction dès la série suivante.
3. Après 3 séances, les badges « calibrage » disparaissent.

## Explicabilité et contrôle

- Toute valeur du coach est en bleu ; « Pourquoi ? » à un tap (S14).
- Raisons générées par **gabarits déterministes** (pas de modèle de langage) : exactes, instantanées, hors ligne.
- Confiance en 5 niveaux (incertitude + nombre de séances).
- **Autonomie** : Carnet (aucune suggestion) · **Coach** (préremplissage, défaut) · Pilote (volume et allègements appliqués seuls, notés au journal).
- **Les refus sont un signal** : 3 refus de hausse divisent le pas par deux, et le coach le dit.
- **Journal** horodaté, chaque ligne réversible.

## Garde-fous

| Garde-fou | Valeur |
|---|---|
| Hausse de charge par séance | Un pas de matériel au plus |
| Après un échec | Jamais de hausse à la séance suivante |
| Volume | Jamais +2 séries par muscle d'une semaine à l'autre |
| Charge ou variante proposée | Toujours réalisable avec le matériel déclaré |
| Total corrigé à la voix | Pris en compte, mais un total « annoncé » pèse moitié moins qu'un total compté dans l'estimation |

## Exécution

TypeScript pur dans un **Web Worker**, déterministe ; recalcul léger après chaque série (moins de 20 ms), complet après chaque séance ; version du moteur enregistrée avec chaque suggestion ; tests par **scénarios rejoués** (6 mois synthétiques : progression, charge plafonnée, plateau, douleur, vacances).

## Critères d'acceptation

- 75 % des séries validées sans modification après 3 séances.
- 0 charge irréalisable avec le matériel déclaré.
- Quand la charge est au maximum, la suggestion suivante est toujours un barreau de l'échelle, jamais une charge supérieure.
- 100 % des suggestions ont une raison et des données consultables.
- Un rejeu du journal reproduit à l'identique toutes les suggestions affichées.
