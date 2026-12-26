import { type ReactNode, useState } from 'react'
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text,
  TextInput, type TextInputProps, type TextProps, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { situacion } from '../../compartido/formato'
import { ICONOS, type NombreIcono } from '../../compartido/iconos'
import type { Cobro } from '../../compartido/tipos'
import { colores as c, ESTADO_COLOR } from '../../compartido/tokens'
import { type Carga, SERVIDOR } from './estado'

export const Icono = ({ de, lado = 22, color = c.tinta }: { de: NombreIcono; lado?: number; color?: string }) => (
  <Svg width={lado} height={lado} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <Path d={ICONOS[de]} />
  </Svg>
)

const FUENTES = { 400: 'Inter_400Regular', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold' } as const

export const T = ({ peso = 400, tam = 15, color = c.tinta, style, ...resto }: TextProps & {
  peso?: keyof typeof FUENTES
  tam?: number
  color?: string
}) => <Text {...resto} style={[{ fontFamily: FUENTES[peso], fontSize: tam, lineHeight: Math.round(tam * 1.42), color }, style]} />

export const Titulo = ({ children }: { children: ReactNode }) => (
  <T peso={700} tam={22} accessibilityRole="header">{children}</T>
)
export const Subtitulo = ({ children }: { children: ReactNode }) => (
  <T peso={700} tam={17} accessibilityRole="header">{children}</T>
)
export const Ayuda = ({ children }: { children: ReactNode }) => <T tam={13} color={c.tintaSuave}>{children}</T>
export const Falla = ({ children }: { children: ReactNode }) => (
  <View style={e.falla} accessibilityRole="alert"><T tam={14} color={c.alerta}>{children}</T></View>
)
export const Tarjeta = ({ children }: { children: ReactNode }) => <View style={e.tarjeta}>{children}</View>

export function Boton({ texto, alTocar, icono, tipo = 'primario', chico, inactivo }: {
  texto: string
  alTocar: () => void
  icono?: NombreIcono
  tipo?: 'primario' | 'secundario' | 'alerta'
  chico?: boolean
  inactivo?: boolean
}) {
  const color = tipo === 'secundario' ? c.primarioOscuro : c.superficie
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo }}
      disabled={inactivo}
      onPress={alTocar}
      style={({ pressed }) => [
        e.boton,
        { backgroundColor: tipo === 'primario' ? c.primario : tipo === 'alerta' ? c.alerta : c.superficie },
        tipo === 'secundario' && e.borde,
        chico && { minHeight: 48, flex: 1 },
        (pressed || inactivo) && { opacity: 0.6 },
      ]}
    >
      {icono && <Icono de={icono} lado={20} color={color} />}
      <T peso={600} tam={chico ? 14 : 16} color={color}>{texto}</T>
    </Pressable>
  )
}

export const Opcion = ({ texto, activa, alTocar }: { texto: string; activa: boolean; alTocar: () => void }) => (
  <Pressable accessibilityRole="radio" accessibilityState={{ checked: activa }} onPress={alTocar} style={[e.opcion, activa && e.opcionActiva]}>
    <T peso={activa ? 700 : 400} tam={14}>{texto}</T>
  </Pressable>
)

export const Campo = ({ etiqueta, style, ...resto }: TextInputProps & { etiqueta: string }) => (
  <View style={{ flex: 1, gap: 6 }}>
    <T peso={600} tam={13} color="#3B4D48">{etiqueta}</T>
    <TextInput accessibilityLabel={etiqueta} placeholderTextColor={c.tintaSuave} {...resto} style={[e.campo, style]} />
  </View>
)

export const Estado = ({ cobro }: { cobro: Cobro }) => {
  const [fondo, texto] = ESTADO_COLOR[cobro.estado]
  return <View style={[e.estado, { backgroundColor: fondo }]}><T peso={700} tam={12} color={texto}>{situacion(cobro)}</T></View>
}

export const Fila = ({ k, v, fuerte }: { k: string; v: string; fuerte?: boolean }) => (
  <View style={e.fila}>
    <T tam={14} peso={fuerte ? 700 : 400} color={fuerte ? c.tinta : c.tintaSuave}>{k}</T>
    <T tam={14} peso={fuerte ? 700 : 600} style={{ flexShrink: 1, textAlign: 'right' }}>{v}</T>
  </View>
)

