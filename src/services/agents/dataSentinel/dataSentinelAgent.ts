/**
 * =====================================================
 * CONTROLAT - AGENTE CENTINELA (Integridad de Datos)
 * Valida: Saldo = Σ Ingresos - Σ Egresos (por cuenta)
 * roundToCent en cada iteración | Descuadre ≥ $0.01 → critical
 * =====================================================
 */

import type { Account, Transaction } from '../../../types'
import type { CurrencyCode } from '../../../context/CurrencyContext'
import { convertAmount, getCurrencySymbol } from '../../../context/CurrencyContext'
import { roundToCent } from '../../../utils/math'
import type { Agent, AgentContext, AgentResult } from '../types'
import type { DataIntegrityPayload } from './types'

const AGENT_ID = 'data-sentinel'
const AGENT_NAME = 'Centinela'
const MIN_DISCREPANCY = 0.01

function computeExpectedBalance(
    account: Account,
    transactions: Transaction[],
    rates: Record<string, number>
): number {
    const accountTx = transactions.filter(t => t.account_id === account.id)
    if (accountTx.length === 0) return roundToCent(account.initial_balance ?? 0)

    const accountCurrency = (account.currency || 'PEN') as CurrencyCode
    let balance = roundToCent(account.initial_balance ?? 0)
    const initialVal = Math.abs(account.initial_balance ?? 0)

    for (const t of accountTx) {
        const desc = t.description?.trim().toLowerCase() ?? ''
        // Blindaje transferencias internas: el campo mirror_of identifica el
        // registro "espejo" de un traspaso entre cuentas propias. No debe afectar
        // el balance esperado calculado desde las transacciones.
        if (t.mirror_of != null) continue

        // Blindaje: si existe una transacción redundante rotulada como "Saldo Inicial" que coincide con el initial_balance,
        // no se debe sumar dos veces ya que el balance ya partió de account.initial_balance.
        const isRedundantInitialTx = initialVal !== 0 &&
            ['saldo inicial', 'saldo base', 'saldo de apertura', 'balance inicial', 'initial balance'].includes(desc) &&
            Math.abs(Number(t.amount) - initialVal) < 0.01

        if (isRedundantInitialTx) continue

        const amt = Number(t.amount)
        const txCurrency = (t.currency || 'PEN') as CurrencyCode
        const converted = roundToCent(convertAmount(amt, txCurrency, accountCurrency, rates))

        if (account.type === 'credit') {
            balance = roundToCent(balance + (t.type === 'expense' ? converted : -converted))
        } else {
            balance = roundToCent(balance + (t.type === 'income' ? converted : -converted))
        }
    }
    return balance
}

const TX_LIMIT_PER_ACCOUNT = 10000

export const dataSentinelAgent: Agent = {
    config: {
        id: AGENT_ID,
        name: AGENT_NAME,
        enabled: true,
        priority: 5,
    },
    async run(ctx: AgentContext): Promise<AgentResult[]> {
        const results: AgentResult[] = []

        for (const account of ctx.accounts) {
            const txs = ctx.fetch
                ? await ctx.fetch.fetchTransactionsByAccount(account.id, TX_LIMIT_PER_ACCOUNT)
                : ctx.transactions.filter(t => t.account_id === account.id)

            // Si la cuenta no tiene movimientos, el saldo debe ser igual al inicial.
            // Cualquier diferencia implica un ajuste manual que no debemos reportar como descuadre.
            if (txs.length === 0) continue

            // Usar el símbolo correcto de la moneda de ESTA cuenta (no el global de la app)
            const accountCurrencyCode = (account.currency || 'PEN') as CurrencyCode
            const symbol = getCurrencySymbol(accountCurrencyCode)

            const stored = roundToCent(Number(account.balance ?? 0))
            const calculated = computeExpectedBalance(account, txs, ctx.rates)
            const discrepancy = roundToCent(Math.abs(stored - calculated))

            if (discrepancy >= MIN_DISCREPANCY) {
                results.push({
                    agentId: AGENT_ID,
                    agentName: AGENT_NAME,
                    severity: 'critical',
                    title: `Descuadre en "${account.name}"`,
                    description: `El saldo de tu cuenta ${account.currency ? `(${account.currency})` : ''} registrado (${symbol} ${stored.toFixed(2)}) no coincide con la suma de sus ${txs.length} transacciones (${symbol} ${calculated.toFixed(2)}). Diferencia: ${symbol} ${discrepancy.toFixed(2)}.`,
                    metric: `${symbol} ${discrepancy.toFixed(2)} de diferencia`,
                    payload: {
                        accountId: account.id,
                        accountName: account.name,
                        storedBalance: stored,
                        calculatedBalance: calculated,
                        discrepancy,
                    } as DataIntegrityPayload,
                    generatedAt: new Date().toISOString(),
                })
            }
        }

        return results
    },
}
