import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { NombreIcono } from '../../compartido/iconos'
import { Asistente } from './Asistente'
import { Contexto, type Entorno, useRuta } from './estado'
import { Cobranza } from './pantallas/Cobranza'
import { Inicio } from './pantallas/Inicio'
import { Pago } from './pantallas/Pago'
import { Propiedad } from './pantallas/Propiedad'
import { Tablero } from './pantallas/Tablero'
import { Icono } from './piezas'

const PESTANAS: [string, string, NombreIcono][] = [
  ['inicio', 'Inicio', 'inicio'],
  ['propiedad', 'Propiedad', 'propiedad'],
  ['pago', 'Pago', 'pago'],
  ['cobranza', 'Cobranza', 'cobranza'],
]

export function App() {
  const [pantalla, id] = useRuta()
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [pedido, setPedido] = useState<{ texto: string; n: number }>()
  const [enLinea, setEnLinea] = useState(navigator.onLine)
  const reloj = useRef(0)

  useEffect(() => {
    const revisar = () => setEnLinea(navigator.onLine)
    window.addEventListener('online', revisar)
    window.addEventListener('offline', revisar)
    return () => {
      window.removeEventListener('online', revisar)
      window.removeEventListener('offline', revisar)
    }
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0) // Con llaves: en Chrome reciente devuelve una promesa y React la tomaría como limpieza.
  }, [pantalla, id])

  const avisar = useCallback((texto: string) => {
    setAviso(texto)
    window.clearTimeout(reloj.current)
    reloj.current = window.setTimeout(() => setAviso(''), 5000)
  }, [])
  const entorno = useMemo<Entorno>(
    () => ({
      version,
      avisar,
      actualizar: () => setVersion((v) => v + 1),
      preguntar: (texto) => {
        if (texto) setPedido((p) => ({ texto, n: (p?.n ?? 0) + 1 }))
        setAbierto(true)
      },
    }),
    [version, avisar],
  )

  return (
    <Contexto value={entorno}>
      <nav className="pestanas" aria-label="Navegación principal">
        <img className="marca" src="/logo.svg" alt="ASRental" width="40" height="40" />
        {PESTANAS.map(([clave, nombre, icono]) => (
          <a key={clave} href={`#/${clave}`} aria-current={clave === pantalla ? 'page' : undefined}>
            <Icono de={icono} lado={24} />
            {nombre}
          </a>
        ))}
      </nav>
      <main>
        {!enLinea && <p className="franja" role="status">Sin conexión. Ves los últimos datos guardados.</p>}
        {pantalla === 'propiedad' ? <Propiedad key={id} id={id} />
          : pantalla === 'pago' ? <Pago key={id} cobroId={id} />
          : pantalla === 'cobranza' ? <Cobranza />
          : pantalla === 'tablero' ? <Tablero />
          : <Inicio />}
      </main>
      {pantalla !== 'tablero' && (
        <button className="abrir-asistente" onClick={() => entorno.preguntar()}>
          <Icono de="asistente" />
          Asistente
        </button>
      )}
      <Asistente abierto={abierto} alCerrar={() => setAbierto(false)} pedido={pedido} />
      <div className="toast" role="status">{aviso && <span>{aviso}</span>}</div>
    </Contexto>
  )
}
