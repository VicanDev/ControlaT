/**
 * =====================================================
 * CONTROLAT - AGENTE OPTIMIZADOR DE BUNDLES (Fase 4)
 *
 * Lógica "plan familiar / umbral":
 * - Se agrupan las suscripciones activas por categoría (Ej: Entretenimiento, Software).
 * - Para cada categoría se suma el gasto mensual (en moneda del usuario).
 * - Si la suma en esa categoría supera un umbral (ej. 50 USD/mes) Y hay al menos 2
 *   servicios en la categoría, se sugiere: "Tienes X servicios en {categoría} que suman
 *   Y/mes. ¿Consideras un plan familiar o bundle para ahorrar?"
 *
 * No recomienda productos concretos: es un recordatorio para que el usuario revise si
 * puede consolidar (ej. 3 apps de streaming → 1 plan familiar, o varias herramientas
 * de software → un paquete).
 * =====================================================
 */

import type { Subscription } from '../../../types'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount, getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { SubscriptionBundlerPayload } from './types'

const AGENT_ID = 'subscription-bundler'
const AGENT_NAME = 'Optimizador de Bundles'
const MIN_SERVICES_IN_CATEGORY = 2

/** Umbral mensual por moneda (~equivalente a 50 USD de poder adquisitivo local). Si no está la moneda, se usa 50. */
const THRESHOLD_BY_CURRENCY: Partial<Record<CurrencyCode, number>> = {
    USD: 50,
    PEN: 180,
    MXN: 900,
    COP: 200_000,
    CLP: 45_000,
    ARS: 45_000,
    BRL: 250,
    EUR: 45,
    GBP: 40,
}

function getThreshold(currency: CurrencyCode): number {
    return THRESHOLD_BY_CURRENCY[currency] ?? 50
}

function getMonthlyAmountInCurrency(
    sub: Subscription,
    targetCurrency: CurrencyCode,
    rates: Record<string, number>
): number {
    const subCur = (sub.currency || 'PEN') as CurrencyCode
    const amt = convertAmount(Number(sub.amount), subCur, targetCurrency, rates)
    return sub.frequency === 'yearly' ? roundToCent(amt / 12) : amt
}

export const subscriptionBundlerAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 21,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const subs = ctx.subscriptions.filter(s => s.active)
        if (subs.length < MIN_SERVICES_IN_CATEGORY) return results

        const symbol = getCurrencySymbol(ctx.currency)
        const threshold = getThreshold(ctx.currency)

        const byCategory: Record<string, { totalMonthly: number; count: number; categoryId?: string }> = {}
        for (const sub of subs) {
            const catName = sub.category?.name || 'Sin categoría'
            if (!byCategory[catName]) {
                byCategory[catName] = { totalMonthly: 0, count: 0, categoryId: sub.category_id }
            }
            byCategory[catName].totalMonthly = roundToCent(
                byCategory[catName].totalMonthly + getMonthlyAmountInCurrency(sub, ctx.currency, ctx.rates)
            )
            byCategory[catName].count += 1
        }

        for (const [categoryName, data] of Object.entries(byCategory)) {
            if (data.count < MIN_SERVICES_IN_CATEGORY || data.totalMonthly < threshold) continue

            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'info',
                title: `Varios servicios en ${categoryName}`,
                description: `${ctx.p('Tienes', 'Tienen')} ${data.count} suscripciones en ${categoryName} que suman ${symbol} ${data.totalMonthly.toFixed(2)}/mes. ¿${ctx.p('Consideras', 'Consideran')} un plan familiar o un bundle para ahorrar o simplificar?`,
                metric: `${symbol} ${data.totalMonthly.toFixed(2)}/mes`,
                payload: {
                    categoryName,
                    categoryId: data.categoryId,
                    subscriptionCount: data.count,
                    monthlyTotal: data.totalMonthly,
                    threshold,
                } as SubscriptionBundlerPayload,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}
