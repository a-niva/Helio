# Crible de critique des écrans

À passer sur chaque écran et chaque feuille, un par un. Complète `UI-HIERARCHIE.md` (règles de mise en page) et `.claude/skills/refonte-visuelle-helio/grille.md` (mesures et notation).

## Mode d'emploi

1. `npm run build && node scripts/shots.mjs`, puis lire les planches de `refonte/captures/llm/`.
2. **Planche d'abord** (question B : les écrans se ressemblent-ils trop ?), écran par écran ensuite.
3. Se placer en situation : essoufflé, mains moites, téléphone à 1,5 m, une seconde d'attention.
4. Noter chaque question `OK`, `À revoir`, `KO` ou `—` (sans objet). Tout `À revoir` ou `KO` cite la preuve (capture et élément) et propose une correction.
5. Une capture ne montre ni le son, ni la voix, ni le micro, ni la vibration, ni le mouvement : ces questions (F à H) se vérifient dans le code **et** sur le téléphone. Sinon, écrire « non vérifié ».

## A. Utilité immédiate

- Comprend-on en une seconde à quoi sert l'écran ?
- Ce qui est attendu est-il évident : toucher, saisir, parler, bouger le téléphone, ou seulement attendre ?
- Une seule action principale ressort-elle ? Les autres sont-elles visiblement secondaires ?
- L'information décisive (chiffre, exercice, temps) est-elle la plus grosse ?

## B. Identité de l'écran

- Se distingue-t-il de ses voisins par des marqueurs explicites (couleur, icône, forme, disposition) ? Contre-exemple : des écrans uniformément noirs où seul un peu de texte change.
- Sait-on sans lire dans quel état on est : préparation, effort, repos, choix, pause, bilan ?
- La distinction tient-elle en niveaux de gris et pour un daltonien (jamais la couleur seule) ?
- Un même élément garde-t-il partout la même place, la même couleur et le même sens ?

## C. Textes

- Quels textes sont en trop, parasites, ou font double emploi (libellé qui répète l'unité, le bouton, l'icône ou le titre) ?
- Reste-t-il un mode d'emploi permanent, utile une seule fois ?
- Le même mot désigne-t-il partout la même chose ?
- Le ton est-il direct et jamais culpabilisant ?
- Un texte est-il coupé, chevauché, collé au bord ou mal réparti sur deux lignes ?

## D. Icônes, couleurs, animations

- Une icône, une couleur ou un dessin remplacerait-il un texte ou accélérerait-il la lecture ?
- Chaque toucher a-t-il un retour visible en moins de 100 ms (état pressé) ?
- La validation d'une saisie ou d'une action se voit-elle sans lire (animation, changement d'état) ?
- Une animation montre-t-elle d'où l'on vient et où l'on va, sans retarder le geste suivant ?
- Reste-t-elle compréhensible avec le mouvement réduit ?

## E. Saisie et geste

- Si une saisie au clavier est attendue, le champ a-t-il déjà le focus et le clavier est-il ouvert ? Est-ce le bon clavier (chiffres, texte) ?
- Le clavier ouvert masque-t-il les résultats ou le bouton de validation ?
- La valeur la plus probable est-elle préremplie ?
- Les cibles sont-elles assez grandes (56 px en séance, 44 px ailleurs) et l'action principale à portée de pouce ?
- Un geste caché (balayage, glisser) a-t-il un équivalent visible ?
- Combien de touchers pour la tâche la plus fréquente ? Lequel peut disparaître ?

## F. Micro et commandes vocales

- Le micro est-il allumé quand il doit l'être, et coupé sinon ?
- Son état est-il visible (écoute, entendu, coupé, refusé) ?
- Sait-on quoi dire, sans liste à lire ?
- Si la voix échoue ou n'est pas autorisée, le doigt suffit-il, et le sait-on ?

## G. Annonce : voix et son

- Une phrase ou un son distinctif indique-t-il ce qu'il faut faire ?
- Est-ce pertinent ici, ou est-ce du bruit ?
- Si oui : se déclenche-t-il seul, à chaque fois ? Peut-il être bloqué (lecture audio non débloquée par un geste, micro qui coupe la voix, écran verrouillé, onglet en arrière-plan, réglage, bug) ?
- Se distingue-t-il des autres sons sans regarder l'écran ?

## H. Confirmation de tâche accomplie

- Un retour vocal, sonore ou une vibration est-il pertinent à la fin de la tâche ?
- Est-il réellement joué, une seule fois, au bon moment ?
- Dit-il ce qui a été compris (« 10 reps ») pour corriger sans regarder ?
- Les réglages son, voix et vibration sont-ils respectés ?

## I. Erreur, retour, interruption

- Peut-on annuler ou corriger sans chercher ?
- Une action destructive est-elle réversible ou confirmée ?
- La sortie et le bouton retour du téléphone font-ils ce qu'on attend ? Y a-t-il une impasse ?
- Après un appel, un verrouillage ou un rechargement, retrouve-t-on où l'on en était ?
- L'écran reste-t-il allumé quand il le faut ?

## J. États limites

- Quand un élément est vide, à zéro ou non applicable, est-il pertinent de l'afficher tel quel, ou faut-il le masquer ?
- Un écran vide mérite-t-il une version dédiée (ce qui manque, pourquoi, et l'action pour le remplir) ? Est-elle prévue ?
- Premier jour sans données : l'écran dit-il quoi faire ?
- Nom d'exercice long, charge à trois chiffres, cent séances : la mise en page tient-elle ?
- Chargement, erreur, hors ligne : sont-ils lisibles et rattrapables ?
- Lisible en thème clair, en plein soleil, à 360 px de large et avec la police agrandie ?

## Fiche par écran

```markdown
### <n° de capture> <nom de l'écran>
Sert à : <une phrase>. Attendu de l'utilisateur : <action>.

| Q | Verdict | Preuve | Correction proposée |
|---|---|---|---|
| A | | | |

Priorité : bloquant / gênant / finition. Non vérifié : <son, micro, vibration…>.
```

## Synthèse après tous les écrans

- Les trois défauts qui reviennent le plus : les corriger dans le composant partagé, pas écran par écran.
- Les paires d'écrans qui se confondent (question B) et le marqueur choisi pour chacun.
- Le tableau des événements : ce qui est dit, sonne et vibre, et les trous.
