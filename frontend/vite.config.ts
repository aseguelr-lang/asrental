import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'ASRental',
        short_name: 'ASRental',
        description: 'Arriendos al día, con un asistente que cita tus contratos.',
        lang: 'es-CL',
        start_url: '/',
        display: 'standalone',
        theme_color: '#0E7C66',
        background_color: '#F3F6F5',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/docs/],
        // Sin conexión se ven los últimos datos leídos. Lo que escribe o usa el modelo nunca se guarda.
        runtimeCaching: [
          {
            urlPattern: /\/api\/(panel|propiedades|cobros|cobranza|documentos)/,
            handler: 'NetworkFirst',
            options: { cacheName: 'datos', networkTimeoutSeconds: 8, expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
  server: { proxy: { '/api': 'http://localhost:8000' }, fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'] },
})
