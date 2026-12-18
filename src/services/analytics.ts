import { supabase } from './supabase'
import posthog from 'posthog-js'

/**
 * Servicio de Analytics Seguro (OWASP Compliant)
 * - Sanitización de entradas
 * - Prevención de logging de datos sensibles (PII)
 * - Integración con Supabase RPC + PostHog Product Analytics
 * - Ejecución asíncrona no bloqueante
 */

// Lista de claves prohibidas en metadata para evitar fugar PII
const BLACKLISTED_KEYS = ['password', 'token', 'secret', 'credit_card', 'cvv', 'card_number']

function sanitizeMetadata(metadata: Record<string, any>): Record<string, any> {
    const safeMetadata: Record<string, any> = {}

    try {
        Object.keys(metadata).forEach(key => {
            // 1. Filtrado de claves sensibles
            if (BLACKLISTED_KEYS.some(forbidden => key.toLowerCase().includes(forbidden))) {
                return
            }

            // 2. Truncado de strings muy largos (Prevención de DoS por payload)
            const value = metadata[key]
            if (typeof value === 'string' && value.length > 500) {
                safeMetadata[key] = value.substring(0, 500) + '...[TRUNCATED]'
            } else {
                safeMetadata[key] = value
            }
        })
    } catch (e) {
        return { error: 'metadata_sanitization_failed' }
    }

    return safeMetadata
}

export const analyticsService = {
    /**
     * Registra un evento de usuario de forma segura y "silenciosa".
     * No bloquea el hilo principal y falla silenciosamente si hay error.
     */
    trackEvent: async (eventName: string, metadata: Record<string, any> = {}) => {
        try {
            // Validación básica de input
            if (!eventName || typeof eventName !== 'string') return
            if (eventName.length > 50) {
                console.warn('Analytics: Event name too long, truncated')
                eventName = eventName.substring(0, 50)
            }

            // Sanitización de metadata
            const safeMetadata = sanitizeMetadata(metadata)

            // 1. Enviar a PostHog (si está inicializado)
            try {
                if (posthog.__loaded) {
                    posthog.capture(eventName, safeMetadata)
                }
            } catch (phErr) {
                // Ignore posthog errors silently
            }

            // 2. Enviar a Supabase RPC
            const { data: { session } } = await supabase.auth.getSession()
            if (!session?.user) return // Solo trackeamos usuarios autenticados en Supabase

            supabase.rpc('track_event', {
                p_event_name: eventName,
                p_metadata: safeMetadata
            }).then(({ error }) => {
                if (error) console.warn('Analytics delivery failed (safe ignore):', error.message)
            })

        } catch (error) {
            // Fail-safe: Analytics nunca debe romper la app
            console.warn('Analytics subsystem error:', error)
        }
    },

    /**
     * Identificar usuario en PostHog al iniciar sesión
     */
    identifyUser: (userId: string, userProperties: Record<string, any> = {}) => {
        try {
            if (posthog.__loaded && userId) {
                posthog.identify(userId, sanitizeMetadata(userProperties))
            }
        } catch (e) {
            console.warn('PostHog identify failed:', e)
        }
    },

    /**
     * Limpiar sesión en PostHog al cerrar sesión
     */
    resetUser: () => {
        try {
            if (posthog.__loaded) {
                posthog.reset()
            }
        } catch (e) {
            console.warn('PostHog reset failed:', e)
        }
    }
}

