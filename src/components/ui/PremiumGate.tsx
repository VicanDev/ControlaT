import { useState, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { useProfile } from '../../context/ProfileContext'
import { usePlatform } from '../../context/PlatformContext'
import { Lock } from 'lucide-react'
import { Button } from './Button'
import { PremiumModal } from '../PremiumModal'
import { analyticsService } from '../../services/analytics'
import { ANALYTICS_EVENTS } from '../../constants/analyticsEvents'

interface PremiumGateProps {
    children: ReactNode
    fallback?: ReactNode
    blur?: boolean
    feature?: string
}

export function PremiumGate({ children, blur = true, feature }: PremiumGateProps) {
    const { isPremium } = useProfile()
    const { hidePremiumLockUi } = usePlatform()
    const [showModal, setShowModal] = useState(false)
    const tracked = useRef(false)

    useEffect(() => {
        if (!isPremium && !tracked.current && feature) {
            tracked.current = true
            analyticsService.trackEvent(ANALYTICS_EVENTS.PREMIUM_GATE_HIT, { feature })
        }
    }, [isPremium, feature])

    if (isPremium) {
        return <>{children}</>
    }

    // SI estamos en modo Play Store y no es premium, OCULTAMOS la función por completo.
    // No mostramos candados ni overlays que inviten a pagar.
    if (hidePremiumLockUi) {
        return null
    }

    return (
        <>
            <PremiumModal isOpen={showModal} onClose={() => setShowModal(false)} />
            <div className="relative group overflow-hidden rounded-xl">
                {/* The protected content */}
                <div className={blur ? "blur-sm opacity-50 pointer-events-none select-none grayscale transition-all duration-500" : "opacity-20 pointer-events-none"}>
                    {children}
                </div>

                {/* The Gate Overlay */}
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/10 dark:bg-black/20 z-10 p-4 text-center">
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-2xl border border-indigo-100 dark:border-indigo-900/50 flex flex-col items-center gap-2 max-w-[200px] animate-in zoom-in-95">
                        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-full text-indigo-600 dark:text-indigo-400 mb-1">
                            <Lock size={20} />
                        </div>
                        <h3 className="font-bold text-gray-900 dark:text-white text-sm">
                            Función Premium
                        </h3>
                        <p className="text-[10px] text-gray-500 dark:text-gray-400 mb-2 leading-tight">
                            Desbloquea todas las funciones
                        </p>
                        <Button
                            size="sm"
                            variant="primary"
                            className="w-full text-xs h-8 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 border-0"
                            onClick={() => setShowModal(true)}
                        >
                            Desbloquear 🔓
                        </Button>
                    </div>
                </div>
            </div>
        </>
    )
}
