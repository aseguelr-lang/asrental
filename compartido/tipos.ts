export type Medio = 'transferencia' | 'deposito' | 'efectivo' | 'cheque'
export type TipoGestion = 'whatsapp' | 'llamada' | 'correo' | 'compromiso' | 'nota'
export type EstadoCobro = 'pagado' | 'parcial' | 'pendiente' | 'atrasado'

export interface Pago {
  id: string
  cobro_id: string
  monto: number
  fecha: string
  medio: Medio
  nota: string
}

export interface Gestion {
  id: string
  cobro_id: string
  tipo: TipoGestion
  detalle: string
  fecha: string
}

export interface Cobro {
  id: string
  propiedad_id: string
  arrendatario: string
  direccion: string
  mes: string
  vence: string
  arriendo: number
  gastos_comunes: number
  multa: number
  total: number
  pagado: number
  saldo: number
  dias_atraso: number
  estado: EstadoCobro
  pagos: Pago[]
  gestiones: Gestion[]
}

export interface Contrato {
  inicio: string
  fin: string
  garantia: number
  aviso_dias: number
  reajuste: string
  proximo_reajuste: string
  documento: string | null
}

export interface Propiedad {
  id: string
  direccion: string
  comuna: string
  tipo: string
  rol: string
  extras: string
  arriendo: number
  dia_pago: number
  contrato: Contrato | null
  personas: { rol: string; nombre: string }[]
  cobros: Cobro[]
}

export interface Alerta {
  propiedad_id: string
  direccion: string
  dias: number
}

export interface Panel {
  hoy: string
  mes: string
  recaudado: number
  esperado: number
  pendiente: { monto: number; cantidad: number }
  atrasado: { monto: number; cantidad: number }
  comision: number
  ocupacion: { arrendadas: number; total: number }
  alertas: { contratos_por_vencer: Alerta[]; reajustes: Alerta[] }
}

export interface Cobranza {
  total: number
  morosos: Cobro[]
}

export interface Fragmento {
  id: string
  titulo: string
  seccion: string
  texto: string
}

export interface Documento {
  id: string
  titulo: string
  secciones: Fragmento[]
}

export interface Comprobante {
  es_comprobante: boolean
  monto: number | null
  fecha: string | null
  medio: Medio | null
  pagador: string | null
  numero_operacion: string | null
}

export type PagoNuevo = Pick<Pago, 'cobro_id' | 'monto' | 'fecha' | 'medio' | 'nota'>
export type GestionNueva = Pick<Gestion, 'cobro_id' | 'tipo' | 'detalle'>

export type Accion = { id: string; arrendatario: string; direccion: string } & (
  | { tipo: 'pago'; datos: PagoNuevo }
  | { tipo: 'gestion'; datos: GestionNueva }
)

export type EventoChat =
  | { tipo: 'texto' | 'reemplazo'; texto: string }
  | { tipo: 'limpiar' }
  | { tipo: 'herramienta'; nombre: string }
  | { tipo: 'accion'; accion: Accion }
  | { tipo: 'evaluacion'; aprobada: boolean; problemas: string[] }
  | { tipo: 'fin'; citas: Fragmento[]; aprobada: boolean | null }
  | { tipo: 'error'; mensaje: string }

export interface Metricas {
  horas: number
  modelo: string
  latencia: Record<'lecturas_p50_ms' | 'lecturas_p95_ms' | 'asistente_p50_ms' | 'asistente_p95_ms', number | null>
  tokens: { entrada: number; salida: number; hoy: number; tope_diario: number }
  errores: { solicitudes: number; con_error: number; exito: number | null }
  costo: { total_usd: number; por_turno_usd: number | null; turnos: number }
  slo: { lecturas_p95_ms: number; asistente_p95_ms: number; exito: number }
  por_hora: { hora: number; tokens: number; costo_usd: number; llamadas: number }[]
}
