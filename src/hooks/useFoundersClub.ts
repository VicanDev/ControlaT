/**
 * =====================================================
 * CONTROLAT - useFoundersClub
 * Hook para el módulo de ofertas Founders Club
 * =====================================================
 */

import { useQuery } from '@tanstack/react-query'
import { fetchProSubscriberCount } from '../services/foundersClub'
import { getFoundersSlotsLeft, isFoundersOfferActive } from '../config/foundersClub'

const QUERY_KEY = ['founders-club', 'pro-count']

export function useFoundersClub(options?: { enabled?: boolean }) {
    const enabled = options?.enabled !== false
    const { data: count = 0, isLoading } = useQuery({
        queryKey: QUERY_KEY,
        queryFn: fetchProSubscriberCount,
        enabled,
        staleTime: 60 * 1000, // 1 minuto - no abusar de la DB
        gcTime: 5 * 60 * 1000,
    })

    const slotsLeft = getFoundersSlotsLeft(count)
    const isActive = isFoundersOfferActive(count)

    return {
        proCount: count,
        slotsLeft,
        isFoundersOfferActive: isActive,
        isLoading,
    }
}
