# Inventaire des retours (visuel / haptique / sonore / vocal) — Helio

Source: lecture seule du code (`src/lib/device/{haptics,sounds,speaker}.ts`, `src/lib/ui/{motion.css,motion.ts,HoldToConfirm.svelte,tokens.css}`, appels dans `src/`).
Jetons: `--d-1` 80 ms · `--d-2` 120 ms · `--d-3` 200 ms · `--d-4` 320 ms · `--d-5` 600 ms (`tokens.css:89-93`) ; en reduced-motion `--d-4` et `--d-5` valent 120 ms (`tokens.css:162-163`).
Easings: `--e-out` cubic-bezier(.2,.8,.2,1) · `--e-inout` cubic-bezier(.65,0,.35,1) · `--e-spring` linear(0,.55 15%,1.04 38%,.99 58%,1) (`tokens.css:94-96`).
Catalogue haptique (`haptics.ts:12-22`, ms): tap 10 · validate 20 · rest_end [60,80,60] · record [40,40,80,40,120] · stepper 8 (max 1 / 80 ms) · slider 8 · hold_end 20 · refused [30,40,30] · cancel 10.
Catalogue sons (`sounds.ts:23-52`, WebAudio, gain x volume faible .4 / moyen .7 / fort 1): keyword (triangle 140→90 Hz, 60 ms) · set_done (clic square 2200→700 + triangle 180→110, 70 ms) · not_understood (sine 660 puis 494) · rest_tick (square 1320, 30 ms) · cancel (saw 400→900, 140 ms) · rest_end (square 880 puis 1175) · hold_tick (square 880, 60 ms) · hold_end (square 1480, 250 ms) · record (triangle 110→60 + accord sine 523/659/784, 500 ms).
Parole: un seul appel `speaker.say()` dans toute l'app (voir section Phrases parlées). TTS `fr-FR`, rate 1.1 (`speaker.ts:28-29`).
Réglages qui coupent les retours: `feedback.sounds`, `feedback.haptics`, `feedback.volume` (appliqués dans `controller.svelte.ts:956-957`), `voice.nextSetAnnouncement` (voice / sound / none) pour tick + annonce.

## 1. Table des retours

