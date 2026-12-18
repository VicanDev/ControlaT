/**
 * =====================================================
 * CONTROLAT - SILENT TIERING (Niveles Silenciosos)
 * Lógica de roles sin UI de venta (Play Store compliant)
 * =====================================================
 */

import type { Profile } from '../types'

/** Fecha de lanzamiento del sistema de niveles. Usuarios creados antes = TESTER */
export const TIER_LAUNCH_DATE = new Date('2025-03-01T00:00:00')

/** Días de premio para TESTER (early adopters) */
export const TESTER_REWARD_DAYS = 180

/** Límites del Plan Básico (Free Tier) */
export const FREE_TIER_LIMITS = {
    MONTHLY_TRANSACTIONS: 80,
    BUDGETS_COUNT: 3,
    GOALS_COUNT: 3,
} as const

/** IDs de agentes que requieren acceso completo (no se ejecutan para FREE) */
export const HEAVY_AGENT_IDS = ['runway-guardian', 'data-sentinel'] as const

/**
 * Determina si el usuario tiene acceso al Cerebro de Agentes.
 * FREE: sin acceso (agentes pesados no corren, panel muestra estado Pendiente)
 * TESTER: created_at < LAUNCH_DATE y dentro del período de 180 días
 * PRO: plan_type monthly/lifetime con suscripción activa
 */
export function hasAgentAccess(profile: Profile | null): boolean {
    if (!profile) return false

    const now = new Date()

    // ETERNO: Admins y sus parejas — acceso total sin expiración
    if (profile.plan_type === 'ETERNO' || profile.is_admin) return true

    // Premium: plan adquirido o heredado de pareja
    if (profile.plan_type === 'Premium') {
        if (!profile.subscription_end_date) return true
        return new Date(profile.subscription_end_date) > now
    }

    // Prueba14 / Prueba30: periodo de prueba de 14 / 30 días
    if (profile.plan_type === 'Prueba14' || profile.plan_type === 'Prueba30') {
        if (!profile.subscription_end_date) return true
        return new Date(profile.subscription_end_date) > now
    }

    // Legacy support: monthly/lifetime (planes anteriores a este sistema)
    if (profile.is_premium) {
        if (!profile.subscription_end_date) return true
        if (new Date(profile.subscription_end_date) > now) return true
    }
    if (profile.plan_type === 'monthly' || profile.plan_type === 'lifetime') {
        if (!profile.subscription_end_date) return true
        if (new Date(profile.subscription_end_date) > now) return true
    }

    // TESTER: early adopters, premio 180 días desde lanzamiento (legado)
    const created = profile.created_at ? new Date(profile.created_at) : null
    if (created && created < TIER_LAUNCH_DATE) {
        const testerEnd = new Date(TIER_LAUNCH_DATE)
        testerEnd.setDate(testerEnd.getDate() + TESTER_REWARD_DAYS)
        if (now < testerEnd) return true
    }

    return false
}


/**
 * Indica si un agente debe ejecutarse según el nivel del usuario.
 * FREE: runwayGuardian y dataSentinel no corren (ahorro de recursos)
 */
export function shouldRunAgent(agentId: string, hasAccess: boolean): boolean {
    if (hasAccess) return true
    return !HEAVY_AGENT_IDS.includes(agentId as (typeof HEAVY_AGENT_IDS)[number])
}

/** Copy para estado Pendiente (Play Store compliant: sin precios, sin CTA de pago) */
export const PENDING_STATE_COPY = {
    title: 'Análisis en progreso',
    description: 'Estamos analizando tus patrones. Los avisos e ideas avanzadas aparecerán cuando tu perfil esté listo.',
}

/** Nota para Play Store: invitar a la web sin mencionar precios ni planes de pago */
export const PLAY_STORE_WEB_NOTE = 'Más opciones y el análisis completo están en la versión web. Inicia sesión en controla-t.vercel.app para gestionar tu cuenta.'

/** Copy para modo venta Web (análisis bloqueado) */
export const WEB_UPGRADE_COPY = {
    title: 'Desbloquea el análisis inteligente',
    description: 'Te decimos en qué se te va el dinero, cuántos días te alcanza lo que tienes, suscripciones que podrías cortar y más. Todo en tiempo real, en tu dispositivo.',
    price: 'S/ 9.90',
    priceUnit: '/mes',
    cta: 'Suscribirse al Plan Pro',
}
