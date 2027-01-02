# Plan de développement

Mis à jour le 24 décembre 2026. Ce plan réunit les quatre lots d'origine et les maquettes du 23 décembre : il dit ce qui est fait, ce qui reste et dans quel ordre. Le détail d'une tâche reste dans la spec de son lot ; pour C5 à C9, ce plan s'y ajoute et l'emporte en cas d'écart.

Sources : specs [lot 1](spec-lot1-mise-en-ligne.md), [lot 2](spec-lot2-socle.md) et [lot 3](spec-lot3-commande.md) ; planches LS0 à LS8 du canvas « Boura Admin » et leurs cinq documents, comparés au code de C4.

## 1. Vue d'ensemble

| Lot | Contenu | État |
|---|---|---|
| 1. Mettre la vitrine en ligne | T1 à T10 | Code fusionné. Reste la mise en ligne elle-même, selon [mise-en-ligne.md](mise-en-ligne.md) |
| 2. Refaire le socle | S1 à S7 | Terminé |
| 3. Refaire la commande, puis l'ouvrir | C1 à C13 | **En cours** : C1 à C4 fusionnées, neuf tâches à faire |
| 4. Développer les ventes | V1 à V7 | À faire, ni spec ni maquette |

**Attention aux numéros.** Claude Design a rangé ses maquettes en « lots 1 à 5 ». Ce ne sont pas ceux du projet : ces cinq groupes entrent tous dans le **lot 3**.

### Ce qui reste du lot 3, dans l'ordre

C5 à C9 viennent de la spec. C10 à C12 viennent des maquettes et des vérifications du code. C13 vient des réponses du 24 décembre : il y a deux ateliers.

| Ordre | Tâche | Contenu | Maquettes (groupe Claude Design) | Taille | Dépend de |
|---|---|---|---|---|---|
| 1 | C10 | Correctifs préalables | — | Petite | — |
| 2 | C13 | Deux boutiques : créneaux, zones, caisses | aucune | Moyenne | C10 |
| 3 | C5 | Tunnel de commande et suivi | B1, B2 (1) | Grande | C13 |
| 4 | C11 | Fiche commande de l'admin | A1, A2, A3, A7, A8 (4) | Moyenne | C13 |
| 5 | C6 | Atelier et équipe | B3 (2), B7 (5) | Grande | C13 |
| 6 | C7 | Tournées et caisse des livreurs | B4, B5, B6 (3) | Grande | C11, C6 |
| 7 | C8 | Messages au client | B8 (5) | Moyenne | C5, C11, C7 |
| 8 | C12 | Réglages et page Livraison | A4, A5, A6, A9, A10 (4) | Moyenne | C13 |
| 9 | C9 | Ouverture | — | Moyenne | C5 à C8, C11, et A10 |

**Ajout du 28 décembre 2026.** Les user stories EM1 à EM4 complètent C8 et l'écran Équipe : IBAN, nouvel e-mail « Commande reçue », accès envoyé à un nouveau membre. Elles sont développées, pas encore livrées ; détail dans [spec-emails.md](spec-emails.md).

Une branche et une pull request par tâche.

**Pourquoi cet ordre**
- C13 passe avant les écrans : la boutique apparaît dans presque tous, et l'ajouter après obligerait à les reprendre.
- C5 passe tôt : sans tunnel, rien n'entre dans le reste de la chaîne.
- C11 vient avant C7 et C8 : l'affectation et le bouton WhatsApp s'ajoutent à la nouvelle carte de la fiche commande.
- L'écran Équipe (B7) avance de C7 à C6 : l'atelier ne sert à rien si l'on ne peut pas créer le compte de la fleuriste. Le rôle Livreur s'y ajoute en C7.
- C12 améliore des écrans qui fonctionnent déjà. Si le temps manque, elle passe après l'ouverture, **sauf A10**, dont les textes engagent la boutique.

## 2. Décisions du lot 3

### Prises le 24 décembre 2026

