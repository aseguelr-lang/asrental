import { useState } from 'react'
import { nombreMes, pesos, plural } from '../../../compartido/formato'
import { TAREAS } from '../../../compartido/textos'
import { api, ir, useCarga, useEntorno } from '../estado'
import { Datos, Icono } from '../piezas'

export function Inicio() {
  const carga = useCarga(api.panel)
  const { actualizar, avisar, preguntar } = useEntorno()
  const [ocupado, setOcupado] = useState(false)

  const reiniciar = async () => {
    setOcupado(true)
    try {
      await api.reiniciar()
      actualizar()
      avisar('La demo volvió a sus datos iniciales.')
    } catch (e) {
      avisar((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <>
      <header className="saludo">
        <img src="/logo.svg" alt="" width="40" height="40" />
        <div>
          <small>ASRental · Corredor</small>
          <h1>Hola, Andrés</h1>
        </div>
      </header>
      <Datos carga={carga}>
        {(p) => {
          const avance = p.esperado ? Math.round((p.recaudado / p.esperado) * 100) : 0
          const { contratos_por_vencer: vencen, reajustes } = p.alertas
          return (
            <>
              <section className="destacada">
                <span>Recaudación de {nombreMes(p.mes)}</span>
                <p><strong>{pesos(p.recaudado)}</strong> de {pesos(p.esperado)}</p>
                <div className="barra" role="img" aria-label={`${avance}% recaudado`}>
                  <i style={{ width: `${avance}%` }} />
                </div>
                <span>{avance}% recaudado</span>
              </section>
              <section>
                <h2>¿Qué necesitas hacer?</h2>
                <div className="tareas">
                  {TAREAS.map((t) => (
                    <button key={t.destino} onClick={() => (t.destino === 'asistente' ? preguntar() : ir(t.destino))}>
                      <Icono de={t.icono} />
                      {t.texto}
                    </button>
                  ))}
                </div>
              </section>
              <section className="cuadros" aria-label="Resumen">
                <a href="#/pago">
                  <span>Pendiente</span>
                  <strong>{pesos(p.pendiente.monto)}</strong>
                  <small>{plural(p.pendiente.cantidad, 'cobro', 'cobros')} al día</small>
                </a>
                <a href="#/cobranza" className={p.atrasado.cantidad ? 'alerta' : ''}>
                  <span>Atrasado</span>
                  <strong>{pesos(p.atrasado.monto)}</strong>
                  <small>{plural(p.atrasado.cantidad, 'arrendatario', 'arrendatarios')}</small>
                </a>
                <div>
                  <span>Comisión del mes</span>
                  <strong>{pesos(p.comision)}</strong>
                  <small>8% del arriendo cobrado</small>
                </div>
                <a href="#/propiedad">
                  <span>Ocupación</span>
                  <strong>{p.ocupacion.arrendadas} de {p.ocupacion.total}</strong>
                  <small>{plural(p.ocupacion.total - p.ocupacion.arrendadas, 'desocupada', 'desocupadas')}</small>
                </a>
              </section>
              <section>
                <h2>Alertas</h2>
                {vencen.length + reajustes.length === 0 ? (
                  <p className="tarjeta">No hay contratos por vencer ni reajustes cercanos.</p>
                ) : (
                  <ul className="tarjeta lista">
                    {vencen.map((a) => (
                      <li key={'v' + a.propiedad_id}>
                        <a href={`#/propiedad/${a.propiedad_id}`}>
                          <span className="ficha alerta"><Icono de="calendario" lado={20} /></span>
                          <span><strong>Contrato vence en {a.dias} días</strong><small>{a.direccion}</small></span>
                          <Icono de="sigue" lado={18} />
                        </a>
                      </li>
                    ))}
                    {reajustes.map((a) => (
                      <li key={'r' + a.propiedad_id}>
                        <a href={`#/propiedad/${a.propiedad_id}`}>
                          <span className="ficha"><Icono de="alza" lado={20} /></span>
                          <span><strong>Reajuste IPC en {a.dias} días</strong><small>{a.direccion}</small></span>
                          <Icono de="sigue" lado={18} />
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <footer className="pie">
                <p>Demo con datos sintéticos, fija en el 9 de diciembre de 2026.</p>
                <button className="enlace" onClick={reiniciar} disabled={ocupado}>Reiniciar demo</button>
                <a href="#/tablero">Tablero de operación</a>
              </footer>
            </>
          )
        }}
      </Datos>
    </>
  )
}
