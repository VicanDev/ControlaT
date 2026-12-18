// ═══════════════════════════════════════════════════════════════════════
// ControlaT — Validador Universal de Saldo y Fondos Disponibles
// ═══════════════════════════════════════════════════════════════════════
// Bloquea cualquier intento de realizar pagos, gastos, abonos o préstamos
// si el monto requerido supera el saldo disponible de la cuenta o tarjeta.
// ═══════════════════════════════════════════════════════════════════════

import type { Account } from '../types'

/**
 * Calcula el saldo o línea de crédito disponible real de una cuenta.
 * - Cuentas de efectivo / débito / ahorros: saldo disponible = `balance`.
 * - Tarjetas de crédito: disponible = `credit_limit - balance` (límite menos deuda consumida).
 */
export function getAccountAvailableBalance(account: Pick<Account, 'type' | 'balance' | 'credit_limit'>): number {
    if (!account) return 0
    if (account.type === 'credit') {
        const limit = Number(account.credit_limit) || 0
        const debt = Number(account.balance) || 0
        return Math.max(0, limit - debt)
    }
    return Number(account.balance) || 0
}

export interface BalanceValidationResult {
    isValid: boolean
    availableBalance: number
    requiredAmount: number
    errorMessage?: string
}

/**
 * Valida si una cuenta tiene fondos suficientes para cubrir una operación.
 * Retorna `isValid: false` y un mensaje detallado si no alcanza el saldo.
 */
export function validateSufficientBalance(params: {
    account?: Pick<Account, 'name' | 'type' | 'balance' | 'credit_limit' | 'currency'> | null
    amount: number
    transactionCurrency?: string
    exchangeRate?: number
}): BalanceValidationResult {
    const { account, amount, transactionCurrency, exchangeRate = 1 } = params

    if (!account) {
        return {
            isValid: false,
            availableBalance: 0,
            requiredAmount: 0,
            errorMessage: 'Por favor selecciona una cuenta de origen con saldo disponible.'
        }
    }

    const numAmount = Number(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
        return {
            isValid: false,
            availableBalance: 0,
            requiredAmount: 0,
            errorMessage: 'Ingresa un monto válido mayor a 0.'
        }
    }

    const available = getAccountAvailableBalance(account)

    // Convertir si la moneda de la transacción difiere de la de la cuenta
    let requiredInAccountCurrency = numAmount
    if (transactionCurrency && account.currency && transactionCurrency !== account.currency) {
        requiredInAccountCurrency = numAmount * (exchangeRate > 0 ? exchangeRate : 1)
    }

    // Redondear a 2 decimales para evitar imprecisiones de coma flotante
    const roundedRequired = Math.round(requiredInAccountCurrency * 100) / 100
    const roundedAvailable = Math.round(available * 100) / 100

    if (roundedRequired > roundedAvailable) {
        const symbol = account.currency || 'PEN'
        const isCredit = account.type === 'credit'
        const typeLabel = isCredit ? 'Línea de crédito disponible' : 'Saldo disponible'

        return {
            isValid: false,
            availableBalance: roundedAvailable,
            requiredAmount: roundedRequired,
            errorMessage: `⚠️ Saldo insuficiente en "${account.name}". ${typeLabel}: ${symbol} ${roundedAvailable.toFixed(2)} (Monto a pagar: ${symbol} ${roundedRequired.toFixed(2)}). Selecciona otra cuenta o recarga fondos.`
        }
    }

    return {
        isValid: true,
        availableBalance: roundedAvailable,
        requiredAmount: roundedRequired
    }
}
