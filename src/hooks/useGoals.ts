// =====================================================
// CONTROLAT - useGoals Hook
// Provides cached goals data using React Query
// =====================================================

import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { goalService } from '../services/goals'
import type { Goal } from '../services/goals'

/**
 * Hook para obtener metas con caché y soporte de Mundos (Personal/Joint).
 * Solo hace la query cuando el usuario está autenticado.
 */
export function useGoals(world?: 'personal' | 'joint') {
    const { user } = useAuth()
    return useQuery<Goal[], Error>({
        queryKey: ['goals', user?.id, world],
        queryFn: () => goalService.getGoals(world) as Promise<Goal[]>,
        staleTime: 10 * 1000,   // 10s: frescura inmediata
        gcTime: 10 * 60 * 1000,
        enabled: !!user?.id,
        refetchOnWindowFocus: true,
        retry: 2,
    })
}
