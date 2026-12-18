/**
 * =====================================================
 * CONTROLAT - AGENTE REBALANCEO PREDICTIVO (Fase 3)
 * Proyección de flujo de caja a 30/60/90 días.
 * Si proyección < 0 en 60 días → alerta reducir aporte/diferir gasto.
 * Si excedente > 20% ingresos → sugerir aumentar aporte a meta.
 * =====================================================
 */

import type { Account, Subscription, Transaction } from '../../../types'
import type { Goal } from '../../../services/goals'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount, getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { differenceInMonths, addMonths } from 'date-fns'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { RebalancePayload } from './types'

const AGENT_ID = 'predictive-rebalancing'
const AGENT_NAME = 'Rebalanceo Predictivo'
const LOOKBACK_MONTHS = 3
const SURPLUS_PERCENT = 20

function getTotalBalance(
    accounts: Account[],
    targetCurrency: CurrencyCode,
    rates: Record<string, number>
): number {
    let total = 0
    for (const a of accounts) {
        const bal = Number(a.balance ?? 0)
        const accCur = (a.currency || 'PEN') as CurrencyCode
        const converted = convertAmount(bal, accCur, targetCurrency, rates)
        if (a.type === 'credit') {
            total = roundToCent(total - converted)
        } else {
            total = roundToCent(total + converted)
        }
    }
    return total
}

function getMonthlyIncomeInCurrency(
    transactions: Transaction[],
    targetCurrency: CurrencyCode,
    rates: Record<string, number>,
    months: number
): number {
    const today = parseDateLocal(todayLocal())
    const start = addMonths(today, -months)
    const incomeTx = transactions.filter(t => {
        if (t.type !== 'income') return false
        // Blindaje: el lado espejo de una transferencia interna genera un "ingreso" falso
        // en la cuenta destino. No debe sumarse al ingreso real del usuario.
        if (t.mirror_of != null) return false
        const d = parseDateLocal(t.date)
        return d >= start && d <= today
    })
    let sum = 0
    for (const t of incomeTx) {
        const txCur = (t.currency || 'PEN') as CurrencyCode
        sum += convertAmount(Number(t.amount), txCur, targetCurrency, rates)
    }
    return months > 0 ? roundToCent(sum / months) : 0
}

function getMonthlyRecurringInCurrency(
    subscriptions: Subscription[],
    targetCurrency: CurrencyCode,
    rates: Record<string, number>
): number {
    let sum = 0
    for (const s of subscriptions.filter(s => s.active)) {
        const subCur = (s.currency || 'PEN') as CurrencyCode
        const amt = convertAmount(Number(s.amount), subCur, targetCurrency, rates)
        sum += s.frequency === 'yearly' ? roundToCent(amt / 12) : amt
    }
    return roundToCent(sum)
}

function getMonthlyGoalsInCurrency(
    goals: Goal[],
    targetCurrency: CurrencyCode,
    rates: Record<string, number>
): { total: number; topGoalName?: string } {
    const today = parseDateLocal(todayLocal())
    let total = 0
    let topMonthly = 0
    let topGoalName: string | undefined
    for (const g of goals) {
        const remaining = Math.max(0, roundToCent(Number(g.target_amount) - Number(g.current_amount)))
        // Blindaje: coerce a 0 para evitar requerimientos mensuales negativos
        // si la meta ya fue sobrefinanciada (current_amount > target_amount).
        if (remaining <= 0) continue
        const deadline = g.deadline ? parseDateLocal(g.deadline.split('T')[0]) : null
        if (!deadline || deadline <= today) continue
        const monthsLeft = Math.max(1, differenceInMonths(deadline, today))
        const goalCur = (g.currency || 'PEN') as CurrencyCode
        const remainingInTarget = convertAmount(remaining, goalCur, targetCurrency, rates)
        const monthly = roundToCent(remainingInTarget / monthsLeft)
        total += monthly
        if (monthly > topMonthly) {
            topMonthly = monthly
            topGoalName = g.name
        }
    }
    return { total: roundToCent(total), topGoalName }
}

