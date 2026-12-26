# Recette de l’espace admin Boura

La CI vérifie les contrôles d’accès HTTP, le scénario de caisse sur PostgreSQL et l’interface sur Chromium avec des réponses API de test. Les captures du job **Order regressions** sont dans l’archive `pilote-commandes-herbier`.

## Parcours de référence

Utiliser une base de test avec 12 roses et un bouquet de trois roses, vendu 25,000 TND au lieu de 30,000 TND. Tester avec un compte ADMIN et un compte FLEURISTE.

| Étape | Résultat attendu |
|---|---|
| Vitrine en mode téléphone | Le bouquet affiche le prix actuel et le prix barré. Son lien de commande ouvre l’appel téléphonique. |
| Réservation depuis l’admin | Créer un retrait sans heure, origine Téléphone, puis saisir 20,000 TND d’acompte. Le stock reste à 12 roses. |
| Confirmation | Ajouter deux bouquets au tarif de 25,000 TND. Revenir à l’étape des articles et vérifier la quantité. Le total est de 50,000 TND et le solde de 30,000 TND. Une double confirmation doit produire une seule confirmation et une seule sortie de six roses. |
| Encaissement | Encaisser 30,000 TND par carte depuis la fiche. La commande passe à Payé, le solde est nul et le stock reste à six roses. Le journal conserve l’acompte et le solde. Sur deux jours, chaque encaissement figure à la date de la boutique, heure de Tunis. |
| Création sans réponse | Simuler en environnement de test la perte de la réponse après l’enregistrement d’une réservation. L’action « Vérifier dans les commandes » ouvre la liste actualisée, où la réservation figure une seule fois. |
| Acompte refusé après création | Ouvrir la fiche depuis le message d’erreur et vérifier le journal avant de retenter l’encaissement. La réservation existe déjà. |
| Séparation des rôles | Rejouer l’accès direct à `/settings` en FLEURISTE. La page affiche « Accès réservé ». Les opérations admin du tableau ci-dessous répondent 403. |

## Unités, magasins et paiements

| Étape | Résultat attendu |
|---|---|
| Produits, « Unités » | Ajouter « Rouleau », puis le retirer. Une unité utilisée par un produit, ou la dernière, est refusée avec un message. |
| Champ numérique à 0 | Taper 5 donne 5. Ajouter un 0 devant 5, puis un point, donne 0.5. |
| Nouveau bouquet, composition | Un produit déjà choisi affiche « Ajouté ». Le prix de vente se saisit ; vide, il est calculé. |
| Commandes | Chaque magasin a sa couleur de ligne et le filtre « Magasin » ne montre que le sien. |
| Encaissement par mandat poste, puis par D17 | Le mandat poste entre dans la caisse et dans ses lignes, pas D17. |

## Accès vérifiés par la CI

| Opération | Sans session | FLEURISTE | ADMIN |
|---|---|---|---|
| Lire le tableau de bord, les commandes ou les notifications | 401 | 403 | 200 |
| Créer la réservation, la confirmer, enregistrer l’acompte ou le solde | 401 | 403 | 201 |
| Lire bouquets, catégories, couleurs et produits de l’admin | 401 | 403 | 200 |
| Ajuster le stock | 401 | 403 | 200 |
| Lire ou modifier les réglages, modifier les coordonnées publiques | 401 | 403 | 200 |
| Consulter les coordonnées publiques de la vitrine | 200 | 200 | 200 |

## Revue avec l’équipe

| Écran | Maquettes | Captures CI |
|---|---|---|
| Dashboard et détail des revenus | LA-Tableau, LA-Revenus | `tableau-de-bord-bureau.png`, `tableau-de-bord-mobile.png`, `revenus-mobile.png` |
| Liste et détail d’une commande | LB-Liste, LB-Mobile-Liste, A-Detail-Mobile | `liste-bureau.png`, `liste-mobile.png`, `filtres-commandes-mobile.png`, `detail-acompte-tablette.png` |
| Réservation et confirmation | LB-Resa-2, LB-Confirm-1, LB-Confirm-2 | `reservation-acompte.png`, `confirmation-articles-bureau.png`, `confirmation-precommande-tablette.png` |
| Stock | LC-Produits, LC-Reappro | `produits-bureau.png`, `produits-mobile.png`, `reapprovisionnement-mobile.png` |
| Notifications et réglages | LD-Notif-Panneau, LD-Mobile-Reglages, LD-Reglages-Refus | `notifications-bureau.png`, `notifications-mobile.png`, `notification-stock-mobile.png`, `reglages-mobile.png`, `reglages-tablette.png`, `reglages-acces-refuse.png` |

## Écarts visuels relevés

