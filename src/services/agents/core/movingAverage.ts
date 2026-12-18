/**
 * =====================================================
 * CONTROLAT - MOVING AVERAGE UTILITIES
 * Promedios móviles y estadísticas para agentes heurísticos
 * =====================================================
 */

import { roundToCent } from '../../../utils/math'

/**
 * Simple Moving Average (SMA) de una serie de valores
 * @param values Array de números
 * @param window Tamaño de ventana (ej. 3, 7, 30)
 */
export function sma(values: number[], window: number): number[] {
    if (values.length < window) return []
    const result: number[] = []
    for (let i = window - 1; i < values.length; i++) {
        const slice = values.slice(i - window + 1, i + 1)
        const avg = slice.reduce((a, b) => a + b, 0) / window
        result.push(roundToCent(avg))
    }
    return result
}

/**
 * Último valor del SMA (promedio móvil más reciente)
 */
export function lastSma(values: number[], window: number): number {
    const arr = sma(values, window)
    return arr.length > 0 ? arr[arr.length - 1] : 0
}

/**
 * Desviación estándar de un array de números
 */
export function standardDeviation(values: number[]): number {
    if (values.length < 2) return 0
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2))
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length
    return roundToCent(Math.sqrt(variance))
}

/**
 * Detecta si un valor es outlier (fuera de k desviaciones estándar)
 */
export function isOutlier(value: number, values: number[], k: number = 2.5): boolean {
    if (values.length < 3) return false
    const mean = values.reduce((a, b) => a + b, 0) / values.length
    const std = standardDeviation(values)
    if (std === 0) return false
    return Math.abs(value - mean) > k * std
}
