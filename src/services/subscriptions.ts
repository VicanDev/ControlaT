// ------------------------------------------------------------------
// Servicio de Suscripciones (Subscriptions)
// ------------------------------------------------------------------
// Gestiona el ciclo de vida de los pagos recurrentes (Netflix, Gimnasio, etc.).
// Permite CRUD completo y cálculo de fechas de cobro.
// ------------------------------------------------------------------

import { supabase } from './supabase'
import { accountMembersService } from './accountMembers'
import type { Subscription } from '../types'
import { validateSubscription } from '../schemas/financial'
import { addMonths, addYears, setDate, startOfDay } from 'date-fns'
import { withRetry } from '../utils/supabaseRetry'
import { recordUserActivity } from './userActivity'
import { logger } from '../utils/logger'

export const subscriptionService = {
    /**
     * Recupera todas las suscripciones del usuario, ordenadas por día de cobro.
     * Útil para mostrar el calendario de próximos pagos.
     * 
     * @returns {Promise<Subscription[]>} Lista de suscripciones
     */
    async getSubscriptions(world?: 'personal' | 'joint'): Promise<Subscription[]> {
        try {
            // Get current user
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Get family group IDs (Unified View) - Force fresh to ensure visibility
            const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)

            let query = supabase
                .from('subscriptions')
                .select('*, category:categories(*)')

            if (world === 'joint') {
                // Modo Mancomunado Unificado: Todo lo de la familia (Personales de ambos + Conjuntos)
                query = query.in('user_id', familyIds)
            } else if (world === 'personal' || familyIds.length <= 1) {
                // Modo Personal o Usuario Soltero/Pro: TODAS las suscripciones propias del usuario
                query = query.eq('user_id', user.id)
            } else {
                // Modo Personal con Pareja vinculada: Mis personales + Conjuntos de la familia
                query = query.or(`user_id.eq.${user.id},world.eq.joint`).in('user_id', familyIds)
            }

            const { data, error } = await query.order('billing_day', { ascending: true })

            if (error) throw error

            // Auto-sanación en background: si no tiene pareja y hay registros con 'joint', normalizarlos a 'personal'
            if (familyIds.length <= 1 && data && data.some((s: any) => s.world === 'joint')) {
                void (async () => {
                    try {
                        await supabase
                            .from('subscriptions')
                            .update({ world: 'personal' })
                            .eq('user_id', user.id)
                            .eq('world', 'joint')
                    } catch (e) {
                        console.warn('Auto-sanación de suscripciones falló:', e)
                    }
                })()
            }
            return data as Subscription[]
        } catch (error) {
            console.error('Error al obtener suscripciones:', error)
            throw error
        }
    },

    /**
     * Calcula la próxima fecha de cobro (calendario correcto, sin aproximar con +30 días).
     * Usa fecha local para evitar desfases UTC.
     */
    getNextPaymentDate(sub: { billing_day: number; billing_month?: number | null; frequency?: string; next_payment_date?: string | null }): Date {
        const now = new Date()
        const today = startOfDay(now)
        if (sub.next_payment_date && /^\d{4}-\d{2}-\d{2}$/.test(sub.next_payment_date)) {
            const [y, m, d] = sub.next_payment_date.split('-').map(Number)
            const next = new Date(y, m - 1, d)
            if (next >= today) return next
        }
        const isYearly = sub.frequency === 'yearly'
        const billingMonth = (sub.billing_month ?? 1) - 1
        let nextDate: Date
        if (isYearly) {
            const year = now.getFullYear()
            const lastDayOfMonth = new Date(year, billingMonth + 1, 0).getDate()
            const day = Math.min(sub.billing_day, lastDayOfMonth)
            nextDate = new Date(year, billingMonth, day)
            if (nextDate < today) nextDate = addYears(nextDate, 1)
        } else {
            nextDate = setDate(new Date(now.getFullYear(), now.getMonth()), sub.billing_day)
            if (nextDate < today) nextDate = addMonths(nextDate, 1)
        }
        return nextDate
    },

    /**
     * Crea una nueva suscripción asociada al usuario actual.
     * 
     * @param {Object} subscription - Datos de la suscripción (monto, nombre, día de cobro)
     */
    async createSubscription(subscription: Omit<Subscription, 'id' | 'created_at' | 'user_id' | 'category' | 'next_payment_date' | 'last_payment_date'> & { user_id: string }) {
        try {
            // OWASP A03: Validate input before inserting
            const validation = validateSubscription({
                description: subscription.description,
                amount: subscription.amount,
                billing_day: subscription.billing_day,
                billing_month: (subscription as any).billing_month || null,
                frequency: (subscription as any).frequency || 'monthly',
                category_id: subscription.category_id || null,
                user_id: subscription.user_id,
                active: subscription.active !== false,
                currency: subscription.currency || 'PEN',
                world: subscription.world || 'personal'
            })

            if (!validation.success) {
                const error = validation.error.issues[0]
                throw new Error(`Validación fallida: ${error.message}`)
            }

            // Prepare payload
            const payload = { 
                ...validation.data
            }

            const data = await withRetry(async () => {
                const { data: d, error } = await supabase.from('subscriptions').insert(payload).select().single()
                if (error) throw error
                return d
            })
            if (data?.user_id) recordUserActivity(data.user_id).catch(() => {})
            return data
        } catch (error) {
            console.error('Error al crear suscripción:', error)
            throw error
        }
    },

    async toggleActive(id: string, active: boolean) {
        await withRetry(async () => {
            const { error } = await supabase.from('subscriptions').update({ active }).eq('id', id)
            if (error) throw error
        })
    },

    /**
     * Actualiza una suscripción existente
     */
    async updateSubscription(id: string, updates: Partial<Omit<Subscription, 'id' | 'created_at' | 'user_id' | 'category'>>) {
        await withRetry(async () => {
            const { error } = await supabase.from('subscriptions').update(updates).eq('id', id)
            if (error) throw error
        })
    },

    async deleteSubscription(id: string) {
        await withRetry(async () => {
            const { error } = await supabase.from('subscriptions').delete().eq('id', id)
            if (error) throw error
        })
    },

    /**
     * Revisa y procesa pagos recurrentes pendientes.
     * Crea automáticamente las transacciones para suscripciones vencidas.
     */
    async checkAndProcessRecurringPayments() {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // 1. Get active subscriptions for this user (not all family, just owned ones to avoid double processing)
            const { data: subs, error } = await supabase
                .from('subscriptions')
                .select('*')
                .eq('user_id', user.id)
                .eq('active', true)

            if (error || !subs || subs.length === 0) return

            const today = new Date()
            const currentMonth = today.getMonth() // 0-11
            const currentYear = today.getFullYear()
            const currentDay = today.getDate()

            for (const sub of subs) {
                // Determine if payment is due
                // ... (Logic unchanged, using billingDay etc)

                let shouldPay = false
                const billingDay = sub.billing_day

                // SAFETY CHECK: If no billing day, skip immediately
                if (!billingDay) {
                    continue
                }

                // ... Logic simplified for brevity, refer to original calculation ... 
                // We assume logic is same, only Transaction Creation changes.
                // REPLICATING LOGIC TO ENSURE INTEGRITY:



                if (!sub.last_payment_date) {
                    if (currentDay >= billingDay) shouldPay = true
                } else {
                    const lastPay = new Date(sub.last_payment_date)
                    const lastPayMonth = lastPay.getMonth()
                    const lastPayYear = lastPay.getFullYear()

                    if (sub.frequency === 'yearly') {
                        if (currentYear > lastPayYear) {
                            const billingMonth = (sub.billing_month || 1) - 1
                            if (currentMonth > billingMonth || (currentMonth === billingMonth && currentDay >= billingDay)) {
                                shouldPay = true
                            }
                        }
                    } else {
                        const isFutureMonth = currentYear > lastPayYear || currentMonth > lastPayMonth
                        const isDayPassed = currentDay >= billingDay
                        if (isFutureMonth && isDayPassed) shouldPay = true
                    }
                }

                // COPILOT MODE: Auto-pay disabled.
                // We now rely on the UI to alert the user and the user to manually click "Pay".
                if (shouldPay) {
                    logger.log(`🔔 Suscripción vencida detectada: ${sub.description}. Esperando confirmación manual.`)
                }
            }

        } catch (error) {
            logger.error('Error en checkAndProcessRecurringPayments:', error)
        }
    },

    /**
     * Registra el pago manual de una suscripción (Modo Copiloto)
     */
    async paySubscription(subscription: Subscription, paymentData: {
        amount: number,
        accountId: string | null, // Si es null, asumimos efectivo o externo
        paymentMethod: 'cash' | 'card',
        date: Date
    }) {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // 1. Crear la transacción (con reintentos)
            const transaction = await withRetry(async () => {
                const dateStr = paymentData.date.getFullYear() + '-' +
                    String(paymentData.date.getMonth() + 1).padStart(2, '0') + '-' +
                    String(paymentData.date.getDate()).padStart(2, '0')
                const { data: d, error } = await supabase
                    .from('transactions')
                    .insert({
                        description: `Pago: ${subscription.description}`,
                        amount: paymentData.amount,
                        type: 'expense',
                        date: dateStr,
                        category_id: subscription.category_id,
                        user_id: user.id,
                        account_id: paymentData.accountId,
                        payment_method: paymentData.paymentMethod,
                        currency: subscription.currency || 'PEN',
                        exchange_rate: 1
                    })
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            // 2. Actualizar la suscripción (last_payment_date) — fecha local explícita
            await withRetry(async () => {
                const dateStr = paymentData.date.getFullYear() + '-' +
                    String(paymentData.date.getMonth() + 1).padStart(2, '0') + '-' +
                    String(paymentData.date.getDate()).padStart(2, '0')
                const { error: subError } = await supabase
                    .from('subscriptions')
                    .update({ last_payment_date: dateStr })
                    .eq('id', subscription.id)
                if (subError) throw subError
            })

            return transaction
        } catch (error) {
            console.error('Error pagando suscripción:', error)
            throw error
        }
    },

    /**
     * Saneamiento: Restaura todas las suscripciones del usuario a 'personal'.
     * Útil para corregir errores de migración masiva.
     */
    async resetMySubscriptionsToPersonal() {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            const { error } = await supabase
                .from('subscriptions')
                .update({ world: 'personal' })
                .eq('user_id', user.id)
                .eq('world', 'joint')

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error al resetear suscripciones:', error)
            throw error
        }
    },

    /**
     * Rescate Quirúrgico: Migra múltiples suscripciones marcadas como 'personal' a un mundo específico.
     * Útil para reparar errores de creación de identidad recientes.
     */
    async bulkUpdateSubscriptionsWorld(ids: string[], world: 'personal' | 'joint'): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { error } = await supabase
                .from('subscriptions')
                .update({ world })
                .in('id', ids)
                .eq('user_id', user.id)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error in bulk identity update (subscriptions):', error)
            return false
        }
    }
}
