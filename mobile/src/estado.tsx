import { fetch as fetchExpo } from 'expo/fetch'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { crearApi } from '../../compartido/api'

export const SERVIDOR = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '')

/** El fetch de Expo entrega la respuesta en partes; el de React Native adjunta archivos por su ruta. */
export const api = crearApi(SERVIDOR, (url, opciones) =>
  opciones?.body instanceof FormData ? fetch(url, opciones) : fetchExpo(url, opciones),
)

export type Pantalla = 'inicio' | 'propiedad' | 'pago' | 'cobranza'

export interface Entorno {
  version: number
  actualizar: () => void
  ir: (pantalla: Pantalla, id?: string) => void
  preguntar: (texto?: string) => void
  avisar: (texto: string) => void
}
export const Contexto = createContext<Entorno | null>(null)
export const useEntorno = () => useContext(Contexto)!

export type Carga<T> = { datos?: T; error?: string; actualizando: boolean; reintentar: () => void }

/** Mantiene los datos anteriores mientras actualiza; solo la primera lectura muestra el estado de carga. */
export function useCarga<T>(leer: () => Promise<T>): Carga<T> {
  const { version } = useEntorno()
  const [datos, setDatos] = useState<T>()
  const [error, setError] = useState<string>()
  const [actualizando, setActualizando] = useState(false)
  const [intento, setIntento] = useState(0)
  const lector = useRef(leer)
  useEffect(() => {
    let vigente = true
    lector.current()
      .then(
        (d) => {
          if (!vigente) return
          setDatos(d)
          setError(undefined)
        },
        (e: Error) => vigente && setError(e.message),
      )
      .finally(() => vigente && setActualizando(false))
    return () => {
      vigente = false
    }
  }, [version, intento])
  const reintentar = useCallback(() => {
    setError(undefined)
    setActualizando(true)
    setIntento((n) => n + 1)
  }, [])
  return { datos, error, actualizando, reintentar }
}
