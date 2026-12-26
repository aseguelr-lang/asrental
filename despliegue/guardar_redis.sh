#!/usr/bin/env bash
# Comprueba el acceso a Redis y guarda su dirección en Secret Manager. La clave no se muestra ni queda en el historial.
# Uso: bash despliegue/guardar_redis.sh ID_DEL_PROYECTO
set -euo pipefail

PROYECTO="${1:?Indica el id del proyecto de Google Cloud}"
read -rp "Servidor (host, sin puerto): " R_HOST
read -rp "Puerto: " R_PUERTO
read -rp "Usuario [default]: " R_USUARIO
read -rsp "Clave (no se verá al escribirla): " R_CLAVE
echo
export R_HOST R_PUERTO R_USUARIO="${R_USUARIO:-default}" R_CLAVE

direccion="$(python3 "$(dirname "$0")/probar_redis.py")"
unset R_CLAVE

gcloud services enable secretmanager.googleapis.com --project "$PROYECTO"
gcloud secrets describe redis-url --project "$PROYECTO" >/dev/null 2>&1 ||
  gcloud secrets create redis-url --replication-policy automatic --project "$PROYECTO"
printf %s "$direccion" | gcloud secrets versions add redis-url --data-file - --project "$PROYECTO"
echo "Guardada en Secret Manager como redis-url."
