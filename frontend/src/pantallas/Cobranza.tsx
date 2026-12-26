import { type FormEvent, useState } from 'react'
import { fechaCorta, GESTIONES, nombreGestion, nombreMes, ordenar, pesos, plural } from '../../../compartido/formato'
import { GUIA } from '../../../compartido/textos'
import type { Cobro, TipoGestion } from '../../../compartido/tipos'
import { api, useCarga, useEntorno } from '../estado'
import { Datos, Estado, Hoja, Icono, Vacio } from '../piezas'

/** Lo escrito se conserva si la hoja se cierra sin guardar. */
const borradores = new Map<string, string>()

export function Cobranza() {
  const carga = useCarga(api.cobranza)
  const { preguntar } = useEntorno()
  const [recordar, setRecordar] = useState<Cobro>()
  const [gestionar, setGestionar] = useState<Cobro>()
  const [orden, setOrden] = useState<'atraso' | 'monto'>('atraso')
  return (
    <>
      <header><h1>Cobranza</h1><p className="ayuda">{GUIA.cobranza}</p></header>
      <Datos carga={carga}>
        {({ total, morosos }) =>
          morosos.length === 0 ? (
            <Vacio imagen="/cobranza-vacia.jpg" titulo="Nadie está atrasado" texto="Cuando un cobro venza sin pagarse, aparecerá aquí.">
              <a className="boton" href="#/inicio">Volver al inicio</a>
            </Vacio>
          ) : (
            <>
              <section className="deuda">
                <div className="titular">
                  <span>Deuda total · {plural(morosos.length, 'cobro', 'cobros')}</span>
                  <strong>{pesos(total)}</strong>
                </div>
                <button className="boton alerta" onClick={() => preguntar('¿A quién debería cobrarle primero y por qué?')}>
                  <Icono de="asistente" lado={20} />
                  Pedir prioridades al asistente
                </button>
              </section>
              <div className="orden" role="group" aria-label="Ordenar">
                <h2>Ordenar por</h2>
                <div className="segmentos">
                  <button aria-pressed={orden === 'atraso'} onClick={() => setOrden('atraso')}>Días de atraso</button>
                  <button aria-pressed={orden === 'monto'} onClick={() => setOrden('monto')}>Monto</button>
                </div>
              </div>
              <ul className="pila">
                {ordenar(morosos, orden).map((c) => (
                  <li key={c.id} className="tarjeta">
                    <div className="titular">
                      <span><strong>{c.arrendatario}</strong><small>{c.direccion} · {nombreMes(c.mes)}{c.multa > 0 && ' · incluye multa'}</small></span>
                      <span className="derecha"><strong>{pesos(c.saldo)}</strong><Estado cobro={c} /></span>
                    </div>
                    <p className="ultima">
                      {c.gestiones[0]
                        ? `Última gestión: ${nombreGestion(c.gestiones[0].tipo)}, ${fechaCorta(c.gestiones[0].fecha)}. ${c.gestiones[0].detalle}`
                        : 'Sin gestiones registradas.'}
                    </p>
                    <div className="acciones">
                      <button className="boton" onClick={() => setRecordar(c)}><Icono de="chat" lado={18} />Dejar recordatorio</button>
                      <button onClick={() => setGestionar(c)}><Icono de="editar" lado={16} />Anotar gestión</button>
                      <a href={`#/pago/${c.id}`}><Icono de="pago" lado={16} />Registrar pago</a>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )
        }
      </Datos>
      {recordar && <Recordatorio cobro={recordar} alCerrar={() => setRecordar(undefined)} />}
      {gestionar && <Gestion cobro={gestionar} alCerrar={() => setGestionar(undefined)} />}
    </>
  )
}

function useBorrador(clave: string) {
  const [texto, setTexto] = useState(borradores.get(clave) ?? '')
  const cambiar = (t: string) => {
    borradores.set(clave, t)
    setTexto(t)
  }
  return [texto, cambiar] as const
}

function useGuardar(alCerrar: () => void) {
  const { actualizar, avisar } = useEntorno()
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const guardar = async (cobro_id: string, tipo: TipoGestion, detalle: string, listo: string) => {
    setGuardando(true)
    setError('')
    try {
      await api.gestionar({ cobro_id, tipo, detalle: detalle.trim() })
      actualizar()
      borradores.delete(cobro_id + (tipo === 'whatsapp'))
      avisar(listo)
      alCerrar()
    } catch (e) {
      setError((e as Error).message)
      setGuardando(false)
    }
  }
  return { guardando, error, guardar }
}

function Recordatorio({ cobro, alCerrar }: { cobro: Cobro; alCerrar: () => void }) {
  const [texto, setTexto] = useBorrador(cobro.id + true)
  const [redactando, setRedactando] = useState(false)
  const [falla, setFalla] = useState('')
  const { guardando, error, guardar } = useGuardar(alCerrar)
  const redactar = async () => {
    setRedactando(true)
    setFalla('')
    try {
      setTexto((await api.borrador(cobro.id)).mensaje)
    } catch (e) {
      setFalla((e as Error).message)
    } finally {
      setRedactando(false)
    }
  }
  return (
    <Hoja titulo={`Recordar a ${cobro.arrendatario}`} alCerrar={alCerrar}>
      <p className="ayuda">Debe {pesos(cobro.saldo)} desde el {fechaCorta(cobro.vence)}.</p>
      <button className="boton secundario" onClick={redactar} disabled={redactando}>
        <Icono de="asistente" lado={20} />
        {redactando ? 'Redactando…' : texto ? 'Redactar de nuevo' : 'Redactar con IA'}
      </button>
      <label className="campo">
        Mensaje
        <textarea rows={6} maxLength={600} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escríbelo o pide un borrador" />
      </label>
      {(falla || error) && <p className="error" role="alert">{falla || error}</p>}
      <p className="ayuda">En esta demo el recordatorio queda registrado, pero no se envía por WhatsApp.</p>
      <button
        className="boton"
        disabled={guardando || redactando || texto.trim().length < 3}
        onClick={() => guardar(cobro.id, 'whatsapp', texto, 'Recordatorio registrado.')}
      >
        {guardando ? 'Registrando…' : 'Registrar recordatorio'}
      </button>
    </Hoja>
  )
}

function Gestion({ cobro, alCerrar }: { cobro: Cobro; alCerrar: () => void }) {
  const [tipo, setTipo] = useState<TipoGestion>('llamada')
  const [detalle, setDetalle] = useBorrador(cobro.id + false)
  const { guardando, error, guardar } = useGuardar(alCerrar)
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    guardar(cobro.id, tipo, detalle, 'Gestión registrada.')
  }
  return (
    <Hoja titulo={`Gestión con ${cobro.arrendatario}`} alCerrar={alCerrar}>
      <form className="pila" onSubmit={enviar}>
        <fieldset>
          <legend className="etiqueta">Tipo</legend>
          <div className="dos">
            {GESTIONES.filter(([k]) => k !== 'whatsapp').map(([k, nombre]) => (
              <button key={k} type="button" className="opcion" aria-pressed={k === tipo} onClick={() => setTipo(k)}>{nombre}</button>
            ))}
          </div>
        </fieldset>
        <label className="campo">
          Qué se acordó
          <textarea rows={4} required minLength={3} maxLength={600} value={detalle} onChange={(e) => setDetalle(e.target.value)} placeholder="Ej.: promete pagar el viernes" />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="boton" disabled={guardando || detalle.trim().length < 3}>{guardando ? 'Guardando…' : 'Guardar gestión'}</button>
      </form>
    </Hoja>
  )
}
