# Graphique « Rythme de la série » (écran de repos, voix active)

> **Révision 2, après la passe critique.** Ce qui change par rapport à la v1 :
> 1. **Encodage.** On trace l'**espacement de chaque rep** et non le temps cumulé. Sur le cumul, un ralentissement de 35 % sur les 3 dernières reps d'une série de 12 ne déplace la courbe que d'environ 7 px sur 80 : on ne le voit pas. Sur l'espacement, il apparaît comme une hausse de 35 %. La référence « y = x » du cumul devient la ligne horizontale du rythme constant : c'est la même information, puisque la dérivée d'une droite est constante.
> 2. **Phrase de comparaison :** seulement à partir de 7 reps, pour que les 3 premiers et les 3 derniers intervalles ne se chevauchent pas.
> 3. **Rep comblée :** l'intervalle qui la contient est réparti également, pour ne pas inventer un ralentissement.
> 4. **Unilatéral :** exclu de la v1.
> 5. **Stockage :** il suit le modèle des extensions de domaine existantes.
> 6. **Posture (correction de l'utilisateur).** Entre deux séries, le téléphone **reste posé au sol**, c'est le cas normal. Le graphique s'affiche donc **d'abord en repos posé (S07P)**, dans une variante lisible de loin (§5 bis), et aussi en repos en main (S07).
> Les §3, §4, §5 bis et §8 ci-dessous font foi dans leur version révisée.

> Design du 18/12/2026, sans code. Il s'appuie sur trois sources :
> - la vision v4 (`refonte/01-vision.md`) ;
> - la skill dataviz : trait de 2 px, points de 8 px avec un anneau de la couleur du fond, grille fine, un seul axe, étiquettes sélectives ;
> - le lot voix L5, dont le journal horodate déjà chaque rep comptée (`repAts`).

## 1. Ce que le graphique doit dire, en 2 secondes

« As-tu gardé ton rythme jusqu'au bout, par rapport à ton début de série et à tes séries habituelles ? »

Le ralentissement des dernières reps est le signe classique de l'approche de l'échec. Le graphique le montre sans le juger : pas de couleur d'alerte, pas de score.

## 2. Quand il apparaît

Le graphique s'affiche seulement si toutes ces conditions sont réunies :
- la voix est active ;
- la série vient d'être **comptée à la voix**, rep par rep (pas un total annoncé d'un coup) ;
- au moins **5 reps** sont horodatées ;
- **au plus 1** rep a été comblée par le compteur (un mot manqué) ;
- l'exercice se compte en reps (jamais pour un maintien isométrique) et n'est **pas unilatéral** (v1) ;
- l'écran est le repos, **posé (S07P, cas principal) ou en main (S07)**.

Si une condition manque, rien ne s'affiche : pas d'emplacement vide, pas de message.

## 3. Encodage

**Axes :**

| Élément | Choix | Raison |
|---|---|---|
| Axe X | Numéro de rep, de 1 à n. Graduations à 1, au milieu et à n, en mono 13 `--dust` | Le rang de la rep est la vraie variable |
| Axe Y | **Espacement de la rep (secondes depuis la rep précédente)**, pour les reps 2 à n. Graduations rondes (`niceAxis`, 3 au plus, **toujours à partir de 0**) en mono 13 `--dust`, grille fine `--line` à 50 % | Une hausse se lit sans calcul. Partir de 0 garde des proportions honnêtes. |

**Les trois tracés :**

| Élément | Choix | Raison |
|---|---|---|
| **Ligne de rythme constant** (l'équivalent de la « y = x ») | Ligne **horizontale** à la hauteur de **ton rythme de début** (médiane des 3 premiers intervalles, ou des disponibles s'il y en a moins). Trait de 1 px `--line`. Étiquette directe « rythme constant » au bout, en Archivo 13 `--dust` | Si les points restent dessus, le rythme a tenu. S'ils montent, tu as ralenti. |
| **Ta série** | Polyligne de 2 px `--bone` reliant l'espacement des reps 2 à n, points de 4 px de rayon avec un anneau de 2 px `--floor`. Une rep comblée est un point **creux**, avec l'intervalle qui la contient réparti également entre les reps concernées, et un segment pointillé | C'est la donnée principale |
| **Tes séries habituelles** | Le profil moyen d'espacement des 10 dernières séries **du même exercice** comptées à la voix. Chaque série est d'abord divisée par son propre rythme de début, puis le profil est remis à l'échelle de la série actuelle. On fait la moyenne par numéro de rep, seulement là où au moins 3 séries ont cette rep. Trait pointillé de 1,5 px `--dust`. Étiquette directe « d'habitude » au bout | Donne le repère personnel. Sans 3 séries, ni la courbe ni son étiquette. |

