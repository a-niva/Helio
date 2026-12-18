# Repos v2 : le compteur file, le coach compte juste

> Design du 18/12/2026. Il s'appuie sur la vision v4 (§5.3 sablier, §6 mouvement), et s'implémente **après la fusion de L9** (graphique de rythme, qui touche le même écran).

## 1. Constat (code actuel)

| Question | Aujourd'hui | Fichier |
|---|---|---|
| Peut-on ajouter du temps ? | Oui : boutons −15 s et +30 s. Ils ne changent **que la cible affichée**, gardée en mémoire. Rien n'est enregistré. | `controller.svelte.ts` `extendRest` ; `RestScreen.svelte:180-187` |
| Et si on n'est pas prêt à la fin ? | **Par défaut** (« Enchaîner après le repos », activé), l'app **passe toute seule à la série suivante** à 0. Le temps de récupération en plus s'écoule sur l'écran de série, et n'est **pas compté comme du repos**. | `#settleRest`, réglage `session.autoAdvance: true` |
| Le coach voit-il le repos réel ? | Il lit `RestEnded.actualS`, mesuré jusqu'à la fin du repos. Avec l'enchaînement automatique, la valeur enregistrée vaut le temps **prévu**, pas le temps réel : le modèle de fatigue entre séries apprend un repos trop court. Un repos interrompu par « Passer » (`skipped`) est **exclu** du modèle, alors qu'il donne une mesure réelle. | `#endRest`, `estimators/replay.ts` (`!r.skipped`) |
| Le dépassement se voit-il ? | Seulement si l'enchaînement est désactivé : « +0:42 » dans le même style. | `RestScreen.svelte` (`rs-over`) |
| Dock | Trois boutons : −15 s, +30 s, Passer. | — |

**Conséquences pour Sam :**
1. À 0, l'écran lui impose la série suivante alors qu'il souffle encore. C'est une pression implicite.
2. Il doit choisir des boutons d'ajustement en plein essoufflement.
3. Le coach apprend un repos utile faux, donc il proposera des repos trop courts.

## 2. Principes

1. **Le repos se termine quand Sam démarre, pas quand le minuteur atteint 0.** Le compteur file au-delà de 0.
2. **Le dépassement est normal.** On le montre clairement, sans alarme, sans rouge, sans reproche.
3. **Ce qui est vécu est ce qui est compté.** Le coach reçoit le vrai temps de repos, dépassement compris.
4. **Moins de boutons.** Une seule action, qui change de ton à 0.

## 3. Comportement

| Moment | Ce qui se passe |
|---|---|
| Repos en cours | Compte à rebours, sablier qui monte (V1). Le dock n'a qu'**un** bouton en contour : « Démarrer maintenant ». |
| Arrivée à 0 | Un seul signal : le son `rest_end`, la vibration, et la notification N1 si l'app est en arrière-plan (comme aujourd'hui). **Pas de changement d'écran.** Le sablier est plein. Le bouton devient **jaune** : « Démarrer la série ». |
| Au-delà de 0 | Le compteur **compte vers le haut** : « +0:42 ». Aucun nouveau son ni nouvelle vibration (aucune relance). |
| Au-delà de 5 min | Une ligne discrète apparaît sous le compteur : « Longue pause ? Touche Pause, rien n’est perdu. » Pas d'action automatique. La reprise après 30 min (L-18) et la notification N2 restent comme aujourd'hui. |
| Démarrer | Le repos se termine et `RestEnded.actualS` vaut le **temps réel**, dépassement compris. **Trois façons de démarrer**, selon la posture : <ul><li>tap sur le bouton ;</li><li>« go » à la voix ;</li><li>**en posture posée avec la voix, le premier nombre entendu (« un »)** démarre la série **et compte la rep 1**.</li></ul> |