export const predictiveRebalancingAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 12,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const symbol = getCurrencySymbol(ctx.currency)

        const balance = getTotalBalance(ctx.accounts, ctx.currency, ctx.rates)
        const monthlyIncome = getMonthlyIncomeInCurrency(
            ctx.transactions,
            ctx.currency,
            ctx.rates,
            LOOKBACK_MONTHS
        )
        const monthlyRecurring = getMonthlyRecurringInCurrency(
            ctx.subscriptions,
            ctx.currency,
            ctx.rates
        )
        const { total: monthlyGoals, topGoalName } = getMonthlyGoalsInCurrency(
            ctx.goals,
            ctx.currency,
            ctx.rates
        )

        const projection30 = roundToCent(
            balance + monthlyIncome * 1 - (monthlyRecurring + monthlyGoals) * 1
        )
        const projection60 = roundToCent(
            balance + monthlyIncome * 2 - (monthlyRecurring + monthlyGoals) * 2
        )
        const projection90 = roundToCent(
            balance + monthlyIncome * 3 - (monthlyRecurring + monthlyGoals) * 3
        )

        const payload: RebalancePayload = {
            projection30,
            projection60,
            projection90,
            balance,
            monthlyIncome,
            monthlyRecurring,
            monthlyGoals,
            topGoalName,
        }

        // Guardia de datos mínimos:
        // Sin ingresos registrados en los últimos 3 meses, la proyección es
        // matemáticamente incorrecta (siempre negativa). No disparar alertas.
        if (monthlyIncome <= 0 && ctx.goals.length === 0) return results
        if (monthlyIncome <= 0) {
            // Solo existe información de compromisos, no de ingresos → no proyectar.
            return results
        }

        if (projection60 < 0) {
            const suggestion = topGoalName
                ? `Considera reducir el aporte a la meta "${topGoalName}" o posponer algún gasto recurrente.`
                : 'Considera reducir gastos recurrentes o suscripciones para no quedar en negativo.'
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: projection60 < projection30 ? 'critical' : 'warning',
                title: 'Proyección negativa en 60 días',
                description: `Con ${ctx.p('tu', 'su')} ingreso promedio de ${symbol} ${monthlyIncome.toFixed(2)}/mes y ${ctx.p('tus', 'sus')} compromisos actuales (suscripciones + metas: ${symbol} ${(monthlyRecurring + monthlyGoals).toFixed(2)}/mes), en ~2 meses ${ctx.p('podrías quedar', 'podrían quedar')} en negativo (${symbol} ${projection60.toFixed(2)}). ${suggestion}`,
                metric: `${symbol} ${projection60.toFixed(2)}`,
                payload: { ...payload },
                generatedAt: new Date().toISOString(),
            })
        }

        if (monthlyIncome > 0 && projection90 > monthlyIncome * (1 + SURPLUS_PERCENT / 100)) {
            const surplus = roundToCent(projection90 - monthlyIncome)
            const goalToSuggest = ctx.goals.find(g => {
                const remaining = Number(g.target_amount) - Number(g.current_amount)
                return remaining > 0 && g.deadline && parseDateLocal(g.deadline.split('T')[0]) > parseDateLocal(todayLocal())
            })
            const suggestIncreaseGoalName = goalToSuggest?.name
            if (suggestIncreaseGoalName) {
                payload.suggestIncreaseGoalName = suggestIncreaseGoalName
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'info',
                    title: `${ctx.p('Tienes', 'Tienen')} margen para ahorrar más`,
                    description: `${ctx.p('Tu', 'Su')} proyección a 90 días deja un excedente de ${symbol} ${surplus.toFixed(2)} (más del ${SURPLUS_PERCENT}% de ${ctx.p('tu', 'su')} ingreso mensual). Considera aumentar el aporte a la meta "${suggestIncreaseGoalName}" para alcanzarla antes.`,
                    metric: `${symbol} ${surplus.toFixed(2)}`,
                    payload: { ...payload },
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        return results
    },
}
