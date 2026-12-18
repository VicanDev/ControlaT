// =====================================================
// useReportsData - Reportes con React Query
// Carga asíncrona de transacciones por rango de fechas
// =====================================================

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { differenceInCalendarDays, endOfDay, format, startOfDay, subDays } from 'date-fns'
import { transactionService } from '../services/transactions'

export interface DateRangePreset {
    id: string
    label: string
    getRange: (today: Date) => { start: Date; end: Date; prevStart: Date; prevEnd: Date }
}

/** Orden: del periodo más habitual al más amplio; el primero alinea con el default típico (`this_month`) y el chip activo se ve sin desplazar. */
export const DATE_PRESETS: DateRangePreset[] = [
    {
        id: 'this_month',
        label: 'Este mes',
        getRange: (today) => {
            const start = new Date(today.getFullYear(), today.getMonth(), 1)
            const end = new Date(today)
            const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
            const prevStart = new Date(prevMonth.getFullYear(), prevMonth.getMonth(), 1)
            const prevEnd = new Date(prevMonth.getFullYear(), prevMonth.getMonth() + 1, 0)
            return { start, end, prevStart, prevEnd }
        },
    },
    {
        id: 'last_month',
        label: 'Mes pasado',
        getRange: (today) => {
            const prevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
            const start = new Date(prevMonth.getFullYear(), prevMonth.getMonth(), 1)
            const end = new Date(prevMonth.getFullYear(), prevMonth.getMonth() + 1, 0)
            const prevPrevMonth = new Date(today.getFullYear(), today.getMonth() - 2, 1)
            const prevStart = new Date(prevPrevMonth.getFullYear(), prevPrevMonth.getMonth(), 1)
            const prevEnd = new Date(prevPrevMonth.getFullYear(), prevPrevMonth.getMonth() + 1, 0)
            return { start, end, prevStart, prevEnd }
        },
    },
    {
        id: 'last_3_months',
        label: 'Últimos 3 meses',
        getRange: (today) => {
            const end = new Date(today)
            const start = new Date(today)
            start.setDate(start.getDate() - 90)
            const prevEnd = new Date(start)
            prevEnd.setDate(prevEnd.getDate() - 1)
            const prevStart = new Date(prevEnd)
            prevStart.setDate(prevStart.getDate() - 90)
            return { start, end, prevStart, prevEnd }
        },
    },
    {
        id: 'this_year',
        label: 'Este año',
        getRange: (today) => {
            const start = new Date(today.getFullYear(), 0, 1)
            const end = new Date(today)
            const prevStart = new Date(today.getFullYear() - 1, 0, 1)
            const prevEnd = new Date(today.getFullYear() - 1, 11, 31)
            return { start, end, prevStart, prevEnd }
        },
    },
]

export const REPORTS_CUSTOM_PRESET_ID = 'custom' as const

function resolveReportRanges(presetId: string, customRange: { start: Date; end: Date } | null) {
    const today = new Date()
    if (presetId === REPORTS_CUSTOM_PRESET_ID) {
        if (!customRange) {
            const fallback = DATE_PRESETS.find((p) => p.id === 'this_month') ?? DATE_PRESETS[0]
            return fallback.getRange(today)
        }
        let start = startOfDay(customRange.start)
        let end = endOfDay(customRange.end)
        if (start > end) {
            const s = startOfDay(customRange.end)
            const e = endOfDay(customRange.start)
            start = s
            end = e
        }
        const len = Math.max(1, differenceInCalendarDays(end, start) + 1)
        const prevPeriodEnd = subDays(start, 1)
        const prevPeriodStart = subDays(prevPeriodEnd, len - 1)
        return {
            start,
            end,
            prevStart: startOfDay(prevPeriodStart),
            prevEnd: endOfDay(prevPeriodEnd),
        }
    }

    const preset = DATE_PRESETS.find((p) => p.id === presetId) ?? DATE_PRESETS[0]
    return preset.getRange(today)
}

/**
 * Hook para cargar transacciones de reportes por rango de fechas.
 * Usa React Query para caché y carga asíncrona.
 * @param customRange — Solo aplica si presetId === 'custom'.
 */
export function useReportsData(
    presetId: string,
    customRange: { start: Date; end: Date } | null = null,
    world: 'personal' | 'joint' = 'personal',
) {
    const { start, end, prevStart, prevEnd } = useMemo(
        () => resolveReportRanges(presetId, customRange),
        [presetId, customRange],
    )

    const currentQuery = useQuery({
        queryKey: ['reports', presetId, world, format(start, 'yyyy-MM-dd'), format(end, 'yyyy-MM-dd')],
        queryFn: () => transactionService.getTransactionsByDateRange(start, end, world),
        staleTime: 2 * 60 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false, // iOS PWA: evitar doble refetch al volver (periodo actual + período anterior)
        retry: 2,
    })

    const prevQuery = useQuery({
        queryKey: ['reports-prev', presetId, world, format(prevStart, 'yyyy-MM-dd'), format(prevEnd, 'yyyy-MM-dd')],
        queryFn: () => transactionService.getTransactionsByDateRange(prevStart, prevEnd, world),
        staleTime: 2 * 60 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: 2,
    })

    const transactions = currentQuery.data ?? []
    const prevTransactions = prevQuery.data ?? []
    const isLoading = currentQuery.isLoading || prevQuery.isLoading

    const preset =
        presetId === REPORTS_CUSTOM_PRESET_ID
            ? { id: REPORTS_CUSTOM_PRESET_ID, label: 'Personalizado', getRange: () => ({ start, end, prevStart, prevEnd }) }
            : DATE_PRESETS.find((p) => p.id === presetId) ?? DATE_PRESETS[0]

    return {
        transactions,
        prevTransactions,
        isLoading,
        dateRange: { start, end, prevStart, prevEnd },
        preset,
        refetch: () => {
            currentQuery.refetch()
            prevQuery.refetch()
        },
    }
}
