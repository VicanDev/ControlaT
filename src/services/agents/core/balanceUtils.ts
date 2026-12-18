/**
 * =====================================================
 * CONTROLAT - AGENT BALANCE UTILITIES
 * Helpers para cálculos financieros en agentes
 * Respeta: Saldo = Σ Ingresos - Σ Egresos (roundToCent)
 * =====================================================
 */

import { roundToCent } from '../../../utils/math'
import type { Transaction } from '../../../types'
/**
 * Convierte un monto a la moneda base usando exchange_rate de la transacción.
 * Usar rates del contexto para conversión entre monedas si es necesario.
 */
export function toBaseAmount(amount: number, exchangeRate: number = 1): number {
    return roundToCent(amount * exchangeRate)
}

/**
 * Suma de ingresos en moneda base (respeta exchange_rate)
 */
export function sumIncome(transactions: Transaction[]): number {
    const total = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + toBaseAmount(Number(t.amount), Number(t.exchange_rate) || 1), 0)
    return roundToCent(total)
}

/**
 * Suma de gastos en moneda base (respeta exchange_rate)
 */
export function sumExpense(transactions: Transaction[]): number {
    const total = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + toBaseAmount(Number(t.amount), Number(t.exchange_rate) || 1), 0)
    return roundToCent(total)
}

/**
 * Balance = Σ Ingresos - Σ Egresos (fórmula canónica)
 */
export function computeBalance(transactions: Transaction[]): number {
    return roundToCent(sumIncome(transactions) - sumExpense(transactions))
}
