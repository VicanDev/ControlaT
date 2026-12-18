import { useQuery } from '@tanstack/react-query'
import { supabase } from '../services/supabase'
import { useAuth } from '../context/AuthContext'
import { useCurrency } from '../context/CurrencyContext'

export interface FinanceOverview {
    net_worth: number
    total_payable: number
    total_receivable: number
    next_payment: number
    bank_debts_count: number
    income: number
    expense: number
    transaction_count: number
    multicurrency_data: Record<string, {
        assets: number
        liabilities: number
        receivables: number
        net_worth: number
    }>
    currency: string
    calculated_at: string
}

export function useFinanceOverview(userIds: string[], startDate: string, endDate: string, world: 'personal' | 'joint' = 'personal') {
    const { user } = useAuth()
    const { currency: targetCurrency, rates } = useCurrency()
    const targetRate = rates[targetCurrency as keyof typeof rates] || 1

    return useQuery({
        queryKey: ['finance-overview', userIds.join(','), targetCurrency, startDate, endDate, world],
        queryFn: async (): Promise<FinanceOverview> => {
            if (!user || userIds.length === 0) throw new Error('No user or user IDs provided')

            const { data, error } = await supabase.rpc('get_unified_finance_overview', {
                p_user_ids: userIds,
                p_target_currency: targetCurrency,
                p_target_rate: targetRate,
                p_start_date: startDate,
                p_end_date: endDate,
                p_world: world
            })

            if (error) {
                console.error('Error fetching finance overview:', error)
                throw error
            }

            return data as FinanceOverview
        },
        enabled: !!user && !!targetCurrency && !!startDate && !!endDate,
        staleTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false, // Prevent jarring updates on mobile app switch
    })
}
