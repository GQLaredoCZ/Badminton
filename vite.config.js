import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    VitePWA({
      registerType: 'prompt',

      manifest: {
        name: 'Badminton',
        short_name: 'Badminton',
        description: 'Společné sobotní hraní badmintonu',
        lang: 'cs',

        start_url: '/',
        scope: '/',
        display: 'standalone',

        background_color: '#f5f7f6',
        theme_color: '#153d36',

        icons: [
          {
            src: '/pwa-192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },

      workbox: {
        navigateFallback: '/index.html'
      }
    })
  ]
})