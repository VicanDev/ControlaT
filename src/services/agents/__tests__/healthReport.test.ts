/**
 * Reporte de Salud de Agentes
 * Ejecuta suite completa y emite resumen en consola
 */
import { describe, it, expect, afterAll } from 'vitest'
import { runwayGuardianAgent } from '../runwayGuardian/runwayGuardianAgent'
import { dataSentinelAgent } from '../dataSentinel/dataSentinelAgent'
import { currencySyncAgent } from '../currencySync/currencySyncAgent'
import { leakAuditorAgent } from '../leakAuditor/leakAuditorAgent'
import { subscriptionConciergeAgent } from '../subscriptionConcierge/subscriptionConciergeAgent'
import { onboardingGuideAgent } from '../onboardingGuide/onboardingGuideAgent'
import { runAgents } from '../index'
import type { AgentContext } from '../types'

const MINIMAL_CTX: AgentContext = {
    userId: 'test-user',
    transactions: [],
    subscriptions: [],
    goals: [],
    accounts: [],
    profile: null,
    p: (singular) => singular,
    currency: 'PEN',
    rates: { PEN: 0.267, USD: 1 },
}

describe('Salud de Agentes - Suite Completa', () => {
    const agentResults: Record<string, { ok: boolean; error?: string }> = {}

    it('Centinela: ejecuta sin errores', async () => {
        try {
            await dataSentinelAgent.run(MINIMAL_CTX)
            agentResults['Centinela'] = { ok: true }
        } catch (e) {
            agentResults['Centinela'] = { ok: false, error: String(e) }
            throw e
        }
    })

    it('Auditor de Fugas: ejecuta sin errores', async () => {
        try {
            await leakAuditorAgent.run(MINIMAL_CTX)
            agentResults['Auditor de Fugas'] = { ok: true }
        } catch (e) {
            agentResults['Auditor de Fugas'] = { ok: false, error: String(e) }
            throw e
        }
    })

    it('Guardián: ejecuta sin errores', async () => {
        try {
            await runwayGuardianAgent.run(MINIMAL_CTX)
            agentResults['Guardián'] = { ok: true }
        } catch (e) {
            agentResults['Guardián'] = { ok: false, error: String(e) }
            throw e
        }
    })

    it('Conserje: ejecuta sin errores', async () => {
        try {
            await subscriptionConciergeAgent.run(MINIMAL_CTX)
            agentResults['Conserje'] = { ok: true }
        } catch (e) {
            agentResults['Conserje'] = { ok: false, error: String(e) }
            throw e
        }
    })

    it('Guía: ejecuta sin errores', async () => {
        try {
            await onboardingGuideAgent.run(MINIMAL_CTX)
            agentResults['Guía'] = { ok: true }
        } catch (e) {
            agentResults['Guía'] = { ok: false, error: String(e) }
            throw e
        }
    })

    it('Orquestador: runAgents ejecuta todos', async () => {
        const results = await runAgents(MINIMAL_CTX)
        expect(Array.isArray(results)).toBe(true)
    })

    afterAll(() => {
        console.log('\n' + '='.repeat(50))
        console.log('📊 REPORTE DE SALUD DE AGENTES - ControlaT')
        console.log('='.repeat(50))
        const entries = Object.entries(agentResults)
        entries.forEach(([name, { ok, error }]) => {
            const status = ok ? '✅ OK' : '❌ FAIL'
            console.log(`  ${name}: ${status}`)
            if (error) console.log(`    → ${error}`)
        })
        console.log('='.repeat(50) + '\n')
    })
})
