# Spec — Rapprocher l'admin des maquettes

| | |
|---|---|
| **Statut** | Validée — U1 à U5 fusionnées ; écarts de cohérence fusionnés, finitions dans `feat/admin-finitions` |
| **Objectif** | Appliquer partout la charte des maquettes et corriger les écarts qui gênent le travail quotidien |
| **Périmètre** | `apps/admin` ; petits ajouts dans `apps/backend` et `packages/api-types` (U2, U3, U4, U5) |
| **Source** | Comparaison des [maquettes](design/boura-maquettes) avec le code, le 25 décembre 2026 |
| **Dépend de** | L'écran d'erreur au chargement, en cours de développement (voir § 2) |

## 1. Besoin

Les parcours demandés existent. L'écart porte sur la présentation : couleurs de base restées à leur valeur par défaut, badges trompeurs, alertes en texte simple, montants importants peu visibles. Chaque écran compense à sa façon, d'où des différences entre écrans voisins.

**Règles communes**

- En cas de contradiction entre maquettes, le dossier 10 l'emporte sur les dossiers 00 à 05.
- Un statut s'affiche toujours avec une icône **et** un libellé, jamais par la couleur seule.
- Toute zone à toucher mesure au moins 44 px.
- Sauf mention contraire, aucune règle métier ne change.

## 2. Hors périmètre

| Sujet | Raison |
|---|---|
| Écran d'erreur au chargement, hors ligne, serveur injoignable (dossier 06) | Déjà en cours. Ne pas toucher à `SessionGate.tsx`, `LoadError/`, `lib/api/axios.ts` ni `lib/session.ts` |
| Pages d'erreur par écran (`error.tsx`, `not-found.tsx`) | Même sujet |
| Site client (dossiers 07 et 10/A10) | Autre application |
| Thème sombre | Jamais maquetté |
| Saisie des montants à 3 décimales | Les montants sont enregistrés à 2 décimales : décision du [plan](plan-developpement.md) |

**À garder, même si les maquettes ne le montrent pas :** choix de la boutique, couleur de ligne par magasin, filtres Magasin et « À rembourser », unités et historique du stock, rappels de saisies non enregistrées, boutons qui annoncent leur effet.

## 3. Décisions

| # | Question | Choix retenu |
|---|---|---|
| **DU1** | Sur quoi porte une remise ? | **Les articles, sans la livraison** (confirmé le 25 décembre 2026) : le montant payé change (voir U3) |
| DU2 | Le motif de la remise est-il obligatoire ? | Non, comme dans la fiche commande actuelle |
| DU3 | La fleuriste voit-elle la zone de livraison ? | Oui, le nom de la zone seulement. Jamais l'adresse ni le téléphone |
| DU4 | Où garder le « J'ai vu » d'une annulation à l'atelier ? | Sur l'appareil. Un autre poste affiche encore l'annulation |

## 4. Vue d'ensemble

| Ordre | Tâche | Contenu | Applications | Taille | Dépend de |
|---|---|---|---|---|---|
| 1 | U1 | Charte commune | admin | Moyenne | Écran d'erreur fusionné |
| 2 | U2 | Tournée du livreur et atelier | admin, backend | Grande | U1 |
| 3 | U3 | Fiche commande, remises, remboursement | admin, backend | Grande | U1, DU1 |
| 4 | U4 | Listes, tableau de bord et menu | admin, backend | Moyenne | U1 |
| 5 | U5 | Tournées, caisse, équipe et finitions | admin, backend | Moyenne | U1 |

Une branche et une pull request par tâche. U2 à U5 sont indépendantes entre elles.

U1 attend l'écran d'erreur, car les deux modifient `globals.css`. Ce travail y ajoute déjà des couleurs utiles (`rose`, `rose-soft`, `ink`, `ink-soft`, `mauve`, `warning`, `warning-soft`, `line`, `primary-hover`) : les réutiliser, sans créer de doublon.

## 5. Tâches

### U1 — Charte commune

Maquettes : `01-Systeme-de-design/Composants-et-etats.png`, `Fondations.png`, `03-Commandes/Liste.png`.

