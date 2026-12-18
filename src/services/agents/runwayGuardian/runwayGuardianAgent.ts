/**
 * =====================================================
 * CONTROLAT - AGENTE GUARDIÁN (Predicción Día Cero)
 * Runway = Balance / Gasto diario promedio (últimos 30 días)
 * Resta pagos fijos (suscripciones + deudas próximos)
 * < 7 días → critical | < 15 días → warning
 * =====================================================
 */

import type { Account, Subscription } from '../../../types'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount } from '../../../context/CurrencyContext'
import { getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { subscriptionService } from '../../../services/subscriptions'
import { subDays, addDays, isWithinInterval } from 'date-fns'
import { sumExpense } from '../core/balanceUtils'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { RunwayPayload } from './types'

const AGENT_ID = 'runway-guardian'
const AGENT_NAME = 'Guardián'
const WARNING_DAYS = 15
const CRITICAL_DAYS = 7
const LOOKBACK_DAYS = 30

function getTotalBalance(accounts: Account[], targetCurrency: CurrencyCode, rates: Record<string, number>): number {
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

function getUpcomingPayments(
    subscriptions: Subscription[],
    debts: Array<{ total_amount: number; paid_amount: number; due_date?: string | null; type: string; status?: string; currency: string; exchange_rate: number }>,
    targetCurrency: CurrencyCode,
    rates: Record<string, number>,
    withinDays: number
): number {
    const today = parseDateLocal(todayLocal())
    const end = addDays(today, withinDays)
    let total = 0

    for (const sub of subscriptions.filter(s => s.active)) {
        const next = subscriptionService.getNextPaymentDate(sub)
        if (isWithinInterval(next, { start: today, end })) {
            const amt = convertAmount(Number(sub.amount), (sub.currency || 'PEN') as CurrencyCode, targetCurrency, rates)
            // Para runway usamos el monto íntegro del pago —no normalizado a mensual—
            // porque queremos saber cuánto cash real saldrá en los próximos días.
            total = roundToCent(total + amt)
        }
    }

    for (const d of debts || []) {
        if (d.type !== 'payable' || (d.status && !['pending', 'active'].includes(d.status))) continue
        const remaining = roundToCent(Number(d.total_amount) - Number(d.paid_amount))
        if (remaining <= 0) continue
        const due = d.due_date ? parseDateLocal(d.due_date.split('T')[0]) : null
        if (due && isWithinInterval(due, { start: today, end })) {
            const amt = convertAmount(remaining, d.currency as CurrencyCode, targetCurrency, rates)
            total = roundToCent(total + amt)
        }
    }
    return total
}

export const runwayGuardianAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 15,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const symbol = getCurrencySymbol(ctx.currency)

        const today = parseDateLocal(todayLocal())
        const start = subDays(today, LOOKBACK_DAYS)
        const last30Tx = ctx.transactions.filter(t => {
            const d = parseDateLocal(t.date)
            // Blindaje: excluir transferencias internas. Un traspaso entre cuentas propias
            // no es un gasto real y no debe inflar el burn rate (días de liquidez).
            return d >= start && d <= today && t.type === 'expense' && t.mirror_of == null
        })

        const dailyExpense = sumExpense(last30Tx) / (LOOKBACK_DAYS || 1)
        const dailyBurn = roundToCent(dailyExpense)

        if (dailyBurn <= 0) return results

        const balance = getTotalBalance(ctx.accounts, ctx.currency, ctx.rates)
        const upcoming = getUpcomingPayments(
            ctx.subscriptions,
            ctx.debts || [],
            ctx.currency,
            ctx.rates,
            WARNING_DAYS
        )
        const available = roundToCent(balance - upcoming)
        const runwayDays = Math.floor(available / dailyBurn)

        if (runwayDays < 0) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'critical',
                title: 'Saldo insuficiente para compromisos',
                description: `${ctx.p('Tu', 'Su')} balance (${symbol} ${balance.toFixed(2)}) es menor que los pagos próximos (${symbol} ${upcoming.toFixed(2)}). ${ctx.p('Tus', 'Sus')} gastos diarios promedian ${symbol} ${dailyBurn.toFixed(2)}.`,
                metric: `${runwayDays} días`,
                payload: { runwayDays: 0, dailyBurn, balance, upcomingPayments: upcoming } as RunwayPayload,
                generatedAt: new Date().toISOString(),
            })
        } else if (runwayDays < CRITICAL_DAYS) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'critical',
                title: 'Poco margen: menos de 7 días',
                description: `A ${ctx.p('tu', 'su')} ritmo actual de gasto (${symbol} ${dailyBurn.toFixed(2)}/día), el dinero ${ctx.p('te', 'les')} alcanzaría para ~${runwayDays} días. Considera reducir gastos o diferir pagos.`,
                metric: `~${runwayDays} días`,
                payload: { runwayDays, dailyBurn, balance, upcomingPayments: upcoming } as RunwayPayload,
                generatedAt: new Date().toISOString(),
            })
        } else if (runwayDays < WARNING_DAYS) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'warning',
                title: `Atención: ${ctx.p('tu', 'su')} dinero ${ctx.p('te', 'les')} alcanza menos de 15 días`,
                description: `${ctx.p('Tu', 'Su')} dinero ${ctx.p('te', 'les')} alcanzaría para ~${runwayDays} días. Gasto diario promedio: ${symbol} ${dailyBurn.toFixed(2)}.`,
                metric: `~${runwayDays} días`,
                payload: { runwayDays, dailyBurn, balance, upcomingPayments: upcoming } as RunwayPayload,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}
