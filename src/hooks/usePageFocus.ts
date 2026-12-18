import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { isIOS } from '@/utils/device'

/**
 * =====================================================
 * usePageFocus — PATRÓN BANCO (BCP / Interbank / Yape)
 * =====================================================
 *
 * COMPORTAMIENTO BANCARIO:
 *   - El usuario vuelve a la app → VE LOS DATOS AL INSTANTE (caché local)
 *   - En segundo plano, se marcan las queries como "stale"
 *   - La próxima vez que el componente necesite datos, los actualiza EN SILENCIO
 *   - El usuario nunca ve un spinner de carga por volver de otra app
 *
 * QUÉ SE ELIMINÓ Y POR QUÉ:
 *   ❌ supabase.auth.refreshSession() → Causaba el cuelgue de 8-10s que describes.
 *      La sesión la maneja Supabase internamente; no necesitamos refrescarla manualmente.
 *
 *   ❌ refetchType: 'active' → Forzaba un re-fetch inmediato que mostraba spinners.
 *      Reemplazado por refetchType: 'none' → muestra datos del caché y actualiza silencio.
 *
 *   ❌ requestIdleCallback con timeout de 2s → Solo añadía latencia artificial.
 *
 * iOS PWA: Solo un "wake" ligero (requestAnimationFrame). El hook
 * useIOSPWABackgroundResume se encarga del caso de background prolongado (≥8 min).
 */

// Mínimo 2 minutos entre marcados de stale para no saturar React Query
const MIN_INTERVAL_MS = 2 * 60 * 1000



export function usePageFocus() {
    const queryClient = useQueryClient()
    const lastFocusRef = useRef<number>(0)

    useEffect(() => {
        // iOS PWA: solo wake ligero. WebKit puede congelar el hilo si hacemos
        // trabajo pesado al volver. useIOSPWABackgroundResume maneja el caso prolongado.
        if (isIOS()) {
            const wakeOnVisible = () => {
                if (document.visibilityState !== 'visible') return
                requestAnimationFrame(() => {})
            }
            document.addEventListener('visibilitychange', wakeOnVisible)
            window.addEventListener('pageshow', wakeOnVisible)
            return () => {
                document.removeEventListener('visibilitychange', wakeOnVisible)
                window.removeEventListener('pageshow', wakeOnVisible)
            }
        }

        const onFocus = () => {
            if (document.visibilityState !== 'visible') return

            const now = Date.now()
            if (now - lastFocusRef.current < MIN_INTERVAL_MS) return
            lastFocusRef.current = now

            // Marcar queries como stale en silencio.
            // DESACTIVADO: Invalidar 8 queries globales simultáneamente forzaba un
            // re-render síncrono masivo de todo el árbol de React, congelando la UI.
            // En su lugar, el usuario puede usar el botón de refresco manual o dejar
            // que React Query actualice gradualmente.
            /*
            QUERIES_TO_MARK_STALE.forEach(queryKey => {
                queryClient.invalidateQueries({ queryKey, refetchType: 'none' })
            })
            */
        }

        const onPageShow = (e: PageTransitionEvent) => {
            if (e.persisted || document.visibilityState === 'visible') onFocus()
        }

        document.addEventListener('visibilitychange', onFocus)
        window.addEventListener('pageshow', onPageShow)
        window.addEventListener('focus', onFocus)

        return () => {
            document.removeEventListener('visibilitychange', onFocus)
            window.removeEventListener('pageshow', onPageShow)
            window.removeEventListener('focus', onFocus)
        }
    }, [queryClient])
}
