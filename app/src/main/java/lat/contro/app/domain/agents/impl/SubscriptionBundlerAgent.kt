package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AppCurrencies
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: OPTIMIZADOR DE BUNDLES
 * Port bancario de subscriptionBundlerAgent.ts:
 *   - Si en la misma categoría hay ≥ 2 suscripciones activas
 *   - Y la suma supera el umbral según divisa → Sugiere paquete familiar o combo
 *   - Umbral adaptativo por moneda (PEN: 50, USD: 15, EUR: 15, MXN: 300, etc.)
 * =====================================================
 */
class SubscriptionBundlerAgent @Inject constructor() : FinancialAgent {

    override val id = "subscription-bundler"
    override val name = "Optimizador de Bundles"
    override val priority = 21

    private val minServicesForBundle = 2

    private fun getBundleThresholdCents(currency: String): Long {
        val amount = when (currency.uppercase()) {
            "USD", "EUR" -> 15.0
            "MXN" -> 300.0
            "COP" -> 60000.0
            "CLP", "ARS" -> 15000.0
            "BRL" -> 75.0
            else -> 50.0 // PEN y default
        }
        return AgentMath.toCents(amount)
    }

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val sym = AppCurrencies.findByCode(ctx.currency).symbol
        val activeSubs = ctx.subscriptions.filter { it.active }
        if (activeSubs.size < minServicesForBundle) return results

        val thresholdCents = getBundleThresholdCents(ctx.currency)

        // Agrupar por categoría
        val byCategory = activeSubs.groupBy { it.categoryId }

        for ((catId, subs) in byCategory) {
            if (catId.isNullOrBlank() || subs.size < minServicesForBundle) continue

            val monthlyTotalCents = subs.sumOf { sub ->
                val subAmtCents = AgentMath.toCents(sub.amount)
                val converted = AgentMath.convertAmount(subAmtCents, sub.currency ?: "PEN", ctx.currency, ctx.rates)
                if (sub.frequency.equals("yearly", ignoreCase = true)) converted / 12L else converted
            }

            if (monthlyTotalCents < thresholdCents) continue

            val categoryName = ctx.categoryName(catId)
            val monthlyFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(monthlyTotalCents))
            val annualFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(monthlyTotalCents * 12L))

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.INFO,
                    title = "¿Agrupar servicios en \"$categoryName\"?",
                    description = "${ctx.p("Pagas", "Pagan")} por ${subs.size} servicios en la categoría $categoryName (${subs.joinToString(", ") { it.description }}), sumando $sym $monthlyFormatted al mes ($sym $annualFormatted al año). Revisa si ofrecen planes familiares, anuales o paquetes combinados para optimizar el gasto.",
                    metric = "$sym $monthlyFormatted/mes",
                    navigationRoute = "subscriptions"
                )
            )
        }

        return results
    }
}

