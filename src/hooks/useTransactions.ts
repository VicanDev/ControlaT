// =====================================================
// CONTROLAT - useTransactions Hook
// Provides cached transaction data using React Query
// =====================================================

import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { transactionService } from '../services/transactions'
import type { Transaction } from '../types'

interface UseTransactionsOptions {
    limit?: number
    enabled?: boolean
    world?: 'personal' | 'joint'
}

/**
 * Hook para obtener transacciones con caché automático (5 minutos).
 * Filtra estrictamente por el mundo activo (personal o joint).
 * @param options - { limit, enabled, world }
 */
export function useTransactions(options: UseTransactionsOptions = {}) {
    const { limit = 100, enabled = true, world = 'personal' } = options

    return useQuery<Transaction[], Error>({
        queryKey: ['transactions', limit, world],
        queryFn: () => transactionService.getTransactions(limit, undefined, world),
        enabled,
        staleTime: 10 * 1000, // 10 segundos
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: true,
    })
}

/**
 * Hook para obtener transacciones de un mes específico.
 * @param date - Fecha del mes a consultar
 */
export function useTransactionsByMonth(date: Date | null, world: 'personal' | 'joint' = 'personal') {
    return useQuery<Transaction[], Error>({
        queryKey: ['transactions', 'month', date ? format(date, 'yyyy-MM') : null, world],
        queryFn: () => transactionService.getTransactionsByMonth(date!, world),
        enabled: !!date,
        staleTime: 10 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: true,
    })
}

/**
 * Hook para obtener transacciones de un rango de fechas visible (para el Calendario).
 */
export function useTransactionsByDateRange(startDate: Date | null, endDate: Date | null, world: 'personal' | 'joint' = 'personal') {
    const startStr = startDate ? format(startDate, 'yyyy-MM-dd') : null
    const endStr = endDate ? format(endDate, 'yyyy-MM-dd') : null

    return useQuery<Transaction[], Error>({
        queryKey: ['transactions', 'range', startStr, endStr, world],
        queryFn: () => transactionService.getTransactionsByDateRange(startDate!, endDate!, world),
        enabled: !!startDate && !!endDate,
        staleTime: 10 * 1000,
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: true,
    })
}

/**
 * P4 Retención: fecha de la última transacción del usuario (solo personales).
 */
export function useLastPersonalTransactionDate(userId: string | undefined) {
    return useQuery<string | null, Error>({
        queryKey: ['transactions', 'last-date', userId],
        queryFn: () => (userId ? transactionService.getLastTransactionDate(userId) : Promise.resolve(null)),
        enabled: !!userId,
        staleTime: 2 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
    })
}