| Comparaison avec les maquettes | Résultat de la revue |
|---|---|
| Navigation et titres | La pastille active reprend le rose Herbier. Le menu mobile fermé sort de la navigation clavier. Les pages de gestion gardent leur titre propre. |
| Tableau de bord et stock | Le tableau de bord regroupe ses indicateurs, met en avant les revenus et ouvre l’inventaire filtré depuis l’alerte de stock. Les produits dont le maximum est renseigné affichent une jauge sur ordinateur et mobile. Le statut reste indiqué par le texte et une icône. |
| Commandes | Sur mobile, la recherche reste visible et les filtres s’appliquent depuis un panneau dédié. La confirmation dispose de sa propre page avec deux étapes et un récapitulatif. Une commande qui a quitté le statut de précommande renvoie vers sa fiche. |
| Réglages | Sur ordinateur, les sections se suivent et les champs du catalogue et des coordonnées se répartissent sur trois colonnes. L’action d’enregistrement est près du titre sur ordinateur et reste à portée de main pendant le défilement sur mobile. |
| Notifications | Le panneau reste en haut à droite sur ordinateur. Sur mobile, le détail s’ouvre en bas de l’écran. Revenir à la liste rend le focus à la notification consultée. |

Sur les couleurs du thème clair, le contraste vert profond sur rose poudré atteint 6,76:1. La bordure mauve sur fond ivoire atteint 3,86:1. Ces mesures portent sur ces paires de couleurs.

## Charte commune (U1)

Référence : les maquettes `01-Systeme-de-design`. Les captures du pilote ont été relues à 390 et 1280 px.

- Contrastes mesurés sur les paires de la charte : textes des badges de 6,7:1 à 7,7:1, texte gris de 5,0:1 à 5,5:1, bord de champ 3,9:1 à 4,1:1, focus 5,2:1.
- La pile des notifications reste en bas à droite, remontée au-dessus des messages temporaires.
- La croix d’un message reste utilisable quand une fenêtre est ouverte.
- `AmountBox` est prêt mais ne sera visible qu’avec les tâches U2 à U5 ; `Notice` sert déjà dans la fiche zone. L’état vide de la liste des commandes et les alertes de stock seront repris en U4.

## Tournée du livreur et atelier (U2)

Références : `08-Atelier-du-jour` et `09-Tournees-et-caisse/B5-Tournee`. Les captures du pilote ont été relues à 390 et 834 px.

- Le pilote couvre : la feuille de remise (Échap rend le focus), « Non remis », la remise hors ligne envoyée une seule fois, « Annuler » après « Prêt » (barre à l’écran même page remontée), l’atelier sans réseau puis en panne du serveur (« Réessayer »), « J’ai vu » après rechargement et l’appui à côté d’une feuille.
- Écarts gardés : le nom des fleurs n’est pas mis au pluriel (« Il manque 4 × Pivoine ») et les onglets de l’atelier gardent le style commun aux autres écrans (choix blanc, bordé et coché).
- La zone de livraison à l’atelier est vérifiée par `orders.postgres.spec.ts`, qui demande une base PostgreSQL.
- Reste à faire sur place : la tablette de l’atelier (dont les deux impressions) et le téléphone d’un livreur, dehors, avec une vraie coupure de réseau.

## Fiche commande, remises et remboursement (U3)

Références : `10-Ecrans-existants-redessines`, dossiers A1, A3, A7 et A8. Les captures du pilote ont été relues à 390, 820 et 1280 px.

- **Remise : le montant payé change.** Elle porte désormais sur les articles seuls, dans la fiche, la vente sur place et la confirmation. Les commandes existantes gardent leur montant. À annoncer à l’équipe avant la mise en service.
- La remise accordée à l’encaissement suit la même règle : la livraison reste due, remises précédentes comprises.
- « À rembourser » s’affiche aussi pour un trop-perçu sur une commande en cours ou livrée, et « Rembourser » propose cet écart.
- Le pilote couvre : « Reste à payer » et « Encaisser » écrits une seule fois (390 et 1280 px), 10 % calculés sur les articles à la vente et à la confirmation, le motif et l’adresse envoyés, le volet « Déplacer » et « À rembourser » affiché une fois.
- Écarts gardés : la consigne pour l’atelier reste dans « Livraison et client », à ouvrir sur mobile ; un mandat attendu garde un lien « Encaisser » pour un paiement au comptoir.
- Le motif enregistré est vérifié par `orders.postgres.spec.ts`, qui demande une base PostgreSQL.
- Reste à essayer contre la vraie API : une vente avec remise et motif, puis leur relecture dans la fiche ; la copie de la référence d’un mandat.

## Listes, tableau de bord et menu (U4)

Références : `02-Tableau-de-bord-et-revenus`, `03-Commandes/Liste.png`, `04-Catalogue-et-stock`. Les captures du pilote ont été relues à 390 et 1280 px.