**1. Couleurs de base** ([globals.css](../apps/admin/src/app/globals.css), thème clair)

| Variable | Valeur |
|---|---|
| `--background` | `#fbf9f7` |
| `--card`, `--popover` | blanc |
| `--foreground` | `#1e2b2b` |
| `--muted-foreground` | `#5d6867` |
| `--muted` | `#f1edee` |
| `--accent` | `#fdf0f3` |
| `--border` | `#e8e0e2` |
| `--input` | `#8a7a80` |
| `--ring` | `#277475` |
| `--destructive`, `--error` | `#8c1d2c` |
| `--error-container` / `--on-error-container` | `#fbe0e2` / `#8c1d2c` |

- Tout choix unique se présente en pastilles : blanches, et rose `#f7dce3` bordé de vert pour le choix actif, comme dans les maquettes `10-Ecrans-existants-redessines`. Une option sur plusieurs lignes est une carte, rose pâle quand elle est choisie.
- Les champs qui utilisent `bg-background` passent sur fond blanc : le fond de page devient ivoire.
- Retirer les `border-herbier-field` et `bg-herbier-canvas` devenus inutiles, au fil des écrans touchés.

**2. Boutons** ([button.tsx](../apps/admin/src/components/ui/button.tsx))

| Variante | Rendu |
|---|---|
| `default` | Fond `#1b5354`, survol `#277475` |
| `outline` | Fond blanc, bord et texte verts |
| `neutral` | Fond blanc, bord `#8a7a80`, texte encre : « Annuler », « Retour » |
| `destructive` | Fond `#8c1d2c`, texte blanc |
| `destructiveOutline` (nouvelle) | Bord et texte `#8c1d2c` |
| Désactivé, toutes variantes | Fond `#f1edee`, texte gris, sans transparence |

- La taille par défaut devient 44 px, en forme de pilule ; la taille `icon` devient 44 px. `sm` et `xs` restent.
- Supprimer les variantes colorées inutilisées (`success`, `info`, `purple`, `gradientBlue`…).
- Seule une action destructive **finale** est en rouge plein. Le bouton qui ouvre la confirmation est en contour.

**3. Badges**

Un composant `Badge` unique reçoit un ton et une icône. Les configurations de [commande](../apps/admin/src/lib/order-status.config.ts) et de [paiement](../apps/admin/src/lib/payment-status.config.ts) ne contiennent plus que ton, icône et libellé.

| Ton | Fond | Texte |
|---|---|---|
| bleu | `#dbe9f8` | `#1f4f82` |
| sarcelle | `#d3ecec` | `#135456` |
| violet | `#e8e3f7` | `#47378a` |
| vert | `#dcefdc` | `#215a2c` |
| ocre | `#ffdea8` | `#5f3f00` |
| rouge | `#fbe0e2` | `#8c1d2c` |
| mauve | `#efe6e9` | `#5f4950` |

| Commande | Ton | Icône Lucide |
|---|---|---|
| Pré-commande | mauve | `CalendarClock` |
| En attente | ocre | `Clock` |
| Paiement attendu | ocre | `Wallet` |
| Confirmée | bleu | `CircleCheck` |
| En préparation | violet | `Scissors` |
| Prête à livrer | **sarcelle** | `PackageCheck` |
| Livrée | vert | `CheckCheck` |
| Annulée | rouge | `CircleX` |

| Paiement | Ton | Icône Lucide |
|---|---|---|
| Payé | **vert** | `CircleCheck` |
| En attente | ocre | `Clock` |
| Acompte | **bleu** | `Contrast` |
| Remboursé | **mauve** | `RotateCcw` |
| Échoué | **rouge** | `TriangleAlert` |
| Annulé | **mauve** | `Ban` |

Les libellés de paiement passent au masculin, dans les badges comme dans les filtres. « Partielle/Acompte » devient « Acompte ».

**4. Composants partagés**

