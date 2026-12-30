# Investigation voix — assistant vocal Helio

> Lecture seule du code (branche `dev`), sans exécution ni mesure sur téléphone. Tout chiffre de latence/précision ci-dessous est une **hypothèse à confirmer en recette** (RECETTE-L17 §3). Pas de recherche web faite : les points « état de l'art » sont des connaissances à re-vérifier avant d'implémenter (marqués *à vérifier*).

## 1. État actuel (10 lignes)

1. **Pipeline** : micro (`getUserMedia` mono, echoCancellation/noiseSuppression/AGC activés, `vosk.ts:90-96`) → AudioWorklet 1024 échantillons → Vosk WASM `vosk-model-small-fr` avec **grammaire fermée** (101 nombres en toutes formes + 4 mots-clés + mots faibles + `[unk]`, `lexicon.ts:171-176`) → partiels/finaux → `controller.svelte.ts` (silence pendant TTS +300 ms, pause 3 min) → `phases.ts` (machine set/correction/rest/hold) + `counter.ts` → `voice-bridge.ts` (flashs, sons, intents) → `live.svelte.ts`.
2. **Repli** Web Speech (`continuous=false`, relance 150 ms, `webspeech.ts:73-76`), choisi si le modèle Vosk n'est pas prêt (`select.ts`).
3. **Forts** : analyse pure et très testée (fixtures counting/forms/keywords/noise/corrections/rest_hold) ; compteur monotone idempotent avec comblement ≤3 ; garde-fous issus du test réel (stop ≥1 rep, correction seulement après « non ») ; moteur interchangeable ; mots appris (S20) ; journal vocal ; mute pendant TTS.
4. **Latence** : aucune mesure embarquée du retard compteur/voix (V2) ; seule la latence « début d'énoncé → intent » est journalisée. Vosk small + WASM sur CPU téléphone : probablement 200-500 ms, non vérifié.
5. **Faux « stop »** : grammaire fermée = tout son est plaqué sur un mot du lexique ; seule garde : ≥1 rep comptée. Un « top » dans une TV/musique après un « un » parasite valide la série.
6. **Musique/TV** : aucune détection de bruit ambiant ni de niveau ; le micro est à 1,5 m avec AGC (qui amplifie le fond quand l'utilisateur se tait).
7. **Nombres manqués** : seuil de comblement 3 ; au-delà, ignoré en silence (compteur bloqué, l'utilisateur ne le sait que s'il regarde) ; **aucune confiance par mot** (`setWords`/`maxAlternatives` jamais appelés).
8. **Relances/bips** : Vosk n'a pas de relance (V5 OK en théorie) ; Web Speech peut bipper (repli seulement). `restarts` est compté et journalisé.
9. **Affiché** : compteur géant + 3 derniers nombres entendus (`HEARD_NUMBERS=3`), flash 1 s `STOP · n`/`ANNULE`/`GO`, `MicIndicator` (niveau + texte). Non affiché : le texte brut entendu, le mot rejeté, la raison d'un « ignoré ».
10. **Dit à voix haute** : une seule phrase, « Série 3 : 14 » en fin de repos (`live.svelte.ts:404`), TTS `fr-FR` rate 1.1, première voix `fr*` (souvent robotique), sans ducking, sans pluriel (« 1 secondes »), sans exercice ni charge.

## 2. Problèmes classés (gravité × fréquence)

| # | Problème | Grav. | Fréq. | Preuve |
|---|---|---|---|---|
| P1 | **Faux « stop »** par TV/musique/anglais : garde minimale (≥1 rep) ; le mot « top » (variante) est un mot courant ; stop agit sur **partiel** sans confirmation | Haute (série perdue/validée trop tôt) | Moyenne (TV « parfois ») | `phases.ts:116`; fixtures `noise.json`, note « faux stop anglais ambiant » `spec/04` §26 bis ; `lexicon.ts` KEYWORDS |
| P2 | **Compteur bloqué en silence** après un nombre manqué > 3 ou un 0 initial raté (« 1 » non reconnu, 4 entendu → ignoré car cur=0 et pas seul) | Haute (V1 ≥95 %) | Moyenne (fatigue, voix essoufflée, 1,5 m) | `counter.ts:35-41`, spec §Compteur ; aucun retour sonore sauf `not_understood` 1/3 s |
| P3 | **Aucune confiance/alternative Vosk** : un mot mal reconnu mais plausible (cur+1) est accepté ; un mot ambigu ne peut être arbitré | Moyenne | Moyenne | grep `setWords|maxAlternatives` : aucun résultat |
| P4 | **Grammaire plate** : tous les nombres 0-100 + mots faibles possibles à tout moment, alors que le prochain attendu est quasi connu (cur+1…cur+3). `[unk]` seul comme puits, sans poids | Moyenne | Haute | `lexicon.ts:171` ; Vosk accepte une grammaire dynamique (re-création du recognizer) *à vérifier* |
| P5 | **Retour visuel pauvre** de ce qui est entendu : 3 nombres, pas de mot-clé « en attente », pas de signal « j'ai entendu mais ignoré (raison) » ; l'utilisateur à 1,5 m ne sait pas si la voix a raté | Moyenne | Haute | `voice-bridge.ts:9,236` ; `SetPosed.svelte` ; S22 |
| P6 | **AGC + noiseSuppression** pensés pour l'appel : peuvent écrêter/gommer une voix lointaine ou amplifier un fond ; non réglable ni testé A/B | Moyenne | Probable | `vosk.ts:92-96` |
| P7 | **Pas de mesure V2** (retard compteur), pas de mesure précision V1 automatique : on ne peut pas piloter l'amélioration | Moyenne | Toujours | `controller` : `latencies` = début→intent seulement |
| P8 | **Annonce parlée minimale** : pas d'exercice, charge, pluriel ; voix TTS non choisie ; musique non baissée (l'annonce se superpose) ; pas d'encouragement ni de fin de série (« 12 reps, bien ») | Basse-moyenne | Haute (chaque repos) | `live.svelte.ts:404`, `speaker.ts:37-39` ; retours.md §5 |
| P9 | **Son « pas compris »** déclenché par tout bruit final non reconnu (max 1/3 s) : peut agacer pendant une série où l'on souffle | Basse | Moyenne | `voice-bridge.ts:118,310-312` |
| P10 | **Pause 3 min hors série** puis reprise « au prochain tap » : risque de « go » ignoré après un long repos | Basse | Basse | `controller.svelte.ts:60,284` |
| P11 | **Énergie** : WASM + worklet en continu toute la séance, sans VAD ; pas de ralentissement en repos | Basse (séances 45-60 min) | Haute | `vosk.ts` (alimentation permanente) |
| P12 | **Onboarding** : test-voix riche (513 l.) mais pas de calibrage distance/niveau ni de scénario « 1,5 m au sol » | Basse | Une fois | `src/routes/test-voix/+page.svelte` |

