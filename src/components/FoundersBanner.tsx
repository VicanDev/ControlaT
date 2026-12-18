/**
 * =====================================================
 * CONTROLAT - Founders Banner
 * Banner de urgencia: "¡Sé un Miembro Fundador! Solo quedan [X] cupos"
 * NUNCA visible en PLAY_STORE (políticas Google)
 * Solo CSS + tipografía (cero multimedia)
 * =====================================================
 */

import { usePlatform } from '../context/PlatformContext'
import { useFoundersClub } from '../hooks/useFoundersClub'
import { Sparkles } from 'lucide-react'

interface FoundersBannerProps {
    /** Contexto: 'pricing' | 'dashboard' | 'landing' */
    variant?: 'pricing' | 'dashboard' | 'compact'
}

export function FoundersBanner({ variant = 'pricing' }: FoundersBannerProps) {
    const { canShowUpgradeUI } = usePlatform()
    const { slotsLeft, isFoundersOfferActive, isLoading } = useFoundersClub({ enabled: canShowUpgradeUI })

    // CRÍTICO: Nunca mostrar en Play Store
    if (!canShowUpgradeUI) return null
    if (isLoading || !isFoundersOfferActive) return null

    const isCompact = variant === 'compact'

    return (
        <div
            className={`
                flex items-center justify-center gap-2 sm:gap-3
                rounded-xl border
                bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40
                border-amber-200 dark:border-amber-800/50
                ${isCompact ? 'px-3 py-2 text-sm' : 'px-4 py-3 text-base'}
            `}
        >
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
                <Sparkles size={16} className="text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex flex-col items-center gap-0.5 sm:gap-1">
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                    <span className="font-bold text-amber-900 dark:text-amber-100">
                        ¡Sé un Miembro Fundador!
                    </span>
                    <span className="text-amber-700 dark:text-amber-300">
                        Solo quedan <strong className="tabular-nums">{slotsLeft}</strong> cupos
                    </span>
                </div>
                {!isCompact && (
                    <p className="text-[11px] sm:text-xs text-amber-600/90 dark:text-amber-400/80 text-center max-w-md">
                        Precio bloqueado a S/ 9.90/mes mientras mantengas tu suscripción.
                    </p>
                )}
            </div>
        </div>
    )
}