| Composant | Contenu |
|---|---|
| `Notice` | Encadré ocre, rouge ou sarcelle : icône, texte, action facultative. `role="alert"` pour une erreur, `status` sinon |
| `AmountBox` | Libellé en petites capitales, montant Playfair 36 px, détail. Ton ocre (somme à recevoir) ou sarcelle pâle `#f1f7f6` (soldé) |
| `EmptyState` | Celui de [LoadState.tsx](../apps/admin/src/components/shared/LoadState.tsx), avec bord pointillé en arche et icône |
| `ListError` | Le `LoadError` de `LoadState.tsx`, **renommé** : l'écran d'erreur au chargement porte déjà ce nom. Icône ajoutée |
| `FieldError` | Icône et message rouges ; le champ prend `aria-invalid`, `aria-describedby` et un bord rouge de 2 px |
| `Segmented` | Groupe de pastilles dont une seule est active, remplace les copies locales du même contrôle |
| `DayNavigator` | ‹ date ›, repris de [DayView.tsx](../apps/admin/src/components/shared/Slots/DayView.tsx) |

**5. Messages temporaires.** [layout.tsx](../apps/admin/src/app/layout.tsx) charge la version standard de Sonner : utiliser [ui/sonner.tsx](../apps/admin/src/components/ui/sonner.tsx), mis à la charte (fond blanc, bord et icône selon le type, bouton fermer de 44 px, en bas à droite sur ordinateur et en haut sur téléphone, où ils couvriraient les boutons d’action). Vérifier qu'ils ne recouvrent pas les notifications.

**6. Ménage.** Supprimer `LowStockAlert.tsx`, `LowStockAlertSkeleton.tsx` et `KpiCard.tsx`, qu'aucun écran n'utilise.

**Acceptation**
- Un paiement « Payé » est vert et « Remboursé » mauve, dans la liste, la fiche et le tableau de bord.
- Aucune classe `bg-blue-100`, `bg-orange-100` ou équivalente ne reste dans les deux configurations de statut.
- Textes et badges atteignent un contraste de 4,5:1 ; bords de champ et focus, 3:1.
- Tous les écrans sont relus à 390 et 1280 px : aucun bouton coupé ni débordement dû à la nouvelle taille.

### U2 — Tournée du livreur et atelier

#### Tournée du livreur

Maquettes : `09-Tournees-et-caisse/B5-Tournee`. Fichier : [CourierTour.tsx](../apps/admin/src/components/shared/Tour/CourierTour.tsx).

1. **Somme à encaisser** dans un `AmountBox` ocre. Déjà payé : `Notice` sarcelle « Déjà payé : rien à encaisser. »
2. **Hors ligne** : badge ocre près du titre. Les actions en attente d'envoi passent dans une `Notice` ocre.
3. **Boutons** de 56 px de haut. Icônes téléphone sur « Appeler », repère sur « Itinéraire », coche sur « Remis à… ».
4. **Textes** à 16 px au moins ; adresse et nom du lieu en gras, à 18 px.
5. **Statuts** en badges : En route (mauve), Livrée (sarcelle), Absent et Annulée (rouge).
6. **Arrêt ouvert** avec un bord vert ; les autres en bord gris.
7. **« Remise au destinataire » et « Non remis »** s'ouvrent dans une feuille en bas de l'écran, avec un bouton fermer. La case « J'ai reçu… » est sur fond ocre.
8. **Fin de tournée** : « À remettre à la boutique » dans un `AmountBox` ocre.

À conserver : la file hors ligne, la case à recocher si la somme change, « Remis à » laissé vide pour que le livreur saisisse le vrai nom. Une mise à jour en arrière-plan ne ferme pas la feuille et n'efface pas la saisie.

#### Atelier

Maquettes : `08-Atelier-du-jour/B3-Atelier`. Fichier : [WorkshopBoard.tsx](../apps/admin/src/components/shared/Workshop/WorkshopBoard.tsx).

