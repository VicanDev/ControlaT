import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    VitePWA({
      // El flujo de seguridad anti-bucle vive en `AppUpdateContext`.
      // Usamos 'prompt' para que el plugin NO recargue automáticamente.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'pwa-icon.svg'],
      manifest: {
        name: 'ControlaT - Finanzas IA',
        short_name: 'ControlaT',
        description: 'Toma el control de tu dinero con Inteligencia Artificial.',
        theme_color: '#0f172a',
        background_color: '#020617',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Nuevo Gasto',
            short_name: 'Gasto',
            description: 'Registra un gasto rápidamente',
            url: '/?action=add_expense',
            icons: [{ src: '/icons/shortcuts/expense.png', sizes: '192x192' }]
          },
          {
            name: 'Nuevo Ingreso',
            short_name: 'Ingreso',
            description: 'Registra un ingreso rápidamente',
            url: '/?action=add_income',
            icons: [{ src: '/icons/shortcuts/income.png', sizes: '192x192' }]
          },
          {
            name: 'Hablar con IA 🎤',
            short_name: 'Voz IA',
            description: 'Dicta tu gasto o ingreso por voz',
            url: '/?action=voice_expense',
            icons: [{ src: '/icons/shortcuts/voice.png', sizes: '192x192' }]
          },
          {
            name: 'Copiado Inteligente ✨',
            short_name: 'Pegar',
            description: 'Pega un mensaje de WhatsApp o banco y extrae los datos automáticamente',
            url: '/?action=smart_paste',
            icons: [{ src: '/icons/shortcuts/paste.png', sizes: '192x192' }]
          }
        ]
      },
      workbox: {
        // PATRÓN BANCO: el nuevo SW espera (sin skipWaiting) hasta que el usuario
        // apruebe la actualización. Así nunca se interrumpe la sesión activa.
        // El usuario ve un banner discreto y elige cuándo actualizar.
        importScripts: ['https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js'],
        runtimeCaching: [
          // Portadas del blog: NetworkFirst para no quedarse con un 404/HTML viejo en caché (CacheFirst de imágenes).
          {
            urlPattern: ({ request, url }) =>
              request.destination === 'image' && url.pathname.startsWith('/blog/covers/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'blog-covers',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'document',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'html-cache',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 32,
                maxAgeSeconds: 5 * 60, // HTML del shell: no retener “para siempre”
              },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
              }
            }
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Core React
          vendor: ['react', 'react-dom', 'react-router-dom'],
          // Utilities
          utils: ['date-fns', 'lucide-react'],
          // Database client (used on all authenticated pages)
          supabase: ['@supabase/supabase-js'],
          // Caching layer
          query: ['@tanstack/react-query'],
          // Note: recharts removed from manual chunks to allow automatic code splitting
          // It will be loaded on-demand when chart components are rendered
        }
      }
    }
  },
  server: {
    port: 4321,
    strictPort: false, // If 4321 is taken, try next one
    watch: {
      ignored: ['**/app/**', '**/build/**', '**/.gradle/**', '**/.kotlin/**'],
    },
  },
})