## 3. Améliorations proposées (classées gain / effort)

Légende gain : ★ à ★★★. Effort S ≤ 1 j, M 2-4 j, L > 4 j. Mesure : V1-V6 de RECETTE-L17 §3 (retiré : voir l’historique git).

| Rang | Amélioration | Gain | Effort | Risque |
|---|---|---|---|---|
| A1 | Stop robuste (confirmation + contexte) | ★★★ | S | faible |
| A2 | Mesure embarquée V1/V2 + export journal | ★★★ | S-M | faible |
| A3 | Retour visuel « entendu / ignoré » (S22) | ★★★ | S | faible |
| A4 | Confiance par mot (`setWords`) + seuils | ★★☆ | M | moyen |
| A5 | Annonce coach enrichie + voix choisie + ducking | ★★☆ | M | faible |
| A6 | Grammaire dynamique ciblée sur cur+1…+3 | ★★☆ | M | moyen |
| A7 | Réglage audio (AGC/NS/gain) + calibrage au test-voix | ★★☆ | S-M | faible |
| A8 | Reprise après trou de comptage (resync) | ★★☆ | S | faible |
| A9 | Énergie : VAD/gating + mode repos | ★☆☆ | M | moyen |
| A10 | Nouvelles commandes utiles (« reps » corrigées, « répète ») | ★☆☆ | S | faible |

