# 04 — Assistant vocal

> Fait autorité sur : tout ce qui passe par le micro ou le haut-parleur.
> États visuels : [S23 dans 01-ecrans.md](01-ecrans.md#s23--surcouche-vocale). Sons : [08-design-system.md](08-design-system.md#langage-sonore-et-haptique).

## Rôle

L'assistant vocal sert à **ne pas toucher le téléphone** entre deux séries. Il comprend un **domaine fermé** (la séance en cours) et répond par des **phrases courtes**.

| Il fait | Il ne fait pas | Pourquoi |
|---|---|---|
| Enregistrer une série, la réserve, une correction | Compter les reps à voix haute pendant l'effort (« un, deux, trois… », comme Jim) | Parler pendant une série lourde casse le gainage et la respiration ; dire le total à la fin suffit |
| Piloter le repos, passer, remplacer | Converser librement | Un domaine fermé est fiable dans le bruit ; un chatbot ne l'est pas |
| Annoncer la série suivante et les disques | Lire de longs textes | Plus de 3 s d'annonce, c'est du bruit dans une salle |
| Prendre une note dictée | Écouter en permanence hors séance | Batterie et vie privée |

## Modes d'écoute

| Mode | Déclenchement | Quand | Par défaut |
|---|---|---|---|
| **Appui pour parler** | Appui long n'importe où sur S04 ; bouton micro ; **bouton des écouteurs** (coque Android) | Toujours en séance | Activé dès que le micro est autorisé |
| **Fenêtres d'écoute** | Ouverture automatique : pendant le repos, et 10 s après le passage en série | Posture posée (S05) | Activé en posture posée |
| **Écoute continue** | Interrupteur dans S05 | Toute la séance, téléphone posé | Désactivé ; coupure automatique après 10 min sans commande |

**Pas de mot d'activation** (« Hey Helio ») : sur le web, aucune détection locale fiable et économe n'est disponible, et une écoute permanente hors séance n'apporterait rien. Les fenêtres d'écoute couvrent le besoin.

## Moteurs

| Brique | Web (PWA) | Coque Android | iOS (PWA) |
|---|---|---|---|
| Reconnaissance | API Web Speech ; **traitement sur l'appareil** quand le navigateur le propose, sinon reconnaissance en ligne (signalée) | `SpeechRecognizer` Android avec préférence hors ligne | API Web Speech de Safari (en ligne) |
| Synthèse | `speechSynthesis` avec voix locales | TTS Android | `speechSynthesis` |
| Bouton des écouteurs | Media Session, seulement quand un son de Helio est actif | Récepteur de bouton média | Non |
| Baisse de la musique | Non (le web ne peut pas baisser le son des autres apps) | Focus audio transitoire avec atténuation | Non |

- **Réglage « Reconnaissance en ligne autorisée »** (désactivé par défaut si le traitement local existe) : l'utilisateur choisit si sa voix peut quitter l'appareil.
- **Hors ligne sans reconnaissance locale** : la voix est marquée indisponible (S23), l'interface tactile pleine page de S05 prend le relais. Les annonces audio continuent (synthèse locale).
- **À vérifier à l'implémentation** : disponibilité réelle du traitement local de Web Speech selon la version de Chrome et la langue française ; c'est le seul point de la couche vocale qui dépend d'une évolution récente du navigateur.

## Grammaire

L'analyse est **locale et déterministe** : le texte reconnu est normalisé, puis comparé à une grammaire d'intentions. Aucun modèle de langage n'intervient.

### Intentions

| Intention | Exemples | Effet | Contexte |
|---|---|---|---|
| Valider la série | « série faite », « c'est fait », « validé » | Enregistre les valeurs affichées | S04, S05 |
| Reps | « huit », « huit reps », « j'en ai fait huit » | Fixe les reps de la série active (ou de la dernière si elle vient d'être validée, dans les 10 s) | S04, S05, S06 |
| Charge | « cent deux et demi », « cent deux virgule cinq », « deux cent vingt-cinq livres » | Fixe la charge | S04, S05 |
| Série complète | « huit à cent deux et demi, réserve deux » | Reps + charge + réserve + validation | S04, S05 |
| Réserve | « réserve deux », « il en restait deux », « à fond », « échec » | Fixe la réserve (« à fond » = 0) | S04, S05, S06 |
| Ajuster | « plus lourd », « plus léger », « une de plus » | Un pas de charge ou de reps | S04, S05 |
| Repos | « plus trente », « moins quinze », « passe », « je suis prêt » | Modifie ou termine le repos | S06 |
| Information | « c'est quoi la suite ? », « combien de disques ? », « il reste combien ? », « pourquoi ? » | Réponse parlée | Toute la séance |
| Navigation | « exercice suivant », « reviens au squat », « passe l'exercice » | Change d'exercice | Toute la séance |
| Remplacer | « remplace », « la machine est prise », « j'ai mal à l'épaule » | Ouvre S10 avec le motif présélectionné | Toute la séance |
| Annuler | « annule », « non », « retour » | Annule la dernière action vocale | 5 s après une action |
| Note | « note : genou un peu raide » | Ajoute une note à l'exercice | Toute la séance |
| Séance | « démarre la séance », « pause », « termine la séance » | Cycle de séance | S02, séance |

