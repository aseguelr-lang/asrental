import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BackHandler, Pressable, StyleSheet, ToastAndroid, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import type { NombreIcono } from '../../compartido/iconos'
import { colores as c } from '../../compartido/tokens'
import { Asistente } from './Asistente'
import { Contexto, type Entorno, type Pantalla } from './estado'
import { Cobranza } from './pantallas/Cobranza'
import { Inicio } from './pantallas/Inicio'
import { Pago } from './pantallas/Pago'
import { Propiedad } from './pantallas/Propiedad'
import { Icono, T } from './piezas'

SplashScreen.preventAutoHideAsync()

const PESTANAS: [Pantalla, string, NombreIcono][] = [
  ['inicio', 'Inicio', 'inicio'],
  ['propiedad', 'Propiedad', 'propiedad'],
  ['pago', 'Pago', 'pago'],
  ['cobranza', 'Cobranza', 'cobranza'],
]

export function App() {
  const [listas, error] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold })
  useEffect(() => {
    if (listas || error) SplashScreen.hideAsync()
  }, [listas, error])
  if (!listas && !error) return null
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Marco />
    </SafeAreaProvider>
  )
}

function Marco() {
  const margen = useSafeAreaInsets()
  const [{ pantalla, id }, setRuta] = useState<{ pantalla: Pantalla; id: string }>({ pantalla: 'inicio', id: '' })
  const [version, setVersion] = useState(0)
  const [abierto, setAbierto] = useState(false)
  const [pedido, setPedido] = useState<{ texto: string; n: number }>()
  const ir = useCallback((p: Pantalla, nuevo = '') => setRuta({ pantalla: p, id: nuevo }), [])

  // El botón Atrás de Android vuelve al inicio antes de salir de la app.
  useEffect(() => {
    const oyente = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pantalla === 'inicio') return false
      ir('inicio')
      return true
    })
    return () => oyente.remove()
  }, [pantalla, ir])

  const entorno = useMemo<Entorno>(
    () => ({
      version,
      ir,
      avisar: (texto) => ToastAndroid.show(texto, ToastAndroid.LONG),
      actualizar: () => setVersion((v) => v + 1),
      preguntar: (texto) => {
        if (texto) setPedido((p) => ({ texto, n: (p?.n ?? 0) + 1 }))
        setAbierto(true)
      },
    }),
    [version, ir],
  )

  return (
    <Contexto value={entorno}>
      <View style={{ flex: 1, backgroundColor: c.fondo }}>
        <View style={{ flex: 1 }}>
          {pantalla === 'propiedad' ? <Propiedad key={id} id={id} />
            : pantalla === 'pago' ? <Pago key={id} cobroId={id} />
            : pantalla === 'cobranza' ? <Cobranza />
            : <Inicio />}
          <Pressable accessibilityRole="button" onPress={() => entorno.preguntar()} style={s.asistente}>
            <Icono de="asistente" color={c.superficie} />
            <T peso={600} color={c.superficie}>Asistente</T>
          </Pressable>
        </View>
        <View style={[s.pestanas, { paddingBottom: margen.bottom + 6 }]} accessibilityRole="tablist">
          {PESTANAS.map(([clave, nombre, icono]) => {
            const activa = clave === pantalla
            const color = activa ? c.primario : c.tintaSuave
            return (
              <Pressable key={clave} accessibilityRole="tab" accessibilityState={{ selected: activa }} onPress={() => ir(clave)} style={s.pestana}>
                <Icono de={icono} lado={24} color={color} />
                <T tam={12} peso={activa ? 700 : 400} color={color}>{nombre}</T>
              </Pressable>
            )
          })}
        </View>
        <Asistente abierto={abierto} alCerrar={() => setAbierto(false)} pedido={pedido} />
      </View>
    </Contexto>
  )
}

const s = StyleSheet.create({
  pestanas: { flexDirection: 'row', backgroundColor: c.superficie, borderTopWidth: 1, borderTopColor: c.linea, paddingTop: 6 },
  pestana: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  asistente: { position: 'absolute', right: 20, bottom: 16, minHeight: 52, borderRadius: 26, paddingLeft: 16, paddingRight: 20, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: c.tinta, elevation: 6 },
})
