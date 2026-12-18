import { useEffect, useRef } from 'react'
import { isIOS } from '@/utils/device'

/**
 * iOS PWA: WebKit bug (211018) — al volver de otra app o tras bloquear la pantalla,
 * la página puede quedar congelada hasta un refresh manual.
 *
 * Solución: si la PWA estuvo en segundo plano al menos MIN_HIDDEN_MS, recargamos
 * al volver (equivale a pulsar refresh sin que el usuario lo haga).
 *
 * No aplica a Android (TWA / Chrome) ni a escritorio.
 *
 * Umbrales:
 *   MIN_HIDDEN_MS_BEFORE_RELOAD — mínimo tiempo en background para justificar un reload.
 *     2.5s era demasiado bajo (una llamada entrante ya supera ese umbral). 8 minutos
 *     es un tiempo razonable donde el estado del app puede estar obsoleto.
 *   RELOAD_GUARD_KEY / RELOAD_GUARD_MS — sessionStorage para garantizar que no haya
 *     más de un reload cada 3 minutos, cortando cualquier bucle posible.
 */
const MIN_HIDDEN_MS_BEFORE_RELOAD = 8 * 60 * 1000   // 8 minutos
const RELOAD_GUARD_KEY = 'controlat_ios_resume_reload'
const RELOAD_GUARD_MS  = 3 * 60 * 1000              // 3 minutos entre reloads

export function useIOSPWABackgroundResume() {
    const hiddenAtRef = useRef<number | null>(null)

    useEffect(() => {
        if (!isIOS()) return

        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                hiddenAtRef.current = Date.now()
                return
            }
            if (document.visibilityState !== 'visible') return

            const hiddenAt = hiddenAtRef.current
            hiddenAtRef.current = null
            if (hiddenAt == null) return

            const elapsed = Date.now() - hiddenAt
            if (elapsed < MIN_HIDDEN_MS_BEFORE_RELOAD) return

            // Guard antiloop: no recargar si ya hubo un reload reciente
            try {
                const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0')
                if (Date.now() - lastReload < RELOAD_GUARD_MS) return
                sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
            } catch {
                /* sessionStorage no disponible — continuar igual */
            }

            window.location.reload()
        }

        document.addEventListener('visibilitychange', onVisibilityChange)
        return () => document.removeEventListener('visibilitychange', onVisibilityChange)
    }, [])
}
