import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister'
import { AuthProvider } from './context/AuthContext'
import { ProfileProvider } from './context/ProfileContext'
import { ThemeProvider } from './context/ThemeContext'
import { WorldProvider } from './context/WorldContext'
import { PostHogProvider } from '@posthog/react'
import './index.css'
import App from './App.tsx'

import { remoteConfigService } from './services/remoteConfig'

// Initialize Sentry for error tracking
import './sentry'

// Initialize Firebase Remote Config asynchronously
remoteConfigService.init().catch(console.warn)

import { ErrorBoundary } from './components/ErrorBoundary'
import { isMobile } from '@/utils/device'

const posthogApiKey = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN || ''
const posthogHost = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com'

const posthogOptions = {
  api_host: posthogHost,
  autocapture: true,
  capture_pageview: true,
  disable_session_recording: false,
}

// Create a client for React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,   // We manage this manually with usePageFocus
      refetchOnMount: false,          // Don't refetch when navigating between routes if data is fresh
      retry: 1,
      staleTime: 5 * 60 * 1000,      // 5 minutes — data is "fresh" for 5 min (no refetch)
      gcTime: 4 * 60 * 60 * 1000,   // 4 hours — localStorage cache (was 24h, reduced to avoid bloat)
    },
  },
})

// En iOS desactivamos la persistencia en localStorage para evitar bloqueos del hilo principal
// (Safari/WebKit congela la pestaña con escrituras sync grandes). El cache sigue en memoria.
const noopStorage: Storage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  key: () => null,
  length: 0,
}
// En móviles desactivamos la escritura sync al storage.
// En PWA/web puede causar bloqueos al volver desde background/otras apps.
const persister = isMobile()
  ? createSyncStoragePersister({ storage: noopStorage, key: 'CONTROLAT_OFFLINE_CACHE' })
  : createSyncStoragePersister({
      storage: window.localStorage,
      key: 'CONTROLAT_OFFLINE_CACHE',
    })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PostHogProvider apiKey={posthogApiKey} options={posthogOptions}>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{ persister }}
          onSuccess={() => console.log('📦 App hydratada desde cache offline')}
        >
          <BrowserRouter>
            <AuthProvider>
              <ProfileProvider>
                <WorldProvider>
                  <ThemeProvider>
                    <App />
                  </ThemeProvider>
                </WorldProvider>
              </ProfileProvider>
            </AuthProvider>
          </BrowserRouter>
        </PersistQueryClientProvider>
      </PostHogProvider>
    </ErrorBoundary>
  </StrictMode>,
)

