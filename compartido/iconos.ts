/** Trazos de 24×24 tomados del diseño. Los usan la web y la app móvil. */
export const ICONOS = {
  inicio: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  propiedad: 'M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4',
  pago: 'M3 6h18v12H3zM3 10h18M7 15h4',
  cobranza: 'M12 8v5M12 16.5v.1M10.3 3.9 2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  chat: 'M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z',
  editar: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  enviar: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  calendario: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4',
  alza: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  documento: 'M5 3h10l4 4v14H5zM9 12h6M9 16h4',
  camara: 'M4 8h3l2-3h6l2 3h3v11H4zM8.5 13a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  asistente: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  cerrar: 'M6 6l12 12M18 6 6 18',
  listo: 'M5 12.5l4.5 4.5L19 7.5',
  sigue: 'M9 6l6 6-6 6',
} as const
export type NombreIcono = keyof typeof ICONOS
