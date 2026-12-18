/**
 * Redondeo bancario: centavos exactos (Math.round(x * 100) / 100)
 * Consistencia con Accounts y Transactions
 */
export function roundToCent(amount: number): number {
    return Math.round(amount * 100) / 100
}
