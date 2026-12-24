# Sauvegarde et restauration

## Objectifs, à valider

| | Proposition |
|---|---|
| Perte de données acceptable | 24 h : une sauvegarde par nuit, plus une avant chaque migration |
| Délai de reprise | 4 h |
| Conservation | 30 jours |
| Essai de restauration | à la mise en ligne, puis chaque trimestre |

## Sauvegarder (indispensable en Free, utile en Pro)

Prérequis : `bash`, `gpg`, `node` 22, `psql` et `pg_dump` d'une version **au moins égale** à celle du serveur (voir l'audit), et `rclone` pour la copie distante.

Une fois, sur un poste sûr, créer la paire de clés. La clé privée et sa phrase secrète sont conservées hors de ce poste et de Supabase : sans elles, les sauvegardes sont illisibles.

```bash
gpg --quick-generate-key sauvegarde@boura.tn
```

Puis, avec les variables décrites en tête du script (dans un fichier privé, hors du dépôt) :

```bash
scripts/security/backup.sh
```

`BACKUP_DATABASE_URL` utilise le compte `boura_backup`, qui lit tout et n'écrit rien. Il produit la base (schéma `public`) et les photos, chiffrées, avec leur empreinte.

La base est mise à l'abri, et copiée à distance, **avant** les photos. Si une photo ou la copie distante échoue, le script sort en erreur (`INCOMPLÈTE`) : la base est bien là, les photos récupérées sont sous le nom `…photos-partielles…`, et les anciennes copies entières des photos ne sont pas supprimées. Il refuse de commencer si le compte ne peut pas lire une des tables.

Le poste détient aussi la clé `service_role`, nécessaire pour les photos : elle a tous les droits sur le stockage. Le protéger comme un serveur. Planifier chaque nuit (`cron` ou planificateur de tâches) sur une machine toujours allumée, avec une alerte en cas d'échec, et copier vers un stockage **privé** distinct de Supabase (`BACKUP_RCLONE_REMOTE`). La conservation distante se règle chez ce fournisseur : le script ne supprime que ses fichiers locaux.

Jamais de sauvegarde dans le dépôt, dans un artefact GitHub Actions ni dans un lien public.

Ne sont pas sauvegardés : les mots de passe des rôles, les réglages du dashboard, les variables et réglages de Railway.

## Essayer une restauration

Dans une base **vide** et isolée (PostgreSQL local), jamais dans la production. Prendre un serveur d'une version au moins égale à celle de la base sauvegardée (voir l'audit), et un `psql` au moins aussi récent que le `pg_dump` qui a fait la sauvegarde :

```bash
createdb boura_restauration
```

```bash
PGSSLMODE=disable RESTORE_DATABASE_URL=postgresql://postgres@localhost:5432/boura_restauration scripts/security/restore.sh chemin/boura-AAAAMMJJTHHMMSSZ.sql.gz.gpg
```

Le script contrôle l'empreinte, refuse une base non vide, recrée rôles, droits et RLS, puis affiche les lignes par table. Vérifier qu'elles sont plausibles, puis supprimer la base d'essai : elle contient des données clients.

**Sauvegarde antérieure à `RestrictMigrationsJournal`** : les droits ne sont pas dans la sauvegarde, `roles.sql` les repose et l'API n'a que la lecture du journal. La fonction `boura_secure_table` et la liste des migrations restaurées sont en revanche les anciennes : lancer `migration:deploy` après la restauration, puis [`verify-journal.sql`](../../scripts/security/verify-journal.sql).

## Restaurer les photos

```bash
mkdir photos && gpg --decrypt chemin/boura-….photos.tar.gpg | tar -C photos -xf -
```

```bash
SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/security/storage-copy.mjs upload photos
```

Les buckets doivent exister. Rien n'est écrasé.

## Reprise après incident

1. Couper les commandes (`ORDERING_ENABLED=false`) et, en cas d'intrusion, changer tous les secrets ([architecture](database-architecture.md#secrets)).
2. Créer un projet Supabase neuf ; créer les trois buckets publics.
3. Restaurer la base (`restore.sh`, sans `PGSSLMODE=disable`), définir les mots de passe des rôles.
4. Restaurer les photos.
5. Les adresses des photos sont enregistrées en entier : si l'adresse du projet change, les réécrire.

   ```sql
   BEGIN;
   UPDATE categories SET image_url = replace(image_url, 'https://ANCIEN.supabase.co', 'https://NOUVEAU.supabase.co');
   UPDATE order_items SET bouquet_image = replace(bouquet_image, 'https://ANCIEN.supabase.co', 'https://NOUVEAU.supabase.co');
   UPDATE bouquets SET images = replace(images::text, 'https://ANCIEN.supabase.co', 'https://NOUVEAU.supabase.co')::jsonb;
   UPDATE products SET images = replace(images::text, 'https://ANCIEN.supabase.co', 'https://NOUVEAU.supabase.co')::jsonb;
   COMMIT;
   ```

6. Mettre à jour Railway (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `SUPABASE_URL`, clé), et recompiler les deux sites (`SUPABASE_URL` y est lue à la compilation).
7. Déconnecter tout le monde : `DELETE FROM sessions;`.
8. Les commandes passées depuis la sauvegarde sont perdues : les reconstituer à partir des e-mails envoyés.

## Avec le plan Pro

Sauvegardes quotidiennes de la base, 7 jours, restaurées depuis le dashboard **par-dessus** le projet. Elles ne contiennent pas les photos, et disparaissent avec le projet : garder la copie indépendante ci-dessus, même moins fréquente.