### Règles d'interprétation

- **Nombres** : entiers de 0 à 500, décimales en « et demi », « et quart », « virgule cinq », « point cinq » ; unités facultatives (« kilos », « livres »), unité par défaut celle du profil.
- **Un nombre seul** désigne les reps, sauf si Helio vient de poser une question (« Combien en réserve ? »).
- **Contrôle de plausibilité** : reps supérieures à 2 fois le haut de la fourchette, ou charge s'écartant de plus de 15 % de la suggestion → état *ambigu* avec deux propositions (ex. `8` / `18`). Les homophones fréquents (« cent » / « sans », « huit » / « oui ») sont traités par le contexte.
- **Confirmation** : chaque action vocale s'affiche normalisée pendant 2 s avant de s'exécuter, avec un son ; « annule » la défait pendant 5 s.

## Retours audio

### Niveaux de verbosité

| Niveau | Contenu |
|---|---|
| **Silencieux** | Sons courts seulement (validation, fin de repos) |
| **Essentiel** (défaut) | Sons + annonce de la série suivante en fin de repos + réponses aux questions |
| **Complet** | Essentiel + alertes de repos (30 s, 10 s), records, rappel de la consigne au premier exercice |

### Catalogue d'annonces (extraits)

| Événement | Annonce | Longueur max |
|---|---|---|
| Fin de repos | « Série 4 : cent deux et demi, sept. » | 2,5 s |
| Série validée par la voix | (son seul) | — |
| Prêt selon la FC | (son « prêt ») | — |
| Disques | « Par côté : vingt-cinq, quinze, un et quart. » | 3 s |
| Record | « Record au squat. » | 1,5 s |
| Pourquoi ? | Raison principale du coach (gabarit, moins de 25 mots) | 6 s, seule exception |

**Règles :** chaque annonce est précédée d'un son court qui attire l'attention ; débit réglable ; aucune annonce pendant qu'une série est en cours (téléphone posé et chrono de série actif), sauf l'alerte de fin d'isométrique.

## Notes dictées

Dictée libre (« note : … »), stockée **en texte uniquement**, rattachée à l'exercice ou à la séance. Les mots « douleur », « mal », « gêne » + zone du corps proposent un signal de prudence (voir [coach](03-coach.md#signaux-de-prudence)), jamais appliqué sans validation.

## Erreurs et reprise

| Situation | Comportement |
|---|---|
| Rien compris | Son descendant + « Je n'ai pas compris » + 3 exemples adaptés au contexte |
| Ambiguïté | Deux propositions à l'écran ; réponse par la voix ou un tap |
| Bruit trop fort (confiance basse répétée) | Proposition de passer en appui pour parler |
| Micro pris par une autre app (appel) | Voix suspendue, reprise automatique à la fin de l'appel |
| Permission refusée | Une seule explication ; ensuite, lien vers S21 uniquement |
| App en arrière-plan (web) | Écoute coupée (contrainte du navigateur) ; la notification de séance prend le relais |

## Vie privée

- **Aucun audio n'est enregistré ni stocké.** Seule l'intention normalisée (ex. `reps=8`) est conservée dans le journal.
- Indicateur d'écoute toujours visible quand le micro est ouvert.
- Écoute uniquement en séance ; jamais en arrière-plan.

## Accessibilité

- Avec un lecteur d'écran actif (TalkBack, VoiceOver), les annonces passent par une **région live** au lieu de la synthèse vocale, pour ne pas superposer deux voix.
- La voix est une aide majeure pour les personnes malvoyantes : toutes les informations de S05 sont disponibles à la demande (« il reste combien ? », « c'est quoi la suite ? »).

## Critères d'acceptation

| Critère | Cible | Méthode |
|---|---|---|
| Reconnaissance des intentions | 95 % ou plus | Corpus de 500 énoncés français, enregistrés dans une salle à 75 dB |
| Reconnaissance des nombres (0–500, décimales) | 97 % ou plus | Même corpus |
| Latence entre la fin de la parole et l'affichage | Moins de 800 ms (local), moins de 1,5 s (en ligne) | Mesure instrumentée |
| Actions erronées non rattrapées | Moins de 1 pour 200 commandes | Tests en salle |
| Déclenchements intempestifs en écoute continue | Moins de 1 par heure | Tests en salle avec musique |
| Équivalent tactile | 100 % des intentions | Revue |
