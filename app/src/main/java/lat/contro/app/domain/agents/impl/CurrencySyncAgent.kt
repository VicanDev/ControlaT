package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: CAMBISTA (Currency Sync)
 * Port bancario de currencySyncAgent.ts:
 *   - Detecta deudas y obligaciones en monedas distintas a la preferida del usuario
 *   - Reporta montos reales con el símbolo y código de cada divisa
 *   - Cero tasas inventadas ni monedas hardcodeadas
 * =====================================================
 */
class CurrencySyncAgent @Inject constructor() : FinancialAgent {

    override val id = "currency-sync"
    override val name = "Cambista"
    override val priority = 25

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()
        val userSymbol = AppCurrencies.findByCode(ctx.currency).symbol

        // 1. Detectar deudas activas en moneda extranjera
        val foreignDebts = ctx.debts.filter { debt ->
            debt.type == DebtType.PAYABLE &&
            debt.status != DebtStatus.PAID &&
            !(debt.currency ?: "PEN").equals(ctx.currency, ignoreCase = true) &&
            (debt.totalAmount - debt.paidAmount) > 0.0
        }

        val byCurrency = foreignDebts.groupBy { it.currency ?: "USD" }
        for ((currCode, debtsList) in byCurrency) {
            val totalForeignRemaining = debtsList.sumOf { it.totalAmount - it.paidAmount }
            val foreignSymbol = AppCurrencies.findByCode(currCode).symbol
            val totalForeignCents = AgentMath.toCents(totalForeignRemaining)
            val totalForeignFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(totalForeignCents))

            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.WARNING,
                    title = "Deudas pendientes en $currCode",
                    description = "${ctx.p("Tienes", "Tienen")} ${debtsList.size} deuda${if (debtsList.size == 1) "" else "s"} activa${if (debtsList.size == 1) "" else "s"} en $currCode por un total de $foreignSymbol $totalForeignFormatted (${debtsList.joinToString(", ") { it.person }}). Monitorea el tipo de cambio respecto a $userSymbol (${ctx.currency}) para evitar variaciones imprevistas.",
                    metric = "$foreignSymbol $totalForeignFormatted",
                    navigationRoute = "debts"
                )
            )
        }

        // 2. Transacciones en moneda extranjera
        val foreignTxs = ctx.transactions.filter {
            !(it.currency ?: "PEN").equals(ctx.currency, ignoreCase = true)
        }
        if (foreignTxs.size >= 3) {
            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.INFO,
                    title = "Movimientos en moneda extranjera",
                    description = "Hay ${foreignTxs.size} movimientos registrados en monedas distintas a ${ctx.currency}. Asegúrate de ingresar el tipo de cambio aplicado en cada transacción para mantener la exactitud de tus balances.",
                    metric = "${foreignTxs.size} transacciones",
                    navigationRoute = "transactions"
                )
            )
        }

        return results
    }
}

