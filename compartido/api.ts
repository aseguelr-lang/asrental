import type {
  Cobranza, Cobro, Comprobante, Documento, EventoChat, Gestion, GestionNueva, Metricas, PagoNuevo, Panel, Propiedad,
} from './tipos'

export class ErrorApi extends Error {}

/** Lo mínimo de `fetch` que usa el cliente. Permite pasar el de Expo, que sí entrega la respuesta en partes. */
type Respuesta = Pick<Response, 'ok' | 'status' | 'json' | 'body'>
type Fetch = (url: string, opciones?: any) => Promise<Respuesta>

/** Separa un flujo SSE en eventos. Un evento puede llegar cortado en cualquier punto. */
export async function* leerSse(flujo: ReadableStream<Uint8Array>): AsyncGenerator<EventoChat> {
  const lector = flujo.getReader()
  const decodificador = new TextDecoder()
  let resto = ''
  while (true) {
    const { done, value } = await lector.read()
    if (done) return
    resto += decodificador.decode(value, { stream: true })
    const bloques = resto.split('\n\n')
    resto = bloques.pop() ?? ''
    for (const bloque of bloques) {
      if (bloque.startsWith('data: ')) yield JSON.parse(bloque.slice(6))
    }
  }
}

export function crearApi(base: string, pedirRed: Fetch) {
  async function pedir(ruta: string, opciones?: object): Promise<Respuesta> {
    let r: Respuesta
    try {
      r = await pedirRed(base + ruta, opciones)
    } catch {
      throw new ErrorApi('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.')
    }
    if (r.ok) return r
    const cuerpo: any = await r.json().catch(() => null)
    throw new ErrorApi(typeof cuerpo?.detail === 'string' ? cuerpo.detail : 'No pudimos completar la solicitud.')
  }
  const leer = async <T>(ruta: string): Promise<T> => (await pedir(ruta)).json()
  const enviar = async <T>(ruta: string, cuerpo: object = {}): Promise<T> =>
    (await pedir(ruta, conJson(cuerpo))).json()

  return {
    panel: () => leer<Panel>('/api/panel'),
    propiedades: () => leer<Propiedad[]>('/api/propiedades'),
    cobros: () => leer<Cobro[]>('/api/cobros'),
    cobranza: () => leer<Cobranza>('/api/cobranza'),
    documento: (id: string) => leer<Documento>(`/api/documentos/${id}`),
    metricas: () => leer<Metricas>('/api/metricas'),
    pagar: (pago: PagoNuevo) => enviar<Cobro>('/api/pagos', pago),
    gestionar: (gestion: GestionNueva) => enviar<Gestion>('/api/gestiones', gestion),
    borrador: (cobro_id: string) => enviar<{ mensaje: string }>('/api/recordatorios/borrador', { cobro_id }),
    leerComprobante: async (cuerpo: FormData): Promise<Comprobante> =>
      (await pedir('/api/comprobantes/leer', { method: 'POST', body: cuerpo })).json(),
    confirmar: (id: string, sesion_id: string) => enviar(`/api/acciones/${id}/confirmar`, { sesion_id }),
    rechazar: (id: string, sesion_id: string) => enviar(`/api/acciones/${id}/rechazar`, { sesion_id }),
    reiniciar: () => enviar('/api/demo/reiniciar'),
    async *chat(sesion_id: string, mensaje: string): AsyncGenerator<EventoChat> {
      const r = await pedir('/api/chat', conJson({ sesion_id, mensaje }))
      if (!r.body) throw new ErrorApi('Este dispositivo no admite respuestas en vivo.')
      yield* leerSse(r.body as ReadableStream<Uint8Array>)
    },
  }
}

const conJson = (cuerpo: object) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
})

export type Api = ReturnType<typeof crearApi>
