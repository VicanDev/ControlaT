/**
 * =====================================================
 * CONTROLAT - MOTOR DE SIMULACIÓN WHAT-IF (SANDBOX)
 * Inyecta gasto/ingreso ficticio y recalcula Runway sin guardar en DB
 * =====================================================
 */

import type { AgentContext, AgentResult } from '../../services/agents'
import { runwayGuardianAgent } from '../../services/agents'
import type { Account, Transaction } from '../../types'
import { todayLocal } from '../../utils/dateParser'

export interface SimulatedTransaction {
    amount: number
    type: 'expense' | 'income'
    accountId?: string
}

/**
 * Crea un contexto modificado con la transacción ficticia inyectada.
 * No persiste nada en la base de datos.
 */
export function simulateRunway(
    ctx: AgentContext,
    simulated: SimulatedTransaction
): Promise<AgentResult[]> {
    const today = todayLocal()
    const targetAccountId = simulated.accountId ?? ctx.accounts[0]?.id

    const fakeTx: Transaction = {
        id: `sim-${Date.now()}`,
        created_at: new Date().toISOString(),
        description: '[Simulación]',
        amount: simulated.amount,
        date: today,
        type: simulated.type,
        category_id: null,
        user_id: ctx.userId,
        account_id: targetAccountId ?? null,
    }

    const modifiedTransactions = [...ctx.transactions, fakeTx]

    const balanceDelta = simulated.type === 'income' ? simulated.amount : -simulated.amount
    const modifiedAccounts: Account[] = ctx.accounts.map((acc) => {
        const isTarget = !targetAccountId || acc.id === targetAccountId
        if (!isTarget) return acc
        const current = Number(acc.balance ?? 0)
        return { ...acc, balance: current + balanceDelta }
    })

    const modifiedCtx: AgentContext = {
        ...ctx,
        transactions: modifiedTransactions,
        accounts: modifiedAccounts,
    }

    return runwayGuardianAgent.run(modifiedCtx)
}
