/**
 * Tipos del Agente Guardián de Flujo de Caja
 */

export interface CashFlowGuardianPayload {
    firstNegativeDay: string
    dayIndex: number
    balanceAtDay: number
    triggerLabel?: string
}
