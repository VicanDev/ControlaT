package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: GUARDIÁN DE FLUJO DE CAJA
 * Port bancario de cashFlowGuardianAgent.ts:
 *   - Simula día a día los próximos 30 días: balance - gasto_diario - pagos_programados
 *   - Si el balance inicial YA es negativo → Alerta CRÍTICA inmediata sin simulación
 *   - Convierte todas las deudas y suscripciones a la moneda del contexto
 *   - Métrica precisa: "Día N: $sym $monto"
 * =====================================================
 */
class CashFlowGuardianAgent @Inject constructor() : FinancialAgent {

    override val id = "cash-flow-guardian"
    override val name = "Guardián de Flujo"
    override val priority = 14

    private val simulationDays = 30
    private val lookbackDays = 30L

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val sym = AppCurrencies.findByCode(ctx.currency).symbol
        val today = LocalDate.now()
        val fmt = DateTimeFormatter.ISO_LOCAL_DATE

        // 1. Balance total combinado en la moneda del contexto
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

        // 2. Gasto diario promedio en los últimos 30 días
        val startLookback = today.minusDays(lookbackDays)
        val last30Expenses = ctx.transactions.filter { tx ->
            if (tx.type != TransactionType.EXPENSE) return@filter false
            // Blindaje: excluir transferencias internas del cálculo de gasto diario.
            if (tx.mirrorOf != null) return@filter false
            runCatching { LocalDate.parse(tx.date, fmt) }.getOrNull()?.let {
                !it.isBefore(startLookback) && !it.isAfter(today)
            } ?: false
        }
        val totalExpenseCents = last30Expenses.sumOf { tx ->
            val txAmtCents = AgentMath.toCents(tx.amount)
            val rate = tx.exchangeRate?.takeIf { it > 0.0 }
            if (rate != null) AgentMath.toCents(tx.amount * rate)
            else AgentMath.convertAmount(txAmtCents, tx.currency ?: "PEN", ctx.currency, ctx.rates)
        }
        val dailyBurnCents = totalExpenseCents / lookbackDays

        // 3. Guardia crítica: si el balance inicial ya es negativo, alertar de inmediato
        if (totalBalanceCents < 0L) {
            val balFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(totalBalanceCents))
            val burnFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(dailyBurnCents))
            val burnClause = if (dailyBurnCents > 0L) " Con un gasto diario de $sym $burnFormatted, la situación se agrava cada día." else ""

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.CRITICAL,
                    title = "${ctx.p("Tu", "Su")} balance neto ya es negativo",
                    description = "El balance combinado de ${ctx.p("tus", "sus")} cuentas es $sym $balFormatted (incluyendo deudas en tarjetas de crédito).$burnClause Revisa el detalle de cuentas y prioriza saldar las deudas más caras.",
                    metric = "$sym $balFormatted",
                    navigationRoute = "accounts"
                )
            )
            return results
        }

        // Si no hay historial de gasto ni compromisos programados, no simular
        val endSim = today.plusDays(simulationDays.toLong())
        data class ScheduledPayment(val date: LocalDate, val amount: Long, val label: String)
        val scheduled = mutableListOf<ScheduledPayment>()

        for (sub in ctx.subscriptions.filter { it.active }) {
            val nextDate = getNextPaymentDate(sub, today)
            if (nextDate != null && !nextDate.isBefore(today) && !nextDate.isAfter(endSim)) {
                val subAmtCents = AgentMath.toCents(sub.amount)
                val converted = AgentMath.convertAmount(subAmtCents, sub.currency ?: "PEN", ctx.currency, ctx.rates)
                scheduled.add(ScheduledPayment(nextDate, converted, sub.description.ifBlank { "Suscripción" }))
            }
        }

        for (debt in ctx.debts) {
            if (debt.type != DebtType.PAYABLE) continue
            if (debt.status == DebtStatus.PAID) continue
            val remaining = debt.totalAmount - debt.paidAmount
            if (remaining <= 0.0) continue
            val dueDate = debt.dueDate?.take(10)?.let {
                runCatching { LocalDate.parse(it, fmt) }.getOrNull()
            } ?: continue
            if (!dueDate.isBefore(today) && !dueDate.isAfter(endSim)) {
                val remCents = AgentMath.toCents(remaining)
                val converted = AgentMath.convertAmount(remCents, debt.currency ?: "PEN", ctx.currency, ctx.rates)
                scheduled.add(ScheduledPayment(dueDate, converted, "Deuda: ${debt.person}"))
            }
        }

        if (dailyBurnCents <= 0L && scheduled.isEmpty()) return results

        // 4. Simulación día a día
        var runningBalance = totalBalanceCents
        var firstNegativeDay: LocalDate? = null
        var triggerLabel: String? = null
        var balanceAtDay = 0L

        for (i in 0..simulationDays) {
            val day = today.plusDays(i.toLong())

            if (dailyBurnCents > 0L) {
                runningBalance -= dailyBurnCents
            }

            for (payment in scheduled.filter { it.date == day }) {
                runningBalance -= payment.amount
                if (runningBalance < 0L && firstNegativeDay == null) {
                    firstNegativeDay = day
                    triggerLabel = payment.label
                    balanceAtDay = runningBalance
                }
            }

            if (runningBalance < 0L && firstNegativeDay == null) {
                firstNegativeDay = day
                triggerLabel = if (dailyBurnCents > 0L) "gastos diarios" else null
                balanceAtDay = runningBalance
            }
        }

        if (firstNegativeDay != null) {
            val dayIndex = ChronoUnit.DAYS.between(today, firstNegativeDay).toInt()
            val suggestion = if (triggerLabel != null && triggerLabel != "gastos diarios") {
                "Considera diferir el pago de \"$triggerLabel\" o reforzar el saldo antes de esa fecha."
            } else {
                "Considera reducir gastos variables o diferir algún compromiso programado."
            }

            val balFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(balanceAtDay))
            val burnFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(dailyBurnCents))

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = if (dayIndex <= 7) AgentSeverity.CRITICAL else AgentSeverity.WARNING,
                    title = "${ctx.p("Podrías", "Podrían")} quedar en negativo",
                    description = "Proyección al $firstNegativeDay: saldo estimado $sym $balFormatted (gasto diario promedio: $sym $burnFormatted/día). $suggestion",
                    metric = "Día $dayIndex: $sym $balFormatted",
                    navigationRoute = "accounts"
                )
            )
        }

        return results
    }

    private fun getNextPaymentDate(sub: Subscription, today: LocalDate): LocalDate? {
        return try {
            if (!sub.nextPaymentDate.isNullOrBlank()) {
                LocalDate.parse(sub.nextPaymentDate.take(10), DateTimeFormatter.ISO_LOCAL_DATE)
            } else {
                val billingDay = sub.billingDay.coerceIn(1, 28)
                var candidate = today.withDayOfMonth(billingDay)
                if (!candidate.isAfter(today)) candidate = candidate.plusMonths(1)
                candidate
            }
        } catch (e: Exception) { null }
    }
}

