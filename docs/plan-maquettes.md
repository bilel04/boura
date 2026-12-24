# Plan d'implémentation des maquettes

Rédigé le 24 décembre 2026. Complète la [spec du lot 3](spec-lot3-commande.md) : elle dit **ce que** fait l'application, ce plan dit **dans quel ordre** les maquettes y entrent et ce que l'API doit gagner pour elles.

Sources : les planches LS0 à LS8 du canvas « Boura Admin » et leurs cinq documents, comparés au code de `feat/lot3-c4`.

## 1. Vue d'ensemble

| Étape | Contenu | Maquettes | Spec | Taille | Dépend de |
|---|---|---|---|---|---|
| M0 | Correctifs préalables | — | — | Petite | PR 92 fusionnée |
| M1 | Tunnel de commande et suivi | B1, B2 | C5, début de C8 | Grande | M0, D1, D2 |
| M2 | Fiche commande de l'admin | A1, A2, A3, A7, A8 | — | Moyenne | M0 |
| M3 | Atelier et équipe | B3, B7 | C6, fin de C7 | Grande | M0, D1, D3, D4 |
| M4 | Tournées et caisse des livreurs | B4, B5, B6 | C7 | Grande | M2, M3, D2 |
| M5 | Messages au client | B8 | C8 | Moyenne | M1, M2, M4, D5 |
| M6 | Réglages et page Livraison | A4, A5, A6, A9, A10 | — | Moyenne | M0, D6, D7 |
| M7 | Ouverture | — | C9 | Moyenne | M1 à M5, et A10 |

Une branche et une pull request par étape.

**Pourquoi cet ordre**
- M1 passe en premier : sans tunnel, rien n'entre dans le reste de la chaîne.
- M2 vient avant M4 et M5 : l'affectation et le bouton WhatsApp s'ajoutent à la nouvelle carte de la fiche commande.
- L'écran Équipe (B7) avance de C7 à M3 : l'atelier ne sert à rien si l'on ne peut pas créer le compte de la fleuriste. Le rôle Livreur s'y ajoute en M4.
- M6 améliore des écrans qui fonctionnent déjà. Si le temps manque, il passe après l'ouverture, **sauf A10**, dont les textes engagent la boutique.

## 2. Décisions à prendre

| # | Question | Proposition | Bloque |
|---|---|---|---|
| D1 | Tout est préparé au même endroit. Combien de temps faut-il pour porter un bouquet à Houmt Souk ? Les maquettes n'en tiennent pas compte. | Un réglage « transport vers Houmt Souk », ajouté au délai de préparation et retiré de l'heure limite de l'atelier. | M1, M3 |
| D2 | La boutique de Houmt Souk encaisse-t-elle ? Le suivi propose d'y payer, mais le journal ne connaît qu'une caisse. | Si oui, noter la boutique sur chaque encaissement et chaque remise, dès M1. Sinon, écrire « à la boutique de Midoun ». | M1, M4 |
| D3 | Quelle note la fleuriste voit-elle ? La maquette montre la note interne, qui peut contenir un téléphone ou un montant. | Un champ séparé « Consigne pour l'atelier ». La note interne reste réservée à l'admin. | M3 |
| D4 | Format et imprimante des cartes ? | A6 à défaut, sur une imprimante ordinaire. | M3 (impression) |
| D5 | Prévenir le client quand sa commande change de créneau ? Rien ne part aujourd'hui, sauf si l'échéance de paiement avance. | Oui, un message : la date est une promesse. L'appel reste conseillé pour le jour même. | M5 |
| D6 | La page Livraison annonce des frais de seconde présentation, sans montant ; la tournée n'en prévoit pas. | Retirer la mention tant qu'aucun montant n'est fixé. | A10 |
| D7 | La page cite Aghir et Sidi Mahrez, absents des zones tarifées de la maquette. | Les ajouter avec un tarif, ou les retirer du texte. | A10 |

**À fournir :** adresse, téléphone, horaires et date d'ouverture de Houmt Souk (M1) ; réponse écrite de Western Union et MoneyGram (DC6, avant M7). Sans cette réponse, laisser le bénéficiaire vide masque le mandat.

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

## 3. Étapes

### M0 — Correctifs préalables

Constatés dans le code, à corriger avant d'ajouter des écrans.

