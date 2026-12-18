import { useEffect } from 'react'
import { subscriptionService } from '../services/subscriptions'
import { goalAutoSaveService } from '../services/goalAutoSave'
import { useAuth } from '../context/AuthContext'
import { usePendingPayments } from './usePendingPayments'
import toast from 'react-hot-toast'
import { playSound } from '../utils/soundUtils'
import { isMobile } from '../utils/device'

/**
 * Hook que revisa automáticamente si hay pagos recurrentes (suscripciones)
 * y metas con ahorro automático programado que vencen hoy o vencieron recientemente.
 *
 * En móvil (TWA Android / PWA): diferimos 30s para evitar que el chequeo
 * coincida con la interacción inicial y cause cuelgues conocidos en TWA.
 */
export const useRecurringPayments = () => {
    const { user } = useAuth()

    useEffect(() => {
        if (!user) return

        // Escritorio: retraso mayor para no coincidir con hidratación / foco; reduce picos en el hilo principal
        const delayMs = isMobile() ? 30_000 : 12_000

        const runCheck = () => {
            subscriptionService.checkAndProcessRecurringPayments().catch((e) =>
                console.error('Error en chequeo de pagos:', e)
            )
            goalAutoSaveService.checkAndProcessAutoSaveGoals().catch((e) =>
                console.error('Error en chequeo de auto-ahorro de metas:', e)
            )
        }

        // En móvil: usar requestIdleCallback si existe para no competir con el hilo principal
        const id = setTimeout(() => {
            if (typeof requestIdleCallback !== 'undefined') {
                requestIdleCallback(runCheck, { timeout: 3000 })
            } else {
                runCheck()
            }
        }, delayMs)

        return () => clearTimeout(id)
    }, [user])

    // Reactive side for the toast
    const { count } = usePendingPayments()

    useEffect(() => {
        if (count > 0) {
            toast((t) => (
                <div onClick={() => toast.dismiss(t.id)} className="cursor-pointer">
                    <span className="font-bold text-orange-600">⚠️ Tienes {count} pagos pendientes!</span>
                    <p className="text-xs text-gray-500">Revisa la pestaña de Control para confirmar.</p>
                </div>
            ), {
                icon: '🔔',
                duration: 6000,
                position: 'top-right',
                id: 'pending-payments-toast'
            })
            playSound('pop')
        }
    }, [count])
}
