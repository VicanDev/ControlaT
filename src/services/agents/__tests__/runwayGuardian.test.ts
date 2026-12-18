/**
 * Stress Test: Agente Guardián - Escenario de Quiebra
 * Balance S/ 100, suscripciones S/ 150 en próximos 3 días
 * Validación: critical, runway = 0 días
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { runwayGuardianAgent } from '../runwayGuardian/runwayGuardianAgent'
import type { AgentContext } from '../types'
import { addDays } from 'date-fns'

function todayStr(): string {
    const n = new Date()
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}

describe('runwayGuardianAgent - Escenario de Quiebra', () => {
    const RATES = { PEN: 0.267, USD: 1 }
    const nextPaymentDate = addDays(new Date(), 2)
    const nextPaymentStr = `${nextPaymentDate.getFullYear()}-${String(nextPaymentDate.getMonth() + 1).padStart(2, '0')}-${String(nextPaymentDate.getDate()).padStart(2, '0')}`

    const ctx: AgentContext = {
        userId: 'user-1',
        transactions: [],
        subscriptions: [
            {
                id: 'sub-1',
                created_at: '',
                user_id: 'user-1',
                category_id: 'cat-1',
                description: 'Netflix',
                amount: 150,
                billing_day: nextPaymentDate.getDate(),
                billing_month: nextPaymentDate.getMonth() + 1,
                active: true,
                frequency: 'monthly',
                next_payment_date: nextPaymentStr,
                last_payment_date: null,
                currency: 'PEN',
            },
        ],
        goals: [],
        accounts: [
            {
                id: 'acc-1',
                user_id: 'user-1',
                name: 'Efectivo',
                type: 'debit',
                currency: 'PEN',
                balance: 100,
                initial_balance: 0,
                is_active: true,
                created_at: '',
            },
        ],
        profile: null,
        p: (singular) => singular,
        currency: 'PEN',
        rates: RATES,
    }

    beforeEach(() => {
        const today = new Date()
        const start = new Date(today)
        start.setDate(start.getDate() - 30)
        const expenseDates: string[] = []
        for (let i = 0; i < 30; i++) {
            const d = new Date(start)
            d.setDate(d.getDate() + i)
            expenseDates.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
        }
        ctx.transactions = expenseDates.map((date, i) => ({
            id: `tx-${i}`,
            created_at: '',
            description: 'Gasto',
            amount: 1,
            date,
            type: 'expense' as const,
            category_id: null,
            user_id: 'user-1',
            currency: 'PEN',
            exchange_rate: 1,
        }))
    })

    it('debe disparar critical cuando balance < pagos próximos', async () => {
        const results = await runwayGuardianAgent.run(ctx)

        expect(results.length).toBeGreaterThanOrEqual(1)
        const critical = results.find(r => r.severity === 'critical')
        expect(critical).toBeDefined()
        expect(critical?.title).toMatch(/insuficiente|crítico/i)
        expect(critical?.payload).toBeDefined()

        const payload = critical?.payload as { runwayDays: number; balance: number; upcomingPayments: number }
        expect(payload.runwayDays).toBe(0)
        expect(payload.balance).toBe(100)
        expect(payload.upcomingPayments).toBe(150)
    })

    it('debe calcular runway correctamente (0 días)', async () => {
        const results = await runwayGuardianAgent.run(ctx)
        const critical = results.find(r => r.severity === 'critical')
        const payload = critical?.payload as { runwayDays: number }
        expect(payload.runwayDays).toBe(0)
    })
})
