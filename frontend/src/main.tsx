import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { colores } from '../../compartido/tokens'
import { App } from './App'
import './estilos.css'

for (const [nombre, valor] of Object.entries(colores)) {
  document.documentElement.style.setProperty('--' + nombre.replace(/[A-Z]/g, (l) => '-' + l.toLowerCase()), valor)
}
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
