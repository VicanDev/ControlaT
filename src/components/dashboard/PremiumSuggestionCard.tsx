/**
 * P5 IA orientada a ingresos: sugerencia contextual de Premium según el uso del usuario.
 * Reglas basadas en datos (sin LLM) para no consumir cuota y ser instantáneo.
 */

import { motion } from 'framer-motion'
import { Sparkles, Crown } from 'lucide-react'
import { Button } from '../ui/Button'
import { analyticsService } from '@/services/analytics'
import { ANALYTICS_EVENTS } from '@/constants/analyticsEvents'

const STORAGE_KEY_SESSION = 'premium_suggestion_shown_session'

export interface PremiumSuggestionCardProps {
    /** Mensaje corto (puede contener **texto** en negrita) */
    message: string
    /** Beneficio destacado (ej. "Presupuestos por categoría") */
    benefit: string
    onUpgrade: () => void
    /** Si true, no se muestra (ya mostrado esta sesión) */
    hideForSession?: boolean
}

function renderBold(text: string) {
    return text.split('**').map((part, i) =>
        i % 2 === 1 ? <strong key={i} className="font-semibold text-gray-900 dark:text-white">{part}</strong> : part
    )
}

export function PremiumSuggestionCard({ message, benefit, onUpgrade, hideForSession }: PremiumSuggestionCardProps) {
    const shown = typeof window !== 'undefined' && sessionStorage.getItem(STORAGE_KEY_SESSION) === '1'
    if (hideForSession || shown) return null

    const handleUpgrade = () => {
        sessionStorage.setItem(STORAGE_KEY_SESSION, '1')
        analyticsService.trackEvent(ANALYTICS_EVENTS.PREMIUM_SUGGESTION_CLICK, { benefit })
        onUpgrade()
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-violet-200/60 dark:border-violet-600/30 bg-gradient-to-br from-violet-50/90 to-indigo-50/80 dark:from-violet-950/30 dark:to-indigo-950/20 p-5 shadow-sm mb-6"
        >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/50 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="text-violet-600 dark:text-violet-400" size={20} />
                    </div>
                    <div>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                            {renderBold(message)}
                        </p>
                        <p className="text-xs text-violet-600 dark:text-violet-400 font-semibold mt-1 flex items-center gap-1">
                            <Crown size={12} />
                            {benefit}
                        </p>
                    </div>
                </div>
                <Button
                    onClick={handleUpgrade}
                    className="flex-shrink-0 bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold shadow-md"
                >
                    Ver planes Premium
                </Button>
            </div>
        </motion.div>
    )
}

/** Elige mensaje y beneficio según datos del usuario (reglas, sin IA). */
export function getPremiumSuggestion(context: {
    transactionCountThisMonth: number
    goalsCount: number
    subscriptionsCount: number
    debtsCount: number
}): { message: string; benefit: string } | null {
    const { transactionCountThisMonth, goalsCount, subscriptionsCount, debtsCount } = context

    if (transactionCountThisMonth >= 15) {
        return {
            message: 'Estás registrando bien tus movimientos. Con **Premium** tendrías **presupuestos por categoría** para no pasarte.',
            benefit: 'Presupuestos por categoría',
        }
    }
    if (goalsCount > 0) {
        return {
            message: 'Tienes metas de ahorro. Con **Premium** el **ajuste inteligente de metas** te ayuda a cumplirlas.',
            benefit: 'Ajuste inteligente de metas',
        }
    }
    if (subscriptionsCount > 0) {
        return {
            message: 'Tienes suscripciones registradas. Con **Premium** te sugerimos en cuáles podrías ahorrar.',
            benefit: 'Suscripciones y ahorro',
        }
    }
    if (debtsCount > 0) {
        return {
            message: 'Tienes deudas registradas. Con **Premium** te avisamos antes de vencimientos y cuántos días te alcanza el dinero.',
            benefit: 'Alertas y días restantes',
        }
    }
    if (transactionCountThisMonth >= 3) {
        return {
            message: 'Con **Premium** desbloqueas el análisis inteligente: en qué se te va la plata, cuántos días te alcanza y más.',
            benefit: 'Análisis inteligente',
        }
    }

    return null
}
