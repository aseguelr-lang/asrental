#!/usr/bin/env bash
# Guarda la dirección de Redis en Secret Manager sin mostrarla en pantalla ni en el historial.
# Uso: bash despliegue/guardar_redis.sh ID_DEL_PROYECTO
set -euo pipefail

PROYECTO="${1:?Indica el id del proyecto de Google Cloud}"
read -rsp "Pega la dirección de Redis (rediss://...) y presiona Enter: " valor
echo
[[ "$valor" =~ ^rediss?:// ]] || { echo "Debe empezar con redis:// o rediss://"; exit 1; }

gcloud services enable secretmanager.googleapis.com --project "$PROYECTO"
gcloud secrets describe redis-url --project "$PROYECTO" >/dev/null 2>&1 ||
  gcloud secrets create redis-url --replication-policy automatic --project "$PROYECTO"
printf %s "$valor" | gcloud secrets versions add redis-url --data-file - --project "$PROYECTO"
echo "Guardada. Ahora corre: bash despliegue/cloud_run.sh $PROYECTO"
