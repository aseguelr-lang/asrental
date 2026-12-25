---
id: especificacion
version: 1.0.0
usado_por: desarrollo
---
Lee `docs/brief.md` y escribe la especificación de una funcionalidad de ASRental: **{funcionalidad}**.

Entrega un JSON con esta forma:
{"historia": "Como corredor quiero ... para ...", "criterios": ["Dado ... cuando ... entonces ..."], "estados": {"vacio": "", "cargando": "", "error": ""}, "endpoint": {"metodo": "", "ruta": "", "entrada": {}, "salida": {}}, "fuera_de_alcance": [""]}

Incluye entre 3 y 6 criterios comprobables. Toda acción que escriba datos necesita un criterio sobre la confirmación del corredor. No agregues pantallas fuera de las 4 del brief.
