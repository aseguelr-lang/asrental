import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useState } from 'react'
import { Image, View } from 'react-native'
import { esFecha, fechaCorta, MEDIOS, nombreMes, opcionCobro, pesos, primeraFechaPago, revisarPagador, soloDigitos } from '../../../compartido/formato'
import { GUIA } from '../../../compartido/textos'
import type { Cobro, Comprobante, Medio } from '../../../compartido/tipos'
import { colores as c } from '../../../compartido/tokens'
import { api, SERVIDOR, useCarga, useEntorno } from '../estado'
import { Ayuda, Boton, Campo, e, Falla, Fila, Opcion, Pagina, Selector, T, Tarjeta, Titulo, Vacio } from '../piezas'

type Leido = { datos: Comprobante; foto: string }

const leerTodo = async () => {
  const [cobros, panel] = await Promise.all([api.cobros(), api.panel()])
  return { abiertos: cobros.filter((x) => x.saldo > 0), hoy: panel.hoy }
}

// En pantalla la fecha es DD-MM-AAAA; la API usa AAAA-MM-DD. La inversión sirve en ambos sentidos.
const alReves = (fecha: string) => fecha.split('-').reverse().join('-')
const conGuiones = (texto: string) => {
  const d = texto.replace(/\D/g, '').slice(0, 8)
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('-')
}

export function Pago({ cobroId }: { cobroId: string }) {
  const carga = useCarga(leerTodo)
  const { ir } = useEntorno()
  const [traspaso, setTraspaso] = useState<Leido & { cobroId: string }>()
  return (
    <Pagina carga={carga} encabezado={<View><Titulo>Registrar pago</Titulo><Ayuda>{GUIA.pago}</Ayuda></View>}>
      {({ abiertos, hoy }) => {
        if (!abiertos.length) return <Vacio titulo="No quedan cobros por pagar" texto="Todos los arriendos del período están al día." />
        const cobro = abiertos.find((x) => x.id === cobroId)
        return (
          <>
            <Selector
              etiqueta="Arrendatario"
              vacio="Elige quién pagó"
              valor={cobro?.id}
              opciones={abiertos.map((x) => ({ id: x.id, texto: opcionCobro(x) }))}
              alElegir={(id) => ir('pago', id)}
            />
            {cobro ? (
              <Formulario
                key={cobro.id}
                cobro={cobro}
                abiertos={abiertos}
                hoy={hoy}
                leido={traspaso?.cobroId === cobro.id ? traspaso : undefined}
                alTraspasar={(id, leido) => {
                  setTraspaso({ ...leido, cobroId: id })
                  ir('pago', id)
                }}
              />
            ) : <Ayuda>Elige un arrendatario para ver el detalle de su cobro.</Ayuda>}
          </>
        )
      }}
    </Pagina>
  )
}

type Lectura = { estado: 'leyendo' | 'lista' | 'error'; texto: string; foto?: string }

