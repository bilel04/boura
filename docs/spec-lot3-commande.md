# Spec — Lot 3 : refaire la commande, puis l'ouvrir

| | |
|---|---|
| **Statut** | À valider — décisions ouvertes au § 6 |
| **Objectif** | Jalon M3 de la [roadmap](roadmap.md) : commande en ligne ouverte, pour un cadeau, à un créneau tenable, payée sans carte bancaire |
| **Périmètre** | `apps/backend`, `apps/admin`, `apps/client`, `packages/api-types` |
| **Source** | Règles données par la boutique le 23 décembre 2026, lecture de la branche `feat/lot2-s6-s7` (84d7293) et essais décrits au § 3 |
| **Dépend de** | [Lot 2](spec-lot2-socle.md) fusionné |
| **Date** | 23 décembre 2026 |

## 1. Besoin

Boura vend surtout des cadeaux : quelqu'un paie, quelqu'un d'autre reçoit, à un moment précis. La commande actuelle ne connaît qu'un client, une adresse et une heure libre.

**Règles données par la boutique**

| # | Règle | Tâches |
|---|---|---|
| R1 | Le nombre de bouquets par créneau se règle dans l'admin | C2 |
| R2 | Pas de paiement par carte. Un acheteur à l'étranger paie par mandat Western Union ou MoneyGram | C4 |
| R3 | L'équipe livre, et parfois un livreur extérieur | C7 |
| R4 | Un remboursement se fait en espèces | C1 |

**Règle du lot.** `ORDERING_ENABLED` reste fermé jusqu'à C9. Chaque PR laisse `develop` publiable, avec la vitrine et le back-office en service.

## 2. Hors périmètre

| Sujet | Où |
|---|---|
| Composer son bouquet, fêtes et précommandes, statistiques, site en anglais et en arabe | Lot 4 |
| Boîte des messages de contact, fiche client, lettre d'information | Lot 4 |
| Paiement par carte | Écarté par R2 |
| Suivi du livreur sur une carte, calcul d'itinéraire, application mobile | Écartés : quelques livraisons par jour sur une île |
| Annulation par le client sur le site | Il appelle ou écrit : l'annulation décide d'argent et de fleurs |
| Avoirs et bons d'achat | Non demandés (voir DC5) |

## 3. Ce que les essais ont montré

Essais sur l'API en local, commande ouverte, base PostgreSQL vide et un bouquet à 50 TND.

| Essai | Résultat | Tâche |
|---|---|---|
| Envoyer deux fois la même commande en même temps | **Deux commandes** | C3 |
| Livraison le 1er janvier 2020 | **Acceptée** | C2 |
| Livraison à 3 h du matin | **Acceptée** | C2 |
| Heure « midi » | **Erreur 500** | C2 |
| Commande avec `Karim@Example.test`, puis suivi avec la même adresse | **Introuvable (404)** : l'adresse est enregistrée telle quelle, mais cherchée en minuscules | C3 |
| Téléphone `+33612345678` | Refusé (400) : un acheteur à l'étranger ne peut pas commander | C3 |
| Retrait en magasin | Accepté : corrigé au lot 2 | — |

**Relevé dans le code**

| Constat | Tâche |
|---|---|
| Le mode de paiement choisi par le client n'est **jamais envoyé** à l'API. Un client qui choisit le virement est traité comme les autres. | C4, C5 |
| L'e-mail « Commande confirmée ! » part dès la création, alors que la boutique n'a rien validé. | C8 |
| Annuler une commande efface ses encaissements du journal de caisse et du tableau de bord, même si l'argent a été reçu un autre jour. | C1 |
| Un encaissement ne dit pas qui l'a saisi. | C1 |
| `totalAmount` n'inclut pas la livraison pour une commande web, et l'inclut pour une commande saisie. | C3 |
| Confirmer une commande sort les fleurs du stock tout de suite, même pour une livraison dans trois semaines ; la confirmation échoue si le stock **du jour** est trop bas. | C3 |
| Le rôle Fleuriste existe mais n'ouvre aucune route. | C6 |
| L'API gère les zones et les comptes ; l'admin n'a d'écran pour aucun des deux. | C2, C7 |

Le blocage sous charge et le suivi public trop bavard, cités par la spec du lot 1, ont été corrigés depuis.

