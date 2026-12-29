# Runbook de première mise en production

L'application n'est pas encore en production : la base part vide et sécurisée, l'API n'utilise jamais le compte `postgres`, et il n'y a ni bascule ni ancienne version à garder en service. Rien ici n'a encore été essayé chez les hébergeurs.

Suivre les étapes dans l'ordre, et ne passer à la suivante que si la vérification est bonne. Les réglages des sites et la recette sont dans [mise en ligne](../mise-en-ligne.md).

## Prérequis

- Comptes Supabase, Railway, GitHub, Netlify et Resend, avec double authentification. Rien à déclarer dans GitHub Actions.
- Le domaine : l'admin et l'API doivent le partager (`admin.…` et `api.…`), sinon la connexion à l'admin échoue.
- Sur un poste : `psql`, `openssl`, `git`.
- Un gestionnaire de mots de passe pour les secrets ci-dessous.

## 1. Préparer

| # | Action | Vérification |
|---|---|---|
| 1 | Fusionner ce travail dans `develop`, par une pull request | CI verte |
| 2 | Choisir la branche déployée : `develop`, ou `main` après y avoir fusionné `develop` | |
| 3 | Générer les secrets et les garder dans le gestionnaire | Voir ci-dessous |

Une commande par secret : trois mots de passe de rôles, `JWT_SECRET`, `INTERNAL_API_SECRET`, `TRACKING_TOKEN_KEY` (64 caractères hexadécimaux). Des mots de passe hexadécimaux s'écrivent tels quels dans une URL.

```bash
openssl rand -hex 32
```

