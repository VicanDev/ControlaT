/**
 * =====================================================
 * CONTROLAT - TEXT SIMILARITY UTILITIES
 * Para detección de duplicidad en suscripciones
 * =====================================================
 */

/**
 * Normaliza texto para comparación: lowercase, sin espacios extra
 */
export function normalizeForCompare(text: string): string {
    return text.toLowerCase().trim().replace(/\s+/g, ' ')
}

/**
 * Distancia de Levenshtein (edit distance)
 * Usado para detectar descripciones similares
 */
export function levenshteinDistance(a: string, b: string): number {
    const m = a.length
    const n = b.length
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0))

    for (let i = 0; i <= m; i++) dp[i][0] = i
    for (let j = 0; j <= n; j++) dp[0][j] = j

    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost
            )
        }
    }
    return dp[m][n]
}

/**
 * Similitud normalizada (0 = diferente, 1 = idéntico)
 */
export function similarity(a: string, b: string): number {
    const na = normalizeForCompare(a)
    const nb = normalizeForCompare(b)
    if (na === nb) return 1
    if (na.length === 0 || nb.length === 0) return 0
    const maxLen = Math.max(na.length, nb.length)
    const dist = levenshteinDistance(na, nb)
    return 1 - dist / maxLen
}

/**
 * Verifica si una cadena contiene la otra (para "Netflix" vs "Netflix Premium")
 */
export function isSubstringContained(short: string, long: string): boolean {
    const ns = normalizeForCompare(short)
    const nl = normalizeForCompare(long)
    return nl.includes(ns) || ns.includes(nl)
}
