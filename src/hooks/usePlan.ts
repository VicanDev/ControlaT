import { useProfile } from '../context/ProfileContext'

export type PlanTier = 'basic' | 'pro' | 'controlatodo'

export interface PlanDetails {
    plan: PlanTier
    isBasic: boolean
    isPro: boolean
    isControlaTodo: boolean
    hasUnlimitedTransactions: boolean
    hasExpertMode: boolean
    hasAutoPaymentDetection: boolean
    hasWhatsAppRegister: boolean
    hasJointAccount: boolean
    hasSheetSync: boolean
    daysLeft: number | null
    isTrial: boolean
    badgeText: string
}

/**
 * Hook global para consultar y verificar los permisos y capacidades del plan activo del usuario.
 * Sincronizado dinámicamente con ProfileContext y Supabase.
 */
export function usePlan(): PlanDetails {
    const { profile, isPremium } = useProfile()

    // Días restantes si el plan vence en el futuro
    let daysLeft: number | null = null
    if (profile?.subscription_end_date) {
        const diffMs = new Date(profile.subscription_end_date).getTime() - Date.now()
        daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
    }

    const isTrial = Boolean(
        profile?.plan_type === 'Prueba14' ||
        profile?.plan_type === 'Prueba30' ||
        (profile?.plan_type === 'Free' && profile?.subscription_end_date && daysLeft !== null && daysLeft > 0)
    ) && (daysLeft === null || daysLeft > 0)

    // Determinación del nivel de plan
    const rawTier = ((profile as any)?.subscription_tier || (profile as any)?.plan_tier)?.toLowerCase() as PlanTier | undefined

    let plan: PlanTier = 'basic'

    if (profile?.plan_type === 'ETERNO' || profile?.is_admin) {
        plan = 'controlatodo'
    } else if (rawTier === 'controlatodo' || rawTier === 'pro' || rawTier === 'basic') {
        plan = rawTier
    } else if (isTrial) {
        plan = 'pro'
    } else if (isPremium || profile?.is_premium) {
        plan = 'controlatodo'
    } else {
        plan = 'basic'
    }

    const isBasic = plan === 'basic'
    const isPro = plan === 'pro'
    const isControlaTodo = plan === 'controlatodo'

    // Formatear Badge visual
    let badgeText = 'Básico (Plan Gratuito) ⚪'
    if (profile?.plan_type === 'ETERNO' || profile?.is_admin) {
        badgeText = 'ControlaTodo (Plan Eterno) 👑'
    } else if (isTrial) {
        const daysStr = daysLeft !== null && daysLeft > 0 ? `${daysLeft} días` : '14 días'
        badgeText = `Pro (${daysStr} de prueba) ⚡`
    } else if (isControlaTodo) {
        const daysStr = daysLeft !== null ? ` (${daysLeft} días restantes)` : ''
        badgeText = `ControlaTodo${daysStr} 💎`
    } else if (isPro) {
        const daysStr = daysLeft !== null ? ` (${daysLeft} días restantes)` : ''
        badgeText = `Pro${daysStr} ⚡`
    }

    return {
        plan,
        isBasic,
        isPro,
        isControlaTodo,
        hasUnlimitedTransactions: isPro || isControlaTodo,
        hasExpertMode: isPro || isControlaTodo,
        hasAutoPaymentDetection: isPro || isControlaTodo,
        hasWhatsAppRegister: isControlaTodo,
        hasJointAccount: isControlaTodo,
        hasSheetSync: isPro || isControlaTodo,
        daysLeft,
        isTrial,
        badgeText
    }
}