| Évènement / action | Écran | Visuel (animation, durée, easing) | Haptique | Son | Phrase parlée | Reduced-motion | Fichier:ligne |
|---|---|---|---|---|---|---|---|
| Valider série en main (bouton « Série faite ») | S04 | Bascule de phase dans `withTransition` (view transition, groupe `--d-4` 320 ms `--e-inout`); sortie `hand-body`/`hand-dock` opacity+translateY 16 px `--d-3` `--e-out`; compteur → segment du rail (`counter`); toast `m-rise` (translateY `--s-4`+fade, `--d-2`, `--e-out`) + barre `drain` 5000 ms linear | validate 20 ms | set_done | — | VT group `animation:none`, old/new fondu `--d-2`; `hand-out` reste actif (translateY 16 px, non neutralisé); `m-rise`→`m-fade` 120 ms; barre `drain` non neutralisée | `SetInHand.svelte:212`; `controller.svelte.ts:1013-1014,1017,895-905`; `motion.ts:29`; `motion.css:132-172`; `SetScreen.svelte:30-45`; `Toast.svelte:27,84` |
| Valider série posée (maintien 300 ms) | S05 | Anneau SVG `hold-fill` 300 ms linear (stroke-dashoffset) au point d'appui; mêmes VT + toast variante `posed` | 20 ms brut (`navigator.vibrate(20)`, ignore le réglage Vibrations) PUIS validate 20 ms (double pulse) | set_done | — | Anneau instantanément plein (`animation:none`, pas de progression visible) | `HoldToConfirm.svelte:44-50,127-167`; `SetPosed.svelte:60-65`; `controller.svelte.ts:1013-1014` |
| Valider à la voix (« stop ») | S05 / S22 | Flash texte `STOP · {reps}` (L-07) dans l'indicateur; compteur | validate 20 ms | set_done (pas de son `keyword`) | — | idem S04 | `voice-bridge.ts:244-251` |
| Fin du 1er côté (unilatéral) | S04/S05 | Écran « Change de côté » + décompte 5 s (`SIDE_SWITCH_MS`) | validate 20 ms | set_done | — | — | `controller.svelte.ts:981-986`; `SideSwitch.svelte` |
| Passer le côté / lancer 2e côté | S04 | Aucune animation propre (changement d'état) | — | — | — | — | `SideSwitch.svelte:10-15`; `SetInHand.svelte:208` |
| Correction ± reps en main (stepper) | S04 | Valeur change sans animation; pas de flash coach (`m-flash-coach` inutilisé); hint `m-rise` aux bornes | stepper 8 ms (≤ 1/80 ms), y compris répétition appui long | — | — | hint `m-rise`→fondu | `Stepper.svelte:62-71`; `SetInHand.svelte:162,179`; `haptics.ts:32-37` |
| ± reps/charge dans feuille Corriger (S04/S07) | S04/S07 | idem, sans haptique (aucun `haptic` passé) | aucune | — | — | — | `CorrectionSheet.svelte:30-54,39-45` |
| Boutons ± posés | S05 | Compteur `m-pulse` (scale 1.06→1, `--d-2`, `--e-out`) sur chaque valeur (`{#key value}`) ; couleur → `--ok` `--d-3` hors fourchette haute | stepper 8 ms | — | — | `.pulse` désactivé (`animation:none`); `m-to-ok` conservé | `SetPosed.svelte:95-113`; `voice-bridge.ts:300-304`; `VoiceCounter.svelte:36-38,64-70` |
| Nombre entendu / compté (voix) | S05/S22 | Compteur `m-pulse` 120 ms; jauge `RangeGauge` largeur `--d-2` `--e-out`; indicateur micro box-shadow `--d-1` 80 ms linear selon niveau | — | — (aucun son par nombre) | — | pulse off; jauge `transition:none`; MicIndicator non couvert | `VoiceCounter.svelte`; `RangeGauge.svelte:59,85`; `MicIndicator.svelte:96` |
| Mot-clé « annule » (reset compte) / « annule » hold | S05/S06 | Flash `ANNULE` | — | keyword | — | — | `voice-bridge.ts:253-258,290-295` |
| Annulation vocale de la dernière série | S07/S05 | Flash `ANNULE`; retour en phase série (VT) | — | cancel | — | — | `voice-bridge.ts:266-271` |
| Annulation par toast « Annuler » (série) | S04–S07 | Toast sort (démonté, sans sortie animée); VT de phase | cancel 10 ms | cancel | — | — | `controller.svelte.ts:504-517,912-915` |
| Annuler fin / abandon de séance (toast) | S26/S11 | Toast démonté | cancel 10 ms | cancel | — | — | `controller.svelte.ts:763,782` |
| Annuler un « passé » (exercice) | S04/S10 | Toast démonté | aucune | aucun | — | — | `controller.svelte.ts:861-864` |
| Début du repos | S07/S07P | Bascule VT (`timer` partagé, `exercise-title`) ; anneau `stroke-dashoffset` 1 s linear par seconde; segment courant du rail `m-now` (opacity→.45, 1.6 s `--e-inout` alternate infini) | — | — | — | VT cross-fade; anneau `transition:none`; `m-now` désactivé | `RestScreen.svelte:164`; `RestRing.svelte:103,159,179`; `SessionRail.svelte:65,73` |
| Rappel 10 dernières secondes du repos | S07/S07P | Chiffre `m-ending` (scale 1→1.04, 1 s `--e-inout`, infini) + couleur `--ok` | — | rest_tick 1x (à 10 s) seulement si annonce = « Voix » | — | `m-ending` désactivé | `RestRing.svelte:58,76`; `controller.svelte.ts:436-443`; `motion.css:112-114,138-140` |
| Fin naturelle du repos | S07/S07P/S23 | Voile `veil` (fond `--bone`, opacité .08→0, 160 ms linear) ; bascule VT vers la série suivante | rest_end [60,80,60] | rest_end | « Série {n} : {X} » (si voix activée ET annonce = Voix) | `veil` non neutralisé (opacité seule); VT atténué | `seance/+layout.svelte:85-89,150-165`; `controller.svelte.ts:1040-1045`; `live.svelte.ts:395-407` |
| Repos passé (« Passer », maintien posé, « go ») | S07/S07P | Bascule VT | (posé: 20 ms brut du HoldToConfirm) | — (« go » vocal: keyword) | — | — | `RestScreen.svelte:130`; `RestPosed.svelte:23-28`; `voice-bridge.ts:273-278` |
| −15 s / +30 s repos | S07/S23 | Valeur de l'anneau change; aucune animation | — | — | — | — | `RestScreen.svelte:123-128`; `TransitionScreen.svelte:87` |
| Choix de la réserve (RIR) | S07/S23 | Chip: remplissage `m-fill` (clip-path cercle depuis le point de toucher, `--d-2`, `--e-out`) | — | — | — | `m-fill`→fondu 120 ms | `RirPills.svelte`; `Chip.svelte:30-55` |
| Décompte isométrique (tap « Lancer le chrono ») | S06 | Chiffre `hold-countdown` change à chaque seconde (pas d'animation) | — | hold_tick à chaque seconde (3 ou 5 s, 0 = aucun) | — | — | `controller.svelte.ts:572-580,1068-1076`; `HoldScreen.svelte:69-71` |
| Chrono atteint la cible | S06 | Chrono `m-to-ok` (couleur → ok, `--d-3`) ; barre pleine; texte « Cible atteinte » | aucune (le motif `hold_end` existe, jamais appelé) | hold_end | — | — | `controller.svelte.ts:1077-1082`; `HoldTimer.svelte:14,23` |
| Arrêt du chrono | S06 | VT de phase vers repos | validate 20 ms | set_done | — | — | `controller.svelte.ts:586-590,1013` |
| Pause / reprise | S26 | Feuille `m-sheet` (translateY 100%→0, `--d-3`, `--e-spring`) + scrim `m-scrim` fondu `--d-3` linear; l'icône pause/play commute | — | — | — | `m-sheet`→fondu 120 ms; transform de la feuille `transition:none` | `Sheet.svelte:104-107,171-173,222`; `src/lib/ui/SessionHeader.svelte:30-36` |
| Ouverture/fermeture de toute feuille (S09 S10 S14 S26, menu, corrections) | S04 S07 S09 S10 S14 S26 S02 S17 S19 | Ouverture `m-sheet`; fermeture = démontage immédiat (`{#if open}`), pas d'animation de sortie; glisser pour fermer (transition coupée pendant le drag) | — | — | — | idem | `Sheet.svelte:98-135,171-182` |
| Apparition bandeau (voix coupée / revenue / mise à jour / alerte) | S05 S07P S19 S20 S02 | `m-rise` (translateY `--s-4` + fondu, `--d-2`, `--e-out`) | — | — | — | fondu 120 ms | `Banner.svelte:22`; `VoiceBanner.svelte:9-13` |
| Toast Annuler (série faite, passé, abandon, fin, séance supprimée, données effacées) | S04–S07 S17 S19 | `m-rise` + barre de temps `drain` (scaleX 1→0, durée = délai, linear) | cancel au tap Annuler (séries/abandon/fin seulement) | cancel (idem) | — | barre `drain` non neutralisée | `Toast.svelte:27,84-90`; `seance/+layout.svelte:50-63`; `historique/+page.svelte:197-199`; `reglages/+page.svelte:323-331` |
| Tap sur le message du toast de série | S07 | Ouvre feuille Corriger (`m-sheet`) — aucun indice visuel que le message est cliquable | — | — | — | — | `seance/+layout.svelte:30-35` |
| Appui sur un `Button` | partout | `:active` translateY(1px) | — | — | — | `transform:none` | `Button.svelte:94-101` |
| Sélection d'un chip (jour, durée, forme du jour, ressenti, motif, filtre) | S01 S02 S03 S11 S09 S16 S12 | `m-fill` 120 ms (`--e-out`) depuis le point de toucher; état `aria-checked` | — | — | — | fondu | `Chip.svelte:30-55` |
| Choix objectif / expérience (cartes) | S01 | Étape suivante: `m-slide` (translateX `--s-5` + fondu, `--d-3`, `--e-out`); pas de feedback sur la carte tapée | — | — | — | fondu 120 ms | `onboarding/+page.svelte:74-81,101-102` |
| Fin d'onboarding → « Ton plan » | S25 | `m-slide` 200 ms | — | — | — | fondu | `onboarding/plan/+page.svelte:36` |
| Compteur « N exercices faisables » (cochage matériel) | S01 S18 | `m-roll` (translateY 40% + fondu, `--d-3`, `--e-out`, chiffre re-créé par `{#key}`) | stepper 8 ms sur les mini-steppers de matériel (selon réglage) | — | — | fondu | `RollingCount.svelte:7`; `MiniStepper.svelte:34`; `settings/feedback.ts:8-12` |
| Temps disponible (chips + curseur) | S03 | Chip fill; valeur numérique | 8 ms **brut** (`navigator.vibrate(8)`, ignore Réglages › Vibrations) | — | — | fondu | `preparer/+page.svelte:34-43` |
| Réordonner / retirer / restaurer exercices | S03 | Glisser (aucune animation FLIP; ligne `dragging`), « Retirer » barre le nom | — | — | — | — | `preparer/+page.svelte:56-100,170-236` |
| Liste d'exercices du jour modifiée | S02 | `animate:flip` 200 ms (0 ms si reduced, lu une fois au chargement) | — | — | — | durée 0 | `aujourdhui/+page.svelte:60,187` |
| Interrupteur (SwitchRow) | S19 | Pastille `left` `--d-2` `--e-out` | — | — | — | `transition:none` | `SwitchRow.svelte:70,86` |
| Choix du volume (Segmented) | S19 | Segment sélectionné | — | set_done au volume choisi (aperçu) | — | — | `reglages/+page.svelte:65-68`; `settings/feedback.ts:14-20` |
| Bascule Sons / Vibrations / autres réglages | S19 | État du segment/interrupteur | aucune (pas d'aperçu à l'activation) | aucun | — | — | `reglages/+page.svelte:166-184` |
| Changement de thème | tous | Fond/texte `background-color,color` `--d-3` | — | — | — | non neutralisé (couleur seule) | `tokens.css:178-196` |
| Posture posé / en main | S04/S05 | `withTransition` 320 ms; fond `--floor`→`--posed` `--d-4` `--e-inout` | — | — | — | VT atténué; fond `transition:none` | `live.svelte.ts:297-303`; `Posture.svelte:21-30` |
| Tampon record (bilan) | S11 | `m-stamp` 600 ms `--e-spring` (scale 1.6→1, rotate −14°→−5°, tremblement ±2 px) | aucune (motif `record` jamais appelé) | aucun (son `record` jamais appelé) | — | fondu 120 ms | `RecordStamp.svelte:5`; `bilan/+page.svelte:75-82`; `motion.css:40-61,98-100` |
| Choisir un ressenti / « Finir sans noter » | S11 | Chip fill, puis redirection `/` | — | — | — | — | `bilan/+page.svelte:40-43,94-112` |
| Pré-permission micro (démo « un, deux, trois ») | S24 | `count` steps(1) 3 s infini | — | — | — | `animation:none` | `MicPreprompt.svelte:101,116` |
| Tampon `m-stamp` / pulses dans `/dev/ui` | dev | idem | — | — | — | — | `dev/ui/+page.svelte:404-444` |
| Passer à la séance suivante après Aujourd'hui / Préparer / Reprise | S02 S03 S21 | Navigation instantanée, sans transition (aucun `onNavigate`) | — | — | — | — | `aujourdhui/+page.svelte:62-64` |
| Changement d'onglet | S02 S12 S15 | Aucune animation (la classe `m-fade` « tabs only fade » n'est jamais posée) | — | — | — | — | `(tabs)/+layout.svelte:23-34` |
| Mic: état écoute/entendu/mot-clé | S22 | Anneau + halo `--coach-halo-*` selon niveau, `--d-1` | — | keyword (mots-clés) | — | non couvert | `MicIndicator.svelte:50-100` |
| Voix non comprise | S05/S22 | Indication L-09 « Pas {reps} ? » (rest posé, correction) | — | **aucun** (`not_understood` défini, jamais appelé) | — | — | `RestPosed.svelte:45-49`; `sounds.ts:30-33` |
| Verrouillage « Ne plus ajuster », Accepter/Garder/Choisir (Pourquoi ?) | S14 | Feuille se ferme (démontage) | — | — | — | — | `WhySheet.svelte:114-137,218-249` |
| Corrections/suppression historique | S17 | Ligne retirée instantanément; toast | — | — | — | — | `historique/+page.svelte:75-102` |
| Effacer / importer / exporter | S19 | Message texte `role=status`; toast Annuler 10 s | — | — | — | barre drain non neutralisée | `reglages/+page.svelte:76-139` |

## 2. Actions utilisateur SANS aucun retour (ni animation d'état, ni haptique, ni son)

`:active` n'existe que sur `Button` (`Button.svelte:94`). Tous les `<button>`/`<a>` natifs ci-dessous n'ont aucun style pressé ni retour.

| Action | Écran | Fichier:ligne |
|---|---|---|
| Onglets Aujourd'hui / Progrès / Plan | S02 S12 S15 | `(tabs)/+layout.svelte:25-33` |
| Bouton menu `⋯` (avatar) et liens du menu | S02 | `aujourdhui/+page.svelte:116-124,256` |
| Lien « Préparer » | S02 | `aujourdhui/+page.svelte:236` |
| Flèche Retour (TopBar) | S03 S13 S14 S16 S17 S18 S19 S20 | `settings/TopBar.svelte:10` |
| Cartes objectif / expérience (la carte tapée ne réagit pas, la page glisse) | S01 | `onboarding/+page.svelte:107-115,122-130` |
| « Passer » de l'onboarding | S01 | `onboarding/+page.svelte:95` |
| Cartes matériel (cochage `EquipmentEditor`) hors compteur | S01 S18 | `EquipmentEditor.svelte:44-60` |
| Boutons ± de correction « rest-fix » (−/+) | S07 | `RestScreen.svelte:60-77` |
| Boutons ± posés (haptique OK, mais pas de `:active`) | S05 | `SetPosed.svelte:95-113` |
| Pastille de côté « Change de côté » (skip) | S04 | `SideSwitch.svelte:10-22` |
| Boutons « Y aller » / « Passer » / « Reprendre » | S10 | `PlanSheet.svelte:39-58` |
| « + Série bonus » (Button: seulement 1 px) | S10 | `PlanSheet.svelte:66` |
| Lignes de remplacement (alt-row), zones de douleur | S09 | `remplacer/+page.svelte:129-139,152-164` |
| Boutons Monter/Descendre/Retirer/Restaurer + poignée | S03 | `preparer/+page.svelte:170-236` |
| « Régénérer » | S03 | `preparer/+page.svelte:253-260` |
| Boutons Accepter / Garder / Choisir moi-même / Verrouiller | S14 | `WhySheet.svelte:218-249,276` |
| Lien « Journal du coach » (WhySheet, Progrès) | S14 S12 | `WhySheet.svelte:267-274`; `progres/+page.svelte:262` |
| Bouton Annuler/Rétablir du journal | S14 | `journal-coach/+page.svelte:66-73` |
| Entête Question (déplier) et « Voir en tableau » | S12 | `progres/Question.svelte:29-53` |
| Lignes de bibliothèque → fiche | S16 | `bibliotheque/+page.svelte:88-96` |
| Switch « Ne plus ajuster cet exercice » | S13 | `exercice/+page.svelte:141-147` (`SwitchRow` : seulement l'animation de la pastille) |
| Lignes de séance (développer) / Corriger / Supprimer | S17 | `historique/+page.svelte:123-165` |
| Segmented (thème, volume…), `details` des groupes, liens de réglages | S19 | `reglages/+page.svelte:147-216` |
| Exporter / Importer / Tout effacer / Confirmer | S19 | `reglages/+page.svelte:229-281,308-319` |
| Boutons de bilan « Reprendre la séance » | S11 | `bilan/+page.svelte:86-88` |
| Fermer une feuille (croix, scrim, Escape) | toutes feuilles | `Sheet.svelte:104-135` |
| Accepter / Refuser l'allègement | S02 | `aujourdhui/+page.svelte:141-154` |
| « Garder 3 / Oui passer à N » (fréquence) | S15 | `(tabs)/plan/+page.svelte:105-110` |
| Choix d'un mot clé « Retirer » (mots appris) | S20 | `test-voix/+page.svelte:291-299` |
| Pastilles de jours/durée (cartes sans haptique) — fill seulement | S01 S03 | `Chip.svelte` |
| Étapes ±, lock, `Remplacer`, `Passer l'exercice`, `Mode posé` du menu « Plus d'actions » | S04 | `SetInHand.svelte:228-234` |
| Boutons « Reprendre / Finir là » après absence (L-18) | — | `seance/+layout.svelte:75-79` |
| Pause (bouton d'en-tête) : feuille s'ouvre, pas d'haptique ni son | S04–S07 | `src/lib/ui/SessionHeader.svelte:30-36` |
| Reprendre l'app après >30 min: la feuille apparaît sans signal (pas de vibration) | S04–S07 | `controller.svelte.ts:399-406` |
| Boutons du menu feuille Pause (Reprendre, Voir la séance, Finir, Abandonner) | S26 | `PauseSheet.svelte:36-43` |
| Perte / retour de la voix (bandeaux L-12, L-13) | S05 S07P | `VoiceBanner.svelte:9-13` (animation `m-rise` seule, aucun son/haptique/phrase) |
| Passage en mode « posé » détecté automatiquement | S04→S05 | `live.svelte.ts:297-303` (transition visuelle seulement) |

## 3. Animations / retours définis mais jamais utilisés

| Élément | Où défini | Constat |
|---|---|---|
| Haptique `tap` (10 ms) | `haptics.ts:13`; `domain/device.ts:33` | aucun `pulse('tap')` |
| Haptique `record` | `haptics.ts:16` | jamais appelé (bilan sans vibration) |
| Haptique `slider` (8 ms) | `haptics.ts:18` | jamais appelé (curseur Préparer utilise `vibrate(8)` brut) |
| Haptique `hold_end` (20 ms) | `haptics.ts:19` | jamais appelé (son hold_end seul) |
| Haptique `refused` | `haptics.ts:20` | jamais appelé (« Garder avant », « Pas cette semaine » sans retour) |
| Son `record` | `sounds.ts:45-50`; `domain/device.ts:25` | jamais joué |
| Son `not_understood` | `sounds.ts:30-33` | jamais joué |
| `@keyframes m-flash-coach` + `.m-flash-coach` (M-11) | `motion.css:75-79,104-106` | jamais posé (valeur modifiée par l'utilisateur ne clignote pas) |
| `.m-fade` (M-12 onglets) | `motion.css:113-115` | classe jamais posée; seul `m-fade` en keyframe via fallback reduced-motion |
| `@keyframes m-strike` | `motion.css:90-93` | aucune classe ni usage (barrés de LoadingPanel = SVG statique) |
| `.m-pulse` (classe) | `motion.css:97-99` | non posée; `VoiceCounter` redéfinit l'animation sur `.pulse` |
| `VT_NAMES.set(n)` (`set-{n}`) | `motion.ts:4-8` | non référencé; `VT_NAMES.counter/timer/exerciseTitle` non utilisés non plus (les noms sont écrits en dur dans les `<style>`) |
| `durationToken()` | `motion.ts:15` | aucun appel hors tests |
| `m-scrim` en reduced-motion | `motion.css` | n'est pas dans la liste reduced (déjà un fondu, sans conséquence) |
| `Toast` : sortie animée | — | aucune animation de sortie (toast, feuille, bannière démontés sèchement) |

## 4. Incohérences notables de retour

- `navigator.vibrate` brut hors du module device: `HoldToConfirm.svelte:46-50` (20 ms par défaut) et `preparer/+page.svelte:34-37` (8 ms) ignorent `feedback.haptics`; `HoldToConfirm` double le pulse `validate` en série posée.
- Reduced-motion: `hand-out` (SetScreen.svelte:36-45), `veil` (seance/+layout.svelte:156), barre `drain` du Toast, `MicIndicator` `--d-1`, transitions de couleur de `body` ne sont pas neutralisés.
- Annuler un « passé » (exercice) ne produit ni son ni vibration, contrairement aux trois autres annulations.
- Annonce vocale (`say`) conditionnée à `voice.enabled` ET `nextSetAnnouncement === 'voice'`; `rest_tick` aussi; en option « Son seul » seul `rest_end` retentit.
- `hold_tick` joue même si la voix est coupée (réglage sons uniquement).
- La parole n'annonce jamais: record, fin de séance, fin d'isométrique, compte à rebours, erreurs, perte de voix.

## 5. Phrases parlées (verbatim)

Un seul `say()` dans l'app (`src/routes/seance/posee/live.svelte.ts:407`):

| Gabarit | Variables | Exemples réels |
|---|---|---|
| `` `Série ${cur.setIndex + 1} : ${amount}` `` | `amount` = `${p.holdS ?? 0} secondes` si isométrique, sinon `String(p.plannedReps ?? p.repsMax ?? '')` | « Série 3 : 14 » · « Série 2 : 30 secondes » |

Déclenchement: fin naturelle de repos (`restEndSignal` ≠ 0) si `voice.enabled` et `voice.nextSetAnnouncement === 'voice'` (`live.svelte.ts:395-407`). Pas de pluriel (« 1 secondes » possible si `holdS = 1`), pas de nom d'exercice, pas de charge, et ni l'unité « reps » ni « répétitions » n'est prononcée. Les pages `test-voix` et `dev/voix` créent un `createSpeaker()` uniquement pour couper le micro pendant la parole (aucun `say`).
Flashs textuels (non parlés) du pont vocal: `STOP · {reps}`, `ANNULE`, `GO`, `STOP` (`voice-bridge.ts:248-292`).