1. **Jour** : `DayNavigator` avec « Aujourd'hui » au centre, à la place du champ date.
2. **Fraîcheur** : badge sarcelle « À jour · 8 h 12 ». Si la lecture échoue ou si l'appareil est hors ligne : badge ocre « Mise à jour interrompue », `Notice` « Les commandes affichées datent de 8 h 12. Les boutons reviennent avec la connexion. » et boutons d'avancement désactivés. Si l'appareil est en ligne, la `Notice` dit que l'atelier n'a pas pu être actualisé et propose « Réessayer ».
3. **Mobile (moins de 768 px)** : onglets « À préparer · 2 », « En cours · 1 », « Prêt · 1 ». Une seule colonne à la fois. L'onglet choisi reste après une mise à jour.
4. **Tiges du jour** : section repliable. Badge rouge « Il manque 4 pivoines » ou sarcelle « Stock suffisant », visible même repliée. Ouverte d'office s'il manque des tiges. Une tuile par fleur : « 12 à sortir · 8 en stock », en rouge s'il en manque. Préciser que le stock est celui des deux boutiques, comme le prévoit le [plan](plan-developpement.md).
5. **Carte de commande**, dans cet ordre : échéance et n°, mode et zone, bouquets et composition, consigne, message de la carte, impressions, actions.

   | Élément | Rendu |
   |---|---|
   | Échéance | « Avant 14 h » en badge neutre ; ocre dans la dernière heure ; « En retard · avant 9 h » rouge, avec bord de carte rouge |
   | Mode | Icône et « Livraison · Midoun » ou « Retrait » |
   | Consigne | `Notice` ocre |
   | Message | Fond rose pâle, Playfair italique. Sans signature : « Ne pas signer » en rouge |
   | Impressions | Icône imprimante, « Carte » et « Fiche » |

6. **Actions** : « Commencer », « Prêt », « Remettre en cours ». Dans « En cours », le retour est un bouton rond nommé « Remettre à préparer » pour les lecteurs d'écran.
7. **Annuler le dernier geste** : barre verte en bas, « n° 015 marquée “Prête” · Annuler ». Elle reste jusqu'au geste suivant, au changement de jour ou de boutique. Elle utilise le retour en arrière qui existe dans l'API ; si la commande a changé entre-temps, le refus s'affiche.
8. **Commande annulée** : carte rouge « Annulée : ne pas préparer » avec le détail et « J'ai vu ». Placée en tête de la première colonne, et au-dessus des onglets sur mobile. L'API ne dit pas dans quelle colonne elle se trouvait.
9. **Refus de l'API** (stock insuffisant, commande déjà avancée) : boîte de dialogue avec le message reçu et « Fermer ».
10. **États** : squelette au chargement, « Aucun bouquet en cours » dans une colonne vide, « Aucune commande ce jour » si tout est vide.

**API.** Ajouter `deliveryZone` à `WorkshopOrderDto`, vide pour un retrait. Mettre à jour le test qui contrôle la réponse champ par champ, puis lancer `pnpm api:types`.

**Acceptation**
- À 390 px, le livreur voit la somme à encaisser sans ouvrir de détail sur l'arrêt en cours.
- Hors ligne, une remise saisie reste dans la file et part au retour du réseau, une seule fois.
- « Prêt » puis « Annuler » remet la commande en cours. « Commencer » puis « Annuler » rend les tiges au stock.
- Réseau coupé : l'atelier garde les commandes à l'écran et n'accepte aucun geste.
- « J'ai vu » masque l'annulation, y compris après rechargement.
- La réponse de l'atelier ne contient ni montant, ni téléphone, ni adresse.

### U3 — Fiche commande, remises, remboursement

#### Fiche commande

Maquettes : `10-Ecrans-existants-redessines/A1`, `A7`. Fichiers : [OrderDetail .tsx](../apps/admin/src/components/shared/Order/OrderDetail%20.tsx), [OrderNow.tsx](../apps/admin/src/components/shared/Order/OrderNow.tsx), [OrderPaymentsPanel.tsx](../apps/admin/src/components/shared/Order/OrderPaymentsPanel.tsx).

