# Spec — E-mails : « Commande reçue », IBAN et accès d'un membre

| | |
|---|---|
| **Statut** | Développée le 28 décembre 2026 (EM1 à EM4) ; reste à relire, livrer et tester en production |
| **Objectif** | Un e-mail de commande reçue clair et à la charte, et un accès envoyé à chaque nouveau membre |
| **Périmètre** | `apps/backend`, `apps/admin` et `apps/client` (IBAN, images), `packages/api-types` |
| **Complète** | [S4 du lot 2](spec-lot2-socle.md) (file de tâches) et [C8 du lot 3](spec-lot3-commande.md) (messages au client) |
| **Date** | 28 décembre 2026 |

## 1. Besoin

- L'acheteur reçoit aujourd'hui un message en texte simple. Il doit voir d'un coup d'œil ce qu'il a commandé, ce qu'il doit payer, comment et avant quand.
- Un virement peut demander un IBAN. Les réglages ne connaissent que le RIB.
- Un nouveau membre de l'équipe ne reçoit rien : l'administrateur lui transmet ses accès par ses propres moyens.

## 2. Hors périmètre

| Sujet | Raison |
|---|---|
| Maquettes des autres e-mails (rappel, mandat refusé, confirmation, en route, remise, annulation, remboursement, contact, export) | Contact, nouveau créneau, en route, livraison, annulation et export suivent leurs maquettes depuis le 29 décembre 2026. Rappel, mandat refusé, confirmation et remboursement n’en ont pas |
| Messages WhatsApp | Phrases inchangées, avec la ligne IBAN en plus |
| Paiement par carte, BIC | Écartés |
| Lettre d'information | Lot 4 (V7) |
| E-mail quand un administrateur change un mot de passe | Non demandé |

## 3. Décisions

| # | Question | Choix |
|---|---|---|
| **DE1** | Envoi dans l'API ou worker à part ? | **Dans l'API** (28 décembre 2026). Voir § 4 |
| **DE2** | Comment garantir qu'un e-mail de commande n'est pas perdu ? | **Outbox transactionnel**, déjà en place avec la table `jobs`. Ni nouvelle table, ni dépendance |
| **DE3** | Que dire à un acheteur qui paie par mandat ? | Une phrase sans bouton : « Après l'envoi, saisissez la référence sur la page de suivi. Ne l'envoyez pas par e-mail. » Sans déclaration ni encaissement, la commande est annulée à l'échéance : la date limite est donc annoncée comme « Mandat envoyé et référence saisie avant le » |
| **DE4** | Format de l'heure limite ? | « 18:00 », et non « 06:00 PM ». `paymentDeadline()` est partagée : le rappel, le mandat refusé et WhatsApp changent aussi |
| **DE5** | L'e-mail d'accès passe-t-il par l'outbox ? | **Non** (validé le 28 décembre 2026). Envoi direct : l'outbox enregistrerait le mot de passe en base. Voir § 4 |

## 4. Architecture d'envoi

### L'outbox transactionnel

Le métier n'appelle jamais Resend pendant une transaction. Il écrit l'intention d'envoyer dans la même transaction que la donnée : les deux existent, ou aucune.

```
Transaction :  commande + ligne dans jobs  ──►  COMMIT
                                                  │
Exécutant (dans l'API, toutes les 5 s)  ◄─────────┘
   prend une tâche ─► relit la commande ─► compose ─► Resend
                                                  ├─ réussi ─► DONE
                                                  └─ échec ──► reprise, puis FAILED et alerte
```

| Propriété de l'outbox | Dans le code |
|---|---|
| Écriture atomique avec la donnée | `enqueue(manager, …)` refuse de s'exécuter hors transaction |
| Une intention n'est écrite qu'une fois | `dedupe_key` unique |
| Pas de donnée personnelle ni de secret | Le contenu ne porte que des identifiants, sauf l'adresse d'une demande d'export, effacée après l'envoi |
| Message encore vrai au moment de partir | La commande est relue avant l'envoi |
| Plusieurs exécutants possibles | `FOR UPDATE SKIP LOCKED` et verrou de 120 s |
| Reprises | 1 min, 5 min, 15 min, 1 h, 4 h, puis `FAILED`, alerte et « Relancer » |
| Purge | 7 jours si réussi, 30 jours si échoué |

