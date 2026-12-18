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
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: GUARDIÁN (Runway — Predicción Día Cero)
 * Port bancario de runwayGuardianAgent.ts:
 *   - Runway = (Balance - Pagos próximos 15d) / Gasto diario promedio (últimos 30d)
 *   - < 7 días → CRITICAL | < 15 días → WARNING
 *   - Multimoneda: Convierte deudas y suscripciones a la divisa del contexto
 *   - Cero marcas inventadas ni suposiciones
 * =====================================================
 */
class RunwayGuardianAgent @Inject constructor() : FinancialAgent {

    override val id = "runway-guardian"
    override val name = "Guardián"
    override val priority = 15

    private val warningDays = 15
    private val criticalDays = 7
    private val lookbackDays = 30L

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

        // 2. Gasto diario promedio últimos 30 días
        val startLookback = today.minusDays(lookbackDays)
        val last30Expenses = ctx.transactions.filter { tx ->
            if (tx.type != TransactionType.EXPENSE) return@filter false
            // Blindaje: excluir transferencias internas. Un traspaso entre cuentas
            // propias no es un gasto real y no debe inflar el burn rate.
            if (tx.mirrorOf != null) return@filter false
            runCatching { LocalDate.parse(tx.date, fmt) }.getOrNull()?.let {
                !it.isBefore(startLookback) && !it.isAfter(today)
            } ?: false
        }
        val totalExpenseCents = last30Expenses.sumOf { tx ->
            val txAmtCents = AgentMath.toCents(tx.amount)
            // Prioridad: tasa registrada en la tx; fallback: ctx.rates (FX real)
            val rate = tx.exchangeRate?.takeIf { it > 0.0 }
            if (rate != null) AgentMath.toCents(tx.amount * rate)
            else AgentMath.convertAmount(txAmtCents, tx.currency ?: "PEN", ctx.currency, ctx.rates)
        }
        val dailyBurnCents = totalExpenseCents / lookbackDays

        if (dailyBurnCents <= 0L) return results

        // 3. Pagos programados en los próximos 15 días convertidos a la moneda del contexto
        val endWindow = today.plusDays(warningDays.toLong())
        var upcomingPaymentsCents = 0L

        for (sub in ctx.subscriptions.filter { it.active }) {
            val nextDate = getNextPaymentDate(sub, today)
            if (nextDate != null && !nextDate.isBefore(today) && !nextDate.isAfter(endWindow)) {
                val amtCents = AgentMath.toCents(sub.amount)
                val converted = AgentMath.convertAmount(amtCents, sub.currency ?: "PEN", ctx.currency, ctx.rates)
                upcomingPaymentsCents += converted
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
            if (!dueDate.isBefore(today) && !dueDate.isAfter(endWindow)) {
                val remCents = AgentMath.toCents(remaining)
                val converted = AgentMath.convertAmount(remCents, debt.currency ?: "PEN", ctx.currency, ctx.rates)
                upcomingPaymentsCents += converted
            }
        }

        val availableCents = totalBalanceCents - upcomingPaymentsCents
        val runwayDays = if (dailyBurnCents > 0L) (availableCents / dailyBurnCents).toInt() else Int.MAX_VALUE

        val balFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(totalBalanceCents))
        val upcomingFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(upcomingPaymentsCents))
        val burnFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(dailyBurnCents))

        when {
            runwayDays < 0 -> {
                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.CRITICAL,
                        title = "Saldo insuficiente para compromisos",
                        description = "${ctx.p("Tu", "Su")} balance ($sym $balFormatted) es menor que los pagos próximos a 15 días ($sym $upcomingFormatted). ${ctx.p("Tus", "Sus")} gastos diarios promedian $sym $burnFormatted/día.",
                        metric = "$runwayDays días",
                        navigationRoute = "accounts"
                    )
                )
            }
            runwayDays < criticalDays -> {
                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.CRITICAL,
                        title = "Poco margen: menos de $criticalDays días",
                        description = "A ${ctx.p("tu", "su")} ritmo actual de gasto ($sym $burnFormatted/día), el dinero ${ctx.p("te", "les")} alcanzaría para ~$runwayDays días. Considera reducir gastos o diferir pagos.",
                        metric = "~$runwayDays días",
                        navigationRoute = "accounts"
                    )
                )
            }
            runwayDays < warningDays -> {
                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = AgentSeverity.WARNING,
                        title = "Atención: ${ctx.p("tu", "su")} dinero ${ctx.p("te", "les")} alcanza menos de $warningDays días",
                        description = "${ctx.p("Tu", "Su")} dinero ${ctx.p("te", "les")} alcanzaría para ~$runwayDays días tras cubrir compromisos inmediatos. Gasto diario promedio: $sym $burnFormatted.",
                        metric = "~$runwayDays días",
                        navigationRoute = "accounts"
                    )
                )
            }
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