- Le pilote couvre : filtres et page retrouvés au retour d’une fiche (bouton et retour du navigateur), « Demain » à 23 h 30 à Tunis, les neuf colonnes sans défilement et les treize entrées du menu à 1280 × 800, les compteurs cliquables, les volets produit et « Plus de filtres ».
- « À livrer aujourd’hui » ouvre exactement les commandes comptées, grâce au filtre « À livrer » ajouté à l’API (`toDeliver`). **L’API doit être mise en ligne avant l’admin**, sinon la liste filtrée est refusée.
- Écarts gardés : la colonne « Magasin » ; « Total (TND) » sans devise dans les cellules ; le logo en mot manuscrit, faute d’un pictogramme seul.
- Reste à essayer contre la vraie API : la recherche, la pagination sur une longue liste et la fenêtre des revenus d’une journée chargée.

## Tournées, caisse, équipe et finitions (U5)

Références : `09-Tournees-et-caisse/B4-Affectation` et `B6-Caisse`, `11-Equipe-et-WhatsApp`, `10-Ecrans-existants-redessines`. Les captures du pilote ont été relues à 390 et 1440 px.

- Le pilote couvre : trois arrêts composés et ordonnés à 390 px sans défilement horizontal, puis Échap ; « Saisi par » au journal et une ligne ancienne sans auteur ; l’écart sans note refusé ; la somme affichée avant « Couper quand même » ; les comptes en cartes puis en tableau ; la caisse à 390 px sans défilement horizontal ; la coupure qui n’envoie que la coupure ; aucune affectation à un accès fermé, avec l’explication des cases grisées ; Échap après « Retirer ».
- Le journal renvoie le nom de l’auteur (`recordedByName`). Il reste vide pour l’historique. Si l’API n’est pas encore à jour, l’écran s’affiche sans « Saisi par ».
- Écarts gardés : le choix de la boutique reste sur les Tournées ; un arrêt montre aussi la somme à encaisser, et le statut tant que la commande n’est pas prête ; sur téléphone, le second temps reste sur la page au lieu d’un plein écran ; la caisse garde les formulaires de remise visibles, sans bouton « Recevoir de… ».
- Reste à essayer contre la vraie API et sur un téléphone : la tournée en deux temps, la copie du mot de passe et une journée de caisse chargée.

## Cohérence avec les maquettes

Suite à la comparaison écran par écran faite après U5. Les captures du pilote ont été relues.

- Un seul style de choix : pastilles, ou cartes pour les options sur plusieurs lignes. En vente sur place, le moyen de paiement n’est plus une liste déroulante.
- Fermer la journée, annuler une écriture, clore sans rembourser et refuser un mandat se confirment en rouge ; la clôture affiche la somme gardée.
- Sur téléphone, les messages temporaires passent en haut.
- Erreurs de chargement et listes vides identiques partout ; pastilles du catalogue et erreurs de saisie avec une icône.
- La confirmation d’une pré-commande reprend le fil d’étapes et les boutons de la vente sur place ; son titre et celui des Réglages sont dans l’en-tête.
- Reste à essayer sur les appareils : la lisibilité des messages en haut d’un téléphone et le choix des jours dans la semaine type.

## Finitions après comparaison

- « Ma tournée » : le titre annonce le créneau de la livraison en cours. Une fois la tournée finie, ou si l'arrêt en cours date de la veille, il n'affiche que la date du jour.
- Fiche imprimée : numéro et heure limite en grand, puis la date et la boutique du retrait ou la zone de livraison.
- Commandes sur téléphone : date de création, puis « retrait » ou « livraison » et son jour.
- Notifications : le même rond de couleur dans la liste, le détail et l'alerte. Équipe sur téléphone : initiales dans un rond rose.
- Nouveau produit : l'unité se choisit en pastilles.
- Confirmation d'une pré-commande : un motif de remise effacé est bien effacé (**API à déployer**).
- « Passer cette étape » n'est pas ajouté au nouveau bouquet : « Créer sans composition » existe déjà.

## Validation en boutique

- Sur la tablette de la boutique, utiliser le compte et les données de test pour rejouer le parcours Réservation → Confirmation → Encaissement en portrait puis en paysage. Vérifier la lecture des cartes, l’accès aux boutons avec le clavier virtuel affiché et le retour à l’étape précédente.
- Sur ordinateur, ouvrir Réservation et Vente sur place au clavier. Vérifier le focus visible et le retour au déclencheur avec Échap. Dans la page de confirmation, vérifier le focus sur le titre lors de chaque changement d’étape. Comparer les captures aux maquettes et vérifier le contraste des états de formulaire.
- Mesurer du premier clic sur « Créer une réservation » à l’affichage de la fiche après l’acompte. Reporter dans la PR la version testée, l’appareil, le navigateur, le résultat dans chaque orientation, la durée et les écarts observés. Comparer au relevé initial si l’équipe en dispose.
