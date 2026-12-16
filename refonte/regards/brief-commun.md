# Brief commun aux regards critiques

Tu juges **ce que tu vois** dans les captures d'une PWA personnelle de musculation à la maison, nommée Helio. Tu n'as pas accès à la spec, à l'intention des auteurs ni à l'avis du pilote, et c'est voulu. Ne cherche pas à les deviner.

## Contraintes dures (seules choses non négociables)
- Un seul utilisateur, à la maison, sur un téléphone Android.
- Ce qui se lit pendant l'effort doit se lire à 1,5 m, essoufflé, mains moites.
- Le doigt suffit toujours ; la voix (compter ses reps à voix haute, dire « stop ») est un plus.
- Fonctionne hors ligne ; 150 Ko de JS initial ; aucun backend.
- Ton jamais culpabilisant (pas de reproche après une absence).
- Les décisions du coach (charges, reps, repos proposés) restent explicables.
Tout le reste (couleurs, polices, structure, navigation, existence même d'un écran) peut être remis en cause.

## Persona

**Sam, 38 ans**, s'entraîne seul à la maison, 3 soirs par semaine vers 18 h 30, 35 minutes, entre le retour du travail et le dîner.

| Fait | Conséquence pour l'interface |
|---|---|
| Matériel : haltères réglables jusqu'à 24 kg (pas de 2 kg), barre de traction, banc inclinable, 3 élastiques, tapis | La charge plafonne vite : la progression passe par les reps, le tempo, les variantes |
| Téléphone Android posé au sol près du tapis, à 1,5 m ; repris entre deux exercices | Tout ce qui se lit pendant l'effort doit se lire à 1,5 m ; tout ce qui se touche est en bas de l'écran |
| Mains moites, souffle court, parfois une serviette sur l'épaule | Pas de geste fin, pas de saisie clavier en séance, pas de texte long |
| Compte déjà ses reps à voix haute ; musique en fond une fois sur deux | La voix est naturelle mais imparfaite ; le doigt doit toujours suffire |
| A abandonné deux applis : trop de questions après chaque série, ton culpabilisant après une absence | Zéro question obligatoire, zéro reproche, des raisons plutôt que des scores |
| Veut savoir en 2 secondes ce qu'on attend de lui, et pourquoi le coach change quelque chose | Une action primaire par écran ; chaque valeur du coach a son « Pourquoi ? » à un tap |

Chaque recommandation de ce document se justifie par une situation de Sam. En cas de doute sur un texte ou un geste : « Sam, essoufflé, à 1,5 m, comprend-il en 2 s ? »


## Matière
- `refonte/captures/index.md` : liste des captures (nom = `<écran>-<état>-<thème>-<largeur>-<jeu de données>[-variante].png`).
- Jeux de données : `j1` (aucune séance), `regulier` (6 semaines), `veteran` (100 séances), `retour` (3 semaines d'absence).
- Variantes : `-blur`, `-gray`, `-deutan`, `-grid`, `-distance` (simule 1,5 m), `-font130`, `-font200`. Bandes de mouvement `motion-*.png` (8 images par transition, ralenties). Parcours `parcours-*.png`.
- `refonte/captures/mesures.json` : mesures automatiques (contraste, cibles, styles de texte, espacements hors échelle…).
- `.claude/skills/refonte-visuelle-helio/grille.md` : protocole, seuils et axes de notation (§4, ancres : 3 = conforme sans plus, 5 = référence du marché).
- Regarde d'abord la planche de ton groupe en entier, puis la vue de référence (`-dark-360-regulier`) de chaque écran, puis seulement les variantes utiles à ton regard. Ne relis pas une image deux fois.

## Format de réponse (≤ 80 lignes, en français, sans compliments ni phrases de conformité)
1. **Ce qui frappe** en 3 lignes, pour l'ensemble du groupe.
2. **Problèmes** : les 8 plus graves au plus, chacun : écran · capture · élément · constat · gravité (bloquant / fort / finition).
3. **Idées** : 3 ambitieuses au moins, dont 1 de rupture (écran supprimé ou fusionné, autre modèle d'interaction).
4. **Notes** : tableau écran × axes de la grille §4 où ton regard est compétent (laisse vide sinon), une preuve courte pour toute note ≤ 3 ou = 5.
