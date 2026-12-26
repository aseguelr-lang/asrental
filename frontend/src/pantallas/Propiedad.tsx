import { useState } from 'react'
import { fechaCorta, fechaLarga, iniciales, nombreGestion, nombreMedio, nombreMes, pesos } from '../../../compartido/formato'
import { GUIA } from '../../../compartido/textos'
import type { Documento, Propiedad as Ficha } from '../../../compartido/tipos'
import { api, ir, useCarga, useEntorno } from '../estado'
import { Datos, Estado, Fila, Hoja, Icono, Vacio } from '../piezas'

const SECCIONES = ['Contrato', 'Personas', 'Documentos'] as const
const POLITICAS = [
  ['04-multas-por-atraso', 'Multas por atraso'],
  ['02-reajuste-ipc', 'Reajuste por IPC'],
  ['07-garantia', 'Garantía'],
  ['08-termino-y-renovacion', 'Término y renovación'],
]

export function Propiedad({ id }: { id: string }) {
  const carga = useCarga(api.propiedades)
  return (
    <Datos carga={carga}>
      {(todas) => {
        const p = id ? todas.find((x) => x.id === id) : todas[0]
        return (
          <>
            <p className="ayuda">{GUIA.propiedad}</p>
            <label className="campo">
              Elige la propiedad
              <select value={p?.id ?? ''} onChange={(e) => ir(`propiedad/${e.target.value}`)}>
                {!p && <option value="">Elige una propiedad</option>}
                {todas.map((x) => <option key={x.id} value={x.id}>{x.direccion}</option>)}
              </select>
            </label>
            {p ? <Detalle key={p.id} p={p} /> : (
              <Vacio titulo="No encontramos esa propiedad" texto="Elige otra en la lista de arriba." />
            )}
          </>
        )
      }}
    </Datos>
  )
}

function Detalle({ p }: { p: Ficha }) {
  const [seccion, setSeccion] = useState<(typeof SECCIONES)[number]>('Contrato')
  const { preguntar } = useEntorno()
  return (
    <>
      <header>
        <h1>{p.direccion}</h1>
        <small>{[p.comuna, `Rol ${p.rol}`, p.extras].filter(Boolean).join(' · ')}</small>
      </header>
      {p.contrato && (
        <div className="tarjeta vencimiento">
          <span className="ficha"><Icono de="calendario" lado={20} /></span>
          <span><small>El contrato vence el</small><strong>{fechaLarga(p.contrato.fin)}</strong></span>
        </div>
      )}
      <div className="segmentos" role="group" aria-label="Secciones de la ficha">
        {SECCIONES.map((s) => (
          <button key={s} aria-pressed={s === seccion} onClick={() => setSeccion(s)}>{s}</button>
        ))}
      </div>
      {seccion === 'Contrato' && <Contrato p={p} />}
      {seccion === 'Personas' && (
        <ul className="pila">
          {p.personas.map((x) => (
            <li key={x.nombre} className="tarjeta persona">
              <span className="inicial" aria-hidden="true">{iniciales(x.nombre)}</span>
              <span><small>{x.rol}</small><strong>{x.nombre}</strong></span>
            </li>
          ))}
        </ul>
      )}
      {seccion === 'Documentos' && <Documentos p={p} />}
      <button
        className="boton secundario"
        onClick={() => preguntar(p.contrato ? `Resume las condiciones del contrato de ${p.direccion}` : `¿Qué se necesita para arrendar ${p.direccion}?`)}
      >
        <Icono de="asistente" lado={20} />
        {p.contrato ? 'Preguntar por este contrato' : 'Preguntar qué falta para arrendarla'}
      </button>
    </>
  )
}

function Contrato({ p }: { p: Ficha }) {
  const c = p.contrato
  if (!c)
    return <Vacio titulo="Está desocupada" texto={`Se ofrece en ${pesos(p.arriendo)} al mes. Aún no tiene contrato ni cobros.`} />
  return (
    <>
      <dl className="tarjeta">
        <Fila k="Arriendo mensual">{pesos(p.arriendo)}</Fila>
        <Fila k="Día de pago">{p.dia_pago} de cada mes</Fila>
        <Fila k="Inicio del contrato">{fechaLarga(c.inicio)}</Fila>
        <Fila k="Vence">{fechaLarga(c.fin)}</Fila>
        <Fila k="Aviso de término">{c.aviso_dias} días antes</Fila>
        <Fila k="Garantía">{pesos(c.garantia)}</Fila>
        <Fila k="Reajuste">{c.reajuste}</Fila>
        <Fila k="Próximo reajuste">{fechaLarga(c.proximo_reajuste)}</Fila>
      </dl>
      <h2>Cobros</h2>
      {p.cobros.length === 0 && <p className="tarjeta">No hay cobros registrados.</p>}
      <ul className="pila">
        {p.cobros.map((x) => (
          <li key={x.id} className="tarjeta">
            <div className="titular">
              <span><strong>{nombreMes(x.mes)}</strong><small>Vence el {fechaCorta(x.vence)}</small></span>
              <span className="derecha"><strong>{pesos(x.total)}</strong><Estado cobro={x} /></span>
            </div>
            {(x.pagos.length > 0 || x.gestiones.length > 0) && (
              <ul className="historial">
                {x.pagos.map((g) => <li key={g.id}>{fechaCorta(g.fecha)} · Pago de {pesos(g.monto)}, {nombreMedio(g.medio).toLowerCase()}</li>)}
                {x.gestiones.map((g) => <li key={g.id}>{fechaCorta(g.fecha)} · {nombreGestion(g.tipo)}: {g.detalle}</li>)}
              </ul>
            )}
            {x.saldo > 0 && <a className="boton chico" href={`#/pago/${x.id}`}>Registrar pago</a>}
          </li>
        ))}
      </ul>
    </>
  )
}

function Documentos({ p }: { p: Ficha }) {
  const [abierto, setAbierto] = useState<Documento>()
  const { avisar } = useEntorno()
  const docs = [...(p.contrato?.documento ? [[p.contrato.documento, 'Contrato de arriendo']] : []), ...POLITICAS]
  const abrir = (id: string) => api.documento(id).then(setAbierto, (e: Error) => avisar(e.message))
  return (
    <>
      {p.contrato && !p.contrato.documento && (
        <p className="tarjeta">El contrato de esta propiedad aún no está digitalizado. Rigen las políticas generales.</p>
      )}
      <ul className="tarjeta lista">
        {docs.map(([id, nombre]) => (
          <li key={id}>
            <button onClick={() => abrir(id)}>
              <Icono de="documento" lado={20} />
              <span><strong>{nombre}</strong></span>
              <Icono de="sigue" lado={18} />
            </button>
          </li>
        ))}
      </ul>
      {abierto && (
        <Hoja titulo={abierto.titulo} alCerrar={() => setAbierto(undefined)}>
          {abierto.secciones.map((s) => (
            <section key={s.id} className="clausula"><h3>{s.seccion}</h3><p>{s.texto}</p></section>
          ))}
        </Hoja>
      )}
    </>
  )
}
