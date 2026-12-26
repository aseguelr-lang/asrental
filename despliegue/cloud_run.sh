#!/usr/bin/env bash
# Publica la app en Cloud Run. Uso: bash despliegue/cloud_run.sh ID_DEL_PROYECTO
set -euo pipefail

PROYECTO="${1:?Indica el id del proyecto de Google Cloud}"
REGION="${REGION:-us-central1}"
CUENTA="asrental-app@$PROYECTO.iam.gserviceaccount.com"
SECRETO=redis-url
cd "$(dirname "$0")/.."

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com aiplatform.googleapis.com --project "$PROYECTO"

# Dos cuentas propias y acotadas: la de la app solo llama al modelo y lee su secreto; la otra solo construye.
crear_cuenta() {  # nombre, descripción, rol
  local cuenta="$1@$PROYECTO.iam.gserviceaccount.com"
  gcloud iam service-accounts describe "$cuenta" --project "$PROYECTO" >/dev/null 2>&1 ||
    gcloud iam service-accounts create "$1" --display-name "$2" --project "$PROYECTO"
  for intento in 1 2 3 4 5; do  # Una cuenta recién creada tarda unos segundos en existir para IAM.
    gcloud projects add-iam-policy-binding "$PROYECTO" --member "serviceAccount:$cuenta" --role "$3" \
      --condition None --quiet >/dev/null && return
    sleep 5
  done
  return 1
}
crear_cuenta asrental-app "ASRental en Cloud Run" roles/aiplatform.user
crear_cuenta asrental-build "Construye la imagen de ASRental" roles/run.builder

secretos=()
if gcloud secrets versions describe latest --secret "$SECRETO" --project "$PROYECTO" >/dev/null 2>&1; then
  gcloud secrets add-iam-policy-binding "$SECRETO" --member "serviceAccount:$CUENTA" \
    --role roles/secretmanager.secretAccessor --project "$PROYECTO" --quiet >/dev/null
  secretos=(--set-secrets "REDIS_URL=$SECRETO:latest")
else
  echo "Aviso: no existe el secreto $SECRETO. La memoria quedará en el proceso y se perderá al reiniciar."
fi

# Una sola instancia acota el costo y permite funcionar también sin Redis.
gcloud run deploy asrental --source . --project "$PROYECTO" --region "$REGION" --service-account "$CUENTA" \
  --build-service-account "projects/$PROYECTO/serviceAccounts/asrental-build@$PROYECTO.iam.gserviceaccount.com" \
  --allow-unauthenticated --min-instances 0 --max-instances 1 --memory 512Mi --timeout 120 \
  --set-env-vars "GOOGLE_CLOUD_PROJECT=$PROYECTO,GOOGLE_CLOUD_LOCATION=global,REDIS_INDICE=${REDIS_INDICE:-aseguelr}" ${secretos[@]+"${secretos[@]}"} --quiet

URL="$(gcloud run services describe asrental --project "$PROYECTO" --region "$REGION" --format 'value(status.url)')"
curl --fail --silent --show-error "$URL/api/health"
echo
echo "Publicada en $URL"
