# 03 — Coach adaptatif

> Fait autorité sur : toute valeur proposée par Helio (charge, reps, durée, séries, repos, tempo, variante, exercices).
> Affichage : [01-ecrans.md](01-ecrans.md).
> Version 3.0 : le modèle d'estimation est entièrement spécifié, implémenté en référence et évalué dans [`ml/MODELE.md`](../ml/MODELE.md) (banc d'essai, ablation, critères). Ce fichier en donne les décisions ; `ml/MODELE.md` fait autorité sur les équations et les a priori.

## Philosophie

Un moteur **hybride, déterministe et explicable** : un **modèle bayésien d'état** par exercice (filtre de Kalman sur la log-force, a priori tirés de la littérature, personnalisation en ligne) alimente des règles d'entraînement éprouvées (double progression, autorégulation par la réserve, gestion du volume et de la fatigue), qui décident à partir de **probabilités** plutôt que de la dernière séance. Pas de réseau de neurones (un seul utilisateur, aucune donnée de population, explicabilité exigée) : chaque sortie s'explique en une phrase de moins de 25 mots et se rejoue à l'identique à partir du journal d'événements. Le moteur tourne **sur l'appareil**.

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
| **Force (exercices chargés)** | Filtre de Kalman niveau + pente sur log 1RM ; chaque série donne une mesure (réserve déclarée, échec) ou une **borne basse** (cible atteinte sans réserve, réserve « 4+ »), traitée par mise à jour censurée | Valeur + intervalle + pente |
| **Capacité (poids du corps)** | Même filtre sur log reps à l'échec, une par variante ; nouvelle variante : a priori transféré par le ratio de difficulté | Reps estimées à réserve 0 |
| **Maintien isométrique** | Même filtre sur log durée ; cible atteinte = borne basse | Durée maximale estimée |
| **Réponse** | Pente du filtre et son incertitude | Progresse / stable / baisse |
| **Fatigue intra-séance** | Régression bayésienne : perte de reps d'une série à l'autre selon le repos | Cibles de reps par série |
| **Fatigue par muscle** | Impulsion-réponse (décroissance exponentielle, 24–72 h selon le muscle) et effet sur la performance appris | Récupération en 3 niveaux + heure de retour à « prêt »|
| **Charge globale** | Rapport 7 jours / 28 jours | Normal / élevé |
| **Biais de réserve** | Moyenne bayésienne : réserve déclarée moins réserve impliquée par le modèle (appris seulement quand le modèle est assez sûr) | Correction personnelle |
| **Repos utile** | Déduit de la fatigue intra-séance : plus court repos qui limite la perte à 5 % par série (30 s – 4 min) | Durée par exercice |
| **Durée de séance** | Moyennes lissées de la durée d'une série et du repos réel, par exercice | Estimation de S03 |
| **Habitudes** | Jours, heures, durée réelle | Créneaux et durée probables |
| **Préférences** | Fait, remplacé, passé, motif ; loi Bêta | Affinité par exercice |
| **Tolérance à la progression** | Loi Bêta sur « hausse acceptée » | Taille du pas |

## Décisions

### Charge : deux stratégies

| Stratégie | Principe | Exemple |
|---|---|---|
| **Fixe** (défaut) | Même charge pour toutes les séries ; on monte d'un pas quand toutes atteignent le haut de la fourchette à la réserve cible | 20 kg : 12, 12, 11 → 20 kg à nouveau ; 12, 12, 12 → 22 kg |
| **Variable** | Charge de chaque série recalculée selon la réserve de la précédente | Série 1 à 20 kg, réserve 4 → série 2 à 22 kg |

**Choix de la charge et des reps** : parmi les charges réalisables, et après les garde-fous, la plus lourde dont la probabilité de tenir le bas de la fourchette à la réserve cible, sur la dernière série, atteint `p*`. Le réglage **Progression** fixe `p*` : Prudente 0,80 · **Standard 0,70** · Ambitieuse 0,60. Les reps cibles sont données **série par série**, selon la fatigue intra-séance apprise (ex. 12, 12, 11).

**Ajustement en séance** : une série qui dépasse la fourchette de plus de 2 reps, ou qui échoue, met à jour le modèle et corrige immédiatement la suivante (`◆ ajusté`).

### Charges réalisables

