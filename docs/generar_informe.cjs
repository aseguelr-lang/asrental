// Genera docs/informe.pdf desde docs/informe.html. Requiere Playwright: node docs/generar_informe.cjs
const { chromium } = require('playwright')
const path = require('node:path')

;(async () => {
  const navegador = await chromium.launch()
  const pagina = await navegador.newPage()
  await pagina.goto('file://' + path.join(__dirname, 'informe.html'))
  await pagina.pdf({ path: path.join(__dirname, 'informe.pdf'), preferCSSPageSize: true, printBackground: true })
  await navegador.close()
})()