**Démarrage par le premier nombre :**
- **Pourquoi :** il remplace le confort de l'enchaînement automatique pour la séance mains libres. On ne touche jamais le téléphone. Sam compte « un », la série démarre et la rep est comptée.
- **Fenêtre :** il n'est actif qu'au-delà de 0, ou dans les 10 dernières secondes du repos, pour limiter les faux départs pendant la récupération.
- **Mots acceptés :** seulement « un » (et ses variantes du lexique). Tout autre nombre est ignoré pendant le repos.
- **Faux départ :** si la télé dit « un », la série démarre. Sam fait « annule » ou un tap sur Annuler (la logique d'annulation existante), et le repos reprend là où il était.

**L'enchaînement automatique** (réglage existant) :
- il est **désactivé par défaut** ;
- il est renommé « Démarrer la série automatiquement à la fin du repos » ;
- s'il est activé, le comportement actuel est conservé, mais `actualS` reste juste puisque la série démarre réellement à 0.

**Le coach :**
- un démarrage avant la fin du temps n'est **plus** un repos sauté : `skipped: false`, et la durée réelle entre dans le modèle ;
- `skipped: true` ne reste que pour un repos coupé par un changement d'exercice depuis la feuille de séance, ou par « Passer » un exercice ;
- cette correction améliore aussi l'apprentissage du « repos utile » (`usefulRest`).

## 4. Design de l'écran (S07 en main, S07P posé)

On garde la grille de V1. Le graphique de rythme L9 éventuel reste à sa place.

| Élément | Compte à rebours | Dépassement |
|---|---|---|
| Étiquette au-dessus du compteur | « REPOS » | « PRÊT QUAND TU L’ES » |
| Compteur (segments fantômes, 150 px ; 120 px si le graphique L9 est affiché ; géant en posé) | « 1:24 » en `--bone` | « +0:42 » : le chiffre reste en `--bone`, le **« + » en `--dust`**, et le compteur pulse **une seule fois** au passage à 0 (`m-count-pop` adouci) |
| Ligne sous le compteur | « repos habituel 2:00 » en `--dust` | « Prends ton temps, le coach en tient compte. » en `--dust`. Au-delà de 5 min : « Longue pause ? Touche Pause, rien n’est perdu. » |
| Sablier (`HourglassFill`) | Monte du bas | **Plein et immobile.** Un **filet de 2 px `--bone`** marque le haut de l'écran sous l'en-tête : « le temps prévu est atteint ». Aucune animation continue. |
| Dock (en main) | Un seul bouton en contour : « Démarrer maintenant » | Le même bouton, en **jaune** : « Démarrer la série » |
| Posé | Minuteur géant, sablier, ligne « Ensuite ». Démarrer : « go », premier nombre, ou appui maintenu n'importe où (comme la validation posée) | Idem, avec le compteur en dépassement. La ligne d'aide du bas devient « Dis « un » ou « go » pour démarrer. » |

**Supprimé :** les boutons −15 s et +30 s, ainsi que l'action « Passer » du dock, devenue « Démarrer maintenant ».

**Reste à l'écran, sans changement :**
- la correction de la série précédente (− et +) ;
- « Ensuite » ;
- la question de réserve ;
- le bandeau Annuler.

**Ce qu'on n'utilise pas, pour l'attention psychologique :**
- aucune couleur d'alerte, et pas de chiffre qui rougit ;
- aucun mot comme « retard », « en retard » ou « dépassé » ;
- pas de son répété ;
- le seul changement de ton est le passage du bouton au jaune : une invitation, pas une injonction.

## 5. Spécification (lot L10, Sonnet, après fusion de L9) — `rv/l10-repos`, ports e2e 4289 et bench 4299

**Fichiers possédés :**
- `src/lib/session/controller.svelte.ts` (repos, démarrage et `skipped` seulement) ;
- `src/routes/seance/RestScreen.svelte`, `src/routes/seance/posee/RestPosed.svelte`, `live.svelte.ts` (démarrage par la voix) ;
- `src/lib/session/voice-bridge.ts` et `src/lib/voice/phases.ts` (le « un » qui démarre) ;
- `src/lib/settings/definitions.ts` et `src/lib/domain/settings.ts` (le défaut de `autoAdvance` : le changement de valeur par défaut passe par l'extension prévue si le domaine l'impose) ;
- `src/lib/ui/HourglassFill.svelte` (le filet) ;
- `src/lib/ui/strings.fr.ts` ;
- les tests associés.

1. **Contrôleur :**
   - le repos ne se termine qu'à l'action ;
   - `actualS` est le temps réel ;
   - `skipped: false` pour un démarrage anticipé ;
   - `extendRest` et ses boutons sont retirés.
   - Tests unitaires avec une horloge simulée : dépassement, démarrage anticipé, démarrage à +3:00, enchaînement automatique activé (comportement actuel), reprise après pause.
2. **Phases de la voix :** pendant le repos, « un » (et ses variantes) démarre la série et compte la rep 1, seulement au-delà de 0 ou dans les 10 dernières secondes. « go » reste inchangé. Fixtures : départ par « un » à +0:20 ; « un » à 1:00 restante ignoré ; « trois » pendant le repos ignoré. **Toutes les fixtures existantes restent intactes.**
3. **Écran S07 et S07P** selon le §4 : textes mot pour mot, un seul bouton qui passe du contour au jaune, filet de sablier, pulsation unique à 0, mouvement réduit (pas de pulsation).
4. **Réglage** : renommé, désactivé par défaut. Les e2e qui supposaient l'enchaînement automatique sont adaptés : ils démarrent explicitement, sans perdre ce qu'ils vérifient.
5. **Bas de l'écran posé :** aujourd'hui, le bandeau Annuler recouvre en partie l'aide vocale du bas (voir `refonte/captures/rythme-repos-pose-sombre.png`). Le bandeau et l'aide doivent se suivre sans chevauchement, avec ou sans le graphique de rythme.
6. **Tests e2e :**
   - à 0, l'écran reste sur le repos et le bouton est jaune ;
   - à +0:30, « +0:30 » s'affiche, et le démarrage écrit `actualS ≥ 150` pour 120 s prévues ;
   - en posé, avec la voix simulée, « un » à +0:10 démarre la série et le compteur vaut 1 ;
   - un démarrage anticipé écrit `skipped: false` ;
   - à 360 × 780, rien ne se chevauche.

**Acceptation :**
- check, lint, unitaires, e2e complets une fois ;
- banc `--only S07,S07P` ;
- 2 images : le dépassement en main et en posé.
