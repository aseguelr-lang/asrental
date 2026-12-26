# Prueba con usuarios

**Estado: hecha, con 4 hallazgos de los 5 que pide la rúbrica.** ASR hizo las sesiones con 3 personas, que usaron la app Android, e informó los resultados: 12 de 15 tareas logradas sin ayuda. De ahí salen 4 hallazgos, ya corregidos. ASR volvió a consultar a P2, que no tuvo más comentarios. Las correcciones todavía no se han vuelto a probar con personas. Antes se hizo un [ensayo simulado](ensayo_simulado.md), que no cuenta como prueba con personas.

## Cómo hacerla (10 minutos por persona)
1. En Inicio, toca **Reiniciar demo** antes de cada sesión.
2. Entrega el teléfono con la app abierta y lee las tareas de a una. No ayudes ni expliques dónde tocar.
3. Anota dónde duda, qué toca por error y qué dice en voz alta.
4. Registra a cada persona como P1, P2 y P3, con su ocupación. No anotes nombres ni teléfonos.

**Tareas**
1. "¿Quién te debe más plata y desde cuándo?"
2. "Averigua si a Tomás Herrera le corresponde pagar multa y qué documento lo dice."
3. "Déjale un recordatorio registrado."
4. "Tomás te mandó este comprobante. Registra su pago." (usa el comprobante de ejemplo)
5. "¿Cuándo vence el contrato de Los Leones?"

Al terminar, pregunta: "¿Qué fue lo más confuso?" y "¿Qué cambiarías primero?".

## Participantes
| Persona | Ocupación | Dispositivo | Fecha | Tareas logradas sin ayuda (de 5) |
|---|---|---|---|---|
| P1 | Contador | Samsung S22 | 26-12-2026 | 4 |
| P2 | Estudiante | Honor X5 | 26-12-2026 | 5 |
| P3 | Estudiante | Samsung A05 | 26-12-2026 | 3 |

Tareas no logradas: P1, la 3; P3, la 3 y la 5.

## Hallazgos
La columna "Qué pasó" resume lo que informó ASR.

| N.º | Qué pasó | Quién | Gravedad | Corrección | Pull request |
|---|---|---|---|---|---|
| 1 | No supieron dónde dejar un recordatorio. | P1, P3 | Alta | Botón "Dejar recordatorio" destacado en cada cobro atrasado y acceso directo en Inicio. Antes decía "Recordar", con el mismo peso que otros dos botones. | #8 |
| 2 | No supo dónde ver cuándo vence Los Leones. | P3 | Alta | La ficha muestra arriba "El contrato vence el 28 feb 2027" y hay un acceso directo en Inicio. Antes la fecha estaba dentro de "Vigencia". | #8 |
| 3 | La app les pareció poco intuitiva. | P1, P3 | Media | Inicio pregunta "¿Qué necesitas hacer?" y ofrece 4 tareas con palabras del corredor. | #8 |
| 4 | Logró todo, pero dudó, se demoró y necesitó tiempo para conocer la app. | P2 | Media | Propiedad, Pago y Cobranza explican en una línea para qué sirven, y los botones dicen la acción completa. | #8 |

Al preparar las correcciones se vio que la app Android no tenía el botón "Reiniciar demo" que pide esta pauta. Se agregó, pero no se cuenta como hallazgo de las personas.

| Inicio | Cobranza | Propiedad |
|---|---|---|
| <img src="evidencia/correccion-inicio.jpg" width="220" alt="Inicio con cuatro tareas"> | <img src="evidencia/correccion-cobranza.jpg" width="220" alt="Botón Dejar recordatorio"> | <img src="evidencia/correccion-propiedad.jpg" width="220" alt="Fecha de vencimiento destacada"> |