**Pourquoi le profil moyen est ramené au rythme de début de la série actuelle** : on compare la *forme* de la fatigue, pas la vitesse absolue. Un jour plus lent au départ ne fausse pas la comparaison.

**Interdits pour ce graphique :**
- un remplissage sous la courbe ;
- de la couleur d'alerte (rouge, jaune, `--caution`) ;
- une valeur écrite sur chaque point ;
- un deuxième axe.

## 4. Phrase-réponse (au-dessus du graphique)

L'étiquette mono est « RYTHME · {n} REPS ». Dessous, une phrase en Archivo 15, choisie par une fonction pure qui compare la médiane des 3 derniers intervalles à celle des 3 premiers :

Il faut au moins 7 reps pour comparer le début et la fin. Entre 5 et 6 reps, la phrase est : `Environ {x} s par rep.` (médiane, virgule décimale), sans comparaison.

| Cas (7 reps ou plus) | Phrase |
|---|---|
| Écart inférieur à 15 % | `Rythme régulier jusqu’au bout.` |
| Ralentissement de 15 % ou plus | `Tes {k} dernières reps ont ralenti de {p} %.` (k = 3, p arrondi à 5 près) |
| Accélération de 15 % ou plus | `Tu as accéléré sur la fin.` |
| Et en plus, si le profil habituel existe | ` Plus que d’habitude.` / ` Comme d’habitude.` / ` Moins que d’habitude.` : on compare le même ralentissement en % calculé sur le profil habituel, avec un seuil de ±10 points |

Ces phrases ne parlent jamais d'échec, d'erreur ou de score. Elles passent par le test des mots interdits du lexique.

## 5. Place sur l'écran de repos (S07, 360 × 780)

Le repos actuel (lot V1) se lit de haut en bas : en-tête · correction · minuteur 150 px · « repos habituel » · Ensuite · réserve · bandeau Annuler · dock.

Quand le graphique s'affiche :
- **Minuteur :** il passe à **120 px**, comme sur S23. Il reste le héros, sans écraser le reste.
- **Bloc « Rythme » :** il s'insère **entre le minuteur et Ensuite**, dans une zone à filets, sur 120 px de haut (étiquette et phrase sur 40 px, tracé sur 80 px).
- **Réserve :** la question reste juste sous Ensuite. Le graphique éclaire la réponse sans la remplacer.
- **Budget vertical :** à 360 × 780, tout tient sans défilement. Le test e2e de chevauchement de S23 (puces au-dessus du bandeau) est étendu à ce cas.

```
┌──────────────────────────────────────┐
│ II  ▬▬▬▬▬▬▬▬▬▬▬░░░░░░░░    EXO 2/9   │
│ Série 2 · 12 reps            [−] [+] │
│                1:34                  │  ← 120 px, segments fantômes
│         repos habituel 2:00          │
│──────────────────────────────────────│
│ RYTHME · 12 REPS                     │
│ Tes 3 dernières reps ont ralenti     │
│ de 35 %. Plus que d’habitude.        │
│  4 s┤                       ●        │
│     │                    ●  ·· d’hab.│
│  2 s┤─●──●──●──●──●──●──●·······rythme│
│     │                          constant│
│  0 s┼──────────────────────────────── │
│      2          7           12        │
│──────────────────────────────────────│
│ ENSUITE · SÉRIE 3/3                  │
│ 2 × 16 kg × 10                       │
│──────────────────────────────────────│
│ Il t’en restait combien ? · facultatif│
│ [0] [1] [2] [3] [4+]                 │
│ ┌──────────────────────────────────┐ │
│ │ Série 2 · 12 reps        ANNULER │ │
│ └──────────────────────────────────┘ │
│ [−15 s]  [+30 s]  [   PASSER   ]     │
└──────────────────────────────────────┘
```

## 5 bis. Variante posée (S07P, lue à 1,5 m)

Le principe reste le même, avec trois différences : des marques plus grosses, aucun détail fin, et aucune interaction (le téléphone est au sol).