## 4. Vue d'ensemble

| # | Tâche | Applications | Taille | Dépend de |
|---|---|---|---|---|
| C1 | Caisse : remboursements et annulations payées | backend, admin | Moyenne | DC5 |
| C2 | Créneaux, capacité et zones | backend, admin | Grande | DC1, DC2 |
| C3 | Modèle de commande : cadeau et saisie sûre | backend, admin | Grande | C2, DC3 |
| C4 | Paiement avant préparation : mandat, virement, boutique | backend, admin | Grande | C1, C3, DC4, DC6 |
| C5 | Tunnel de commande du site | client | Grande | C3, C4 |
| C6 | Atelier du jour | backend, admin | Moyenne | C3, DC7 |
| C7 | Livreurs et tournée | backend, admin | Grande | C1, C3, DC8, DC9 |
| C8 | Messages au client et suivi | backend, client | Moyenne | C4, C7 |
| C9 | Ouverture | toutes | Moyenne | toutes |

**Branches proposées**, dans l'ordre : C1 ; C2 + C3 ; C4 + C5 ; C6 + C7 ; C8 + C9. Un commit au moins par tâche.

C1 passe en premier parce qu'il sert dès maintenant : l'admin permet déjà de prendre des acomptes sur les commandes par téléphone, sans moyen de les rendre.

**Le parcours cible**

```
Site ─► place réservée ─┬─ paiement à la remise ─► À VALIDER ───────────┐
                        └─ paiement d'avance ───► EN ATTENTE DE PAIEMENT ┤
                              (délai dépassé ─► annulée, place rendue)  ▼
Téléphone, boutique ─────────────────────────────────────────────► CONFIRMÉE
                                                                        ▼
                         LIVRÉE ◄── tournée ou retrait ◄── PRÊTE ◄── EN PRÉPARATION
```

Un seul statut s'ajoute : `AWAITING_PAYMENT`. « En route » et « absent » appartiennent à la livraison (C7), pas à la commande.

## 5. Tâches

### C1 — Caisse : remboursements et annulations payées

**Principe.** L'argent reçu et l'argent rendu sont deux faits. Aucun n'efface l'autre.

**Table `order_refunds`**

| Colonne | Rôle |
|---|---|
| `id`, `order_id`, `amount`, `reason` | Quoi et pourquoi ; motif obligatoire |
| `handed_to` | Nom de la personne qui a reçu l'argent, si ce n'est pas l'acheteur |
| `refunded_at`, `created_by` | Quand et par qui |
| `voided_at`, `voided_by`, `void_reason` | Erreur de saisie : la ligne reste visible, barrée |
| `request_id` | Unique : un double clic ne rembourse pas deux fois |

Une table à part, plutôt que des montants négatifs dans `order_payments` : les sommes existantes restent justes sans être toutes relues.

**Travail**
1. Rembourser une somme, en espèces, partielle ou totale. Le total rendu ne dépasse jamais le total encaissé ; la commande est verrouillée pendant le calcul.
2. Autoriser le remboursement d'une commande livrée (réclamation) ou annulée. Il ne rouvre pas de reste à payer et ne change pas le statut.
3. Annuler une commande déjà payée demande un choix, sans valeur par défaut : **rembourser maintenant**, **rembourser plus tard**, ou **ne pas rembourser**, avec un motif. « Plus tard » place la commande dans une liste « À rembourser ».
4. Journal de caisse : garder les encaissements des commandes annulées, ajouter les sorties à leur date, et afficher encaissé, remboursé, net, puis **net en espèces**.
5. Tableau de bord : même règle. Le chiffre du jour est net des remboursements du jour.
6. Une erreur de saisie se corrige le jour même seulement, par « Annuler l'écriture ». Ensuite, la caisse du jour est close.
7. Enregistrer l'auteur de chaque encaissement (`created_by`), vide pour l'historique.
8. Rassembler les écritures dans `PaymentsService`, seul à toucher à ces deux tables.

**Acceptation**
- 60 TND encaissés lundi, rendus mercredi : lundi garde +60, mercredi affiche −60.
- Deux remboursements simultanés de 60 TND sur 60 TND encaissés : un seul passe.
- Annuler une commande payée sans choisir le sort de l'argent est refusé, par l'API comme par l'écran.
- Les lignes de caisse d'une commande déjà annulée réapparaissent à leur date.