1. **Créneaux en double.** L'API accepte deux créneaux identiques le même jour : le site les affiche deux fois et la capacité double. Refus par l'API et index unique. La migration s'arrête si des doublons existent et les liste.
2. **Comptes.** Refuser de se couper soi-même, de changer son propre rôle et de retirer le dernier admin actif, y compris quand deux demandes arrivent ensemble. Un mot de passe choisi par l'admin suit la règle de la création (12 caractères, contre 6 aujourd'hui en modification) et doit être changé à la connexion suivante.
3. **Lien de suivi** en `#token=` dans les e-mails et le site. L'ancien format reste lu pour les liens déjà envoyés. La lecture par l'API passe le jeton dans un en-tête, sinon il resterait dans les journaux.
4. **Prix du site** à 3 décimales, comme l'admin.

*Acceptation :* deux admins qui se retirent mutuellement leurs droits au même instant : il en reste un. Aucun jeton de suivi dans une adresse demandée au serveur.

### M1 — Tunnel de commande et suivi

**API**
1. **Boutique de retrait** sur la commande, obligatoire pour un retrait. Houmt Souk a son interrupteur : fermée, elle n'est pas proposée. Les coordonnées de boutique passent d'une à deux.
2. **Délai de paiement** public, pour annoncer l'échéance dès l'étape 3. L'échéance affichée est calculée par l'API, pas recalculée par le site.
3. **Total attendu** envoyé avec la commande. Aujourd'hui, seul le prix des articles est contrôlé : des frais de zone modifiés entre-temps passent sans avertissement.
4. **Codes d'erreur** sur les refus 409 : `SLOT_FULL`, `PRICE_CHANGED`, `SLOT_TOO_SOON_TO_PREPAY`… Le site doit ramener à la bonne étape sans analyser un texte français.

**Site**
1. Découper `checkout/page.tsx` (934 lignes) en quatre étapes et un état commun, gardé dans `sessionStorage`.
2. Garder l'identifiant d'envoi **avec** le brouillon. Il est recréé à chaque rechargement, ce qui peut doubler une commande. Il change seulement si le contenu change après un refus.
3. Composants de base d'abord : `ChoiceCard`, `Alert`, `PhoneField`, `OpenDaysCalendar`, `SlotPicker`, `StepProgress`. Puis les écrans.
4. Suivi : consignes et échéance selon le moyen de paiement, saisie et correction du mandat, écrans de fin. « Remis à… » reste masqué jusqu'à M4, le remboursement jusqu'à M5.
5. Reprendre les couleurs de `globals.css`, avec les bords de champ et les erreurs foncés demandés par la maquette pour le contraste.

*Acceptation :* celle de C5, plus : retrait à Houmt Souk visible dans l'admin ; frais de zone modifiés pendant la saisie signalés avant l'envoi ; recharger puis envoyer ne crée qu'une commande.

### M2 — Fiche commande de l'admin

1. **A1.** Carte « à faire maintenant » : statut, créneau, somme, action suivante. Le détail est replié, l'annulation en bas.
2. **A8.** Avec un mandat attendu, « Encaisser le mandat » devient l'action principale. « Confirmer sans paiement » devient un lien.
3. **A2.** Trois choix pour l'argent, un seul motif, un bouton qui annonce l'effet. Sous le motif : « Le client le verra ».
4. **A3.** « À rembourser » remplace « Reste à payer 0 » sur une commande annulée.
5. **A7.** Volet « Déplacer », avec l'ancien créneau, les places et la destination sur le bouton. L'option « Sans créneau », qui ne s'enregistre pas, disparaît.

Pas de changement d'API prévu. *Acceptation :* la pilote de commandes de l'admin passe, avec ses textes mis à jour ; aucune écriture de caisse ne change.

### M3 — Atelier et équipe

**API**
1. Une lecture dédiée à l'atelier, construite champ par champ : ni montant, ni téléphone, ni e-mail, ni adresse.
2. **Retour en arrière** `PREPARING → CONFIRMED` et `READY → PREPARING`. Le premier rend les tiges et remet `stock_taken_at` à vide, sinon la reprise ne les ressortirait pas. Aucun e-mail n'est renvoyé.
3. Le rôle Fleuriste ouvre ces routes seulement. L'annulation et les autres statuts lui restent fermés.
4. Un canal temps réel « atelier ». La passerelle n'accepte aujourd'hui que les admins.
5. Champ « Consigne pour l'atelier » (D3).
6. Comptes : date de fin d'accès, dernier jour inclus à l'heure de Tunis, contrôlée à **chaque** requête et pas seulement à la connexion.

