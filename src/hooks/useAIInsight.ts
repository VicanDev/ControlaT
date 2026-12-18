// =====================================================
// CONTROLAT - AI INSIGHTS HOOK  
// React hook para usar IA con fallback automático
// =====================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { aiOrchestrator } from '../services/aiOrchestrator'
import { transactionService } from '../services/transactions'
import toast from 'react-hot-toast'
import { useCurrency } from '../context/CurrencyContext'

/**
 * Hook para obtener insight de IA
 */
export function useAIInsight(userId: string | undefined) {
    const { currency } = useCurrency()
    return useQuery({
        queryKey: ['ai-insight', userId],
        queryFn: async () => {
            if (!userId) throw new Error('No user ID')

            // Obtener transacciones del último mes
            const transactions = await transactionService.getTransactions()
            const lastMonth = transactions.slice(0, 50) // Últimas 50 transacciones

            // Generar insight con fallback automático
            return await aiOrchestrator.generateInsight(userId, lastMonth, currency)
        },
        enabled: !!userId,
        staleTime: 1000 * 60 * 60, // 1 hora
        gcTime: 1000 * 60 * 60 * 24, // 24 horas (formerly cacheTime)
        retry: 1, // Solo 1 retry
    })
}

/**
 * Hook para refrescar insight (forzar regeneración)
 */
export function useRefreshInsight() {
    const queryClient = useQueryClient()
    const { currency } = useCurrency()

    return useMutation({
        mutationFn: async (userId: string) => {
            const transactions = await transactionService.getTransactions()
            const lastMonth = transactions.slice(0, 50)

            return await aiOrchestrator.generateInsight(userId, lastMonth, currency)
        },
        onSuccess: (data, userId) => {
            queryClient.setQueryData(['ai-insight', userId], data)
            toast.success('Insight actualizado')
        },
        onError: () => {
            toast.error('Error al actualizar insight')
        }
    })
}

/**
 * Hook para obtener estado del sistema de IA
 */
export function useAIStatus() {
    return aiOrchestrator.getStatus()
}
