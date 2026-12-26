import { useState } from 'react'
import { api, useCarga } from '../estado'
import { Datos } from '../piezas'
import type { Metricas } from '../../../compartido/tipos'

const ms = (n: number | null) => (n === null ? 'Sin datos' : n < 1000 ? `${n} ms` : `${(n / 1000).toFixed(1).replace('.', ',')} s`)
const usd = (n: number | null) => (n === null ? 'Sin datos' : `USD ${n.toFixed(n < 0.1 ? 4 : 2).replace('.', ',')}`)
const miles = (n: number) => n.toLocaleString('es-CL')
const hora = (h: number) => new Date(h * 1000).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })

export function Tablero() {
  const carga = useCarga(api.metricas)
  return (
    <>
      <header>
        <h1>Tablero de operación</h1>
        <small>Últimas 24 horas{carga.datos && ` · ${carga.datos.modelo}`}</small>
      </header>
      <Datos carga={carga}>
        {(m) => (
          <>
            <section className="cuadros" aria-label="Señales">
              <Senal nombre="Latencia del asistente (p95)" valor={ms(m.latencia.asistente_p95_ms)} detalle={`Mediana: ${ms(m.latencia.asistente_p50_ms)}`} cumple={dentro(m.latencia.asistente_p95_ms, m.slo.asistente_p95_ms)} meta={`bajo ${ms(m.slo.asistente_p95_ms)}`} />
              <Senal nombre="Latencia de lecturas (p95)" valor={ms(m.latencia.lecturas_p95_ms)} detalle={`Mediana: ${ms(m.latencia.lecturas_p50_ms)}`} cumple={dentro(m.latencia.lecturas_p95_ms, m.slo.lecturas_p95_ms)} meta={`bajo ${ms(m.slo.lecturas_p95_ms)}`} />
              <Senal nombre="Errores" valor={`${miles(m.errores.con_error)} de ${miles(m.errores.solicitudes)}`} detalle={m.errores.exito === null ? 'Sin solicitudes' : `${(m.errores.exito * 100).toFixed(2).replace('.', ',')}% con éxito`} cumple={m.errores.exito === null ? null : m.errores.exito >= m.slo.exito} meta={`${m.slo.exito * 100}% con éxito`} />
              <Senal nombre="Costo" valor={usd(m.costo.total_usd)} detalle={`${usd(m.costo.por_turno_usd)} por turno · ${miles(m.costo.turnos)} turnos`} />
              <Senal nombre="Tokens" valor={miles(m.tokens.entrada + m.tokens.salida)} detalle={`${miles(m.tokens.entrada)} de entrada y ${miles(m.tokens.salida)} de salida`} />
              <Senal nombre="Tope diario de tokens" valor={`${Math.round((m.tokens.hoy / m.tokens.tope_diario) * 100)}% usado`} detalle={`${miles(m.tokens.hoy)} de ${miles(m.tokens.tope_diario)}`} />
            </section>
            <Barras m={m} />
            <button className="boton secundario" onClick={carga.reintentar}>Actualizar</button>
          </>
        )}
      </Datos>
    </>
  )
}

const dentro = (valor: number | null, limite: number) => (valor === null ? null : valor <= limite)

function Senal({ nombre, valor, detalle, cumple, meta }: {
  nombre: string
  valor: string
  detalle: string
  cumple?: boolean | null
  meta?: string
}) {
  return (
    <div>
      <span>{nombre}</span>
      <strong>{valor}</strong>
      <small>{detalle}</small>
      {meta && <small className={cumple === false ? 'no-cumple' : ''}>{cumple === null ? '' : cumple ? '✓ Cumple: ' : '✕ No cumple: '}{meta}</small>}
    </div>
  )
}

function Barras({ m }: { m: Metricas }) {
  const [activa, setActiva] = useState<number>()
  const ultima = Math.floor(Date.now() / 3_600_000) * 3600
  const horas = Array.from({ length: 24 }, (_, i) => {
    const h = ultima - (23 - i) * 3600
    return m.por_hora.find((x) => x.hora === h) ?? { hora: h, tokens: 0, costo_usd: 0, llamadas: 0 }
  })
  const maximo = Math.max(...horas.map((h) => h.tokens))
  const vista = activa === undefined ? undefined : horas[activa]
  return (
    <section className="tarjeta grafico">
      <h2>Tokens por hora</h2>
      {maximo === 0 ? <p>Aún no hay llamadas al modelo en este período.</p> : (
        <>
          <p className="lectura-barra" role="status">
            {vista ? `${hora(vista.hora)}: ${miles(vista.tokens)} tokens, ${vista.llamadas} llamadas, ${usd(vista.costo_usd)}` : `Máximo: ${miles(maximo)} tokens en una hora`}
          </p>
          <div className="barras" onPointerLeave={() => setActiva(undefined)}>
            {horas.map((h, i) => (
              <button
                key={h.hora}
                aria-label={`${hora(h.hora)}: ${miles(h.tokens)} tokens`}
                onPointerEnter={() => setActiva(i)}
                onFocus={() => setActiva(i)}
              >
                <i style={{ height: `${(h.tokens / maximo) * 100}%` }} />
              </button>
            ))}
          </div>
          <div className="eje"><span>{hora(horas[0].hora)}</span><span>{hora(horas[12].hora)}</span><span>{hora(horas[23].hora)}</span></div>
        </>
      )}
    </section>
  )
}
