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
 * AGENTE: AJUSTADOR DE METAS
 * Port bancario de smartGoalAdjusterAgent.ts:
 *   - Ajusta metas según capacidad real de ahorro (regla del 30% del sobrante)
 *   - Capacidad = (Ingresos - Suscripciones) × 30%
 *   - Si meta.mensual_requerido > capacidad → Alerta sugerir extender plazo o ajustar monto
 *   - Si existe excedente significativo (> 20% de capacidad) y hay metas activas → Sugerir aumentar aporte
 *   - Guardia: No sugerir aumentar aporte si todas las metas ya están completadas o vencidas
 * =====================================================
 */
class SmartGoalAdjusterAgent @Inject constructor() : FinancialAgent {

    override val id = "smart-goal-adjuster"
    override val name = "Ajustador de Metas"
    override val priority = 13

    private val savingsRate = 0.30
    private val lookbackMonths = 3
    private val surplusThresholdPercent = 20

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val sym = AppCurrencies.findByCode(ctx.currency).symbol
        val today = LocalDate.now()
        val fmt = DateTimeFormatter.ISO_LOCAL_DATE

        // 1. Ingresos mensuales promedio (últimos 3 meses) convertidos a moneda del contexto
        val lookbackStart = today.minusMonths(lookbackMonths.toLong()).withDayOfMonth(1)
        val recentIncomeTx = ctx.transactions.filter { tx ->
            if (tx.type != TransactionType.INCOME) return@filter false
            // Blindaje: excluir traspasos internos que sobreestiman los ingresos reales.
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

        // 2. Gastos mensuales recurrentes de suscripciones
        val monthlyRecurringCents = ctx.subscriptions.filter { it.active }.sumOf { sub ->
            val subAmtCents = AgentMath.toCents(sub.amount)
            val converted = AgentMath.convertAmount(subAmtCents, sub.currency ?: "PEN", ctx.currency, ctx.rates)
            if (sub.frequency.equals("yearly", ignoreCase = true)) converted / 12L else converted
        }

        // 3. Capacidad de ahorro sugerida (30% del remanente tras suscripciones fijas)
        val disposableCents = (monthlyIncomeCents - monthlyRecurringCents).coerceAtLeast(0L)
        val capacityMonthlyCents = (disposableCents * savingsRate).toLong()

        if (capacityMonthlyCents <= 0L && ctx.goals.isEmpty()) return results

        var totalMonthlyGoalsCents = 0L

        for (goal in ctx.goals) {
            val remaining = goal.targetAmount - goal.currentAmount
            if (remaining <= 0.0) continue

            val deadline = goal.deadline?.take(10)?.let {
                runCatching { LocalDate.parse(it, fmt) }.getOrNull()
            } ?: continue

            if (deadline.isBefore(today) || deadline.isEqual(today)) continue

            val monthsLeft = ChronoUnit.MONTHS.between(today, deadline).toInt().coerceAtLeast(1)
            // Blindaje: coerceAtLeast(0.0) evita que metas sobrefinanciadas
            // (current_amount > target_amount) generen requerimientos mensuales negativos.
            val remainingCents = AgentMath.toCents(remaining.coerceAtLeast(0.0))
            val remainingInTarget = AgentMath.convertAmount(remainingCents, goal.currency, ctx.currency, ctx.rates)
            val monthlyRequired = remainingInTarget / monthsLeft.toLong()
            totalMonthlyGoalsCents += monthlyRequired

            if (monthlyRequired > capacityMonthlyCents && capacityMonthlyCents > 0L) {
                val reqFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(monthlyRequired))
                val capFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(capacityMonthlyCents))

                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.WARNING,
                        title = "Meta \"${goal.name}\" requiere más del 30% de ${ctx.p("tu", "su")} capacidad",
                        description = "Para alcanzar esta meta necesitas $sym $reqFormatted/mes, pero ${ctx.p("tu", "su")} capacidad de ahorro sugerida (30% del sobrante tras suscripciones) es $sym $capFormatted/mes. Considera extender la fecha límite o reducir el monto objetivo.",
                        metric = "$sym $reqFormatted/mes",
                        navigationRoute = "goals"
                    )
                )
            }
        }

        val surplusCents = capacityMonthlyCents - totalMonthlyGoalsCents

        // Guardia de metas activas:
        // Solo sugerir "ahorrar más" si existe al menos una meta con plazo futuro y monto pendiente.
        val hasActiveGoal = ctx.goals.any { g ->
            val remaining = g.targetAmount - g.currentAmount
            val deadline = g.deadline?.take(10)?.let { runCatching { LocalDate.parse(it, fmt) }.getOrNull() }
            remaining > 0.0 && deadline != null && deadline.isAfter(today)
        }

        if (
            surplusCents > (capacityMonthlyCents * (surplusThresholdPercent / 100.0)).toLong() &&
            capacityMonthlyCents > 0L &&
            hasActiveGoal
        ) {
            val capFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(capacityMonthlyCents))
            val currentGoalsFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(totalMonthlyGoalsCents))
            val surplusFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(surplusCents))

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.INFO,
                    title = "${ctx.p("Tienes", "Tienen")} margen para ahorrar más",
                    description = "${ctx.p("Tu", "Su")} capacidad de ahorro (30% del sobrante tras suscripciones) es $sym $capFormatted/mes y actualmente ${ctx.p("destinas", "destinan")} $sym $currentGoalsFormatted/mes a metas. ${ctx.p("Podrías", "Podrían")} aumentar el aporte en $sym $surplusFormatted/mes para llegar antes a ${ctx.p("tu", "su")} objetivo.",
                    metric = "$sym $surplusFormatted/mes de margen",
                    navigationRoute = "goals"
                )
            )
        }

        return results
    }
}

