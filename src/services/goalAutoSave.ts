import { supabase } from './supabase'
import { goalService, type Goal } from './goals'
import { accountService } from './accounts'
import { transactionService } from './transactions'
import { todayLocal } from '../utils/dateParser'
import { toast } from 'react-hot-toast'
import { playSound } from '../utils/soundUtils'
import { logger } from '../utils/logger'
import { getCurrencySymbol } from '../context/CurrencyContext'

export const goalAutoSaveService = {
    /**
     * Revisa todas las metas con Ahorro Automático activado (tanto del Creador como de la Pareja)
     * y ejecuta los débitos programados si la fecha actual coincide o ya pasó en el ciclo.
     */
    async checkAndProcessAutoSaveGoals(): Promise<void> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // 1. Obtener metas relevantes:
            // a) Metas creadas por el usuario donde is_auto_save = true
            // b) Metas compartidas donde partner_is_auto_save = true
            const { data: goals, error: goalsError } = await supabase
                .from('goals')
                .select('*')
                .or(`user_id.eq.${user.id},world.eq.joint`)

            if (goalsError) {
                const msg = String(goalsError.message).toLowerCase()
                if (msg.includes('does not exist') || msg.includes('column')) {
                    return
                }
                logger.warn('Error al consultar metas con auto-ahorro:', goalsError)
                return
            }

            if (!goals || goals.length === 0) return

            // 2. Obtener cuentas y categorías activas del usuario actual
            const [personalAccounts, jointAccounts, categories] = await Promise.all([
                accountService.getAccounts(user.id, 'personal'),
                accountService.getAccounts(user.id, 'joint').catch(() => []),
                transactionService.getCategories()
            ])

            const allMyAccounts = [...personalAccounts, ...(Array.isArray(jointAccounts) ? jointAccounts : [])]

            const today = new Date()
            const currentYear = today.getFullYear()
            const currentMonth = today.getMonth() // 0-11
            const currentDay = today.getDate()
            const todayStr = todayLocal()

            // Buscar categoría 'Ahorro'
            let savingCategory = categories.find(c =>
                (c.name.toLowerCase() === 'ahorro' || c.name.toLowerCase().includes('ahorro')) &&
                c.type === 'expense'
            )
            if (!savingCategory && categories.length > 0) {
                savingCategory = categories.find(c => c.type === 'expense') || categories[0]
            }

            for (const goal of goals as Goal[]) {
                // Caso A: El usuario actual es el CREADOR de la meta
                if (goal.user_id === user.id && goal.is_auto_save && goal.auto_save_amount && goal.auto_save_amount > 0) {
                    await this.processSingleAutoSave({
                        goal,
                        user,
                        accounts: allMyAccounts,
                        savingCategory,
                        today,
                        todayStr,
                        currentYear,
                        currentMonth,
                        currentDay,
                        amount: goal.auto_save_amount,
                        day: goal.auto_save_day || 1,
                        frequency: goal.auto_save_frequency || 'monthly',
                        accountId: goal.auto_save_account_id,
                        lastExecStr: goal.auto_save_last_executed,
                        isPartner: false
                    })
                }

                // Caso B: Meta COMPARTIDA y el usuario actual es la PAREJA con auto-ahorro activo
                if (goal.world === 'joint' && goal.user_id !== user.id && goal.partner_is_auto_save && goal.partner_auto_save_amount && goal.partner_auto_save_amount > 0) {
                    // Verificar que la cuenta de débito de la pareja pertenezca al usuario actual
                    const belongsToMe = allMyAccounts.some(a => a.id === goal.partner_auto_save_account_id)
                    if (belongsToMe) {
                        await this.processSingleAutoSave({
                            goal,
                            user,
                            accounts: allMyAccounts,
                            savingCategory,
                            today,
                            todayStr,
                            currentYear,
                            currentMonth,
                            currentDay,
                            amount: goal.partner_auto_save_amount,
                            day: goal.partner_auto_save_day || 1,
                            frequency: goal.partner_auto_save_frequency || 'monthly',
                            accountId: goal.partner_auto_save_account_id,
                            lastExecStr: goal.partner_auto_save_last_executed,
                            isPartner: true
                        })
                    }
                }
            }
        } catch (error) {
            logger.error('Error general en checkAndProcessAutoSaveGoals:', error)
        }
    },

    /**
     * Procesa individualmente un ahorro programado (del creador o de la pareja)
     */
    async processSingleAutoSave(params: {
        goal: Goal
        user: any
        accounts: any[]
        savingCategory: any
        today: Date
        todayStr: string
        currentYear: number
        currentMonth: number
        currentDay: number
        amount: number
        day: number
        frequency: string
        accountId?: string | null
        lastExecStr?: string | null
        isPartner: boolean
    }): Promise<void> {
        const { goal, user, accounts, savingCategory, today, todayStr, currentYear, currentMonth, currentDay, amount, day, frequency, accountId, lastExecStr, isPartner } = params

        let shouldExecute = false

        if (!lastExecStr) {
            if (currentDay >= day) shouldExecute = true
        } else {
            const lastExec = new Date(lastExecStr + 'T00:00:00')
            const lastYear = lastExec.getFullYear()
            const lastMonth = lastExec.getMonth()

            if (frequency === 'monthly') {
                const isFutureMonth = currentYear > lastYear || currentMonth > lastMonth
                if (isFutureMonth && currentDay >= day) {
                    shouldExecute = true
                }
            } else if (frequency === 'biweekly') {
                const diffTime = Math.abs(today.getTime() - lastExec.getTime())
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                if (diffDays >= 14) shouldExecute = true
            } else if (frequency === 'weekly') {
                const diffTime = Math.abs(today.getTime() - lastExec.getTime())
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                if (diffDays >= 7) shouldExecute = true
            }
        }

        if (!shouldExecute) return

        // Verificar cuenta de débito
        const sourceAccount = accounts.find(a => a.id === accountId)
        if (!sourceAccount) {
            logger.warn(`Cuenta de débito no encontrada para meta '${goal.name}' (isPartner=${isPartner})`)
            return
        }

        const goalCurrency = goal.currency || 'PEN'
        const accountCurrency = sourceAccount.currency || 'PEN'
        const saveAmountGoalCurrency = amount
        let deductionAmount = saveAmountGoalCurrency
        let exchangeRate = 1

        if (goalCurrency !== accountCurrency) {
            exchangeRate = 1
            deductionAmount = saveAmountGoalCurrency
        }

        const availableBalance = sourceAccount.type === 'credit'
            ? (sourceAccount.credit_limit || 0) - sourceAccount.balance
            : sourceAccount.balance

        if (deductionAmount > availableBalance) {
            toast.error(
                `⚠️ Saldo insuficiente para Ahorro:\nTu meta "${goal.name}" no pudo debitar ${getCurrencySymbol(accountCurrency as any)} ${deductionAmount.toLocaleString()} de ${sourceAccount.name}.`,
                {
                    duration: 8000,
                    position: 'top-right'
                }
            )
            return
        }

        try {
            // 1. Crear transacción de egreso
            const desc = isPartner 
                ? `Ahorro Automático (Pareja): ${goal.name}`
                : `Ahorro Automático: ${goal.name}`

            const txResult = await transactionService.addTransaction({
                description: desc,
                amount: deductionAmount,
                type: 'expense',
                date: todayStr,
                category_id: savingCategory?.id || null,
                account_id: sourceAccount.id,
                user_id: user.id,
                currency: accountCurrency as any,
                exchange_rate: exchangeRate
            })

            // 2. Actualizar monto acumulado de la meta y fecha de ejecución
            const newCurrentAmount = Math.round(((goal.current_amount || 0) + saveAmountGoalCurrency) * 100) / 100

            const updates: Partial<Goal> = {
                current_amount: newCurrentAmount
            }
            if (isPartner) {
                updates.partner_auto_save_last_executed = todayStr
            } else {
                updates.auto_save_last_executed = todayStr
            }

            await goalService.updateGoal(goal.id, updates)

            // 3. Registrar en historial de la meta (goal_logs)
            await goalService.registerGoalLog({
                goal_id: goal.id,
                transaction_id: txResult?.id,
                amount_goal_currency: saveAmountGoalCurrency,
                amount_source_currency: deductionAmount,
                source_currency: accountCurrency,
                exchange_rate: exchangeRate,
                description: isPartner 
                    ? `Ahorro Automático Pareja (${sourceAccount.name})`
                    : `Ahorro Automático Programado (${sourceAccount.name})`
            })

            // 4. Notificación y sonido
            toast.success(
                `🎯 ¡Ahorro Automático cumplido!\nSe transfirieron ${getCurrencySymbol(goalCurrency as any)} ${saveAmountGoalCurrency.toLocaleString()} a "${goal.name}" desde ${sourceAccount.name}.`,
                {
                    duration: 7000,
                    position: 'top-right'
                }
            )
            playSound('success')

            try {
                window.dispatchEvent(new CustomEvent('controlat-goal-autosaved', { detail: { goalId: goal.id } }))
            } catch {}

        } catch (err) {
            logger.error(`Error al procesar auto-ahorro en meta ${goal.name}:`, err)
        }
    }
}
