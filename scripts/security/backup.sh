#!/usr/bin/env bash
# Sauvegarde chiffrée de la base et des photos, hors de Supabase.
#
#   BACKUP_DATABASE_URL   connexion directe ou « session pooler » (boura_backup)
#   BACKUP_DIR            dossier privé, hors du dépôt
#   BACKUP_GPG_RECIPIENT  clé publique GPG ; la clé privée reste ailleurs
#   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   pour les photos
#   BACKUP_RCLONE_REMOTE  facultatif : copie vers un stockage distant privé
#   BACKUP_KEEP_DAYS      facultatif : conservation locale, 30 jours
#
# La base est mise à l'abri avant les photos : une photo en erreur ne la fait pas
# perdre. Toute copie incomplète fait sortir en erreur.
#
# Le mot de passe peut rester hors de l'URL (PGPASSWORD ou ~/.pgpass).
set -euo pipefail

: "${BACKUP_DATABASE_URL:?}" "${BACKUP_DIR:?}" "${BACKUP_GPG_RECIPIENT:?}"
root=$(cd "$(dirname "$0")/../.." && pwd -P)
umask 077
mkdir -p "$BACKUP_DIR"
dir=$(cd "$BACKUP_DIR" && pwd -P)
case "$dir/" in
  "$root"/*) echo "BACKUP_DIR est dans le dépôt : choisir un dossier à part." >&2; exit 1 ;;
esac

export PGSSLMODE="${PGSSLMODE:-verify-full}"
export PGSSLROOTCERT="${PGSSLROOTCERT:-$root/apps/backend/certs/supabase-prod-ca-2021.crt}"

# Tout ce qui est inachevé vit ici et disparaît avec le script
work=$(mktemp -d "${dir:?}/.travail.XXXXXX")
trap 'rm -rf -- "${work:?}"' EXIT
name="boura-$(date -u +%Y%m%dT%H%M%SZ)"

encrypt() { # entrée standard -> $1 dans le dossier de travail, avec son empreinte
  gpg --batch --quiet --trust-model always --encrypt --recipient "$BACKUP_GPG_RECIPIENT" --output "$work/$1"
  (cd "$work" && sha256sum "$1" > "$1.sha256")
}

failed=0
days=${BACKUP_KEEP_DAYS:-30}

publish() { # du dossier de travail au dossier de sauvegarde, puis à la copie distante
  for file in "$@"; do mv "$work/$file" "$dir/$file"; done
  [ -n "${BACKUP_RCLONE_REMOTE:-}" ] || return 0
  for file in "$@"; do
    rclone copy "$dir/$file" "$BACKUP_RCLONE_REMOTE" || { failed=1; echo "ATTENTION : $file non copié à distance." >&2; }
  done
}

prune() { # les fichiers de ce script, de ce type seulement, au-delà de la conservation
  find "${dir:?}" -maxdepth 1 -type f -name "$1" -mtime "+$days" -delete
}

# Avec les politiques RLS actives, une table sans politique de lecture serait copiée
# vide, sans erreur : on le refuse avant de commencer
blind=$(psql "$BACKUP_DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c \
  "SELECT count(*) FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND row_security_active(c.oid)
     AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname
                     AND p.cmd IN ('SELECT', 'ALL') AND p.qual = 'true' AND current_user = ANY (p.roles))")
[ "$blind" = 0 ] || { echo "$blind table(s) illisible(s) pour ce compte : la sauvegarde serait vide par endroits (roles.sql ?)." >&2; exit 1; }

# La restauration doit recréer l'extension dans le même schéma
psql "$BACKUP_DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c \
  "SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'uuid-ossp'" \
  > "$work/$name.schema-extension"

# La base n'est jamais écrite en clair sur le disque
pg_dump "$BACKUP_DATABASE_URL" --schema=public --no-owner --no-privileges --no-comments --enable-row-security \
  | gzip | encrypt "$name.sql.gz.gpg"

publish "$name.sql.gz.gpg" "$name.sql.gz.gpg.sha256" "$name.schema-extension"
prune 'boura-*.sql.gz.gpg*'
prune 'boura-*.schema-extension'

if [ -n "${SUPABASE_URL:-}" ]; then
  kind=photos
  node "$root/scripts/security/storage-copy.mjs" download "$work/photos" || { kind=photos-partielles; failed=1; }
  if [ -d "$work/photos" ]; then
    tar -C "$work/photos" -cf - . | encrypt "$name.$kind.tar.gpg"
    publish "$name.$kind.tar.gpg" "$name.$kind.tar.gpg.sha256"
  fi
  # Les anciennes copies entières restent tant qu'une nouvelle n'a pas réussi
  [ "$kind" != photos ] || prune 'boura-*.photos.tar.gpg*'
  prune 'boura-*.photos-partielles.tar.gpg*'
else
  echo "ATTENTION : SUPABASE_URL absente, photos NON sauvegardées." >&2
fi

if [ "$failed" != 0 ]; then
  echo "Sauvegarde $name INCOMPLÈTE : la base est dans $dir, voir les messages ci-dessus." >&2
  exit 1
fi
echo "Sauvegarde $name terminée."
