/**
 * Tipos del Agente Centinela (Integridad de Datos)
 */

export interface DataIntegrityPayload {
    accountId: string
    accountName: string
    storedBalance: number
    calculatedBalance: number
    discrepancy: number
}