- Toute charge est **réalisable avec le matériel** : paires d'haltères existantes, pas des haltères réglables, disques disponibles, résistances d'élastiques.
- Entre deux charges équivalentes, le coach choisit celle qui **demande le moins de manipulations** sur la séance (ordre des exercices, réglage d'haltère précédent conservé).
- Sans charge réalisable adaptée (pas trop grand), le coach **ajuste les reps** plutôt que de proposer une charge impossible.

### Progression sans charge supplémentaire

Quand la charge est au maximum du matériel, ou pour un exercice au poids du corps, le coach suit une **échelle** et avance d'un barreau quand le haut de la fourchette est atteint à la réserve cible (probabilité ≥ `p*`), deux séances de suite :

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

- **Semaine type** (`coach/decisions/split.ts`) selon le nombre de séances par semaine : 1 à 3 → deux séances corps entier qui diffèrent vraiment (A : squat, poussée et tirage horizontaux ; B : charnière de hanche, fente, poussée et tirage verticaux) ; 4 et plus → haut du corps / bas du corps. Chaque muscle reste travaillé au moins 2 fois par semaine (Schoenfeld, Ogborn & Krieger 2016) ; à volume égal, corps entier et découpage se valent (méta-analyses récentes) ; jamais « un muscle par jour ». La séance suivante suit le nom de la dernière séance faite ; une séance libre ne compte pas. Le volume de la semaine est réparti sur les séances qui travaillent chaque muscle. Les motifs privilégiés d'une séance ne passent jamais devant un rejet déclaré.
- **Isolation** (objectif hypertrophie) : 1 exercice d'isolation (2 au-delà de 40 min) est réservé et retiré en dernier quand la séance doit raccourcir.
- **Durée estimée** : travail (×2 côtés en unilatéral), repos entre séries, repos de transition entre exercices (+30 s, le même qu'en séance), mise en place par type de charge (barre 90 s, haltères 40–45 s, poids du corps 20 s), 2 séries de montée en charge avant le premier polyarticulaire chargé ; pas de repos après la dernière série.
- Plan et « Ton plan » montrent la vraie séance de chaque jour (nom, exercices, durée).
- **Génération** (S03) sous contraintes : temps disponible, récupération par muscle, volume restant dans la semaine, matériel, préférences, variété sur 4 semaines.
- **Ordre** : polyarticulaires d'abord ; pas deux exercices lourds consécutifs sur le même muscle ; regroupement des exercices qui partagent un réglage d'haltère ; supersets haut/bas quand le temps est court. Recherche locale, quelques millisecondes.
- **Vérifications** affichées en phrases, jamais en note.

### Remplacements

Alternatives classées par muscle principal, schéma moteur (poussée, tirage, charnière de hanche, flexion de genou…), faisabilité, affinité. Charge ou reps de départ : a priori transféré depuis l'exercice d'origine (ratio de difficulté du catalogue), incertitude élargie ; la prudence découle du quantile `p*` et de cette incertitude, au lieu d'un abattement fixe de 10 %.

### Signaux de prudence

Helio ne pose aucun diagnostic. Trois signaux :

| Signal | Déclencheur | Réponse |
|---|---|---|
| Douleur déclarée | Motif « Douleur » + zone (S09) | Exercices sollicitant la zone : charge ou variante −1 cran, réserve +2, pendant 2 semaines ; au 3e signalement en 30 jours, suggestion de consulter |
| Chute de performance | Deux innovations standardisées du filtre ≤ −2 de suite (≈ baisse nette et inattendue), hors forme « Fatigué » | Proposition d'allègement anticipé |
| Surcharge | Rapport 7 j / 28 j élevé + ressenti « Dur » deux fois de suite | Proposition d'allègement ; volume gelé |

### Allègement

Toutes les 4 à 6 semaines (−40 % de volume, réserve +2), anticipé par un signal de prudence, retardé si tout progresse ; annoncé une séance à l'avance, refusable.

## Démarrage à froid

1. A priori : force de départ d'après l'expérience, l'objectif et le matériel, avec une large incertitude (±25 %).
2. Première séance de **calibration** : réserve demandée à chaque série (au doigt), modèle mis à jour dès la série suivante.
3. Les badges « calibrage » disparaissent quand la confiance atteint 3 sur 5 (en général 2 à 3 séances).

## Explicabilité et contrôle

- Toute valeur du coach est en bleu ; « Pourquoi ? » à un tap (S14).
- Raisons générées par **gabarits déterministes** (pas de modèle de langage) : exactes, instantanées, hors ligne.
- Confiance en 5 niveaux, lue dans l'incertitude du modèle (écart-type de la log-force : > 10 %, > 7 %, > 5 %, > 3 %, sinon 5).
- Chaque décision renvoie ses termes (force estimée, pente, probabilité, fatigue, biais) aux gabarits d'explication.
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

TypeScript pur dans un **Web Worker**, déterministe (aucun tirage aléatoire) ; recalcul léger après chaque série (référence : 1,7 µs), rejeu complet après chaque séance (référence : 11,5 ms pour un an) ; version du moteur enregistrée avec chaque suggestion (`coach-model/3.x`) ; tests par **scénarios rejoués** (6 mois synthétiques : progression, charge plafonnée, plateau, douleur, vacances) et **banc d'essai** comparatif (`ml/sim/simulate.mjs`).

## Critères d'acceptation

- 75 % des séries validées sans modification après 3 séances.
- 0 charge irréalisable avec le matériel déclaré.
- Quand la charge est au maximum, la suggestion suivante est toujours un barreau de l'échelle, jamais une charge supérieure.
- 100 % des suggestions ont une raison et des données consultables.
- Un rejeu du journal reproduit à l'identique toutes les suggestions affichées.
- Banc d'essai (1 000 utilisateurs synthétiques) : séries dans la cible ≥ 35 % et ≥ 2 × la double progression ; échecs ≤ 2 % ; trop faciles ≤ 15 % (voir [`ml/MODELE.md`](../ml/MODELE.md) §9).
- Sur données réelles : parmi les séries prescrites à une probabilité p, la part réellement tenue est à ±10 points de p (calibration, L17).
