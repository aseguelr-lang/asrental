import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { nombreMes, pesos, plural } from '../../../compartido/formato'
import { TAREAS } from '../../../compartido/textos'
import { colores as c } from '../../../compartido/tokens'
import { api, useCarga, useEntorno } from '../estado'
import { Ayuda, Boton, e, Icono, Pagina, Subtitulo, T, Tarjeta } from '../piezas'

export function Inicio() {
  const carga = useCarga(api.panel)
  const { actualizar, avisar, ir, preguntar } = useEntorno()
  const [ocupado, setOcupado] = useState(false)
  const reiniciar = async () => {
    setOcupado(true)
    try {
      await api.reiniciar()
      actualizar()
      avisar('La demo volvió a sus datos iniciales.')
    } catch (x) {
      avisar((x as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <Pagina
      carga={carga}
      encabezado={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.primario, alignItems: 'center', justifyContent: 'center' }}>
            <Icono de="propiedad" color={c.superficie} />
          </View>
          <View><Ayuda>ASRental · Corredor</Ayuda><T peso={700} tam={19}>Hola, Andrés</T></View>
        </View>
      }
    >
      {(p) => {
        const avance = p.esperado ? Math.round((p.recaudado / p.esperado) * 100) : 0
        const alertas = [
          ...p.alertas.contratos_por_vencer.map((a) => ({ ...a, clave: 'v' + a.propiedad_id, texto: `Contrato vence en ${a.dias} días`, urgente: true })),
          ...p.alertas.reajustes.map((a) => ({ ...a, clave: 'r' + a.propiedad_id, texto: `Reajuste IPC en ${a.dias} días`, urgente: false })),
        ]
        return (
          <>
            <View style={{ backgroundColor: c.tinta, borderRadius: 22, padding: 20, gap: 12 }}>
              <T tam={13} color="#B9CCC6">Recaudación de {nombreMes(p.mes)}</T>
              <T tam={14} color="#B9CCC6"><T peso={700} tam={30} color={c.superficie}>{pesos(p.recaudado)}</T> de {pesos(p.esperado)}</T>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: '#2C4540' }}>
                <View style={{ width: `${avance}%`, height: 8, borderRadius: 4, backgroundColor: c.avance }} />
              </View>
              <T tam={13} color="#B9CCC6">{avance}% recaudado</T>
            </View>
            <Subtitulo>¿Qué necesitas hacer?</Subtitulo>
            <View style={e.rejilla}>
              {TAREAS.map((t) => {
                const { destino } = t
                return (
                  <Pressable
                    key={destino}
                    accessibilityRole="button"
                    onPress={() => (destino === 'asistente' ? preguntar() : ir(destino))}
                    style={{ flexBasis: '47%', flexGrow: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1.5, borderColor: c.primario, borderRadius: 14, backgroundColor: c.superficie }}
                  >
                    <Icono de={t.icono} color={c.primario} />
                    <T peso={600} tam={14} color={c.primarioOscuro} style={{ flex: 1 }}>{t.texto}</T>
                  </Pressable>
                )
              })}
            </View>
            <View style={e.rejilla}>
              <Cuadro titulo="Pendiente" valor={pesos(p.pendiente.monto)} detalle={`${plural(p.pendiente.cantidad, 'cobro', 'cobros')} al día`} alTocar={() => ir('pago')} />
              <Cuadro titulo="Atrasado" valor={pesos(p.atrasado.monto)} detalle={plural(p.atrasado.cantidad, 'arrendatario', 'arrendatarios')} alerta={p.atrasado.cantidad > 0} alTocar={() => ir('cobranza')} />
              <Cuadro titulo="Comisión del mes" valor={pesos(p.comision)} detalle="8% del arriendo cobrado" />
              <Cuadro titulo="Ocupación" valor={`${p.ocupacion.arrendadas} de ${p.ocupacion.total}`} detalle={plural(p.ocupacion.total - p.ocupacion.arrendadas, 'desocupada', 'desocupadas')} alTocar={() => ir('propiedad')} />
            </View>
            <Subtitulo>Alertas</Subtitulo>
            <Tarjeta>
              {alertas.length === 0 && <T>No hay contratos por vencer ni reajustes cercanos.</T>}
              {alertas.map((a) => (
                <Pressable key={a.clave} accessibilityRole="button" onPress={() => ir('propiedad', a.propiedad_id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: a.urgente ? c.alertaSuave : c.primarioSuave }}>
                    <Icono de={a.urgente ? 'calendario' : 'alza'} lado={20} color={a.urgente ? c.alerta : c.primario} />
                  </View>
                  <View style={{ flex: 1 }}><T peso={600} tam={14}>{a.texto}</T><Ayuda>{a.direccion}</Ayuda></View>
                  <Icono de="sigue" lado={18} />
                </Pressable>
              ))}
            </Tarjeta>
            <Ayuda>Demo con datos sintéticos, fija en el 9 de diciembre de 2026.</Ayuda>
            <Boton tipo="secundario" texto={ocupado ? 'Reiniciando…' : 'Reiniciar demo'} inactivo={ocupado} alTocar={reiniciar} />
          </>
        )
      }}
    </Pagina>
  )
}

function Cuadro({ titulo, valor, detalle, alerta, alTocar }: {
  titulo: string
  valor: string
  detalle: string
  alerta?: boolean
  alTocar?: () => void
}) {
  const suave = alerta ? c.alerta : c.tintaSuave
  return (
    <Pressable
      disabled={!alTocar}
      accessibilityRole={alTocar ? 'button' : undefined}
      onPress={alTocar}
      style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: alerta ? c.alertaSuave : c.superficie, borderRadius: 16, padding: 14, gap: 2 }}
    >
      <T tam={13} color={suave}>{titulo}</T>
      <T peso={700} tam={18} color={alerta ? c.alerta : c.tinta}>{valor}</T>
      <T tam={12} color={suave}>{detalle}</T>
    </Pressable>
  )
}
