/**
 * =====================================================
 * CONTROLAT - AGENTE AJUSTADOR DE METAS (Fase 3)
 * Ajustar metas según capacidad real de ahorro (regla 30%).
 * Si meta.mensual_requerido > capacidad → sugerir extender plazo o reducir monto.
 * Si ahorra consistentemente con margen → sugerir nueva meta o aumentar aporte.
 * =====================================================
 */

import type { Subscription, Transaction } from '../../../types'
import type { Goal } from '../../../services/goals'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount, getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { differenceInMonths, addMonths } from 'date-fns'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { GoalAdjusterPayload, SuggestNewGoalPayload } from './types'

const AGENT_ID = 'smart-goal-adjuster'
const AGENT_NAME = 'Ajustador de Metas'
const SAVINGS_RATE = 0.3
const LOOKBACK_MONTHS = 3
const SURPLUS_THRESHOLD_PERCENT = 20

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

function getMonthlyRequiredForGoal(
    goal: Goal,
    targetCurrency: CurrencyCode,
    rates: Record<string, number>
): { monthly: number; monthsLeft: number } | null {
    const today = parseDateLocal(todayLocal())
    const deadline = goal.deadline ? parseDateLocal(goal.deadline.split('T')[0]) : null
    if (!deadline || deadline <= today) return null
    const remaining = roundToCent(Number(goal.target_amount) - Number(goal.current_amount))
    if (remaining <= 0) return null
    const monthsLeft = Math.max(1, differenceInMonths(deadline, today))
    const goalCur = (goal.currency || 'PEN') as CurrencyCode
    const remainingInTarget = convertAmount(remaining, goalCur, targetCurrency, rates)
    return { monthly: roundToCent(remainingInTarget / monthsLeft), monthsLeft }
}

export const smartGoalAdjusterAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 13,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const symbol = getCurrencySymbol(ctx.currency)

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
        const capacityMonthly = roundToCent((monthlyIncome - monthlyRecurring) * SAVINGS_RATE)

        if (capacityMonthly <= 0 && ctx.goals.length === 0) return results

        let totalMonthlyGoals = 0
        for (const goal of ctx.goals) {
            const info = getMonthlyRequiredForGoal(goal, ctx.currency, ctx.rates)
            if (!info) continue
            totalMonthlyGoals += info.monthly
            if (info.monthly > capacityMonthly && capacityMonthly > 0) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'warning',
                    title: `Meta "${goal.name}" requiere más del 30% de ${ctx.p('tu', 'su')} capacidad`,
                    description: `Para alcanzar esta meta necesitas ${symbol} ${info.monthly.toFixed(2)}/mes, pero ${ctx.p('tu', 'su')} capacidad de ahorro sugerida (30% del sobrante tras suscripciones) es ${symbol} ${capacityMonthly.toFixed(2)}/mes. Considera extender la fecha límite o reducir el monto objetivo.`,
                    metric: `${symbol} ${info.monthly.toFixed(2)}/mes`,
                    payload: {
                        goalId: goal.id,
                        goalName: goal.name,
                        monthlyRequired: info.monthly,
                        capacityMonthly,
                        suggestion: 'extend_deadline',
                    } as GoalAdjusterPayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        totalMonthlyGoals = roundToCent(totalMonthlyGoals)
        const surplus = roundToCent(capacityMonthly - totalMonthlyGoals)

        // Guardia: solo sugerir "ahorrar más" si existe al menos una meta con plazo futuro
        // y monto pendiente. Si todas las metas están vencidas o completadas, el mensaje
        // de "aumentar el aporte" no tiene sentido.
        const today = parseDateLocal(todayLocal())
        const hasActiveGoal = ctx.goals.some(g => {
            const remaining = Number(g.target_amount) - Number(g.current_amount)
            if (remaining <= 0) return false
            const deadline = g.deadline ? parseDateLocal(g.deadline.split('T')[0]) : null
            return deadline !== null && deadline > today
        })

        if (
            surplus > capacityMonthly * (SURPLUS_THRESHOLD_PERCENT / 100) &&
            capacityMonthly > 0 &&
            hasActiveGoal
        ) {
            const surplusPct = capacityMonthly > 0 ? roundToCent((surplus / capacityMonthly) * 100) : 0
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'info',
                title: `${ctx.p('Tienes', 'Tienen')} margen para ahorrar más`,
                description: `${ctx.p('Tu', 'Su')} capacidad de ahorro (30% del sobrante tras suscripciones) es ${symbol} ${capacityMonthly.toFixed(2)}/mes y actualmente ${ctx.p('destinas', 'destinan')} ${symbol} ${totalMonthlyGoals.toFixed(2)}/mes a metas. ${ctx.p('Podrías', 'Podrían')} aumentar el aporte en ${symbol} ${surplus.toFixed(2)}/mes para llegar antes a ${ctx.p('tu', 'su')} objetivo.`,
                metric: `${symbol} ${surplus.toFixed(2)}/mes de margen`,
                payload: {
                    capacityMonthly,
                    currentMonthlyGoals: totalMonthlyGoals,
                    surplusPercent: surplusPct,
                } as SuggestNewGoalPayload,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}
