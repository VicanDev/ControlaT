/**
 * Tipos del Agente Cambista (Sincronización de Divisas)
 */

export interface CurrencySyncPayload {
    penPerUsd: number
    source: 'api' | 'cache'
    lastUpdated: string
}