| # | Question | Décision |
|---|---|---|
| D1 | Où sont préparés les bouquets ? | **Chaque boutique prépare les siens**, Midoun et Houmt Souk. Le stock est commun. Aucun transport entre les deux. |
| D2 | Quel atelier prépare une livraison ? | Celui de la **zone** : chaque zone est rattachée à une boutique. L'admin peut changer l'atelier d'une commande. |
| D3 | Comment compter les places ? | **Par boutique**, pour chaque créneau. |
| D4 | Houmt Souk encaisse-t-elle ? | Oui, avec **sa propre caisse**. |
| D5 | Quelle note voit la fleuriste ? | Une **« Consigne pour l'atelier »**, séparée. La note interne reste réservée à l'admin. |
| D6 | Format des cartes ? | **8,5 × 5,5 cm.** |
| D7 | Prévenir d'un changement de créneau ? | Oui, **par e-mail** ; sans adresse, un message WhatsApp prêt à envoyer. |
| D8 | Frais de seconde présentation ? | Aucun : **retirer la mention** de la page Livraison, et des CGV si elle y figure. |
| D9 | Aghir et Sidi Mahrez ? | Desservis. **Tarifs à saisir** dans l'écran Zones. |

D1 change une hypothèse des maquettes, qui supposaient une préparation centralisée.

### En attente

| Rappel | Sujet | D'ici là |
|---|---|---|
| **Au début de C5, puis avant C9** | Accord écrit de Western Union et MoneyGram pour des ventes (DC6). **À demander au client.** | Bénéficiaire laissé vide : le mandat n'est pas proposé, le virement et le paiement en boutique le sont |
| Avant C9 | Adresse, téléphone, horaires et date d'ouverture de Houmt Souk | La boutique reste désactivée, donc absente du site |
| Avant C9 | Tarifs d'Aghir et de Sidi Mahrez | Zones non proposées |

**Retenu sans question, sauf avis contraire**

| Sujet | Choix |
|---|---|
| Confirmer une commande sans paiement reçu | Possible, par un lien discret avec confirmation |
| Commande expirée ou annulée | Un seul écran pour le client |
| Montants | Affichés à 3 décimales, enregistrés à 2 |
| Destinataire sans la somme à la livraison | Rien n'est encaissé, la commande est à replanifier |
| Remise de caisse | Totale, définitive, reçue par un admin |
| Couper un livreur en course ou avec de l'argent | Avertit, sans bloquer |
| Acceptation des CGV | Exigée à l'écran, non enregistrée : reporté |

## 3. Lot 3 : détail des tâches restantes

### C10 — Correctifs préalables

Constatés dans le code, à corriger avant d'ajouter des écrans.

1. **Créneaux en double.** L'API accepte deux créneaux identiques le même jour : le site les affiche deux fois et la capacité double. Refus par l'API et index unique, que C13 étend à la boutique. La migration s'arrête si des doublons existent et les liste.
2. **Comptes.** Refuser de se couper soi-même, de changer son propre rôle et de retirer le dernier admin actif, y compris quand deux demandes arrivent ensemble. Un mot de passe choisi par l'admin suit la règle de la création (12 caractères, contre 6 aujourd'hui en modification) et doit être changé à la connexion suivante.
3. **Lien de suivi** en `#token=` dans les e-mails et le site. L'ancien format reste lu pour les liens déjà envoyés. La lecture par l'API passe le jeton dans un en-tête, sinon il resterait dans les journaux.
4. **Prix du site** à 3 décimales, comme l'admin.

*Acceptation :* deux admins qui se retirent mutuellement leurs droits au même instant : il en reste un. Aucun jeton de suivi dans une adresse demandée au serveur.

### C13 — Deux boutiques

**Principe.** Une commande appartient à une boutique : celle du retrait choisi, ou celle de la zone de livraison. Cette boutique la prépare. Le stock, lui, reste unique.

