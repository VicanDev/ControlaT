/**
 * Tipos del Agente Ajustador de Metas
 */

export interface GoalAdjusterPayload {
    goalId: string
    goalName: string
    monthlyRequired: number
    capacityMonthly: number
    suggestion: 'extend_deadline' | 'reduce_target' | 'increase_contribution'
}

export interface SuggestNewGoalPayload {
    capacityMonthly: number
    currentMonthlyGoals: number
    surplusPercent: number
}