**Précision de développement.** Seule une commande livrée ou annulée se rembourse : sur une commande en cours, le total encaissé resterait « payé ». C4 ouvrira le cas du mandat trop élevé. Une commande « à rembourser » peut être close sans (autre) remboursement, avec un motif. Avec « rendu maintenant », le montant affiché est vérifié avant d'être inscrit en caisse.

**À annoncer à la boutique.** Les journaux passés peuvent changer : des encaissements masqués y reviennent.

### C2 — Créneaux, capacité et zones

**Principe.** On vend des places, pas des tiges. Une fleur se remplace ; trente bouquets à 10 h ne se préparent pas.

**Tables**

| Table | Contenu |
|---|---|
| `delivery_slots` | Semaine type : jour, début, fin, places, « livraison », « retrait », actif |
| `slot_days` | Une date et un créneau : nombre de places particulier, `0` pour fermer, note |

- Une place vaut un bouquet, livré ou retiré : l'atelier est la limite (DC1).
- Une réservation sans article compte pour une place.
- Les places prises se **calculent** depuis les commandes non annulées. Aucun compteur à tenir, donc aucun écart possible.
- `slot_days` sert aussi de verrou : sa ligne est créée au besoin, puis verrouillée avant de compter.
- La commande garde l'identifiant du créneau **et ses heures**. Modifier la semaine type ne change pas une promesse faite.

