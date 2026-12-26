/** Colores de docs/identidad.md. Única fuente para la web y la app móvil. */
export const colores = {
  primario: '#0E7C66',
  primarioOscuro: '#0A5C4C',
  primarioSuave: '#E5F4EF',
  tinta: '#10231F',
  tintaSuave: '#52645F',
  fondo: '#F3F6F5',
  superficie: '#FFFFFF',
  linea: '#DDE5E2',
  borde: '#C7D3CF',
  alerta: '#9A3412',
  alertaSuave: '#FFF4ED',
  parcial: '#713B12',
  parcialSuave: '#FEF7C3',
  avance: '#5FD3B4',
} as const

export const ESTADO_COLOR = {
  pagado: [colores.primarioSuave, colores.primarioOscuro],
  parcial: [colores.parcialSuave, colores.parcial],
  pendiente: ['#E9EFED', colores.tinta],
  atrasado: [colores.alertaSuave, colores.alerta],
} as const
