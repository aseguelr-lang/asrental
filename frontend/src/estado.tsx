import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { crearApi } from '../../compartido/api'

export const api = crearApi('', (url, opciones) => fetch(url, opciones))

export interface Entorno {
  /** Sube cuando algo se registró, para que las pantallas vuelvan a leer. */
  version: number
  actualizar: () => void
  preguntar: (texto?: string) => void
  avisar: (texto: string) => void
}
export const Contexto = createContext<Entorno | null>(null)
export const useEntorno = () => useContext(Contexto)!

export type Carga<T> = { datos?: T; error?: string; reintentar: () => void }

/** Mantiene los datos anteriores mientras actualiza; solo la primera lectura muestra el estado de carga. */
export function useCarga<T>(leer: () => Promise<T>): Carga<T> {
  const { version } = useEntorno()
  const [datos, setDatos] = useState<T>()
  const [error, setError] = useState<string>()
  const [intento, setIntento] = useState(0)
  const lector = useRef(leer)
  useEffect(() => {
    let vigente = true
    lector.current().then(
      (d) => {
        if (!vigente) return
        setDatos(d)
        setError(undefined)
      },
      (e: Error) => vigente && setError(e.message),
    )
    return () => {
      vigente = false
    }
  }, [version, intento])
  const reintentar = useCallback(() => {
    setError(undefined)
    setIntento((n) => n + 1)
  }, [])
  return { datos, error, reintentar }
}

/** Rutas con hash: funcionan sin configurar el servidor y dentro de la PWA. Ej.: #/propiedad/p2 */
export function useRuta(): [string, string] {
  const leer = () => window.location.hash.replace(/^#\/?/, '')
  const [ruta, setRuta] = useState(leer)
  useEffect(() => {
    const alCambiar = () => setRuta(leer())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])
  const [pantalla = '', id = ''] = ruta.split('/')
  return [pantalla || 'inicio', id]
}
export const ir = (ruta: string) => {
  window.location.hash = '#/' + ruta
}
