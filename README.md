# ASRental

App para corredores de propiedades: muestra el estado de los arriendos y suma un asistente con IA que consulta cobros, cita contratos y políticas, y deja gestiones listas para que el corredor las confirme.

Tarea final del Certificado Profesional en AI Context & Vibe Engineering 2026. Los datos, las personas y los documentos son sintéticos. El detalle del producto está en [docs/brief.md](docs/brief.md).

## Enlaces

| Qué | Dónde |
|---|---|
| Web (PWA instalable) | https://asrental-1052849049828.us-central1.run.app |
| Salud del backend | https://asrental-1052849049828.us-central1.run.app/api/health |
| Tablero de operación | https://asrental-1052849049828.us-central1.run.app/#/tablero |
| APK para Android | [asrental.apk](https://github.com/aseguelr-lang/asrental/releases/latest/download/asrental.apk) |
| Informe | [docs/informe.pdf](docs/informe.pdf) |
| Video (2:32, con textos y sin voz) | [video-demo.mp4](docs/video-demo.mp4) |

## Evidencias

| Sesión | Evidencia |
|---|---|
| 1. Prompts | [docs/brief.md](docs/brief.md), [prompts/](prompts/) |
| 2. RAG | [rag/](rag/), [eval/preguntas_rag.csv](eval/preguntas_rag.csv) |
| 3. Multimodal y diseño | [assets/](assets/), [docs/identidad.md](docs/identidad.md) |
| 4. Agente | [backend/](backend/), [eval/casos_agente.json](eval/casos_agente.json) |
| 5. Interfaz | [docs/vibe.md](docs/vibe.md), [docs/prueba_usuarios.md](docs/prueba_usuarios.md) (3 personas, 4 de 5 hallazgos), [ensayo simulado](docs/ensayo_simulado.md) |
| 5. GitHub y Docker | [Dockerfile](Dockerfile), [.github/workflows/](.github/workflows/) |
| 6. Web | [frontend/](frontend/) |
| 7. Móvil | [mobile/](mobile/) |
| 8. Operación | [docs/operacion.md](docs/operacion.md) |

## La app en Android

| Inicio | Propiedad | Pago | Cobranza | Asistente |
|---|---|---|---|---|
| <img src="docs/evidencia/android-inicio.jpg" width="150" alt="Inicio en Android"> | <img src="docs/evidencia/android-propiedad.jpg" width="150" alt="Propiedad en Android"> | <img src="docs/evidencia/android-pago.jpg" width="150" alt="Pago en Android"> | <img src="docs/evidencia/android-cobranza.jpg" width="150" alt="Cobranza en Android"> | <img src="docs/evidencia/android-asistente.jpg" width="150" alt="Asistente en Android"> |

Capturas del recorrido automático que corre en un emulador en cada cambio de la app, contra el backend publicado.

## Arquitectura

```mermaid
flowchart LR
  web[Web React · PWA] --> api
  movil[App Android · Expo] --> api
  subgraph Cloud Run
    api[FastAPI] --> agente[Agente con 5 herramientas]
    api --> rag[RAG híbrido]
    agente --> rag
  end
  agente --> gemini[Gemini en Vertex AI]
  rag --> gemini
  api --> redis[(Redis: sesión, propuestas y métricas)]
  secretos[Secret Manager] -.-> api
```

## Probar el backend

```bash
cd backend
python3.13 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest
uvicorn app.main:app --reload   # http://localhost:8000/docs
```

Sin configuración funcionan los datos y `/api/health`; el asistente responde 503. Para activarlo:

```bash
gcloud auth application-default login
export GOOGLE_CLOUD_PROJECT=<tu-proyecto>
```

Las variables están en [.env.example](.env.example) (el backend lee las variables del entorno, no el archivo). `REDIS_URL` se guarda en Secret Manager, nunca en el repositorio.

## Probar la web y la app Android

```bash
cd frontend && npm ci && npm run dev      # http://localhost:5173, con el backend en el puerto 8000
npm run lint && npm test

cd mobile && npm ci
EXPO_PUBLIC_API_URL=https://asrental-1052849049828.us-central1.run.app npx expo run:android
```

Para instalar el APK, ábrelo en el teléfono y permite instalar apps de esa fuente. Lleva firma de depuración, por lo que no sirve para Google Play.

Todo junto, en un contenedor: `docker build -t asrental . && docker run -p 8080:8080 asrental`.

## Evaluaciones

```bash
python ../eval/evaluar_rag.py --solo-recuperacion      # sin modelo
python ../eval/evaluar_rag.py                          # mínimo 8 de 10
python ../eval/evaluar_agente.py --modelo gemini-3.5-flash-lite   # mínimo 9 de 12
```

Resultados con Gemini 3.5 Flash-Lite (25-12-2026, detalle en `eval/resultados/`):

| Evaluación | Resultado | Mínimo |
|---|---|---|
| Preguntas con cita al documento correcto | 10 de 10 | 8 de 10 |
| Casos del agente | 12 de 12 | 9 de 12 |

La primera medición con el prompt final dio 9 de 10: la respuesta a la pregunta 10 era correcta, pero la revisión automática buscaba la frase exacta "no pacta" y el modelo escribió "no se pacta". Se corrigió esa regla y se repitió la medición.

Antes de este resultado se corrigieron dos fallas reales: el agente completaba por su cuenta la fecha y el medio de un pago, y el fragmento de cláusulas no indicaba a quién pertenecía el contrato.

`eval/cloud_shell.sh` corre todo desde Google Cloud Shell.

## Cómo responde el asistente

1. El agente elige entre 5 herramientas: 3 de lectura y 2 que proponen una escritura.
2. Las propuestas quedan 10 minutos en Redis. Solo se ejecutan cuando el corredor las confirma, y una sola vez.
3. Un evaluador contrasta la respuesta con la evidencia. Si la rechaza, el agente la corrige una vez.
4. El texto llega en streaming por `/api/chat` (SSE). La memoria de sesión dura 6 horas.

Un límite por minuto y un tope diario de tokens acotan el gasto.

## Qué hizo el agente y qué revisó ASR

**Claude Code** escribió el código, los prompts, los documentos sintéticos y las pruebas; corrió las evaluaciones; creó el proyecto de Google Cloud y publicó el servicio.

**ASR** definió la idea y el diseño original de las pantallas, eligió las 4 de la entrega, dio los accesos y decidió el alcance. Probó la aplicación vía web y acompañó a las 3 personas que hicieron las pruebas.
