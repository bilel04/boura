# Mise en ligne (lot 1, T10)

Guide d'exécution de la tâche T10 de [spec-lot1-mise-en-ligne.md](spec-lot1-mise-en-ligne.md).
Sécurité de la base : suivre le [runbook](security/deployment-runbook.md).
La commande en ligne reste fermée. Rien ici n'a encore été essayé chez les hébergeurs.

## 1. Comptes et réglages

| Où | À faire |
|---|---|
| Supabase | Base de production et stockage des photos. Le plan Free n'a **aucune sauvegarde** : voir [sauvegarde et restauration](security/backup-restore.md). |
| Resend | Vérifier le domaine d'envoi (SPF, DKIM). |
| Render | Service créé depuis `render.yaml`. |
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
| API (Render) | celles de `render.yaml` marquées `sync: false` |
| Client | `API_URL`, `NEXT_PUBLIC_API_URL`, `INTERNAL_API_SECRET`, `SUPABASE_URL`, `NEXT_PUBLIC_ORDERING_ENABLED=false` |
| Admin | `NEXT_PUBLIC_API_URL`, `SUPABASE_URL` |

- `INTERNAL_API_SECRET` est le même dans l'API et le site client.
- **L'admin et l'API doivent partager le même domaine** (`admin.boura.tn` et `api.boura.tn`) : la session est un cookie `SameSite=Strict`. Sous `netlify.app` et `onrender.com`, la connexion échoue.
- `SUPABASE_URL` aussi. Les deux sites la lisent **à la compilation** pour accepter les photos : après un changement de projet Supabase, les recompiler. La compilation échoue sur Netlify si elle manque.
- L'admin n'autorise que l'API (`NEXT_PUBLIC_API_URL`) et les photos (`SUPABASE_URL`), lues à la compilation.
- `TRUST_PROXY_HOPS` dépend de l'hébergeur : la recette le vérifie.
- `FRONTEND_CLIENT_URL` et `FRONTEND_ADMIN_URL` : les adresses publiques, sans barre finale.

### Connexion à la base : avant le premier déploiement

L'API et les migrations refusent un certificat qu'elles ne peuvent pas vérifier. Elles ne démarrent alors pas, et Render garde l'ancienne version en service.

1. Dashboard Supabase, *Database → Settings → SSL Configuration* : télécharger le certificat et comparer son empreinte avec celle du fichier livré. Les deux commandes doivent afficher la même.

   ```bash
   openssl x509 -noout -fingerprint -sha256 -in prod-ca-2021.crt
   ```

   ```bash
   openssl x509 -noout -fingerprint -sha256 -in apps/backend/certs/supabase-prod-ca-2021.crt
   ```

2. Dans Render, `DATABASE_URL` : utiliser le nom d'hôte (jamais une adresse IP) et retirer `sslmode` ou tout autre paramètre `ssl…`.
3. Vérifier la connexion depuis un poste, en lecture seule, avec la commande en tête de [`audit-permissions.sql`](../scripts/security/audit-permissions.sql).
4. Activer ensuite *Enforce SSL on incoming connections* dans le même écran Supabase.

### Rôles et RLS : avant de déployer la migration `SecureTables`

1. Sauvegarder la base.
2. Lancer [`audit-permissions.sql`](../scripts/security/audit-permissions.sql) et garder le résultat (hors du dépôt).
3. Dans le SQL Editor de Supabase, exécuter [`roles.sql`](../scripts/security/roles.sql). Sans lui, la migration s'arrête et l'ancienne version reste en service.
4. Définir les mots de passe avec `psql`, qui ne les envoie pas en clair : `\password boura_api` puis `\password boura_migrator`.
5. Appliquer les migrations (ci-dessous) : `SecureTables` active la RLS. L'API utilise encore l'ancienne `DATABASE_URL`, qui continue de fonctionner.
6. Vérifier une commande et l'admin, puis remplacer `DATABASE_URL` dans Render par celle de `boura_api` (pooler : utilisateur `boura_api.<référence du projet>`). Garder l'ancienne tant que la vérification n'est pas refaite.

### Appliquer les migrations

Elles ne passent plus au démarrage de l'API. Une fois, dans GitHub :

- *Settings → Environments* : créer `production`, avec une approbation obligatoire et les seules branches de déploiement autorisées ;
- y ajouter le secret `MIGRATION_DATABASE_URL` (utilisateur `boura_migrator`) et, au besoin, `RENDER_DEPLOY_HOOK` (Render, *Settings → Deploy Hook*) ;
- vérifier dans Render que la commande de démarrage est celle de `render.yaml`.

À chaque livraison qui contient une migration : sauvegarder, puis *Actions → Migrations production → Run workflow*. Un déploiement lancé avant échoue sans rien casser, et se relance ensuite.

Toute migration qui crée une table doit ensuite appeler `SELECT boura_secure_table('nom_de_la_table')`.

## 3. Déploiement, dans cet ordre

1. **Base et API** avec `ORDERING_ENABLED=false`, les migrations appliquées d'abord (voir ci-dessus).
2. **Compte admin**, une seule fois, depuis le Shell Render (`ADMIN_EMAIL` doit être une vraie boîte : le mot de passe n'est envoyé que là) :

   ```bash
   pnpm --filter backend seed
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

## 5. Surveillance et retour arrière

- Surveiller `https://<api>/api/health` avec une alerte par e-mail.
- L'instance Render ne doit pas se mettre en veille : les e-mails partent d'une file traitée par l'API, qui s'arrêterait avec elle.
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
- Dans l'admin, « Réglages » : saisir le bénéficiaire, le RIB et le délai de paiement (48 h par défaut). Sans ces champs, virement et mandat ne sont pas proposés.
- Le site ne propose pas encore ces moyens de paiement (C5), et sa page de suivi ne permet pas encore de saisir la référence d'un mandat : ne pas les activer avant.
- DC6 : obtenir l'accord écrit de Western Union et MoneyGram avant de proposer le mandat.

## Deux boutiques (lot 3, C13)

- La migration rattache l'existant à Midoun et copie la semaine type pour Houmt Souk, inactive : activer la boutique active ces créneaux (sauf si vous en avez déjà activé vous-même).
- Pour ouvrir Houmt Souk : dans les réglages, saisir l'adresse et le téléphone, cocher « Proposer la boutique de Houmt Souk » et enregistrer, puis rattacher ses zones dans « Zones de livraison » et vérifier ses créneaux.
- Le choix de la boutique de retrait sur le site arrive avec C5 : d'ici là, un retrait commandé en ligne se fait à Midoun.
