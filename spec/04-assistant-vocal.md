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
| 4 | Quel mot pour commencer ? | **Aucun pour les reps** : le premier nombre démarre la série. **« go »** pour l'isométrique et pour terminer un repos (variantes « gaux », « goh », « gow », « gau », « gô »). Un seul « go » pendant le repos termine le repos **et** démarre l'isométrique qui suit (« stop » termine seulement le repos). |
| 5 | Comment corriger ? | **« non » + nombre** après la série, pendant tout le repos qui suit (« non, onze ») ; **« annule »** défait la dernière action (série validée → reprise ; pendant la série → compteur remis à zéro). |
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
| 17 | Existe-t-il un moteur réellement allégé ? | **Vosk** (WebAssembly) accepte une **grammaire fermée** : il ne peut reconnaître que les ~110 mots du vocabulaire. Avantages : hors ligne, pas de relance, pas de serveur, latence faible. Coûts : modèle français réduit (~40 Mo, téléchargé une fois), charge CPU. → **Moteur par défaut** (voir question 22). |
| 18 | Whisper dans le navigateur ? | **Non** : pas de reconnaissance en flux, trop lent sur téléphone pour un compteur. |
| 19 | Un détecteur de mots entraîné sur sa propre voix ? | Séduisant pour une app personnelle, mais 105 classes à enregistrer. Gardé en réserve si les deux premiers moteurs déçoivent. |
| 20 | Comment changer de moteur sans tout réécrire ? | Interface `VoiceEngine` (démarrer, arrêter, texte provisoire, texte final) ; l'analyse et le compteur ne dépendent pas du moteur. |

### Écoute

| # | Question | Réponse |
|---|---|---|
| 21 | Écoute continue ou phrase par phrase ? | **Phrase par phrase**, relance à 150 ms (leçon de MealPrep). |
| 22 | Chrome Android émet-il un bip à chaque relance ? | **Sur beaucoup d'appareils, oui** (son système du service de reconnaissance), et MealPrep ne le neutralise pas. L'utilisateur compte **chaque rep** avec des pauses : Web Speech clôturerait une phrase presque à chaque rep, donc un bip par rep. **Décision : Vosk par défaut** (flux continu, aucune relance) ; Web Speech en repli pendant le premier téléchargement du modèle ou si WebAssembly échoue. Vérification en recette (L17). |
| 23 | Quand écouter ? | **Pendant toute la séance** si la voix est activée : à la maison, pas d'enjeu de confidentialité, et une écoute permanente évite tout mot de réveil. Pause automatique après 3 min sans parole hors série, reprise au prochain tap ou à la série suivante. |
| 24 | L'app s'entend-elle parler ? | Micro ignoré pendant la synthèse vocale et 300 ms après. |
| 25 | Écran éteint ou autre app au premier plan ? | Le navigateur coupe la reconnaissance : écran maintenu allumé pendant la séance ; reprise automatique au retour au premier plan. |
| 26 | Internet coupé ? | Vosk (défaut) : aucun changement. En repli Web Speech : bandeau « Voix indisponible », le tactile prend le relais. |
| 26 bis | Musique dans la pièce (parfois) ? | Grammaire fermée de Vosk + compteur qui n'avance que de +1 à +3 : les paroles de chanson ne produisent au pire qu'un nombre attendu, rare. **Constat du test réel (L7)** : une grammaire fermée plaque des mots sur n'importe quel son ; de l'anglais ambiant a produit un faux « stop » à compteur 0 et deux fausses corrections. **Décision** : « stop » ne valide que si au moins une rep a été comptée (à 0 : tap ou appui maintenu) ; une correction exige « non » devant le nombre. |

### Retours

| # | Question | Réponse |
|---|---|---|
| 27 | Un son à chaque rep comptée ? | **Non** : pénible au bout de 10 reps ; le compteur suffit. |
| 28 | Un son pour les mots-clés ? | **Oui**, un « tac » court : l'utilisateur sait que « stop » a été pris sans regarder. |
| 29 | Annoncer la série suivante ? | **Paramétrable** (Voix · Son seul · Rien), voix par défaut, moins de 3 s (« Série 3 : quatorze »). |
| 30 | Qu'est-ce que « fluide », mesurablement ? | Compteur avec au plus 1 rep de retard ; moins de 1 s entre « stop » et le repos ; aucune fenêtre de confirmation ; aucun bip parasite ; relance du micro invisible. |

## Vocabulaire et effets par phase

