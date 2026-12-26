# Identidad de ASRental

**Nombre:** ASRental. **Tono:** claro, breve y respetuoso, también al cobrar.
**Logo:** casa de trazo blanco sobre verde ([assets/logo.svg](../assets/logo.svg)), tomado del diseño original.
**Tipografía:** Inter, pesos 400 a 700.

| Token | Color | Uso |
|---|---|---|
| `primario` | `#0E7C66` | Botones, enlaces y pestaña activa |
| `primario-oscuro` | `#0A5C4C` | Texto sobre verde suave |
| `primario-suave` | `#E5F4EF` | Estado pagado, selección |
| `tinta` | `#10231F` | Texto principal y tarjeta destacada |
| `tinta-suave` | `#52645F` | Texto secundario |
| `fondo` | `#F3F6F5` | Fondo de la app |
| `superficie` | `#FFFFFF` | Tarjetas |
| `alerta` / `alerta-suave` | `#9A3412` / `#FFF4ED` | Atrasos |
| `parcial` / `parcial-suave` | `#713B12` / `#FEF7C3` | Pago parcial |

**Modalidad extra:** la app recibe la foto de un comprobante y extrae sus datos.

**Imágenes de marca:** `assets/portada.jpg`, `assets/cobranza-vacia.jpg` y `assets/comprobante.jpg`, generadas con `gemini-3.1-flash-lite-image` mediante `assets/generar_imagenes.py`.

| Portada | Cobranza sin atrasos | Lectura de comprobante |
|---|---|---|
| <img src="../assets/portada.jpg" width="150" alt="Edificio de departamentos frente a la cordillera"> | <img src="../assets/cobranza-vacia.jpg" width="240" alt="Escritorio ordenado con llaves y una taza"> | <img src="../assets/comprobante.jpg" width="240" alt="Teléfono que fotografía un recibo"> |

La portada se recortó para quitar dos franjas laterales. La segunda aparece en Cobranza cuando nadie está atrasado. `assets/comprobante-ejemplo.png` no se generó con IA: es un comprobante ficticio dibujado para probar la lectura.