1. **Boutiques** Midoun et Houmt Souk : adresse, téléphone, horaires, active ou non. Une boutique désactivée n'est proposée nulle part sur le site.
2. **Créneaux.** Chaque créneau de la semaine type appartient à une boutique. Le calcul des places et son verrou se font déjà par créneau : ils ne changent pas. Une journée se ferme pour une boutique ou pour les deux.
3. **Zones.** Chaque zone est rattachée à une boutique. Le site propose les créneaux de celle-ci.
4. **Commandes.** La boutique est enregistrée sur la commande : modifier une zone plus tard ne déplace pas les commandes prises. Changer d'atelier, c'est prendre une place dans l'autre boutique et rendre la première, dans la même transaction.
5. **Caisses.** Chaque encaissement et chaque remboursement note la boutique où l'argent est entré ou sorti, qui peut différer de celle de la commande. Le journal montre chaque caisse et le total. Virements et mandats se comptent à part des espèces, sauf le mandat retiré à l'agence, qui entre dans la caisse choisie.
6. **Reprise.** Créneaux, zones, commandes et écritures existants vont à Midoun. Houmt Souk démarre désactivée, avec une copie de la semaine type.

**À savoir : un stock commun ne dit pas où sont les fleurs.** L'écran peut annoncer 8 pivoines alors qu'elles sont toutes à Midoun. L'atelier affichera donc « 8 en stock, les deux boutiques ». Si cela gêne au quotidien, séparer le stock sera un chantier distinct.

**Maquettes à compléter.** Le choix de la boutique manque sur les créneaux (A4), les zones (A5), la réservation (A6), l'atelier (B3), les tournées (B4), la caisse (B6) et les comptes (B7). Un sélecteur « Midoun / Houmt Souk » identique partout suffit, sans nouvelle planche.

*Acceptation :* Midoun complète à 9 h, Houmt Souk accepte encore ; 30 commandes simultanées sur deux boutiques de 5 places : 10 passent ; la somme des deux caisses égale le total d'avant la migration.

### C5 — Tunnel de commande et suivi

> **Rappel à faire en commençant :** où en est l'accord écrit de Western Union et MoneyGram ?

**API**
1. **Boutique de retrait** obligatoire pour un retrait. Les créneaux affichés sont ceux de la boutique, ou de la zone pour une livraison ; changer l'une ou l'autre recharge les créneaux.
2. **Délai de paiement** public, pour annoncer l'échéance dès l'étape 3. L'échéance affichée est calculée par l'API, pas recalculée par le site.
3. **Total attendu** envoyé avec la commande. Aujourd'hui, seul le prix des articles est contrôlé : des frais de zone modifiés entre-temps passent sans avertissement.
4. **Codes d'erreur** sur les refus 409 : `SLOT_FULL`, `PRICE_CHANGED`, `SLOT_TOO_SOON_TO_PREPAY`… Le site doit ramener à la bonne étape sans analyser un texte français.

**Site**
1. Découper `checkout/page.tsx` (934 lignes) en quatre étapes et un état commun, gardé dans `sessionStorage`.
2. Garder l'identifiant d'envoi **avec** le brouillon. Il est recréé à chaque rechargement, ce qui peut doubler une commande. Il change seulement si le contenu change après un refus.
3. Composants de base d'abord : `ChoiceCard`, `Alert`, `PhoneField`, `OpenDaysCalendar`, `SlotPicker`, `StepProgress`. Puis les écrans.
4. Suivi : consignes et échéance selon le moyen de paiement, saisie et correction du mandat, écrans de fin. « Remis à… » reste masqué jusqu'à C7, le remboursement jusqu'à C8.
5. Reprendre les couleurs de `globals.css`, avec les bords de champ et les erreurs foncés demandés par la maquette pour le contraste.

*Acceptation :* celle de la spec, plus : retrait à Houmt Souk visible dans l'admin ; frais de zone modifiés pendant la saisie signalés avant l'envoi ; recharger puis envoyer ne crée qu'une commande.

### C11 — Fiche commande de l'admin

