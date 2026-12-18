/**
 * Stress Test: Agente Cambista - Modo Offline
 * API falla + cache de 48 horas
 * Validación: warning 'Datos desactualizados', proveer último tipo de cambio
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { currencySyncAgent } from '../currencySync/currencySyncAgent'
import type { AgentContext } from '../types'

const CACHE_KEY = 'controlat_pen_usd_rate'
const CACHE_DATE_KEY = 'controlat_pen_usd_date'

describe('currencySyncAgent - Modo Offline', () => {
    const ctx: AgentContext = {
        userId: 'user-1',
        transactions: [],
        subscriptions: [],
        goals: [],
        accounts: [],
        profile: null,
        currency: 'PEN',
        rates: { PEN: 0.267, USD: 1 },
    }

    beforeEach(() => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.reject(new Error('Network error')))
        )
        const fortyEightHoursAgo = new Date()
        fortyEightHoursAgo.setHours(fortyEightHoursAgo.getHours() - 48)
        localStorage.setItem(CACHE_KEY, '3.75')
        localStorage.setItem(CACHE_DATE_KEY, fortyEightHoursAgo.toISOString())
    })

    it('debe disparar warning de datos desactualizados cuando API falla y cache > 24h', async () => {
        const results = await currencySyncAgent.run(ctx)

        expect(results.length).toBe(1)
        expect(results[0].severity).toBe('warning')
        expect(results[0].title).toMatch(/desactualizado/i)
        expect(results[0].description).toContain('cacheado')
    })

    it('debe proveer el último tipo de cambio conocido en el payload', async () => {
        const results = await currencySyncAgent.run(ctx)

        expect(results[0].payload).toBeDefined()
        const payload = results[0].payload as { penPerUsd: number; source: string }
        expect(payload.penPerUsd).toBe(3.75)
        expect(payload.source).toBe('cache')
    })

    it('no debe romper la UI: payload tiene rate válido', async () => {
        const results = await currencySyncAgent.run(ctx)
        const payload = results[0].payload as { penPerUsd: number }
        expect(payload.penPerUsd).toBeGreaterThan(0)
        expect(typeof payload.penPerUsd).toBe('number')
    })
})