export function Selector({ etiqueta, valor, vacio, opciones, alElegir }: {
  etiqueta: string
  valor?: string
  vacio: string
  opciones: { id: string; texto: string }[]
  alElegir: (id: string) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const texto = opciones.find((o) => o.id === valor)?.texto ?? vacio
  return (
    <View style={{ gap: 6 }}>
      <T peso={600} tam={13} color="#3B4D48">{etiqueta}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${texto}`} onPress={() => setAbierto(true)} style={[e.campo, e.selector]}>
        <T numberOfLines={1} style={{ flex: 1 }}>{texto}</T>
        <Icono de="sigue" lado={18} />
      </Pressable>
      <Hoja titulo={etiqueta} abierta={abierto} alCerrar={() => setAbierto(false)}>
        {opciones.map((o) => (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: o.id === valor }}
            style={e.opcionLista}
            onPress={() => {
              setAbierto(false)
              alElegir(o.id)
            }}
          >
            <T peso={o.id === valor ? 700 : 400} style={{ flex: 1 }}>{o.texto}</T>
            {o.id === valor && <Icono de="listo" lado={18} color={c.primario} />}
          </Pressable>
        ))}
      </Hoja>
    </View>
  )
}

export function Hoja({ titulo, abierta, alCerrar, children, fija }: {
  titulo: string
  abierta: boolean
  alCerrar: () => void
  children: ReactNode
  /** El contenido maneja su propio desplazamiento, como la conversación. */
  fija?: boolean
}) {
  const margen = useSafeAreaInsets()
  return (
    <Modal visible={abierta} transparent animationType="slide" onRequestClose={alCerrar} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Cerrar panel" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(16,35,31,.5)' }]} onPress={alCerrar} />
        <View style={[e.hoja, { paddingBottom: margen.bottom + 16, maxHeight: '88%' }, fija && { height: '88%' }]}>
          <View style={e.hojaTitulo}>
            <View style={{ flex: 1 }}><Subtitulo>{titulo}</Subtitulo></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={alCerrar} style={e.redondo}><Icono de="cerrar" /></Pressable>
          </View>
          {fija ? children : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

export const Vacio = ({ titulo, texto, imagen, children }: {
  titulo: string
  texto: string
  imagen?: string
  children?: ReactNode
}) => (
  <View style={[e.tarjeta, { alignItems: 'center', paddingVertical: 28 }]}>
    {imagen && <Image source={{ uri: `${SERVIDOR}/${imagen}` }} style={{ width: 220, height: 220, borderRadius: 16 }} />}
    <Subtitulo>{titulo}</Subtitulo>
    <T color={c.tintaSuave} style={{ textAlign: 'center' }}>{texto}</T>
    {children}
  </View>
)

/** Marco de cada pantalla: desplazamiento, actualizar al deslizar y los estados de carga y error. */
export function Pagina<T>({ carga, encabezado, children }: {
  carga: Carga<T>
  encabezado?: ReactNode
  children: (datos: T) => ReactNode
}) {
  const margen = useSafeAreaInsets()
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, paddingTop: margen.top + 16, paddingBottom: 96, gap: 16 }}
      refreshControl={<RefreshControl refreshing={carga.actualizando} onRefresh={carga.reintentar} colors={[c.primario]} />}
    >
      {encabezado}
      {carga.datos !== undefined ? children(carga.datos)
        : carga.error ? (
          <Vacio titulo="No pudimos cargar esta pantalla" texto={carga.error}>
            <Boton texto="Reintentar" alTocar={carga.reintentar} />
          </Vacio>
        ) : (
          <View style={{ paddingVertical: 80, gap: 12, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={c.primario} />
            <T color={c.tintaSuave}>Cargando…</T>
          </View>
        )}
    </ScrollView>
  )
}

export const e = StyleSheet.create({
  tarjeta: { backgroundColor: c.superficie, borderRadius: 16, padding: 16, gap: 10 },
  boton: { minHeight: 52, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  borde: { borderWidth: 1, borderColor: c.borde },
  opcion: { flexBasis: '47%', flexGrow: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: c.borde, backgroundColor: c.superficie, alignItems: 'center', justifyContent: 'center' },
  opcionActiva: { borderColor: c.primario, backgroundColor: c.primarioSuave },
  opcionLista: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: c.superficie, flexDirection: 'row', alignItems: 'center', gap: 8 },
  campo: { minHeight: 50, borderWidth: 1, borderColor: '#84978F', borderRadius: 12, paddingHorizontal: 14, backgroundColor: c.superficie, color: c.tinta, fontSize: 16, fontFamily: FUENTES[400] },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  estado: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  falla: { padding: 12, borderRadius: 12, backgroundColor: c.alertaSuave },
  hoja: { backgroundColor: c.fondo, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingTop: 14, gap: 12 },
  hojaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  redondo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.superficie },
  entre: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
})
