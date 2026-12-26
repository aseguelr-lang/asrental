import type { Accion, EventoChat, Fragmento } from './tipos'

export interface Mensaje {
  id: number
  rol: 'usuario' | 'asistente'
  texto: string
  paso?: string
  citas: Fragmento[]
  acciones: (Accion & { estado: 'pendiente' | 'enviando' | 'confirmada' | 'descartada'; error?: string })[]
  aprobada?: boolean | null
  error?: string
  listo: boolean
}

export const SUGERENCIAS = [
  '¿Cuánto debe Tomás Herrera y corresponde multa?',
  'Prepara un recordatorio para Tomás Herrera',
  '¿Cuándo vence el contrato de Los Leones?',
]

const PASOS: Record<string, string> = {
  buscar_documentos: 'Buscando en contratos y políticas',
  consultar_cobros: 'Consultando los cobros',
  ver_propiedad: 'Revisando la propiedad',
  proponer_gestion: 'Preparando la gestión',
  proponer_pago: 'Preparando el pago',
}

export const mensajeNuevo = (id: number, rol: Mensaje['rol'], texto = ''): Mensaje => ({
  id, rol, texto, citas: [], acciones: [], listo: rol === 'usuario', paso: rol === 'asistente' ? 'Pensando' : undefined,
})

/** Aplica un evento del servidor a la respuesta en curso. */
export function aplicar(m: Mensaje, e: EventoChat): Mensaje {
  switch (e.tipo) {
    case 'texto':
      return { ...m, texto: m.texto + e.texto, paso: undefined }
    case 'reemplazo':
      return { ...m, texto: e.texto, paso: undefined }
    case 'limpiar':
      return { ...m, texto: '' }
    case 'herramienta':
      return { ...m, paso: PASOS[e.nombre] ?? 'Trabajando' }
    case 'accion':
      return { ...m, acciones: [...m.acciones, { ...e.accion, estado: 'pendiente' }] }
    case 'evaluacion':
      return { ...m, aprobada: e.aprobada }
    case 'fin':
      return { ...m, citas: e.citas, aprobada: e.aprobada, paso: undefined, listo: true }
    case 'error':
      return { ...m, error: e.mensaje, paso: undefined, listo: true }
  }
}

export type Trozo =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'negrita'; texto: string }
  | { tipo: 'cita'; id: string; numero: number }

/** Divide la respuesta en texto, negritas y citas numeradas por orden de aparición. */
export function trozos(texto: string): Trozo[] {
  const vistas: string[] = []
  return texto
    .replace(/ ?\[[cp]\d+\]/g, '') // A veces el modelo cita el id interno de un cobro o propiedad; al corredor no le sirve.
    // El modelo a veces agrupa las citas: [a#1, b#2] pasa a [a#1][b#2].
    .replace(/\[(\d{2}-[a-z0-9-]+#\d+(?:(?:[,;]| y) ?\d{2}-[a-z0-9-]+#\d+)+)\]/g, (_, ids: string) =>
      ids.split(/[,;] ?| y /).map((id) => `[${id}]`).join(''),
    )
    .replace(/^\s*[-*] /gm, '• ')
    .split(/(\*\*[^*\n]+\*\*|\[\d{2}-[a-z0-9-]+#\d+\])/)
    .filter(Boolean)
    .map((t) => {
      if (/^\*\*.+\*\*$/.test(t)) return { tipo: 'negrita', texto: t.slice(2, -2) }
      if (/^\[\d{2}-.+#\d+\]$/.test(t)) {
        const id = t.slice(1, -1)
        if (!vistas.includes(id)) vistas.push(id)
        return { tipo: 'cita', id, numero: vistas.indexOf(id) + 1 }
      }
      return { tipo: 'texto', texto: t }
    })
}
