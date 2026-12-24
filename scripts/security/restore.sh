#!/usr/bin/env bash
# Restaure une sauvegarde de backup.sh dans une base VIDE, puis vérifie.
#
#   RESTORE_DATABASE_URL  base vide, avec un compte administrateur
#   restore.sh chemin/boura-AAAAMMJJTHHMMSSZ.sql.gz.gpg
#
# Base locale sans SSL : PGSSLMODE=disable
set -euo pipefail

: "${RESTORE_DATABASE_URL:?}"
dump=${1:?"usage : restore.sh fichier.sql.gz.gpg"}
root=$(cd "$(dirname "$0")/../.." && pwd -P)
export PGSSLMODE="${PGSSLMODE:-verify-full}"
export PGSSLROOTCERT="${PGSSLROOTCERT:-$root/apps/backend/certs/supabase-prod-ca-2021.crt}"

(cd "$(dirname "$dump")" && sha256sum --check --quiet "$(basename "$dump").sha256")

sql() { psql "$RESTORE_DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 "$@"; }

# Jamais par-dessus des données
if [ "$(sql -c "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")" != 0 ]; then
  echo "La base cible contient déjà des tables : restauration refusée." >&2
  exit 1
fi

schema=$(cat "${dump%.sql.gz.gpg}.schema-extension")
[[ "$schema" =~ ^[a-z_]+$ ]] || { echo "Schéma d'extension illisible." >&2; exit 1; }

sql -f "$root/scripts/security/roles.sql" > /dev/null
sql -c "CREATE SCHEMA IF NOT EXISTS $schema" -c "CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\" WITH SCHEMA $schema"
# Deux lignes écartées : le schéma existe déjà, et pg_dump 17 ou plus récent écrit
# un réglage (à sa valeur par défaut) qu'un serveur 16 ne connaît pas
gpg --quiet --decrypt "$dump" | gunzip \
  | sed -e '/^CREATE SCHEMA public;$/d' -e '1,40{/^SET transaction_timeout = 0;$/d;}' \
  | sql --single-transaction -f - > /dev/null
sql -f "$root/scripts/security/roles.sql" > /dev/null

echo "Lignes par table :"
sql -c "SELECT c.relname || ' ' || (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM public.%I', c.relname), false, true, '')))[1]::text
        FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' ORDER BY c.relname"
unprotected=$(sql -c "SELECT count(*) FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity")
[ "$unprotected" = 0 ] || { echo "$unprotected table(s) sans RLS après restauration." >&2; exit 1; }
echo "Restauration vérifiée."
