# Mise en ligne (lot 1, T10)

Guide d'exécution de la tâche T10 de [spec-lot1-mise-en-ligne.md](spec-lot1-mise-en-ligne.md).
Sécurité de la base : suivre le [runbook](security/deployment-runbook.md).
La commande en ligne reste fermée. Rien ici n'a encore été essayé chez les hébergeurs.

## 1. Comptes et réglages

| Où | À faire |
|---|---|
| Supabase | Base de production et stockage des photos. Le plan Free n'a **aucune sauvegarde** : voir [sauvegarde et restauration](security/backup-restore.md). |
| Resend | Vérifier le domaine d'envoi (SPF, DKIM). Le forfait gratuit s'arrête à 100 e-mails par jour et 3 000 par mois : passer à Pro vers 15 commandes par jour, ou avant une fête. Avec EM4, publier aussi le template `boura-nouveau-membre`. |
| Railway | Service de l'API, réglé comme dans le [runbook](security/deployment-runbook.md#3-api-sur-railway). |
| Netlify | Deux sites sur le même dépôt (ci-dessous). |

### Netlify

| Réglage | Site client | Site admin |
|---|---|---|
| Package directory | (racine) | `apps/admin` |
| Commande de build | celle de `netlify.toml` | `pnpm install --frozen-lockfile && pnpm --filter admin build` |
| Dossier publié | celui de `netlify.toml` | `apps/admin/.next` |
| Version de Node | 22, fixée par `netlify.toml` | variable `NODE_VERSION` = `22` |

`netlify.toml` ne décrit que le site client : les réglages de l'admin se saisissent dans Netlify.

## 2. Variables

La liste et le rôle de chaque variable sont dans [`.env.example`](../.env.example).
Générer des secrets propres à la production :

```bash
openssl rand -hex 32
```

