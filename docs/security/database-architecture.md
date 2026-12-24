# Architecture de la base

```
Navigateur ─▶ Next.js ─▶ API NestJS ──(boura_api, TLS vérifié)──▶ PostgreSQL
                            └──(clé service_role)──▶ Supabase Storage
Avant chaque déploiement (Railway) ──(boura_migrator)──▶ PostgreSQL
Sauvegarde nocturne ──(boura_backup, lecture seule)──▶ PostgreSQL
Administrateur ──(postgres, exceptionnel)──▶ PostgreSQL
```

La Data API (PostgREST, GraphQL), Supabase Auth, Realtime et les RPC ne sont pas utilisés.

## Rôles

| Rôle | Usage | Attributs |
|---|---|---|
| `boura_api` | API | Connexion seule : ni superutilisateur, ni `CREATEDB`, `CREATEROLE`, `BYPASSRLS`, ni propriétaire |
| `boura_migrator` | Migrations | Propriétaire des objets, mêmes restrictions |
| `boura_backup` | Sauvegardes | Mêmes restrictions ; lit, n'écrit rien |
| `postgres` | Administration ; membre de `boura_migrator` | Géré par Supabase |
| `anon`, `authenticated`, `service_role` | Data API | Aucun droit sur les tables de Boura |

## Droits

| Objet | `boura_api` | `boura_backup` | `boura_migrator` | rôles Data API, `PUBLIC` |
|---|---|---|---|---|
| Tables métier | lire, ajouter, modifier, supprimer | lire | propriétaire | aucun |
| Table `migrations` | lire | lire | propriétaire | aucun |
| Séquences | utiliser | lire | propriétaire | aucun |
| Schéma `public` | utiliser | utiliser | utiliser, créer | `USAGE` de Supabase conservé, sans création |
| `boura_secure_table()` | aucun | aucun | propriétaire | aucun |

Les droits des futurs objets dépendent de leur créateur (`ALTER DEFAULT PRIVILEGES`) : `roles.sql` les règle pour `postgres` et pour `boura_migrator`. Un objet créé par un autre rôle (`supabase_admin`) n'est pas couvert.

### Journal des migrations

`boura_api` n'a que `SELECT` sur `public.migrations` : il y vérifie au démarrage qu'il ne manque aucune migration. Seul `boura_migrator` y écrit.

Deux protections différentes, à ne pas confondre : le **privilège SQL** (`GRANT`) dit quelles opérations un rôle peut tenter sur la table ; la **politique RLS** dit quelles lignes elles touchent. Ici la RLS bloquait déjà les écritures, mais le privilège restait accordé : une politique élargie par erreur les aurait rouvertes.

**Écart corrigé** par `RestrictMigrationsJournal1761850000000` : sur une base neuve, le migrateur crée le journal, qui recevait les droits par défaut posés par `roles.sql` (`SELECT, INSERT, UPDATE, DELETE` pour `boura_api`). `boura_secure_table` ajoutait `SELECT` sans rien retirer. La fonction retire désormais tout avant de rendre la lecture, à chaque appel, donc aussi quand `roles.sql` est rejoué.