function Formulario({ cobro, abiertos, hoy, leido, alTraspasar }: {
  cobro: Cobro
  abiertos: Cobro[]
  hoy: string
  leido?: Leido
  alTraspasar: (cobroId: string, leido: Leido) => void
}) {
  const { actualizar, avisar, ir } = useEntorno()
  const [monto, setMonto] = useState(pesos(cobro.saldo))
  const [fecha, setFecha] = useState(alReves(hoy))
  const [medio, setMedio] = useState<Medio>('transferencia')
  const [nota, setNota] = useState('')
  const [lectura, setLectura] = useState<Lectura>()
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const valor = soloDigitos(monto)
  const falta = cobro.saldo - valor
  const iso = alReves(fecha)
  const minima = primeraFechaPago(cobro.vence)
  const fechaValida = esFecha(iso) && iso <= hoy && iso >= minima
  const [comprobante, setComprobante] = useState<Leido>()
  const ajeno = comprobante && revisarPagador(comprobante.datos.pagador, comprobante.datos.monto, cobro, abiertos)
  const leyendo = lectura?.estado === 'leyendo'

  const usar = (k: Comprobante, foto: string) => {
    setComprobante(k.es_comprobante ? { datos: k, foto } : undefined)
    if (!k.es_comprobante) {
      setLectura({ estado: 'error', foto, texto: 'La imagen no parece un comprobante de pago. Prueba con otra o completa los datos a mano.' })
      return
    }
    if (k.monto) setMonto(pesos(k.monto))
    if (k.fecha) setFecha(alReves(k.fecha))
    if (k.medio) setMedio(k.medio)
    if (k.numero_operacion) setNota(`Operación ${k.numero_operacion}`)
    const faltan = [!k.monto && 'monto', !k.fecha && 'fecha', !k.medio && 'medio de pago'].filter(Boolean)
    setLectura({
      estado: 'lista',
      foto,
      texto: [
        k.pagador ? `Leímos el pago de ${k.pagador}.` : 'Leímos el comprobante.',
        faltan.length ? `No se ve: ${faltan.join(', ')}. Complétalo a mano.` : '',
        'Revisa los datos antes de guardar.',
      ].filter(Boolean).join(' '),
    })
  }

  // Al cambiar de cobro, el comprobante ya leído llega con el formulario nuevo.
  useEffect(() => {
    if (leido) usar(leido.datos, leido.foto)
  }, [])

  const leer = async (uri: string, ancho?: number, alto?: number) => {
    setComprobante(undefined)
    setLectura({ estado: 'leyendo', texto: 'Leyendo el comprobante…', foto: uri })
    try {
      // 1.600 px bastan para leer el texto y suben rápido con datos móviles.
      const imagen = ImageManipulator.manipulate(uri)
      if (ancho && alto && Math.max(ancho, alto) > 1600) imagen.resize(ancho > alto ? { width: 1600 } : { height: 1600 })
      const lista = await (await imagen.renderAsync()).saveAsync({ compress: 0.85, format: SaveFormat.JPEG })
      const cuerpo = new FormData()
      cuerpo.append('imagen', new File(lista.uri) as unknown as Blob) // El fetch de Expo no acepta { uri, name, type }.
      usar(await api.leerComprobante(cuerpo), uri)
    } catch (x) {
      setLectura({ estado: 'error', texto: (x as Error).message, foto: uri })
    }
  }

  const elegir = async (camara: boolean) => {
    if (camara && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      setLectura({ estado: 'error', texto: 'La app no tiene permiso para usar la cámara. Actívalo en los ajustes del teléfono o elige una imagen.' })
      return
    }
    const r = await (camara ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({ mediaTypes: ['images'] })
    if (!r.canceled) await leer(r.assets[0].uri, r.assets[0].width, r.assets[0].height)
  }

  const guardar = async () => {
    setGuardando(true)
    setError('')
    try {
      const k = await api.pagar({ cobro_id: cobro.id, monto: valor, fecha: iso, medio, nota })
      avisar(k.saldo ? `Pago parcial guardado. Quedan ${pesos(k.saldo)}.` : `Pago guardado. ${k.arrendatario} quedó al día.`)
      actualizar()
      ir('inicio')
    } catch (x) {
      setError((x as Error).message)
      setGuardando(false)
    }
  }

  return (
    <>
      <Tarjeta>
        <Ayuda>{cobro.direccion} · vence el {fechaCorta(cobro.vence)}</Ayuda>
        <Fila k={`Arriendo de ${nombreMes(cobro.mes)}`} v={pesos(cobro.arriendo)} />
        {cobro.gastos_comunes > 0 && <Fila k="Gastos comunes" v={pesos(cobro.gastos_comunes)} />}
        {cobro.multa > 0 && <Fila k="Multa" v={pesos(cobro.multa)} />}
        {cobro.pagado > 0 && <Fila k="Ya pagado" v={`−${pesos(cobro.pagado)}`} />}
        <Fila fuerte k="Saldo por pagar" v={pesos(cobro.saldo)} />
      </Tarjeta>
      <T peso={600} tam={13}>Comprobante</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Boton chico tipo="secundario" icono="camara" texto="Tomar foto" inactivo={leyendo} alTocar={() => elegir(true)} />
        <Boton chico tipo="secundario" icono="documento" texto="Elegir imagen" inactivo={leyendo} alTocar={() => elegir(false)} />
      </View>
      {lectura ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: lectura.estado === 'error' ? c.alertaSuave : lectura.estado === 'lista' ? c.primarioSuave : '#E9EFED' }}
        >
          {lectura.foto && <Image source={{ uri: lectura.foto }} style={{ width: 52, height: 64, borderRadius: 8 }} accessibilityLabel="Comprobante adjunto" />}
          <T tam={14} style={{ flex: 1 }}>{lectura.texto}</T>
        </View>
      ) : (
        <Boton chico tipo="secundario" texto="Probar con un comprobante de ejemplo" alTocar={() => leer(`${SERVIDOR}/comprobante-ejemplo.png`)} />
      )}
      {ajeno && (
        <View accessibilityLiveRegion="assertive" style={{ gap: 10, padding: 12, borderRadius: 12, backgroundColor: c.alertaSuave }}>
          <T tam={14} color="#7C2D12">
            {`El comprobante es de ${ajeno.pagador}, pero elegiste a ${cobro.arrendatario}.${ajeno.sugerido ? '' : ' Guárdalo solo si pagó por esa persona.'}`}
          </T>
          {ajeno.sugerido && <Boton chico texto={`Cambiar a ${ajeno.sugerido.arrendatario}`} alTocar={() => alTraspasar(ajeno.sugerido!.id, comprobante)} />}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Campo etiqueta="Monto recibido" keyboardType="number-pad" value={monto} onChangeText={(t) => setMonto(/\d/.test(t) ? pesos(soloDigitos(t)) : '')} />
        <Campo etiqueta="Fecha de pago" keyboardType="number-pad" placeholder="DD-MM-AAAA" value={fecha} onChangeText={(t) => setFecha(conGuiones(t))} />
      </View>
      {!fechaValida && <Falla>Escribe una fecha entre el {alReves(minima)} y el {alReves(hoy)}.</Falla>}
      <T peso={600} tam={13}>Medio de pago</T>
      <View style={e.rejilla}>
        {MEDIOS.map(([k, nombre]) => <Opcion key={k} texto={nombre} activa={k === medio} alTocar={() => setMedio(k)} />)}
      </View>
      <Campo etiqueta="Nota (opcional)" maxLength={300} value={nota} onChangeText={setNota} placeholder="Ej.: transfirió su pareja" />
      {falta > 0 && valor > 0 && <Ayuda>Quedará como pago parcial, con {pesos(falta)} pendientes.</Ayuda>}
      {falta < 0 && <Falla>El monto supera el saldo en {pesos(-falta)}. Corrígelo para guardar.</Falla>}
      {!!error && <Falla>{error}</Falla>}
      <Boton texto={guardando ? 'Guardando…' : 'Guardar pago'} inactivo={guardando || valor <= 0 || falta < 0 || !fechaValida} alTocar={guardar} />
    </>
  )
}
