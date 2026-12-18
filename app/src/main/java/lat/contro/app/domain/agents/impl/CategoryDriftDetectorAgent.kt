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
 * AGENTE: DETECTOR DE DERIVA
 * Port bancario de categoryDriftDetectorAgent.ts:
 *   - SMA(3 meses anteriores) vs últimos 2 meses consecutivos
 *   - Si AMBOS meses recientes > SMA × 1.25 → Alerta de tendencia de aumento
 *   - Guardia: Desviación absoluta mínima de 5.00 unidades para evitar falsos positivos por centavos
 *   - Usa tipo de cambio histórico guardado en cada movimiento
 * =====================================================
 */
class CategoryDriftDetectorAgent @Inject constructor() : FinancialAgent {

    override val id = "category-drift-detector"
    override val name = "Detector de Deriva"
    override val priority = 11

    private val smaMonths = 3
    private val consecutiveMonths = 2
    private val driftThreshold = 1.25
    private val minAbsoluteDriftCents = 500L // 5.00 unidades de moneda mínima

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        // Blindaje: excluir transferencias internas. Un traspaso entre cuentas propias
        // no representa gasto real en ninguna categoría y no debe mover el promedio histórico.
        val expenses = ctx.transactions.filter { it.type == TransactionType.EXPENSE && it.mirrorOf == null }
        if (expenses.size < 10) return results

        val sym = AppCurrencies.findByCode(ctx.currency).symbol
        val today = LocalDate.now()
        val fmt = DateTimeFormatter.ISO_LOCAL_DATE
        val totalMonths = smaMonths + consecutiveMonths

        // Totales mensuales por categoría en moneda base usando tipo de cambio histórico
        // categoryId → monthKey → totalAmountCents
        val byCategoryByMonth = mutableMapOf<String, MutableMap<String, Long>>()

        for (i in 0 until totalMonths) {
            val monthStart = today.minusMonths(i.toLong()).withDayOfMonth(1)
            val monthEnd = monthStart.plusMonths(1).minusDays(1)
            val key = "${monthStart.year}-${monthStart.monthValue.toString().padStart(2, '0')}"

            val inMonth = expenses.filter { tx ->
                runCatching { LocalDate.parse(tx.date, fmt) }.getOrNull()?.let {
                    !it.isBefore(monthStart) && !it.isAfter(monthEnd)
                } ?: false
            }

            for (tx in inMonth) {
                val cat = tx.categoryId ?: "sin-categoria"
                val rate = tx.exchangeRate ?: 1.0
                val effectiveRate = if (rate > 0.0) rate else 1.0
                val amt = AgentMath.toCents(tx.amount * effectiveRate)
                byCategoryByMonth
                    .getOrPut(cat) { mutableMapOf() }
                    .merge(key, amt) { a, b -> a + b }
            }
        }

        val monthKeys = (0 until totalMonths).map { i ->
            val d = today.minusMonths(i.toLong()).withDayOfMonth(1)
            "${d.year}-${d.monthValue.toString().padStart(2, '0')}"
        }

        if (monthKeys.size < totalMonths) return results

        val recentM0 = monthKeys[0] // Mes actual
        val recentM1 = monthKeys[1] // Mes anterior
        val smaM2 = monthKeys[2]    // Hace 2 meses
        val smaM3 = monthKeys[3]    // Hace 3 meses
        val smaM4 = monthKeys[4]    // Hace 4 meses

        for ((catId, byMonth) in byCategoryByMonth) {
            val m2 = byMonth[smaM2] ?: 0L
            val m3 = byMonth[smaM3] ?: 0L
            val m4 = byMonth[smaM4] ?: 0L
            val sma = (m2 + m3 + m4) / smaMonths.toLong()
            if (sma <= 0L) continue

            val r0 = byMonth[recentM0] ?: 0L
            val r1 = byMonth[recentM1] ?: 0L

            if (r0.toDouble() >= sma * driftThreshold && r1.toDouble() >= sma * driftThreshold) {
                val avgRecent = (r0 + r1) / consecutiveMonths.toLong()
                val absoluteIncrease = avgRecent - sma

                // Guardia anti-falsos positivos: ignorar si la diferencia real es menor a 5.00 unidades
                if (absoluteIncrease < minAbsoluteDriftCents) continue

                val increasePercent = ((avgRecent - sma).toDouble() / sma) * 100.0
                val catName = ctx.categoryName(catId)
                val avgRecentFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(avgRecent))
                val smaFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(sma))
                val incPctFormatted = String.format(Locale.US, "%.0f", increasePercent)

                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = if (increasePercent >= 50.0) AgentSeverity.WARNING else AgentSeverity.INFO,
                        title = "Gastos en \"$catName\" han subido",
                        description = "En los últimos 2 meses el gasto mensual en $catName es de $sym $avgRecentFormatted, un $incPctFormatted% por encima de ${ctx.p("tu", "su")} promedio anterior ($sym $smaFormatted/mes). Revisa si es una tendencia que ${ctx.p("quieres", "quieren")} mantener.",
                        metric = "+$incPctFormatted%",
                        change = increasePercent,
                        navigationRoute = "transactions"
                    )
                )
            }
        }

        return results
    }
}

