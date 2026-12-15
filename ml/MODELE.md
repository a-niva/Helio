# Helio — Modèle du coach : choix, spécification, preuves

> Version 3.0 (15/12/2026). Remplace la mention « filtre de type Kalman » de `spec/03-coach.md` v2.1 par un modèle entièrement spécifié, implémenté en référence et évalué.
> Implémentation de référence : `ml/reference/coach-model.mjs` (JavaScript pur, sans dépendance, 18 Ko). Tests : `ml/reference/coach-model.test.mjs` (17). Banc d'essai : `ml/sim/simulate.mjs`.
> Destinataire : lot **L5** (coach), et L10, L12, L13 pour l'affichage.

## 0. Verdict

**Le modèle optimal et nécessaire est un modèle bayésien d'état, sur l'appareil, sans réseau de neurones** :

1. **Un filtre de Kalman par exercice** (niveau + pente de la force, en logarithme), alimenté par chaque série, qui traite correctement les séries **censurées** (cible atteinte sans réserve déclarée, réserve « 4+ »).
2. **Trois petites personnalisations conjuguées** : biais de réserve déclarée, fatigue d'une série à l'autre (qui donne aussi le repos utile), effet de la fatigue musculaire entre séances.
3. **Une couche de décision à règles** (double progression, échelle à charge plafonnée, garde-fous) qui lit des **probabilités** au lieu de la dernière séance : « la charge la plus lourde qui a au moins 70 % de chances de tenir le bas de la fourchette à la réserve cible ».

C'est du « semi-ML » au sens strict : apprentissage bayésien en ligne de paramètres personnels, à partir d'a priori tirés de la littérature, avec des décisions déterministes et explicables. Sur le banc d'essai, il place **2,3 fois plus de séries dans la cible** qu'une double progression classique et fait **4 fois moins d'échecs** (§7). Calcul : 1,7 µs par série, 11,5 ms pour rejouer un an d'historique.

## 1. Contraintes et conséquences

| Contrainte | Conséquence pour le modèle |
|---|---|
| PWA statique, pas de serveur Python ; fonction TypeScript facultative réservée à la sauvegarde **chiffrée** | Tout l'apprentissage se fait **sur l'appareil**, dans le Worker du coach ; aucun entraînement côté serveur, aucune donnée en clair ne sort |
| **Un seul utilisateur**, aucune donnée de population | Impossible d'apprendre un modèle « général » : les connaissances générales viennent d'**a priori** chiffrés (littérature), l'appareil n'apprend que des **écarts personnels** |
| Peu de données : ~150 séances et ~3 000 séries par an, bruitées (réserve facultative, comptage vocal) | Il faut peu de paramètres, une quantification de l'incertitude et un démarrage à froid prudent : bayésien |
| Charge plafonnée par le matériel (pas de 2 kg ≈ 8 %) | Les décisions doivent raisonner sur des **charges discrètes** et savoir dire « plus de charge possible » (échelle) |
| Explicabilité (raison en moins de 25 mots, données consultables), rejeu identique depuis le journal | Paramètres interprétables, calcul **déterministe** (aucun tirage aléatoire, ordre fixe), version du moteur enregistrée |
| Budgets : JS initial ≤ 150 Ko, recalcul léger < 20 ms dans un Worker | Pas de bibliothèque de ML (TensorFlow.js > 1 Mo) ; des formules fermées |

## 2. Ce qu'il faut prédire, et la méthode retenue pour chaque besoin

