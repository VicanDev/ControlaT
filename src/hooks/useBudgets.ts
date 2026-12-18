// =====================================================
// useBudgets - Presupuestos con caché React Query
// Gasto real instantáneo usando useTransactionsByMonth
// Matemática blindada con roundToCent
// =====================================================

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { supabase } from '../services/supabase'
import { accountMembersService } from '../services/accountMembers'
import { useTransactionsByMonth } from './useTransactions'
import { useCurrency } from '../context/CurrencyContext'
import { convertAmount } from '../context/CurrencyContext'
import { roundToCent } from '../utils/math'
import type { Budget } from '../types'
import type { CurrencyCode } from '../types'

/**
 * Obtiene presupuestos raw (sin spent) del mes.
 * Usado por useBudgets para combinar con transacciones cacheadas.
 */
async function getBudgetsRaw(month: Date, world: 'personal' | 'joint' = 'personal'): Promise<Omit<Budget, 'spent' | 'percentage'>[]> {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('No authenticated user')

    const familyIds = await accountMembersService.getAccountFamilyIds(user.id, true)
    const start = format(new Date(month.getFullYear(), month.getMonth(), 1), 'yyyy-MM-dd')

    let query = supabase
        .from('budgets')
        .select('*, category:categories(*)')
        .eq('month', start)

    if (world === 'personal') {
        if (familyIds.length <= 1) {
            query = query.eq('user_id', user.id)
        } else {
            query = query.eq('world', 'personal').eq('user_id', user.id)
        }
    } else {
        // Modo mancomunado: traer AMBOS mundos (personal + joint) de todo el grupo
        query = query.in('world', ['personal', 'joint']).in('user_id', familyIds)
    }

    const { data, error } = await query

    if (error) throw error
    
    return (data || []) as Omit<Budget, 'spent' | 'percentage'>[]
}

/**
 * Combina presupuestos raw + transacciones del mes para calcular spent con roundToCent.
 * Usa el caché de useTransactionsByMonth → gasto real instantáneo si ya hay datos.
 */
function computeBudgetsWithSpent(
    rawBudgets: Omit<Budget, 'spent' | 'percentage'>[],
    transactions: { amount: number; category_id: string | null; currency?: string; type?: string; user_id?: string; world?: string }[],
    rates: Record<string, number>
): Budget[] {
    const expenseTxs = transactions.filter(t => t.category_id && t.type === 'expense')
    return rawBudgets.map((budget) => {
        const budgetCurrency = (budget.currency || 'PEN') as CurrencyCode
        const spent = roundToCent(
            expenseTxs
                .filter(t => {
                    const sameCat = t.category_id === budget.category_id
                    const sameWorld = t.world ? t.world === budget.world : true
                    const sameOwner = budget.world === 'personal' && t.user_id ? t.user_id === budget.user_id : true
                    return sameCat && sameWorld && sameOwner
                })
                .reduce((acc, curr) => {
                    const txCurrency = (curr.currency || 'PEN') as CurrencyCode
                    const converted = convertAmount(Number(curr.amount), txCurrency, budgetCurrency, rates)
                    return acc + converted
                }, 0)
        )
        const amount = roundToCent(budget.amount)
        const percentage = amount > 0 ? Math.min((spent / amount) * 100, 100) : 0
        return {
            ...budget,
            spent,
            percentage,
        } as Budget
    })
}

/**
 * Hook para presupuestos mensuales con React Query.
 * - Presupuestos: queryKey ['budgets', 'yyyy-MM']
 * - Transacciones: reutiliza useTransactionsByMonth (caché 5 min)
 * - Gasto real: cálculo instantáneo desde caché
 */
export function useBudgets(month: Date, world: 'personal' | 'joint' = 'personal') {
    const { rates } = useCurrency()
    const monthStr = format(month, 'yyyy-MM')
    const { data: transactions = [], isLoading: txLoading } = useTransactionsByMonth(month, world)

    const budgetsQuery = useQuery({
        queryKey: ['budgets', monthStr, world],
        queryFn: () => getBudgetsRaw(month, world),
        staleTime: 10 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: 2,
    })

    const rawBudgets = budgetsQuery.data || []
    const budgets = useMemo(
        () => computeBudgetsWithSpent(rawBudgets, transactions, rates),
        [rawBudgets, transactions, rates]
    )

    return {
        budgets,
        isLoading: budgetsQuery.isLoading || txLoading,
        refetch: budgetsQuery.refetch,
        queryKey: ['budgets', monthStr, world],
    }
}

