/**
 * Tipos del Agente Auditor de Fugas
 */

export interface LeakAlertPayload {
    categoryName: string
    currentAmount: number
    movingAverage: number
    deviation: number
    threshold: number
}
