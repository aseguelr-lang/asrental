#!/usr/bin/env bash
# Corre las evaluaciones con Gemini desde Google Cloud Shell y sube los resultados a la rama actual.
# Uso: bash eval/cloud_shell.sh ID_DEL_PROYECTO
set -euo pipefail

export GOOGLE_CLOUD_PROJECT="${1:?Indica el id del proyecto de Google Cloud}"
cd "$(dirname "$0")/.."

gcloud services enable aiplatform.googleapis.com --project "$GOOGLE_CLOUD_PROJECT"

python3 -m venv "$HOME/.asrental-uv"
"$HOME/.asrental-uv/bin/pip" install -q uv
correr() {
  "$HOME/.asrental-uv/bin/uv" run -q --no-project --python 3.13 --with-requirements backend/requirements-dev.txt \
    python "$@"
}

# Las tres evaluaciones son independientes y corren a la vez. Un resultado bajo el mínimo no detiene el
# resto: también hay que guardarlo.
correr eval/evaluar_rag.py || echo "Aviso: el RAG no alcanzó el mínimo o falló." &
for modelo in gemini-3.5-flash-lite gemini-3.8-flash; do
  correr eval/evaluar_agente.py --modelo "$modelo" || echo "Aviso: $modelo no alcanzó el mínimo o falló." &
done
wait

git add eval/resultados
if git diff --cached --quiet; then
  echo "No hay resultados nuevos que subir."
else
  git -c user.name="ASR" -c user.email="255986317+aseguelr-lang@users.noreply.github.com" \
    commit -qm "Agrega los resultados de las evaluaciones con Gemini"
  git push || echo "Los resultados quedaron guardados aquí, pero falta iniciar sesión en GitHub para subirlos."
fi
