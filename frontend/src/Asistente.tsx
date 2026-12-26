import { type FormEvent, useEffect, useRef, useState } from 'react'
import { aplicar, type Mensaje, mensajeNuevo, SUGERENCIAS, trozos } from '../../compartido/chat'
import { fechaCorta, nombreGestion, nombreMedio, pesos } from '../../compartido/formato'
import type { Fragmento } from '../../compartido/tipos'
import { api, useEntorno } from './estado'
import { Hoja, Icono } from './piezas'

/** El servidor recuerda la sesión al recargar la página; la conversación visible también debe seguir ahí. */
const mensajesGuardados = (): Mensaje[] => {
  try {
    const guardados: Mensaje[] = JSON.parse(sessionStorage.getItem('mensajes') ?? '[]')
    return guardados.map((m) => ({
      ...(m.listo ? m : aplicar(m, { tipo: 'error', mensaje: 'La respuesta se cortó. Intenta de nuevo.' })),
      acciones: m.acciones.map((a) => (a.estado === 'enviando' ? { ...a, estado: 'pendiente' } : a)),
    }))
  } catch {
    return []
  }
}

const nuevaSesion = () => {
  const id = crypto.randomUUID()
  sessionStorage.setItem('sesion', id)
  return id
}

interface Props {
  abierto: boolean
  alCerrar: () => void
  pedido?: { texto: string; n: number }
}

/** La conversación vive aquí, fuera de la hoja, para que siga al cambiar de pantalla o cerrar el panel. */
export function Asistente({ abierto, alCerrar, pedido }: Props) {
  const { actualizar } = useEntorno()
  const [mensajes, setMensajes] = useState(mensajesGuardados)
  const [ocupado, setOcupado] = useState(false)
  const sesion = useRef(sessionStorage.getItem('sesion') ?? nuevaSesion())
  const siguiente = useRef(mensajes.reduce((n, m) => Math.max(n, m.id), -1) + 1)
  const enCurso = useRef(false)
  const atendido = useRef(0)

  const cambiar = (id: number, f: (m: Mensaje) => Mensaje) =>
    setMensajes((todos) => todos.map((m) => (m.id === id ? f(m) : m)))

  const enviar = async (texto: string) => {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    const id = siguiente.current + 1
    siguiente.current += 2
    setMensajes((m) => [...m, mensajeNuevo(id, 'usuario', texto), mensajeNuevo(id + 1, 'asistente')])
    try {
      for await (const e of api.chat(sesion.current, texto)) cambiar(id + 1, (m) => aplicar(m, e))
      // Si el servidor corta antes del evento final, la respuesta no puede quedar "pensando".
      cambiar(id + 1, (m) => (m.listo ? m : aplicar(m, { tipo: 'error', mensaje: 'La respuesta se cortó. Intenta de nuevo.' })))
    } catch (e) {
      cambiar(id + 1, (m) => aplicar(m, { tipo: 'error', mensaje: (e as Error).message }))
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  useEffect(() => sessionStorage.setItem('mensajes', JSON.stringify(mensajes)), [mensajes])

  useEffect(() => {
    if (pedido && pedido.n !== atendido.current) {
      atendido.current = pedido.n
      enviar(pedido.texto)
    }
  })

  const decidir = async (mensaje: number, accion: string, confirma: boolean) => {
    const marcar = (estado: Mensaje['acciones'][number]['estado'], error?: string) =>
      cambiar(mensaje, (m) => ({ ...m, acciones: m.acciones.map((a) => (a.id === accion ? { ...a, estado, error } : a)) }))
    marcar('enviando')
    try {
      await (confirma ? api.confirmar : api.rechazar)(accion, sesion.current)
      marcar(confirma ? 'confirmada' : 'descartada')
      if (confirma) actualizar()
    } catch (e) {
      marcar('pendiente', (e as Error).message)
    }
  }

  if (!abierto) return null
  return (
    <Hoja titulo="Asistente" alCerrar={alCerrar}>
      <Conversacion
        mensajes={mensajes}
        ocupado={ocupado}
        enviar={enviar}
        decidir={decidir}
        limpiar={() => {
          sesion.current = nuevaSesion()
          setMensajes([])
        }}
      />
    </Hoja>
  )
}

function Conversacion({ mensajes, ocupado, enviar, decidir, limpiar }: {
  mensajes: Mensaje[]
  ocupado: boolean
  enviar: (t: string) => void
  decidir: (mensaje: number, accion: string, confirma: boolean) => void
  limpiar: () => void
}) {
  const [texto, setTexto] = useState('')
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'end' })
  }, [mensajes])
  const alEnviar = (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim() || ocupado) return
    enviar(texto.trim())
    setTexto('')
  }
  return (
    <>
      <div className="conversacion" aria-live="polite" aria-busy={ocupado}>
        {mensajes.length === 0 && (
          <div className="bienvenida">
            <p>Pregunta por cobros, contratos o políticas. Lo que haya que registrar te lo dejo listo para que lo confirmes.</p>
            {SUGERENCIAS.map((s) => <button key={s} className="sugerencia" onClick={() => enviar(s)}>{s}</button>)}
          </div>
        )}
        {mensajes.map((m, i) =>
          m.rol === 'usuario' ? <p key={m.id} className="burbuja">{m.texto}</p> : (
            <Respuesta
              key={m.id}
              m={m}
              decidir={decidir}
              reintentar={!ocupado && i === mensajes.length - 1 ? () => enviar(mensajes[i - 1].texto) : undefined}
            />
          ),
        )}
        <div ref={fin} />
      </div>
      <form className="redactar" onSubmit={alEnviar}>
        <input aria-label="Tu pregunta" placeholder="Escribe tu pregunta" maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button className="redondo enviar" aria-label="Enviar" disabled={ocupado || !texto.trim()}><Icono de="enviar" lado={20} /></button>
      </form>
      {mensajes.length > 0 && !ocupado && <button className="enlace" onClick={limpiar}>Empezar otra conversación</button>}
    </>
  )
}

