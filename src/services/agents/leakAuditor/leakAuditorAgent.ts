/**
 * =====================================================
 * CONTROLAT - AGENTE AUDITOR DE FUGAS
 * Detecta anomalías en gastos variables usando promedios móviles
 * Local-First | Heurístico | roundToCent
 * =====================================================
 */

import type { Transaction } from '../../../types'
import { parseDateLocal } from '../../../utils/dateParser'
import { getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { lastSma, isOutlier } from '../core/movingAverage'
import { sumExpense } from '../core/balanceUtils'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { LeakAlertPayload } from './types'

const AGENT_ID = 'leak-auditor'
const AGENT_NAME = 'Auditor de Fugas'
const OUTLIER_K = 2.5
/** Mínimo 15% de desviación para evitar falsas alertas por variaciones de céntimos */
const MIN_DEVIATION_PERCENT = 15
/** Desviación mínima absoluta (en moneda base) para ignorar ruido de redondeo */
const MIN_ABSOLUTE_DEVIATION = 1

export const leakAuditorAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 10,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        // Blindaje: excluir transferencias internas (mirror_of presente).
        // Un traspaso entre cuentas propias no es un gasto real y no debe
        // inflar el promedio móvil ni el gasto mensual histórico.
        const expenses = ctx.transactions.filter(t => t.type === 'expense' && t.mirror_of == null)

        if (expenses.length < 10) return results

        const symbol = getCurrencySymbol(ctx.currency)

        // Agrupar por categoría
        const byCategory: Record<string, Transaction[]> = {}
        expenses.forEach(t => {
            const cat = t.category?.name || 'Sin categoría'
            if (!byCategory[cat]) byCategory[cat] = []
            byCategory[cat].push(t)
        })

        // Por cada categoría con suficientes datos, calcular promedio móvil
        for (const [categoryName, txs] of Object.entries(byCategory)) {
            if (txs.length < 5) continue

            // Ordenar por fecha y obtener montos en moneda base
            const sorted = [...txs].sort((a, b) => parseDateLocal(a.date).getTime() - parseDateLocal(b.date).getTime())
            const amounts = sorted.map(t => roundToCent(Number(t.amount) * (Number(t.exchange_rate) || 1)))

            const movingAvg = lastSma(amounts, Math.min(7, amounts.length))
            const lastAmount = amounts[amounts.length - 1]

            const deviation = movingAvg > 0 ? ((lastAmount - movingAvg) / movingAvg) * 100 : 0
            const absDeviation = Math.abs(lastAmount - movingAvg)

            // Stress test: evitar falsas alertas por variaciones de céntimos
            const meetsMinDeviation = roundToCent(deviation) >= MIN_DEVIATION_PERCENT
            const meetsMinAbsolute = roundToCent(absDeviation) >= MIN_ABSOLUTE_DEVIATION

            if (movingAvg > 0 && isOutlier(lastAmount, amounts, OUTLIER_K) && lastAmount > movingAvg && meetsMinDeviation && meetsMinAbsolute) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: deviation > 50 ? 'critical' : 'warning',
                    title: `Gasto inusual en ${categoryName}`,
                    description: `Detectamos un gasto de ${symbol} ${lastAmount.toFixed(2)} que supera el promedio móvil (${symbol} ${movingAvg.toFixed(2)}) en ${deviation.toFixed(0)}%.`,
                    metric: `${symbol} ${lastAmount.toFixed(2)}`,
                    change: roundToCent(deviation),
                    payload: {
                        categoryName,
                        currentAmount: lastAmount,
                        movingAverage: movingAvg,
                        deviation: roundToCent(deviation),
                        threshold: OUTLIER_K,
                    } as LeakAlertPayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        // Insight global: gasto mensual vs promedio
        const now = new Date()
        const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
        const thisMonthTx = expenses.filter(t => {
            const d = parseDateLocal(t.date)
            return d >= thisMonthStart && d <= thisMonthEnd
        })
        const thisMonthTotal = sumExpense(thisMonthTx)
        // Promedio mensual histórico: suma por mes / cantidad de meses
        const byMonth: Record<string, number> = {}
        expenses.forEach(t => {
            const [y, m] = t.date.split('-').slice(0, 2)
            const key = `${y}-${m}`
            const amt = roundToCent(Number(t.amount) * (Number(t.exchange_rate) || 1))
            byMonth[key] = (byMonth[key] || 0) + amt
        })
        const monthlyTotals = Object.values(byMonth)
        const avgMonthly = monthlyTotals.length >= 2
            ? roundToCent(monthlyTotals.reduce((a, b) => a + b, 0) / monthlyTotals.length)
            : 0

        // Solo alertar si hay al menos 2 meses de historia, desviación >= 30% y pct >= MIN para evitar ruido
        if (thisMonthTotal > 0 && avgMonthly > 0 && monthlyTotals.length >= 2 && thisMonthTotal > avgMonthly * 1.3) {
            const pct = roundToCent(((thisMonthTotal - avgMonthly) / avgMonthly) * 100)
            if (pct >= MIN_DEVIATION_PERCENT) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'warning',
                    title: 'Gastos mensuales por encima del patrón',
                    description: `Este mes ${ctx.p('has', 'han')} gastado ${symbol} ${thisMonthTotal.toFixed(2)}, un ${pct}% por encima de ${ctx.p('tu', 'su')} promedio histórico.`,
                    metric: `${symbol} ${thisMonthTotal.toFixed(2)}`,
                    change: pct,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        return results
    },
}