### A1 — Stop robuste (faux positifs, P1)
| | |
|---|---|
| Quoi | « stop » valide seulement si : (a) ≥ 1 rep comptée **et** dernière rep comptée il y a < 8 s (plus de série « fantôme ») ; (b) mot-clé **en fin d'énoncé** (rien d'autre reconnu après) ; (c) sur **partiel** : exécuter après 1 partiel stable (même texte sur 2 partiels ou un final, délai ≈ +150-250 ms) ; (d) `top` n'est accepté qu'après ≥ 3 reps ; (e) *cool-down* : après un stop/annule, ignorer les mots-clés 800 ms. |
| Pourquoi | L'utilisateur voit la série validée par la TV ; coût d'un faux stop > coût de 200 ms de latence (V3 cible < 1 s). |
| Comment | `phases.ts` (garde stop + horodatage `lastCountAt`, l'horloge `now` existe) ; `lexicon.ts` KEYWORDS ; `voice-bridge.ts` si le délai de confirmation y est géré. Fixtures `noise.json` + `keywords.json` étendues (TV anglaise, « top » isolé, stop après 20 s de silence). |
| Mesure | V4 (0 faux stop) vs V3 (<1 s) ; arbitrage délai de confirmation à la recette. |
| Dépend de | rien. À décider au téléphone : taille de la fenêtre (a) et délai (c). |

### A2 — Mesure intégrée V1/V2 (P7)
| | |
|---|---|
| Quoi | Dans le journal : horodater chaque `count` (t) ; à la validation, stocker `{repsCompteesVoix, repsFinales (après ±/correction), nbFilled, nbIgnoré, nbNotUnderstood}` ; V2 estimé = écart (filled+ignorés) ; export JSON de la séance. Page `test-voix` : vue « stats de séance » (V1 %). |
| Pourquoi | Sans mesure on ne sait pas si un réglage (AGC, seuil) améliore. V1 aujourd'hui = comptage manuel. |
| Comment | `controller.svelte.ts` (`stepsTotal/stepsRecognized` existent déjà), `log.ts`, `live.svelte.ts` (corrige-à-la-validation), `settings` si flag. |
| Mesure | Produit directement V1, V2, V4, V6 pour la recette ; effort le plus rentable. |

### A3 — Retour visuel de ce qui est compris (P5, S22)
Direction visuelle v4 « tableau d'affichage » : noir, os, jaune = action, filets, chiffres fantômes (`refonte/01-vision.md` §1-2).
| | |
|---|---|
| Quoi | (1) Garder le compteur géant ; (2) sous lui une **ligne de transcription** en capitales condensées os atténué : dernier(s) mot(s) reconnu(s), le mot-clé « armé » en jaune (`STOP` avant exécution, 200 ms) ; (3) pastille « ignoré » discrète (point fantôme rouge/gris, pas de jaune) quand un nombre est rejeté (« 14 ? attendu 6 ») au lieu du silence ; (4) saut comblé : segment fantôme clignote sur les nombres comblés ; (5) niveau du micro en filet horizontal. |
| Pourquoi | À 1,5 m, un coup d'œil doit dire « je t'entends / j'ai raté / j'attends ton stop ». |
| Comment | `voice-bridge.ts` (étendre l'état : `lastWord`, `armed`, `rejected`), `SetPosed.svelte`, `MicIndicator` (`$lib/ui`), `strings.fr`. Respect reduced-motion (`motion.css`). Aucune couleur en dur (tokens). |
| Risque | Surcharge visuelle : 1 seule ligne, 2 états max. À valider avec l'utilisateur (règle de la refonte). |
| Mesure | Ressenti recette ; V4 indirect (l'utilisateur voit l'armement). |

### A4 — Confiance par mot (P3)
| | |
|---|---|
| Quoi | Activer `recognizer.setWords(true)` (et `setMaxAlternatives(n)` *à vérifier* avec grammaire) ; sur les `result` finaux exposer `conf` par mot. Politique : mot-clé accepté si `conf ≥ 0,6` (seuil à calibrer), nombre faible accepté seulement si conf ≥ 0,4 ; nombre à saut > 1 exige conf ≥ 0,7. Les **partiels** n'ont pas de conf : garder le comportement actuel pour les nombres +1 (latence), exiger le final pour `stop` si conf basse (lié A1). |
| Pourquoi | Distinguer un vrai « stop » d'un bruit plaqué sur la grammaire ; réduire P1 sans pénaliser le comptage. |
| Comment | `vosk.ts` (handlers), `domain/voice.ts` (VoiceEngineHandlers : ajouter `words?`), `controller` → `session.feed`. Calibrer sur journaux A2 : exporter conf des mots acceptés/rejetés. |
| Risque | Seuils mal calibrés → mots légitimes rejetés ; donc **mode observation d'abord** (log sans filtrer), puis filtre. Web Speech fournit `confidence` aussi. |

### A5 — Coach parlé (P8)
| | |
|---|---|
| Quoi | Phrases courtes, 3 moments seulement : **fin de repos** « Série 3 sur 4, pompes, 14 reps, 20 kilos » (exercice + charge si ≠ poids du corps, pluriel correct) ; **validation** (optionnel, réglage) « 14. Bien. » ou « Record. » si PR ; **dernière série** « Dernière. ». Variantes pour éviter la lassitude (3 formulations tournantes). Annonce du compte à rebours isométrique reste en sons. Ne **jamais** parler pendant une série (micro coupé par le TTS). |
| Voix | Choisir la meilleure voix `fr-FR` disponible (préférer `localService` ou « Google français »/« Thomas/Amélie » selon plateforme *à vérifier*) via `speechSynthesis.getVoices()` (+ événement `voiceschanged`), mémoriser dans réglages ; test d'écoute dans `test-voix`. Rate 1.05-1.1, pitch 1. |
| Ducking | Web Audio ne peut pas baisser la musique d'une autre appli ; sur Android, `speechSynthesis` demande le focus audio transitoire (la musique baisse souvent d'elle-même, *à vérifier*). Ne pas promettre plus. Option : texte court + son `rest_end` avant. |
| Comment | `live.svelte.ts` (`spokenNextSet` → fonction pure testable `coach-phrases.ts` dans `src/lib/session` ou `coach`), `speaker.ts` (choix de voix, file d'attente, annulation `speechSynthesis.cancel()` si l'utilisateur tape), tests Vitest sur les gabarits (pluriel, 1 seconde, charge). |
| Mesure | Pas V1-V6 ; vérifier que V4/V5 ne se dégradent pas (l'annonce ne doit pas être lue comme « stop »). Durée < 4 s. |
| Dépend | Données exercice/charge de la séance (déjà dans `cur.planned`). |

### A6 — Grammaire dynamique (P4)
| | |
|---|---|
| Quoi | Recréer le `KaldiRecognizer` avec une grammaire réduite à `{cur+1…cur+3, stop, annule, non, go, [unk]}` pendant la série (15 → ~10 phrases), ou, moins coûteux, **filtrer en aval** (déjà fait). Vérifier d'abord si `recognizer.setGrammar` existe dans l'API de vosk-browser *à vérifier*. |
| Pourquoi | Réduit les substitutions (« cette » → 7 quand on attend 12) et le plaquage sur bruit. |
| Risque | Coût de recréation du recognizer (blip de latence ?) ; faux négatifs si l'utilisateur annonce un total (« quinze » à cur=0). Donc garder « total annoncé » : au départ grammaire complète, resserrer après la 1ʳᵉ rep. |
| Mesure | V1 (précision) sur 20 séries, comparaison A/B avec/sans. |
| Verdict | Intéressant mais **à décider au téléphone** ; après A2 et A4. |

### A7 — Audio et calibrage (P6, P12)
| | |
|---|---|
| Quoi | Réglage avancé « Traitement micro » : défaut actuel vs `autoGainControl:false` + `noiseSuppression:false` (+ gain logiciel fixe) ; comparaison A/B dans `test-voix` (scénario guidé : « compte de 1 à 10 à 1,5 m », puis « stop », mesurer niveau RMS/taux de nombres reconnus). Avertir si niveau moyen trop bas (« rapproche le téléphone ou parle plus fort »). |
| Pourquoi | L'AGC peut pomper entre les reps (pauses) et amplifier le bruit de fond ; hypothèse non testée. |
| Comment | `vosk.ts:90-96` (contraintes via `settings.voice`), `test-voix/+page.svelte` (scénario), `MicPreprompt`. |
| Mesure | V1, V4 ; taux « reconnu à 1,5 m » dans le test. |

### A8 — Resync après trou (P2)
| | |
|---|---|
| Quoi | Si ≥ 2 nombres consécutifs ignorés « trop loin » **forment une suite croissante cohérente** (ex. cur=5, entend 9 puis 10), resynchroniser sur 9 (flash visuel « 9 ») au lieu d'ignorer ; ou après 4 s sans rep et nombre isolé > cur+3, proposer au tap. |
| Pourquoi | Un seul nombre manqué ne bloque plus ; l'utilisateur ne doit pas recompter à la main (V1). |
| Comment | `counter.ts` + `phases.ts` (mémoire des 2 derniers ignorés) ; fixtures `counting.json` : cas TV (nombres lointains isolés, à ne pas suivre) contre vraie suite. |
| Risque | Réintroduit des sauts sur TV (ex. « dix, onze » dans une émission) → exiger consécutifs **et** conf ≥ seuil (A4). |

### A9 — Énergie / batterie (P11)
| | |
|---|---|
| Quoi | Mesurer d'abord (chrome://… / Android battery stats, ou indicatif : minutes CPU). Pistes : (a) pendant le repos > 20 s, ne nourrir Vosk que si RMS > seuil (VAD simple dans le worklet, déjà calculé `rms`) ; (b) ne pas nourrir Vosk pendant le TTS (déjà ignoré en aval, pas en amont) ; (c) suspendre l'AudioContext hors séance ; (d) `wake lock` : déjà présent (`wakelock.ts`), le relâcher en fin de séance. |
| Risque | VAD qui coupe le début d'un mot (« stop » après un silence) : prévoir pré-buffer de 300 ms. Gain réel inconnu → **mesurer avant**. |

### A10 — Commandes (seulement si utiles)
| Idée | Verdict |
|---|---|
| « répète » (relire l'annonce) | Oui si A5 : utile en repos, mot court, ignoré en série. S |
| « reps/répétitions » après un nombre (« quinze reps ») | À tolérer comme `[unk]` ignoré, pas comme commande |
| « pause », « suivant », « charge » | **Non** (spec §1 : aucun geste économisé, ambiguïtés) |
| « annule » en repos = revenir à la série | Déjà en correction ; ne pas élargir |

### Cool-down et robustesse transversale
Cool-down après mot-clé (A1-e), `not_understood` conditionné (P9 : ne sonner que si ≥2 mots ignorés ou si un nombre plausible a été rejeté, jamais sur un souffle), et ne jamais agir sur un énoncé sous muet TTS (déjà fait).

### Onboarding / test-voix
`test-voix` : ajouter (i) scénario 1,5 m guidé et score, (ii) test « stop » à 0 et après silence (explique les gardes), (iii) lecture de la voix TTS choisie, (iv) rappel « Mots appris » (V6) vers fixtures. `MicPreprompt` : montrer le téléchargement du modèle ~40 Mo et la durée ; poser le téléphone **avant** le test.

## 4. Lot recommandé (prêt à spécifier) — « Voix v2 »

| # | Contenu | Fichiers possédés | Tests / acceptation |
|---|---|---|---|
| 1 | **A2** mesure V1/V2 intégrée | `controller.svelte.ts`, `log.ts`, `live.svelte.ts`, `test-voix` | Test unitaire sur rejeu : stats = fixture ; export JSON contient t, count, filled, ignorés |
| 2 | **A1** stop robuste + cool-down | `phases.ts`, `lexicon.ts`, `voice-bridge.ts` | Nouvelles fixtures noise (TV anglaise, top isolé, stop > 8 s après dernière rep) = 0 validation ; fixtures existantes inchangées ; stop normal < 1 s en rejeu horodaté |
| 3 | **A3** retour visuel entendu/ignoré | `voice-bridge.ts` (état), `SetPosed.svelte`, `strings.fr`, `MicIndicator` | e2e : nombre dit → mot visible ; nombre rejeté → pastille ; reduced-motion OK ; accord utilisateur sur la maquette |
| 4 | **A8** resync après trou | `counter.ts`, `phases.ts` | Fixtures : 5→9,10 resync ; TV (9 isolé) ignoré |
| 5 | **A4** confiance par mot, **mode observation puis filtre** | `vosk.ts`, `domain/voice.ts`, `controller` | Journal exporte conf ; pas de changement de comportement dans la 1ʳᵉ livraison |
| 6 | **A5** coach parlé v1 (gabarits + voix + pluriel) | `live.svelte.ts`, `speaker.ts`, `coach-phrases.ts` (nouveau) | Tests gabarits : « 1 seconde », charge, exercice ; annonce < 4 s ; aucun TTS pendant série |
| 7 | **A7** réglage AGC/NS + scénario 1,5 m | `vosk.ts`, `settings`, `test-voix` | Test A/B documenté dans RECETTE ; défaut inchangé tant que non prouvé |

**À décider avec le test téléphone (recette L17)** : délai de confirmation du stop et fenêtre « dernière rep < N s » (A1) ; seuils de confiance (A4) ; gain réel de AGC/NS off (A7) ; latence réelle V2/V3 de Vosk small ; utilité de A6 ; qualité des voix TTS dispos sur le téléphone ; comportement de la musique pendant `speechSynthesis` ; consommation (A9).

## 5. Ce qu'il ne faut pas faire

1. **Whisper/gros modèle ou serveur** : pas de flux, trop lourd, casse « hors ligne, sans backend » (spec Q18).
2. **Mot de réveil ou commandes riches** (« pause », « charge à 20 ») : ambiguïtés en plein effort (spec Q1, Q7) ; ni un « OK Helio » qui ajoute de la latence et des faux positifs.
3. **Son ou voix à chaque rep** : fatigue au bout de 10 reps (spec Q27) ; coach parlé uniquement hors série.
4. **Passer Web Speech en continu ou relever ses seuils** : bip par relance, résultats cumulés Chrome Android ; le repli reste un repli.
5. **Resserrer/élargir des gardes à l'aveugle** (confiance, VAD, grammaire dynamique) sans A2 : on dégraderait V1 sans le voir ; toujours mesurer d'abord.
