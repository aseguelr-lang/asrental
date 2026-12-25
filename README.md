# ASRental

App para corredores de propiedades: muestra el estado de los arriendos y suma un asistente con IA que consulta cobros, cita contratos y políticas, y deja gestiones listas para que el corredor las confirme.

Tarea final del Certificado Profesional en AI Context & Vibe Engineering 2026. Los datos, las personas y los documentos son sintéticos. El detalle del producto está en [docs/brief.md](docs/brief.md).

## Estado

| Parte | Estado |
|---|---|
| Brief, prompts y paleta | Listo |
| Backend con RAG y agente | Construido; falta medirlo con el modelo real |
| Web, móvil, despliegue y tablero | Pendiente |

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

## Evaluaciones

```bash
python ../eval/evaluar_rag.py --solo-recuperacion      # sin modelo
python ../eval/evaluar_rag.py                          # mínimo 8 de 10
python ../eval/evaluar_agente.py --modelo gemini-3.5-flash-lite   # mínimo 9 de 12
```

Resultado actual: la búsqueda léxica encuentra el documento correcto en 10 de 10 preguntas. Esto mide solo la recuperación, no las respuestas. Las otras dos evaluaciones aún no se han corrido porque necesitan acceso a Google Cloud.

## Cómo responde el asistente

1. El agente elige entre 5 herramientas: 3 de lectura y 2 que proponen una escritura.
2. Las propuestas quedan 10 minutos en Redis. Solo se ejecutan cuando el corredor las confirma, y una sola vez.
3. Un evaluador contrasta la respuesta con la evidencia. Si la rechaza, el agente la corrige una vez.
4. El texto llega en streaming por `/api/chat` (SSE). La memoria de sesión dura 6 horas.

Un límite por minuto y un tope diario de tokens acotan el gasto.

## Uso de IA en el desarrollo

Claude Code escribió el código, los prompts y los documentos a partir del diseño y las decisiones de ASR. **Pendiente:** ASR debe completar aquí qué revisó personalmente.