| Besoin (spec 03) | Question | Méthode retenue | Paramètres appris |
|---|---|---|---|
| Force (exercice chargé) | Combien de reps à l'échec à telle charge ? | Kalman niveau + pente sur `s = log 1RM` | 2 par exercice (+ covariance) |
| Capacité (poids du corps) | Combien de reps à l'échec pour cette variante ? | Même filtre sur `s = log reps à l'échec` | 2 par variante |
| Maintien isométrique | Combien de secondes au maximum ? | Même filtre sur `s = log durée` (cible atteinte = borne basse) | 2 par exercice |
| Réponse (progresse, stable, baisse) | La force monte-t-elle ? | Pente du filtre et son incertitude | — (lue dans l'état) |
| Biais de réserve | L'utilisateur surestime-t-il sa réserve ? | Moyenne bayésienne conjuguée | 1 par utilisateur |
| Fatigue d'une série à l'autre, repos utile | Combien de reps perd-on à la série suivante selon le repos ? | Régression bayésienne à 2 variables | 2 par exercice |
| Fatigue par muscle | De combien la séance d'avant-hier pèse-t-elle aujourd'hui ? | Impulsion-réponse (décroissance exponentielle par muscle, a priori de 24 à 72 h) et effet γ appris | 1 par utilisateur |
| Charge globale | Est-ce que je charge trop ? | Rapport 7 j / 28 j (règle, inchangée) | — |
| Tolérance à la progression | Faut-il ralentir les hausses ? | Loi Bêta sur « hausse acceptée » | 2 par exercice |
| Durée de séance (S03) | Cette séance tient-elle en 30 min ? | Moyennes lissées par exercice (durée d'une série, repos réel) | 2 par exercice |
| Habitudes | Quand Sam s'entraîne-t-il ? | Histogrammes jour × heure lissés (Dirichlet) | 7 × 24 comptes |
| Démarrage d'une variante ou d'un remplacement | Par quelle valeur commencer ? | Transfert d'a priori : moyenne × ratio de difficulté, incertitude élargie | — |

## 3. Ce qui est écarté, et pourquoi

| Option | Pourquoi elle est écartée |
|---|---|
| Réseau de neurones, gradient boosting (TF.js, ONNX) | Aucune donnée de population ; sur ~3 000 séries d'un seul utilisateur, un modèle à milliers de paramètres sur-apprend et ne quantifie pas son incertitude ; pas d'explication en une phrase ; 1 à 5 Mo de JS |
| Apprentissage par renforcement, bandits avec exploration | Explorer veut dire prescrire **volontairement** une charge non optimale pour apprendre : inacceptable pour la sécurité et pour la confiance. Le modèle retenu apprend des séries réelles, sans exploration |
| Modèle de langage pour les explications | Les gabarits déterministes sont exacts, instantanés et hors ligne ; un LLM sur l'appareil pèse des centaines de Mo, et rien ne doit partir vers un serveur |
| Entraînement côté serveur (fonction TypeScript) | La fonction ne reçoit que des sauvegardes chiffrées ; elle n'a jamais accès aux données en clair |
| Ajustement de l'endurance `k` (courbe reps ↔ %1RM) | Implémenté (`fitK`) mais **désactivé** : sur le banc d'essai, il dégrade les décisions, car `k` n'est pas identifiable quand on reste dans une seule fourchette de reps. À réévaluer sur données réelles (§10) |
| Score de séance, note 0–100 | Rejeté par la spec ; le modèle donne des raisons, pas un score |

## 4. Le modèle

### 4.1 État et transition (un filtre par exercice, ou par variante)

- État : `x = [s, v]`. `s` est la log-force (log 1RM en kg, ou log reps à l'échec, ou log durée), `v` sa pente par semaine. Covariance `P` (2 × 2).
- Transition entre deux séances séparées de `Δ` semaines : `s ← s + v·Δ − 0,01·max(0, Δ − 2)` (désentraînement au-delà de 2 semaines), `v ← v`, `P ← F P Fᵀ + Q`, avec `Q = diag(qS·Δ + qGap·max(0, Δ − 2), qV·Δ)`.

### 4.2 Observation d'une série

Reps à l'échec estimées : `n = (reps + réserve réelle) / f_j`, où la réserve réelle vaut la réserve déclarée moins le biais, et `f_j` corrige la fatigue de la série `j` (§4.4).

- Exercice chargé : `z = log(charge) + log(1 + (n − 1)/k)`, courbe d'Epley généralisée `pct(n) = 1 / (1 + (n − 1)/k)` avec `k = 30`.
- Poids du corps : `z = log(n)`.
- Variance : erreur de comptage (0,5 rep), erreur de réserve (0,7 si déclarée, 1,2 sinon), erreur de forme de courbe croissante avec `n` ; **doublée** pour un total annoncé à la voix (spec : « pèse moitié moins »).
- Une séance = moyenne pondérée des séries, plus un bruit du jour irréductible (3 %) : on évite qu'une séance de 4 séries pèse comme 4 séances.

### 4.3 Séries censurées (le point qui change tout)

Deux cas ne donnent **qu'une borne basse** :

| Cas | Ce qu'on sait | Traitement |
|---|---|---|
| Cible atteinte, réserve non déclarée | Reps à l'échec ≥ reps + 0,5 | Mise à jour censurée |
| Réserve « 4+ » (dernière pastille) | Réserve ≥ 4 | Mise à jour censurée avec réserve 4 |

La mise à jour censurée est un filtrage par densité supposée (ADF) : on remplace la vraisemblance gaussienne par `P(s + bruit ≥ borne)` et on garde les deux premiers moments de la loi tronquée (`λ = φ(α)/Φ(α)`). Une borne au-dessus de l'estimation la fait monter ; une borne en dessous ne change presque rien ; elle ne la fait **jamais baisser**.

**Pourquoi c'est décisif** : traiter « 10 reps faites, réserve inconnue » comme « 12 reps à l'échec » fait sous-estimer la force dès que l'utilisateur s'arrête à la cible. Le coach prescrit alors trop léger, ce qui confirme la sous-estimation. Sur le banc d'essai, ce défaut donnait **83 % de séries trop faciles** ; la mise à jour censurée le corrige (§7).

### 4.4 Personnalisations

| Composante | Modèle | A priori | Apprend quand |
|---|---|---|---|
| Fatigue intra-séance | `log n_j − log n_{j−1} = −δ + β·log(repos / 120 s)` | `δ = 0,06 ± 0,04`, `β = 0,04 ± 0,03` | Deux séries consécutives à réserve connue (< 4) ou en échec |
| Repos utile | Plus court repos tel que la perte par série ≤ 5 % : `120·exp((δ − 0,05)/β)`, borné à 30–240 s | — | Déduit de la ligne ci-dessus |
| Biais de réserve | `réserve déclarée − réserve impliquée par le modèle` | `0 ± 1` | Réserve déclarée < 4 et confiance du modèle ≥ 3 sur 5 (évite l'apprentissage circulaire) |
| Fatigue musculaire | `perte attendue = γ · Σ séries dures × exp(−Δt/τ_muscle)` ; τ = 24 h (abdominaux, mollets) à 72 h (cuisses, fessiers) | `γ = 0,004 ± 0,004` par série | Innovation de la séance quand la charge résiduelle > 0,5 |
| Tolérance | Bêta(2, 1) sur « hausse acceptée » ; pas ÷ 2 quand la moyenne passe sous 0,4 | ≈ 3 refus | Chaque `SuggestionResolved` |

## 5. Décisions (couche de règles alimentée par le modèle)

### 5.1 Charge et reps (stratégie fixe)

1. Charges candidates : `achievableLoads` (L2), triées.
2. Garde-fous appliqués **avant** : au plus un pas au-dessus de la dernière charge ; aucune hausse après un échec.
3. Charge retenue : la plus lourde telle que `P(reps à l'échec de la dernière série ≥ bas + réserve cible) ≥ p*`.
4. Reps cibles **par série** : `floor(n̂ · f_j − réserve cible)`, bornées à la fourchette (ex. 12, 12, 11). C'est ce qui rend la fatigue intra-séance utile (§7).
5. À la charge maximale du matériel, si `P(haut de fourchette) ≥ p*` : signal d'**échelle** (reps, tempo, pause, variante, unilatéral) au lieu d'une hausse impossible, deux séances de suite (règle de spec 03 inchangée).

`p*` est le réglage **Progression** de spec 07 : **Prudente 0,80 · Standard 0,70 · Ambitieuse 0,60** (valeurs choisies sur le banc d'essai).

### 5.2 Poids du corps et isométrique

Reps cibles par série au quantile prudent `exp(s − z(p*)·σ) · f_j − réserve` ; échelle quand le haut de la fourchette est sûr à `p*`. Le passage à une variante transfère l'a priori : `s_nouvelle = s − log(ratio de difficulté)` (ratio déclaré par le catalogue, L2), incertitude élargie de 0,15. Cela remplace la règle « 10 % de prudence sans historique » par une prudence qui dépend de ce qu'on sait.

### 5.3 Signaux

| Signal | Règle |
|---|---|
| Plateau | `P(pente ≤ 0,2 %/semaine) ≥ 0,8` après au moins 3 séances |
| Chute de performance | Deux innovations standardisées ≤ −2 de suite, hors forme « Fatigué » |
| Confiance (5 segments) | Écart-type de `s` : > 10 % → 1 ; > 7 % → 2 ; > 5 % → 3 ; > 3 % → 4 ; sinon 5 |
| Badges « calibrage » | Tant que la confiance est < 3 (remplace « 3 séances ») |
| Récupération affichée (S02) | Perte attendue < 1 % prêt ; 1–3 % récupère ; > 3 % fatigué ; heure de retour à « prêt » calculée |

## 6. Explicabilité et rejeu

Chaque décision renvoie ses **termes** (`terms`), que les gabarits de L13 transforment en phrase. Exemples :

| Situation | Termes | Phrase (≤ 25 mots) |
|---|---|---|
| Hausse | force 27,8 kg (+1,2 %/sem.), P = 0,74 | « Ta force estimée monte (+1 % par semaine) : 22 kg passe avec 3 chances sur 4. » |
| Maintien | P(24 kg) = 0,55 < 0,70 | « 24 kg est encore juste : on garde 22 kg et on vise 12 reps. » |
| Échelle | charge max, P(haut) = 0,82 | « 24 kg est ton maximum et 12 reps passent : on ralentit la descente. » |
| Reps décroissantes | δ = 0,07 | « Tu perds environ une rep par série : cibles 12, 12, 11. » |
| Biais | b = +1,1 | « Tu as souvent plus de réserve que tu ne le penses : j'en tiens compte. » |
| Récupération | perte 2,4 %, prêt jeudi 18 h | « Dos : encore en récupération, prêt jeudi. » |

**Déterminisme** : aucun tirage aléatoire ; float64 ; sommes dans l'ordre du journal ; `MODEL_VERSION` enregistré avec chaque suggestion. L'état est reconstruit en rejouant le journal (11,5 ms pour un an) ; un instantané par version peut servir de cache.

## 7. Banc d'essai

`node helio-ux-v3/ml/sim/simulate.mjs 1000` (3,2 s, graine fixe) ; `ABLATION=1` ajoute les variantes.

**Utilisateurs synthétiques** : force initiale de 16 à 34 kg ; endurance `k` réelle de 20 à 40 ; biais de réserve de −1 à +1,5 ; réserve déclarée une série sur deux (pastilles 0 à 4+) ; fatigue intra-séance propre à chacun ; gain de force selon la proximité de l'échec, décroissant avec le temps ; plateau en semaines 12 à 16 ; pause en semaines 19 à 21 ; erreur de ±25 % sur l'estimation de départ. L'utilisateur fait les reps prescrites, ou va jusqu'à l'échec s'il ne peut pas.

**Exercice chargé** (rowing un bras, haltères de 2 à 24 kg par pas de 2, fourchette 8–12, réserve cible 2, 1 000 utilisateurs, 26 semaines) :

| Coach | Séries dans la cible¹ | 3 premières semaines | Échecs² | Trop faciles³ | Erreur de prédiction⁴ | Gain de force simulé | Changements de charge / séance |
|---|---|---|---|---|---|---|---|
| A · double progression | 17,3 % | 15,2 % | 5,6 % | 7,1 % | 2,47 | 13,6 % | 0,20 |
| B · Kalman seul | 40,5 % | 34,4 % | 0,7 % | 19,9 % | 1,55 | 10,3 % | 0,08 |
| **C · modèle v3 retenu** | **39,8 %** | **34,7 %** | **1,4 %** | **11,8 %** | 1,88 | **11,9 %** | 0,09 |
| C, Prudente (0,80) | 38,3 % | 31,5 % | 0,8 % | 14,2 % | 1,99 | 11,4 % | 0,10 |
| C, Ambitieuse (0,60) | 41,3 % | 37,7 % | 2,2 % | 10,4 % | 1,82 | 12,2 % | 0,08 |
| C + ajustement de `k` (écarté) | 38,2 % | 34,6 % | 0,8 % | 12,9 % | 2,12 | 11,7 % | 0,07 |

¹ reps dans la fourchette **et** réserve réelle à ±1 de la cible. ² reps sous le bas de la fourchette. ³ réserve réelle ≥ 4. ⁴ écart moyen, en reps, sur les reps à l'échec de la 1re série.

**Poids du corps** (pompes, fourchette 10–15, variante ×1,3 quand le haut est tenu deux séances) : séries dans la cible **49,3 %** (contre 22,2 %), échecs 0,1 % dans les deux cas, trop faciles 17,5 % (contre 6,7 %).

**Ce que l'ablation a appris** (et qui est intégré) :

| Étape | Effet observé | Décision |
|---|---|---|
| Kalman sans traitement de la censure | 83 % de séries trop faciles, pire que la double progression | Mise à jour censurée obligatoire (§4.3) |
| « 4+ » lu comme une réserve exacte de 4 | Sous-estimation persistante | « 4+ » = borne basse |
| Fatigue intra-séance utilisée pour choisir la charge | Moins de séries dans la cible | Utilisée pour des **cibles par série** |
| Ajustement de `k` | Légère dégradation partout | Désactivé en v1 |
| Biais de réserve + fatigue intra-séance | Trop faciles 19,9 % → 11,8 % ; gain 10,3 % → 11,9 % | Retenus |

**Lecture honnête** :
- Le modèle retenu met 2,3 fois plus de séries dans la cible et fait 4 fois moins d'échecs que la double progression. Il fait aussi 2 fois moins de changements de charge, donc moins de manipulations d'haltères.
- Son **erreur de prédiction** brute est un peu plus élevée que celle du Kalman seul. La raison : il corrige les reps de la 1re série par la fatigue et le biais estimés, donc il se trompe un peu plus en moyenne sur la 1re série, mais il décide mieux sur l'ensemble de la séance. La métrique qui compte est la qualité des séries prescrites.
- Le **gain de force simulé** reste un peu inférieur à celui de la double progression (11,9 % contre 13,6 %). Cet écart dépend surtout de la fonction d'adaptation du simulateur, qui récompense les séries proches de l'échec, et de la **politique** de réserve cible : la double progression vise toujours le haut de la fourchette et va souvent à l'échec. La réserve cible relève de la spec (3 en début de cycle, 1 en fin) et non de l'estimateur.
- Les séries **trop faciles** (11,8 %) restent plus nombreuses qu'avec la double progression (7,1 %). C'est le prix du choix prudent (moins d'échecs) et des pas de 2 kg, qui ne laissent pas toujours une charge adaptée. Le réglage Ambitieuse les réduit (10,4 %), au prix d'un peu plus d'échecs.
- **C'est une simulation** : elle valide la mécanique (censure, biais, garde-fous, stabilité) et ordonne les variantes. Les a priori et `p*` seront recalés sur les données réelles (§10).

## 8. Implémentation (lot L5)

| Élément | Où | Remarque |
|---|---|---|
| `StrengthFilter`, `IntraSessionDecay`, `RirBias`, `MuscleFatigue`, `Acceptance`, `DurationModel` | `src/lib/coach/estimators/` | Portage TypeScript direct de la référence ; mêmes noms |
| `decideLoaded`, `decideBodyweight`, `transferPrior` | `src/lib/coach/decisions/` | Les règles existantes de L5 (échelle, volume, allègement, forme du jour) restent ; elles consomment les probabilités |
| `terms` | `src/lib/coach/explain/` | Gabarits de L13 |
| Tests | `tests/unit/coach/` | Porter les 17 tests ; ajouter le banc d'essai comme test de non-régression (seuils §9) |
| Worker | Inchangé | Recalcul léger par série (µs) ; rejeu complet après chaque séance (ms) |

**Données requises dans le journal** (à vérifier dans les contrats de L1 ; à défaut, `src/lib/domain/ext-l5.ts`) :

| Donnée | Pourquoi | Événement |
|---|---|---|
| Reps **cibles** de la série | Détecter « cible atteinte » (censure) | `SetLogged` (ou lien vers le `PlannedSet`) |
| Réserve : `null` (non déclarée) ou 0, 1, 2, 3, `4` qui signifie « 4+ » | Distinguer mesure exacte, borne et absence | `SetLogged.rir` |
| Rang de la série dans l'exercice | Fatigue intra-séance | `SetLogged` |
| Repos réel | Fatigue intra-séance, repos utile, durée | `RestEnded` |
| Canal | Variance | `SetLogged.channel` (existe) |
| Acceptation des suggestions | Tolérance | `SuggestionResolved` (existe) |

**Si L5 est déjà livré** : remplacer l'intérieur des estimateurs derrière la même API, garder les décisions et ajouter le choix par probabilité ; le banc d'essai sert de test de non-régression.

## 9. Critères d'acceptation (à ajouter à ceux de spec 03)

Sur le banc d'essai (1 000 utilisateurs, graine fixe), le modèle porté en TypeScript doit atteindre :

| Critère | Seuil |
|---|---|
| Séries dans la cible | ≥ 35 % (référence : 39,8 %) |
| Échecs | ≤ 2 % |
| Trop faciles | ≤ 15 % |
| Séries dans la cible / double progression | ≥ 2 × |
| Aucune charge irréalisable, aucune hausse de plus d'un pas, aucune hausse après un échec | 100 % |
| Rejeu : mêmes suggestions à l'identique | 100 % |
| Recalcul après une série | < 1 ms ; rejeu d'un an < 50 ms |

## 10. Validation sur données réelles (lot L17)

1. Activer le journal du coach : innovations standardisées, probabilités affichées, issue réelle de chaque série.
2. Après 5 séances : vérifier la **calibration**. Parmi les séries prescrites à `P ≈ 0,7`, environ 70 % doivent tenir le bas de la fourchette.
3. Recaler les a priori (`sdDay`, `sdRirUnknown`, `δ`, `γ`) sur ces données, sur la machine principale, et les figer dans une nouvelle `MODEL_VERSION`.
4. Réévaluer `fitK` quand l'historique couvre des fourchettes variées (force 4–6 et muscle 8–15).

## 11. Ailleurs dans Helio : où mettre (ou non) du ML

| Domaine | Décision |
|---|---|
| Voix | Pas de modèle supplémentaire. Le seul réseau de neurones envisagé est Vosk (si l'essai S1 le retient). La table de correspondance personnelle (S20) suffit pour les homophones |
| Posture du téléphone (L8) | Seuils de la spec d'abord. Si l'objectif de moins de 2 % de bascules non voulues n'est pas tenu, une **régression logistique** à 4 variables (inclinaison moyenne, variance d'accélération, énergie gyroscopique, temps depuis le dernier tap), entraînée sur les traces enregistrées à la recette, 5 coefficients figés dans le code |
| Habitudes, rappels | Histogrammes lissés ; aucun modèle |
| Choix des exercices (génération de séance) | Recherche locale sous contraintes (spec 03) ; l'affinité vient de la loi Bêta des préférences |

## 12. Fichiers

```
ml/
├── MODELE.md                       ← ce document
├── reference/coach-model.mjs       ← implémentation de référence (à porter en TypeScript, L5)
├── reference/coach-model.test.mjs  ← 17 tests : node --test helio-ux-v3/ml/reference/coach-model.test.mjs
└── sim/simulate.mjs                ← banc d'essai : node helio-ux-v3/ml/sim/simulate.mjs 1000 [ABLATION=1]
```
