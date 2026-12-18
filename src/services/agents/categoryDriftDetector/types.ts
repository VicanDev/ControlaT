/**
 * Tipos del Agente Detector de Deriva por Categoría
 */

export interface CategoryDriftPayload {
    categoryName: string
    sma3Months: number
    month1Total: number
    month2Total: number
    increasePercent: number
}
