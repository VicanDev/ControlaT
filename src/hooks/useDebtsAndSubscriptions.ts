// =====================================================
// CONTROLAT - useDebtsAndSubscriptions Hooks
// Provides cached debt and subscription data using React Query
// =====================================================

import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { debtService } from '../services/debts'
import { subscriptionService } from '../services/subscriptions'
import { goalService } from '../services/goals'
import type { Debt } from '../types/debt'
import type { Subscription } from '../types'

/**
 * Hook para obtener deudas con caché automático (5 minutos).
 * Solo hace la query cuando el usuario está autenticado.
 */
export function useDebts(world?: 'personal' | 'joint') {
    const { user } = useAuth()
    return useQuery<Debt[], Error>({
        queryKey: ['debts', user?.id, world],
        queryFn: () => debtService.getDebts(world),
        staleTime: 10 * 1000,   // 10s: frescura inmediata ante cambios concurrentes
        gcTime: 10 * 60 * 1000,
        enabled: !!user?.id,
        refetchOnWindowFocus: true, 
        retry: 2,                    
    })
}

export function useSubscriptions(world?: 'personal' | 'joint') {
    const { user } = useAuth()
    return useQuery<Subscription[], Error>({
        queryKey: ['subscriptions', user?.id, world],
        queryFn: () => subscriptionService.getSubscriptions(world),
        staleTime: 5 * 1000,
        gcTime: 10 * 60 * 1000,
        enabled: !!user?.id, 
        refetchOnWindowFocus: true, 
        refetchOnMount: 'always',
    })
}

/**
 * Hook para obtener metas con caché y sincronización en tiempo real.
 * Filtra por 'personal' o 'joint' según el parámetro world.
 */
export function useGoals(world?: 'personal' | 'joint') {
    const { user } = useAuth()
    return useQuery<any[], Error>({
        queryKey: ['goals', user?.id, world],
        queryFn: () => goalService.getGoals(world),
        staleTime: 10 * 1000,
        gcTime: 15 * 60 * 1000,
        enabled: !!user?.id,
        refetchOnWindowFocus: true, 
    })
}