**Quand un créneau est proposé**
1. Il reste assez de places pour tout le panier.
2. Il commence dans plus de *N* heures (réglage « délai de préparation »).
3. Pour le jour même : l'heure limite existante n'est pas passée, et **tous** les bouquets du panier sont « Livrable aujourd'hui ».
4. La date est dans les *N* prochains jours (réglage « réservation à l'avance »).

Tout se calcule à l'heure de Tunis, avec `shop-day.ts`.

**Travail**
1. `GET /slots?from&to&type&quantity` : public, limité en débit, renvoie les créneaux ouverts ou complets. Le nombre exact de places n'est affiché qu'à partir de trois restantes.
2. Réserver la place dans la transaction de la commande. Créneau rempli entre-temps : 409, avec un message qui invite à en choisir un autre.
3. Les commandes saisies dans l'admin consomment aussi des places. L'admin peut dépasser la capacité, après confirmation ; le site, jamais.
4. Déplacer une commande : nouveau créneau pris et ancien rendu dans la même transaction.
5. Écran « Créneaux » : semaine type, calendrier des exceptions, fermer un jour en un geste. Fermer un jour qui a des commandes les liste et n'en annule aucune.
6. Écran « Zones » : nom, tarif, active.
7. La page Livraison lit ces données : ses créneaux et tarifs « à compléter » disparaissent.

**Reprise.** `delivery_time` reste pour les commandes existantes, affichées « heure libre ». Elles n'ont pas de créneau et ne prennent pas de place ; l'admin peut leur en donner un.

**Acceptation**
- 30 commandes simultanées sur un créneau de 10 places : 10 passent, 20 reçoivent 409.
- Date passée, créneau inconnu, jour fermé ou horaire inventé : 400 ou 409, jamais 500.
- Annuler rend la place aussitôt.
- Une commande passée à 23 h 30 UTC est contrôlée avec la date de Tunis.

### C3 — Modèle de commande : cadeau et saisie sûre

**Colonnes ajoutées à `orders`**

| Colonne | Rôle |
|---|---|
| `is_gift` | Le bouquet est remis à quelqu'un d'autre |
| `recipient_name`, `recipient_phone` | Obligatoires pour un cadeau livré ; numéro tunisien |
| `card_message` | 300 caractères au plus, facultatif |
| `card_anonymous` | Ne pas dire qui offre |
| `slot_id`, `slot_start`, `slot_end` | Créneau (C2) |
| `payment_choice`, `payment_due_at` | Paiement (C4) |
| `client_request_id` | Unique : une même validation ne crée qu'une commande |
| `stock_taken_at` | Les fleurs sont sorties du stock |

**Travail**
1. **Double envoi.** Le site crée l'identifiant à l'ouverture du tunnel. Le même identifiant avec le même contenu renvoie la commande existante ; avec un contenu différent, 409.
2. **Adresse e-mail** enregistrée en minuscules et sans espaces, sur tous les chemins. Une migration convertit l'existant.
3. **Téléphone.** Acheteur : tout numéro international valide, enregistré au format `+216…`. Personne à joindre à la livraison : numéro tunisien. Une même bibliothèque valide des deux côtés.
4. **Total.** `totalAmount` signifie partout articles **et** livraison. Migration des commandes web, puis suppression de `grossOrderAmount`. À faire tant qu'aucune vraie commande web n'existe.
5. **Stock (DC3).** Les fleurs sortent au passage **en préparation**, et non plus à la confirmation. Une vente sur place les sort tout de suite. `stock_taken_at` empêche une double sortie. Le site ne contrôle le stock que pour une livraison le jour même.
6. **Historique.** Chaque changement de statut garde son auteur.
7. **Longueurs maximales** sur tous les textes reçus du public.
8. **Admin.** Mêmes champs cadeau et mêmes créneaux dans la saisie par téléphone.
9. **RGPD.** Le destinataire n'a rien demandé : son nom, son téléphone, l'adresse et le mot sont effacés 90 jours après la livraison ou l'annulation. L'export et la politique de confidentialité les mentionnent.

**Règle de discrétion.** L'acheteur seul reçoit les messages. Aucun prix ni nom d'acheteur anonyme n'apparaît sur la carte ou sur ce que voit le destinataire.

**Acceptation**
- Les essais du § 3 sont rejoués et donnent le résultat attendu.
- Deux envois simultanés du même identifiant : une commande, une place, un e-mail.
- Confirmer une commande pour dans trois semaines ne touche pas au stock ; l'annuler avant préparation non plus.
- Une commande confirmée **avant** la migration ne sort pas ses fleurs une seconde fois.

### C4 — Paiement avant préparation : mandat, virement, boutique

**Choix proposés**

| Choix | Quand |
|---|---|
| Espèces à la remise | Livraison à l'acheteur lui-même, ou retrait. Pas pour un cadeau livré : le destinataire paierait son cadeau (DC4) |
| Paiement en boutique avant la livraison | Toujours |
| Virement bancaire | Toujours |
| Mandat Western Union ou MoneyGram | Toujours ; mis en avant pour un numéro étranger |

L'API contrôle ces règles, pas seulement l'écran.

**Parcours d'un mandat**
1. La commande est créée en `AWAITING_PAYMENT`, sa place réservée.
2. La page de suivi affiche le nom du bénéficiaire et le montant **en dinars à recevoir** : change et frais restent à la charge de l'expéditeur.
3. L'acheteur saisit sur cette page le service, la référence et le nom de l'expéditeur. L'équipe est alertée.
4. L'équipe retire l'argent à l'agence, puis saisit le montant reçu : l'encaissement est écrit et la commande passe `CONFIRMED`.

**Table `money_transfers`** : commande, service, référence, expéditeur, pays, statut (`DECLARED`, `COLLECTED`, `REJECTED`), encaissement lié, auteur, dates.

**Délai de paiement**
- Échéance : *N* heures après la commande (réglage, 48 h), et au plus tard le délai de préparation avant le créneau. Un créneau trop proche n'est pas proposé avec un paiement d'avance.
- Un rappel part à mi-délai. À l'échéance, la commande est annulée et la place rendue, par la file de tâches (nouveau paramètre `runAt`).
- **Un paiement déclaré n'est jamais annulé automatiquement** : l'équipe reçoit une alerte et décide.

**Écarts de montant**

| Cas | Suite |
|---|---|
| Reçu moins que prévu | Encaissement partiel ; l'équipe appelle, puis confirme ou annule |
| Reçu plus que prévu | Accepté pour un mandat ; l'écart s'affiche « À rendre » et se règle par C1 |
| Référence refusée par l'agence | L'acheteur est prévenu, peut corriger, et reçoit un nouveau délai |

**Sécurité.** La référence permet de réclamer l'argent. Elle n'est visible que du rôle Admin, n'apparaît dans aucun e-mail, alerte ou journal technique, et se réduit à ses quatre derniers caractères une fois l'argent reçu.

**Autres points**
- Ajouter `WESTERN_UNION` et `MONEYGRAM` aux moyens d'encaissement. `CARD` disparaît des choix proposés et reste lisible pour l'historique.
- Bénéficiaire et RIB se règlent dans l'admin. S'ils sont vides, le choix n'est pas proposé. Les réglages actuels n'acceptent que des nombres : c'est à étendre.
- Le net en espèces du journal compte un mandat comme des espèces, puisque l'argent est retiré à l'agence.
- Ajout de décembre 2026 : l'admin encaisse aussi par D17 et par mandat poste (`D17`, `MANDAT_POSTE`). Le mandat poste compte comme des espèces, D17 non. Le choix de l'acheteur sur le site ne change pas.

**Acceptation**
- Expiration et saisie du paiement au même instant : la commande est confirmée ou annulée, jamais les deux.
- La référence ne sort dans aucune réponse publique, aucun e-mail et aucun journal (test automatisé).
- Sans paiement, la place est rendue à l'échéance, même si l'API a redémarré entre-temps.

### C5 — Tunnel de commande du site

**Étapes** : Pour qui → Quand et où → Vos coordonnées et paiement → Vérification.

**Travail**
1. Demander d'abord « Pour vous ou pour offrir ? » : la réponse décide des champs suivants.
2. Mot sur la carte, avec aperçu et nombre de caractères restants.
3. Calendrier des jours ouverts, puis créneaux avec leur état.
4. Téléphone avec choix du pays.
5. Paiements proposés selon les règles de C4, avec une phrase qui dit ce qui se passe ensuite.
6. Envoyer réellement à l'API tous les choix du formulaire.
7. Sur 409, garder la saisie et ramener à l'étape concernée : créneau complet ou prix changé.
8. Garder le brouillon dans l'onglet (`sessionStorage`), effacé après la commande.
9. Reprendre les quatre écrans masqués avec les composants de la refonte (E4 de la roadmap). La page du tunnel est découpée par étape.
10. Accepter les CGV par une case non cochée.

**Acceptation**
- Parcours complet en mobile, au clavier et avec un lecteur d'écran.
- Recharger la page au milieu du tunnel ne perd rien et ne crée pas de seconde commande.
- Tests de fumée étendus : cadeau et mandat, retrait payé en boutique, créneau devenu complet.

### C6 — Atelier du jour

Un écran que la fleuriste garde ouvert, sur tablette.

1. Colonnes « À préparer », « En cours », « Prêt », triées par heure de créneau ; jour courant par défaut, autres jours accessibles.
2. Par commande : bouquets et composition, mot à écrire, notes, livraison ou retrait, heure limite. **Ni montant, ni téléphone, ni adresse e-mail.**
3. Faire avancer une commande d'un geste, avec retour possible tant qu'elle n'est pas partie.
4. Total des tiges nécessaires pour la journée, comparé au stock : la fleuriste voit ce qui manque avant de commencer.
5. Impression de la carte et de la fiche de préparation.
6. Le rôle Fleuriste ouvre cet écran, et lui seul (DC7).
7. Mise à jour en direct par la passerelle existante, avec un canal par rôle : une fleuriste ne reçoit pas les alertes de caisse.

**Acceptation**
- Un compte Fleuriste reçoit 403 sur toute autre route. Le test `api-exposure` liste les routes de chaque rôle.
- Stock insuffisant au passage en préparation : le produit manquant est nommé, et l'admin peut passer outre après correction du stock.

### C7 — Livreurs et tournée

**Comptes.** Nouveau rôle `COURIER`, pour l'équipe comme pour un livreur extérieur, avec une date de fin d'accès facultative. Les sessions en base (lot 2) coupent l'accès immédiatement.

**Tables**

| Table | Contenu |
|---|---|
| `deliveries` | Commande, livreur, ordre, statut (`ASSIGNED`, `OUT`, `DELIVERED`, `FAILED`), remis à, motif d'échec, dates |
| `cash_handovers` | Livreur, montant attendu, montant compté, reçu par, date |

**Travail**
1. Admin : affecter les commandes d'un créneau à un livreur et les ordonner.
2. Écran « Ma tournée », pour téléphone : adresse, repère, bouton d'appel, lien vers l'application de cartes, montant à encaisser s'il y en a un.
3. Actions : « Je pars », « Remis à… », « Absent » avec motif. Livrer passe la commande `DELIVERED`.
4. Un échec garde la commande `READY` et alerte l'équipe, qui replanifie. Des frais de seconde présentation peuvent s'ajouter au total, comme l'annonce la page Livraison.
5. Un livreur ne voit que ses livraisons du jour. Dès qu'une livraison est faite, l'adresse et le téléphone disparaissent de son écran.
6. **Argent encaissé.** Le livreur encaisse le montant exact, écrit comme un encaissement à son nom, « chez le livreur ». La remise à la boutique le solde. Un écart entre attendu et compté demande une note et reste visible.
7. Le journal sépare « en caisse » et « chez les livreurs ».
8. Perte de réseau : l'action est gardée et renvoyée, avec un identifiant qui empêche le doublon.
9. Écran « Équipe » : créer un compte, choisir un rôle, couper un accès. Aligner au passage le mot de passe d'une modification de compte (6 caractères aujourd'hui) sur celui de la création (12).