1. **A1.** Carte « à faire maintenant » : statut, créneau, somme, action suivante. Le détail est replié, l'annulation en bas.
2. **A8.** Avec un mandat attendu, « Encaisser le mandat » devient l'action principale. « Confirmer sans paiement » devient un lien.
3. **A2.** Trois choix pour l'argent, un seul motif, un bouton qui annonce l'effet. Sous le motif, l'écran dit que le client ne le reçoit pas (« Le client le verra » seulement quand l'e-mail d'annulation portera le motif, C8).
4. **A3.** « À rembourser » remplace « Reste à payer 0 » sur une commande annulée.
5. **A7.** Volet « Déplacer », avec l'ancien créneau, les places et la destination sur le bouton. L'option « Sans créneau », qui ne s'enregistre pas, disparaît.

Pas de changement d'API prévu. *Acceptation :* la pilote de commandes de l'admin passe, avec ses textes mis à jour ; aucune écriture de caisse ne change.

### C6 — Atelier et équipe

**API**
1. Une lecture dédiée à l'atelier, construite champ par champ : ni montant, ni téléphone, ni e-mail, ni adresse. Un compte Fleuriste est rattaché à une boutique et ne voit que son atelier ; l'admin voit les deux.
2. **Retour en arrière** `PREPARING → CONFIRMED` et `READY → PREPARING`. Le premier rend les tiges et remet `stock_taken_at` à vide, sinon la reprise ne les ressortirait pas. Aucun e-mail n'est renvoyé.
3. Le rôle Fleuriste ouvre ces routes seulement. L'annulation et les autres statuts lui restent fermés.
4. Un canal temps réel « atelier ». La passerelle n'accepte aujourd'hui que les admins.
5. Champ « Consigne pour l'atelier » (D5), saisi par l'admin.
6. Comptes : date de fin d'accès, dernier jour inclus à l'heure de Tunis, contrôlée à **chaque** requête et pas seulement à la connexion.

**Admin**
1. B3 : trois colonnes, tiges du jour, retard, annulation en direct, impression de la carte (8,5 × 5,5 cm) et de la fiche. Un mot peut atteindre 300 caractères : il s'imprime sans signature coupée ni texte illisible, au besoin au verso. À essayer sur la vraie imprimante avant de figer la mise en page.
2. B7 : liste, création, modification, coupure et rétablissement d'un accès.
3. Après connexion, une fleuriste arrive sur l'atelier. Son menu ne montre rien d'autre.

*Acceptation :* celle de la spec, plus : commencer, revenir, recommencer ne sort les tiges qu'une fois ; un accès terminé hier est refusé sur une session encore ouverte ; la réponse de l'atelier est testée champ par champ.

### C7 — Tournées et caisse des livreurs

1. Rôle `COURIER`, tables `deliveries` et `cash_handovers`, comme dans la spec C7.
2. **B4** : affecter et ordonner. Une tournée part d'une seule boutique. Une commande non prête peut être affectée, mais « Je pars » attend qu'elle le soit. Un arrêt parti ne bouge plus.
3. **B5** : « Ma tournée ». Motifs d'échec fixes. Une action faite hors ligne est gardée et renvoyée avec son identifiant.
4. **B6** : la remise solde tout ce que détient le livreur. Si le total a changé depuis l'affichage, elle est refusée. Un écart exige une note. La remise entre dans la caisse de la boutique qui la reçoit.
5. **B7** : ajouter le rôle Livreur et l'avertissement « livraisons en cours, argent chez lui » avant une coupure.
6. **B2** : afficher « Remis à… ».

*Risque principal :* une remise faite hors ligne sur une commande annulée entre-temps. L'API la refuse, l'écran le dit au livreur et l'admin est alerté. Rien n'est encaissé en silence.

*Acceptation :* celle de la spec, dont l'égalité entre journal, caisse et sommes chez les livreurs.

### C8 — Messages au client

