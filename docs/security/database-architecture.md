# Architecture de la base

```
Navigateur ─▶ Next.js ─▶ API NestJS ──(boura_api, TLS vérifié)──▶ PostgreSQL
                            └──(clé service_role)──▶ Supabase Storage
Workflow « Migrations production » ──(boura_migrator)──▶ PostgreSQL
Administrateur ──(postgres, exceptionnel)──▶ PostgreSQL
```

La Data API (PostgREST, GraphQL), Supabase Auth, Realtime et les RPC ne sont pas utilisés.

## Rôles

| Rôle | Usage | Attributs |
|---|---|---|
| `boura_api` | API | Connexion seule : ni superutilisateur, ni `CREATEDB`, `CREATEROLE`, `BYPASSRLS`, ni propriétaire |
| `boura_migrator` | Migrations et sauvegardes | Propriétaire des objets, mêmes restrictions |
| `postgres` | Administration ; membre de `boura_migrator` | Géré par Supabase |
| `anon`, `authenticated`, `service_role` | Data API | Aucun droit sur les tables de Boura |

## Droits

| Objet | `boura_api` | `boura_migrator` | rôles Data API, `PUBLIC` |
|---|---|---|---|
| Tables métier | lire, ajouter, modifier, supprimer | propriétaire | aucun |
| Table `migrations` | lire | propriétaire | aucun |
| Séquences futures | utiliser | propriétaire | aucun |
| Schéma `public` | utiliser | utiliser, créer | `USAGE` de Supabase conservé, sans création |
| `boura_secure_table()` | aucun | propriétaire | aucun |

Les droits des futurs objets dépendent de leur créateur (`ALTER DEFAULT PRIVILEGES`) : `roles.sql` les règle pour `postgres` et pour `boura_migrator`. Un objet créé par un autre rôle (`supabase_admin`) n'est pas couvert.

## RLS

- Activée sur les 25 tables, une politique `boura_api_all` par table, réservée à `boura_api` ; aucune pour `PUBLIC`.
- `USING (true)` : ce n'est **pas** une isolation entre clients. `auth.uid()` n'a pas de sens ici, les connexions de TypeORM ne portent pas l'identité du visiteur.
- Pas de `FORCE ROW LEVEL SECURITY` : le propriétaire (migrations, sauvegarde) doit voir toutes les lignes, et l'API n'est pas propriétaire.
- Compatible avec les transactions et le pooler : aucune variable de session n'est utilisée.
- Nouvelle table : la migration appelle `SELECT boura_secure_table('table')`. Les tests échouent sinon.

Une isolation plus fine (une politique par client, via `SET LOCAL` dans chaque transaction) demanderait de passer toutes les requêtes publiques par une transaction dédiée. Coût élevé, gain faible tant que les clients n'ont pas de compte : non retenue.

Un schéma privé n'est pas retenu non plus : désactiver la Data API et retirer les droits ferment le même accès sans déplacer les tables.

## SSL

- Obligatoire en production (`DB_SSL=true`), certificat et nom d'hôte vérifiés.
- Autorités : celles de Node et la racine « Supabase Root 2021 CA » (`apps/backend/certs/`, expire en avril 2031), ou `DB_SSL_CA`.
- Refusés : paramètres `ssl…` dans l'URL, adresse IP, `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## Jeton de suivi des commandes

Avec `TRACKING_TOKEN_KEY`, le jeton est chiffré (AES-256-GCM) dans la base : une copie de celle-ci, sauvegarde comprise, n'ouvre plus les commandes. Les liens déjà envoyés restent valides, les e-mails différés aussi. Sans la clé, rien ne change.

Activer **après** une période sans problème sur la version déployée :

1. `openssl rand -hex 32`, conserver la valeur dans le gestionnaire de mots de passe.
2. L'ajouter à Render. Au redémarrage, l'API chiffre les jetons existants.

Ensuite :

- **Clé perdue** : l'API ne démarre plus, et les jetons sont irrécupérables. Elle ne doit pas être seulement dans Render.
- **Restaurer une sauvegarde** demande la clé qui était active.
- **Revenir à une version antérieure** : d'abord `pnpm --filter backend tracking-tokens:decrypt` (avec la clé et la base), puis retirer la clé de Render et redéployer.
- **Changer de clé** : déchiffrer, remplacer la clé, redémarrer.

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

## Secrets

| Variable | Où | Rotation |
|---|---|---|
| `DATABASE_URL` (`boura_api`) | Render | `\password boura_api`, puis Render |
| `MIGRATION_DATABASE_URL` | GitHub, environnement `production` | `\password boura_migrator`, puis le secret |
| `SUPABASE_SERVICE_ROLE_KEY` | Render, poste de sauvegarde | Dashboard Supabase, *API Keys* : créer la nouvelle, remplacer partout, révoquer l'ancienne |
| `TRACKING_TOKEN_KEY` | Render et gestionnaire de mots de passe | Voir ci-dessus |
| `JWT_SECRET` | Render | Remplacer : seuls les liens d'export de données en cours expirent |
| `INTERNAL_API_SECRET` | Render et site client | Remplacer aux deux endroits à la suite |
| `RESEND_API_KEY` | Render | Créer, remplacer, révoquer |
| Mot de passe `postgres` | Gestionnaire de mots de passe | Dashboard Supabase, puis les accès qui l'emploient encore |

La clé `service_role` reste côté serveur : les deux sites ne reçoivent que `SUPABASE_URL`. Elle sert à écrire dans le stockage ; elle contourne les politiques, d'où sa confidentialité.