**Disposition, de haut en bas** (360 × 780) :
1. le contexte habituel ;
2. le **minuteur, à 200 px** au lieu du géant, toujours sur ses segments fantômes et sur le fond qui se remplit ;
3. la **phrase-réponse en Archivo 600, 22 px**, sur 2 lignes au plus (par exemple « Ralenti de 35 % sur la fin. ») ;
4. le **tracé, sur 180 px de haut** ;
5. la ligne « Ensuite » ;
6. le bandeau bas.

**Le tracé :**
- la série : trait de 4 px `--bone`, points de 6 px de rayon avec un anneau de 3 px `--floor` ;
- le rythme constant : trait de 2 px `--line` ;
- le profil habituel : pointillé de 3 px `--dust` ;
- pas d'axe Y gradué ni de grille. On garde seulement deux étiquettes directes en Archivo 16 `--dust` : « rythme constant » et « d'habitude ».
- l'axe X porte seulement « 1 » et « {n} », en mono 16.

**En posture posée :**
- pas de bulle ni de lecture au doigt ;
- le minuteur reste le premier repère : la phrase et la courbe se lisent en second, en levant la tête.

**Repos plus court que 30 s** : on garde le minuteur géant seul, sans graphique, pour ne pas charger un repos bref.

## 6. Interaction : sobre, mais on peut creuser (repos en main, S07)

- **Au repos, aucune action n'est requise.** Le graphique se lit d'un coup d'œil.
- **Lecture au doigt :**
  - toucher ou glisser sur le tracé place un curseur sur la rep la plus proche ;
  - une petite bulle (`--slab`, filet de 1 px) affiche **la valeur d'abord** : « +3,1 s », puis « rep 11 », puis « d'habitude +2,4 s » si la moyenne existe ;
  - une vibration `tap` marque chaque rep franchie, au plus une toutes les 80 ms, selon le réglage ;
  - la bulle disparaît 2 s après le dernier toucher.
- **On ne passe pas le repos par erreur** : le tracé n'est pas un bouton.
- **Accessibilité :**
  - le bloc a un `aria-label` qui reprend la phrase-réponse ;
  - le tracé est un `role="img"`, et un résumé textuel du rythme rep par rep est accessible au lecteur d'écran ;
  - pas de vue en tableau ici (l'écran de repos est éphémère) : elle sera dans l'historique (§8).

## 7. Mouvement

- Le tracé se dessine **une seule fois**, après la transformation du compteur en minuteur (lot L7), en `--d-4` : la ligne s'étend de la rep 1 à la rep n, puis la courbe habituelle apparaît en fondu en `--d-2`.
- En mouvement réduit, il apparaît directement.
- Aucune animation continue pendant le repos (le sablier tourne déjà).

## 8. Données et suites

- **Stockage :** il faut garder les horodatages avec la série, pas seulement dans le journal de diagnostic (limité à 200 entrées). Le domaine est figé, donc on ajoute un événement optionnel `SetCadence { setEventId, repOffsetsMs: number[], filled: number[] }`, en suivant **exactement** le modèle des extensions existantes (`src/lib/domain/ext-*.ts`, codec et validation du journal, export et import). Il est écrit à la validation d'une série comptée à la voix, et il reste local.
- **Calculs, en fonctions pures testées :**
  - le rythme de début ;
  - la ligne constante ;
  - la courbe moyenne par exercice (alignée par numéro de rep, sur les 10 dernières séries comptées à la voix) ;
  - la phrase-réponse ;
  - les conditions d'affichage.
- **Plus tard, hors de ce lot :**
  - le même graphique dans le détail d'une séance de l'historique, avec sa vue en tableau ;
  - et, après validation sur tes données de recette, l'usage de ce signal par le coach comme indice de réserve quand elle n'est pas déclarée.

## 9. Risques et réponses

| Risque | Réponse |
|---|---|
| Latence de reconnaissance variable (0,2 à 0,5 s) | On compare des médianes de 3 intervalles, pas des points isolés. Un seuil de 15 % évite de commenter du bruit. |
| Comptage décalé (on dit le nombre en haut ou en bas du mouvement) | Le décalage est constant au sein d'une série, donc il s'annule dans les intervalles. |
| Reps comblées sans horodatage | Point creux et segment pointillé. Au-delà d'une, pas de graphique. |
| Surcharge de l'écran de repos | Seulement en main, seulement avec la voix, et le minuteur reste le héros (120 px). |
