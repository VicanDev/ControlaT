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
import java.time.temporal.ChronoUnit
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: CONSERJE DE SUSCRIPCIONES
 * Port bancario de subscriptionConciergeAgent.ts:
 *   - Detecta suscripciones duplicadas usando similitud de texto (Levenshtein ≥ 75% o subcadena)
 *   - Alerta sobre bajo uso (> 90 días activa y < 3 pagos registrados con el nombre del servicio)
 *   - Calcula gasto anual consolidado en la moneda preferida del usuario
 *   - Cero marcas inventadas ni suposiciones
 * =====================================================
 */
class SubscriptionConciergeAgent @Inject constructor() : FinancialAgent {

    override val id = "subscription-concierge"
    override val name = "Conserje de Suscripciones"
    override val priority = 20

    private val similarityThreshold = 0.75
    private val lowUsageDays = 90L
    private val lowUsageTxCount = 3
    private val minDescriptionLength = 3

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val activeSubs = ctx.subscriptions.filter { it.active }

        if (activeSubs.isEmpty()) return results

        val userSymbol = AppCurrencies.findByCode(ctx.currency).symbol

        // 1. Detección de duplicados mediante similitud de texto entre descripciones
        // Blindaje NPE: usar safe-call en description para evitar NullPointerException
        // si el campo llega nulo desde Room (modelo permite nullabilidad).
        val subsWithDesc = activeSubs.filter { (it.description?.trim() ?: "").length >= minDescriptionLength }
        val seenPairs = mutableSetOf<String>()

        for (i in subsWithDesc.indices) {
            for (j in (i + 1) until subsWithDesc.size) {
                val a = subsWithDesc[i]
                val b = subsWithDesc[j]
                val descA = a.description.trim()
                val descB = b.description.trim()
                val sim = AgentMath.similarity(descA, descB)
                val contained = AgentMath.isSubstringContained(descA, descB)

                val pairKey = if (a.id < b.id) "${a.id}-${b.id}" else "${b.id}-${a.id}"
                if ((sim >= similarityThreshold || contained) && !seenPairs.contains(pairKey)) {
                    seenPairs.add(pairKey)
                    val simPct = (sim * 100).toInt()
                    results.add(
                        AgentResult(
                            agentId = id,
                            agentName = name,
                            severity = AgentSeverity.WARNING,
                            title = "Posible suscripción duplicada",
                            description = "\"$descA\" y \"$descB\" podrían ser el mismo servicio. Revisa si ${ctx.p("tienes", "tienen")} dos cuentas activas para el mismo servicio.",
                            metric = "$simPct% similitud",
                            navigationRoute = "subscriptions"
                        )
                    )
                }
            }
        }

        // 2. Bajo uso: suscripción activa > 90 días con menos de 3 transacciones asociadas a su nombre
        val today = LocalDate.now()
        for (sub in activeSubs) {
            val subDesc = sub.description?.trim() ?: ""
            if (subDesc.length < minDescriptionLength) continue

            val created = runCatching {
                LocalDate.parse((sub.createdAt ?: "").take(10), DateTimeFormatter.ISO_LOCAL_DATE)
            }.getOrDefault(today)

            val daysActive = ChronoUnit.DAYS.between(created, today)
            if (daysActive < lowUsageDays) continue

            val subDescNorm = AgentMath.normalizeForCompare(subDesc)
            val relatedTx = ctx.transactions.filter { tx ->
                if (tx.type != TransactionType.EXPENSE) return@filter false
                val txDescNorm = AgentMath.normalizeForCompare(tx.description)
                if (txDescNorm.isEmpty()) return@filter false
                txDescNorm.contains(subDescNorm) || subDescNorm.contains(txDescNorm)
            }

            if (relatedTx.size < lowUsageTxCount) {
                val subSymbol = AppCurrencies.findByCode(sub.currency).symbol
                val subAmtFormatted = String.format(Locale.US, "%.2f", sub.amount)
                val freqLabel = if (sub.frequency.equals("yearly", ignoreCase = true)) "año" else "mes"
                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.INFO,
                        title = "¿Usas \"${sub.description}\"?",
                        description = "Llevas $daysActive días con esta suscripción ($subSymbol $subAmtFormatted/$freqLabel) pero solo ${relatedTx.size} pagos registrados. Si ya no la usas, considera cancelarla para liberar dinero.",
                        metric = "${relatedTx.size} pagos en $daysActive días",
                        navigationRoute = "subscriptions"
                    )
                )
            }
        }

        // 3. Resumen anual de suscripciones consolidado
        val annualTotalCents = activeSubs.sumOf { sub ->
            val subCurrency = sub.currency ?: "PEN"
            val subAmtCents = AgentMath.toCents(sub.amount)
            val convertedCents = AgentMath.convertAmount(subAmtCents, subCurrency, ctx.currency, ctx.rates)
            if (sub.frequency.equals("yearly", ignoreCase = true)) convertedCents else convertedCents * 12L
        }

        // Solo disparar si el gasto anual supera 1.00 en la moneda del contexto
        if (annualTotalCents > 100L) {
            val annualFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(annualTotalCents))
            val monthlyFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(annualTotalCents / 12L))
            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.INFO,
                    title = "Gasto anual en suscripciones",
                    description = "${ctx.p("Tus", "Sus")} ${activeSubs.size} suscripcione${if (activeSubs.size == 1) "" else "s"} suman $userSymbol $annualFormatted al año ($userSymbol $monthlyFormatted/mes en promedio).",
                    metric = "$userSymbol $annualFormatted/año",
                    navigationRoute = "subscriptions"
                )
            )
        }

        return results
    }
}

