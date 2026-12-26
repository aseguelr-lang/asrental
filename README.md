# ASRental

App para corredores de propiedades: muestra el estado de los arriendos y suma un asistente con IA que consulta cobros, cita contratos y políticas, y deja gestiones listas para que el corredor las confirme.

Tarea final del Certificado Profesional en AI Context & Vibe Engineering 2026. Los datos, las personas y los documentos son sintéticos. El detalle del producto está en [docs/brief.md](docs/brief.md).

## Estado

| Parte | Estado |
|---|---|
| Brief, prompts y paleta | Listo |
| Backend con RAG y agente | Listo y medido con Gemini |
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

Resultados con Gemini 3.5 Flash-Lite (25-12-2026, detalle en `eval/resultados/`):

| Evaluación | Resultado | Mínimo |
|---|---|---|
| Preguntas con cita al documento correcto | 9 de 10 | 8 de 10 |
| Casos del agente | 12 de 12 | 9 de 12 |

La respuesta a la pregunta 10 era correcta, pero la revisión automática buscaba la frase exacta "no pacta" y el modelo escribió "no se pacta". La regla ya se corrigió; el 9 corresponde a la medición anterior a ese cambio.

Antes de este resultado se corrigieron dos fallas reales: el agente completaba por su cuenta la fecha y el medio de un pago, y el fragmento de cláusulas no indicaba a quién pertenecía el contrato.

`eval/cloud_shell.sh` corre todo desde Google Cloud Shell.

## Cómo responde el asistente

1. El agente elige entre 5 herramientas: 3 de lectura y 2 que proponen una escritura.
2. Las propuestas quedan 10 minutos en Redis. Solo se ejecutan cuando el corredor las confirma, y una sola vez.
3. Un evaluador contrasta la respuesta con la evidencia. Si la rechaza, el agente la corrige una vez.
4. El texto llega en streaming por `/api/chat` (SSE). La memoria de sesión dura 6 horas.

Un límite por minuto y un tope diario de tokens acotan el gasto.

## Uso de IA en el desarrollo

Claude Code escribió el código, los prompts y los documentos a partir del diseño y las decisiones de ASR. **Pendiente:** ASR debe completar aquí qué revisó personalmente.
