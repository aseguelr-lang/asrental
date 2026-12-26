import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { fechaCorta, fechaLarga, iniciales, nombreGestion, nombreMedio, nombreMes, pesos } from '../../../compartido/formato'
import { GUIA } from '../../../compartido/textos'
import type { Documento, Propiedad as Ficha } from '../../../compartido/tipos'
import { colores as c } from '../../../compartido/tokens'
import { api, useCarga, useEntorno } from '../estado'
import { Ayuda, Boton, e, Estado, Fila, Hoja, Icono, Pagina, Selector, Subtitulo, T, Tarjeta, Titulo, Vacio } from '../piezas'

const SECCIONES = ['Contrato', 'Personas', 'Documentos'] as const
const POLITICAS = [
  ['04-multas-por-atraso', 'Multas por atraso'],
  ['02-reajuste-ipc', 'Reajuste por IPC'],
  ['07-garantia', 'Garantía'],
  ['08-termino-y-renovacion', 'Término y renovación'],
]

export function Propiedad({ id }: { id: string }) {
  const carga = useCarga(api.propiedades)
  const { ir } = useEntorno()
  return (
    <Pagina carga={carga}>
      {(todas) => {
        const p = todas.find((x) => x.id === id) ?? todas[0]
        return (
          <>
            <Ayuda>{GUIA.propiedad}</Ayuda>
            <Selector
              etiqueta="Elige la propiedad"
              vacio="Elige una propiedad"
              valor={p.id}
              opciones={todas.map((x) => ({ id: x.id, texto: x.direccion }))}
              alElegir={(nuevo) => ir('propiedad', nuevo)}
            />
            <Detalle p={p} />
          </>
        )
      }}
    </Pagina>
  )
}

function Detalle({ p }: { p: Ficha }) {
  const [seccion, setSeccion] = useState<(typeof SECCIONES)[number]>('Contrato')
  const { preguntar } = useEntorno()
  return (
    <>
      <View>
        <Titulo>{p.direccion}</Titulo>
        <Ayuda>{[p.comuna, `Rol ${p.rol}`, p.extras].filter(Boolean).join(' · ')}</Ayuda>
      </View>
      {p.contrato && (
        <View style={[e.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarioSuave }}>
            <Icono de="calendario" lado={20} color={c.primario} />
          </View>
          <View><Ayuda>El contrato vence el</Ayuda><T peso={700} tam={18}>{fechaLarga(p.contrato.fin)}</T></View>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, backgroundColor: '#E3EAE8' }} accessibilityRole="tablist">
        {SECCIONES.map((s) => (
          <Pressable
            key={s}
            accessibilityRole="tab"
            accessibilityState={{ selected: s === seccion }}
            onPress={() => setSeccion(s)}
            style={{ flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: s === seccion ? c.superficie : 'transparent' }}
          >
            <T tam={14} peso={s === seccion ? 700 : 400}>{s}</T>
          </Pressable>
        ))}
      </View>
      {seccion === 'Contrato' && <Contrato p={p} />}
      {seccion === 'Personas' && p.personas.map((x) => (
        <View key={x.nombre} style={[e.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.primarioSuave, alignItems: 'center', justifyContent: 'center' }}>
            <T peso={700} color={c.primarioOscuro}>{iniciales(x.nombre)}</T>
          </View>
          <View><Ayuda>{x.rol}</Ayuda><T peso={600}>{x.nombre}</T></View>
        </View>
      ))}
      {seccion === 'Documentos' && <Documentos p={p} />}
      <Boton
        tipo="secundario"
        icono="asistente"
        texto={p.contrato ? 'Preguntar por este contrato' : 'Preguntar qué falta'}
        alTocar={() => preguntar(p.contrato ? `Resume las condiciones del contrato de ${p.direccion}` : `¿Qué se necesita para arrendar ${p.direccion}?`)}
      />
    </>
  )
}

function Contrato({ p }: { p: Ficha }) {
  const { ir } = useEntorno()
  const k = p.contrato
  if (!k) return <Vacio titulo="Está desocupada" texto={`Se ofrece en ${pesos(p.arriendo)} al mes. Aún no tiene contrato ni cobros.`} />
  return (
    <>
      <Tarjeta>
        <Fila k="Arriendo mensual" v={pesos(p.arriendo)} />
        <Fila k="Día de pago" v={`${p.dia_pago} de cada mes`} />
        <Fila k="Inicio del contrato" v={fechaLarga(k.inicio)} />
        <Fila k="Vence" v={fechaLarga(k.fin)} />
        <Fila k="Aviso de término" v={`${k.aviso_dias} días antes`} />
        <Fila k="Garantía" v={pesos(k.garantia)} />
        <Fila k="Reajuste" v={k.reajuste} />
        <Fila k="Próximo reajuste" v={fechaLarga(k.proximo_reajuste)} />
      </Tarjeta>
      <Subtitulo>Cobros</Subtitulo>
      {p.cobros.length === 0 && <Tarjeta><T>No hay cobros registrados.</T></Tarjeta>}
      {p.cobros.map((x) => (
        <Tarjeta key={x.id}>
          <View style={e.entre}>
            <View><T peso={600} style={{ textTransform: 'capitalize' }}>{nombreMes(x.mes)}</T><Ayuda>Vence el {fechaCorta(x.vence)}</Ayuda></View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}><T peso={700}>{pesos(x.total)}</T><Estado cobro={x} /></View>
          </View>
          {x.pagos.map((g) => <Ayuda key={g.id}>{fechaCorta(g.fecha)} · Pago de {pesos(g.monto)}, {nombreMedio(g.medio).toLowerCase()}</Ayuda>)}
          {x.gestiones.map((g) => <Ayuda key={g.id}>{fechaCorta(g.fecha)} · {nombreGestion(g.tipo)}: {g.detalle}</Ayuda>)}
          {x.saldo > 0 && <Boton texto="Registrar pago" alTocar={() => ir('pago', x.id)} />}
        </Tarjeta>
      ))}
    </>
  )
}

function Documentos({ p }: { p: Ficha }) {
  const [doc, setDoc] = useState<Documento>()
  const { avisar } = useEntorno()
  const docs = [...(p.contrato?.documento ? [[p.contrato.documento, 'Contrato de arriendo']] : []), ...POLITICAS]
  return (
    <>
      {p.contrato && !p.contrato.documento && (
        <Tarjeta><T>El contrato de esta propiedad aún no está digitalizado. Rigen las políticas generales.</T></Tarjeta>
      )}
      <Tarjeta>
        {docs.map(([id, nombre]) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            onPress={() => api.documento(id).then(setDoc, (x: Error) => avisar(x.message))}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <Icono de="documento" lado={20} color={c.primario} />
            <T peso={600} tam={14} style={{ flex: 1 }}>{nombre}</T>
            <Icono de="sigue" lado={18} />
          </Pressable>
        ))}
      </Tarjeta>
      <Hoja titulo={doc?.titulo ?? ''} abierta={!!doc} alCerrar={() => setDoc(undefined)}>
        {doc?.secciones.map((s) => <Tarjeta key={s.id}><T peso={700}>{s.seccion}</T><T>{s.texto}</T></Tarjeta>)}
      </Hoja>
    </>
  )
}
