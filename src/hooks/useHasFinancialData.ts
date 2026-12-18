// =====================================================
// useHasFinancialData - Bloqueo de moneda base
// Si el usuario tiene datos financieros, la moneda no se puede cambiar
// =====================================================

import { useQuery } from '@tanstack/react-query'
import { supabase } from '../services/supabase'

/**
 * Verifica si el usuario tiene datos financieros (transacciones, cuentas,
 * deudas, suscripciones o metas). Si tiene alguno, la moneda base queda bloqueada.
 */
export function useHasFinancialData(userId: string | undefined) {
    return useQuery({
        queryKey: ['hasFinancialData', userId],
        queryFn: async () => {
            if (!userId) return false

            const checks = await Promise.all([
                supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
                supabase.from('accounts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
                supabase.from('debts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
                supabase.from('subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
                supabase.from('goals').select('id', { count: 'exact', head: true }).eq('user_id', userId),
            ])

            const counts = checks.map((r) => r.count ?? 0)
            return counts.some((c) => c > 0)
        },
        enabled: !!userId,
        staleTime: 60 * 1000, // 1 min
    })
}
