// =====================================================
// React Hooks para Split Transactions
// =====================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { splitService, type SplitTransactionInput } from '../services/split'
import toast from 'react-hot-toast'

/**
 * Hook para obtener balance entre dos miembros
 */
export function useMemberBalance(
    accountOwnerId: string | undefined,
    member1Id: string | undefined,
    member2Id: string | undefined
) {
    return useQuery({
        queryKey: ['member-balance', accountOwnerId, member1Id, member2Id],
        queryFn: () => splitService.getMemberBalance(accountOwnerId!, member1Id!, member2Id!),
        enabled: !!accountOwnerId && !!member1Id && !!member2Id,
        staleTime: 1000 * 60 * 5, // 5 minutos
    })
}

/**
 * Hook para obtener resumen de deudas
 */
export function useDebtSummary(userId: string | undefined, accountOwnerId: string | undefined) {
    return useQuery({
        queryKey: ['debt-summary', userId, accountOwnerId],
        queryFn: () => splitService.getDebtSummary(userId!, accountOwnerId!),
        enabled: !!userId && !!accountOwnerId,
        staleTime: 1000 * 60 * 5,
    })
}

/**
 * Hook para dividir transacción
 */
export function useSplitTransaction() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (input: SplitTransactionInput) => splitService.splitTransaction(input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['transactions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['member-balance'] })
            queryClient.invalidateQueries({ queryKey: ['debt-summary'] })
            toast.success('Gasto dividido correctamente')
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Error al dividir gasto')
        }
    })
}