function Respuesta({ m, decidir, reintentar }: {
  m: Mensaje
  decidir: (mensaje: number, accion: string, confirma: boolean) => void
  reintentar?: () => void
}) {
  const [cita, setCita] = useState<Fragmento>()
  const mostrar = (id: string) => {
    const c = m.citas.find((x) => x.id === id)
    setCita((actual) => (actual?.id === id ? undefined : c))
  }
  return (
    <article className="respuesta">
      {m.paso && <p className="paso">{m.paso}…</p>}
      {m.texto && (
        <p className="texto">
          {trozos(m.texto).map((t, i) =>
            t.tipo === 'texto' ? t.texto
              : t.tipo === 'negrita' ? <strong key={i}>{t.texto}</strong>
              : <button key={i} className="cita" aria-label={`Ver fuente ${t.numero}`} disabled={!m.listo} onClick={() => mostrar(t.id)}>{t.numero}</button>,
          )}
        </p>
      )}
      {m.citas.length > 0 && (
        <div className="fuentes">
          {m.citas.map((c, i) => (
            <button key={c.id} aria-expanded={cita?.id === c.id} onClick={() => mostrar(c.id)}>
              {i + 1}. {c.titulo} · {c.seccion}
            </button>
          ))}
          {cita && <blockquote><strong>{cita.seccion}</strong>{cita.texto}</blockquote>}
        </div>
      )}
      {m.aprobada === false && <p className="ayuda">La revisión automática encontró dudas en esta respuesta. Verifícala antes de usarla.</p>}
      {m.acciones.map((a) => (
        <div key={a.id} className="propuesta">
          <strong>{a.tipo === 'pago' ? 'Registrar un pago' : a.datos.tipo === 'whatsapp' ? 'Registrar un recordatorio' : `Registrar ${nombreGestion(a.datos.tipo).toLowerCase()}`}</strong>
          <small>{a.arrendatario} · {a.direccion}</small>
          <p>{a.tipo === 'pago' ? `${pesos(a.datos.monto)} · ${fechaCorta(a.datos.fecha)} · ${nombreMedio(a.datos.medio)}` : a.datos.detalle}</p>
          {a.error && <p className="error" role="alert">{a.error}</p>}
          {a.estado === 'confirmada' ? <p className="hecho"><Icono de="listo" lado={18} />Registrado</p>
            : a.estado === 'descartada' ? <p className="ayuda">Descartada. No se registró nada.</p>
            : (
              <div className="dos">
                <button className="boton chico secundario" disabled={a.estado === 'enviando'} onClick={() => decidir(m.id, a.id, false)}>Descartar</button>
                <button className="boton chico" disabled={a.estado === 'enviando'} onClick={() => decidir(m.id, a.id, true)}>Confirmar</button>
              </div>
            )}
        </div>
      ))}
      {m.error && (
        <div className="error" role="alert">
          {m.error}
          {reintentar && <button className="enlace" onClick={reintentar}>Reintentar</button>}
        </div>
      )}
    </article>
  )
}
