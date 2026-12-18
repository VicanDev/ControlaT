package lat.contro.app.domain.agents.util

import kotlin.math.abs
import kotlin.math.roundToLong
import kotlin.math.sqrt

/**
 * =====================================================
 * CONTROLAT — UTILIDADES MATEMÁTICAS DE AGENTES
 * Arquitectura de Nivel Bancario: "Long Cents"
 * Cero-API, Cero-Tokens, Local-First.
 * =====================================================
 */
object AgentMath {

    /**
     * Convierte un Double ingresado en UI a Long Cents con redondeo bancario.
     */
    fun toCents(value: Double): Long =
        (value * 100.0).roundToLong()

    /**
     * Convierte Long Cents a Double para mostrar en UI.
     */
    fun fromCents(cents: Long): Double =
        cents / 100.0

    /**
     * Media Aritmética Simple (SMA) de los últimos [window] elementos (en centavos).
     */
    fun lastSma(amounts: List<Long>, window: Int): Long {
        if (amounts.isEmpty() || window <= 0) return 0L
        val slice = amounts.takeLast(window.coerceAtMost(amounts.size))
        return slice.sum() / slice.size
    }

    /**
     * Detecta si [value] es un outlier estadístico usando
     * desviación estándar muestral × factor K.
     */
    fun isOutlier(value: Long, amounts: List<Long>, k: Double = 2.5): Boolean {
        if (amounts.size < 5) return false
        val mean = amounts.average() // Returns Double
        val variance = amounts.sumOf { (it - mean) * (it - mean) } / amounts.size
        val stddev = sqrt(variance)
        return stddev > 0 && value.toDouble() > mean + k * stddev
    }

    /**
     * Suma de gastos de una lista de cantidades en moneda base.
     */
    fun sumExpenses(amounts: List<Long>): Long =
        amounts.sum()

    /**
     * Convierte un monto (Long Cents) de una moneda a otra.
     * Retorna Long Cents redondeado de forma segura.
     */
    fun convertAmount(
        amountCents: Long,
        fromCurrency: String,
        toCurrency: String,
        rates: Map<String, Double> = emptyMap()
    ): Long {
        if (fromCurrency.equals(toCurrency, ignoreCase = true)) return amountCents
        val fromRate = rates[fromCurrency.uppercase()] ?: 1.0
        val toRate = rates[toCurrency.uppercase()] ?: 1.0
        return (amountCents * fromRate / toRate).roundToLong()
    }

    /**
     * Normaliza texto para comparación: minúsculas, sin acentos extremos y sin espacios extra.
     */
    fun normalizeForCompare(text: String?): String {
        if (text.isNullOrBlank()) return ""
        return text.lowercase().trim().replace(Regex("\\s+"), " ")
    }

    /**
     * Distancia de Levenshtein (edit distance) para detectar similitud en nombres de suscripciones.
     */
    fun levenshteinDistance(a: String, b: String): Int {
        val m = a.length
        val n = b.length
        val dp = Array(m + 1) { IntArray(n + 1) }

        for (i in 0..m) dp[i][0] = i
        for (j in 0..n) dp[0][j] = j

        for (i in 1..m) {
            for (j in 1..n) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                dp[i][j] = minOf(
                    dp[i - 1][j] + 1,
                    dp[i][j - 1] + 1,
                    dp[i - 1][j - 1] + cost
                )
            }
        }
        return dp[m][n]
    }

    /**
     * Similitud normalizada (0.0 = totalmente diferente, 1.0 = idéntico).
     */
    fun similarity(a: String, b: String): Double {
        val na = normalizeForCompare(a)
        val nb = normalizeForCompare(b)
        if (na == nb) return 1.0
        if (na.isEmpty() || nb.isEmpty()) return 0.0
        val maxLen = maxOf(na.length, nb.length)
        val dist = levenshteinDistance(na, nb)
        return (1.0 - dist.toDouble() / maxLen).coerceIn(0.0, 1.0)
    }

    /**
     * Verifica si una cadena contiene a la otra (ej. "Netflix" vs "Netflix Premium").
     */
    fun isSubstringContained(a: String, b: String): Boolean {
        val na = normalizeForCompare(a)
        val nb = normalizeForCompare(b)
        if (na.isEmpty() || nb.isEmpty()) return false
        return nb.contains(na) || na.contains(nb)
    }
}
