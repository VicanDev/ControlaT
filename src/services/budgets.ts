// ------------------------------------------------------------------
// Servicio de Presupuestos (Budgets)
// ------------------------------------------------------------------
// Este archivo maneja todas las operaciones CRUD relacionadas con los
// presupuestos mensuales de los usuarios. Interactúa directamente con
// la tabla 'budgets' en Supabase.
// ------------------------------------------------------------------

import { supabase } from './supabase'
import type { Budget } from '../types'
import { startOfMonth, endOfMonth, format } from 'date-fns'
import { accountMembersService } from './accountMembers'
import { validateBudget } from '../schemas/financial'
import type { CurrencyCode } from '../context/CurrencyContext'
import { withRetry } from '../utils/supabaseRetry'

/**
 * Helper function to convert between currencies using USD as bridge
 * Matches the logic in CurrencyContext.convertAmount()
 */
function convertAmount(
    amount: number,
    fromCurrency: CurrencyCode,
    toCurrency: CurrencyCode,
    rates: Record<string, number>
): number {
    if (fromCurrency === toCurrency) return amount

    const fromRate = rates[fromCurrency] || 1
    const toRate = rates[toCurrency] || 1

    // Convert to USD first (amount * rate = USD), then to target
    const amountInUSD = amount * fromRate
    return amountInUSD / toRate
}

