/**
 * Tipos del Agente Rebalanceo Predictivo
 */

export interface RebalancePayload {
    projection30: number
    projection60: number
    projection90: number
    balance: number
    monthlyIncome: number
    monthlyRecurring: number
    monthlyGoals: number
    /** Nombre de la meta que más aporte mensual requiere (para sugerencias) */
    topGoalName?: string
    /** Meta sugerida para aumentar aporte cuando hay excedente */
    suggestIncreaseGoalName?: string
}