| Mot | Variantes acceptées | Série (comptage) | Juste après la série (10 s) | Repos | Isométrique |
|---|---|---|---|---|---|
| Nombre 0–100 | mots, chiffres, chiffres collés ; faibles si attendus | Compteur (règles ci-dessous) | Corrige le total **seulement si précédé de « non »** (« non onze ») | Idem, pendant tout le repos (jusqu'à la série suivante) | Ignoré |
| `stop` | stoppe, stopper, top, fini | Valide la série **si au moins une rep est comptée** ; à 0, ignoré (valider au tap ou à l'appui maintenu) | Termine le repos | Termine le repos | Arrête le chrono |
| `go` | gaux, goh, gow, gau, gô | — | Termine le repos ; si la suite est isométrique, démarre aussi le décompte (un seul « go ») | Idem | Démarre (décompte 3-2-1) |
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

| | Web Speech (repli) | Vosk, grammaire fermée (défaut) |
|---|---|---|
| Vocabulaire | Libre, filtré après coup | Limité aux ~110 mots |
| Réseau | Requis (Chrome) | Aucun après téléchargement du modèle |
| Relance | Toutes les phrases (bip possible) | Aucune : flux continu |
| Latence attendue | 300–700 ms (provisoire) | 200–400 ms (à mesurer) |
| Coût | Nul | ~40 Mo une fois, CPU pendant la séance |
| Robustesse aux homophones | Moyenne (table de mots faibles) | Forte (impossible de reconnaître « cette ») |

**Décision** : **Vosk par défaut**, modèle `vosk-model-small-fr` auto-hébergé, téléchargé une fois (pendant l'onboarding, sur wifi de préférence) et mis en cache. **Web Speech en repli**, avec la boucle de MealPrep, tant que le modèle n'est pas prêt. Les deux moteurs implémentent `VoiceEngine` ; l'analyseur et le compteur sont communs. Avec Vosk, les « résultats provisoires » sont les `partialResult`, les « finaux » les `result`.

## Boucle d'écoute

1. Démarrage à l'entrée en séance (si la voix est activée et la permission accordée).
2. Une reconnaissance par phrase, résultats provisoires activés.
3. À chaque résultat : analyse de la phrase entière → compteur et mots-clés.
4. Fin de phrase : relance après 150 ms ; indices de phrase remis à zéro.
5. Pendant une annonce vocale et 300 ms après : nombres et mots ignorés (ce peut être l'annonce elle-même) ; un mot-clé (go, stop, annule) passe, sauf si l'annonce contient ce son (« gobelet » → « go »). Les repères des maintiens laissent le micro ouvert : ils ne contiennent aucun mot-clé.
6. Erreur de permission : voix désactivée, une seule explication.
7. Retour au premier plan : maintien de l'écran redemandé, écoute relancée.

## Annonces

Courtes (moins d'une seconde), dites une seule fois, jamais pendant une série comptée ni par-dessus une autre annonce (une annonce qui tomberait sur une autre est abandonnée, pas retardée). Chacune se coupe dans Réglages · Annonces vocales ; le mode silencieux coupe tout (sons et voix, vibrations conservées). Logique pure dans `session/cues.ts`, émission unique dans la séance posée (`HandsFree`).

| Annonce | Moment | Texte |
|---|---|---|
| Série suivante | Fin naturelle du repos | « Série 3 sur 4 : 20 kilos, 12 répétitions » (sans le nom s'il a déjà été dit pendant le repos) |
| Fin du repos | 10 s avant la fin, repos d'au moins 30 s | « Dix secondes » (remplace le tic) |
| Exercice suivant | Repos de transition, après la fenêtre de correction (12 s), s'il reste au moins 15 s | « Ensuite : rowing, 20 kilos » |
| Total en cas de doute | Série validée à la voix avec un total annoncé, des reps comblées ou un nombre refusé | « 8, c'est noté » |
| Repères des maintiens | Moitié d'une cible d'au moins 20 s ; 5 dernières secondes d'une cible d'au moins 10 s | « Moitié », « Cinq » … « Un » |
| Changement de côté | Début de la pause de changement de côté | « Côté droit » |

## Table de correspondance personnelle

Construite par le test de la voix (S20) : chaque nombre manqué et le mot réellement entendu (« cette » → 7) sont ajoutés comme **mots faibles** personnels, donc acceptés uniquement quand ce nombre est attendu. Consultable et modifiable dans S20.

## Journal vocal

Pour régler la fluidité, un journal local facultatif (activable dans les réglages) garde les 200 derniers événements : texte entendu, provisoire ou final, effet appliqué, délai. Il reste sur l'appareil. Le prototype l'affiche déjà.

## Réponses de l'utilisateur (15 décembre 2026)

| Question | Réponse | Effet |
|---|---|---|
| Compter chaque rep ou dire le total ? | Chaque rep | Consigne par défaut « Compter chaque rep » ; l'annonce du total reste acceptée |
| Bip à la relance dans MealPrep ? | Inconnu, décision déléguée | Vosk par défaut (question 22) |
| Musique ou télévision ? | Parfois | Question 26 bis |
| Annonce de la série suivante ? | Paramétrable | Réglage Voix · Son seul · Rien |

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
