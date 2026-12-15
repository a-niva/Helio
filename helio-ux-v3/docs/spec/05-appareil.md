# 05 — Capacités de l'appareil

> Fait autorité sur : ce que Helio utilise du téléphone (micro, mouvement, écran, son, vibration, stockage).
> Voix : [04-assistant-vocal.md](04-assistant-vocal.md). Architecture : [06-architecture.md](06-architecture.md).

## Règle d'admission

Une capacité n'est utilisée que si elle **retire un geste, une question ou une erreur**. Plateforme de référence : **Chrome sur Android**, PWA installée. Un navigateur d'ordinateur sert à consulter les progrès et le plan.

## Capacités retenues

| Capacité | API web | Ce qu'elle retire | Permission | Demandée quand |
|---|---|---|---|---|
| **Micro** | Web Speech (puis Vosk si retenu) | Le comptage et la validation au doigt | Micro | Juste avant la première série : « Compte tes reps à voix haute ? » |
| **Synthèse vocale** | `speechSynthesis` | Regarder l'écran en fin de repos | Aucune | — |
| **Mouvement** | `DeviceMotionEvent` / Generic Sensor API | Le geste de changer d'affichage (posture posée ou en main) ; le démarrage des isométriques | Aucune sur Android | — |
| **Maintien de l'écran** | Screen Wake Lock | L'écran qui s'éteint pendant le repos, et la voix coupée avec lui | Aucune | — |
| **Sons** | Web Audio | Regarder l'écran pour savoir que le repos est fini ou que « stop » a été pris | Aucune | — |
| **Vibration** | Vibration API | Idem, sans son ; confirme l'appui maintenu et chaque pas de stepper | Aucune | — |
| **Stockage persistant** | `navigator.storage.persist()` | La perte de l'historique en cas de manque de place | Automatique pour une PWA installée | Après la première séance |
| **Notifications** (facultatif) | Notifications API (locales, app ouverte) | — | Notifications | Seulement si l'utilisateur active les rappels |

## Retirés du périmètre

| Élément | Raison |
|---|---|
| NFC, position GPS, géorepérage | Entraînement uniquement à la maison : aucun lieu à reconnaître |
| Ceinture cardio Bluetooth | Non utilisée |
| Health Connect (sommeil, FC, pas) | Non utilisé ; la forme du jour est déclarée en 1 tap, facultativement |
| Coque Android native (Capacitor) | Elle n'était justifiée que par ces capteurs ; la PWA suffit |
| Notification persistante sur l'écran verrouillé, relais montre | Le téléphone reste allumé et posé à côté pendant la séance |
| Web Push et serveur d'envoi | Pas de besoin d'alerte en arrière-plan |

## Posture du téléphone

- **Détection** : échantillonnage à 10 Hz pendant la séance uniquement. *Posé* = écran vers le haut (inclinaison de moins de 15°) et variance d'accélération faible pendant 1,5 s. *En main* = inclinaison de plus de 30° ou mouvement net.
- **Effets** : bascule S04 ⇄ S05 en moins de 600 ms ; option « démarrer l'isométrique quand le téléphone est posé ».
- **Verrou** : pas de bascule dans les 2 s qui suivent un tap ; **aucune validation dans les 1,5 s qui suivent une bascule** (le détecteur expose `lastPostureChangeAt`).
- **Repli** : « Mode posé » dans le menu `⋯` de S04.
- **Critères** : moins de 2 % de bascules non voulues sur 20 séances.

## Écran et audio en séance

- Maintien de l'écran demandé à l'entrée en séance, redemandé au retour au premier plan, relâché au bilan.
- Luminosité visuelle réduite (voile sombre) après 20 s sans événement en posture posée ; rétablie au premier nombre entendu ou au premier tap.
- Sons courts en Web Audio, préchargés ; aucun son pendant une série en cours, sauf la fin d'un isométrique ; volume relatif réglable (Faible 0,4 · Moyen 0,7 · Fort 1,0).
- Motifs de vibration : voir [design system](08-design-system.md#langage-sonore-et-haptique) ; pas de stepper limité à 1 vibration toutes les 80 ms.

## Critères d'acceptation

- Chaque capacité se désactive dans les réglages ; le produit reste complet au doigt.
- Aucun capteur n'est lu hors séance.
- Une séance de 45 min, voix et posture actives, consomme 8 % de batterie au plus.