| Application | Variables |
|---|---|
| API (Railway) | liste du [runbook](security/deployment-runbook.md#variables-service-railway) |
| Client | `API_URL`, `NEXT_PUBLIC_API_URL`, `INTERNAL_API_SECRET`, `SUPABASE_URL`, `NEXT_PUBLIC_ORDERING_ENABLED=false`, `COMING_SOON_ENABLED` (page de pré-lancement) |
| Admin | `NEXT_PUBLIC_API_URL`, `SUPABASE_URL` |

- `INTERNAL_API_SECRET` est le même dans l'API et le site client.
- **L'admin et l'API doivent partager le même domaine** (`admin.boura.tn` et `api.boura.tn`) : la session est un cookie `SameSite=Strict`. Sous `netlify.app` et `up.railway.app`, la connexion échoue.
- `SUPABASE_URL` aussi. Les deux sites la lisent **à la compilation** pour accepter les photos : après un changement de projet Supabase, les recompiler. La compilation échoue sur Netlify si elle manque.
- L'admin n'autorise que l'API (`NEXT_PUBLIC_API_URL`) et les photos (`SUPABASE_URL`), lues à la compilation.
- `TRUST_PROXY_HOPS` dépend de l'hébergeur : la recette le vérifie.
- `FRONTEND_CLIENT_URL` et `FRONTEND_ADMIN_URL` : les adresses publiques, sans barre finale.

### Connexion à la base : avant le premier déploiement

L'API et les migrations refusent un certificat qu'elles ne peuvent pas vérifier. Le déploiement échoue alors, et l'ancienne version reste en service.

1. Dashboard Supabase, *Database → Settings → SSL Configuration* : télécharger le certificat et comparer son empreinte avec celle du fichier livré. Les deux commandes doivent afficher la même.

   ```bash
   openssl x509 -noout -fingerprint -sha256 -in prod-ca-2021.crt
   ```

   ```bash
   openssl x509 -noout -fingerprint -sha256 -in apps/backend/certs/supabase-prod-ca-2021.crt
   ```

2. Dans Railway, `DATABASE_URL` et `MIGRATION_DATABASE_URL` : le compte `boura_api`, le nom d'hôte (jamais une adresse IP), sans `sslmode` ni autre paramètre `ssl…`.
3. Vérifier la connexion depuis un poste, en lecture seule, avec la commande en tête de [`audit-permissions.sql`](../scripts/security/audit-permissions.sql).
4. Activer ensuite *Enforce SSL on incoming connections* dans le même écran Supabase.

### Rôles et RLS

Avant la première migration, exécuter [`roles.sql`](../scripts/security/roles.sql) dans le SQL Editor, puis définir les mots de passe de `boura_api`, `boura_migrator` et `boura_backup`. L'API n'utilise que `boura_api` (pooler : utilisateur `boura_api.<référence du projet>`). L'ordre complet est dans le [runbook](security/deployment-runbook.md).

### Appliquer les migrations

Railway les applique **avant chaque déploiement** (*Pre-Deploy Command*), avec `MIGRATION_DATABASE_URL` ; la commande de démarrage retire ce compte à l'API. Les réglages sont dans le [runbook](security/deployment-runbook.md#3-api-sur-railway). Rien à déclarer dans GitHub.

Sauvegarder **avant** de fusionner dans la branche déployée une livraison qui contient une migration.

Toute migration qui crée une table doit ensuite appeler `SELECT boura_secure_table('nom_de_la_table')`.

## 3. Déploiement, dans cet ordre

1. **Base et API** avec `ORDERING_ENABLED=false`, les migrations appliquées d'abord (voir ci-dessus).
2. **Compte admin**, une seule fois, par `railway ssh` (`ADMIN_EMAIL` doit être une vraie boîte : le mot de passe n'est envoyé que là) :

   ```bash
   pnpm --filter @boura/backend seed
   ```

3. **Admin**, puis se connecter et changer le mot de passe. Saisir catégories, produits, bouquets, zones et informations de la boutique.
4. **Client**, après la saisie, pour que le plan du site soit complet.
5. **Domaine**.

## 4. Recette

Contrôles automatiques, sans aucune écriture :

```bash
node scripts/recette.mjs https://api.boura.tn/api https://boura.tn https://admin.boura.tn
```

À la main :

- [ ] Liste « Interrupteur fermé » de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10.
- [ ] Depuis deux connexions différentes (wifi puis mobile), les limites de débit se comptent séparément. Sinon, corriger `TRUST_PROXY_HOPS`.
- [ ] Admin : parcourir les écrans, console du navigateur ouverte, sans message « Content Security Policy ».
- [ ] Réservation par téléphone avec notes, confirmation, annulation : le stock revient à sa valeur de départ.
- [ ] Message de contact reçu par la boutique, confirmation reçue par le visiteur.
- [ ] Fiche contrôlée avec l'outil de test des résultats enrichis de Google ; plan du site envoyé à la Search Console.
- [ ] Comptes de test absents, textes légaux relus ([spec-conformite-legale-rgpd.md](spec-conformite-legale-rgpd.md) § 8).

## Ouverture de la commande (lot 3, C9)

### Avant la bascule

- [ ] Migrations jouées en production, `1761800000000-CancelReason` comprise, après une sauvegarde.
- [ ] Restauration d'une sauvegarde essayée ([backup-restore.md](security/backup-restore.md)).
- [ ] Créneaux, capacités, zones et tarifs réels saisis pour Midoun.
- [ ] Houmt Souk : adresse, téléphone, horaires, date et heures d'ouverture, zones et créneaux, ou boutique laissée décochée.
- [ ] Bénéficiaire et RIB saisis, ou laissés vides : virement et mandat ne sont alors pas proposés.
- [ ] Accord écrit de Western Union et MoneyGram (DC6). Sans lui, laisser décochée la case « Proposer le mandat » (Réglages) : le virement reste proposé.
- [ ] CGV et politique de confidentialité relues par un juriste ; mentions « à compléter » de l'article 1 remplies.
- [ ] Un e-mail de chaque sorte reçu depuis Resend.
- [ ] Nouveaux e-mails ([spec-emails.md](spec-emails.md)) : site client déployé **avant** l'API, sinon les images manquent ; IBAN saisi ou laissé vide ; compte d'essai créé pour vérifier l'e-mail d'accès.
- [ ] Carte 8,5 × 5,5 cm et fiche d'atelier imprimées sur la vraie imprimante, écran essayé sur la vraie tablette.

### Recette en production, avec de vraies personnes

- [ ] Cadeau payé d'avance, de la commande à « Remis à… ».
- [ ] Retrait payé en boutique, à Midoun puis à Houmt Souk.
- [ ] Livraison à soi-même, payée au livreur, puis remise de caisse.
- [ ] Les deux caisses pointées.
- [ ] Annulation d'une commande payée et remboursement le lendemain.
- [ ] Commande non payée, expirée, place rendue.
- [ ] Créneau rempli par téléphone, affiché complet sur le site.
- [ ] Une journée complète dans chaque atelier.

### Page de pré-lancement

`COMING_SOON_ENABLED=true` sur le site client remplace toutes les pages publiques par une page unique, suivi de commande et pages légales compris. Pour ouvrir la boutique, retirer la variable. Dans les deux sens, **redéployer** : la valeur est lue à la compilation.

En local, supprimer `apps/client/.next` et `.next-e2e` après avoir changé la valeur : les types d'une compilation précédente feraient échouer la suivante.

Garder cette période courte : les autres adresses répondent avec `noindex`, et des fiches déjà indexées peuvent sortir des moteurs de recherche.

Tant qu'elle est active, `scripts/recette.mjs` signale des échecs sur les fiches bouquet : c'est attendu.

### Ouvrir la vitrine avant la commande (Boura Houmt Souk)

Détails et critères dans [spec-ouverture-houmt-souk.md](spec-ouverture-houmt-souk.md), OH5-2.

1. Sauvegarder la base. Aucune migration pour cette livraison.
2. Déployer l'API, puis l'admin, dans la foulée : entre les deux, l'ancien écran des Réglages peut refuser d'enregistrer la carte « Boutique ».
3. Admin, Réglages : saisir l'adresse, le téléphone, les horaires, la date et les heures d'ouverture de Houmt Souk, cocher « Proposer cette boutique sur le site », enregistrer.
4. Netlify, site client : retirer `COMING_SOON_ENABLED`, garder `NEXT_PUBLIC_ORDERING_ENABLED=false`, puis **recompiler**. Sur l'API, vérifier `ORDERING_ENABLED=false`.
5. Dérouler la liste « Interrupteur fermé » de [spec-mode-vitrine.md](spec-mode-vitrine.md) § 10, et vérifier la barre sur l'accueil et la page `/houmt-souk` sur un vrai téléphone.
6. Publier le lien sur Instagram et Facebook **après** ces contrôles.

Ne pas ouvrir la commande en ligne avant l'ouverture de la boutique : le retrait à Houmt Souk serait proposé aussitôt.

### Bascule

1. Sauvegarder la base.
2. Railway : `ORDERING_ENABLED=true`.
3. Netlify, site client : `NEXT_PUBLIC_ORDERING_ENABLED=true`, retirer `COMING_SOON_ENABLED` s’il est posé, puis **recompiler** (les valeurs sont lues à la compilation).
4. `node scripts/recette.mjs <API> <SITE> <ADMIN> --ouvert`, puis une commande réelle.

Commencer avec une petite capacité par créneau et l'augmenter après une semaine.

### Refermer la commande

Remettre les deux variables à `false` et recompiler le site. Le panier et le paiement se ferment ; le suivi, la référence d'un mandat, l'atelier, la tournée et l'admin continuent de fonctionner pour les commandes en cours.

## 5. Surveillance et retour arrière

- Surveiller `https://<api>/api/health` avec une alerte par e-mail.
- Le service Railway ne doit pas se mettre en veille (*Serverless* désactivé) : les e-mails partent d'une file traitée par l'API, qui s'arrêterait avec elle. Raisons et seuils pour en changer : [spec-emails.md](spec-emails.md) § 4.
- Les e-mails abandonnés après plusieurs essais apparaissent dans l'admin, sous Réglages, avec « Relancer ».
- Retour arrière : redéployer la version précédente depuis l'hébergeur.
- Une session dure 24 h sans activité, 30 jours au plus. Pour déconnecter tout le monde : `DELETE FROM sessions;`.
- Une migration convertit des données (unités des produits, adresses et statuts des bouquets) et en ajoute au schéma : **sauvegarder la base juste avant** toute mise à jour d'une base qui contient déjà des données.
- Sur une base existante, **tous les bouquets « en rupture » passent en « Retiré »** : avant cette version, rien ne les distinguait de ceux retirés à la main. Après la mise à jour, filtrer sur « Retiré » dans l'admin et remettre en vente ceux qui étaient en vraie rupture. Sans stock suffisant, ils reviennent « en rupture » et se réactivent au réassort.

### Passage aux sessions (lot 2, S6)

Pour une installation qui tournait avec les jetons :

1. Brancher `api.boura.tn` et `admin.boura.tn`, puis mettre à jour `FRONTEND_ADMIN_URL` et `NEXT_PUBLIC_API_URL`.
2. **Sauvegarder la base** (la migration ajoute la table `sessions`).
3. Déployer l'API puis l'admin à la suite ; entre les deux, l'admin ne fonctionne pas.
4. Chacun se reconnecte une fois.
5. **Ne rien retirer des hébergeurs à ce stade** : un retour arrière (API et admin ensemble) a besoin des anciennes variables et d'Upstash.

À la livraison suivante, quand le retour arrière n'est plus utile :

- Migration supprimant `users.token_version`, que la nouvelle API ne fait qu'incrémenter pour ce retour arrière.
- Retirer des hébergeurs : `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRATION`, `JWT_EXPIRATION`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` ; dans le site admin, `API_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `INTERNAL_API_SECRET`. Supprimer la base Upstash.

## Remboursements (lot 3, C1)

- Jouer les migrations `CreateRefunds` et `RefundCorrections` après une sauvegarde : elles n'ajoutent que des colonnes et une table.
- Déployer l'API puis l'admin à la suite : l'ancien admin ne sait pas demander le sort de l'argent à l'annulation d'une commande payée, l'API la refuse.
- **Prévenir la boutique** : des journaux de caisse passés peuvent changer, les encaissements des commandes annulées y reviennent. Si l'argent a été rendu à l'époque, rien ne l'enregistre : un remboursement saisi aujourd'hui serait daté d'aujourd'hui.

## Créneaux et commande cadeau (lot 3, C2 et C3)

- Jouer les migrations `CreateSlots`, `AddGiftOrders` et `AddClosedDates` après une sauvegarde. `AddGiftOrders` modifie des données : e-mails en minuscules, téléphones à 8 chiffres préfixés `+216`, frais de livraison ajoutés au total des commandes du site. Elle s'arrête sans rien changer si un montant est incohérent.
- Déployer l'API, puis le site et l'admin à la suite : une ancienne version du site ne peut plus commander.
- Régler dans l'admin, avant d'ouvrir les commandes : « Créneaux » (7 jours × 3 créneaux de 5 bouquets par défaut) et « Zones ».
- Les fleurs sortent maintenant du stock au passage **en préparation**, et non plus à la confirmation. **Prévenir l'atelier.**
- Les coordonnées du destinataire d'un cadeau et le mot de la carte sont effacés 90 jours après la fin de la commande.

## Paiement d'avance (lot 3, C4)

- Jouer la migration `AddPrepayment` après une sauvegarde : elle ne fait qu'ajouter. Le statut `AWAITING_PAYMENT` ne peut pas être retiré ensuite.
- Déployer l'API, puis l'admin et le site.
- Dans l'admin, « Réglages » : saisir le bénéficiaire, le RIB et le délai de paiement (48 h par défaut). Sans ces champs, virement et mandat ne sont pas proposés. Le mandat demande en plus sa case à cocher (C9).
- Le site ne propose pas encore ces moyens de paiement (C5), et sa page de suivi ne permet pas encore de saisir la référence d'un mandat : ne pas les activer avant.
- DC6 : obtenir l'accord écrit de Western Union et MoneyGram avant de proposer le mandat.

## Deux boutiques (lot 3, C13)

- La migration rattache l'existant à Midoun et copie la semaine type pour Houmt Souk, inactive : activer la boutique active ces créneaux (sauf si vous en avez déjà activé vous-même).
- Pour ouvrir Houmt Souk : dans les réglages, saisir l'adresse et le téléphone, cocher « Proposer la boutique de Houmt Souk » et enregistrer, puis rattacher ses zones dans « Zones de livraison » et vérifier ses créneaux.
- Le choix de la boutique de retrait sur le site arrive avec C5 : d'ici là, un retrait commandé en ligne se fait à Midoun.

## Unités, magasins et paiements de l'admin (décembre 2026)

- Aucune migration. Déployer l'API puis l'admin à la suite : le nouvel admin appelle `/admin/products/units` et envoie le filtre `shop`, l'ancienne API les refuse.
- La liste des unités est gardée dans la table `settings` (clé `catalog.units`). Sans modification : tige, bouquet, pièce, papier.
- Nouveaux moyens d'encaissement dans l'admin : D17 et mandat poste. Le mandat poste compte comme des **espèces** dans la caisse, comme Western Union et MoneyGram ; D17 n'y compte pas. **Prévenir la boutique.** Le choix proposé à l'acheteur sur le site ne change pas.
- L'admin demande à ne pas être indexé. S'il apparaît déjà dans Google, demander son retrait dans la Search Console.
- Le tri par popularité ne répond plus en erreur 500 : déployer l'API suffit.
