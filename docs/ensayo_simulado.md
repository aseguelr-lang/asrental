# Ensayo simulado de la prueba de usuarios

**Esto no es la prueba con 3 personas.** No participó nadie: Claude recorrió la app publicada con un navegador automático el 25 de diciembre de 2026, siguiendo las tareas de [prueba_usuarios.md](prueba_usuarios.md) con tres perfiles inventados. Sirvió para corregir errores antes de mostrar la app. No mide si una persona entiende las pantallas ni reemplaza las sesiones reales, que ASR hizo después y están en [prueba_usuarios.md](prueba_usuarios.md).

## Perfiles
| Perfil | Cómo se recorrió |
|---|---|
| A. Corredora apurada | Teléfono; toca la primera opción que aparece |
| B. Administradora que prefiere preguntar | Teléfono con letra al 160%; usa el asistente para todo, sin tildes |
| C. Dueño desconfiado | Notebook y teclado; se arrepiente y prueba datos incorrectos |

Los recorridos fueron simultáneos y comparten los datos de la demo. El pago que registró C cambió lo que veía B, y así apareció el problema 4.

## Problemas encontrados en la app y correcciones
| N.º | Qué pasó | Perfil | Gravedad | Corrección |
|---|---|---|---|---|
| 1 | Con el comprobante de Tomás en el cobro de Rosa, la app solo decía que el monto era muy alto. Con un monto menor habría guardado el pago a la persona equivocada. | A | Alta | Avisa que el comprobante es de otra persona y permite cambiar de cobro sin volver a subirlo |
| 2 | La lista de cobranza solo se ordenaba por días de atraso. La primera, Rosa, no es quien debe más. | A | Media | Se puede ordenar por días de atraso o por monto |
| 3 | Al cerrar un recordatorio sin guardar se perdía el texto escrito. | C | Media | El texto sigue ahí al volver a abrirlo |
| 4 | El asistente propuso un recordatorio de pago para un cobro que ya estaba pagado. | B | Alta | El servidor rechaza recordatorios de cobros pagados |
| 5 | Se podía guardar un pago con fecha de 2019. | C | Media | Rechaza fechas de más de 60 días antes del vencimiento |
| 6 | Al recargar la página desaparecía la conversación, aunque el asistente la recordaba. | B | Baja | La conversación se mantiene en la pestaña (solo web) |

## Cómo se comprobó
Las seis correcciones se repasaron en un navegador o con pruebas automáticas: 27 del backend y 6 del código compartido. La lectura del comprobante se simuló en ese repaso.

| Aviso de comprobante ajeno | Orden por monto |
|---|---|
| <img src="evidencia/ensayo-comprobante-ajeno.jpg" width="260" alt="Aviso de que el comprobante es de otra persona"> | <img src="evidencia/ensayo-orden-monto.jpg" width="260" alt="Cobranza ordenada por monto"> |