**Acceptation**
- Un livreur qui demande la livraison d'un autre reçoit 404.
- Couper un accès ferme la session ouverte sur le téléphone à la requête suivante.
- Livraison validée deux fois : une seule livraison, un seul encaissement.
- La somme « en caisse » et « chez les livreurs » égale les encaissements en espèces, moins les remboursements.

### C8 — Messages au client et suivi

| Moment | Message |
|---|---|
| Commande reçue | « Nous avons bien reçu votre commande », avec les consignes de paiement s'il est attendu d'avance |
| Mi-délai de paiement | Rappel |
| Confirmée | « Commande confirmée » : **seulement** à ce moment |
| Partie en livraison | « En route » |
| Livrée | « Remis à… » : la preuve qu'attend un acheteur à l'étranger |
| Annulée | Motif, et ce que devient l'argent |
| Remboursée | Montant et date |

1. Tous passent par la file de tâches, écrits dans la transaction du changement. Une clé par commande et par étape évite les doublons.
2. Un message devenu faux ne part pas : l'état de la commande est relu avant l'envoi.
3. Sans adresse e-mail (commande par téléphone), l'admin propose un bouton WhatsApp avec le texte prêt. L'envoi reste manuel.
4. La page de suivi affiche l'étape, le créneau, le paiement attendu et la remise. Son lien reste valable 90 jours après la livraison.
5. Le jeton de suivi passe dans le fragment de l'adresse (`#token=`), comme pour l'export RGPD : il n'arrive plus dans les journaux de l'hébergeur.

