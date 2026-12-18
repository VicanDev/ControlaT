package lat.contro.app.domain.agents.impl

import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.agents.util.AgentMath
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.TransactionType
import java.util.Locale
import javax.inject.Inject

/**
 * =====================================================
 * AGENTE: CENTINELA (Data Sentinel)
 * Port bancario de dataSentinelAgent.ts:
 *   - Valida: Saldo = Σ Ingresos - Σ Egresos (por cuenta individual)
 *   - Respeta la moneda nativa de cada cuenta/tarjeta
 *   - Ignora cuentas sin movimientos (evita falsos positivos en ajustes manuales)
 *   - Alerta ante discrepancias reales (≥ 1.00 unidad de moneda)
 * =====================================================
 */
class DataSentinelAgent @Inject constructor() : FinancialAgent {

    override val id = "data-sentinel"
    override val name = "Centinela"
    override val priority = 5 // Primero: integridad de datos antes de otros análisis

    private val minDiscrepancyCents = 100L // 1.00 en centavos

    override fun analyze(ctx: AgentContext): List<AgentResult> {
        val results = mutableListOf<AgentResult>()

        for (account in ctx.accounts) {
            // Blindaje: excluir transferencias internas (mirrorOf != null) que son simplemente
            // el espejo de un traspaso entre cuentas propias, no un ingreso/gasto real.
            val accountTxs = ctx.transactions.filter {
                it.accountId == account.id && it.mirrorOf == null
            }

            // Guardia: si la cuenta no tiene movimientos registrados, no alertar
            // (cualquier diferencia con el saldo inicial es un ajuste manual legítimo)
            if (accountTxs.isEmpty()) continue

            val accountCurrency = account.currency ?: "PEN"
            val symbol = AppCurrencies.findByCode(accountCurrency).symbol

            var expectedBalance = AgentMath.toCents(account.initialBalance ?: 0.0)
            val initialVal = kotlin.math.abs(account.initialBalance ?: 0.0)

            for (tx in accountTxs) {
                val desc = tx.description.trim().lowercase()
                // Blindaje: si existe una transacción redundante rotulada como "Saldo Inicial" que coincide con initialBalance,
                // no se debe sumar dos veces ya que expectedBalance ya partió de account.initialBalance.
                val isRedundantInitialTx = initialVal > 0.0 &&
                    (desc == "saldo inicial" || desc == "saldo base" || desc == "saldo de apertura" || desc == "balance inicial" || desc == "initial balance") &&
                    kotlin.math.abs(tx.amount - initialVal) < 0.01

                if (isRedundantInitialTx) continue

                // Convertir monto de transacción a la moneda de la cuenta si difieren
                val txCurrency = tx.currency ?: accountCurrency
                val txAmountCents = AgentMath.toCents(tx.amount)
                val convertedCents = if (!txCurrency.equals(accountCurrency, ignoreCase = true)) {
                    // Prioridad: tasa registrada en la transacción; fallback: ctx.rates (FX real)
                    val rate = tx.exchangeRate?.takeIf { it > 0.0 }
                    if (rate != null) {
                        (txAmountCents * rate).toLong()
                    } else {
                        AgentMath.convertAmount(txAmountCents, txCurrency, accountCurrency, ctx.rates)
                    }
                } else {
                    txAmountCents
                }

                if (account.type == AccountType.CREDIT) {
                    expectedBalance += if (tx.type == TransactionType.EXPENSE) convertedCents else -convertedCents
                } else {
                    expectedBalance += if (tx.type == TransactionType.INCOME) convertedCents else -convertedCents
                }
            }

            val actualBalance = AgentMath.toCents(account.balance ?: 0.0)
            val discrepancy = kotlin.math.abs(expectedBalance - actualBalance)

            if (discrepancy >= minDiscrepancyCents) {
                val storedFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(actualBalance))
                val calculatedFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(expectedBalance))
                val discrepancyFormatted = String.format(Locale.US, "%.2f", AgentMath.fromCents(discrepancy))

                results.add(
                    AgentResult(
                        agentId = id,
                        agentName = name,
                        severity = if (discrepancy >= 5000L) AgentSeverity.CRITICAL else AgentSeverity.WARNING,
                        title = "Descuadre en \"${account.name}\"",
                        description = "El saldo registrado de ${ctx.p("tu", "su")} cuenta ($symbol $storedFormatted) no coincide con la suma de sus ${accountTxs.size} movimientos ($symbol $calculatedFormatted). Hay una diferencia de $symbol $discrepancyFormatted.",
                        metric = "$symbol $discrepancyFormatted de diferencia",
                        navigationRoute = "accounts"
                    )
                )
            }
        }

        // Insight positivo: si todo está en orden y hay al menos 10 movimientos
        if (results.isEmpty() && ctx.transactions.size >= 10 && ctx.accounts.isNotEmpty()) {
            results.add(
                AgentResult(
                    agentId = id,
                    agentName = name,
                    severity = AgentSeverity.SUCCESS,
                    title = "¡Cuentas cuadradas al centavo! ✓",
                    description = "Acabo de auditar ${ctx.p("tus", "sus")} ${ctx.accounts.size} cuentas y todos los saldos coinciden exactamente con los movimientos registrados.",
                    metric = "${ctx.accounts.size} cuentas auditadas",
                    navigationRoute = "accounts"
                )
            )
        }

        return results
    }
}

