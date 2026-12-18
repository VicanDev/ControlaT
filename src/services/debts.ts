import { supabase } from './supabase'
import { transactionService } from './transactions'
import { accountMembersService } from './accountMembers'
import type { Debt } from '../types/debt'
import type { Transaction, CurrencyCode } from '../types'
import {
    predictPaymentDate,
    calculateContactStats,
    suggestDueDate,
    suggestAmount
} from '../utils/debtMLUtils'
import { validateDebt } from '../schemas/financial'
import { todayLocal } from '../utils/dateParser'
import { format } from 'date-fns'
import { withRetry } from '../utils/supabaseRetry'
import { recordUserActivity } from './userActivity'

// Special category ID for loans/debts (you'll need to create this category)
const LOANS_CATEGORY_NAME = 'Préstamos'

export interface CreateDebtInput {
    person: string
    amount: number
    type: 'payable' | 'receivable'
    due_date?: string
    notes?: string
    interest_rate?: number
    interest_type?: 'none' | 'simple' | 'compound'
    auto_create_transaction?: boolean
    currency?: string
    exchange_rate?: number
    purpose?: string
    account_id?: string
    start_date?: string
    installment_count?: number
    installment_frequency?: string
    world?: 'personal' | 'joint'
}

export interface DebtPayment {
    id?: string
    debt_id: string
    amount: number
    payment_date: string
    notes?: string
    payment_method?: string
    linked_transaction_id?: string
}

