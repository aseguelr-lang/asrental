import { expect, test } from 'vitest'
import { crearApi, ErrorApi, leerSse } from '../../compartido/api'
import { aplicar, mensajeNuevo, trozos } from '../../compartido/chat'
import { esFecha, fechaCorta, ordenar, pesos, primeraFechaPago, revisarPagador, soloDigitos } from '../../compartido/formato'
import type { Cobro } from '../../compartido/tipos'

const flujo = (partes: Uint8Array[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      partes.forEach((p) => c.enqueue(p))
      c.close()
    },
  })

test('formatea montos y fechas', () => {
  expect(pesos(1234567)).toBe('$1.234.567')
  expect(soloDigitos('$532.000')).toBe(532000)
  expect(fechaCorta('2026-12-05')).toBe('5 dic')
  expect(esFecha('2026-02-30')).toBe(false)
  expect(esFecha('2026-12-09')).toBe(true)
})

test('lee eventos SSE aunque lleguen cortados en medio de una letra con tilde', async () => {
  const bytes = new TextEncoder().encode('data: {"tipo":"texto","texto":"Tomás"}\n\ndata: {"tipo":"limpiar"}\n\n')
  const uno = [...bytes].map((b) => new Uint8Array([b]))
  const eventos = []
  for await (const e of leerSse(flujo(uno))) eventos.push(e)
  expect(eventos).toEqual([{ tipo: 'texto', texto: 'Tomás' }, { tipo: 'limpiar' }])
})

test('la respuesta corregida reemplaza a la anterior', () => {
  let m = mensajeNuevo(1, 'asistente')
  m = aplicar(m, { tipo: 'texto', texto: 'Debe $1' })
  m = aplicar(m, { tipo: 'reemplazo', texto: 'Debe $2' })
  m = aplicar(m, { tipo: 'fin', citas: [], aprobada: true })
  expect(m).toMatchObject({ texto: 'Debe $2', listo: true, aprobada: true })
})

test('numera las citas por orden y repite el número de la misma fuente', () => {
  const t = trozos('**Sí** [04-multas#2], ver [16-contrato#3] y [04-multas#2]')
  expect(t.filter((x) => x.tipo === 'cita').map((x) => x.numero)).toEqual([1, 2, 1])
  expect(t[0]).toEqual({ tipo: 'negrita', texto: 'Sí' })
  expect(trozos('Multa [16-contrato#2, 04-multas#1].').filter((x) => x.tipo === 'cita').map((x) => x.id)).toEqual([
    '16-contrato#2',
    '04-multas#1',
  ])
  expect(trozos('Debe $532.000 [c2].')).toEqual([{ tipo: 'texto', texto: 'Debe $532.000.' }])
})

test('muestra el motivo del servidor y un mensaje claro sin conexión', async () => {
  const falla = crearApi('', async () => new Response('{"detail":"El monto supera el saldo"}', { status: 400 }))
  await expect(falla.panel()).rejects.toThrow('El monto supera el saldo')
  const caida = crearApi('', async () => { throw new TypeError('failed') })
  await expect(caida.panel()).rejects.toBeInstanceOf(ErrorApi)
})

test('avisa cuando el comprobante es de otra persona', () => {
  const cobro = (id: string, arrendatario: string, saldo: number) => ({ id, arrendatario, saldo }) as Cobro
  const rosa = cobro('c8', 'Rosa Díaz', 208000)
  const abiertos = [rosa, cobro('c2', 'Tomás Herrera', 532000)]
  expect(revisarPagador('TOMAS HERRERA SOTO', 532000, rosa, abiertos)?.sugerido?.id).toBe('c2')
  expect(revisarPagador('Rosa Diaz', 208000, rosa, abiertos)).toBeUndefined()
  expect(revisarPagador('Pedro Soto', 208000, rosa, abiertos)).toEqual({ pagador: 'Pedro Soto', sugerido: undefined })
  expect(revisarPagador(null, 208000, rosa, abiertos)).toBeUndefined()
  expect(primeraFechaPago('2026-12-05')).toBe('2026-10-06')
  expect(ordenar(abiertos, 'monto')[0].id).toBe('c2')
})
