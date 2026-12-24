# Liste de contrôle Supabase et Render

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
- [ ] **Restrictions réseau** (*Database → Settings → Network Restrictions*) : facultatives, et à ne pas activer sans prévoir toutes les sources : plages sortantes de Render (partagées entre ses clients), GitHub Actions (adresses variables, le workflow de migration serait bloqué), poste de sauvegarde.
- [ ] **Storage** : buckets `bouquets`, `categories`, `products` publics en lecture seule ; limite de 5 Mo et types `image/jpeg`, `image/png`, `image/webp`, `image/gif` sur chacun ; **aucune politique d'écriture** pour `anon` ou `authenticated` sur `storage.objects` (l'API écrit avec `service_role`) ; aucun document privé dans ces buckets.
- [ ] **Sauvegardes** : compte `boura_backup`, voir [sauvegarde et restauration](backup-restore.md).

## Render

- [ ] Branche déployée et commande de démarrage identiques à `render.yaml`.
- [ ] `DB_SSL=true`, `NODE_ENV=production`.
- [ ] `TRACKING_TOKEN_KEY` et `TRACKING_TOKEN_ENCRYPT=true` ([ordre d'activation](database-architecture.md#jeton-de-suivi-des-commandes)).
- [ ] `DATABASE_URL` : nom d'hôte, sans paramètre `ssl…`, utilisateur `boura_api.<référence du projet>`.
- [ ] Pas de `MIGRATION_DATABASE_URL` sur le service (l'API refuserait de démarrer).
- [ ] Retirer `SUPABASE_ANON_KEY`, que le code ne lit plus.
- [ ] Double authentification du compte Render.
- [ ] *Deploy Hook* copié dans le secret GitHub `RENDER_DEPLOY_HOOK` (facultatif).

## GitHub

- [ ] Environnement `production` : approbation obligatoire, branches autorisées, secrets.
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
