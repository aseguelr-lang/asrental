# Brief de vibe

**Sensación:** un cuaderno ordenado, no un sistema contable. El corredor abre la app entre dos visitas y en pocos segundos sabe qué hacer.

| Queremos | Evitamos |
|---|---|
| Una cifra protagonista por pantalla | Tablas densas |
| Cobrar con respeto y con datos | Rojo intenso, urgencia artificial |
| Que la IA muestre de dónde sacó cada regla | Respuestas sin fuente |
| Que la persona confirme lo que se registra | Acciones automáticas |

## Tokens
Están en [`compartido/tokens.ts`](../compartido/tokens.ts), única fuente para la web y la app Android. El detalle de uso está en [identidad.md](identidad.md).

- **Espacio:** 20 px de margen lateral, 16 px entre bloques, 10 a 12 px dentro de las tarjetas.
- **Forma:** radio de 16 px en tarjetas, 12 a 14 px en botones y campos, 22 px en la tarjeta destacada.
- **Texto:** Inter, 15 px de base, 22 px en títulos y 30 a 32 px en la cifra principal.
- **Tacto:** 44 px o más en los controles; 48 px o más en los botones de Android.

## Estados por pantalla
| Pantalla | Cargando | Vacío | Error |
|---|---|---|---|
| Inicio | Bloques grises (web) o indicador (Android) | "No hay contratos por vencer ni reajustes cercanos" | Motivo y botón Reintentar |
| Propiedad | Igual | Propiedad desocupada, con el valor al que se ofrece | Igual |
| Pago | Igual; el comprobante muestra "Leyendo…" | "No quedan cobros por pagar" | Igual; además valida monto y fecha antes de guardar |
| Cobranza | Igual | Imagen de marca y "Nadie está atrasado" | Igual |
| Asistente | Dice qué está consultando | Tres preguntas sugeridas | Motivo y Reintentar |

| Vacío | Error | Cargando |
|---|---|---|
| <img src="evidencia/estado-vacio.jpg" width="200" alt="Cobranza sin atrasos"> | <img src="evidencia/estado-error.jpg" width="200" alt="Error con botón Reintentar"> | <img src="evidencia/estado-cargando.jpg" width="200" alt="Bloques grises mientras carga"> |

Sin conexión, la web muestra los últimos datos leídos y lo avisa.

## Diferencias con el diseño original
- La barra inferior tiene 4 pestañas, una por pantalla de la entrega, en lugar de 5.
- "Enviar recordatorio a todos" se cambió por "Pedir prioridades al asistente": un envío masivo contradice la confirmación caso a caso.
- Se quitó "Llamar", porque los datos sintéticos no incluyen teléfonos.
- Los recordatorios automáticos quedaron fuera del alcance.
