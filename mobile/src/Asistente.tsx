import { randomUUID } from 'expo-crypto'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, type ScrollViewInstance, TextInput, View } from 'react-native'
import { aplicar, type Mensaje, mensajeNuevo, SUGERENCIAS, trozos } from '../../compartido/chat'
import { fechaCorta, nombreGestion, nombreMedio, pesos } from '../../compartido/formato'
import type { Fragmento } from '../../compartido/tipos'
import { colores as c } from '../../compartido/tokens'
import { api, useEntorno } from './estado'
import { Ayuda, Boton, e, Falla, Hoja, Icono, T } from './piezas'

interface Props {
  abierto: boolean
  alCerrar: () => void
  pedido?: { texto: string; n: number }
}

/** La conversación vive aquí para que siga al cambiar de pantalla o cerrar el panel. */
export function Asistente({ abierto, alCerrar, pedido }: Props) {
  const { actualizar } = useEntorno()
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [texto, setTexto] = useState('')
  const [sesion] = useState(randomUUID)
  const siguiente = useRef(0)
  const enCurso = useRef(false)
  const atendido = useRef(0)
  const lista = useRef<ScrollViewInstance>(null)

  const cambiar = (id: number, f: (m: Mensaje) => Mensaje) =>
    setMensajes((todos) => todos.map((m) => (m.id === id ? f(m) : m)))

  const enviar = async (pregunta: string) => {
    if (enCurso.current) return
    enCurso.current = true
    setOcupado(true)
    const id = siguiente.current + 1
    siguiente.current += 2
    setMensajes((m) => [...m, mensajeNuevo(id, 'usuario', pregunta), mensajeNuevo(id + 1, 'asistente')])
    try {
      for await (const x of api.chat(sesion, pregunta)) cambiar(id + 1, (m) => aplicar(m, x))
      cambiar(id + 1, (m) => (m.listo ? m : aplicar(m, { tipo: 'error', mensaje: 'La respuesta se cortó. Intenta de nuevo.' })))
    } catch (x) {
      cambiar(id + 1, (m) => aplicar(m, { tipo: 'error', mensaje: (x as Error).message }))
    } finally {
      enCurso.current = false
      setOcupado(false)
    }
  }

  useEffect(() => {
    if (pedido && pedido.n !== atendido.current) {
      atendido.current = pedido.n
      enviar(pedido.texto)
    }
  })

  const decidir = async (mensaje: number, accion: string, confirma: boolean) => {
    const marcar = (estado: Mensaje['acciones'][number]['estado'], error?: string) =>
      cambiar(mensaje, (m) => ({ ...m, acciones: m.acciones.map((a) => (a.id === accion ? { ...a, estado, error } : a)) }))
    marcar('enviando')
    try {
      await (confirma ? api.confirmar : api.rechazar)(accion, sesion)
      marcar(confirma ? 'confirmada' : 'descartada')
      if (confirma) actualizar()
    } catch (x) {
      marcar('pendiente', (x as Error).message)
    }
  }

  const alEnviar = () => {
    if (!texto.trim() || ocupado) return
    enviar(texto.trim())
    setTexto('')
  }

  return (
    <Hoja titulo="Asistente" abierta={abierto} alCerrar={alCerrar} fija>
      <ScrollView
        ref={lista}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 14, paddingBottom: 8 }}
        onContentSizeChange={() => lista.current?.scrollToEnd()}
      >
        {mensajes.length === 0 && (
          <>
            <T>Pregunta por cobros, contratos o políticas. Lo que haya que registrar te lo dejo listo para que lo confirmes.</T>
            {SUGERENCIAS.map((s) => (
              <Pressable key={s} accessibilityRole="button" onPress={() => enviar(s)} style={[e.opcionLista, e.borde]}><T style={{ flex: 1 }}>{s}</T></Pressable>
            ))}
          </>
        )}
        {mensajes.map((m, i) =>
          m.rol === 'usuario' ? (
            <View key={m.id} style={{ alignSelf: 'flex-end', maxWidth: '85%', padding: 12, borderRadius: 16, borderBottomRightRadius: 4, backgroundColor: c.primario }}>
              <T color={c.superficie}>{m.texto}</T>
            </View>
          ) : (
            <Respuesta key={m.id} m={m} decidir={decidir} reintentar={!ocupado && i === mensajes.length - 1 ? () => enviar(mensajes[i - 1].texto) : undefined} />
          ),
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          accessibilityLabel="Tu pregunta"
          placeholder="Escribe tu pregunta"
          placeholderTextColor={c.tintaSuave}
          maxLength={1000}
          value={texto}
          onChangeText={setTexto}
          onSubmitEditing={alEnviar}
          returnKeyType="send"
          style={[e.campo, { flex: 1, borderRadius: 25 }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar"
          disabled={ocupado || !texto.trim()}
          onPress={alEnviar}
          style={[e.redondo, { backgroundColor: c.primario, opacity: ocupado || !texto.trim() ? 0.55 : 1 }]}
        >
          <Icono de="enviar" lado={20} color={c.superficie} />
        </Pressable>
      </View>
    </Hoja>
  )
}

function Respuesta({ m, decidir, reintentar }: {
  m: Mensaje
  decidir: (mensaje: number, accion: string, confirma: boolean) => void
  reintentar?: () => void
}) {
  const [cita, setCita] = useState<Fragmento>()
  const mostrar = (x: Fragmento) => setCita((actual) => (actual?.id === x.id ? undefined : x))
  return (
    <View style={{ gap: 10 }}>
      {m.paso && <T tam={14} color={c.tintaSuave} accessibilityLiveRegion="polite">{m.paso}…</T>}
      {!!m.texto && (
        <View style={{ backgroundColor: c.superficie, padding: 14, borderRadius: 16, borderBottomLeftRadius: 4 }}>
          <T>
            {trozos(m.texto).map((t, i) =>
              t.tipo === 'texto' ? t.texto
                : t.tipo === 'negrita' ? <T key={i} peso={700}>{t.texto}</T>
                : <T key={i} peso={700} tam={13} color={c.primario}>[{t.numero}]</T>,
            )}
          </T>
        </View>
      )}
      {m.citas.map((x, i) => (
        <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ expanded: cita?.id === x.id }} onPress={() => mostrar(x)} style={[e.borde, { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 }]}>
          <T peso={600} tam={13} color={c.primarioOscuro}>{i + 1}. {x.titulo} · {x.seccion}</T>
        </Pressable>
      ))}
      {cita && <View style={{ backgroundColor: c.primarioSuave, padding: 14, borderRadius: 12 }}><T peso={700} tam={14}>{cita.seccion}</T><T tam={14}>{cita.texto}</T></View>}
      {m.aprobada === false && <Ayuda>La revisión automática encontró dudas en esta respuesta. Verifícala antes de usarla.</Ayuda>}
      {m.acciones.map((a) => (
        <View key={a.id} style={[e.tarjeta, { borderWidth: 1.5, borderColor: c.primario }]}>
          <T peso={700}>{a.tipo === 'pago' ? 'Registrar un pago' : a.datos.tipo === 'whatsapp' ? 'Registrar un recordatorio' : `Registrar ${nombreGestion(a.datos.tipo).toLowerCase()}`}</T>
          <Ayuda>{a.arrendatario} · {a.direccion}</Ayuda>
          <T>{a.tipo === 'pago' ? `${pesos(a.datos.monto)} · ${fechaCorta(a.datos.fecha)} · ${nombreMedio(a.datos.medio)}` : a.datos.detalle}</T>
          {a.error && <Falla>{a.error}</Falla>}
          {a.estado === 'confirmada' ? (
            <View style={{ flexDirection: 'row', gap: 6 }}><Icono de="listo" lado={18} color={c.primarioOscuro} /><T peso={700} color={c.primarioOscuro}>Registrado</T></View>
          ) : a.estado === 'descartada' ? <Ayuda>Descartada. No se registró nada.</Ayuda> : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Boton chico tipo="secundario" texto="Descartar" inactivo={a.estado === 'enviando'} alTocar={() => decidir(m.id, a.id, false)} />
              <Boton chico texto="Confirmar" inactivo={a.estado === 'enviando'} alTocar={() => decidir(m.id, a.id, true)} />
            </View>
          )}
        </View>
      ))}
      {m.error && (
        <>
          <Falla>{m.error}</Falla>
          {reintentar && <Boton tipo="secundario" texto="Reintentar" alTocar={reintentar} />}
        </>
      )}
    </View>
  )
}
