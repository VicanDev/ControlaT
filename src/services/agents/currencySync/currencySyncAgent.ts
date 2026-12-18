/**
 * =====================================================
 * CONTROLAT - AGENTE CAMBISTA (Sincronización PEN/USD)
 * Obtiene tipo de cambio de API gratuita. Si offline → localStorage.
 * No recalcula transacciones pasadas. Solo provee ratio para convertAmount.
 * =====================================================
 */

import { roundToCent } from '../../../utils/math'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { CurrencySyncPayload } from './types'

const AGENT_ID = 'currency-sync'
const AGENT_NAME = 'Cambista'
const CACHE_KEY = 'controlat_pen_usd_rate'
const CACHE_DATE_KEY = 'controlat_pen_usd_date'
const STALE_HOURS = 24

/** API gratuita: 1 USD = X PEN. Sin clave. Máx 1 req/día recomendado. */
const RATE_API = 'https://open.er-api.com/v6/latest/USD'

async function fetchPenUsdRate(): Promise<number | null> {
    try {
        const res = await fetch(RATE_API, { signal: AbortSignal.timeout(5000) })
        if (!res.ok) return null
        const data = await res.json()
        const pen = data?.rates?.PEN
        return typeof pen === 'number' ? roundToCent(pen) : null
    } catch {
        return null
    }
}

function getCachedRate(): { rate: number; date: string } | null {
    try {
        const r = localStorage.getItem(CACHE_KEY)
        const d = localStorage.getItem(CACHE_DATE_KEY)
        if (r && d) {
            const rate = parseFloat(r)
            if (!isNaN(rate) && rate > 0) return { rate, date: d }
        }
    } catch {}
    return null
}

function setCachedRate(rate: number): void {
    try {
        localStorage.setItem(CACHE_KEY, String(rate))
        localStorage.setItem(CACHE_DATE_KEY, new Date().toISOString())
    } catch {}
}

function isStale(cacheDate: string): boolean {
    const d = new Date(cacheDate)
    const now = new Date()
    return (now.getTime() - d.getTime()) / (1000 * 60 * 60) > STALE_HOURS
}

export const currencySyncAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 25,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []

        const cached = getCachedRate()
        const fetched = await fetchPenUsdRate()

        if (fetched !== null) {
            setCachedRate(fetched)
            const usdPerPen = roundToCent(1 / fetched)
            try {
                const saved = localStorage.getItem('app_rates')
                const rates = saved ? JSON.parse(saved) : {}
                rates['PEN'] = usdPerPen
                localStorage.setItem('app_rates', JSON.stringify(rates))
            } catch {}
        }

        if (fetched === null && cached && (ctx.currency === 'PEN' || ctx.currency === 'USD')) {
            if (isStale(cached.date)) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'warning',
                    title: 'Tipo de cambio desactualizado',
                    description: `Usando valor cacheado (${cached.date.slice(0, 10)}): 1 USD = ${cached.rate.toFixed(2)} PEN. Sin conexión a internet para actualizar el tipo de cambio.`,
                    metric: `1 USD = ${cached.rate.toFixed(2)} PEN (cache)`,
                    payload: {
                        penPerUsd: cached.rate,
                        source: 'cache',
                        lastUpdated: cached.date,
                    } as CurrencySyncPayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        return results
    },
}
