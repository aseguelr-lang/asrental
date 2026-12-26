import { type FormEvent, useState } from 'react'
import { fechaCorta, MEDIOS, nombreMes, opcionCobro, pesos, soloDigitos } from '../../../compartido/formato'
import type { Cobro, Comprobante, Medio } from '../../../compartido/tipos'
import { api, ir, useCarga, useEntorno } from '../estado'
import { Datos, Icono, Vacio } from '../piezas'

const leerTodo = async () => {
  const [cobros, panel] = await Promise.all([api.cobros(), api.panel()])
  return { abiertos: cobros.filter((c) => c.saldo > 0), hoy: panel.hoy }
}

export function Pago({ cobroId }: { cobroId: string }) {
  const carga = useCarga(leerTodo)
  return (
    <>
      <h1>Registrar pago</h1>
      <Datos carga={carga}>
        {({ abiertos, hoy }) => {
          if (!abiertos.length)
            return <Vacio titulo="No quedan cobros por pagar" texto="Todos los arriendos del período están al día." />
          const cobro = abiertos.find((c) => c.id === cobroId)
          return (
            <>
              <label className="campo">
                Arrendatario
                <select value={cobro?.id ?? ''} onChange={(e) => ir(`pago/${e.target.value}`)}>
                  <option value="" disabled>Elige quién pagó</option>
                  {abiertos.map((c) => <option key={c.id} value={c.id}>{opcionCobro(c)}</option>)}
                </select>
              </label>
              {cobro ? <Formulario key={cobro.id} cobro={cobro} hoy={hoy} /> : (
                <p className="ayuda">Elige un arrendatario para ver el detalle de su cobro.</p>
              )}
            </>
          )
        }}
      </Datos>
    </>
  )
}