**Garantie : au moins une fois.** Si Resend accepte un e-mail et que l'API s'arrête avant de noter le succès, la tâche est rejouée. La clé d'idempotence (tâche + empreinte du contenu) évite alors le doublon. Conséquence pour les gabarits : **le même travail doit produire le même contenu**, donc jamais d'heure courante. Resend garde la clé [24 heures](https://resend.com/docs/dashboard/emails/idempotency-keys), et les reprises automatiques durent environ 5 h 20. Un doublon reste possible dans deux cas rares : une donnée affichée, comme le RIB, change entre deux essais, ou l'admin relance après 24 heures un e-mail en fait déjà parti.

### Pourquoi pas un worker à part

Hypothèses : 5 e-mails par commande, 1 seconde par envoi.

| Commandes par jour | E-mails | Temps d'envoi | Resend gratuit (100 par jour, 3 000 par mois) |
|---|---|---|---|
| 10 | 50 | 50 s | Suffisant |
| 20 | 100 | 1 min 40 | Limite atteinte |
| 100 | 500 | 8 min 20 | Resend Pro nécessaire |

- La boutique n'attend pas un grand volume. La limite à surveiller est le quota Resend, pas le serveur.
- Un second service ajouterait un déploiement, des secrets en double et environ 1,5 à 2 $ de mémoire par mois.
- Prix à payer : l'API ne doit pas se mettre en veille, et un Resend très lent peut retenir la file 30 secondes par tâche, annulations à l'échéance comprises.

**Revoir ce choix si** la file prend régulièrement plusieurs minutes de retard, si l'on ajoute des envois en masse, ou des tâches lourdes comme des PDF. L'outbox permet de déplacer l'exécutant sans toucher au métier ; seule la diffusion en direct des alertes à l'admin serait à relayer.

### L'exception : l'e-mail d'accès

Il contient un mot de passe provisoire, que l'API ne garde que sous forme d'empreinte. Le mettre dans l'outbox l'écrirait en clair dans la base et dans ses sauvegardes.

| Option | Pour | Contre |
|---|---|---|
| **A. Envoi direct** (retenue) | Simple, le template existe, aucun mot de passe en base | Ni reprise ni alerte dans l'admin : si l'envoi échoue, l'administrateur transmet le mot de passe lui-même |
| B. Outbox, mot de passe créé au moment de l'envoi | Reprises et alerte | L'administrateur ne choisit plus le mot de passe ; chaque reprise le change |
| C. Outbox et lien d'activation à usage unique | Reprises, alerte, aucun mot de passe par e-mail | Nouvelle page dans l'admin, nouvelle route, template à refaire |

C est la meilleure cible, sur le modèle du lien d'export, créé lui aussi au moment de l'envoi. A suffit pour une petite équipe.

## 5. User stories

| Ordre | US | Contenu | Applications | Taille | Dépend de |
|---|---|---|---|---|---|
| 1 | EM1 | IBAN dans les coordonnées de paiement | backend, admin, client | Petite | — |
| 2 | EM2 | Socle et « Commande reçue », paiement à la remise | backend, client (images) | Grande | — |
| 3 | EM3 | « Commande reçue » avec paiement d'avance | backend | Moyenne | EM1, EM2 |
| 4 | EM4 | Accès envoyé au nouveau membre | backend | Petite | DE5 |

EM4 est indépendante et peut passer en premier.

### EM1 — IBAN

> En tant qu'**administrateur**, je veux saisir l'IBAN de la boutique, afin qu'un acheteur puisse faire son virement depuis l'étranger.

**Travail.** Réglage `payment.iban`, facultatif, à côté de `payment.rib` : service, DTO, réglages de l'admin, page de suivi, consignes de paiement (e-mails existants et WhatsApp). Puis `pnpm api:types`.

**Critères d'acceptation**
- L'IBAN saisi apparaît sur la page de suivi et dans les consignes de virement, sous le RIB.
- IBAN vide : la ligne disparaît partout et le virement reste proposé avec le RIB.
- RIB vide : le virement n'est pas proposé, même si l'IBAN est rempli.
- Le BIC n'apparaît nulle part.

### EM2 — « Commande reçue », paiement à la remise

> En tant qu'**acheteur**, je veux un récapitulatif dès ma commande, afin de vérifier ce que j'ai demandé et de savoir qu'elle n'est pas encore confirmée.

**Travail.** Gabarits TypeScript (`layout`, `blocks`, `format`, `order-received`), en HTML et en texte, branchés sur `ORDER_MESSAGE` / `RECEIVED`. Images dans `apps/client/public/email/`, sans les exemples de la maquette.

**Règles**

| Sujet | Règle |
|---|---|
| Destinataire | L'acheteur seulement, jamais la personne qui reçoit le cadeau |
| Objet | `Nous avons bien reçu votre commande <numéro>` |
| Bouton | Un seul : « Suivre ma commande » |
| Salutation | « Bonjour » et le nom complet : le prénom seul n'existe pas |
| Montants | `60,000 TND`. À payer = total − déjà payé ; un acompte est indiqué clairement |
| Remise | Calculée par différence avec le total, comme dans l'e-mail de confirmation |
| Commande saisie par l'équipe | « Paiement à la remise », sans dire « espèces » : le moyen est inconnu |
| Rien à payer, ou pas encore de prix | Bloc de paiement masqué, texte d'aperçu adapté |
| Réservation sans article ni prix | Ni tableau des articles, ni total |
| Retrait | Pas d'étape « En route ». « Destinataire » remplace « Retiré par » |
| Boutiques | Adresse lue dans les réglages. Vide : « Boura Houmt Souk » seul, rien d'inventé |
| Photo d'article | Seulement une image HTTPS du stockage de Boura ; sinon, pas de photo. Recadrée sans déformation ; Outlook pour Windows la montre entière |
| Pied de page | Téléphone et e-mail des réglages (par défaut +216 27 273 760 et contact@boura.tn), boura.tn |

**Critères d'acceptation**
- L'e-mail ne dit jamais que la commande est confirmée.
- Livraison, retrait, remise, acompte et réservation sans article donnent chacun un rendu juste, en HTML et en texte.
- Un nom ou un article contenant `<script>` s'affiche tel quel, sans être interprété.
- La même tâche rejouée le lendemain produit exactement le même contenu.
- Ni marqueur de maquette, ni valeur fictive dans l'e-mail envoyé.

### EM3 — « Commande reçue », paiement d'avance

> En tant qu'**acheteur qui paie d'avance**, je veux le montant, les coordonnées et la date limite dans l'e-mail, afin de payer à temps et de garder ma commande.

**Travail.** Bloc de paiement par virement, mandat ou en boutique, branché sur `PAYMENT_REQUEST` / `INSTRUCTIONS`. Le rappel et le mandat refusé gardent leur gabarit.

| Paiement | Contenu |
|---|---|
| Virement | Bénéficiaire, RIB, IBAN s'il existe, numéro de commande en motif, montant en dinars et en entier avec change et frais à la charge du client, comme sur la page de suivi |
| Mandat | Bénéficiaire et phrase de DE3. Aucune référence, pas de bouton « Déclarer mon mandat » |
| Boutique | Midoun ou Houmt Souk, selon la commande |

**Critères d'acceptation**
- Les trois paiements affichent le reste dû, la date limite à l'heure de Tunis et la mention d'annulation.
- Un paiement d'avance attendu est détaillé même si seuls les frais de livraison sont dus.
- Coordonnées obligatoires manquantes : l'e-mail ne part pas et l'admin est alerté, comme aujourd'hui.
- Une commande payée ou annulée avant l'envoi ne reçoit pas de consignes.
- Aucun e-mail ne contient la référence d'un mandat.

### EM4 — Accès d'un nouveau membre

> En tant que **nouveau membre de l'équipe**, je veux recevoir mon adresse de connexion et mon mot de passe provisoire, afin de me connecter sans attendre.

**Travail.** `EmailService.sendNewMember(user, password)`, appelée à la fin de `UsersService.create`. Elle utilise le template publié dans Resend, `boura-nouveau-membre`, qui porte aussi l'objet. La réponse de création porte `accessEmailSent` : s'il est faux, l'écran Équipe garde le mot de passe affiché jusqu'à « Fermer ».

| Variable | Valeur |
|---|---|
| `NOM_MEMBRE`, `EMAIL_CONNEXION`, `MOT_DE_PASSE` | Valeurs du compte, passées par `esc()` |
| `ACCES` | `Administrateur`, `Fleuriste · boutique de Midoun` (ou `Houmt Souk`), `Livreur` ; suivi de ` · jusqu’au 31 janvier 2027` si l'accès a une fin |
| `URL_CONNEXION` | Première adresse de `FRONTEND_ADMIN_URL`, puis `/login` |

**Règles**
- Envoi direct, à la création seulement, clé `new-member/<id>`, complétée par l'empreinte du contenu comme pour tous les envois.
- Un échec ou un délai dépassé (5 secondes) n'annule pas la création du compte. L'admin abandonne une requête à 10 secondes : l'API doit répondre avant.
- Le mot de passe provisoire d'un nouveau compte ne contient ni `&`, ni `<`, ni `>`, ni `"` : échappés pour le HTML, ils se liraient mal en version texte.
- Le journal ne note que l'identifiant du compte et le code d'erreur, jamais le message de Resend : il pourrait reprendre le mot de passe.
- Un compte créé déjà fermé (inactif, ou accès terminé) ne reçoit rien.

**Côté Resend.** L'[alias est accepté](https://resend.com/docs/api-reference/emails/send-email) et le SDK installé (6.12.3) permet l'envoi par template. Il doit être publié ; une variable absente et sans valeur par défaut bloque l'envoi. Un nom ou une adresse contenant `&` peut encore s'afficher `&amp;` en version texte.

**Contrainte technique.** `UsersModule` ne peut pas importer `EmailsModule` : `EmailsModule → JobsModule → NotificationsModule → AuthModule → UsersModule` formerait une boucle. `EmailService` passe dans un petit module sans dépendance, `EmailSenderModule`, qu'`EmailsModule` réexporte : ses utilisateurs actuels ne changent pas. `SessionsModule` a été séparé pour la même raison.

**Critères d'acceptation**
- Les trois rôles, avec et sans date de fin, donnent le bon texte d'accès ; la date ne glisse pas d'un jour.
- Resend refuse, ou ne répond pas : le compte existe et l'API répond 201.
- Le mot de passe est absent de la base, des journaux et de la réponse de l'API.
- Modifier un compte ou son mot de passe n'envoie rien.
- Les tests n'appellent jamais le vrai Resend.

## 6. Risques

| Risque | Parade |
|---|---|
| Images introuvables dans les premiers e-mails | Déployer le site client **avant** l'API |
| Mot de passe visible dans l'historique d'envoi de Resend (ne pas conserver le contenu est une [option payante](https://resend.com/docs/knowledge-base/how-do-i-ensure-sensitive-data-isnt-stored-on-resend)) | `mustChangePassword` impose de le changer à la première connexion ; accès à Resend limité, avec double authentification. L'option C supprime ce risque |
| L'e-mail d'accès ne part pas | L'écran Équipe le signale et garde le mot de passe affiché |
| L'e-mail part mais n'arrive pas (adresse erronée, courrier indésirable) | L'API ne le sait pas : l'administrateur définit un nouveau mot de passe provisoire et le donne de vive voix |
| Template modifié ou dépublié dans Resend | Il n'est pas dans le dépôt : le tester avant la mise en ligne et après chaque modification |
| Quota Resend dépassé | Passer à Resend Pro vers 15 commandes par jour, ou avant une fête |
| Photos WebP absentes dans certaines versions d'Outlook | Le nom et le prix de l'article restent en texte |

## 7. Tests et livraison

- **Tests unitaires** : quatre paiements, livraison et retrait, remise et acompte, réservation sans article, échappement, IBAN vide, trois rôles, date de fin, échec d'envoi.
- **Tests de l'admin** : le mot de passe reste affiché quand l'e-mail d'accès n'est pas parti.
- **Tests PostgreSQL** : les deux tâches envoient le nouveau rendu ; un échec d'envoi laisse le compte créé.
- **Aperçus HTML** générés pour comparaison avec la maquette. Elle est dans `docs/design/`, que Git ignore : aucun test n'en dépend.
- **Terminé quand** lint, typecheck et tests passent, et qu'un e-mail de chaque sorte a été reçu en production ([mise en ligne](mise-en-ligne.md)).
