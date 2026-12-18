import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import { Calendar, Hand, X } from 'lucide-react'
import { Button } from '../ui/Button'

const STORAGE_KEY_NUDGE_TODAY = 'retention_nudge_dismissed_today'
const STORAGE_KEY_WELCOME_SESSION = 'retention_welcome_back_shown_session'

function getTodayKey() {
    return `${STORAGE_KEY_NUDGE_TODAY}_${new Date().toISOString().slice(0, 10)}`
}

export type RetentionVariant = 'welcome_back' | 'inactive_days'

interface RetentionNudgeCardProps {
    variant: RetentionVariant
    daysCount: number
    onRegister: () => void
    onDismiss?: () => void
}

export function RetentionNudgeCard({ variant, daysCount, onRegister, onDismiss }: RetentionNudgeCardProps) {
    const [dismissed, setDismissed] = useState(false)

    const alreadyDismissed =
        (variant === 'welcome_back' && typeof window !== 'undefined' && sessionStorage.getItem(STORAGE_KEY_WELCOME_SESSION) === '1') ||
        (variant === 'inactive_days' && typeof window !== 'undefined' && sessionStorage.getItem(getTodayKey()) === '1')

    if (dismissed || alreadyDismissed) return null

    const handleDismiss = () => {
        if (variant === 'welcome_back') {
            sessionStorage.setItem(STORAGE_KEY_WELCOME_SESSION, '1')
        } else {
            sessionStorage.setItem(getTodayKey(), '1')
        }
        setDismissed(true)
        onDismiss?.()
    }

    const isWelcome = variant === 'welcome_back'

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="rounded-2xl border border-amber-200/60 dark:border-amber-700/40 bg-gradient-to-br from-amber-50/90 to-orange-50/80 dark:from-amber-950/30 dark:to-orange-950/20 p-5 shadow-sm mb-6"
            >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center flex-shrink-0">
                            {isWelcome ? (
                                <Hand className="text-amber-600 dark:text-amber-400" size={20} />
                            ) : (
                                <Calendar className="text-amber-600 dark:text-amber-400" size={20} />
                            )}
                        </div>
                        <div>
                            <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                                {isWelcome
                                    ? `¡Bienvenido de vuelta! Hace ${daysCount} día${daysCount !== 1 ? 's' : ''} que no pasabas.`
                                    : `Hace ${daysCount} días que no registras un movimiento.`}
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
                                {isWelcome
                                    ? '¿Actualizamos tu panorama con un gasto o ingreso reciente?'
                                    : '¿Quieres actualizar tu panorama?'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                            onClick={onRegister}
                            className="bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-md"
                        >
                            {isWelcome ? 'Registrar movimiento' : 'Registrar ahora'}
                        </Button>
                        <button
                            type="button"
                            onClick={handleDismiss}
                            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg transition-colors"
                            title="No mostrar hoy"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    )
}