`TRACKING_TOKEN_KEY` et `TRACKING_TOKEN_ENCRYPT=true` se donnent **dès le départ** : les jetons de suivi ne sont alors jamais enregistrés en clair. Cette clé perdue, les jetons le sont aussi ([détail](database-architecture.md#jeton-de-suivi-des-commandes)).

## 2. Supabase

| # | Action | Vérification |
|---|---|---|
| 4 | Créer un projet neuf, en Europe, près de la région Railway choisie | Aucune table dans `public` |
| 5 | Désactiver la Data API (*Enable Data API*) : rien ne l'utilise | *Integrations → Data API* la montre désactivée |
| 6 | Comparer l'empreinte du certificat ([commandes](../mise-en-ligne.md#connexion-à-la-base--avant-le-premier-déploiement)), puis *Enforce SSL on incoming connections* | Les deux empreintes sont identiques |
| 7 | SQL Editor : [`roles.sql`](../../scripts/security/roles.sql) | « Success » |
| 8 | Avec `psql`, définir les mots de passe : `\password boura_api`, `\password boura_migrator`, `\password boura_backup` | Connexion possible avec les trois rôles |
| 9 | Storage : créer les buckets `bouquets`, `categories`, `products` | Publics en lecture, 5 Mo, images seulement, aucune politique d'écriture |

Pour `psql`, copier la chaîne *Session pooler* du bouton *Connect*, sans mot de passe (il est demandé), et vérifier le certificat :

```bash
PGSSLMODE=verify-full PGSSLROOTCERT=apps/backend/certs/supabase-prod-ca-2021.crt psql "host=<hôte du pooler> port=5432 user=postgres.<référence> dbname=postgres"
```

L'utilisateur est `<rôle>.<référence du projet>` : `boura_api.…`, `boura_migrator.…`, `boura_backup.…`.

## 3. API sur Railway

Créer un service à partir du dépôt GitHub, sur la branche déployée. Laisser le répertoire racine à la racine du dépôt (espace de travail pnpm) et ne garder que l'API : les deux sites sont sur Netlify. Si Railway propose *Wait for CI*, l'activer.

**Avant le premier déploiement**, saisir les variables ci-dessous et ces réglages du service :

| Réglage | Valeur |
|---|---|
| Custom Build Command | `pnpm install --frozen-lockfile --prod=false && pnpm --filter @boura/backend build` |
| Pre-Deploy Command | `pnpm --filter @boura/backend migration:deploy` |
| Custom Start Command | `env -u MIGRATION_DATABASE_URL pnpm --filter @boura/backend start:deploy` |
| Healthcheck Path | `/api/health` |
| Serverless (mise en veille) | **désactivé** : les e-mails partent d'une file traitée par l'API |

Ces réglages ne sont pas dans le dépôt : `railway.json` est déprécié par Railway.

La commande avant déploiement applique les migrations avec `boura_migrator` ; si elle échoue, le déploiement s'arrête. La commande de démarrage retire ce compte à l'API, puis refuse de démarrer si une migration manque. Sans `env -u`, l'API refuse aussi.

| # | Action | Vérification |
|---|---|---|
| 10 | Déployer | Journal : « Migrations appliquées : InitialSchema…, …, SecureTables1761750000000 », puis « Base à jour. » ; `/api/health` répond |
| 11 | SQL Editor : [`audit-permissions.sql`](../../scripts/security/audit-permissions.sql), résultat gardé hors du dépôt | Toutes les tables avec `rls=true`, aucun droit pour `anon`, `authenticated`, `service_role` |

Après la livraison de `RestrictMigrationsJournal`, lancer aussi [`verify-journal.sql`](../../scripts/security/verify-journal.sql) ([résultat attendu](database-architecture.md#journal-des-migrations)).

### Variables (service Railway)

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `DB_SSL` | `true` |
| `DB_SSL_CA` | seulement si le certificat diffère de celui livré |
| `DATABASE_URL` | `boura_api`, pooler en mode session, nom d'hôte, sans paramètre `ssl…` |
| `MIGRATION_DATABASE_URL` | `boura_migrator`, mêmes règles |
| `TRACKING_TOKEN_KEY` | étape 3 |
| `TRACKING_TOKEN_ENCRYPT` | `true` |
| `JWT_SECRET`, `INTERNAL_API_SECRET` | étape 3 (le second aussi dans le site client) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | projet de l'étape 4 |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_EMAIL` | Le template `boura-nouveau-membre` ([EM4](../spec-emails.md)) doit être publié dans le même compte Resend que la clé |
| `FRONTEND_CLIENT_URL`, `FRONTEND_ADMIN_URL`, `TRUST_PROXY_HOPS` | [mise en ligne](../mise-en-ligne.md#2-variables) |
| `ORDERING_ENABLED` | `false` |

Ne pas définir `PORT` : Railway le fournit.

## 4. Domaine, compte admin et sites

| # | Action | Vérification |
|---|---|---|
| 12 | Brancher `api.…` sur le service Railway, puis renseigner `FRONTEND_ADMIN_URL` et `FRONTEND_CLIENT_URL` | |
| 13 | Une seule fois : `railway ssh` dans le service en marche, puis `pnpm --filter @boura/backend seed` | E-mail reçu à `ADMIN_EMAIL` |
| 14 | Netlify : site admin sur `admin.…`, puis site client | Connexion, changement du mot de passe, envoi d'une photo |
| 15 | [Recette](../mise-en-ligne.md#4-recette) | Tous les points passés |

Si l'e-mail de l'étape 13 ne part pas, le compte est retiré : corriger Resend et relancer. `railway run` ne convient pas ici : il exécute la commande sur le poste.

## 5. Avant les premiers vrais clients

- [ ] Sauvegarde nocturne planifiée avec `boura_backup` et **une restauration réussie** ([procédure](backup-restore.md)) : le plan Free n'en fait aucune.
- [ ] Données et comptes d'essai supprimés.
- [ ] Audit de l'étape 11 refait, Security Advisor sans erreur.
- [ ] [Liste de contrôle](supabase-production-checklist.md) parcourue.
- [ ] Durées de conservation des commandes et des messages de contact décidées.
- [ ] Textes légaux relus ; accord écrit de Western Union et MoneyGram avant de proposer le mandat.

`ORDERING_ENABLED=true` vient après, avec l'ouverture de la commande en ligne.

## En cas de problème

**Avant les premières vraies données**, rien n'est à préserver : corriger et recommencer l'étape. Si la base est dans un état douteux, créer un autre projet Supabase et reprendre à l'étape 4 (la suppression d'un projet est définitive).

**Ensuite** :

| Problème | Retour arrière |
|---|---|
| Nouvelle version de l'API défaillante | Redéployer le déploiement précédent dans Railway |
| Migration défaillante | Depuis un poste, avec `MIGRATION_DATABASE_URL` et `DB_SSL=true` : `pnpm --filter @boura/backend migration:revert`, après une sauvegarde ; lire d'abord son `down()` |
| Données perdues | [Reprise après incident](backup-restore.md#reprise-après-incident) |

## Ensuite, à chaque livraison avec une migration

**Les migrations s'appliquent toutes seules au déploiement** : sauvegarder **avant** de fusionner dans la branche déployée. Aucune approbation ne les retient. Une migration qui crée une table appelle `SELECT boura_secure_table('nom_de_la_table')`.

## Si le projet Supabase contient déjà des tables d'essai

Préférer un projet neuf. Pour le garder : lancer l'audit, puis suivre les mêmes étapes. `roles.sql` transfère les tables au migrateur et le premier déploiement applique les migrations manquantes ; certaines modifient des données ([précautions](../mise-en-ligne.md#5-surveillance-et-retour-arrière)).