export const debtService = {
    /**
     * Get all debts — carga rápida sin bloqueo por predicciones ML.
     * Las predicciones se calculan en segundo plano vía enrichPredictionsInBackground().
     */
    async getDebts(world?: 'personal' | 'joint'): Promise<Debt[]> {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No authenticated user')

        const partnerIds = await accountMembersService.getAccountFamilyIds(user.id)
        const familyIds = [user.id, ...partnerIds]

        let query = supabase
            .from('debts')
            .select('*')
            .in('user_id', familyIds)

        if (world === 'personal') {
            // Modo Personal: todas las deudas propias del usuario actual
            query = query.eq('user_id', user.id)
        } else {
            // Modo Mancomunado / Agregado: Visibilidad total de la familia (deudas de ambos)
            // Permite al frontend filtrar por todos o por cada miembro con sus nombres reales.
            query = query.in('user_id', familyIds)
        }

        const { data, error } = await query.order('created_at', { ascending: false })

        if (error) throw error

        // Auto-sanación en background: si no tiene pareja y hay registros con 'joint', normalizarlos a 'personal'
        if (partnerIds.length === 0 && data && data.some((d: any) => d.world === 'joint')) {
            this.resetMyDebtsToPersonal().catch(e => console.warn('Auto-sanación de deudas a personal falló:', e))
        }

        return (data || []).map((row) => ({
            ...row,
            amount: row.total_amount,
        })) as Debt[]
    },

    /**
     * Enriquecer predicciones ML en segundo plano (sin bloquear la UI).
     * Llamar después de pintar la lista; al terminar, refetch para mostrar fechas.
     */
    async enrichPredictionsInBackground(debtIds: string[]): Promise<void> {
        if (debtIds.length === 0) return
        await Promise.all(
            debtIds.map((id) => this.updatePaymentPrediction(id))
        )
    },

    /**
     * Create debt with optional transaction auto-creation
     */
    async createDebt(input: CreateDebtInput): Promise<Debt> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // OWASP A03: Validate input before inserting
            const validation = validateDebt({
                person: input.person,
                description: input.notes || null,
                total_amount: input.amount,
                paid_amount: 0,
                due_date: input.due_date || null,
                type: input.type,
                user_id: user.id,
                world: input.world || 'personal'
            })

            if (!validation.success) {
                const error = validation.error.issues[0]
                throw new Error(`Validación fallida: ${error.message}`)
            }

            // Get all historical debts for ML
            const historicalDebts = await this.getDebts()

            // Calculate trust score
            const contactStats = calculateContactStats(input.person, historicalDebts)

            // Create debt record with validated data
            const debt = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('debts')
                    .insert([{
                        user_id: validation.data.user_id,
                        person: validation.data.person,
                        total_amount: validation.data.total_amount,
                        type: validation.data.type,
                        due_date: validation.data.due_date,
                        description: validation.data.description || '',
                        interest_rate: input.interest_rate || 0,
                        interest_type: input.interest_type || 'none',
                        contact_trust_score: contactStats.trustScore,
                        auto_create_transaction: input.auto_create_transaction !== false,
                        paid_amount: 0,
                        status: 'pending',
                        currency: input.currency || 'PEN',
                        exchange_rate: input.exchange_rate || 1,
                        purpose: input.purpose,
                        account_id: input.account_id,
                        start_date: input.start_date || todayLocal(),
                        installment_count: input.installment_count || 1,
                        installment_frequency: input.installment_frequency || 'monthly',
                        world: validation.data.world || 'personal'
                    }])
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            // 4. CRITICAL FIX: Manually create transaction (Trigger was removed)
            if (input.auto_create_transaction !== false) {
                const transaction = await this.createLinkedTransaction(
                    debt as Debt,
                    'creation',
                    debt.total_amount,
                    input.account_id,
                    (debt as any).start_date
                )
                if (transaction) {
                    await withRetry(async () => {
                        const { error: upErr } = await supabase
                            .from('debts')
                            .update({ linked_transaction_id: transaction.id })
                            .eq('id', debt.id)
                        if (upErr) throw upErr
                    })
                }
            }

            recordUserActivity(validation.data.user_id).catch(() => {})
            return { ...debt, amount: debt.total_amount } as Debt
        } catch (error) {
            console.error('Error creating debt:', error)
            throw error
        }
    },

    /**
     * Record a payment on a debt
     */
    async recordPayment(debtId: string, amount: number, accountId: string | null, notes?: string): Promise<DebtPayment> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // 1. Fetch current debt state FIRST to avoid race conditions with DB triggers
            const { data: currentDebt } = await supabase
                .from('debts')
                .select('*')
                .eq('id', debtId)
                .single()

            if (!currentDebt) throw new Error('Debt not found')

            // 2. Record in debt_payments history
            const paymentRecord = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('debt_payments')
                    .insert([{
                        debt_id: debtId,
                        amount: amount,
                        account_id: accountId,
                        payment_date: todayLocal(),
                        notes: notes,
                        created_by: user.id
                    }])
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            // 3. Update debt record (IF NOT a bank-synced debt)
            // Bank debts (CC) are automatically updated via DB triggers when the linked transaction
            // updates the account balance. Manual update here causes race conditions and constraint errors.
            if (!currentDebt.is_bank_debt) {
                const newPaidAmount = (currentDebt.paid_amount || 0) + amount
                const newStatus = newPaidAmount >= currentDebt.total_amount ? 'paid' :
                    newPaidAmount > 0 ? 'active' : 'pending'

                await withRetry(async () => {
                    const { error } = await supabase
                        .from('debts')
                        .update({
                            paid_amount: newPaidAmount,
                            status: newStatus,
                            paid_at: newStatus === 'paid' ? todayLocal() : null
                        })
                        .eq('id', debtId)
                    if (error) throw error
                })
            }

            // 4. CRITICAL FIX: Manually create the transaction to ensure Net Worth balance
            // The DB triggers were removed, so we must do this in application layer.
            if (accountId) {
                const transaction = await this.createLinkedTransaction(
                    currentDebt as Debt,
                    'payment',
                    amount,
                    accountId,
                    todayLocal()
                )

                // Link the transaction to the payment record
                if (transaction) {
                    await withRetry(async () => {
                        const { error: e } = await supabase
                            .from('debt_payments')
                            .update({ linked_transaction_id: transaction.id })
                            .eq('id', paymentRecord.id)
                        if (e) throw e
                    })
                }
            }

            return paymentRecord
        } catch (error) {
            console.error('Error recording payment:', error)
            throw error
        }
    },

    /**
     * Create transaction linked to debt
     */
    async createLinkedTransaction(
        debt: Debt,
        eventType: 'creation' | 'payment',
        amount?: number,
        accountId?: string | null,
        customDate?: string
    ): Promise<Transaction | null> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Get or create Loans category (can be null)
            let categoryId = await this.getLoansCategory()

            let transactionType: 'income' | 'expense'
            let description: string
            const transactionAmount = amount || Number(debt.total_amount)

            const PURPOSE_LABELS: Record<string, string> = {
                education: 'Educación',
                investment: 'Inversión',
                emergency: 'Emergencia',
                consumo: 'Consumo',
                refinance: 'Refinanciamiento',
                operational: 'Gasto Operativo'
            }

            if (eventType === 'creation') {
                if (debt.type === 'receivable') {
                    // You lent money = expense
                    transactionType = 'expense'
                    description = debt.purpose
                        ? (PURPOSE_LABELS[debt.purpose] || debt.purpose)
                        : `Préstamo a ${debt.person}`
                } else {
                    // Someone lent you money = income
                    transactionType = 'income'
                    description = debt.purpose
                        ? (PURPOSE_LABELS[debt.purpose] || debt.purpose)
                        : `Préstamo de ${debt.person}`
                }
            } else {
                // Payment
                if (debt.type === 'receivable') {
                    // They paid you back = income
                    transactionType = 'income'
                    description = `Pago de ${debt.person} (Préstamo)`
                } else {
                    // You paid them back = expense
                    transactionType = 'expense'
                    description = `Pago a ${debt.person} (Deuda)`
                }
            }

            // Format local date YYYY-MM-DD to prevent UTC shift (e.g. 7pm Peru -> Tomorrow UTC)
            const now = new Date()
            const year = now.getFullYear()
            const month = String(now.getMonth() + 1).padStart(2, '0')
            const day = String(now.getDate()).padStart(2, '0')
            const localDateStr = `${year}-${month}-${day}`

            const transaction = await transactionService.addTransaction({
                amount: transactionAmount,
                description,
                category_id: categoryId,
                type: transactionType,
                date: customDate ? customDate.split('T')[0] : localDateStr, // Use custom date if provided
                user_id: user.id,
                currency: debt.currency as CurrencyCode || 'PEN',
                exchange_rate: debt.exchange_rate || 1,
                account_id: accountId || (debt as any).account_id, // Use provided account, or fallback to debt's linked account (if any)
                world: debt.world || 'personal'
            })

            // Link transaction to debt
            if (eventType === 'creation') {
                await withRetry(async () => {
                    const { error } = await supabase
                        .from('debts')
                        .update({ linked_transaction_id: transaction.id })
                        .eq('id', debt.id)
                    if (error) throw error
                })
            }

            return transaction
        } catch (error) {
            console.error('Error creating linked transaction:', error)
            return null
        }
    },

    /**
     * Get or create Loans category
     */
    async getLoansCategory(): Promise<string | null> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return null

            // Try to find existing category for this user
            const { data: categories } = await supabase
                .from('categories')
                .select('id')
                .eq('user_id', user.id)
                .eq('name', LOANS_CATEGORY_NAME)
                .limit(1)

            if (categories && categories.length > 0) {
                return categories[0].id
            }

            // Create category
            const newCategory = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('categories')
                    .insert([{
                        name: LOANS_CATEGORY_NAME,
                        type: 'expense',
                        icon: '💰',
                        color: '#F59E0B',
                        user_id: user.id
                    }])
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            return newCategory?.id || null
        } catch (error) {
            console.error('Error getting loans category:', error)
            return null
        }
    },

    /**
     * Update ML payment prediction for a debt
     */
    async updatePaymentPrediction(debtId: string): Promise<{ predicted_payment_date: string, prediction_confidence: number } | null> {
        try {
            const { data: debt } = await supabase
                .from('debts')
                .select('*')
                .eq('id', debtId)
                .single()

            if (!debt || debt.status !== 'pending') return null

            // Get historical debts for ML
            const { data: historicalDebts } = await supabase
                .from('debts')
                .select('*')
                .eq('user_id', debt.user_id)
                .eq('status', 'paid')
                .not('paid_at', 'is', null)

            if (!historicalDebts) return null

            // Run ML prediction
            const prediction = predictPaymentDate(debt as Debt, historicalDebts as Debt[])

            // Update debt
            await withRetry(async () => {
                const { error } = await supabase
                    .from('debts')
                    .update({
                        predicted_payment_date: format(prediction.predictedDate, 'yyyy-MM-dd'),
                        prediction_confidence: prediction.confidence
                    })
                    .eq('id', debtId)
                if (error) throw error
            })

            return {
                predicted_payment_date: format(prediction.predictedDate, 'yyyy-MM-dd'),
                prediction_confidence: prediction.confidence
            }
        } catch (error) {
            console.error('Error updating payment prediction:', error)
            return null
        }
    },

    /**
     * Get smart suggestions for creating a debt
     */
    async getSmartSuggestions(person: string): Promise<{
        suggestedAmount: number | null
        suggestedDueDate: Date
        trustScore: number
        amountReasoning: string
        dateReasoning: string
    }> {
        try {
            const historicalDebts = await this.getDebts()

            const amountSuggestion = suggestAmount(person, historicalDebts)
            const dateSuggestion = suggestDueDate(person, 0, historicalDebts)
            const contactStats = calculateContactStats(person, historicalDebts)

            return {
                suggestedAmount: amountSuggestion.suggestedAmount,
                suggestedDueDate: dateSuggestion.suggestedDate,
                trustScore: contactStats.trustScore,
                amountReasoning: amountSuggestion.reasoning,
                dateReasoning: dateSuggestion.reasoning
            }
        } catch (error) {
            console.error('Error getting suggestions:', error)
            return {
                suggestedAmount: null,
                suggestedDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                trustScore: 50,
                amountReasoning: 'Sin datos previos',
                dateReasoning: 'Fecha estándar: 30 días'
            }
        }
    },

    /**
     * Get payment history for a debt
     */
    async getPaymentHistory(debtId: string): Promise<DebtPayment[]> {
        try {
            const { data, error } = await supabase
                .from('debt_payments')
                .select('*')
                .eq('debt_id', debtId)
                .order('payment_date', { ascending: false })

            if (error) throw error
            return data || []
        } catch (error) {
            console.error('Error fetching payment history:', error)
            return []
        }
    },

    /**
     * Delete debt (and optionally its transactions)
     */
    async deleteDebt(id: string, deleteTransactions: boolean = false): Promise<void> {
        try {
            if (deleteTransactions) {
                // Get linked transactions
                const { data: debt } = await supabase
                    .from('debts')
                    .select('linked_transaction_id')
                    .eq('id', id)
                    .single()

                const { data: payments } = await supabase
                    .from('debt_payments')
                    .select('linked_transaction_id')
                    .eq('debt_id', id)

                // Delete transactions
                const transactionIds = [
                    debt?.linked_transaction_id,
                    ...(payments || []).map(p => p.linked_transaction_id)
                ].filter(Boolean)

                if (transactionIds.length > 0) {
                    try {
                        await withRetry(async () => {
                            const { error } = await supabase.from('transactions').delete().in('id', transactionIds)
                            if (error) throw error
                        })
                    } catch (txErr) {
                        console.warn('Transacciones vinculadas protegidas por regla de 45 días contables:', txErr)
                    }
                }
            }

            await withRetry(async () => {
                await supabase.from('debt_payments').delete().eq('debt_id', id)
                const { error } = await supabase.from('debts').delete().eq('id', id)
                if (error) throw error
            })
        } catch (error) {
            console.error('Error deleting debt:', error)
            throw error
        }
    },

    /**
     * Update an existing debt
     */
    async updateDebt(id: string, input: Partial<CreateDebtInput>): Promise<Debt> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Fetch existing debt for validation & integrity check
            const { data: existingDebt, error: fetchErr } = await supabase
                .from('debts')
                .select('*')
                .eq('id', id)
                .eq('user_id', user.id)
                .single()

            if (fetchErr || !existingDebt) throw new Error('Deuda no encontrada o sin permisos')

            const paidAmount = existingDebt.paid_amount || 0

            // 🛡️ REGLA ESTRICTA DE CONTROLAT: Candados de ciberseguridad e integridad financiera
            if (input.type && input.type !== existingDebt.type) {
                throw new Error('El tipo de registro (préstamo / deuda) no se puede modificar tras su creación')
            }

            if (paidAmount > 0) {
                if (input.currency && input.currency !== existingDebt.currency) {
                    throw new Error('No es posible cambiar la moneda de una deuda con abonos registrados')
                }
                if (input.amount !== undefined && input.amount !== existingDebt.total_amount) {
                    throw new Error(`Esta deuda ya registra abonos por ${existingDebt.currency} ${paidAmount.toFixed(2)}. El monto total no se puede modificar; registra un abono en su lugar.`)
                }
            } else {
                if (input.currency && input.currency !== existingDebt.currency) {
                    throw new Error('La moneda de un registro existente no se puede modificar')
                }
                if (input.amount !== undefined && input.amount <= 0) {
                    throw new Error('El monto debe ser mayor a 0')
                }
            }

            // Update debt record
            const debt = await withRetry(async () => {
                const { data: d, error } = await supabase
                    .from('debts')
                    .update({
                        person: input.person,
                        total_amount: paidAmount > 0 ? existingDebt.total_amount : (input.amount ?? existingDebt.total_amount),
                        type: existingDebt.type, // Preservar tipo inmutable
                        due_date: input.due_date,
                        description: input.notes,
                        interest_rate: input.interest_rate,
                        interest_type: input.interest_type,
                        currency: existingDebt.currency, // Preservar moneda inmutable
                        exchange_rate: input.exchange_rate,
                        purpose: input.purpose,
                        account_id: input.account_id,
                        start_date: input.start_date,
                        installment_count: input.installment_count,
                        installment_frequency: input.installment_frequency,
                        world: input.world
                    })
                    .eq('id', id)
                    .eq('user_id', user.id)
                    .select()
                    .single()
                if (error) throw error
                return d
            })

            // Update linked transaction if it exists
            if (debt.linked_transaction_id) {
                try {
                    const PURPOSE_LABELS: Record<string, string> = {
                        education: 'Educación',
                        investment: 'Inversión',
                        emergency: 'Emergencia',
                        consumo: 'Consumo',
                        refinance: 'Refinanciamiento',
                        operational: 'Gasto Operativo'
                    }

                    let transactionType: 'income' | 'expense' = debt.type === 'receivable' ? 'expense' : 'income'

                    // Prioritize purpose over person name
                    let description = debt.purpose
                        ? (PURPOSE_LABELS[debt.purpose] || debt.purpose)
                        : (debt.type === 'receivable' ? `Préstamo a ${debt.person}` : `Préstamo de ${debt.person}`)

                    await transactionService.updateTransaction(debt.linked_transaction_id, {
                        amount: debt.total_amount,
                        description: description,
                        currency: (debt.currency as any) || 'PEN',
                        exchange_rate: debt.exchange_rate || 1,
                        type: transactionType
                    })
                } catch (txError) {
                    console.error('Error updating linked transaction:', txError)
                    // We don't throw here to avoid failing the whole debt update if sync fails
                }
            }

            return { ...debt, amount: debt.total_amount } as Debt
        } catch (error) {
            console.error('Error updating debt:', error)
            throw error
        }
    },

    /**
     * Recalculate debt balances from payment history
     * Fixes discrepancies caused by race conditions or manual edits
     */
    async syncDebts(): Promise<{ fixed: number }> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No user')

            // 1. Get all debts with their current paid_amount
            const { data: debts } = await supabase
                .from('debts')
                .select('id, total_amount, paid_amount')
                .eq('user_id', user.id)

            if (!debts || debts.length === 0) return { fixed: 0 }

            // 2. Optimized: Get ALL payments for these debts in one query
            const debtIds = debts.map(d => d.id)
            const { data: payments } = await supabase
                .from('debt_payments')
                .select('debt_id, amount')
                .in('debt_id', debtIds)

            // 3. Calculate real paid amount for each debt
            const realPaidByDebt: Record<string, number> = {}
            if (payments) {
                payments.forEach(p => {
                    realPaidByDebt[p.debt_id] = (realPaidByDebt[p.debt_id] || 0) + Number(p.amount)
                })
            }

            // 4. Find discrepancies and fix them
            let fixedCount = 0

            // Sequential updates to ensure safety
            for (const debt of debts) {
                const realPaid = realPaidByDebt[debt.id] || 0
                const currentPaid = debt.paid_amount || 0

                // Tolerance 0.01 for float issues
                if (Math.abs(realPaid - currentPaid) > 0.01) {
                    const newStatus = realPaid >= debt.total_amount ? 'paid' : (realPaid > 0 ? 'active' : 'pending')

                    await withRetry(async () => {
                        const { error } = await supabase
                            .from('debts')
                            .update({
                                paid_amount: realPaid,
                                status: newStatus,
                                paid_at: newStatus === 'paid' ? todayLocal() : null
                            })
                            .eq('id', debt.id)
                        if (error) throw error
                    })
                    fixedCount++
                }
            }

            return { fixed: fixedCount }
        } catch (error) {
            console.error('Error auto-syncing debts:', error)
            return { fixed: 0 }
        }
    },

    /**
     * Resuelve el problema de la "fusión": devuelve las deudas personales del usuario
     * a world:'personal' si fueron marcadas como 'joint' indebidamente.
     */
    async resetMyDebtsToPersonal(): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { data, error } = await supabase
                .from('debts')
                .update({ world: 'personal' })
                .eq('user_id', user.id)
                .eq('world', 'joint')
                .select('id')

            if (error) throw error
            return (data || []).length > 0
        } catch (error) {
            console.error('Error resetting debts identity:', error)
            return false
        }
    },

    /**
     * Actualización masiva de Ámbito para Deudas.
     */
    async bulkUpdateDebtsWorld(ids: string[], world: 'personal' | 'joint'): Promise<boolean> {
        try {
            const { error } = await supabase
                .from('debts')
                .update({ world })
                .in('id', ids)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error in bulkUpdateDebtsWorld:', error)
            return false
        }
    }
}



