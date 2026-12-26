import type { Cobro, EstadoCobro, Medio, TipoGestion } from './tipos'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre',
  'diciembre',
]

export const pesos = (n: number) => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export const nombreMes = (mes: string) => MESES[Number(mes.slice(5, 7)) - 1]

/** "2026-12-05" → "5 dic". Se corta el texto para no depender de la zona horaria del equipo. */
export const fechaCorta = (iso: string) => `${Number(iso.slice(8, 10))} ${nombreMes(iso).slice(0, 3)}`
export const fechaLarga = (iso: string) => `${fechaCorta(iso)} ${iso.slice(0, 4)}`
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
export const iniciales = (nombre: string) => nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export const soloDigitos = (texto: string) => Number(texto.replace(/\D/g, ''))

export const esFecha = (texto: string) => {
  const d = new Date(`${texto}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(texto) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(texto)
}

export const MEDIOS: [Medio, string][] = [
  ['transferencia', 'Transferencia'], ['deposito', 'Depósito'], ['efectivo', 'Efectivo'], ['cheque', 'Cheque'],
]
export const GESTIONES: [TipoGestion, string][] = [
  ['llamada', 'Llamada'], ['compromiso', 'Compromiso'], ['correo', 'Correo'], ['nota', 'Nota'], ['whatsapp', 'WhatsApp'],
]
export const nombreMedio = (m: Medio) => MEDIOS.find(([k]) => k === m)![1]
export const nombreGestion = (t: TipoGestion) => GESTIONES.find(([k]) => k === t)![1]

export const ESTADOS: Record<EstadoCobro, string> = {
  pagado: 'Pagado', parcial: 'Pago parcial', pendiente: 'Pendiente', atrasado: 'Atrasado',
}
export const situacion = (c: Cobro) =>
  c.estado === 'atrasado' ? plural(c.dias_atraso, 'día de atraso', 'días de atraso') : ESTADOS[c.estado]

/** Un arrendatario puede tener más de un cobro abierto; el mes los distingue. */
export const opcionCobro = (c: Cobro) => `${c.arrendatario} · ${nombreMes(c.mes)} · debe ${pesos(c.saldo)}`