1. E-mails manquants : commande reçue, en route, livrée, annulée, remboursée, créneau déplacé (D7). Ils passent par la file de tâches et relisent l'état avant l'envoi. Leurs gabarits suivent les modèles demandés à Claude Design ; sans eux, le gabarit actuel est réutilisé.
2. **B8** : « Prévenir sur WhatsApp » quand la commande n'a pas d'e-mail, y compris pour un créneau déplacé. L'API fournit le texte, pour qu'e-mail et WhatsApp disent la même chose. Aucune trace d'envoi : l'admin ne peut pas la connaître.
3. Bénéficiaire ou RIB vide : le message est bloqué s'il doit contenir des consignes de paiement.
4. Le suivi affiche le remboursement.

*Acceptation :* celle de la spec, plus : le texte WhatsApp ne contient jamais la référence d'un mandat.

### C12 — Réglages et page Livraison

1. **A4.** Deux vues, jauges, et la liste des commandes **avant** de fermer un jour, ce qui demande une petite lecture côté API.
2. **A5.** Zones en lecture, modifiées dans un volet, désactivées avec confirmation.
3. **A6.** Créneaux en cartes ; le dépassement n'est proposé que si le créneau est complet.
4. **A9.** Sections repliées, un seul bouton, e-mails en échec signalés en tête.
5. **A10.** Prix et heures d'abord, créneaux regroupés, moyens de paiement cités, y compris dans le pied de page. La liste des zones vient des zones actives, et non d'un texte fixe. La mention des frais de seconde présentation disparaît (D8).

### C9 — Ouverture

La liste de C9 dans la spec, avec trois ajouts : un retrait à Houmt Souk, une journée complète dans chaque atelier, sur la vraie tablette et la vraie imprimante, et le pointage des deux caisses. Les trois points « En attente » du § 2 sont réglés ou masqués.

## 4. Lot 4 : développer les ventes

À commencer après l'ouverture : les vraies commandes diront ce qui compte. Chaque tâche demandera une courte spec, et des maquettes pour les écrans. L'ordre est une proposition.

| Ordre | Tâche | Contenu | Remarque |
|---|---|---|---|
| 1 | V1 Fêtes et précommandes | Capacité, délai et sélection propres à une fête | S'appuie sur les créneaux de C2. À prévoir assez tôt avant la Saint-Valentin, le 14 février |
| 2 | V2 Messages de contact | Boîte de réception dans l'admin | Ils sont déjà en base ; aujourd'hui, la boutique ne les lit que par e-mail |
| 3 | V3 Composer son bouquet | Choix des fleurs par le client | L'API sait déjà enregistrer une composition ; manquent l'écran et ses règles |
| 4 | V4 Statistiques | Ventes, bouquets, zones, créneaux | Utile après quelques semaines de commandes |
| 5 | V5 Fiche client | Historique et préférences | Données personnelles : durée de conservation à fixer d'abord |
| 6 | V6 Anglais et arabe | Site en trois langues | L'arabe s'écrit de droite à gauche : toutes les pages sont à revoir |
| 7 | V7 Lettre d'information | Inscription et désinscription | Demande un consentement distinct |

La recherche guidée et le compte client, restés ouverts dans l'epic E5 de la [roadmap](roadmap.md), se décideront avec ce lot.

## 5. Règles communes

- **Textes :** ceux des documents, au mot près, sauf « Email invalide » du lot 5, à écrire « Adresse e-mail invalide » comme dans le tunnel.
- **États :** chaque écran livre son chargement, son état vide et son erreur dans la même pull request.
- **Migrations :** ajouter d'abord, supprimer dans une livraison suivante.
- **Tests :** règles d'argent, de places et de droits sur un vrai PostgreSQL, y compris en simultané ; `api-exposure` liste les routes de chaque rôle ; parcours navigateur à 390 px et au clavier.
- **Charte :** `globals.css` fait foi, pas l'ancienne charte verte.

## 6. Manque aux maquettes

La carte des parcours (LS0) signale quatre cas sans écran. Aucun ne bloque l'ouverture ; tous passent par un appel à la boutique : changer de moyen de paiement, signaler un virement fait, signaler un bouquet abîmé, refuser une course.
