---
id: interfaz
version: 1.0.0
usado_por: desarrollo
---
Construye la pantalla **{pantalla}** de ASRental a partir de su diseño y de los tokens de `docs/identidad.md`.

- Conserva la jerarquía y los textos del diseño; reemplaza los datos fijos por la respuesta de {endpoint}.
- Implementa los estados con datos, vacío, cargando y error. El error ofrece reintentar.
- Áreas táctiles de al menos 44 px, foco visible, etiquetas en los campos y contraste AA.
- El color nunca es la única señal de un estado: acompáñalo con texto.
- Ancho base de 390 px. En escritorio, el contenido queda centrado.
