# Brief de producto: ASRental

## Problema
Un corredor que administra varias propiedades reparte su día entre planillas, WhatsApp y contratos en PDF. Le cuesta saber quién debe, qué regla se aplica a cada contrato y qué gestión ya se hizo.

## Usuario
Andrés, corredor independiente (persona ficticia). Trabaja desde el teléfono, entre visitas, y necesita resolver cada caso en pocos minutos.

## Propuesta
Una app que muestra el estado de los arriendos y suma un asistente que consulta los cobros, cita la política o el contrato que corresponde y deja preparada la gestión para que el corredor la confirme.

## Las 4 pantallas
| Pantalla | Qué resuelve | IA |
|---|---|---|
| Inicio | Recaudación, atrasos y alertas del mes | Asistente con respuestas en streaming |
| Ficha de propiedad | Contrato, personas y documentos | Preguntas con citas al contrato |
| Registrar pago | Guardar un pago total o parcial | Lee la foto del comprobante y propone los datos |
| Cobranza | Priorizar morosos y registrar gestiones | Redacta el recordatorio; el corredor confirma |

El asistente es un panel que se abre sobre las 4 pantallas. No es una quinta pantalla.

## Caso de la demo
Tomás Herrera lleva 4 días de atraso. El corredor pregunta cuánto debe y si corresponde multa, recibe la respuesta con cita al contrato, confirma un recordatorio y luego registra el pago desde la foto del comprobante.

## Alcance
- Datos sintéticos: 8 propiedades. Los totales se calculan desde esos datos, por lo que difieren de las cifras de muestra del diseño (38 propiedades).
- La fecha de la demo queda fija en el 9 de diciembre de 2026 (`FECHA_DEMO`), la misma del diseño.
- Los recordatorios se registran como gestión, pero **no se envían** a WhatsApp ni a correos reales.
- Quedan fuera las pantallas Cobros, Propiedades, Liquidación, Mantenciones y Reportes del diseño.

## Modelo
| Modelo | Entrada / salida por 1M de tokens (USD) | Uso |
|---|---|---|
| `gemini-3.5-flash-lite` | 0,30 / 2,50 | Agente, comprobantes y redacción |
| `gemini-3.8-flash` | 0,75 / 3,75 hasta el 31-12-2026; 1,50 / 7,50 desde el 01-01-2027 | Alternativa si el primero no alcanza los mínimos |

Precios estándar del endpoint global, consultados el 25-12-2026 en [Google Cloud](https://cloud.google.com/vertex-ai/generative-ai/pricing).

**Decisión: Flash-Lite.** Ambos modelos aprobaron los 12 casos del agente, pero Flash-Lite respondió más rápido y costó cerca de diez veces menos.

| Medición del 25-12-2026 | Casos aprobados | Mediana por caso | Costo de los 12 casos |
|---|---|---|---|
| `gemini-3.5-flash-lite` | 12 de 12 | 6,2 s | USD 0,015 |
| `gemini-3.8-flash` | 12 de 12 | 16,3 s | USD 0,163 |

Los costos usan los precios de 2027. Los tiempos incluyen el evaluador y se midieron con varios casos a la vez, por lo que sirven para comparar, no como tiempo de respuesta esperado en la app. El evaluador fue Flash-Lite en ambas mediciones.

Usamos Gemini en Google Cloud porque Cloud Run se autentica con su cuenta de servicio y no hace falta guardar una clave del modelo.