**Admin**
1. B3 : trois colonnes, tiges du jour, retard, annulation en direct, impression de la carte et de la fiche.
2. B7 : liste, création, modification, coupure et rétablissement d'un accès.
3. Après connexion, une fleuriste arrive sur l'atelier. Son menu ne montre rien d'autre.

*Acceptation :* celle de C6, plus : commencer, revenir, recommencer ne sort les tiges qu'une fois ; un accès terminé hier est refusé sur une session encore ouverte ; la réponse de l'atelier est testée champ par champ.

### M4 — Tournées et caisse des livreurs

1. Rôle `COURIER`, tables `deliveries` et `cash_handovers`, comme dans la spec C7.
2. **B4** : affecter et ordonner. Une commande non prête peut être affectée, mais « Je pars » attend qu'elle le soit. Un arrêt parti ne bouge plus.
3. **B5** : « Ma tournée ». Motifs d'échec fixes. Une action faite hors ligne est gardée et renvoyée avec son identifiant.
4. **B6** : la remise solde tout ce que détient le livreur. Si le total a changé depuis l'affichage, elle est refusée. Un écart exige une note.
5. **B7** : ajouter le rôle Livreur et l'avertissement « livraisons en cours, argent chez lui » avant une coupure.
6. **B2** : afficher « Remis à… ».

*Risque principal :* une remise faite hors ligne sur une commande annulée entre-temps. L'API la refuse, l'écran le dit au livreur et l'admin est alerté. Rien n'est encaissé en silence.

*Acceptation :* celle de C7, dont l'égalité entre journal, caisse et sommes chez les livreurs.

### M5 — Messages au client

1. E-mails manquants : commande reçue, en route, livrée, annulée, remboursée, créneau déplacé (D5). Ils passent par la file de tâches et relisent l'état avant l'envoi.
2. **B8** : « Prévenir sur WhatsApp » quand la commande n'a pas d'e-mail. L'API fournit le texte, pour qu'e-mail et WhatsApp disent la même chose. Aucune trace d'envoi : l'admin ne peut pas la connaître.
3. Bénéficiaire ou RIB vide : le message est bloqué s'il doit contenir des consignes de paiement.
4. Le suivi affiche le remboursement.

*Acceptation :* celle de C8, plus : le texte WhatsApp ne contient jamais la référence d'un mandat.

### M6 — Réglages et page Livraison

1. **A4.** Deux vues, jauges, et la liste des commandes **avant** de fermer un jour, ce qui demande une petite lecture côté API.
2. **A5.** Zones en lecture, modifiées dans un volet, désactivées avec confirmation.
3. **A6.** Créneaux en cartes ; le dépassement n'est proposé que si le créneau est complet.
4. **A9.** Sections repliées, un seul bouton, e-mails en échec signalés en tête.
5. **A10.** Prix et heures d'abord, créneaux regroupés, moyens de paiement cités, y compris dans le pied de page.

### M7 — Ouverture

La liste de C9, avec deux ajouts : un retrait à Houmt Souk et une journée d'atelier complète, sur la vraie tablette et la vraie imprimante.

## 4. Règles communes

- **Textes :** ceux des documents, au mot près, sauf « Email invalide » du lot 5, à écrire « Adresse e-mail invalide » comme dans le tunnel.
- **États :** chaque écran livre son chargement, son état vide et son erreur dans la même pull request.
- **Migrations :** ajouter d'abord, supprimer dans une livraison suivante.
- **Tests :** règles d'argent, de places et de droits sur un vrai PostgreSQL, y compris en simultané ; `api-exposure` liste les routes de chaque rôle ; parcours navigateur à 390 px et au clavier.
- **Charte :** `globals.css` fait foi, pas l'ancienne charte verte.

## 5. Manque aux maquettes

La carte des parcours (LS0) signale quatre cas sans écran. Aucun ne bloque l'ouverture ; tous passent par un appel à la boutique : changer de moyen de paiement, signaler un virement fait, signaler un bouquet abîmé, refuser une course.
