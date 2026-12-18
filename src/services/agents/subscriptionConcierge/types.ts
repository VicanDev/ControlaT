/**
 * Tipos del Conserje de Suscripciones
 */

export interface DuplicateCandidatePayload {
    subscriptionIds: string[]
    descriptions: string[]
    similarity: number
}

export interface LowUsagePayload {
    subscriptionId: string
    description: string
    daysActive: number
    transactionCount: number
}
