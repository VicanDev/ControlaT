/**
 * =====================================================
 * CONTROLAT - AGENTE GUARDIÁN DE FLUJO DE CAJA (Fase 4)
 * Simula día a día: balance - gasto_diario - pagos programados (30 días).
 * Si en algún día balance < 0 → alerta "El día X podrías quedar en negativo. Considera diferir pago Y."
 * =====================================================
 */

import type { Account } from '../../../types'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount, getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { subscriptionService } from '../../../services/subscriptions'
import { addDays, isSameDay, startOfDay } from 'date-fns'
import { sumExpense } from '../core/balanceUtils'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { CashFlowGuardianPayload } from './types'

const AGENT_ID = 'cash-flow-guardian'
const AGENT_NAME = 'Guardián de Flujo'
const SIMULATION_DAYS = 30
const LOOKBACK_DAYS = 30

interface ScheduledPayment {
    date: Date
    amount: number
    label: string
}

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

function getScheduledPaymentsNext30Days(
    ctx: AgentContext
): ScheduledPayment[] {
    const today = startOfDay(parseDateLocal(todayLocal()))
    const end = addDays(today, SIMULATION_DAYS)
    const out: ScheduledPayment[] = []

    for (const sub of ctx.subscriptions.filter(s => s.active)) {
        const next = subscriptionService.getNextPaymentDate(sub)
        if (next >= today && next <= end) {
            const amt = convertAmount(
                Number(sub.amount),
                (sub.currency || 'PEN') as CurrencyCode,
                ctx.currency,
                ctx.rates
            )
            out.push({ date: startOfDay(next), amount: roundToCent(amt), label: sub.description || 'Suscripción' })
        }
    }

    for (const d of ctx.debts || []) {
        if (d.type !== 'payable' || (d.status && !['pending', 'active'].includes(d.status))) continue
        const remaining = roundToCent(Number(d.total_amount) - Number(d.paid_amount))
        if (remaining <= 0) continue
        const due = d.due_date ? startOfDay(parseDateLocal(d.due_date.split('T')[0])) : null
        if (due && due >= today && due <= end) {
            const amt = convertAmount(remaining, d.currency as CurrencyCode, ctx.currency, ctx.rates)
            out.push({ date: due, amount: roundToCent(amt), label: 'Deuda pendiente' })
        }
    }

    return out.sort((a, b) => a.date.getTime() - b.date.getTime())
}

export const cashFlowGuardianAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 14,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const symbol = getCurrencySymbol(ctx.currency)

        const today = startOfDay(parseDateLocal(todayLocal()))
        const start = addDays(today, -LOOKBACK_DAYS)
        const last30Tx = ctx.transactions.filter(t => {
            const d = parseDateLocal(t.date)
            // Blindaje: excluir transferencias internas del cálculo de gasto diario.
            return d >= start && d <= today && t.type === 'expense' && t.mirror_of == null
        })
        const dailyBurn = roundToCent(sumExpense(last30Tx) / (LOOKBACK_DAYS || 1))

        const balance = getTotalBalance(ctx.accounts, ctx.currency, ctx.rates)
        const scheduled = getScheduledPaymentsNext30Days(ctx)

        // Guardia crítica: si el balance neto ya es negativo ANTES de simular
        // (deudas superan activos), reportarlo de inmediato sin simular.
        if (balance < 0) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'critical',
                title: `${ctx.p('Tu', 'Su')} balance neto ya es negativo`,
                description: `El balance combinado de ${ctx.p('tus', 'sus')} cuentas es ${symbol} ${balance.toFixed(2)} (incluyendo deudas en tarjetas de crédito). ${dailyBurn > 0 ? `Con un gasto diario de ${symbol} ${dailyBurn.toFixed(2)}, la situación se agrava cada día.` : ''} Revisa el detalle de cuentas y prioriza saldar las deudas más caras.`,
                metric: `${symbol} ${balance.toFixed(2)}`,
                payload: {
                    firstNegativeDay: today.toISOString().slice(0, 10),
                    dayIndex: 0,
                    balanceAtDay: balance,
                    triggerLabel: 'balance_negativo',
                } as CashFlowGuardianPayload,
                generatedAt: new Date().toISOString(),
            })
            return results
        }

        // Si no hay historial de gasto, no se puede proyectar
        if (dailyBurn <= 0 && scheduled.length === 0) return results

        let runningBalance = balance
        let firstNegativeDay: Date | null = null
        let triggerLabel: string | undefined
        let balanceAtDay = 0

        for (let i = 0; i <= SIMULATION_DAYS; i++) {
            const day = addDays(today, i)

            // Restar gasto diario promedio (solo si hay historial)
            if (dailyBurn > 0) {
                runningBalance = roundToCent(runningBalance - dailyBurn)
            }

            for (const p of scheduled) {
                if (isSameDay(p.date, day)) {
                    runningBalance = roundToCent(runningBalance - p.amount)
                    if (runningBalance < 0 && !firstNegativeDay) {
                        firstNegativeDay = day
                        triggerLabel = p.label
                        balanceAtDay = runningBalance
                    }
                }
            }

            if (runningBalance < 0 && !firstNegativeDay) {
                firstNegativeDay = day
                triggerLabel = dailyBurn > 0 ? 'gastos diarios' : undefined
                balanceAtDay = runningBalance
            }
        }

        if (firstNegativeDay) {
            const dayStr = firstNegativeDay.toISOString().slice(0, 10)
            const dayIndex = Math.ceil((firstNegativeDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
            const suggestion = triggerLabel && triggerLabel !== 'gastos diarios'
                ? `Considera diferir el pago de "${triggerLabel}" o reforzar el saldo antes de esa fecha.`
                : 'Considera reducir gastos variables o diferir algún compromiso programado.'
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: dayIndex <= 7 ? 'critical' : 'warning',
                title: `${ctx.p('Podrías', 'Podrían')} quedar en negativo`,
                description: `Proyección al ${dayStr}: saldo estimado ${symbol} ${balanceAtDay.toFixed(2)} (gasto diario promedio: ${symbol} ${dailyBurn.toFixed(2)}/día). ${suggestion}`,
                metric: `Día ${dayIndex}: ${symbol} ${balanceAtDay.toFixed(2)}`,
                payload: {
                    firstNegativeDay: dayStr,
                    dayIndex,
                    balanceAtDay,
                    triggerLabel,
                } as CashFlowGuardianPayload,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}
