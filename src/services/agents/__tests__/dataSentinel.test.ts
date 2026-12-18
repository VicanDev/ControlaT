/**
 * Stress Test: Agente Centinela - Fraude/Error de Redondeo
 * Suma transacciones S/ 1000.05, saldo registrado S/ 1000.04
 * Validación: critical, detectar diferencia de S/ 0.01
 * roundToCent en cada paso para evitar falsos positivos por punto flotante
 */
import { describe, it, expect } from 'vitest'
import { dataSentinelAgent } from '../dataSentinel/dataSentinelAgent'
import type { AgentContext } from '../types'

describe('dataSentinelAgent - Error de Redondeo', () => {
    const RATES = { PEN: 0.267, USD: 1 }

    it('debe detectar descuadre de S/ 0.01 y marcar como critical', async () => {
        const ctx: AgentContext = {
            userId: 'user-1',
            transactions: [
                {
                    id: 'tx-1',
                    created_at: '',
                    description: 'Ingreso 1',
                    amount: 333.35,
                    date: '2025-01-15',
                    type: 'income',
                    category_id: null,
                    user_id: 'user-1',
                    account_id: 'acc-1',
                    currency: 'PEN',
                    exchange_rate: 1,
                },
                {
                    id: 'tx-2',
                    created_at: '',
                    description: 'Ingreso 2',
                    amount: 333.35,
                    date: '2025-01-16',
                    type: 'income',
                    category_id: null,
                    user_id: 'user-1',
                    account_id: 'acc-1',
                    currency: 'PEN',
                    exchange_rate: 1,
                },
                {
                    id: 'tx-3',
                    created_at: '',
                    description: 'Ingreso 3',
                    amount: 333.35,
                    date: '2025-01-17',
                    type: 'income',
                    category_id: null,
                    user_id: 'user-1',
                    account_id: 'acc-1',
                    currency: 'PEN',
                    exchange_rate: 1,
                },
            ],
            subscriptions: [],
            goals: [],
            accounts: [
                {
                    id: 'acc-1',
                    user_id: 'user-1',
                    name: 'Cuenta Test',
                    type: 'debit',
                    currency: 'PEN',
                    balance: 1000.04,
                    initial_balance: 0,
                    is_active: true,
                    created_at: '',
                },
            ],
            profile: null,
            currency: 'PEN',
            rates: RATES,
        }

        const results = await dataSentinelAgent.run(ctx)

        expect(results.length).toBe(1)
        expect(results[0].severity).toBe('critical')
        expect(results[0].title).toContain('Descuadre')
        expect(results[0].payload).toBeDefined()

        const payload = results[0].payload as { storedBalance: number; calculatedBalance: number; discrepancy: number }
        expect(payload.storedBalance).toBe(1000.04)
        expect(payload.calculatedBalance).toBe(1000.05)
        expect(payload.discrepancy).toBe(0.01)
    })

    it('no debe generar falsos positivos por errores de punto flotante', async () => {
        const ctx: AgentContext = {
            userId: 'user-1',
            transactions: [
                {
                    id: 'tx-1',
                    created_at: '',
                    description: 'Ingreso',
                    amount: 100,
                    date: '2025-01-15',
                    type: 'income',
                    category_id: null,
                    user_id: 'user-1',
                    account_id: 'acc-1',
                    currency: 'PEN',
                    exchange_rate: 1,
                },
            ],
            subscriptions: [],
            goals: [],
            accounts: [
                {
                    id: 'acc-1',
                    user_id: 'user-1',
                    name: 'Cuenta OK',
                    type: 'debit',
                    currency: 'PEN',
                    balance: 100,
                    initial_balance: 0,
                    is_active: true,
                    created_at: '',
                },
            ],
            profile: null,
            currency: 'PEN',
            rates: RATES,
        }

        const results = await dataSentinelAgent.run(ctx)
        expect(results.length).toBe(0)
    })
})
