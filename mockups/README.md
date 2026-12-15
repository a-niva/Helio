# Maquettes Helio v2.1

`index.html` : galerie. `prototype.html` : boucle série → repos avec **comptage vocal réel** (Web Speech, Chrome Android) ; à ouvrir sur le téléphone, servi en HTTPS ou en `localhost` (le micro l'exige).

**Format :** HTML + une feuille partagée (`style.css`, jetons de [`spec/08-design-system.md`](../spec/08-design-system.md)). Cadre de 390 × 844 px ; les zones centrales défilent. Polices via Google Fonts pour l'aperçu ; auto-hébergées dans le produit.

| Fichier | Écran | Décision illustrée |
|---|---|---|
| `01-onboarding.html` | S01 · Matériel | Le matériel de la maison détermine les exercices et les charges possibles |
| `02-aujourdhui.html` | S02 | Forme du jour facultative, récupération, séance du jour, Démarrer à droite pour le pouce |
| `03-preparer.html` | S03 | Temps disponible, ordre glissable, vérifications au lieu d'un score |
| `04-serie-main.html` | S04 | Un geste par série ; charge au maximum du matériel (`+` désactivé) |
| `05-serie-posee.html` | S05 + S22 | Compteur de reps géant piloté par la voix, lisible à 2 m |
| `06-repos.html` | S07 + S08 | Repos appris, correction vocale du total, réglage de l'haltère suivant |
| `07-isometrique.html` | S06 | Gainage : « go », décompte, « stop » |
| `08-remplacer.html` | S09 | Motif « Douleur » et alternatives faisables avec le matériel |
| `09-bilan.html` | S11 | Record, ressenti en 1 tap, ajustements annoncés |
| `10-progres.html` | S12 | Quatre questions, réponse avant le graphique (tractions en reps) |
| `11-pourquoi.html` | S14 | Progression quand la charge est plafonnée : reps → tempo → pause → variante |
| `12-test-voix.html` | S20 | Test de comptage 1–20, mesures, correspondances apprises, test des mots-clés |
| `13-reprise.html` | S21 | Retour sans culpabilité, charges à 90 % |
| `prototype.html` | S04 ⇄ S05 → S07 | Micro réel ou simulé, compteur qui ne fait qu'avancer, « stop », « non onze », « annule », journal des événements |
| `style.css` | — | Jetons et composants partagés |
