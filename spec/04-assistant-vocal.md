# 04 — Assistant vocal

> Fait autorité sur : tout ce qui passe par le micro ou le haut-parleur.
> États visuels : [S22](01-ecrans.md#s22--surcouche-vocale). Sons : [design system](08-design-system.md#langage-sonore-et-haptique). Implémentation de référence : `mockups/prototype.html` (testée sur 13 cas).

## Rôle

Un **compteur de reps à la voix**, plus quatre mots-clés. Rien d'autre. L'objectif n'est pas de tout piloter à la voix, mais que la voix soit **fluide** : elle suit le comptage sans retard, ne se trompe pas en silence, ne fait jamais attendre, ne parle presque pas.

## Ce que l'assistant de MealPrep enseigne

Source : `MealPrepApp/assets/js/voice.js` et `cook.js` (mode cuisine).

| Technique de MealPrep | Pourquoi elle marche | Reprise dans Helio |
|---|---|---|
| API Web Speech native, `fr-FR`, sans service tiers | Rien à héberger, fonctionne sur Chrome Android et Safari iOS | Moteur par défaut |
| **Une phrase par écoute** (`continuous = false`), relance au bout de 150 ms | En continu, Chrome Android renvoie des résultats cumulés et marque « final » chaque étape, d'où doublons et fragments | Repris tel quel |
| Commandes reconnues sur les **résultats provisoires**, dédoublonnées | Réaction immédiate, sans attendre la fin de phrase | Étendu aux nombres : le compteur réagit au provisoire |
| `mute(ms)` pendant que l'app parle | L'app ne s'entend pas elle-même | Repris : micro ignoré pendant l'annonce + 300 ms |
| « non » retire le dernier élément | Correction sans toucher l'écran | Repris : « non onze », « annule » |
| Affichage de ce qui est compris pendant qu'on parle | L'utilisateur voit que ça suit | Repris : le compteur lui-même est l'affichage |
| Pause après un long silence, maintien de l'écran redemandé au retour au premier plan | Économie, robustesse | Repris |

Ce qui ne s'applique pas : la dictée libre d'articles (MealPrep envoie le texte au serveur pour l'analyser) ; Helio analyse tout localement avec un vocabulaire fermé.

## Questions de conception

### Vocabulaire

| # | Question | Réponse |
|---|---|---|
| 1 | Faut-il des commandes riches (« huit à vingt-deux kilos, réserve deux ») ? | **Non.** Chaque mot de plus ajoute des ambiguïtés et oblige à formuler en plein effort. À la maison, la charge change rarement pendant une série : elle se règle au doigt. |
| 2 | Jusqu'où compter ? | **0 à 100.** Couvre pompes, abdominaux, squats au poids du corps. Au-delà, rare : correction au doigt. |
| 3 | Quel mot pour finir ? | **« stop »** : une syllabe, consonnes nettes, n'est pas un nombre. Variantes acceptées : « stoppe », « stopper », « top » (transcription fréquente d'un « stop » tronqué), « fini ». « top » n'est utilisé nulle part ailleurs, donc sans risque. |
| 4 | Quel mot pour commencer ? | **Aucun pour les reps** : le premier nombre démarre la série. **« go »** pour l'isométrique et pour terminer un repos (variantes « gaux », « goh »). |
| 5 | Comment corriger ? | **« non » + nombre** après la série (« non, onze ») ; **« annule »** défait la dernière action (série validée → reprise ; pendant la série → compteur remis à zéro). |
| 6 | Faut-il « réserve deux » à la voix ? | **Non.** « deux » serait ambigu avec une correction du total. La réserve reste au doigt et facultative ; le coach la déduit sinon. |
| 7 | Faut-il « suivant », « répète », « pause » ? | **Non.** L'enchaînement est automatique ; ces mots ne retireraient aucun geste. |

**Vocabulaire total : 101 nombres + 5 mots-clés** (`stop`, `go`, `non`, `annule`, et leurs variantes).

### Comptage

| # | Question | Réponse |
|---|---|---|
| 8 | L'utilisateur compte-t-il chaque rep ou annonce-t-il le total ? | **Les deux** : un nombre isolé au début est lu comme un total annoncé ; une suite est un comptage. |
| 9 | Attendre le résultat final de la reconnaissance ? | **Non.** Le provisoire arrive en 300 à 700 ms, le final 1 à 2 s plus tard. On agit sur le provisoire ; le compteur qui ne fait qu'avancer rend ce choix sûr. |
| 10 | Chrome écrit « un deux trois », « 1 2 3 » ou « 123 » : comment lire ? | Les trois : mots (y compris composés, « quatre-vingt-dix-neuf »), chiffres séparés, et **chiffres collés découpés en suite consécutive** (« 123 » depuis 0 → 1, 2, 3 ; « 1011 » depuis 9 → 10, 11). |
| 11 | Un nombre manqué ? | **Combler** si le saut est de 2 ou 3 (« six… neuf » → 7 et 8 comblés) ; au-delà, ignorer. |
| 12 | Homophones (« cette » pour 7, « de » pour 2, « dis » pour 10, « oui » pour 8, « cent » / « sans ») ? | **Table de mots faibles**, acceptés **uniquement s'ils valent exactement le nombre attendu**. Complétée par la table personnelle apprise au test de la voix (S20). |
| 13 | Souffle, grognement, « hein » ? | Mots faibles : ignorés sauf si c'est exactement le nombre attendu. |
| 14 | Musique ou télévision dans la pièce ? | Le compteur n'avance que de +1 à +3 ; un nombre lointain ou en arrière est ignoré en silence. |
| 15 | Recommencer une série mal partie ? | « annule » pendant la série remet le compteur à zéro ; `±` toujours disponibles. |

### Moteur et allègement

| # | Question | Réponse |
|---|---|---|
| 16 | Peut-on restreindre le vocabulaire de Web Speech ? | **Non** : `SpeechGrammarList` est ignoré par Chrome. On allège **en aval** : tout ce qui n'est ni un nombre ni un mot-clé est jeté. |
| 17 | Existe-t-il un moteur réellement allégé ? | **Vosk** (WebAssembly) accepte une **grammaire fermée** : il ne peut reconnaître que les ~110 mots du vocabulaire. Avantages : hors ligne, pas de relance, pas de serveur, latence faible. Coûts : modèle français réduit (~40 Mo, téléchargé une fois), charge CPU. → **Phase d'essai comparative** (voir [plan](../PLAN-DEV.md)) ; décision sur mesures. |
| 18 | Whisper dans le navigateur ? | **Non** : pas de reconnaissance en flux, trop lent sur téléphone pour un compteur. |
| 19 | Un détecteur de mots entraîné sur sa propre voix ? | Séduisant pour une app personnelle, mais 105 classes à enregistrer. Gardé en réserve si les deux premiers moteurs déçoivent. |
| 20 | Comment changer de moteur sans tout réécrire ? | Interface `VoiceEngine` (démarrer, arrêter, texte provisoire, texte final) ; l'analyse et le compteur ne dépendent pas du moteur. |

### Écoute

| # | Question | Réponse |
|---|---|---|
| 21 | Écoute continue ou phrase par phrase ? | **Phrase par phrase**, relance à 150 ms (leçon de MealPrep). |
| 22 | Chrome Android émet-il un bip à chaque relance ? | **À vérifier sur l'appareil.** Si oui, c'est rédhibitoire pour la fluidité : Vosk devient prioritaire. |
| 23 | Quand écouter ? | **Pendant toute la séance** si la voix est activée : à la maison, pas d'enjeu de confidentialité, et une écoute permanente évite tout mot de réveil. Pause automatique après 3 min sans parole hors série, reprise au prochain tap ou à la série suivante. |
| 24 | L'app s'entend-elle parler ? | Micro ignoré pendant la synthèse vocale et 300 ms après. |
| 25 | Écran éteint ou autre app au premier plan ? | Le navigateur coupe la reconnaissance : écran maintenu allumé pendant la séance ; reprise automatique au retour au premier plan. |
| 26 | Internet coupé ? | Web Speech s'arrête (il passe par les serveurs du navigateur) : bandeau « Voix indisponible », le tactile prend le relais. Avec Vosk, aucun changement. |

### Retours

| # | Question | Réponse |
|---|---|---|
| 27 | Un son à chaque rep comptée ? | **Non** : pénible au bout de 10 reps ; le compteur suffit. |
| 28 | Un son pour les mots-clés ? | **Oui**, un « tac » court : l'utilisateur sait que « stop » a été pris sans regarder. |
| 29 | Annoncer la série suivante ? | **Oui**, en fin de repos, moins de 3 s (« Série 3 : quatorze »). Désactivable. |
| 30 | Qu'est-ce que « fluide », mesurablement ? | Compteur avec au plus 1 rep de retard ; moins de 1 s entre « stop » et le repos ; aucune fenêtre de confirmation ; aucun bip parasite ; relance du micro invisible. |

## Vocabulaire et effets par phase

| Mot | Variantes acceptées | Série (comptage) | Juste après la série (10 s) | Repos | Isométrique |
|---|---|---|---|---|---|
| Nombre 0–100 | mots, chiffres, chiffres collés ; faibles si attendus | Compteur (règles ci-dessous) | Corrige le total (si non faible ou précédé de « non ») | Ignoré | Ignoré |
| `stop` | stoppe, stopper, top, fini | Valide la série (compteur, ou valeur prévue si rien compté) | — | Termine le repos | Arrête le chrono |
| `go` | gaux, goh | — | — | Termine le repos | Démarre (décompte 3-2-1) |
| `non` | — | — | Introduit une correction | — | — |
| `annule` | annuler, efface | Remet le compteur à zéro | Annule la validation, retour à la série | — | Annule le maintien en cours |

Après un mot-clé qui change de phase, **le reste de la phrase en cours est ignoré** (un « douze stop » relu en provisoire ne devient pas une correction).

## Compteur

État : `cur` (dernier nombre compté, 0 au départ), `filled` (nombres comblés).

Pour chaque nombre `n` de la phrase en cours (relue à chaque résultat provisoire) :

| Condition | Effet |
|---|---|
| `n ≤ cur` | Ignoré en silence (relecture ou répétition) |
| Mot faible et `n ≠ cur + 1` | Ignoré |
| `n = cur + 1` | `cur = n` |
| `cur + 1 < n ≤ cur + 3` | Nombres intermédiaires comblés, `cur = n` |
| `n > cur + 3`, `cur = 0`, seul nombre de la phrase | Total annoncé : `cur = n` |
| Sinon | Ignoré |

Les mots-clés ne sont exécutés qu'une fois par phrase (indice suivi). Ces règles rendent le traitement **idempotent** : relire dix fois la même phrase provisoire ne change rien.

## Moteurs

| | Web Speech (défaut) | Vosk, grammaire fermée (candidat) |
|---|---|---|
| Vocabulaire | Libre, filtré après coup | Limité aux ~110 mots |
| Réseau | Requis (Chrome) | Aucun après téléchargement du modèle |
| Relance | Toutes les phrases (bip possible) | Aucune : flux continu |
| Latence attendue | 300–700 ms (provisoire) | 200–400 ms (à mesurer) |
| Coût | Nul | ~40 Mo une fois, CPU pendant la séance |
| Robustesse aux homophones | Moyenne (table de mots faibles) | Forte (impossible de reconnaître « cette ») |

**Décision** : Web Speech d'abord (éprouvé dans MealPrep). Essai Vosk en parallèle sur le téléphone réel ; bascule si Vosk gagne sur au moins deux critères parmi latence, bip, exactitude.

## Boucle d'écoute

1. Démarrage à l'entrée en séance (si la voix est activée et la permission accordée).
2. Une reconnaissance par phrase, résultats provisoires activés.
3. À chaque résultat : analyse de la phrase entière → compteur et mots-clés.
4. Fin de phrase : relance après 150 ms ; indices de phrase remis à zéro.
5. Pendant une annonce vocale : résultats ignorés jusqu'à 300 ms après la fin.
6. Erreur de permission : voix désactivée, une seule explication.
7. Retour au premier plan : maintien de l'écran redemandé, écoute relancée.

## Table de correspondance personnelle

Construite par le test de la voix (S20) : chaque nombre manqué et le mot réellement entendu (« cette » → 7) sont ajoutés comme **mots faibles** personnels, donc acceptés uniquement quand ce nombre est attendu. Consultable et modifiable dans S20.

## Journal vocal

Pour régler la fluidité, un journal local facultatif (activable dans les réglages) garde les 200 derniers événements : texte entendu, provisoire ou final, effet appliqué, délai. Il reste sur l'appareil. Le prototype l'affiche déjà.

## Questions ouvertes pour l'utilisateur

1. Comptes-tu à voix haute à chaque rep, ou préfères-tu dire seulement le total à la fin ? (Les deux sont gérés ; ta réponse fixe la consigne affichée par défaut.)
2. Dans MealPrep, ton téléphone émet-il un bip à chaque relance du micro en mode cuisine ?
3. As-tu de la musique ou la télévision pendant tes séances ?
4. Veux-tu que Helio annonce la série suivante à voix haute, ou seulement par un son ?

## Critères d'acceptation

| Critère | Cible | Méthode |
|---|---|---|
| Analyse des nombres 0–100 (mots, composés, chiffres, chiffres collés) | 100 % | Tests unitaires sur fixtures de transcriptions |
| Compteur idempotent | 100 % | Rejeu de séquences provisoires réelles (journal vocal) |
| Comptage exact en conditions réelles (séries de 10 à 30 reps) | 95 % des séries ou plus | 20 séries enregistrées à la maison |
| Retard du compteur sur la voix | 1 rep au plus | Observation + horodatages du journal |
| « stop » → repos affiché | Moins de 1 s | Journal |
| Validations non voulues (faux « stop ») | 0 sur 20 séances | Journal |
| Bip ou interruption audible à la relance | Aucun | Écoute sur le téléphone |
| Équivalent tactile | 100 % des actions vocales | Revue |
