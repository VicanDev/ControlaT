/**
 * =====================================================
 * CONTROLAT - AGENTE DETECTOR DE DERIVA (Fase 4)
 * Detecta tendencia: categoría se sale del patrón (no solo pico puntual).
 * SMA(3 meses) vs últimos 2 meses. Si ambos > SMA * 1.25 → "Gastos en {categoría} han subido 25% en 2 meses."
 * =====================================================
 */

import type { Transaction } from '../../../types'
import { getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { subMonths, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { CategoryDriftPayload } from './types'

const AGENT_ID = 'category-drift-detector'
const AGENT_NAME = 'Detector de Deriva'
const SMA_MONTHS = 3
const CONSECUTIVE_MONTHS = 2
const DRIFT_THRESHOLD = 1.25
/**
 * Desviación absoluta mínima por mes (en moneda base del contexto) para disparar la alerta.
 * Evita alertas de deriva cuando el gasto mensual es pequeño (ej. S/2 → S/2.5 = 25% pero S/0.50 de diferencia).
 */
const MIN_ABSOLUTE_DRIFT_AMOUNT = 5

function getMonthKey(d: Date): string {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
}

/** Totales mensuales por categoría en moneda base (usando tasa histórica guardada en cada transacción).
 * Se usa la tasa almacenada (exchange_rate) en lugar de tasas vivas para que variaciones de
 * tipo de cambio no sean interpretadas como deriva en el gasto. */
function getMonthlyTotalsByCategory(
    transactions: Transaction[],
    numMonths: number
): Record<string, Record<string, number>> {
    const today = parseDateLocal(todayLocal())
    const out: Record<string, Record<string, number>> = {}

    for (let i = 0; i < numMonths; i++) {
        const monthStart = startOfMonth(subMonths(today, i))
        const monthEnd = endOfMonth(monthStart)
        const key = getMonthKey(monthStart)

        const inMonth = transactions.filter(t => {
            if (t.type !== 'expense') return false
            // Blindaje: excluir transferencias internas. Un traspaso no es gasto real
            // en ninguna categor\u00eda y no debe mover el promedio hist\u00f3rico mensual.
            if (t.mirror_of != null) return false
            const d = parseDateLocal(t.date)
            return isWithinInterval(d, { start: monthStart, end: monthEnd })
        })

        for (const t of inMonth) {
            const cat = t.category?.name || 'Sin categoría'
            // Usar tasa histórica guardada: amount * exchange_rate = monto en moneda base
            const rate = Number(t.exchange_rate)
            const amt = roundToCent(Number(t.amount) * (rate > 0 ? rate : 1))
            if (!out[cat]) out[cat] = {}
            out[cat][key] = roundToCent((out[cat][key] || 0) + amt)
        }
    }

    return out
}

export const categoryDriftDetectorAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 11,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const expenses = ctx.transactions.filter(t => t.type === 'expense')
        if (expenses.length < 10) return results

        const symbol = getCurrencySymbol(ctx.currency)
        const totalMonths = SMA_MONTHS + CONSECUTIVE_MONTHS
        const byCategoryByMonth = getMonthlyTotalsByCategory(
            ctx.transactions,
            totalMonths
        )

        const today = parseDateLocal(todayLocal())
        const monthKeys: string[] = []
        for (let i = 0; i < totalMonths; i++) {
            monthKeys.push(getMonthKey(startOfMonth(subMonths(today, i))))
        }
        const [recentMonth2, recentMonth1, smaMonth3, smaMonth2, smaMonth1] = monthKeys

        for (const [categoryName, byMonth] of Object.entries(byCategoryByMonth)) {
            const m1 = byMonth[smaMonth1] ?? 0
            const m2 = byMonth[smaMonth2] ?? 0
            const m3 = byMonth[smaMonth3] ?? 0
            const sma = roundToCent((m1 + m2 + m3) / SMA_MONTHS)
            if (sma <= 0) continue

            const r1 = byMonth[recentMonth1] ?? 0
            const r2 = byMonth[recentMonth2] ?? 0
            if (r1 >= sma * DRIFT_THRESHOLD && r2 >= sma * DRIFT_THRESHOLD) {
                const avgRecent = roundToCent((r1 + r2) / CONSECUTIVE_MONTHS)
                const increasePercent = roundToCent(((avgRecent - sma) / sma) * 100)
                const absoluteIncrease = roundToCent(avgRecent - sma)

                // Guardia: ignorar derivas con diferencia absoluta insignificante
                // (ej. S/2/mes → S/2.5/mes = 25% pero solo S/0.50 de diferencia real)
                if (absoluteIncrease < MIN_ABSOLUTE_DRIFT_AMOUNT) continue

                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: increasePercent >= 50 ? 'warning' : 'info',
                    title: `Gastos en "${categoryName}" han subido`,
                    description: `En los últimos 2 meses el gasto mensual en ${categoryName} es de ${symbol} ${avgRecent.toFixed(2)}, un ${increasePercent}% por encima de ${ctx.p('tu', 'su')} promedio anterior (${symbol} ${sma.toFixed(2)}/mes). Revisa si es una tendencia que ${ctx.p('quieres', 'quieren')} mantener.`,
                    metric: `+${increasePercent}%`,
                    change: increasePercent,
                    payload: {
                        categoryName,
                        sma3Months: sma,
                        month1Total: r1,
                        month2Total: r2,
                        increasePercent,
                    } as CategoryDriftPayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        return results
    },
}
