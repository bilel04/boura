# Audit de la base PostgreSQL / Supabase

Audit statique du code de `develop` et essais sur un PostgreSQL 16 local, en décembre 2026. **Aucun accès au projet Supabase** ni à l'hébergeur de l'API : leurs réglages réels restent à vérifier. L'audit initial portait sur Render, remplacé depuis par Railway.

> Ce document décrit des faiblesses qui restent ouvertes tant que les opérations du [runbook](deployment-runbook.md) ne sont pas faites. Le dépôt est public : appliquer en production dès que la branche est poussée.

## Matrice des risques

Certitude : **C** confirmé dans le code ou par essai, **H** hypothèse, **V** à vérifier dans un dashboard. Les lignes citées sont celles de `develop` avant correction.

| Niv. | Constat | Fichier | Impact métier | Cert. | Correction | Conséquence de la correction |
|---|---|---|---|---|---|---|
| P0 | Aucune RLS sur aucune table (25 avec les livraisons, C7) | `migrations/` | Lecture ou effacement des clients et commandes par la Data API | C (code), V (exposition) | Migration `SecureTables` | Toute nouvelle table doit appeler `boura_secure_table` |
| P0 | Certificat du serveur jamais vérifié | `typeorm.config.ts:34-39` | Interception des données et du mot de passe | C | `config/database-ssl.ts` | Démarrage refusé si la configuration est faible |
| P0 | Aucune sauvegarde en plan Free ; aucune restauration essayée | `docs/mise-en-ligne.md` | Perte définitive des commandes | V (plan) | [Sauvegarde et restauration](backup-restore.md) | À planifier et surveiller |
| P1 | Un seul compte pour l'API et les migrations | `render.yaml` | Une faille de l'API permet de détruire le schéma | C | `roles.sql`, `MIGRATION_DATABASE_URL` | Migrations avant chaque déploiement |
| P1 | Droits par défaut de Supabase sur `public` | base | Table future exposée | H, V | `roles.sql` | Aucune |
| P1 | `main` : ni `DB_SSL` ni migrations dans `render.yaml` | `render.yaml` de `main` | Connexion en clair si Render suit `main` sans réglage manuel | C (fichier) | `render.yaml` supprimé, Railway | Vérifier la branche suivie par Railway |
| P1 | `sslmode` dans `DATABASE_URL` annule la vérification ; une adresse IP fait comparer le certificat à `localhost` | `pg` | Contournement silencieux | C (essais) | Refus au démarrage | Ne pas les mettre dans les URL sur Railway |
| P2 | Jeton de suivi de commande en clair | `order.entity.ts` | Une fuite de la base donne accès aux commandes | C | Chiffrement facultatif (`TRACKING_TOKEN_KEY` et `TRACKING_TOKEN_ENCRYPT`) | Clé à conserver ; reste en clair tant qu'il n'est pas activé |
| P2 | Suppression de photo : bucket et chemin non contrôlés (administrateur seul) | `media.controller.ts` | La clé du stockage ouvre tous les buckets | C | Bucket et chemin validés, taille limitée à la réception | Au-delà de 6 Mo, réponse 413 |
| P2 | `SUPABASE_ANON_KEY` configurée mais inutilisée | `supabase.config.ts` | Secret sans usage | C | Ne pas la définir | Aucune |
| P3 | Requêtes SQL journalisées en développement, paramètres compris | `typeorm.config.ts` | Données réelles dans un journal local | C | Ne pas copier de données de production en local | |

## Protections déjà présentes

- Sessions : jeton aléatoire haché en SHA-256, cookie `HttpOnly` et `SameSite=Strict`, contrôle d'origine.
- Mots de passe hachés avec bcrypt ; colonnes sensibles exclues des réponses ; réponse publique d'une commande composée champ par champ.
- Requêtes SQL paramétrées ; `synchronize: false`.
- Journal des erreurs sans corps ni paramètres de requête ; configuration de production validée sans afficher de valeur.
- Photos : type détecté sur le contenu, 5 Mo au plus, nom généré, écriture et suppression réservées à l'administrateur.
- Effacement des destinataires et des expéditeurs de mandat après 90 jours ; purge des tâches terminées.

## Corrections réalisées

| Lot | Contenu |
|---|---|
| 1 | SSL strict (API, migrations, scripts), script d'audit en lecture seule |
| 2 | Rôles à moindre privilège, RLS, droits des futurs objets |
| 3 | Migrations sous leur propre compte, avant le déploiement, hors du processus de l'API |
| 4 | Sauvegarde chiffrée, restauration testée, documentation |
| 5 | Chiffrement facultatif du jeton de suivi, contrôle des suppressions de photos |
| Revue | Activation du chiffrement en deux temps ; compte `boura_backup` en lecture seule ; base sauvegardée même si une photo échoue ; chemin des photos contrôlé après décodage ; droits de `boura_secure_table()` retirés après restauration |

Messages de contact : supprimés après 12 mois. Reste : la purge des commandes au-delà de la durée annoncée.

## Audit de la production après le premier déploiement

Deux écarts, corrigés ; le résultat brut de l'audit n'est pas versionné.

- **Droits trop larges sur le journal des migrations** : voir [architecture](database-architecture.md#journal-des-migrations). Les tests ne le voyaient pas : leur base « neuve » avait un journal créé par l'administrateur.
- **Rapport Storage faux** : « types=tous » pour des buckets limités à quatre types. La liste passait en XML élément par élément et sa lecture, vide, était remplacée par « tous ». Le rapport la met maintenant en texte ; « illisible » signale une lecture ratée. La configuration des buckets était correcte.

## À vérifier dans Supabase et Railway

Voir la [liste de contrôle](supabase-production-checklist.md). En premier : résultat de `audit-permissions.sql`, Data API, plan, politiques des buckets, branche et commandes du service Railway.

## Risques résiduels

- La RLS n'isole pas les clients entre eux : `boura_api` voit toutes les lignes. Les droits métier restent ceux de NestJS.
- Une faille de l'API permet toujours de lire et modifier les données (pas le schéma).
- La clé `SUPABASE_SERVICE_ROLE_KEY` donne tous les droits sur le stockage.
- Le compte `postgres` et le dashboard contournent tout : les protéger par un mot de passe unique et la double authentification.
- `MIGRATION_DATABASE_URL` est une variable du service Railway ([détail](database-architecture.md#compte-des-migrations-sur-railway)).
- Les sauvegardes gardent les données effacées jusqu'à leur expiration.
- Le poste de sauvegarde détient la clé `SUPABASE_SERVICE_ROLE_KEY` pour copier les photos : le protéger comme un serveur.
