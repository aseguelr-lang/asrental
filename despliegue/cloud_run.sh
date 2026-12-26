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

# Cuenta propia de la app: solo puede llamar al modelo y leer su secreto.
gcloud iam service-accounts describe "$CUENTA" --project "$PROYECTO" >/dev/null 2>&1 ||
  gcloud iam service-accounts create asrental-app --display-name "ASRental en Cloud Run" --project "$PROYECTO"
for intento in 1 2 3 4 5; do  # Una cuenta recién creada tarda unos segundos en existir para IAM.
  gcloud projects add-iam-policy-binding "$PROYECTO" --member "serviceAccount:$CUENTA" \
    --role roles/aiplatform.user --condition None --quiet >/dev/null && break
  [ "$intento" = 5 ] && exit 1
  sleep 5
done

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
  --allow-unauthenticated --min-instances 0 --max-instances 1 --memory 512Mi --timeout 120 \
  --set-env-vars "GOOGLE_CLOUD_PROJECT=$PROYECTO,GOOGLE_CLOUD_LOCATION=global" ${secretos[@]+"${secretos[@]}"} --quiet

URL="$(gcloud run services describe asrental --project "$PROYECTO" --region "$REGION" --format 'value(status.url)')"
curl --fail --silent --show-error "$URL/api/health"
echo
echo "Publicada en $URL"
