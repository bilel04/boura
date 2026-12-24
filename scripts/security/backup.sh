#!/usr/bin/env bash
# Sauvegarde chiffrée de la base et des photos, hors de Supabase.
#
#   BACKUP_DATABASE_URL   connexion directe ou « session pooler » (boura_migrator)
#   BACKUP_DIR            dossier privé, hors du dépôt
#   BACKUP_GPG_RECIPIENT  clé publique GPG ; la clé privée reste ailleurs
#   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   pour les photos
#   BACKUP_RCLONE_REMOTE  facultatif : copie vers un stockage distant privé
#   BACKUP_KEEP_DAYS      facultatif : conservation locale, 30 jours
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

# La restauration doit recréer l'extension dans le même schéma
psql "$BACKUP_DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c \
  "SELECT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'uuid-ossp'" \
  > "$work/$name.schema-extension"

# La base n'est jamais écrite en clair sur le disque
pg_dump "$BACKUP_DATABASE_URL" --schema=public --no-owner --no-privileges --no-comments \
  | gzip | encrypt "$name.sql.gz.gpg"

files=("$name.sql.gz.gpg" "$name.sql.gz.gpg.sha256" "$name.schema-extension")
if [ -n "${SUPABASE_URL:-}" ]; then
  node "$root/scripts/security/storage-copy.mjs" download "$work/photos"
  tar -C "$work/photos" -cf - . | encrypt "$name.photos.tar.gpg"
  files+=("$name.photos.tar.gpg" "$name.photos.tar.gpg.sha256")
else
  echo "ATTENTION : SUPABASE_URL absente, photos NON sauvegardées." >&2
fi

# Les fichiers n'apparaissent qu'une fois la sauvegarde entière
for file in "${files[@]}"; do mv "$work/$file" "$dir/$file"; done

if [ -n "${BACKUP_RCLONE_REMOTE:-}" ]; then
  for file in "${files[@]}"; do rclone copy "$dir/$file" "$BACKUP_RCLONE_REMOTE"; done
fi

# Seulement après une sauvegarde réussie, et seulement les fichiers de ce script
find "${dir:?}" -maxdepth 1 -type f -name 'boura-*' -mtime "+${BACKUP_KEEP_DAYS:-30}" -delete
echo "Sauvegarde $name terminée."