1. **Titre** : « Commande n° A35F32 ». Dessous : référence complète et nom du client.
2. **Carte « maintenant »** : statut, créneau, mode, action suivante, Appeler, Déplacer, WhatsApp si besoin, note. Bord vert.
3. **Carte argent, affichée une seule fois** : `AmountBox` ocre s'il reste à payer ou à rembourser, sarcelle pâle si tout est soldé ; puis « Encaisser », « Appliquer une remise » en lien, et l'historique. À droite sur ordinateur, juste sous la carte « maintenant » sur mobile.
4. **« Encaisser »** remplace « Enregistrer un paiement », y compris dans le titre de la fenêtre. Un seul bouton par écran. « Enregistrer un acompte » reste pour une pré-commande, « Encaisser le mandat » pour un mandat attendu.
5. **Cadeau** : carte rose pâle séparée, avec destinataire, téléphone et message en italique. Si l'envoi est anonyme : « Ne pas dire qui offre » en rouge.
6. **Livraison et client** réunis, adresse visible sans dépliage.
7. **Repli** : sur ordinateur, Articles et Encaissements sont ouverts ; sur mobile, Livraison et Articles sont repliés avec un résumé.
8. **Déplacer** s'ouvre dans un volet à droite, ou une feuille en bas sur mobile. Le dépassement n'est proposé que si le créneau choisi est complet.
9. **« Annuler la commande »** devient un lien rouge en bas de page. Dans la fenêtre, le montant encaissé passe dans un `AmountBox` ocre et le motif dans un champ de plusieurs lignes.
10. **Commande introuvable** : bouton « Voir les commandes », sans parler d'URL.
11. Renommer le fichier `OrderDetail .tsx` sans l'espace.

Sur mobile, la maquette place la somme dans la carte « maintenant ». Une carte voisine évite d'écrire deux fois le même bloc dans la page.

#### Remises (DU1)

Aujourd'hui, le même pourcentage donne deux résultats :

