package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: REBALANCEO PREDICTIVO
 * Port bancario de predictiveRebalancingAgent.ts:
 *   - Proyección de flujo de caja a 30/60/90 días
 *   - Compromisos futuros = Suscripciones activas + Metas vigentes
 *   - Si proyección a 60 días es negativa → Alerta para reducir aporte o posponer gasto
 *   - Si excedente a 90 días > 20% de ingresos → Sugerir acelerar meta activa existente
 *   - Guardia: si no hay ingresos en los últimos 3 meses, no emitir falsos positivos
 * =====================================================
 */
class PredictiveRebalancingAgent @Inject constructor() : FinancialAgent {

    override val id = "predictive-rebalancing"
    override val name = "Rebalanceo Predictivo"
    override val priority = 12

    private val lookbackMonths = 3
    private val surplusPercent = 20

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val sym = AppCurrencies.findByCode(ctx.currency).symbol
        val today = LocalDate.now()
        val fmt = DateTimeFormatter.ISO_LOCAL_DATE

        // 1. Balance total consolidado en la moneda del contexto
        var totalBalanceCents = 0L
        for (a in ctx.accounts) {
            val balCents = AgentMath.toCents(a.balance ?: 0.0)
            val converted = AgentMath.convertAmount(balCents, a.currency ?: "PEN", ctx.currency, ctx.rates)
            if (a.type == AccountType.CREDIT) {
                totalBalanceCents -= converted
            } else {
                totalBalanceCents += converted
            }
        }

        // 2. Promedio mensual de ingresos (últimos 3 meses) convertido a moneda del contexto
        val lookbackStart = today.minusMonths(lookbackMonths.toLong()).withDayOfMonth(1)
        val recentIncomeTx = ctx.transactions.filter { tx ->
            if (tx.type != TransactionType.INCOME) return@filter false
            // Blindaje: excluir el lado espejo de transferencias internas para no
            // sobreestimar ingresos con traspasos entre cuentas propias.
            if (tx.mirrorOf != null) return@filter false
            runCatching { LocalDate.parse(tx.date, fmt) }.getOrNull()?.let {
                !it.isBefore(lookbackStart) && !it.isAfter(today)
            } ?: false
        }

        val totalIncomeCents = recentIncomeTx.sumOf { tx ->
            val txAmtCents = AgentMath.toCents(tx.amount)
            AgentMath.convertAmount(txAmtCents, tx.currency ?: "PEN", ctx.currency, ctx.rates)
        }
        val monthlyIncomeCents = totalIncomeCents / lookbackMonths.toLong()

        // Guardia de datos mínimos:
        // Sin ingresos registrados en los últimos 3 meses, la proyección matemática es
        // artificialmente negativa. No disparar alertas sin información verídica.
        if (monthlyIncomeCents <= 0L) return results

        // 3. Gastos recurrentes mensuales de suscripciones convertidos a moneda del contexto
        val monthlyRecurringCents = ctx.subscriptions.filter { it.active }.sumOf { sub ->
            val subAmtCents = AgentMath.toCents(sub.amount)
            val converted = AgentMath.convertAmount(subAmtCents, sub.currency ?: "PEN", ctx.currency, ctx.rates)
            if (sub.frequency.equals("yearly", ignoreCase = true)) converted / 12L else converted
        }

        // 4. Compromisos mensuales requeridos por metas activas con plazo futuro
        var totalMonthlyGoalsCents = 0L
        var topGoalName: String? = null
        var topMonthlyCents = 0L

        for (g in ctx.goals) {
            val remainingCents = AgentMath.toCents(g.targetAmount - g.currentAmount)
            if (remainingCents <= 0L) continue
            val deadline = g.deadline?.take(10)?.let {
                runCatching { LocalDate.parse(it, fmt) }.getOrNull()
            } ?: continue
            if (deadline.isBefore(today) || deadline.isEqual(today)) continue

            val monthsLeft = ChronoUnit.MONTHS.between(today, deadline).toInt().coerceAtLeast(1)
            val remainingInTarget = AgentMath.convertAmount(remainingCents, g.currency ?: "PEN", ctx.currency, ctx.rates)
            val monthlyRequired = remainingInTarget / monthsLeft.toLong()
            totalMonthlyGoalsCents += monthlyRequired
            if (monthlyRequired > topMonthlyCents) {
                topMonthlyCents = monthlyRequired
                topGoalName = g.name
            }
        }

        // 5. Proyecciones
        val totalMonthlyCommitments = monthlyRecurringCents + totalMonthlyGoalsCents
        val monthlyNetCents = monthlyIncomeCents - totalMonthlyCommitments

        val proj30 = totalBalanceCents + monthlyNetCents * 1L
        val proj60 = totalBalanceCents + monthlyNetCents * 2L
        val proj90 = totalBalanceCents + monthlyNetCents * 3L

        if (proj60 < 0L) {
            val suggestion = if (topGoalName != null) {
                "Considera reducir el aporte a la meta \"$topGoalName\" o posponer algún gasto recurrente."
            } else {
                "Considera reducir gastos recurrentes o suscripciones para no quedar en negativo."
            }
            val incomeFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(monthlyIncomeCents))
            val commitmentsFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(totalMonthlyCommitments))
            val proj60Formatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(proj60))

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = if (proj60 < proj30) AgentSeverity.CRITICAL else AgentSeverity.WARNING,
                    title = "Proyección negativa en 60 días",
                    description = "Con ${ctx.p("tu", "su")} ingreso promedio de $sym $incomeFormatted/mes y ${ctx.p("tus", "sus")} compromisos actuales (suscripciones + metas: $sym $commitmentsFormatted/mes), en ~2 meses ${ctx.p("podrías quedar", "podrían quedar")} en negativo ($sym $proj60Formatted). $suggestion",
                    metric = "$sym $proj60Formatted",
                    navigationRoute = "accounts"
                )
            )
        }

        // 6. Detección de excedente para sugerir ahorro en meta activa existente
        if (monthlyIncomeCents > 0L && proj90 > (monthlyIncomeCents * (1 + surplusPercent / 100.0)).toLong()) {
            val surplusCents = proj90 - monthlyIncomeCents
            val goalToSuggest = ctx.goals.find { g ->
                val remaining = g.targetAmount - g.currentAmount
                val deadline = g.deadline?.take(10)?.let { runCatching { LocalDate.parse(it, fmt) }.getOrNull() }
                remaining > 0.0 && deadline != null && deadline.isAfter(today)
            }

            if (goalToSuggest != null) {
                val surplusFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(surplusCents))
                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.INFO,
                        title = "${ctx.p("Tienes", "Tienen")} margen para ahorrar más",
                        description = "${ctx.p("Tu", "Su")} proyección a 90 días deja un excedente de $sym $surplusFormatted (más del $surplusPercent% de ${ctx.p("tu", "su")} ingreso mensual). Considera aumentar el aporte a la meta \"${goalToSuggest.name}\" para alcanzarla antes.",
                        metric = "$sym $surplusFormatted",
                        navigationRoute = "goals"
                    )
                )
            }
        }

        return results
    }
}

