# Notifications, vérifications

Les notifications Windows arrivent sur l'île. Choix validés le 29/10/2026 :
- un aperçu d'environ 5 s avec l'icône, l'appli, le titre et le texte (le contenu est affiché en entier) ;
- survoler l'aperçu ouvre l'île directement sur l'onglet **Notifications** ;
- les contrôles rapides viendront après.

L’onglet garde les 50 dernières notifications de la session en mémoire, même après leur disparition de Windows. Un clic ouvre l’application. La recherche porte sur l’application, le titre et le texte. La croix et « Tout effacer » modifient uniquement l’historique local. Désactiver les notifications ou quitter Topglint efface cet historique.

**Ce que Windows ne permet pas :** répondre directement ou appuyer sur les boutons d'une notification. Windows ne donne aux autres applis que l'appli, le titre, le texte et l'icône ; les boutons et la zone de réponse restent à l'appli qui l'a envoyée. Un clic ouvre donc l'appli pour y répondre.

**Astuce :** Paramètres › Système › Notifications › une appli › décocher « Afficher les bannières de notification » (en gardant les notifications) : Windows n'affiche plus son pop-up, et l'île prend le relais sans doublon.

## Technique

- Lecture par `UserNotificationListener`. Hors Store, Windows refuse son événement de changement : le centre est relu chaque seconde (un appel léger), d'où un délai de 1 à 2 s.
- Icône : le logo fourni par Windows (applis du Store), sinon l'icône du menu Démarrer (`shell:AppsFolder\<id>`), une fois par appli.

## Automatique

- `cargo test` : doublons, historique indépendant de Windows, changement de premier plan, plus récentes d'abord, limite de 50, icône partagée par appli, seuls les liens web et mail s'ouvrent (pas `file:` ni `javascript:`).
- `pnpm test` : liens repérés dans le texte (sans la ponctuation qui suit), heure d'arrivée (« 14:05 », « hier 09:30 »), survol d'une notification qui ouvre l'onglet.

## Vérifié le 29/10/2026 (fenêtre réelle, notifications envoyées par PowerShell)

| Point | Résultat |
|---|---|
| Arrivée | Aperçu sur l'île 1 à 2 s après, avec icône, appli, titre, texte |
| Onglet | Liste avec l'heure, lien en bleu, croix au survol |
| Notifications déjà là au démarrage | Ignorées |
| Fermée dans Windows | Reste dans l’historique |
| Croix ou « Tout effacer » dans l'île | Reste dans le centre de Windows |
| Icône d'une appli classique (PowerShell) | Icône du menu Démarrer |

## Manuel

- [ ] Un message Discord (ou WhatsApp, Messenger…) : aperçu avec l'icône, le nom de la personne et le message.
- [ ] Survoler l'aperçu : l'île s'ouvre sur l'onglet Notifications.
- [ ] Cliquer une notification : l'appli s'ouvre.
- [ ] Un lien dans un message : il s'ouvre dans le navigateur.
- [ ] La croix : la notification reste dans le centre de Windows (Win+N).
- [ ] Une notification fermée dans Win+N reste dans l’historique.
- [ ] Couper les bannières d'une appli dans Windows : seule l'île l'annonce.
- [ ] Mode « Ne pas déranger » ou application muette — historique sans aperçu.
- [ ] Activer le filtre de premier plan puis changer de fenêtre. Une application identifiée au premier plan reste silencieuse. Les expéditeurs inconnus conservent leurs aperçus.
- [ ] Après redémarrage, l’historique reste vide tant qu’il n’y a pas de nouvelle alerte.