*Suite :* le nouveau rendu de « Commande reçue » et l'IBAN sont décrits dans [spec-emails.md](spec-emails.md).

**Acceptation**
- Aucun message ne dit « confirmée » avant la validation de la boutique.
- Aucun message n'est adressé au destinataire d'un cadeau.

### C9 — Ouverture

**Avant la bascule**
- [ ] Créneaux, capacités, zones et tarifs réels saisis.
- [ ] Bénéficiaire et RIB saisis, ou choix masqués.
- [ ] Accord des agences Western Union et MoneyGram obtenu (DC6).
- [ ] CGV (articles 5 à 10), page Livraison et politique de confidentialité mises à jour et relues par un juriste.
- [ ] Mentions « à compléter » des CGV remplies.
- [ ] Sauvegarde faite, restauration essayée.

**Recette en production, avec de vraies personnes**
- [ ] Cadeau payé par mandat, de la commande à « Remis à… ».
- [ ] Retrait payé en boutique.
- [ ] Livraison à soi-même, payée au livreur, puis remise de caisse.
- [ ] Annulation d'une commande payée et remboursement le lendemain.
- [ ] Commande non payée, expirée, place rendue.
- [ ] Créneau rempli par téléphone, affiché complet sur le site.

**Bascule.** Ouvrir l'API d'abord (`ORDERING_ENABLED`), puis le site (`NEXT_PUBLIC_ORDERING_ENABLED`). Commencer par une petite capacité et l'augmenter après une semaine.

**Retour arrière.** Refermer l'interrupteur. Les commandes en cours, leur suivi, l'atelier et la tournée continuent de fonctionner ; un test le vérifie.

## 6. Décisions à valider

