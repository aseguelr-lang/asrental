# Base de conocimiento

17 documentos **sintéticos** escritos para este proyecto. Las reglas son políticas inventadas de una corredora ficticia: no son asesoría legal ni describen la ley chilena. Las personas y los contratos tampoco son reales.

- **Chunking:** un fragmento por sección `##`, con el título del documento antepuesto. Son secciones cortas con una sola regla, así que cortar por sección conserva la regla completa y permite citarla con precisión. El título de cada contrato incluye a la persona que arrienda: sin eso, el fragmento de cláusulas no decía de quién era y la pregunta 10 fallaba.
- **Recuperación:** búsqueda léxica BM25 combinada con embeddings (`gemini-embedding-2`, 768 dimensiones) mediante Reciprocal Rank Fusion. Sin modelo configurado funciona solo la parte léxica.
- **Índice:** los vectores se calculan al primer uso y se guardan en Redis con el hash del contenido. Al editar un documento, se recalculan.