export const budgetService = {
    /**
     * @param month Fecha del mes a consultar
     * @param rates Tipos de cambio actuales
     */
    async getBudgets(month: Date, rates: Record<string, number> = {}, world: 'personal' | 'joint' = 'personal'): Promise<Budget[]> {
        try {
            // Get current user
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('No authenticated user')

            // Get family group IDs (Unified View) - Force fresh to ensure visibility
            const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)

            const selectedMonthStart = format(startOfMonth(month), 'yyyy-MM-dd')
            const selectedMonthEnd = format(endOfMonth(month), 'yyyy-MM-dd')

            // 1. Obtener presupuestos (SEGÚN MUNDO)
            let budgetQuery = supabase
                .from('budgets')
                .select('*, category:categories(*)')

            if (world === 'personal') {
                // Modo Personal: Solo de este mes para el usuario actual.
                // Si el usuario no tiene pareja vinculada (es soltero / Plan Pro / Free),
                // todos sus presupuestos le pertenecen (sin filtrar world = 'personal').
                if (familyIds.length <= 1) {
                    budgetQuery = budgetQuery.eq('month', selectedMonthStart).eq('user_id', user.id)
                } else {
                    budgetQuery = budgetQuery.eq('month', selectedMonthStart).eq('world', 'personal').eq('user_id', user.id)
                }
            } else {
                // MODO MANCOMUNADO: VISIBILIDAD TOTAL ABSOLUTA (Sin restricción de mes)
                // Traemos todos los presupuestos de la historia familiar (personal + joint)
                budgetQuery = budgetQuery.in('user_id', familyIds)
            }

            const { data: budgets, error: budgetError } = await budgetQuery

            if (budgetError) throw budgetError

            // Auto-sanación en background: si no tiene pareja y hay presupuestos con 'joint', normalizarlos a 'personal'
            if (familyIds.length <= 1 && budgets && budgets.some(b => b.world === 'joint')) {
                this.resetMyBudgetsToPersonal(user.id).catch(e => console.warn('Auto-sanación de presupuestos falló:', e))
            }

            // 2. Obtener transacciones necesarias para calcular gastos
            // Determinamos el rango de fechas necesario basándonos en los presupuestos obtenidos
            
            let txQuery = supabase
                .from('transactions')
                .select('amount, category_id, type, currency, world, user_id, date')
                .eq('type', 'expense')

            if (world === 'personal') {
                txQuery = txQuery.eq('world', 'personal').eq('user_id', user.id).gte('date', selectedMonthStart).lte('date', selectedMonthEnd)
            } else {
                // En modo mancomunado traemos transacciones de toda la historia del grupo para calcular progreso de cada mes
                txQuery = txQuery.in('user_id', familyIds)
            }

            const { data: transactions, error: txError } = await txQuery

            if (txError) throw txError

            // 3. Calculate progress with CORRECT multi-currency conversion
            const budgetsWithStats = (budgets || []).map((budget) => {
                const budgetCurrency = (budget.currency || 'PEN') as CurrencyCode
                const budgetMonthStr = budget.month.substring(0, 7) // 'YYYY-MM'

                // Filtramos por categoría, MUNDO y periodo correspondiente al presupuesto
                const spent = (transactions || [])
                    .filter(t => {
                        const sameCategory = t.category_id === budget.category_id
                        const sameWorld = t.world === budget.world
                        const sameMonth = t.date.startsWith(budgetMonthStr)
                        // Si el presupuesto es personal, solo contamos gastos del mismo dueño
                        const sameOwner = budget.world === 'personal' ? t.user_id === budget.user_id : true
                        return sameCategory && sameWorld && sameMonth && sameOwner
                    })
                    .reduce((acc, curr) => {
                        const txCurrency = (curr.currency || 'PEN') as CurrencyCode
                        const txAmount = Number(curr.amount)

                        const convertedAmount = convertAmount(
                            txAmount,
                            txCurrency,
                            budgetCurrency,
                            rates
                        )

                        return acc + convertedAmount
                    }, 0)

                return {
                    ...budget,
                    spent,
                    percentage: budget.amount > 0 ? Math.min((spent / budget.amount) * 100, 100) : 0
                } as Budget
            })

            return budgetsWithStats
        } catch (error) {
            console.error('Error al obtener presupuestos:', error)
            throw error
        }
    },

    /**
     * Crea o actualiza un presupuesto.
     * 
     * MANEJO MANUAL DE CONFLICTOS:
     * Para evitar errores de base de datos por índices antiguos, 
     * realizamos la lógica de upsert manualmente por código.
     */
    /**
     * Crea o actualiza un presupuesto.
     * 
     * PERMITE COEXISTENCIA:
     * Ahora el sistema permite que un usuario tenga un presupuesto 'personal'
     * y uno 'joint' para la misma categoría y mes sin que se sobrescriban.
     */
    async upsertBudget(budget: { id?: string; category_id: string; amount: number; month: Date | string; user_id: string; currency?: string; world?: 'personal' | 'joint' }) {
        try {
            const monthDate = typeof budget.month === 'string'
                ? new Date(budget.month + (budget.month.length === 10 ? 'T00:00:00' : ''))
                : budget.month
            const monthStr = format(startOfMonth(monthDate), 'yyyy-MM-dd')
            const targetWorld = budget.world ?? 'personal'

            // 1. Validar entrada
            const validation = validateBudget({
                category_id: budget.category_id,
                amount: budget.amount,
                period: 'monthly',
                user_id: budget.user_id
            })

            if (!validation.success) {
                const error = validation.error.issues[0]
                throw new Error(`Validación fallida: ${error.message}`)
            }

            // 2. Ejecutar upsert inteligente
            const data = await withRetry(async () => {
                // Si tenemos el ID explícito (estamos editando un presupuesto existente)
                if (budget.id) {
                    const { data: updated, error: updateError } = await supabase
                        .from('budgets')
                        .update({
                            category_id: validation.data.category_id,
                            amount: validation.data.amount,
                            currency: budget.currency || 'PEN',
                            world: targetWorld
                        })
                        .eq('id', budget.id)
                        .select()
                        .single()
                    
                    if (updateError) throw updateError
                    return updated
                }

                // Buscamos si ya existe exacto: (usuario + cat + mes)
                const { data: exactMatch } = await supabase
                    .from('budgets')
                    .select('id')
                    .eq('user_id', budget.user_id)
                    .eq('category_id', budget.category_id)
                    .eq('month', monthStr)
                    .maybeSingle()

                if (exactMatch) {
                    // Actualizar el existente
                    const { data: updated, error: updateError } = await supabase
                        .from('budgets')
                        .update({
                            amount: validation.data.amount,
                            currency: budget.currency || 'PEN',
                            world: targetWorld
                        })
                        .eq('id', exactMatch.id)
                        .select()
                        .single()
                    
                    if (updateError) throw updateError
                    return updated
                }

                // SI NO EXISTE: Insertamos uno nuevo
                const { data: inserted, error: insertError } = await supabase
                    .from('budgets')
                    .insert({
                        category_id: validation.data.category_id,
                        amount: validation.data.amount,
                        month: monthStr,
                        user_id: validation.data.user_id,
                        currency: budget.currency || 'PEN',
                        world: targetWorld
                    })
                    .select()
                    .single()
                
                if (insertError) throw insertError
                return inserted
            })
            
            return data
        } catch (error) {
            console.error('Error al guardar presupuesto:', error)
            throw error
        }
    },

    async deleteBudget(id: string) {
        await withRetry(async () => {
            const { error } = await supabase.from('budgets').delete().eq('id', id)
            if (error) throw error
        })
    },

    /**
     * Determina el mundo por defecto según el modo de la vista
     */
    getDefaultWorld(mode: 'personal' | 'joint'): 'personal' | 'joint' {
        return mode
    },

    /**
     * Auto-Saneamiento: Devuelve a 'personal' los presupuestos que NO deberían ser 'joint'.
     * Un presupuesto es personal si fue creado por el usuario pero marcado como 'joint' 
     * erróneamente durante la migración o creación forzada.
     */
    async resetMyBudgetsToPersonal(userId: string): Promise<void> {
        const { error } = await supabase
            .from('budgets')
            .update({ world: 'personal' })
            .eq('user_id', userId)
            .eq('world', 'joint')

        if (error) {
            console.error('Error en resetMyBudgetsToPersonal:', error)
            throw error
        }
    },

    /**
     * Rescate Quirúrgico: Migra múltiples presupuestos marcados como 'personal' a un mundo específico.
     * Útil para reparar errores de creación de identidad recientes.
     */
    async bulkUpdateBudgetsWorld(goalIds: string[], world: 'personal' | 'joint'): Promise<boolean> {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return false

            const { error } = await supabase
                .from('budgets')
                .update({ world })
                .in('id', goalIds)
                .eq('user_id', user.id)

            if (error) throw error
            return true
        } catch (error) {
            console.error('Error in bulkUpdateBudgetsWorld:', error)
            return false
        }
    }
}
