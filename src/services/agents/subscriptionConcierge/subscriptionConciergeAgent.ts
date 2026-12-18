/**
 * =====================================================
 * CONTROLAT - CONSERJE DE SUSCRIPCIONES
 * Racionaliza gastos recurrentes, alerta duplicidad y bajo uso
 * Local-First | Heurístico | roundToCent
 * =====================================================
 */

import type { Subscription } from '../../../types'
import { parseDateLocal } from '../../../utils/dateParser'
import { todayLocal } from '../../../utils/dateParser'
import { getCurrencySymbol, convertAmount } from '../../../context/CurrencyContext'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import { similarity, isSubstringContained } from '../core/textSimilarity'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { DuplicateCandidatePayload, LowUsagePayload } from './types'

const AGENT_ID = 'subscription-concierge'
const AGENT_NAME = 'Conserje de Suscripciones'
const SIMILARITY_THRESHOLD = 0.75
const LOW_USAGE_DAYS = 90
const LOW_USAGE_TX_COUNT = 3
/**
 * Caracteres mínimos que debe tener una descripción para
 * participar en detección de duplicados. Evita matches
 * vacíos o demasiado cortos que causarían falsos positivos.
 */
const MIN_DESCRIPTION_LENGTH = 3

export const subscriptionConciergeAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 20,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []
        const subs = ctx.subscriptions.filter(s => s.active)

        if (subs.length < 2) return results

        const symbol = getCurrencySymbol(ctx.currency)

        // 1. Detección de duplicidad (solo para suscripciones con descripción válida)
        const subsWithDesc = subs.filter(s => (s.description?.trim() ?? '').length >= MIN_DESCRIPTION_LENGTH)
        const duplicates = findDuplicateCandidates(subsWithDesc)
        for (const dup of duplicates) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'warning',
                title: 'Posible suscripción duplicada',
                description: `"${dup.descriptions[0]}" y "${dup.descriptions[1]}" podrían ser la misma. Revisa si ${ctx.p('tienes', 'tienen')} dos cuentas activas para el mismo servicio.`,
                metric: `${dup.similarity.toFixed(0)}% similitud`,
                payload: {
                    subscriptionIds: dup.ids,
                    descriptions: dup.descriptions,
                    similarity: dup.similarity,
                } as DuplicateCandidatePayload,
                generatedAt: new Date().toISOString(),
            })
        }

        // 2. Bajo uso: suscripción activa > 90 días pero pocas transacciones asociadas
        const today = parseDateLocal(todayLocal())
        for (const sub of subs) {
            // Guardia: sin descripción válida no podemos buscar transacciones relacionadas
            const subDesc = sub.description?.trim() ?? ''
            if (subDesc.length < MIN_DESCRIPTION_LENGTH) continue

            const created = sub.created_at ? parseDateLocal(sub.created_at.split('T')[0]) : today
            const daysActive = Math.floor((today.getTime() - created.getTime()) / (1000 * 60 * 60 * 24))

            if (daysActive < LOW_USAGE_DAYS) continue

            // Guardia explícita contra t.description undefined:
            // Convertimos a string vacío antes de comparar para evitar la coerción JS "undefined" → "undefined"
            const subDescLower = subDesc.toLowerCase()
            const relatedTx = ctx.transactions.filter(t => {
                if (t.type !== 'expense') return false
                const txDesc = (t.description ?? '').toLowerCase()
                if (txDesc.length === 0) return false
                return txDesc.includes(subDescLower) || subDescLower.includes(txDesc)
            })

            if (relatedTx.length < LOW_USAGE_TX_COUNT) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'info',
                    title: `¿Usas "${sub.description}"?`,
                    description: `Llevas ${daysActive} días con esta suscripción pero solo ${relatedTx.length} pagos registrados. Si ya no la usas, considera cancelarla para liberar dinero.`,
                    metric: `${relatedTx.length} pagos en ${daysActive} días`,
                    payload: {
                        subscriptionId: sub.id,
                        description: sub.description,
                        daysActive,
                        transactionCount: relatedTx.length,
                    } as LowUsagePayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        // 3. Resumen anual de suscripciones (convertido a moneda del usuario)
        // Solo disparar si hay un monto anual significativo (> 1 unidad de la moneda)
        const annualTotal = subs.reduce((sum, s) => {
            const subCurrency = (s.currency || 'PEN') as CurrencyCode
            const amt = convertAmount(Number(s.amount), subCurrency, ctx.currency, ctx.rates)
            const yearly = s.frequency === 'yearly' ? amt : amt * 12
            return sum + roundToCent(yearly)
        }, 0)

        if (annualTotal > 1) {
            results.push({
                agentId: AGENT_ID,
                agentName: AGENT_NAME,
                severity: 'info',
                title: 'Gasto anual en suscripciones',
                description: `${ctx.p('Tus', 'Sus')} ${subs.length} suscripcione${subs.length === 1 ? '' : 's'} suman ${symbol} ${roundToCent(annualTotal).toFixed(2)} al año (${symbol} ${roundToCent(annualTotal / 12).toFixed(2)}/mes en promedio).`,
                metric: `${symbol} ${roundToCent(annualTotal).toFixed(2)}/año`,
                generatedAt: new Date().toISOString(),
            })
        }

        return results
    },
}

function findDuplicateCandidates(subs: Subscription[]): Array<{ ids: string[]; descriptions: string[]; similarity: number }> {
    const found: Array<{ ids: string[]; descriptions: string[]; similarity: number }> = []
    const seen = new Set<string>()

    for (let i = 0; i < subs.length; i++) {
        for (let j = i + 1; j < subs.length; j++) {
            const a = subs[i].description?.trim() ?? ''
            const b = subs[j].description?.trim() ?? ''

            // Doble guardia: sin descripción mínima no comparar
            if (a.length < MIN_DESCRIPTION_LENGTH || b.length < MIN_DESCRIPTION_LENGTH) continue

            const sim = similarity(a, b)
            const contained = isSubstringContained(a, b)

            if ((sim >= SIMILARITY_THRESHOLD || contained) && !seen.has(`${subs[i].id}-${subs[j].id}`)) {
                seen.add(`${subs[i].id}-${subs[j].id}`)
                found.push({
                    ids: [subs[i].id, subs[j].id],
                    descriptions: [a, b],
                    similarity: roundToCent(sim * 100),
                })
            }
        }
    }
    return found
}