function Formulario({ cobro, hoy }: { cobro: Cobro; hoy: string }) {
  const { actualizar, avisar } = useEntorno()
  const [monto, setMonto] = useState(pesos(cobro.saldo))
  const [fecha, setFecha] = useState(hoy)
  const [medio, setMedio] = useState<Medio>('transferencia')
  const [nota, setNota] = useState('')
  const [lectura, setLectura] = useState<{ estado: 'leyendo' | 'lista' | 'error'; texto: string; foto?: string }>()
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const valor = soloDigitos(monto)
  const falta = cobro.saldo - valor

  const usar = (c: Comprobante, foto: string) => {
    if (!c.es_comprobante) {
      setLectura({ estado: 'error', texto: 'La imagen no parece un comprobante de pago. Prueba con otra o completa los datos a mano.', foto })
      return
    }
    if (c.monto) setMonto(pesos(c.monto))
    if (c.fecha) setFecha(c.fecha)
    if (c.medio) setMedio(c.medio)
    if (c.numero_operacion) setNota(`Operación ${c.numero_operacion}`)
    const faltan = [!c.monto && 'monto', !c.fecha && 'fecha', !c.medio && 'medio de pago'].filter(Boolean)
    setLectura({
      estado: 'lista',
      foto,
      texto: [
        c.pagador ? `Leímos el pago de ${c.pagador}.` : 'Leímos el comprobante.',
        faltan.length ? `No se ve: ${faltan.join(', ')}. Complétalo a mano.` : '',
        'Revisa los datos antes de guardar.',
      ].filter(Boolean).join(' '),
    })
  }

  const leer = async (archivo: File) => {
    const foto = URL.createObjectURL(archivo)
    setLectura({ estado: 'leyendo', texto: 'Leyendo el comprobante…', foto })
    try {
      const cuerpo = new FormData()
      cuerpo.append('imagen', await achicar(archivo), 'comprobante.jpg')
      usar(await api.leerComprobante(cuerpo), foto)
    } catch (e) {
      setLectura({ estado: 'error', texto: (e as Error).message, foto })
    }
  }

  const ejemplo = async () => {
    const r = await fetch('/comprobante-ejemplo.png').catch(() => null)
    if (r?.ok) await leer(new File([await r.blob()], 'comprobante.png', { type: 'image/png' }))
    else setLectura({ estado: 'error', texto: 'No pudimos abrir el comprobante de ejemplo.' })
  }

  const guardar = async (e: FormEvent) => {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      const c = await api.pagar({ cobro_id: cobro.id, monto: valor, fecha, medio, nota })
      avisar(c.saldo ? `Pago parcial guardado. Quedan ${pesos(c.saldo)}.` : `Pago guardado. ${c.arrendatario} quedó al día.`)
      actualizar()
      ir('inicio')
    } catch (x) {
      setError((x as Error).message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="pila">
      <dl className="tarjeta">
        <p className="direccion">{cobro.direccion} · vence el {fechaCorta(cobro.vence)}</p>
        <div className="fila"><dt>Arriendo de {nombreMes(cobro.mes)}</dt><dd>{pesos(cobro.arriendo)}</dd></div>
        {cobro.gastos_comunes > 0 && <div className="fila"><dt>Gastos comunes</dt><dd>{pesos(cobro.gastos_comunes)}</dd></div>}
        {cobro.multa > 0 && <div className="fila"><dt>Multa</dt><dd>{pesos(cobro.multa)}</dd></div>}
        {cobro.pagado > 0 && <div className="fila"><dt>Ya pagado</dt><dd>−{pesos(cobro.pagado)}</dd></div>}
        <div className="fila total"><dt>Saldo por pagar</dt><dd>{pesos(cobro.saldo)}</dd></div>
      </dl>

      <div className="comprobante">
        <span className="etiqueta">Comprobante</span>
        <label className="adjuntar">
          <Icono de="camara" />
          Tomar foto o adjuntar imagen
          <input
            type="file"
            accept="image/*"
            disabled={lectura?.estado === 'leyendo'}
            onChange={(e) => {
              const archivo = e.target.files?.[0]
              e.target.value = ''
              if (archivo) leer(archivo)
            }}
          />
        </label>
        {lectura ? (
          <div className={`lectura ${lectura.estado}`} role="status">
            {lectura.foto && <img src={lectura.foto} alt="Comprobante adjunto" />}
            <span>{lectura.texto}</span>
          </div>
        ) : (
          <button type="button" className="enlace" onClick={ejemplo}>Probar con un comprobante de ejemplo</button>
        )}
      </div>

      <div className="dos">
        <label className="campo">
          Monto recibido
          <input inputMode="numeric" required value={monto} onChange={(e) => setMonto(e.target.value ? pesos(soloDigitos(e.target.value)) : '')} />
        </label>
        <label className="campo">
          Fecha de pago
          <input type="date" required max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
      </div>
      <fieldset>
        <legend className="etiqueta">Medio de pago</legend>
        <div className="dos">
          {MEDIOS.map(([k, nombre]) => (
            <button key={k} type="button" className="opcion" aria-pressed={k === medio} onClick={() => setMedio(k)}>{nombre}</button>
          ))}
        </div>
      </fieldset>
      <label className="campo">
        Nota (opcional)
        <input maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: transfirió desde la cuenta de su pareja" />
      </label>
      {falta > 0 && valor > 0 && (
        <p className="ayuda">Quedará como <strong className="parcial">pago parcial</strong>, con {pesos(falta)} pendientes.</p>
      )}
      {falta < 0 && <p className="error" role="alert">El monto supera el saldo en {pesos(-falta)}. Corrígelo para guardar.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="boton" disabled={guardando || valor <= 0 || falta < 0 || !fecha}>
        {guardando ? 'Guardando…' : 'Guardar pago'}
      </button>
    </form>
  )
}

/** Baja la foto a 1.600 px: sube más rápido con datos móviles y convierte HEIC cuando el navegador lo abre. */
async function achicar(archivo: File): Promise<Blob> {
  let mapa: ImageBitmap
  try {
    mapa = await createImageBitmap(archivo)
  } catch {
    throw new Error('No pudimos abrir esa imagen. Usa una JPG o PNG.')
  }
  const escala = Math.min(1, 1600 / Math.max(mapa.width, mapa.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(mapa.width * escala)
  lienzo.height = Math.round(mapa.height * escala)
  lienzo.getContext('2d')!.drawImage(mapa, 0, 0, lienzo.width, lienzo.height)
  mapa.close()
  return new Promise((listo, falla) =>
    lienzo.toBlob((b) => (b ? listo(b) : falla(new Error('No pudimos preparar la imagen.'))), 'image/jpeg', 0.85),
  )
}