Contrôle après déploiement : [`verify-journal.sql`](../../scripts/security/verify-journal.sql) dans le SQL Editor. Attendu : la dernière migration est celle du dernier fichier de `migrations/` ; `SELECT` seul pour `boura_api` et `boura_backup` ; aucun droit pour `anon`, `authenticated`, `service_role` ; toutes les tables avec RLS, chacune avec deux politiques (une pour l'API, une pour la sauvegarde) ; 4 types MIME sur chaque bucket.

**Retour arrière** : le `down()` de cette migration est volontairement vide, pour ne pas rendre l'écriture à l'API. Redéployer la version précédente suffit : elle démarre avec une migration de plus en base et n'écrit pas dans le journal.

**Non traité** : `boura_api` garde `USAGE, SELECT` sur `migrations_id_seq` (droits par défaut des séquences). Sans droit d'insertion, il ne peut que consommer des numéros. Le retirer serait un durcissement de plus, à essayer d'abord.

## RLS

- Activée sur toutes les tables, avec deux politiques par table : `boura_api_all`, réservée à `boura_api`, et `boura_backup_read`, en lecture, à `boura_backup` ; aucune pour `PUBLIC`.
- `USING (true)` : ce n'est **pas** une isolation entre clients. `auth.uid()` n'a pas de sens ici, les connexions de TypeORM ne portent pas l'identité du visiteur.
- Pas de `FORCE ROW LEVEL SECURITY` : le propriétaire (migrations, restauration) doit voir toutes les lignes, et les deux autres comptes ne sont pas propriétaires.
- Compatible avec les transactions et le pooler : aucune variable de session n'est utilisée.
- Nouvelle table : la migration appelle `SELECT boura_secure_table('table')`. Les tests échouent sinon.

Une isolation plus fine (une politique par client, via `SET LOCAL` dans chaque transaction) demanderait de passer toutes les requêtes publiques par une transaction dédiée. Coût élevé, gain faible tant que les clients n'ont pas de compte : non retenue.

Un schéma privé n'est pas retenu non plus : désactiver la Data API et retirer les droits ferment le même accès sans déplacer les tables.

## SSL

- Obligatoire en production (`DB_SSL=true`), certificat et nom d'hôte vérifiés.
- Autorités : celles de Node et la racine « Supabase Root 2021 CA » (`apps/backend/certs/`, expire en avril 2031), ou `DB_SSL_CA`.
- Refusés : paramètres `ssl…` dans l'URL, adresse IP, `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Jeton de suivi des commandes

Le jeton peut être chiffré (AES-256-GCM) dans la base : une copie de celle-ci, sauvegarde comprise, n'ouvre alors plus les commandes. Les liens déjà envoyés restent valides, les e-mails différés aussi.

| Variable | Effet |
|---|---|
| `TRACKING_TOKEN_KEY` (`openssl rand -hex 32`) | permet de **lire** les jetons chiffrés |
| `TRACKING_TOKEN_ENCRYPT=true` | fait **chiffrer** les jetons ; demande la clé |

Sans elles, rien ne change. Sur une **installation neuve**, donner les deux dès le départ.

Sur une API **déjà en service**, l'ancienne instance tourne encore pendant qu'une nouvelle démarre : elle doit savoir lire avant que quelque chose soit chiffré.

1. Ajouter la clé seule, et attendre que le déploiement soit terminé.
2. Ajouter `TRACKING_TOKEN_ENCRYPT=true` : au démarrage, l'API chiffre les jetons existants.
3. Une fois l'ancienne instance arrêtée, redéployer une fois : les jetons écrits en clair pendant la bascule sont chiffrés à leur tour.

Ensuite :

- **Clé perdue** : l'API ne démarre plus, et les jetons sont irrécupérables. Elle ne doit pas être seulement dans Railway.
- **Restaurer une sauvegarde** demande la clé qui était active.
- **Revenir à une version antérieure**, dans cet ordre : retirer `TRACKING_TOKEN_ENCRYPT` en gardant la clé, et attendre le redéploiement ; lancer `pnpm --filter backend tracking-tokens:decrypt` (avec la clé et la base) ; déployer l'ancienne version et retirer la clé. Déchiffrer pendant que l'API chiffre encore est refusé.
- **Changer de clé** : retirer l'activation, déchiffrer, remplacer la clé, réactiver.

Le lien envoyé au client porte le jeton en clair ; la file des travaux ne contient que l'identifiant de la commande.

## Conservation des données personnelles

| Donnée | Durée actuelle |
|---|---|
| Destinataire d'un cadeau, message de carte | effacés 90 jours après la fin de la commande |
| Expéditeur d'un mandat | idem |
| Personne qui a reçu la livraison, note d'un échec | idem |
| Sessions | 24 h d'inactivité, 30 jours au plus |
| Travaux terminés / en échec | 7 jours / 30 jours |
| Commandes (acheteur) et messages de contact | **sans limite : durée à décider** avec les obligations comptables |
| Sauvegardes | 30 jours |

Aucune suppression nouvelle n'a été ajoutée : une durée se décide avant d'effacer des données existantes.

## Compte des migrations sur Railway

Railway donne les mêmes variables au build, à la commande avant déploiement et à l'API : `MIGRATION_DATABASE_URL` ne peut pas être réservée aux migrations. La commande de démarrage la retire (`env -u`), et l'API refuse de démarrer si elle la voit. Le processus de l'API ne l'a donc pas, et une injection SQL reste limitée à `boura_api`. En revanche, qui exécuterait du code dans le conteneur, ou accéderait au projet Railway, pourrait la retrouver. Pour l'en écarter tout à fait : retirer la variable et la commande avant déploiement, puis lancer `migration:deploy` depuis un poste avant chaque livraison.

## Secrets

| Variable | Où | Rotation |
|---|---|---|
| `DATABASE_URL` (`boura_api`) | Railway | `\password boura_api`, puis Railway |
| `MIGRATION_DATABASE_URL` | Railway | `\password boura_migrator`, puis Railway |
| `BACKUP_DATABASE_URL` (`boura_backup`) | Poste de sauvegarde | `\password boura_backup`, puis le poste |
| `SUPABASE_SERVICE_ROLE_KEY` | Railway, poste de sauvegarde | Dashboard Supabase, *API Keys* : créer la nouvelle, remplacer partout, révoquer l'ancienne |
| `TRACKING_TOKEN_KEY` | Railway et gestionnaire de mots de passe | Voir ci-dessus |
| `JWT_SECRET` | Railway | Remplacer : seuls les liens d'export de données en cours expirent |
| `INTERNAL_API_SECRET` | Railway et site client | Remplacer aux deux endroits à la suite |
| `RESEND_API_KEY` | Railway | Créer, remplacer, révoquer |
| Mot de passe `postgres` | Gestionnaire de mots de passe | Dashboard Supabase, puis les accès qui l'emploient encore |

La clé `service_role` reste côté serveur : les deux sites ne reçoivent que `SUPABASE_URL`. Elle sert à écrire dans le stockage ; elle contourne les politiques, d'où sa confidentialité.
