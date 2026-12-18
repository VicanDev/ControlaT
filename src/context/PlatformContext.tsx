/**
 * =====================================================
 * CONTROLAT - PLATFORM CONTEXT
 * Centraliza la visibilidad de elementos 'prohibidos' en Play Store.
 * =====================================================
 */

import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react'
import { getPlatform, canShowUpgradeUI, type PlatformEnv } from '../config/platform'
import { isPwaOrTwaClient } from '../utils/isPwaOrTwaClient'

interface PlatformContextType {
    platform: PlatformEnv
    isPlayStore: boolean
    /** true = podemos mostrar candados, precios, botones de suscripción (p. ej. web) */
    canShowUpgradeUI: boolean
    /**
     * true cuando estamos en TWA/PWA instalada — sin candados, sin precios, sin upsell.
     */
    hidePremiumLockUi: boolean
    /** Re-evalua la detección de plataforma (útil tras un override) */
    reEvaluatePlatform: () => void
}

const PlatformContext = createContext<PlatformContextType | undefined>(undefined)

export function PlatformProvider({ children }: { children: React.ReactNode }) {
    // Estado inicial estable
    const [platform, setPlatform] = useState<PlatformEnv>(() => getPlatform())
    const [isAppLikeClient, setIsAppLikeClient] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false
        return isPwaOrTwaClient()
    })

    const reEvaluatePlatform = useCallback(() => {
        const next = getPlatform()
        const nextAppLike = typeof window !== 'undefined' ? isPwaOrTwaClient() : false
        setPlatform(prev => {
            if (prev !== next) return next
            return prev
        })
        setIsAppLikeClient(nextAppLike)
    }, [])

    useEffect(() => {
        // Re-evaluación al montar
        reEvaluatePlatform()

        // Listener de cambios de modo de pantalla (Standalone/Fullscreen)
        const modes = ['standalone', 'fullscreen'] as const
        const mqs = modes.map(m => window.matchMedia(`(display-mode: ${m})`))
        
        mqs.forEach(mq => {
            try { mq.addEventListener('change', reEvaluatePlatform) }
            catch { mq.addListener(reEvaluatePlatform) }
        })

        // Un solo timer de seguridad (en vez de dos) para señales móviles tardías
        const safetyTimer = setTimeout(reEvaluatePlatform, 1500)

        return () => {
            clearTimeout(safetyTimer)
            mqs.forEach(mq => {
                try { mq.removeEventListener('change', reEvaluatePlatform) }
                catch { mq.removeListener(reEvaluatePlatform) }
            })
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reEvaluatePlatform])  // ← NO incluir `platform`: causaría un re-render loop

    const value = useMemo<PlatformContextType>(() => {
        // Blindaje de compliance:
        // si estamos en cliente app-like (TWA/PWA instalada), ocultamos UI premium en Free
        // incluso si alguna heurística de `platform` fallara puntualmente.
        const hidePremium = platform === 'PLAY_STORE' || isAppLikeClient
        const upgrade = !hidePremium && canShowUpgradeUI(platform)
        return {
            platform,
            isPlayStore: platform === 'PLAY_STORE',
            canShowUpgradeUI: upgrade,
            hidePremiumLockUi: hidePremium,
            reEvaluatePlatform,
        }
    }, [platform, isAppLikeClient, reEvaluatePlatform])

    return (
        <PlatformContext.Provider value={value}>
            {children}
        </PlatformContext.Provider>
    )
}

export function usePlatform() {
    const ctx = useContext(PlatformContext)
    if (!ctx) {
        throw new Error('usePlatform must be used within PlatformProvider')
    }
    return ctx
}
