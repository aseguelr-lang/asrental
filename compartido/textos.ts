import type { NombreIcono } from './iconos'

type Destino = 'cobranza' | 'pago' | 'propiedad' | 'asistente'

/** Accesos de Inicio, escritos como los pediría el corredor y no con el nombre de la pantalla. */
export const TAREAS: { destino: Destino; icono: NombreIcono; texto: string }[] = [
  { destino: 'cobranza', icono: 'chat', texto: 'Dejar un recordatorio' },
  { destino: 'pago', icono: 'pago', texto: 'Registrar un pago' },
  { destino: 'propiedad', icono: 'calendario', texto: 'Ver cuándo vence un contrato' },
  { destino: 'asistente', icono: 'asistente', texto: 'Preguntar al asistente' },
]

/** Una línea por pantalla para quien la abre por primera vez. */
export const GUIA = {
  propiedad: 'Aquí ves cuándo vence cada contrato, las personas y los documentos.',
  pago: 'Elige quién pagó y adjunta el comprobante: los datos se completan solos.',
  cobranza: 'Aquí ves quién está atrasado y le dejas un recordatorio.',
}
