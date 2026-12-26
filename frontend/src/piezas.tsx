import { type ReactNode, useEffect, useRef } from 'react'
import { situacion } from '../../compartido/formato'
import { ICONOS, type NombreIcono } from '../../compartido/iconos'
import type { Cobro } from '../../compartido/tipos'
import { ESTADO_COLOR } from '../../compartido/tokens'
import type { Carga } from './estado'

export const Icono = ({ de, lado = 22 }: { de: NombreIcono; lado?: number }) => (
  <svg className="icono" aria-hidden="true" width={lado} height={lado} viewBox="0 0 24 24">
    <path d={ICONOS[de]} />
  </svg>
)

export const Estado = ({ cobro }: { cobro: Cobro }) => {
  const [fondo, texto] = ESTADO_COLOR[cobro.estado]
  return (
    <span className="estado" style={{ background: fondo, color: texto }}>
      {situacion(cobro)}
    </span>
  )
}

export const Fila = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="fila">
    <dt>{k}</dt>
    <dd>{children}</dd>
  </div>
)

export const Vacio = ({ titulo, texto, imagen, children }: {
  titulo: string
  texto: string
  imagen?: string
  children?: ReactNode
}) => (
  <div className="aviso-vacio">
    {imagen && <img src={imagen} alt="" onError={(e) => e.currentTarget.remove()} />}
    <h2>{titulo}</h2>
    <p>{texto}</p>
    {children}
  </div>
)

/** Resuelve los estados de carga y error; la pantalla solo dibuja sus datos. */
export function Datos<T>({ carga, children }: { carga: Carga<T>; children: (datos: T) => ReactNode }) {
  if (carga.datos !== undefined) return children(carga.datos)
  if (carga.error)
    return (
      <div className="aviso-vacio" role="alert">
        <h2>No pudimos cargar esta pantalla</h2>
        <p>{carga.error}</p>
        <button className="boton" onClick={carga.reintentar}>Reintentar</button>
      </div>
    )
  return (
    <div className="cargando" role="status" aria-label="Cargando">
      <div style={{ height: 132 }} />
      <div style={{ height: 84 }} />
      <div style={{ height: 84 }} />
      <div style={{ height: 84 }} />
    </div>
  )
}

/** Usa <dialog>: atrapa el foco, cierra con Escape y lo devuelve al botón de origen. */
export function Hoja({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault()
        alCerrar()
      }}
      onClick={(e) => e.target === ref.current && alCerrar()}
    >
      <div className="hoja-cuerpo">
        <header>
          <h2>{titulo}</h2>
          <button className="redondo" aria-label="Cerrar" onClick={alCerrar}><Icono de="cerrar" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
