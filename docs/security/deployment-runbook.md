# Runbook de mise en production de la sécurisation

À faire à une heure calme, commandes fermées si possible. Ne passer à l'étape suivante que si la vérification est bonne.

## Prérequis

- Accès administrateur à Supabase, Render et GitHub ; `psql` et `pg_dump` installés.
- L'ancienne `DATABASE_URL` notée dans un gestionnaire de mots de passe : elle sert au retour arrière.
- Une sauvegarde **restaurée avec succès** ([procédure](backup-restore.md)). Avant `roles.sql`, la faire avec l'utilisateur `postgres`.
- La migration `Deliveries` (livreurs) peut être déjà appliquée ou passer en même temps que `SecureTables` : les deux cas sont couverts.
- Si la base n'a pas encore toutes les migrations de `develop`, lire les précautions de [mise en ligne](../mise-en-ligne.md) : certaines modifient des données.

## Étapes

| # | Action | Vérification | Retour arrière |
|---|---|---|---|
| 1 | `audit-permissions.sql`, résultat conservé hors du dépôt | Tables et droits conformes à ce qui est attendu | Lecture seule |
| 2 | Comparer l'empreinte du certificat ; corriger `DATABASE_URL` dans Render (nom d'hôte, sans `ssl…`) | Commande `psql` en `verify-full` réussie | Ancienne valeur |
| 3 | `roles.sql` dans le SQL Editor, puis `\password` des deux rôles | L'API répond toujours ; connexion possible avec les deux rôles | Aucun effet sur `postgres` |
| 4 | GitHub : environnement `production` et secrets | | |
| 5 | Fusionner dans la branche déployée. Le déploiement automatique **échoue** tant que les migrations manquent : c'est voulu, l'ancienne version reste en service | Journal Render : « Migrations à appliquer » | |
| 6 | *Actions → Migrations production* | « Migrations appliquées : …, SecureTables1761750000000 » | `migration:revert` avec `MIGRATION_DATABASE_URL` |
| 7 | *Manual Deploy* (ou crochet) ; l'API utilise encore `postgres` | `/api/health`, connexion admin, une commande d'essai | Redéployer la version précédente |
| 8 | Render : `DATABASE_URL` de `boura_api` | Mêmes vérifications, plus une photo envoyée et un e-mail reçu | Remettre l'ancienne `DATABASE_URL` |
| 9 | Supabase : SSL imposé, puis Data API désactivée | Site, admin et photos | Réactiver |
| 10 | Refaire l'audit ; Security Advisor | `rls=true` partout, aucun droit pour `anon` et `authenticated` | |
| 11 | Planifier la sauvegarde nocturne | Fichiers présents le lendemain | |

## Pour ne pas couper l'API de sa base

- `roles.sql` **avant** la migration : sans `boura_api`, elle s'arrête d'elle-même.
- `DATABASE_URL` ne change qu'à l'étape 8, seule, après vérification des précédentes.
- `postgres` reste membre de `boura_migrator` : l'ancienne URL continue de fonctionner, y compris après la RLS.
- Ne pas activer les restrictions réseau le même jour.

## Variables

| Variable | Où | Valeur |
|---|---|---|
| `DATABASE_URL` | Render | `boura_api`, pooler en mode session |
| `DB_SSL` | Render | `true` |
| `DB_SSL_CA` | Render | seulement si le certificat diffère de celui livré |
| `MIGRATION_DATABASE_URL` | GitHub, environnement `production` | `boura_migrator`, pooler en mode session |
| `RENDER_DEPLOY_HOOK` | idem | facultatif |
