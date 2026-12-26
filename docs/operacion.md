# Operación

- **Web y API:** https://asrental-1052849049828.us-central1.run.app
- **Salud:** https://asrental-1052849049828.us-central1.run.app/api/health
- **Tablero:** https://asrental-1052849049828.us-central1.run.app/#/tablero

## Tablero
![Tablero con latencia, tokens, errores y costo](evidencia/tablero.jpg)

Captura del 25-12-2026, 21:43 (hora de Chile), después de dos pruebas de carga. El tablero resume hasta las últimas 2.000 solicitudes HTTP y 2.000 llamadas al modelo de las últimas 24 horas. Mide el tiempo dentro del servidor, sin la red del usuario. Cada medición también queda en Cloud Logging como JSON.

## SLO
En una ventana de 24 horas:

| Señal | Objetivo | Medido el 25-12-2026 |
|---|---|---|
| Solicitudes sin error del servidor | 99% o más | 100% (2.024 solicitudes) |
| Lecturas, percentil 95 | Menos de 1 s | 33 ms en el servidor |
| Turno del asistente, percentil 95 | Menos de 15 s | 4,7 s (24 turnos) |

**Si no se cumple:** revisar el tablero y los registros, volver a la revisión anterior en Cloud Run si el problema partió con un despliegue y detener cambios nuevos hasta recuperar el objetivo.

## Prueba de carga
Se corrió [`eval/prueba_carga.py`](../eval/prueba_carga.py) desde Cloud Shell contra el servicio publicado, con una sola instancia. El detalle está en [`eval/resultados/carga.json`](../eval/resultados/carga.json).

| Prueba | Solicitudes | Éxito | Mediana | Percentil 95 | Máximo |
|---|---|---|---|---|---|
| Lecturas, 20 usuarios por 30 s | 6.042 (200 por segundo) | 100% | 79 ms | 286 ms | 10,1 s |
| Asistente, 3 turnos a la vez | 12 | 100% | 2,6 s | 8,3 s | 8,3 s |

El primer texto del asistente apareció a los 1,5 s (mediana).

**Una primera corrida falló en 6% de las lecturas.** Abría una conexión nueva por solicitud y varias quedaron detenidas cerca de 15 s. El servidor no registró errores en esa corrida y, al reutilizar conexiones como lo hace un navegador, no hubo fallas. Lo más probable es un límite de conexiones en Cloud Shell, pero no quedó demostrado. El máximo de 10,1 s de la segunda corrida tampoco tiene causa confirmada.

**Límites de la prueba:** 12 turnos son pocos para un percentil 95 confiable, y no se midió el arranque en frío.

## Costos
Con Gemini 3.5 Flash-Lite, un turno costó en promedio **USD 0,0015** en 24 turnos, incluido el evaluador.

| Escenario | Supuesto | Costo del modelo |
|---|---|---|
| Una conversación | 5 turnos | USD 0,008 |
| Un corredor al mes | 10 conversaciones al día, 30 días | USD 2,3 |
| 50 corredores al mes | Mismo uso | USD 116 |
| Peor caso con el tope diario actual | 500.000 tokens al día, todos de salida | USD 1,25 al día, USD 38 al mes |

Los turnos de una conversación larga llevan más historial, así que pueden costar algo más que el promedio medido. Cloud Run usa la capa gratuita y `min-instances 0`; con el volumen de la demo se espera costo cero o cercano a cero.

**Controles de gasto**
- Tope de 500.000 tokens al día (`LIMITE_TOKENS_DIA`). Al llegar, el asistente responde que se alcanzó el tope y el resto de la app sigue funcionando. Las solicitudes que ya estaban en curso pueden pasarlo levemente.
- 20 solicitudes por minuto por dirección IP en el asistente y en los registros.
- Una instancia como máximo.

## Despliegue
```bash
bash despliegue/guardar_redis.sh ID_DEL_PROYECTO   # una vez; pide la dirección sin mostrarla
bash despliegue/cloud_run.sh ID_DEL_PROYECTO
```

La app corre con una cuenta de servicio que solo puede usar Vertex AI y leer su secreto. Otra cuenta construye la imagen. No hay claves del modelo.

**Volver atrás:** `gcloud run services update-traffic asrental --region us-central1 --to-revisions REVISION=100`

## Redis
La sesión, las propuestas, el tope diario y las métricas se guardan en Redis Cloud, con un prefijo propio porque la base es compartida. `/api/health` muestra `"redis":"conectado"`.

Prueba del 25 de diciembre de 2026: se preguntó por la deuda de un arrendatario en la revisión 7 y se reemplazó por la revisión 8. En la misma sesión, el asistente recordó el nombre y el monto; en una sesión nueva respondió que no tenía una pregunta anterior. Una propuesta confirmada dos veces se ejecutó una sola vez.

## Pendientes de producción
- **Redis sin cifrado:** la base de Redis Cloud acepta conexiones sin TLS, así que los datos viajan sin cifrar entre Cloud Run y Redis. Se acepta porque son sintéticos. Con datos reales hay que activar TLS.
- No hay inicio de sesión; por eso solo se usan datos sintéticos.
- No hay alertas automáticas cuando se incumple el SLO.