| Écran | Base du calcul | 10 % sur 100 TND d'articles et 10 TND de livraison |
|---|---|---|
| [Fiche commande](../apps/admin/src/components/shared/Order/ApplyDiscountModal.tsx) | Articles | 10,000 TND |
| [Commande sur place](../apps/admin/src/components/shared/Order/CreateWalkInOrderModal.tsx) | Articles et livraison | 11,000 TND |
| [Confirmation d'une réservation](../apps/admin/src/components/shared/Order/ConfirmDraftOrder.tsx) | Total avant remise | 11,000 TND |

1. Un seul calcul, partagé par les trois écrans : pourcentage et plafond sur les articles.
2. L'API refuse une remise supérieure aux articles, dans les trois opérations ([order-amounts.ts](../apps/backend/src/orders/order-amounts.ts)). Aujourd'hui, la confirmation d'une réservation accepte une remise trop grande et met le total à zéro sans prévenir : elle doit la refuser.
3. Le libellé devient « Remise sur les articles » partout.
4. Ajouter un champ « Motif » aux deux écrans qui n'en ont pas, et `discountNotes` à leurs deux DTO. Le motif s'affiche déjà dans la fiche.
5. Les commandes existantes gardent leur montant.
6. La remise liée à un encaissement suit la même règle : elle porte sur les articles et ne touche pas la livraison. Le plafond d'une remise de commande tient compte de celles déjà accordées à l'encaissement.

#### Commande sur place

- Ajouter le champ **Adresse** pour une livraison, comme dans la réservation. L'API l'accepte déjà.
- Présenter zones et créneaux comme la réservation : cartes plutôt que listes.
- « Email invalide » devient « Adresse e-mail invalide », comme le demande le [plan](plan-developpement.md).

L'écran reste une fenêtre : en faire une page n'apporte pas assez pour justifier le changement.

#### Remboursement et mandat

Maquettes : `A3`, `A8`. Fichiers : [OrderRefunds.tsx](../apps/admin/src/components/shared/Order/OrderRefunds.tsx), [OrderTransfers.tsx](../apps/admin/src/components/shared/Order/OrderTransfers.tsx).

1. « Rembourser » en bouton principal, puis « Clore sans rembourser » en lien.
2. « À rembourser » affiché une seule fois, dans la carte argent.
3. Écriture corrigée : barrée, en rouge. Rappeler « Correction possible le jour même seulement ».
4. Mandat : bouton « Copier » près de la référence, statut en badge, trop-perçu ou montant insuffisant en `Notice` ocre.

**Acceptation**
- « Reste à payer » et « Encaisser » apparaissent chacun une fois, à 390 comme à 1280 px.
- 10 % sur 100 TND d'articles et 10 TND de livraison donnent 10,000 TND dans les trois écrans.
- Une remise supérieure aux articles est refusée par l'API avec un message clair, dans les trois opérations.
- Le motif saisi sur place ou à la confirmation se lit dans la fiche.
- Aucun total de commande existante ne change.

### U4 — Listes, tableau de bord et menu

Maquettes : `02-Tableau-de-bord-et-revenus`, `03-Commandes/Liste.png`, `04-Catalogue-et-stock/Produits.png`.

**Commandes** ([OrdersTable.tsx](../apps/admin/src/components/shared/Order/OrdersTable.tsx))
1. Dates : « Aujourd'hui », « Demain, 5 déc. », « Sam. 12 déc. » ; année seulement si elle diffère. Création avec l'heure. Jours comptés à l'heure de Tunis.
2. Pied de liste : « 1–8 sur 126 commandes » et pages numérotées, comme dans Bouquets.
3. Recherche, filtres et page gardés dans l'adresse : revenir d'une fiche retrouve la liste telle quelle. Changer un filtre ramène à la page 1.
4. « ≈ » devant le montant provisoire d'une pré-commande.
5. En cas d'erreur, `ListError` remplace le tableau. Liste vide sans filtre : proposer « Commande sur place » ; avec filtre : « Réinitialiser ».

**Produits** ([InventoryView.tsx](../apps/admin/src/components/shared/Inventory/InventoryView.tsx), [InventoryFiltersBar.tsx](../apps/admin/src/components/shared/Inventory/InventoryFiltersBar.tsx))
1. L'alerte cite les trois premiers produits, puis « et 2 autres ». Utiliser le filtre de stock faible existant.
2. Barre réduite à : recherche, Tous / Stock faible / Rupture, unité, réinitialiser. Tri, prix et disponibilité passent dans un bouton « Plus de filtres », qui indique combien sont actifs.
3. Prix et valeurs alignés à droite, ici et dans Bouquets.
4. « Nouveau produit » et « Mettre à jour » : volet à droite, feuille en bas sur mobile. Stock maximum placé à côté du stock initial.

**Tableau de bord**
1. « En attente » et « À livrer aujourd'hui » ouvrent la liste des commandes filtrée. Dépend du point 3 de Commandes. **API** : filtre `toDeliver` sur la liste, pour qu'elle montre les commandes que le compteur compte.
2. « Stock faible » : badge ocre « À réapprovisionner ».
3. Montant principal en Playfair 36 px.

**Paiements du jour** ([DailyPaymentsModal.tsx](../apps/admin/src/components/shared/Order/DailyPaymentsModal.tsx))
1. En tête, « Total encaissé » sur fond rose, puis payées, acomptes et nombre de commandes.
2. Dessous, une section « Caisses » : remboursé, net, espèces, chez les livreurs, détail par boutique. Aucun chiffre actuel n'est supprimé.
3. Bouton « Fermer » en bas, croix en haut.

**Menu** ([Sidebar.tsx](../apps/admin/src/components/shared/Sidebar/Sidebar.tsx))

| Groupe | Entrées |
|---|---|
| Quotidien | Tableau de bord, Commandes, Atelier, Tournées, Caisse des livreurs |
| Catalogue | Bouquets, Catégories, Couleurs, Produits |
| Gestion | Créneaux, Zones, Équipe, Réglages |

- Logo réduit, avec « Boura · by Cha » à la place de « Portal admin ».
- Rôle affiché sous le nom, à la place de l'e-mail.
- Boutons Fermer et Déconnexion de 44 px, nommés en français pour les lecteurs d'écran.
- Fleuriste et livreur gardent leur entrée unique, sans titre de groupe.

**Acceptation**
- Filtrer, aller page 2, ouvrir une fiche, revenir : mêmes filtres, même page.
- À 23 h 30 à Tunis, une livraison du lendemain affiche « Demain ».
- À 1280 × 800, un admin voit les 13 entrées du menu sans défiler.
- La somme des caisses affichées ne change pas.

### U5 — Tournées, caisse, équipe et finitions

**Tournées** (`B4-Affectation`, [ToursBoard.tsx](../apps/admin/src/components/shared/Tours/ToursBoard.tsx))
1. `DayNavigator`, puis créneaux en pastilles ; actif en rose avec bord vert.
2. Livreurs en pastilles, avec « jusqu'au 31/12 ». Un accès fermé est signalé et ne peut pas être choisi pour une nouvelle affectation.
3. Statut de la commande en badge ; somme en espèces en gras ; carte cochée avec bord vert ; rang dans un rond rose.
4. Échec de livraison et cadeau non réglé en `Notice` rouge.
5. Sur mobile, deux temps : cocher, puis « Composer la tournée · 3 » pour ordonner.

**Caisse** (`B6-Caisse`, [CashBoard.tsx](../apps/admin/src/components/shared/Cash/CashBoard.tsx))
1. « En caisse » sur fond rose pâle ; montants en Playfair 36 px.
2. Sur ordinateur, remises à gauche et journal à droite. Le journal bascule entre « En caisse » et « Chez les livreurs ».
3. Compte juste en `Notice` sarcelle, écart en `Notice` rouge. Badge ocre « Chez le livreur ».
4. Remboursements en rouge.
5. Afficher « Saisi par… ». **API** : ajouter le nom de l'auteur aux encaissements et aux remboursements du journal ; vide pour l'historique.

**Équipe** (`11-Equipe-et-WhatsApp/B7`, [TeamPanel.tsx](../apps/admin/src/components/shared/Team/TeamPanel.tsx))
1. Tableau à partir de 1024 px (nom, rôle, accès, dernière connexion, état), cartes en dessous.
2. État en badge : Actif (sarcelle), Accès terminé (ocre), Accès coupé (rouge).
3. Rôle choisi parmi trois cartes, avec sa description.
4. Bouton « Copier » à côté de « Proposer ». Il est inactif si le champ est vide.
5. Coupure d'un livreur en course : `Notice` ocre, puis « Réaffecter les livraisons », « Voir la remise de caisse », « Couper quand même » en rouge plein, « Annuler ».

**Finitions**

| Écran | À faire |
|---|---|
| Créneaux (`A4`) | « Fermer la journée » en contour rouge, près de la date. Complet en ocre, Dépassé en rouge, avec icône |
| Zones (`A5`) | État en badge : Proposée, Désactivée, Masquée. Icône sur « Ajouter une zone » |
| Réservation (`A6`) | Créneau complet en `Notice` ocre |
| WhatsApp (`B8`) | Message choisi en rose avec bord vert ; texte sur fond sarcelle pâle ; envoi bloqué en `Notice` rouge |
| Catégories, couleurs | Refus de désactivation en `Notice` ocre |
| Réglages (`A9`) | Type d'e-mail en gras, cause de l'échec en rouge |

**Acceptation**
- À 390 px, une tournée de trois arrêts se compose et s'ordonne sans défilement horizontal.
- Une remise avec écart et sans note reste refusée.
- Le journal montre l'auteur d'un encaissement saisi aujourd'hui ; une ligne ancienne sans auteur s'affiche normalement.
- Couper un livreur avec de l'argent sur lui affiche la somme avant le bouton rouge.

## 6. Tests et recette

- **Parcours navigateur** : `apps/client/tests/admin-orders-pilot.mjs` vérifie des libellés que cette spec change (« Enregistrer un paiement », « Marquer prêt », « Revenir »). Les mettre à jour dans la même pull request, sans retirer de vérification.
- **Remises** : cas ajoutés à `order-amounts.spec.ts`, puis sur PostgreSQL pour les trois opérations.
- **API modifiée** (U2, U3, U4, U5) : `pnpm api:types` et tests de contrat dans la même pull request.
- **Accessibilité** : chaque écran touché est parcouru au clavier et à 390 px. Volets et feuilles se ferment avec Échap et rendent le focus au bouton d'origine.
- **Recette** : compléter [recette-admin-herbier.md](recette-admin-herbier.md) et joindre à la pull request une capture à côté de sa maquette.
- **Sur place** : essayer U2 sur la tablette de l'atelier et le téléphone d'un livreur, dehors, avant la mise en service.
