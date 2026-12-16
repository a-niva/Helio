# Inventaire des textes visibles — Helio

Sources: `src/lib/ui/strings.fr.ts` (STR, fmt) + chaînes en dur dans `src/routes` et `src/lib` (hors tests, commentaires, logs, identifiants). Convention: `⍽` = espace insécable (U+00A0), `{x}` = variable, `↵` n'est pas utilisé. Types: titre, libellé, bouton, aide, vide, erreur, toast, parlé, aria, bandeau, statut, nav, indice.
Règles lexique déclarées (`strings.fr.ts:4-20`): ≤ 8 mots en séance, ≤ 20 ailleurs; mots interdits: « tu as manqué », « tu n'as pas », dommage, oups, erreur, raté, échec, PDC, RIR, « ! ».
Les noms/consignes d'exercices viennent de `src/lib/catalog/exercises.ts` (tutoiement, impératif, ex. « Corps aligné des genoux à la tête, poitrine près du sol. ») : non listés un par un.

## 0. STR (L-01 … L-30) — source de vérité et usage réel

| ID | Texte exact | Fichier:ligne (def) | Utilisé par | Type |
|---|---|---|---|---|
| L-01 | `Compte à voix haute⍽?` | strings.fr.ts:22 | S24 `MicPreprompt.svelte:23,27` | titre |
| L-02 | `Pose le téléphone, compte tes reps, dis «⍽stop⍽». Helio note tout seul.` | :23 | S24 `MicPreprompt.svelte:28` | aide |
| L-03.accept | `Activer le micro` | :25 | S24 `:44` | bouton |
| L-03.later | `Plus tard, au doigt` | :26 | S24 `:47` | bouton |
| L-04 | `Micro refusé. Tout reste possible au doigt. Réactiver⍽: Réglages › Voix.` | :28 | S24 `:24` | erreur |
| L-05 | `Compte à voix haute, puis dis «⍽stop⍽».` | :29 | S05 `SetPosed.svelte:116` | aide |
| L-06 | `Maintiens l'écran pour valider` | :30 | S05 `SetPosed.svelte:121` | aide |
| L-07 | `STOP · {reps}` | :31 | S22 flash `voice-bridge.ts:248` | statut |
| L-08.text | `Série {set} · {reps}⍽reps` | :33 | toast `controller.svelte.ts:1021` | toast |
| L-08.action | `Annuler` | :34 | NON utilisé (le toast prend `actionLabel='Annuler'` par défaut, `Toast.svelte:4`) | bouton |
| L-09 | `Pas {reps}⍽? Dis «⍽non⍽» et le bon nombre.` | :36 | S07P `RestPosed.svelte:47` | aide |
| L-10 | `Dis «⍽go⍽» ou maintiens pour enchaîner` | :37 | S07P `RestPosed.svelte:52` | aide |
| L-11 | `Il t'en restait combien⍽?` | :38 | S07 `RestScreen.svelte:95`, S23 `TransitionScreen.svelte:75` | libellé |
| L-12 | `Voix coupée⍽: pas de réseau. Maintiens l'écran pour valider.` | :39 | S05/S07P `VoiceBanner.svelte:10` | bandeau |
| L-13 | `Voix revenue.` | :40 | `VoiceBanner.svelte:12` | bandeau |
| L-14.next | `Ensuite⍽: {exercise}` | :42 | NON utilisé (l'écran écrit `Ensuite` en dur) | libellé |
| L-14.take | `Prends⍽: {equipment}` | :43 | S23 `TransitionScreen.svelte:54` | libellé |
| L-15.change | `{from} → {to}⍽kg⍽: ajoute {delta}⍽kg de chaque côté` | :46 | S08 `LoadingPanel.svelte:22` | aide |
| L-15.remove | `{from} → {to}⍽kg⍽: retire {delta}⍽kg de chaque côté` | :47 | idem | aide |
| L-15.none | `Rien à changer` | :48 | `LoadingPanel.svelte:27` | aide |
| L-16.title | `En pause` | :51 | S26 `PauseSheet.svelte:30-31` | titre |
| L-16.resume | `Reprendre` | :52 | `PauseSheet.svelte:37` | bouton |
| L-16.plan | `Voir la séance` | :53 | `:39` | bouton |
| L-16.finish | `Finir maintenant` | :54 | `:40` | bouton |
| L-16.abandon | `Abandonner` | :55 | `:42` | bouton |
| L-17.text | `Séance abandonnée` | :58 | toast `controller.svelte.ts:753` | toast |
| L-17.action | `Annuler` | :59 | NON utilisé (défaut Toast) | bouton |
| L-18.text | `Tu étais en pleine séance. On reprend⍽?` | :62 | feuille `seance/+layout.svelte:70,73` | titre |
| L-18.resume | `Reprendre` | :63 | `:76` | bouton |
| L-18.finish | `Finir là` | :64 | `:79` | bouton |
| L-19.text | `{load}⍽kg, c'est ton max. Nouveau matériel⍽?` | :67 | indice Stepper charge `LoadStepper.svelte:47` | indice |
| L-19.link | `Mon matériel` | :68 | `LoadStepper.svelte:75` | bouton |
| L-20.left / right / switch | `CÔTÉ GAUCHE` / `CÔTÉ DROIT` / `Change de côté` | :71-73 | S04 `SetInHand.svelte:100,209`; S06 `HoldScreen.svelte:20,49,58`; S05 `SetPosed.svelte:26,81`; `SideSwitch.svelte:14,17` | libellé |
| L-21.tempo | `Descente en {s}⍽s` | :76 | `session/view.ts:64` | libellé |
| L-21.pause | `Pause {s}⍽s en bas` | :77 | `session/view.ts:65` | libellé |
| L-22.question | `Comment c'était⍽?` | :80 | S11 `bilan:92-93` | libellé |
| L-22.easy / ok / hard | `Facile` / `Correct` / `Dur` | :81-83 | `bilan:29-31` | bouton |
| L-22.skip | `Finir sans noter` | :84 | `bilan:111` | bouton |
| L-23 | `{muscle}⍽: encore en récupération, prêt {day}.` | :86 | S02 `today.ts:339` | aide |
| L-24.text | `Jour de récupération. Prochaine séance {day}.` | :88 | `today.ts:365` | aide |
| L-24.action | `M'entraîner quand même` | :89 | `aujourdhui:219` | bouton |
| L-25 | `Reprendre — {exercise}, série {set}/{total}` | :91 | S02 `today.ts:297` | bouton |
| L-26.title / body / action | `Ton plan est prêt` / `{n} séances par semaine, {min}⍽min, avec ton matériel.` / `C'est parti` | :93-95 | S25 `onboarding/plan:38,40,76` | titre/aide/bouton |
| L-27.good / learned / hard | `Fluide.` / `Bien. 1 mot appris⍽: «⍽{word}⍽» = {n}.` / `Difficile ici. Rapproche le téléphone ou baisse la musique.` | :98-100 | S20 `test-voix:61-67` | statut |
| L-28.text / action | `Retiré pour tenir en {min}⍽min` / `Remettre` | :103-104 | S03 `preparer:167,176` | aide/bouton |
| L-29.question / effect | `Où as-tu mal⍽?` / `{zone}⍽: exercices allégés pendant 2 semaines.` | :107-108 | S09 `remplacer:126,143` | libellé/aide |
| L-30.text / action | `Espace presque plein. Exporte tes données pour ne rien perdre.` / `Exporter` | :111-112 | NON utilisé (aucun appelant) | bandeau |

## 1. Hors écrans (coquille, PWA)

| Texte | Où | Type |
|---|---|---|
| `HELIO` (écran de démarrage) | `src/routes/+page.svelte:19` | titre |
| `Nouvelle version prête.` / `Mettre à jour` | `pwa/logic.ts:19-20` (bandeau `PwaUpdate.svelte:51-57`) | bandeau/bouton |
| `Onglets` | `(tabs)/+layout.svelte:22` | aria |
| `Aujourd'hui` / `Progrès` / `Plan` (onglets) | `(tabs)/+layout.svelte:12,15,16` | nav |
| `Retour` | `settings/TopBar.svelte:10` | aria |
| `Fermer` | `ui/Sheet.svelte:131` | aria |
| `Pause` / `Reprendre` (bouton d'en-tête de séance) | `ui/SessionHeader.svelte:32` | aria |
| `Pourquoi ?` (défaut de `CoachValue`) | `ui/CoachValue.svelte:6` | aria |
| `<title>` : `Helio — séance` `:38`, `Helio — remplacer`, `Helio — aujourd'hui`, `Helio — préparer`, `Helio — plan`, `Helio — progrès`, `Helio — bibliothèque`, `Helio — historique`, `Helio — mon matériel`, `Helio — réglages`, `Helio — test de la voix`, `Helio — reprise`, `Helio — ton plan`, `Helio — bienvenue`, `Helio — journal du coach`, `Helio — {nom exo}` / `Helio — exercice` | chaque `+page.svelte` (`<svelte:head>`) | titre |
| `Démarrer la séance` / `Séance` (raccourci d'icône) | `static/manifest.webmanifest:27-28` | nav |

## 2. S01 Onboarding — `/onboarding`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Étape {n} sur 4` + ` · matériel` (étape 3) | `onboarding/+page.svelte:93` | libellé |
| `Passer` | `:95` | bouton |
| `Tu veux surtout…` | `:104` | titre |
| `Gagner en force` / `Peu de reps, charges lourdes` | `settings/onboarding.ts:34` | bouton/aide |
| `Prendre du muscle` / `8 à 15 reps, volume régulier` | `onboarding.ts:35` | idem |
| `Être en forme` / `Séances variées, plus de reps` | `onboarding.ts:36` | idem |
| `Tu t'entraînes depuis…` | `:119` | titre |
| `Moins d'un an` / `Helio démarre prudemment` | `onboarding.ts:40` | bouton/aide |
| `1 à 3 ans` · `Plus de 3 ans` | `onboarding.ts:41-42` | bouton |
| `Qu'as-tu chez toi⍽?` | `:134` | titre |
| `Helio ne te proposera que ce que tu peux faire.` | `:135` | aide |
| `{n} exercice(s) faisable(s) avec ce matériel` (`exercices faisables` / `exercice faisable`) | `:139` | statut |
| `Continuer` | `:184` | bouton |
| `Rien de tout ça : poids du corps` (espaces normales, pas insécables) | `:188` | bouton |
| `Ton rythme` / `Jours habituels` / `Durée d'une séance` | `:142,143,158` | titre/libellé |
| Jours: `L M M J V S D` (aria: `lundi`…`dimanche`) | `onboarding.ts:11-20`; `:149-154` | bouton/aria |
| `{m}⍽min` (20 / 30 / 45 / 60) | `:167` | bouton |
| `Helio ajuste ensuite à ce que tu fais vraiment.` | `:171` | aide |
| Éditeur de matériel: `Haltères` `Banc` `Barre de traction` `Élastiques` `Kettlebell` `Barre et disques` `Gilet lesté` (`:192-237`), `Type d'haltères` `Réglables` `Fixes` (`:72-77`), `Minimum` `Maximum` `Pas` (`:85,98,111`), `Inclinable` (`:149`), niveaux `Légère` `Moyenne` `Forte` (`equipment-draft.ts:26-28`), formats `{n}⍽kg` (`EquipmentEditor.svelte:31`) | `settings/EquipmentEditor.svelte` | libellé/bouton |

## 3. S25 Ton plan — `/onboarding/plan`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `C'est prêt` | `onboarding/plan/+page.svelte:37` | libellé |
| `Ton plan est prêt` (L-26) · `{n} séances par semaine, {min}⍽min, avec ton matériel.` | `:38,40` | titre/aide |
| `Ta semaine type` | `:46` | libellé |
| `Pris en compte` | `:59` | libellé |
| `Poids du corps` ou `haltères 2 à 24⍽kg, banc, barre de traction, élastiques, kettlebell, barre et disques, gilet lesté` (liste concaténée) | `equipment-draft.ts:169-195` | statut |
| `Première séance prudente : Helio apprend tes charges` | `:66` | aide |
| `Charges ajustées après ta première séance` | `settings/plan-view.ts:28` | aide |
| `C'est parti` (L-26) / `Modifier` | `:76,83` | bouton |
| Noms de séance: `Full body A` / `Full body B` | `coach/decisions/plan.ts:561`; `settings/plan-view.ts:15-21` | libellé |

## 4. S02 Aujourd'hui — `/aujourdhui`

| Texte | Fichier:ligne | Type |
|---|---|---|
| Date `Lun. 12 janv.` (3 lettres + point) | `today/today.ts:152` | libellé |
| `{done} / {target} séances` | `aujourdhui:96` | statut |
| `{n} semaine(s) au rythme` | `engagement/rhythm.ts:111` | statut |
| `Semaine en cours` | `:103` | aria |
| `{L}, séance faite` / `, prévu` / `, aujourd'hui` | `:110` | aria |
| `Menu` | `:119,253` | aria |
| `Ta semaine dernière` (titre récap) | `engagement/recap.ts:29` | libellé |
| Récap: `{n}⍽séance(s) · {n}⍽record(s) ({exo}, {valeur} +n).` ; `Semaine d’allègement : volume réduit.` | `recap.ts:95-111` | aide |
| `Semaine d’allègement proposée : −40⍽% de volume, réserve +2.` (apostrophe typographique) | `:138` | bandeau |
| `Accepter` / `Pas cette semaine` | `:146,153` | bouton |
| `Jour de récupération` (+ L-24 texte, + phrase de récupération) | `:161` | titre |
| `Séance en cours` / `Séance proposée` · `~{n}⍽min` | `:168` | libellé |
| Récup: `Tous tes muscles sont récupérés.` ; L-23 ; légende `prêt` `récupère` `fatigué` | `today.ts:336`; `:178-180` | aide |
| `Récupération : {muscles} en cours` / `Récupération : tout est prêt` | `RecoveryFigure.svelte:41` | aria |
| Note du coach = texte brut de la suggestion (`view.note.text`, gabarits `explain/templates.ts`) | `:202`; `today.ts:279-285` | aide |
| `Reprendre la séance` / `Reprendre — {exo}, série n/m` (L-25) | `today.ts:292,297` | bouton |
| `Finir cette séance` | `:215` | bouton |
| `M'entraîner quand même` (L-24) | `:219` | bouton |
| `Ta forme aujourd'hui · facultatif` | `:222` | libellé |
| `En forme` / `Normal` / `Fatigué` ; aria `Forme du jour` | `:56-58,223` | bouton |
| `Préparer` (lien) / `Démarrer` | `:236,237` | bouton |
| `Valeur reprise de ta dernière séance.` | `:250` | aide |
| Menu: `Réglages` `Mon matériel` `Test de la voix` `Historique` | `:81-84` | nav |

## 5. S03 Préparer — `/preparer`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Préparer` | `:112` | titre |
| `Temps disponible` + `{min} min` (espace normale avant min) ; aria `{n} minutes, de 15 à 90` | `:116-117,133` | libellé |
| Pastilles `20` `30` `45` `60` (sans unité) | `:120-123` | bouton |
| `Durée estimée⍽: ~{n}⍽min · {k} exercice(s)` | `:138-139` | statut |
| `Ordre · glisser pour changer` | `:142` | libellé |
| `Retiré pour tenir en {min}⍽min` / `Remettre` (L-28) | `:167,176` | aide/bouton |
| aria `Déplacer {nom}` · `Monter {nom}` · `Descendre {nom}` · `Retirer {nom}` ; boutons `Monter` `Descendre` `Retirer` | `:182,211,221,230,215,225,234` | aria/bouton |
| `Vérifications` + messages du coach (`✓ …` / `! …`, préfixe retiré) ex. `~35 min : volume de la semaine atteint`, `Muscles ciblés récupérés`, `Séance de calibration : ta réserve te sera demandée`, `Prudence (genou) : charges réduites sur 2 exercices`, `Zone genou signalée 3 fois en 30 jours : pense à consulter un professionnel`, `Fatigué : une série en moins par exercice, réserve +1` | `:242`; `coach/decisions/plan.ts:518-549` | aide |
| `Régénérer` / `Séance libre` + `bientôt` (bouton désactivé) | `:259,262` | bouton/placeholder |
| `Démarrer` | `:268` | bouton |

## 6. S04 Série — en main (`/seance`, phase `set`)

| Texte | Fichier:ligne | Type |
|---|---|---|
| `{nom exercice}` | `SetInHand.svelte:122` | titre |
| `Série {i}/{n} · {a–b}⍽reps · réserve {x}` (`&nbsp;reps`, « réserve » en minuscule) | `:124-127` | libellé |
| `Descente en {s}⍽s · Pause {s}⍽s en bas` (L-21) | `view.ts:62-66` | libellé |
| `CÔTÉ GAUCHE` / `CÔTÉ DROIT` ; `Gauche : {n}` | `:142,145` | libellé |
| `Charge` + ` · par haltère` / ` · 1 haltère` / ` · total` | `:154,66-70` | libellé |
| `Répétitions` (+ aria `Moins une répétition` / `Plus une répétition`) | `:169,177-178` | libellé/aria |
| `Moins de charge` / `Plus de charge` ; unité `kg` | `LoadStepper.svelte:68-72` | aria |
| `Dernière fois · {jour} {résultat}` | `view.ts:58` | aide |
| `Chargement` (+ badge `+2⍽kg` / `−2⍽kg`) | `:195,98` | bouton |
| `Plus d'actions` | `:201,228` | aria |
| `Série faite` | `:213` | bouton |
| Menu: `Mode posé` · `Remplacer` · `Passer l'exercice` | `:230-232` | bouton |
| `C'est ce que tu as fait la dernière fois.` / `Valeur choisie par toi.` | `:43-44` | aide (S14) |
| Toast: `Série {n} · {reps}⍽reps` (L-08) ; isométrique `Série {n} · {t}⍽s` ; `{exo} passé` ; `Séance terminée` | `controller.svelte.ts:1017-1021,612,772` | toast |
| `Annuler` (toast) | `Toast.svelte:4` | bouton |
| Feuille corrections: `Corriger la série` (aria) · `Corriger · {exo} · série {n}` · `Trop tard pour corriger cette série.` · `Durée` · `Répétitions` · `Répétitions corrigées` · `Charge` | `CorrectionSheet.svelte:19,22,25,29,46,48` | titre/libellé |
| `Haltère : {texte}` (aria du schéma) | `LoadingPanel.svelte:34` | aria |
| Chargement: `Rien à changer` · `Poids du corps.` · `Prends l'élastique {niveau}` · `Prépare {n}⍽kg` · `{a} → {b}⍽kg` · `Prends {n}⍽kg` · `un haltère dans chaque main` · `Prends l'haltère de {n}⍽kg.` · `{signe} {n} × {kg} kg + … de chaque côté` | `session/loading.ts:52-102` | aide |

## 7. S05 / S22 / S24 — posé, voix, pré-permission

| Texte | Fichier:ligne | Type |
|---|---|---|
| `{nom} · CÔTÉ …` ; `{i}/{n}` | `SetPosed.svelte:72-76` | libellé |
| `Valider la série` (aria du maintien) / `Maintiens pour valider` (défaut) | `SetPosed.svelte:63`; `HoldToConfirm.svelte:7` | aria |
| `Moins une répétition` / `Plus une répétition` ; `cible {a–b}` | `:99,109,104` | aria/libellé |
| `Répétitions dans la fourchette` ; `{n} reps, fourchette {a} à {b}` | `RangeGauge.svelte:7,30` | aria |
| `{n} répétitions` / `… prévues` | `VoiceCounter.svelte:33` | aria |
| MicIndicator: `Micro coupé` / `À l'écoute` / `Voix coupée` ; court `COUPÉ` / `ÉCOUTE` / `VOIX COUPÉE` | `MicIndicator.svelte:21-34` | statut |
| Flashs: `STOP · {n}` `ANNULE` `GO` `STOP` | `voice-bridge.ts:248-292` | statut |
| `En main` (bouton) | `VoiceFooter.svelte:20` | bouton |
| S24: `Avant ta première série` · L-01 · L-02 · `«⍽un, deux, trois…⍽»` · `STOP · 3` · `Le micro ne sert que pendant tes séances. Rien n'est enregistré.` · L-03 · `Continuer` | `MicPreprompt.svelte:26-47` | libellé/bouton |
| Veille de l'écran (aucun texte) | `SetPosed.svelte:124` | — |

## 8. S06 Isométrique

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Série {i}/{n}` · `{consigne exo} · cible {n}⍽s` | `HoldScreen.svelte:45,52` | libellé |
| `Dis «⍽stop⍽» ou maintiens pour arrêter` / `… pour annuler` / `Dis «⍽go⍽» ou maintiens pour lancer` | `:24-27` | aide |
| aria: `Arrêter le chrono` / `Annuler` / `Lancer le chrono` ; `Change de côté` | `:57-63` | aria |
| `prépare-toi` | `:71` | libellé |
| `Progression vers la cible` ; `0 s` ; `cible {n} s` (espaces normales) ; `Cible atteinte` ; `dernière fois` | `HoldTimer.svelte:18,23,24,25` | aria/libellé |

## 9. S07 / S07P / S08 / S23 — Repos, chargement, transition

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Série {n} · {reps}⍽reps` / `{t}⍽s` (valeur de correction) ; aria `Moins une seconde` `Plus une seconde` `Moins une répétition` `Plus une répétition` | `RestScreen.svelte:55-74` | libellé/aria |
| `Repos` (aria anneau) ; `{m:ss} restant sur {m:ss}` ; `sur {m:ss} · {note}` | `RestRing.svelte:8,28-36` | aria/libellé |
| `Ensuite · série {n}⍽: {valeur}` + ` par côté` | `RestScreen.svelte:88-90` | libellé |
| `Il t'en restait combien⍽?` · `· facultatif` (L-11) | `:95` | libellé |
| Pastilles réserve (aria `Réserve {texte}`) | `RirPills.svelte:7,35` | aria |
| `Chargement · série {n}` | `:108` | libellé |
| `−15⍽s` / `+30⍽s` / `Passer` | `:124,127,131` | bouton |
| S07P: `{nom}` · `série {n}/{total}` · `Ensuite · {valeur}` · `Passer le repos` (aria) | `RestPosed.svelte:35-43,26` | libellé |
| S23: `Repos · exercice suivant` · `Ensuite` · `Prends⍽: {matériel}` (`2 haltères`, `1 haltère`, `1 kettlebell`, `barre`, `élastique`, `banc`, `barre de traction`) · `Cible` · `Haltère` (titre de section, même quand c'est un élastique) · `+30⍽s` · `Passer` | `TransitionScreen.svelte:44-92`; `view.ts:70-90` | libellé |

## 10. S26 Pause, S10 Plan de séance, feuille « reprise après absence » (L-18, sans S-id)

| Texte | Fichier:ligne | Type |
|---|---|---|
| `En pause` / `{exo} · série n/m · {m:ss}` / `Reprendre` / `Voir la séance` / `Finir maintenant` / `Abandonner` | `PauseSheet.svelte:11-42` | libellé/bouton |
| `La séance` (titre) · `Fait` `En cours` `À venir` `Passé` · `Y aller` · `Passer` · `Reprendre` · aria `Passer {nom}` `Reprendre {nom}` · `+ Série bonus` | `PlanSheet.svelte:14-25,39-66` | titre/bouton |
| `Série {n}/{t} · {résultat}` ; `{t} × {a–b}` ; `{t}⍽s` (détail de ligne) | `session/view.ts:138-152` | libellé |
| L-18 `Tu étais en pleine séance. On reprend⍽?` / `Reprendre` / `Finir là` | `seance/+layout.svelte:70-79` | titre/bouton |

## 11. S09 Remplacer — `/seance/remplacer`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Remplacer` (titre) ; `{nom}` | `:105,107` | titre |
| `Pourquoi ? · facultatif` / aria `Pourquoi ?` | `:109-110` | libellé |
| Motifs: `Pas le matériel` `Douleur` `Pas envie` `Trop dur` | `coach-view/swap.ts:18-21` | bouton |
| `Où as-tu mal⍽?` (L-29) ; zones `Cou` `Épaule` `Coude` `Poignet` `Haut du dos` `Bas du dos` `Hanche` `Genou` `Cheville` ; `{zone}⍽: exercices allégés pendant 2 semaines.` | `swap.ts:25-34`; `:126,143` | libellé |
| `Faisables avec ton matériel` | `:149` | libellé |
| Raison: `{Muscle}, même mouvement, faisable avec ton matériel.` / `…même schéma ({famille})…` / `schéma voisin` / `prudence : {zone} signalé` | `coach/decisions/swap.ts:75-85` | aide |
| `Rien de faisable avec ton matériel pour l'instant.` | `:166` | vide |
| `Reporter en fin` / `Passer` | `:172,174` | bouton |

## 12. S11 Bilan — `/seance/bilan`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Séance terminée · {mardi 16 déc.}` (`toLocaleDateString` weekday long, day, month short) | `bilan:52,19-25` | libellé |
| `{nom séance}` | `:53` | titre |
| KPI `min` · `séries` · `record` / `records` | `:58,62,66` | libellé |
| `Volume : {n}⍽kg` (`toLocaleString('fr-FR')` → espace fine insécable pour les milliers) | `:71` | libellé |
| Tampon `Record` (défaut `RecordStamp`) | `RecordStamp.svelte:2` | libellé |
| `{exo} : {texte}` · `avant⍽: {résultat}` | `:79-80`; `view.ts:227` | libellé |
| `Reprendre la séance` | `:87` | bouton |
| `Comment c'était⍽?` `Facile` `Correct` `Dur` `Finir sans noter` (L-22) | `:92-111` | libellé/bouton |

## 13. S12 Progrès — `/progres`

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Progrès` | `:77` | titre |
| `Aucun progrès à afficher pour le moment` (sr) / `Tes progrès apparaîtront ici après quelques séances.` | `:81-82` | vide |
| Questions: `Est-ce que je progresse⍽?` `Suis-je équilibré⍽?` `Suis-je régulier⍽?` `Le coach a-t-il raison⍽?` | `:88,140,194,234` | titre |
| Réponses par défaut `Choisis un exercice.` ; `Reviens après ta première semaine complète.` ; `Tes semaines apparaîtront ici.` ; `Pas encore assez de suggestions pour répondre.` ; `{n}⍽% de ses suggestions gardées telles quelles.` ; `Tous les muscles sont dans la cible.` ; `{Muscle} sous la cible {n}⍽semaine(s) sur {m}…` ; `{n}⍽séances ces 4⍽dernières semaines.` | `progress/*.ts` | aide |
| `{exo}⍽: stable à {n}⍽kg depuis {durée}.` / `… {a} → {b}⍽kg en {durée}.` | `progress/series.ts:57-67` | aide |
| `Tendance en hausse|stable|en légère baisse, +x⍽% par semaine · confiance n⍽sur⍽5` | `:130-131,60` | aide |
| Tableaux: `Date` `Intervalle` `Record` `Muscle` `Cible` `Semaine` `Séances` `État` `Suggestions` `Nombre` ; états `au rythme` `séances partielles` `pause` ; `Gardées` `Modifiées` `Refusées` | `:112,152-154,201,244,61,64-66` | libellé |
| `Séries par semaine, de la plus ancienne à la dernière. Case pleine : cible atteinte (6 à 10 séries pour les grands muscles).` | `:184-185` | aide |
| Légende: `au rythme` `en partie` `pause` ; `Semaine du {date}` ; `{n} sur {cible}` | `:224-226,62,176` | libellé |
| `Voir en tableau` / `Voir le graphique` | `Question.svelte:52` | bouton |
| `Pas encore de semaine complète` · `Aucune suggestion pour le moment` (sr) | `:147,241` | vide |
| `Journal du coach` · `Historique` · `Bibliothèque` (liens) ; aria `Plus` | `:263,69-70,270` | nav |

## 14. S15 Plan, S16 Bibliothèque, S13 Fiche exercice, S17 Historique

| Texte | Fichier:ligne | Type |
|---|---|---|
| S15 `Plan` (titre) · `Cycle en cours` · `Semaine d'allègement` / `Semaine {n} sur {t}, puis allègement` · `S1` / `allègement` · `Tu t'entraînes plutôt {n}⍽fois par semaine.` · `On passe à {n}⍽séances⍽?` · `Oui, passer à {n}` / `Garder {n}` · `Semaine type` · `{n}⍽exercices · ~{m}⍽min` · `Objectif de la semaine` · `Séances par semaine` · `Bibliothèque d'exercices` | `(tabs)/plan/+page.svelte:82-136` | libellé/bouton |
| S16 `Bibliothèque` · `Chercher un exercice` (placeholder + aria) · `Filtres` · `Faisable chez moi` · muscles (`Pectoraux` `Dos` `Épaules` `Biceps` `Triceps` `Cuisses` `Fessiers et ischios` `Abdos`) · `{n}⍽exercice(s)` · `Aucun exercice` (sr) · `Aucun exercice ne correspond. Essaie un autre filtre.` · `Chargé` `Poids du corps` `Isométrique` + ` · unilatéral` | `bibliotheque:42-84`; `coach/zones.ts:65-74`; `progress/library.ts:5-33` | libellé/vide |
| S13 `Exercice` / nom · `Exercice introuvable` · `Cet exercice n'est pas dans la bibliothèque.` · `{Muscle} (secondaire)` · `{Mode} · {matériel}` (`Aucun (poids du corps)`, `Haltères`, `Lest`, `Tapis`…) · `Meilleure série` · `Séances` · `Barreau actuel` (`Charge` `Reps` `Tempo` `Pause` `Variante` `Un côté`) · `Consigne` · `Dernières séances` · `Aucune séance pour cet exercice` (sr) · `Tes séances de cet exercice apparaîtront ici.` · `◆ record` · `Réglages du coach` · `Ne plus ajuster cet exercice` · `Helio garde tes valeurs⍽: ni hausse ni baisse proposée.` | `exercice/+page.svelte:71-143`; `progress/library.ts` | titre/libellé/vide |
| S17 `Historique` · `Aucune séance pour le moment` (sr) · `Tes séances apparaîtront ici.` · mois (`Décembre` / `Décembre 2025`) · `{jour court} · {n}⍽min · {n}⍽série(s)` · `◆ {n}⍽record(s)` · `◆ record` · `Corriger` · `Supprimer cette séance` · `Corriger les séries` · `Série {n}` + `· corrigée` · aria `Durée, série n` / `Reps, série n` · `Enregistrer` · toast `Séance supprimée` | `historique/+page.svelte:112-198` | libellé/toast |

## 15. S14 Pourquoi ? / Journal du coach

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Pourquoi ?` (titre + aria) | `WhySheet.svelte:140` | titre |
| `avant : {valeur}` · `Progression` · `Données utilisées` · `Confiance` · aria `Confiance : n sur 5` · `n/5` | `:146,151,167,177,181,188` | libellé |
| `Accepter` · `Garder {valeur}` · `Choisir moi-même` · `Valider` | `:233,241,247,223` | bouton |
| `Répétitions` `Durée` `Séries` `Repos` `Valeur` (libellé du stepper) ; `Charge`, `kg` | `:103-105,196` | libellé |
| `Accepté.` / `Modifié par toi.` / `Ancienne valeur gardée.` | `:253-257` | statut |
| `Journal du coach` · `Rétablir les ajustements` / `Ne plus ajuster cet exercice` | `:273,277` | nav/bouton |
| Raisons: ~50 gabarits `coach/explain/templates.ts` (ex. `Force estimée en hausse : {to} tient {reps} reps avec {pct} % de chances. On passe de {from} à {to}.`) ; repli `Valeur proposée d’après ton historique.` | `templates.ts:5-88` | aide |
| Journal: titre `Journal du coach` · `Journal vide` (sr) · `Les propositions du coach apparaîtront ici.` · date `16 déc., 14:05` · statuts `Proposé` `Accepté` `Modifié par toi` `Ancienne valeur gardée` `Ne plus ajuster` `Ajustements rétablis` · détails `avant {x}`, `choisi {x}` · boutons `Garder avant` `Accepter` `Rétablir` `Ne plus ajuster` · champs `Charge Répétitions Durée Séries Repos Tempo Variante Allègement Fréquence` | `journal-coach/+page.svelte:48-72`; `coach-view/journal-view.ts:24-41,78-122` | libellé/bouton |

## 16. S19 Réglages, S18 Mon matériel, S20 Test de la voix, S21 Reprise

| Texte | Fichier:ligne | Type |
|---|---|---|
| S19 `Réglages` ; groupes `Affichage` `Voix` `Sons et vibrations` `Séance` `Coach` `Engagement` `Données` | `reglages:145`; `definitions.ts:64,98,135,153,199,256,272` | titre |
| Affichage: `Thème` (`Sombre` `Clair` `Système`) · `Taille du compteur` (`Grande` `Énorme`) · `Main dominante` (`Gauche` `Droite`) · `Unité` (`kg` `lb`) | `definitions.ts:66-91`; `reglages:31-35` | libellé |
| Voix: `Compter à la voix` · `Moteur` (`Vosk (hors ligne)` `Navigateur`) · `Consigne de comptage` (`Chaque rep` `Total seulement`) · `Annonce de la série suivante` (`Voix` `Son seul` `Rien`) · `Test de la voix` + `Aucun mot appris`/`1 mot appris`/`{n} mots appris` · `Journal vocal` + `200 derniers événements` | `definitions.ts:100-130`; `reglages:207-211` | libellé |
| Sons: `Sons` · `Volume` (`Faible` `Moyen` `Fort`) · `Vibrations` | `definitions.ts:137-148` | libellé |
| Séance: `Repos` (`Appris` `Durée fixe`) · `Durée du repos` (`s`) · `Enchaîner après le repos` · `Bascule posé / en main automatique` · `Décompte isométrique` (`3 s` `5 s` `Aucun`) · `Affichage des charges` (`Par haltère` `Total`) | `definitions.ts:158-192` | libellé |
| Coach: `Autonomie` (`Carnet` `Coach` `Pilote`) · `Progression` (`Prudente` `Standard` `Ambitieuse`) · `Stratégie de charge` (`Fixe` `Variable`) · `Demander la réserve` (`Toujours` `Exercices chargés` `Jamais`) · `Allègements` (`Automatiques` `Proposés` `Jamais`) · `Journal du coach` · `Mon matériel` | `definitions.ts:204-251` | libellé |
| Engagement: `Objectif hebdomadaire` (`séances`) · `Rappels` | `definitions.ts:261-267` | libellé |
| Données: `Pas de sauvegarde récente. Exporte tes données pour ne rien perdre.` + `Exporter` · `Exporter mes données` · `Jamais exporté` / `Dernier export : {16 décembre 2026}` · `Exporter le journal vocal` / `Pour régler la voix (recette sur téléphone)` · `Importer une sauvegarde` · `Tout effacer` / `Annulable pendant 10 s` | `reglages:225-281` | libellé |
| Messages: `Sauvegarde partagée.` `Sauvegarde téléchargée.` `Journal vocal exporté ({n} événements).` `Données restaurées.` `La restauration a échoué. Tes données actuelles sont conservées.` `Données remises.` `Données effacées` | `reglages:83-84,96,122-124,138,326` | toast/erreur |
| Feuilles: `Restaurer ?` · `Restaurer une sauvegarde` · `{n} événements, {n} séance(s), du {date} au {date}.` · `Cela remplace tout ce qui est enregistré sur cet appareil.` · `Restaurer` · `Garder mes données` · `Tout effacer ?` · `Toutes tes séances et tes réglages seront supprimés de cet appareil.` · `Tu pourras annuler pendant 10 secondes.` · `Tout effacer` | `reglages:297-319` | titre/aide |
| Erreurs d'import: `Impossible de lire ce fichier.` `Ce fichier n’est pas une sauvegarde Helio lisible.` `Ce fichier n’est pas une sauvegarde Helio.` `Ce fichier est abîmé.` `Ce fichier est abîmé : des données sont invalides.` `Ce fichier est incomplet : le nombre d’événements ne correspond pas.` `Cette sauvegarde vient d’une version plus récente de Helio. Mets l’app à jour.` `Ce fichier est vide : aucune séance à restaurer. Tes données actuelles sont conservées.` | `backup/read.ts:15-41`; `settings/data.ts:14-15` | erreur |
| S18 `Mon matériel` · `{n} exercice(s) faisable(s)` · `Chaque changement met à jour les propositions de Helio tout de suite.` | `materiel:62,67,76` | titre/aide |
| S20 `Test de la voix` · `Pose le téléphone là où tu le mets d'habitude` · `Puis compte de 1 à 20 à ton rythme, et dis «⍽stop⍽». 30 secondes suffisent.` · `Téléchargement du modèle… {n}⍽%` · `Le modèle de voix hors ligne n'est pas encore sur ce téléphone.` · `Télécharger le modèle` · `Commencer` · `Compte jusqu'à 20` · `Arrêter` · verdicts L-27 · `Encadré : comblé par le compteur.` · `Reconnus {n} / 20` · `Délai voix → écran {n} ms` · `Détails techniques` · `{n} relance(s) du micro · {moteur}` · `Mots appris` · `«⍽{mot}⍽» → {n}` · `accepté seulement quand {n} est attendu` · `Retirer` · `Aucun mot appris pour l'instant.` · `Mots-clés` · `Dis « stop »` `Dis « go »` `Dis « annule »` · `Les trois mots-clés sont bien reconnus.` · `Refaire` · `Tester «⍽stop⍽», «⍽go⍽»` · `Terminer` · `La voix est coupée{ : pas de réseau}. Elle revient toute seule.` · `La voix ne peut pas écouter ici. Télécharge le modèle hors ligne ou ouvre Helio dans un navigateur compatible. Tout reste possible au doigt.` · `Nombres entendus, de 1 à 20` · `Vosk, hors ligne` `Web Speech, en ligne` `moteur simulé` | `test-voix/+page.svelte:32-365` | titre/aide |
| S21 `Content de te revoir.` · `On reprend à environ 90 % pour que tes articulations suivent. Deux séances et tu retrouves tes charges.` · `Séance de reprise · ~{min} min` · `On y va` · `Reprendre là où j'en étais` | `engagement/texts.ts:4-8`; `reprise:43-65` | titre/aide/bouton |

## 17. Écrans développeur / démo (atteignables par URL)

| Texte | Fichier:ligne | Type |
|---|---|---|
| `Aucune séance en cours` · `Lance la séance de démonstration pour essayer la boucle de série.` · `Démarrer la séance de démonstration` (route `/seance` sans session) | `seance/+page.svelte:20-28` | titre/aide/bouton |
| `Séance de démonstration` / `Full body A` | `session/demo-plan.ts:121` | titre |
| `/dev/ui` (874 lignes, galerie de composants) ; `/dev/voix` (`Test de la voix`, `Série` `Repos` `Isométrique` `Neutre`, `Intentions`, `Journal vocal`, `Démarrer`, `Arrêter`, `Télécharger le modèle`) | `routes/dev/*` | titre |

## 18. Drapeaux

### 18.1 Doublons / quasi-doublons à formulation différente

| Idée | Variantes | Où |
|---|---|---|
| Annuler | `Annuler` (toast, défaut) · `ANNULE` (flash vocal) · `Dis « annule »` · `Annuler` (aria hold, S06 `HoldScreen.svelte:62`) · `Annulable pendant 10 s` · `Tu pourras annuler pendant 10 secondes.` · L-08/L-17 `.action` jamais utilisés | `Toast.svelte:4`; `voice-bridge.ts:256`; `reglages:279,317` |
| Reprendre | `Reprendre` (pause) · `Reprendre` (feuille L-18) · `Reprendre` (réactiver exercice passé) · `Reprendre la séance` (S02 interrompue, S11 bilan incomplet) · `Reprendre — {exo}, série n/m` (S02) · `Reprendre là où j'en étais` (S21 = retour à Aujourd'hui !) · `Reprise` (écran S21) · `Séance de reprise` | PauseSheet, layout, PlanSheet, bilan, today.ts, engagement/texts.ts |
| Démarrer | `Démarrer` (S02, S03) · `On y va` (S21) · `C'est parti` (S25) · `Commencer` (S20) · `Démarrer la séance de démonstration` · `Démarrer` (dev) | divers |
| Finir | `Finir maintenant` (S26) · `Finir là` (L-18) · `Finir cette séance` (S02) · `Finir sans noter` (S11) · `Terminer` (S20) · `Séance terminée` (toast ET libellé bilan) | divers |
| Passer | `Passer` (repos / exercice / onboarding / remplacer / plan) · `Passer l'exercice` · `Passer {nom}` · statut `Passé` · toast `{exo} passé` · `Passer le repos` (aria) | divers |
| Remettre / rétablir / restaurer | `Remettre` (L-28) · `Rétablir` / `Rétablir les ajustements` (S14) · `Restaurer` (import) · `Données remises.` · `Reprendre` (exercice passé) | `preparer`, `WhySheet`, `journal-view`, `reglages` |
| Aucune donnée | `pour le moment` (Skeleton, S12, S17, S14) vs `pour l'instant` (S09, S20) ; `apparaîtront ici` ×5 cohérent ; défaut Skeleton `Rien à afficher pour le moment` | `Skeleton.svelte:5`; `remplacer:166`; `test-voix:302` |
| Plan de séance | `Voir la séance` (bouton) → feuille `La séance` ; onglet `Plan` ; `Plan de séance` (spec) ; `Ta semaine type` / `Semaine type` | PauseSheet, PlanSheet, plan |
| Faisable | `exercices faisables` · `Faisable chez moi` · `Faisables avec ton matériel` | S01/S18, S16, S09 |
| Pas de côté | `Change de côté` (L-20) · `CÔTÉ GAUCHE`/`CÔTÉ DROIT` (majuscules) · `Gauche : {n}` (casse normale) · `Un côté` (barreau) · `par côté` | divers |
| Récupération | `Jour de récupération` · `en récupération` · `récupère` · `Récupération : …` · `récupérés` · `prêt` | S02 |
| Ouvrir le journal | `Journal du coach` (4 emplacements) vs `Journal vocal` | S12, S14, S19 |
| Écran du chronomètre | `Lancer le chrono` · `Arrêter le chrono` · `chrono` vs `Décompte isométrique` (réglage) vs `prépare-toi` | S06, S19 |

### 18.2 Termes incohérents pour un même concept

| Concept | Termes utilisés | Occurrences |
|---|---|---|
| Répétitions | `reps` (L-08, meta S04, tableaux, S20, S14 bouton) · `Répétitions` (labels S04, steppers, WhySheet) · `répétitions` (aria compteur) · `Reps` (barreau, `why.ts:24`) · `rep` (`Chaque rep`) | tout |
| Série (set) | `Série` (S04-S11) · `série` en minuscule dans les phrases · `Séries` (rail, S15) · `Séances` (session) : proximité graphique série/séance | tout |
| Repos / pause | `Repos` (phase) · `Pause` (feuille S26 + bouton d'en-tête + tempo `Pause 2 s en bas` + barreau `Pause`) · `pause` (état de semaine S12 = aucune séance) · `Durée du repos` | S07, S19, S12 |
| Charge / poids / Chargement | `Charge` (S04) · `Poids du corps` · `Chargement` (S08 = préparer les disques ; confusable avec « téléchargement ») · `Haltère` (titre S23 même pour élastique) · `Affichage des charges` | S04, S08, S23, S19 |
| Réserve | `réserve` (S04) · `Réserve {texte}` (aria RIR) · `Demander la réserve` · `rés. {n}` (explain/format.ts:61) · `RIR` banni du lexique mais présent comme identifiant | S04, S19, S14 |
| Coach / Helio | `Helio` (sujet : « Helio note tout seul », « Helio ne te proposera… ») vs `le coach` (« Le coach a-t-il raison ? ») vs `Coach` (réglage, niveau d'autonomie « Coach ») | S12, S19, S24 |
| Voix / micro | `Micro coupé` / `Micro refusé` / `Activer le micro` · `Voix coupée` / `Voix revenue` · `À l'écoute` / `ÉCOUTE` · `Compte à voix haute` / `Compter à la voix` / `Test de la voix` | S24, S22, S19 |
| Séance en cours | `Séance en cours` (S02) · `En cours` (statut plan S10) · `pleine séance` (L-18) · `Aucune séance en cours` | divers |
| Forme / état | `Ta forme aujourd'hui` (`En forme`, `Normal`, `Fatigué`) · `Être en forme` (objectif S01) · feeling `Facile / Correct / Dur` · swap `Trop dur` · L-27 `Difficile ici.` · volume `Moyen` · progression `Standard` | S02, S01, S11, S09 |
| Matériel | `Mon matériel` (menu, réglages, L-19) vs titre `Qu'as-tu chez toi ?` (S01) vs `Pris en compte` | S01, S18, S25 |
| Haltères | `haltère` / `haltères` / `Haltères` ; `1 haltère` ; `par haltère` ; `Réglables` / `Fixes` / `Vosk (hors ligne)` | divers |
| Passage de menus | `Plus d'actions` (aria bouton ⋯ séance) vs `Menu` (aria bouton ⋯ Aujourd'hui) pour la même icône `more` | `SetInHand.svelte:201`; `aujourdhui:119` |
| Bouton retour | `Retour` (TopBar) vs `Reprendre là où j'en étais` / `Garder mes données` / `Modifier` | S21, S19, S25 |

### 18.3 Textes > 60 caractères sur écrans de séance (S04–S11, S22–S26)

| Longueur | Texte | Où |
|---|---|---|
| 71 | `Pose le téléphone, compte tes reps, dis « stop ». Helio note tout seul.` (L-02) | S24 |
| 72 | L-04 `Micro refusé. Tout reste possible au doigt. Réactiver : Réglages › Voix.` | S24 |
| 64 | `Le micro ne sert que pendant tes séances. Rien n'est enregistré.` | `MicPreprompt.svelte:34` |
| 60 (limite) | L-12 `Voix coupée : pas de réseau. Maintiens l'écran pour valider.` (9 mots hors ponctuation, lexique max 8) | S05/S07P |
| 70-115 (ex. 115) | Raisons du coach affichées dans la feuille Pourquoi ? ouverte depuis S04 (`templates.ts` : ex. `Plus de 2 reps au-dessus de la fourchette : descente en 3 s pour la suite, la charge montera à la prochaine séance.`, `Trois hausses refusées : le pas est réduit de moitié. Montée à {to} après deux séances réussies.`) | S14 depuis S04 |
| variable ≥ 60 | `Chargement` : `{signe} {n} × {kg} kg + {n} × {kg} kg de chaque côté` (`loading.ts:98-102`) ; `{exo} · série n/m · m:ss` (`PauseSheet.svelte:13`) ; ligne `Série n/t · {résultat}` du plan de séance | S08, S26, S10 |
| 50-59 | `Rien de faisable avec ton matériel pour l'instant.` (50, S09) ; L-27 `Difficile ici. Rapproche le téléphone ou baisse la musique.` (59, S20) | S09, S20 |
| mots > 8 (règle lexique) | L-02 (≈12 mots), L-04 (≈10), L-12 (9), L-09 (≈9), `MicPreprompt` petit texte (≈10) | séance |

### 18.4 Anglais / code qui fuit dans l'interface

| Élément | Où | Détail |
|---|---|---|
| `Full body A` / `Full body B` | `coach/decisions/plan.ts:561` ; `demo-plan.ts:121` | nom de séance anglais |
| `record` / `records` / `◆ record` / tampon `Record` | `bilan:66`, `historique:142,156`, `recap.ts:102`, `exercice:133`, `RecordStamp.svelte:2` | anglicisme, jamais traduit (spec parle de « record ») |
| `reps` | L-02, L-08, `S04 meta`, S20 | abréviation anglaise vs `Répétitions` |
| `Kettlebell`, `Vosk`, `Web Speech` | `EquipmentEditor.svelte:223`; `test-voix:37-41`; `definitions.ts:106` | marques/anglicismes |
| `ENGINE_LABEL[...] ?? result.engine` | `test-voix:276-278` | affiche l'identifiant brut si moteur inconnu |
| `(id) => exerciseById(id)?.name ?? id` | `journal-coach:29`; `WhySheet.svelte:48`; `controller.svelte.ts` (`exerciseName`) ; `today.ts:296` | affiche l'id d'exercice si introuvable |
| `bandLabel ? … : load.levelId` | `coach/explain/format.ts:40` | affiche `light`/`medium`/`strong` |
| `{cur.exercise?.cue} · cible …` | `HoldScreen.svelte:52` | affiche `undefined · cible 30 s` si pas de consigne |
| `lb` (option Unité) | `definitions.ts:91` | le réglage existe mais aucun texte n'en tient compte : tout reste en `kg` |
| Libellés de zone bruts `other` → `zone signalée` ; `{zone}` en minuscule dans les phrases (`nuque`, `genou`) vs libellés S09 en capitale (`Cou`, `Genou`) : `neck` = `Cou` (S09) mais `nuque` (coach) | `swap.ts:26`; `coach/zones.ts:58` | incohérence de vocabulaire |
| Flashs `GO`, `STOP`, `ANNULE` | `voice-bridge.ts` | mélange anglais/français en capitales |
| `data-testid`, `hold-zone`… | non visibles | — |
| Mots d'état internes: `aria-current="step"`, `role="timer"` | non visibles | — |

### 18.5 Formats incohérents (nombres, unités, dates, typographie)

| Sujet | Variantes constatées | Où |
|---|---|---|
| Espace avant `kg` | insécable (`{x}⍽kg` dans L-15, LoadingPanel `&nbsp;kg`, `coach-view/format.ts tight()`, `EquipmentEditor.svelte:31`) vs espace normale (`session/format.ts:20-24`, `session/loading.ts:31`, `coach/explain/format.ts:34-38`, `progress/history.ts:48`) | S04, S08, S14, S17 |
| Espace avant `s` / `min` | `{n}⍽s` (L-21, `view.ts`) vs `{n} s` (`HoldTimer 0 s / cible N s`, réglages `3 s`/`5 s`, templates `3 s`) ; `{minutes}<small> min</small>` (S03) vs `{n}⍽min` | S06, S19, S03 |
| Durée | `m:ss` (chrono, repos) · `h:mm:ss` (horloge séance) · `30 secondes` (parlé) · `~35 min` · `30 s` · `Durée` en secondes brutes `{n}⍽s` | S06, S07, retours |
| Pluriel parlé | `{n} secondes` même pour 1 ; pas d'unité reps | `live.svelte.ts:405-406` |
| Pourcentage | `−40⍽%` (aujourd'hui) · `{n}⍽%` (trust) · `{pct} %` espace normale (templates, `explain/format.ts:68`) · `90 %` (reprise) | S02, S12, S14, S21 |
| Multiplication | `2 × 12 kg` (espaces normales) · `12⍽×⍽8` (nbsp, `history.ts:48`) · `×⍽8` · `3 × 8–12` | S04, S17, S02 |
| Plage | `8–12` (tiret demi-cadratin) · `{a} à {b}` (`haltères 2 à 24 kg`, `de 15 à 90`) · `6 à 10 séries` · `{low}–{high}` | partout |
| Décimale | `formatNumber` virgule, ≤ 2 décimales (`ui/format.ts:9-12`) vs `String(n).replace('.', ',')` (`EquipmentEditor.svelte:31`, `explain/format.ts:68`) vs `Math.round(n*10)/10` sans virgule (`spark.ts:12`) | divers |
| Date | `Lun. 12 janv.` (S02) · `mardi 16 déc.` (S11) · `Mar. 16` (S17 `formatDay`) · `16 déc.` (`formatShortDate`) · `16 décembre 2026` (S19) · `16 déc., 14:05` (S14) · `Décembre 2025` (mois) · `Semaine du 14 déc.` ; tableaux de mois dupliqués (`today.ts:30-43`, `explain/format.ts:4-17`) | S02, S11, S12, S14, S17, S19 |
| Apostrophe | droite `'` (STR, `Aujourd'hui`, `Semaine d'allègement` S15) vs typographique `’` (`Semaine d’allègement proposée` S02, templates, erreurs d'import, récap) | partout |
| Guillemets | `«⍽x⍽»` insécables (STR) vs `« x »` espaces normales (`test-voix:33-35`) vs `«&nbsp;…&nbsp;»` (MicPreprompt) | S20, S24 |
| Signe moins | `−` U+2212 (`−15 s`, `−40 %`, badge) vs `-` ; `−` dans `+2⍽kg / −2⍽kg` | S07, S04 |
| Majuscules | `CÔTÉ GAUCHE`, `STOP · 3`, `COUPÉ`/`ÉCOUTE`, flashs `GO` vs casse de phrase ailleurs | S04-S22 |
| Séparateurs | ` · ` partout, ` : ` avec ou sans insécable selon le fichier (`Prends⍽:` vs `Rien de tout ça : poids du corps`) | partout |
| Libellés de série | `Série 3/4` (S04, S06) · `série 3/4` (S07P) · `3/4` (S05) · `Série 3 · 12 reps` (toast) · `S1` (plan) | S04-S07P |
| Réserve | `réserve 2` (S04) · `rés. 2` (S14 données) | S04, S14 |

### 18.6 Placeholders / texte sans vraie copie

| Texte | Où | Remarque |
|---|---|---|
| `Séance libre` + `bientôt` (bouton désactivé) | `preparer:261-262` | fonctionnalité annoncée non livrée |
| `Rien à afficher pour le moment` | `Skeleton.svelte:5` | libellé par défaut (lecteur d'écran) |
| `Valeur` | `WhySheet.svelte:105` | libellé de repli du stepper |
| `Record` (défaut) | `RecordStamp.svelte:2` | libellé par défaut |
| `Exercice` (titre S13 quand introuvable) | `exercice:71` | générique |
| `Pour régler la voix (recette sur téléphone)` | `reglages:249` | jargon interne visible (« recette ») |
| `Aucune séance en cours` / `Lance la séance de démonstration…` | `seance/+page.svelte:20-21` | écran de dev exposé |
| `HELIO` seul à l'ouverture | `+page.svelte:19` | pas de chargement/état |
| Libellés de sections statiques `Haltère` (S23) | `TransitionScreen.svelte:65` | même pour élastique/kettlebell |
| L-14.next, L-30, L-08.action, L-17.action | `strings.fr.ts` | définis, jamais utilisés |
| `Rappels` (réglage `engagement.reminders`) | `definitions.ts:267` | aucun consommateur trouvé (aucun rappel affiché) |
