package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: AUDITOR DE FUGAS
 * Port bancario de leakAuditorAgent.ts:
 *   - Detecta anomalías estadísticas en gastos usando promedios móviles por categoría
 *   - Outlier K=2.5 por categoría (≥5 transacciones)
 *   - Desviación ≥ 15% Y diferencia absoluta ≥ 1.00 unidad de moneda
 *   - Insight global: gasto mensual vs promedio histórico (+30%)
 * =====================================================
 */
class LeakAuditorAgent @Inject constructor() : FinancialAgent {

    override val id = "leak-auditor"
    override val name = "Auditor de Fugas"
    override val priority = 10

    private val outlierK = 2.5
    private val minDeviationPercent = 15.0
    private val minAbsoluteDeviationCents = 100L

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        // Blindaje: excluir transferencias internas. mirrorOf != null identifica el lado
        // "espejo" de una transferencia entre cuentas propias — no es gasto real.
        val expenses = ctx.transactions.filter { it.type == TransactionType.EXPENSE && it.mirrorOf == null }
        if (expenses.size < 10) return results

        val sym = AppCurrencies.findByCode(ctx.currency).symbol

        // 1. Detección de gastos atípicos por categoría
        val byCategory = expenses.groupBy { it.categoryId ?: "sin-categoria" }

        for ((_, txs) in byCategory) {
            if (txs.size < 5) continue

            val catId = txs.first().categoryId
            val categoryName = ctx.categoryName(catId)
            val sorted = txs.sortedBy { it.date }
            val amounts = sorted.map {
                val rate = it.exchangeRate?.takeIf { r -> r > 0.0 }
                val effectiveCents = AgentMath.toCents(it.amount)
                if (rate != null) AgentMath.toCents(it.amount * rate)
                else AgentMath.convertAmount(effectiveCents, it.currency ?: ctx.currency, ctx.currency, ctx.rates)
            }

            val movingAvg = AgentMath.lastSma(amounts, minOf(7, amounts.size))
            val lastAmount = amounts.last()

            val deviation = if (movingAvg > 0L) ((lastAmount - movingAvg).toDouble() / movingAvg) * 100.0 else 0.0
            val absDeviation = kotlin.math.abs(lastAmount - movingAvg)

            val meetsMinDev = deviation >= minDeviationPercent
            val meetsMinAbs = absDeviation >= minAbsoluteDeviationCents

            if (movingAvg > 0L &&
                AgentMath.isOutlier(lastAmount, amounts, outlierK) &&
                lastAmount > movingAvg && meetsMinDev && meetsMinAbs
            ) {
                val lastFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(lastAmount))
                val avgFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(movingAvg))
                val devFormatted = String.format(Locale.US, "%.0f", deviation)

                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = if (deviation > 50.0) AgentSeverity.CRITICAL else AgentSeverity.WARNING,
                        title = "Gasto inusual en $categoryName",
                        description = "Se registró un gasto de $sym $lastFormatted en $categoryName, un $devFormatted% por encima de ${ctx.p("tu", "su")} promedio habitual ($sym $avgFormatted). Revisa si corresponde a un gasto planificado.",
                        metric = "$sym $lastFormatted",
                        change = deviation,
                        navigationRoute = "transactions"
                    )
                )
            }
        }

        // 2. Insight global: gasto del mes en curso vs promedio histórico
        val today = LocalDate.now()
        val thisMonthStart = today.withDayOfMonth(1)
        val fmt = DateTimeFormatter.ISO_LOCAL_DATE

        val thisMonthTx = expenses.filter { tx ->
            runCatching { LocalDate.parse(tx.date, fmt) }.getOrNull()?.let {
                !it.isBefore(thisMonthStart) && !it.isAfter(today)
            } ?: false
        }
        val thisMonthTotal = AgentMath.sumExpenses(
            thisMonthTx.map {
                val rate = it.exchangeRate?.takeIf { r -> r > 0.0 }
                val cents = AgentMath.toCents(it.amount)
                if (rate != null) AgentMath.toCents(it.amount * rate)
                else AgentMath.convertAmount(cents, it.currency ?: ctx.currency, ctx.currency, ctx.rates)
            }
        )

        val byMonth = mutableMapOf<String, Long>()
        expenses.forEach { tx ->
            val key = tx.date.take(7) // "YYYY-MM"
            val rate = tx.exchangeRate?.takeIf { it > 0.0 }
            val cents = AgentMath.toCents(tx.amount)
            val amt = if (rate != null) AgentMath.toCents(tx.amount * rate)
                      else AgentMath.convertAmount(cents, tx.currency ?: ctx.currency, ctx.currency, ctx.rates)
            byMonth[key] = (byMonth[key] ?: 0L) + amt
        }
        val monthlyTotals = byMonth.values.toList()
        val avgMonthly = if (monthlyTotals.size >= 2)
            monthlyTotals.sum() / monthlyTotals.size.toLong() else 0L

        if (thisMonthTotal > 0L && avgMonthly > 0L &&
            monthlyTotals.size >= 2 && thisMonthTotal.toDouble() > avgMonthly * 1.30
        ) {
            val pct = ((thisMonthTotal - avgMonthly).toDouble() / avgMonthly) * 100.0
            if (pct >= minDeviationPercent) {
                val totalFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(thisMonthTotal))
                val avgFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(avgMonthly))
                val pctFormatted = String.format(Locale.US, "%.0f", pct)

                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.WARNING,
                        title = "Gasto mensual por encima del promedio",
                        description = "En lo que va del mes ${ctx.p("llevas", "llevan")} gastados $sym $totalFormatted, lo que representa un $pctFormatted% más que ${ctx.p("tu", "su")} promedio mensual histórico ($sym $avgFormatted).",
                        metric = "$sym $totalFormatted",
                        change = pct,
                        navigationRoute = "transactions"
                    )
                )
            }
        }

        return results
    }
}

