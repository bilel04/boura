# Liste de contrôle Supabase et Railway

Les noms de menus changent : en cas d'écart, chercher le réglage par son nom. Rien ici n'a été vérifié sur le projet réel.

## Supabase

- [ ] **Plan** : noter Free ou Pro (les sauvegardes en dépendent).
- [ ] **Audit** : SQL Editor, `scripts/security/audit-permissions.sql`, après les migrations. Ne pas publier le résultat.
- [ ] **Rôles** : `scripts/security/roles.sql`, puis les mots de passe avec `psql` (`\password`).
- [ ] **Certificat** : *Database → Settings → SSL Configuration*, comparer l'empreinte (voir [mise en ligne](../mise-en-ligne.md)).
- [ ] **SSL imposé** : *Enforce SSL on incoming connections*, dès la création du projet.
- [ ] **Data API** : *Integrations → Data API*, désactiver *Enable Data API* (sur un projet déjà utilisé, vérifier avant dans *Logs → API* qu'aucun appel `/rest/v1` ou `/graphql` n'a lieu). Storage n'en dépend pas. Vérifier ensuite qu'une photo s'affiche et qu'un envoi depuis l'admin fonctionne.
- [ ] **Security Advisor** : traiter les erreurs, justifier les avertissements restants.
- [ ] **Comptes** : double authentification pour chaque membre ; l'imposer à l'organisation demande un plan payant.
- [ ] **Restrictions réseau** (*Database → Settings → Network Restrictions*) : facultatives, et à ne pas activer sans prévoir toutes les sources : adresses sortantes de Railway (variables, sauf option *Static Outbound IPs* de son plan payant, à vérifier), poste de sauvegarde.
- [ ] **Storage** : buckets `bouquets`, `categories`, `products` publics en lecture seule ; limite de 5 Mo et types `image/jpeg`, `image/png`, `image/webp`, `image/gif` sur chacun ; **aucune politique d'écriture** pour `anon` ou `authenticated` sur `storage.objects` (l'API écrit avec `service_role`) ; aucun document privé dans ces buckets.
- [ ] **Sauvegardes** : compte `boura_backup`, voir [sauvegarde et restauration](backup-restore.md).

## Railway

- [ ] Branche déployée, commandes de build, d'avant déploiement et de démarrage, chemin de santé : ceux du [runbook](deployment-runbook.md#3-api-sur-railway).
- [ ] *Serverless* désactivé.
- [ ] `DB_SSL=true`, `NODE_ENV=production`.
- [ ] `TRACKING_TOKEN_KEY` et `TRACKING_TOKEN_ENCRYPT=true` ([ordre d'activation](database-architecture.md#jeton-de-suivi-des-commandes)).
- [ ] `DATABASE_URL` : nom d'hôte, sans paramètre `ssl…`, utilisateur `boura_api.<référence du projet>`.
- [ ] `MIGRATION_DATABASE_URL` : utilisateur `boura_migrator.<référence du projet>`.
- [ ] Pas de `SUPABASE_ANON_KEY` : le code ne la lit pas.
- [ ] Accès au projet réservé aux personnes nécessaires (les variables y sont lisibles), double authentification.

## GitHub

- [ ] Aucun secret ni variable à déclarer pour le déploiement.
- [ ] Double authentification, protection des branches `develop` et `main`, *secret scanning* actif.

## Free et Pro

| | Free | Pro (payant) |
|---|---|---|
| Sauvegardes de Supabase | aucune | quotidiennes, 7 jours |
| Photos | jamais incluses | jamais incluses |
| Retour à une minute précise (PITR) | non | en option, environ 100 $ par mois |
| Mise en pause après inactivité | possible | non |
| Double authentification imposée à l'organisation | non | oui |

Pour Boura, le Pro apporte surtout des sauvegardes sans dépendre d'un poste, et un projet jamais mis en pause. Il ne remplace ni la copie des photos ni l'essai de restauration. Le PITR n'est pas justifié au volume attendu. Tarifs à vérifier avant décision.