| # | Question | Proposition | Bloque |
|---|---|---|---|
| DC1 | Une seule limite par créneau, ou une pour l'atelier et une pour la livraison ? **Validée le 23 décembre 2026.** | **Une seule**, en bouquets, livraisons et retraits confondus. À séparer si les livraisons deviennent la vraie limite. | C2 |
| DC2 | Quels créneaux, combien de bouquets, quel délai de préparation ? **Validée le 23 décembre 2026.** | Point de départ, à corriger par la boutique : 9 h–12 h, 14 h–18 h, 18 h–21 h ; 5 bouquets chacun ; 3 h de préparation ; 60 jours à l'avance. | C2 |
| DC3 | Quand les fleurs sortent-elles du stock ? **Validée le 23 décembre 2026.** | **Au début de la préparation.** Aujourd'hui à la confirmation, ce qui bloque une commande pour dans trois semaines. Annuler une commande confirmée n'a alors plus de stock à rendre ; la règle du lot 1 reste la même ensuite. | C3 |
| DC4 | Un cadeau peut-il être payé à la livraison ? | **Non** : le livreur demanderait l'argent au destinataire. Paiement en boutique, virement ou mandat. | C4 |
| DC5 | Comment rendre en espèces à un acheteur à l'étranger ? **Validée le 23 décembre 2026.** | En boutique, à une personne qu'il désigne par écrit ; son nom est noté. S'il n'a personne sur place : mandat retour, frais déduits, enregistré comme une sortie d'espèces. À écrire dans les CGV. | C1 |
| DC6 | Western Union et MoneyGram acceptent-ils des ventes ? | **À demander aux agences, par écrit, avant de développer C4.** Je n'ai pas trouvé leurs conditions pour la Tunisie. [Celles de Western Union en Autriche](https://www.westernunion.com/at/en/terms-conditions.html) réservent les virements sur compte à un usage personnel. En cas de refus, le reste du lot tient : le virement couvre le même parcours. | C4 |
| DC7 | Que voit une fleuriste ? | L'atelier seulement, sans montant ni coordonnées. Si l'équipe se limite au gérant, garder l'écran et ignorer le rôle. | C6 |
| DC8 | Compte ou simple lien pour un livreur extérieur ? | **Compte**, avec une date de fin. Un lien partagé sur WhatsApp donnerait les adresses à quiconque le reçoit. | C7 |
| DC9 | Le livreur extérieur garde-t-il sa course sur l'argent encaissé ? | Non : il remet tout, et la boutique le paie à part. Sinon, la remise de caisse doit gérer une retenue. | C7 |
| DC10 | Photo du bouquet à la remise ? | Pas dans ce lot : « Remis à… » suffit, et une photo peut montrer une personne ou un domicile. | — |

**La plus urgente : DC6, parce que la réponse dépend de tiers.**

## 7. Livraison et risques

| Risque | Parade |
|---|---|
| L'agence refuse les mandats commerciaux | DC6 avant C4 ; le virement utilise le même parcours |
| Un calcul de caisse change | Scénario de référence du lot 2 rejoué ; seuls les écarts prévus par C1 sont acceptés |
| La migration de `totalAmount` fausse d'anciennes commandes | Contrôle avant et après : articles + livraison − remises = total final ; arrêt au premier écart |
| Trop de commandes à l'ouverture | Capacité basse au départ ; fermeture d'un jour en un geste |
| Des adresses et des numéros circulent chez un tiers | Accès limité au jour, masqué après remise, coupé immédiatement |
| Une migration empêche le retour arrière | Ajouter d'abord, supprimer dans une livraison suivante, comme au lot 2. La conversion de `totalAmount` fait exception : sauvegarde juste avant |

**Tests.** Places, paiements, remboursements et remises de caisse sont testés sur un vrai PostgreSQL, y compris en simultané. Le contrat de l'API couvre chaque nouvelle route.

## 8. Terminé quand

- Les neuf tâches sont fusionnées et la CI est verte sur `develop`.
- Les essais du § 3 donnent tous le résultat attendu.
- La recette de C9 est cochée en production, et la commande en ligne est ouverte.
- Un mandat, un remboursement et une remise de caisse réels se retrouvent, au dinar près, dans le journal.

## Précisions apportées au développement (C2 et C3)

- Le site n'affiche le nombre de places restantes qu'à partir de 3 places ou moins.
- Une commande sans bouquet (réservation) occupe une place.
- Le destinataire d'un cadeau se saisit dans l'admin ; sur le site, il vient avec C5.
