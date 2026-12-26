import { useState } from 'react'
import { View } from 'react-native'
import { fechaCorta, GESTIONES, nombreGestion, nombreMes, ordenar, pesos, plural } from '../../../compartido/formato'
import { GUIA } from '../../../compartido/textos'
import type { Cobro, TipoGestion } from '../../../compartido/tipos'
import { colores as c } from '../../../compartido/tokens'
import { api, useCarga, useEntorno } from '../estado'
import { Ayuda, Boton, Campo, e, Estado, Falla, Hoja, Opcion, Pagina, Subtitulo, T, Tarjeta, Titulo, Vacio } from '../piezas'

/** Lo escrito se conserva si la hoja se cierra sin guardar. */
const borradores = new Map<string, string>()

export function Cobranza() {
  const carga = useCarga(api.cobranza)
  const { ir, preguntar } = useEntorno()
  const [abierto, setAbierto] = useState<{ cobro: Cobro; tipo: 'recordar' | 'gestion' }>()
  const [orden, setOrden] = useState<'atraso' | 'monto'>('atraso')
  const cerrar = () => setAbierto(undefined)
  return (
    <>
      <Pagina carga={carga} encabezado={<View><Titulo>Cobranza</Titulo><Ayuda>{GUIA.cobranza}</Ayuda></View>}>
        {({ total, morosos }) =>
          morosos.length === 0 ? (
            <Vacio imagen="cobranza-vacia.jpg" titulo="Nadie está atrasado" texto="Cuando un cobro venza sin pagarse, aparecerá aquí.">
              <Boton texto="Volver al inicio" alTocar={() => ir('inicio')} />
            </Vacio>
          ) : (
            <>
              <View style={[e.tarjeta, { backgroundColor: c.alertaSuave }]}>
                <View style={[e.entre, { alignItems: 'center' }]}>
                  <T tam={14} color="#7C2D12">Deuda total · {plural(morosos.length, 'cobro', 'cobros')}</T>
                  <T peso={700} tam={22} color="#7C2D12">{pesos(total)}</T>
                </View>
                <Boton tipo="alerta" icono="asistente" texto="Pedir prioridades" alTocar={() => preguntar('¿A quién debería cobrarle primero y por qué?')} />
              </View>
              <Subtitulo>Ordenar por</Subtitulo>
              <View style={e.rejilla}>
                <Opcion texto="Días de atraso" activa={orden === 'atraso'} alTocar={() => setOrden('atraso')} />
                <Opcion texto="Monto" activa={orden === 'monto'} alTocar={() => setOrden('monto')} />
              </View>
              {ordenar(morosos, orden).map((x) => (
                <Tarjeta key={x.id}>
                  <View style={e.entre}>
                    <View style={{ flex: 1 }}>
                      <T peso={600}>{x.arrendatario}</T>
                      <Ayuda>{x.direccion} · {nombreMes(x.mes)}{x.multa > 0 ? ' · incluye multa' : ''}</Ayuda>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}><T peso={700}>{pesos(x.saldo)}</T><Estado cobro={x} /></View>
                  </View>
                  <Ayuda>
                    {x.gestiones[0]
                      ? `Última gestión: ${nombreGestion(x.gestiones[0].tipo)}, ${fechaCorta(x.gestiones[0].fecha)}. ${x.gestiones[0].detalle}`
                      : 'Sin gestiones registradas.'}
                  </Ayuda>
                  <Boton icono="chat" texto="Dejar recordatorio" alTocar={() => setAbierto({ cobro: x, tipo: 'recordar' })} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Boton chico tipo="secundario" texto="Anotar gestión" alTocar={() => setAbierto({ cobro: x, tipo: 'gestion' })} />
                    <Boton chico tipo="secundario" texto="Registrar pago" alTocar={() => ir('pago', x.id)} />
                  </View>
                </Tarjeta>
              ))}
            </>
          )
        }
      </Pagina>
      <Hoja titulo={abierto ? `${abierto.tipo === 'recordar' ? 'Recordar a' : 'Gestión con'} ${abierto.cobro.arrendatario}` : ''} abierta={!!abierto} alCerrar={cerrar}>
        {abierto && <Registro {...abierto} alCerrar={cerrar} />}
      </Hoja>
    </>
  )
}

function Registro({ cobro, tipo, alCerrar }: { cobro: Cobro; tipo: 'recordar' | 'gestion'; alCerrar: () => void }) {
  const recordar = tipo === 'recordar'
  const { actualizar, avisar } = useEntorno()
  const [clase, setClase] = useState<TipoGestion>(recordar ? 'whatsapp' : 'llamada')
  const clave = cobro.id + tipo
  const [texto, setTexto] = useState(borradores.get(clave) ?? '')
  const escribir = (t: string) => {
    borradores.set(clave, t)
    setTexto(t)
  }
  const [ocupado, setOcupado] = useState<'redactando' | 'guardando'>()
  const [error, setError] = useState('')

  const redactar = async () => {
    setOcupado('redactando')
    setError('')
    try {
      escribir((await api.borrador(cobro.id)).mensaje)
    } catch (x) {
      setError((x as Error).message)
    } finally {
      setOcupado(undefined)
    }
  }
  const guardar = async () => {
    setOcupado('guardando')
    setError('')
    try {
      await api.gestionar({ cobro_id: cobro.id, tipo: clase, detalle: texto.trim() })
      borradores.delete(clave)
      actualizar()
      avisar(recordar ? 'Recordatorio registrado.' : 'Gestión registrada.')
      alCerrar()
    } catch (x) {
      setError((x as Error).message)
      setOcupado(undefined)
    }
  }
  return (
    <>
      <Ayuda>Debe {pesos(cobro.saldo)} desde el {fechaCorta(cobro.vence)}.</Ayuda>
      {recordar ? (
        <Boton tipo="secundario" icono="asistente" inactivo={!!ocupado} texto={ocupado === 'redactando' ? 'Redactando…' : texto ? 'Redactar de nuevo' : 'Redactar con IA'} alTocar={redactar} />
      ) : (
        <View style={e.rejilla}>
          {GESTIONES.filter(([k]) => k !== 'whatsapp').map(([k, nombre]) => <Opcion key={k} texto={nombre} activa={k === clase} alTocar={() => setClase(k)} />)}
        </View>
      )}
      <Campo
        etiqueta={recordar ? 'Mensaje' : 'Qué se acordó'}
        multiline
        maxLength={600}
        value={texto}
        onChangeText={escribir}
        placeholder={recordar ? 'Escríbelo o pide un borrador' : 'Ej.: promete pagar el viernes'}
        style={{ minHeight: 120, textAlignVertical: 'top', paddingTop: 12 }}
      />
      {!!error && <Falla>{error}</Falla>}
      {recordar && <Ayuda>En esta demo el recordatorio queda registrado, pero no se envía por WhatsApp.</Ayuda>}
      <Boton
        texto={ocupado === 'guardando' ? 'Guardando…' : recordar ? 'Registrar recordatorio' : 'Guardar gestión'}
        inactivo={!!ocupado || texto.trim().length < 3}
        alTocar={guardar}
      />
    </>
  )
}
