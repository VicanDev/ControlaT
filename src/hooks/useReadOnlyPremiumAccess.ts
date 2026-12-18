import { useMemo } from 'react'
import { endOfDay, isPast } from 'date-fns'
import { useProfile } from '@/context/ProfileContext'
import { usePlatform } from '@/context/PlatformContext'

/**
 * Suscripción propia vencida: el usuario puede ver datos históricos premium en solo lectura.
 * Solo aplica fuera de Play Store (`canShowUpgradeUI`); en TWA de Play no se usa este modo.
 */
export function useReadOnlyPremiumAccess() {
    const { profile, isPremium } = useProfile()
    const { canShowUpgradeUI } = usePlatform()

    const isLapsedPremium = useMemo(() => {
        if (isPremium || !profile?.subscription_end_date) return false
        return isPast(endOfDay(new Date(profile.subscription_end_date)))
    }, [isPremium, profile?.subscription_end_date])

    const readOnlyPremium = isLapsedPremium && canShowUpgradeUI

    return { isLapsedPremium, readOnlyPremium }
}
