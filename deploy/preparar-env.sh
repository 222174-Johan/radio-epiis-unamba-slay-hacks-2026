#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -e .env ]; then echo '.env ya existe: no se sobrescribe'; exit 0; fi
umask 077
DB_PASSWORD="$(openssl rand -hex 24)"
RADIO_ADMIN_PASSWORD="$(openssl rand -hex 18)"
RADIO_OPERATOR_PASSWORD="$(openssl rand -hex 18)"
printf 'DB_PASSWORD=%s\nRADIO_ADMIN_PASSWORD=%s\nRADIO_OPERATOR_PASSWORD=%s\n' "$DB_PASSWORD" "$RADIO_ADMIN_PASSWORD" "$RADIO_OPERATOR_PASSWORD" > .env
chmod 600 .env
echo 'Credenciales generadas en .env (NO subir a GitHub). Copia las claves a un gestor seguro.'
