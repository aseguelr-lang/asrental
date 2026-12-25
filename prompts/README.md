# Librería de prompts

Cada archivo lleva `id` y `version` (semver) en el encabezado. Los prompts 01, 03, 06 y 07 los carga el backend en ejecución; los demás guían el desarrollo. Las salidas estructuradas se validan con los modelos Pydantic de `backend/app/modelos.py`.

| Cambio | Versión |
|---|---|
| Corrige redacción sin cambiar el comportamiento | parche |
| Agrega una regla o un campo opcional | menor |
| Cambia el formato de salida o quita una regla | mayor |

Todo cambio de 01 o 06 obliga a volver a correr `eval/`.
