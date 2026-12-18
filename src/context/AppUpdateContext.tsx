import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

interface AppUpdateContextValue {
    hasPendingUpdate: boolean
    isApplyingUpdate: boolean
    applyPendingUpdate: () => Promise<boolean>
    checkForUpdate: () => Promise<void>
}

const AppUpdateContext = createContext<AppUpdateContextValue | undefined>(undefined)

/**
 * =====================================================
 * PATRÓN BANCO — Cómo funciona BCP, Interbank, Yape:
 * =====================================================
 *
 * 1. Se descarga la nueva versión de la app en segundo plano (SW en estado "waiting").
 * 2. La app actual sigue funcionando SIN interrupciones.
 * 3. Aparece un banner discreto "Hay una nueva versión disponible".
 * 4. El usuario elige cuándo aplicarla (botón de refresh en el sidebar).
 * 5. Solo entonces ocurre UNA recarga limpia y controlada.
 *
 * Lo que SE ELIMINÓ:
 * - skipWaiting: true  → Causaba que el SW tomara control a la fuerza, disparando
 *                        el evento controllerchange repetidamente = bucle de 7+ recargas.
 * - window.location.reload() en controllerchange  → Ya no es necesario. El plugin
 *   lo maneja internamente de forma segura cuando el usuario lo aprueba.
 * - Toda la lógica de guards/cooldowns/panic-switch → Era parche sobre parche.
 *   La causa raíz era skipWaiting, no los listeners.
 */
export function AppUpdateProvider({ children }: { children: ReactNode }) {
    const [hasPendingUpdate, setHasPendingUpdate] = useState(false)
    const [isApplyingUpdate, setIsApplyingUpdate] = useState(false)
    const registrationRef = useRef<ServiceWorkerRegistration | null>(null)

    const { updateServiceWorker } = useRegisterSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
            registrationRef.current = registration ?? null
        },
        onNeedRefresh() {
            // El nuevo SW está instalado y esperando (como en los bancos).
            // Solo notificamos — nunca recargamos automáticamente.
            setHasPendingUpdate(true)
            console.log('[PWA] Nueva versión disponible. El usuario puede aplicarla cuando quiera.')
        },
        onOfflineReady() {
            console.log('[PWA] App lista para uso offline.')
        },
        onRegisterError(error) {
            console.error('[PWA] Error al registrar SW:', error)
        },
    })

    // Verificación silenciosa al volver a la app (sin reload, solo descarga en background)
    useEffect(() => {
        const onVisibility = () => {
            if (document.visibilityState !== 'visible') return
            // Solo hace una verificación de red — si hay versión nueva, dispara onNeedRefresh
            // pero NUNCA recarga la página por su cuenta.
            registrationRef.current?.update().catch(() => {})
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
    }, [])

    const value = useMemo<AppUpdateContextValue>(() => ({
        hasPendingUpdate,
        isApplyingUpdate,
        applyPendingUpdate: async () => {
            if (!hasPendingUpdate || isApplyingUpdate) return false
            try {
                setIsApplyingUpdate(true)
                // Envía SKIP_WAITING al SW en espera → él toma el control →
                // vite-plugin-pwa dispara UNA recarga limpia. Sin bucles.
                await updateServiceWorker(true)
                return true
            } catch (error) {
                console.error('[PWA] Error al aplicar update pendiente:', error)
                setIsApplyingUpdate(false)
                return false
            }
        },
        checkForUpdate: async () => {
            if (isApplyingUpdate) return
            try {
                setIsApplyingUpdate(true)
                await registrationRef.current?.update()
            } catch (error) {
                console.error('[PWA] Error al buscar update manualmente:', error)
            } finally {
                setIsApplyingUpdate(false)
            }
        }
    }), [hasPendingUpdate, isApplyingUpdate, updateServiceWorker])

    return (
        <AppUpdateContext.Provider value={value}>
            {children}
        </AppUpdateContext.Provider>
    )
}

export function useAppUpdate() {
    const context = useContext(AppUpdateContext)
    if (!context) {
        throw new Error('useAppUpdate debe usarse dentro de AppUpdateProvider')
    }
    return context
}
