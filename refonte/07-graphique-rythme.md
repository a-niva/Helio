# Graphique « Rythme de la série » (écran de repos, voix active)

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
- l'exercice se compte en reps (jamais pour un maintien isométrique) ;
- l'écran est le repos **en main** (S07). En posture posée (S07P), on garde le minuteur géant seul : un graphique ne se lit pas à 1,5 m.

Si une condition manque, rien ne s'affiche : pas d'emplacement vide, pas de message.

## 3. Encodage

**Axes :**

| Élément | Choix | Raison |
|---|---|---|
| Axe X | Numéro de rep, de 1 à n. Graduations à 1, au milieu et à n, en mono 13 `--dust` | Le rang de la rep est la vraie variable |
| Axe Y | **Temps écoulé depuis la rep 1, en secondes.** Graduations rondes (`niceAxis`, 3 au plus) en mono 13 `--dust`, grille fine `--line` à 50 % | Des secondes se lisent tout de suite. Une unité abstraite comme « reps de début » ne se lit pas. |

**Les trois tracés :**

| Élément | Choix | Raison |
|---|---|---|
| **Ligne de rythme constant** (ta « y = x ») | Droite qui part de la rep 1, avec une pente égale à **ton rythme de début** (médiane des 3 premiers intervalles). Trait de 1 px `--line`. Étiquette directe « rythme constant » au bout, en Archivo 13 `--dust` | En normalisant par ce rythme de début, cette droite devient exactement y = x. Si la courbe reste dessus, le rythme a tenu. Si elle passe au-dessus, ça ralentit. |
| **Ta série** | Polyligne de 2 px `--bone`, points de 4 px de rayon avec un anneau de 2 px `--floor`. Une rep comblée est un point **creux**, relié par un segment pointillé | C'est la donnée principale |
| **Tes séries habituelles** | La courbe moyenne des séries précédentes **du même exercice** comptées à la voix, ramenée au même rythme de début. Trait pointillé de 1,5 px `--dust`. Étiquette directe « d'habitude » au bout | Donne le repère personnel. Elle n'apparaît qu'à partir de **3 séries** connues, sinon ni la courbe ni son étiquette. |

**Pourquoi la courbe moyenne est ramenée au rythme de début de la série actuelle** : on compare la *forme* de la fatigue, pas la vitesse absolue. Un jour plus lent au départ ne fausse pas la comparaison.

**Interdits pour ce graphique :**
- un remplissage sous la courbe ;
- de la couleur d'alerte (rouge, jaune, `--caution`) ;
- une valeur écrite sur chaque point ;
- un deuxième axe.

## 4. Phrase-réponse (au-dessus du graphique)

L'étiquette mono est « RYTHME · {n} REPS ». Dessous, une phrase en Archivo 15, choisie par une fonction pure qui compare la médiane des 3 derniers intervalles à celle des 3 premiers :

| Cas | Phrase |
|---|---|
| Écart inférieur à 15 % | `Rythme régulier jusqu’au bout.` |
| Ralentissement de 15 % ou plus | `Tes {k} dernières reps ont ralenti de {p} %.` (k = 3, p arrondi à 5 près) |
| Accélération de 15 % ou plus | `Tu as accéléré sur la fin.` |
| Et en plus, si la moyenne habituelle existe | ` Plus que d’habitude.` / ` Comme d’habitude.` / ` Moins que d’habitude.` (seuil de ±10 points) |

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
│ 30 s┤                    ●  d’habitude│
│     │                 ●  ┊·´          │
│ 15 s┤          ●──●──●·´  rythme      │
│     │   ●──●──●  ·´·´     constant    │
│  0 s┼●──●·´──────────────────────     │
│      1          6           12        │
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

## 6. Interaction : sobre, mais on peut creuser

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

- **Stockage :** il faut garder les horodatages avec la série, pas seulement dans le journal de diagnostic. Le domaine est figé, donc on ajoute un événement optionnel `SetCadence { setEventId, repOffsetsMs: number[], filled: number[] }` (fichier `ext-…`), écrit à la validation par la voix. Il reste local, et il est inclus dans l'export.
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
