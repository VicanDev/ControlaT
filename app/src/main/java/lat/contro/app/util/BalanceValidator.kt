package lat.contro.app.util

import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import kotlin.math.max
import kotlin.math.roundToInt

data class BalanceValidationResult(
    val isValid: Boolean,
    val availableBalance: Double,
    val requiredAmount: Double,
    val errorMessage: String? = null
)

object BalanceValidator {

    fun getAccountAvailableBalance(account: Account?): Double {
        if (account == null) return 0.0
        return when (account.type) {
            AccountType.CREDIT -> {
                val limit = account.creditLimit ?: 0.0
                val debt = account.balance ?: 0.0
                max(0.0, limit - debt)
            }
            else -> account.balance ?: 0.0
        }
    }

    fun validateSufficientBalance(
        account: Account?,
        amount: Double,
        transactionCurrency: String? = null,
        exchangeRate: Double = 1.0
    ): BalanceValidationResult {
        if (account == null) {
            return BalanceValidationResult(
                isValid = false,
                availableBalance = 0.0,
                requiredAmount = 0.0,
                errorMessage = "Por favor selecciona una cuenta de origen con saldo disponible."
            )
        }

        if (amount <= 0.0 || amount.isNaN()) {
            return BalanceValidationResult(
                isValid = false,
                availableBalance = 0.0,
                requiredAmount = 0.0,
                errorMessage = "Ingresa un monto válido mayor a 0."
            )
        }

        val available = getAccountAvailableBalance(account)
        val rate = if (exchangeRate > 0.0) exchangeRate else 1.0

        var requiredInAccountCurrency = amount
        if (!transactionCurrency.isNullOrBlank() && !account.currency.isNullOrBlank() && !transactionCurrency.equals(account.currency, ignoreCase = true)) {
            requiredInAccountCurrency = amount * rate
        }

        val roundedRequired = ((requiredInAccountCurrency * 100.0).roundToInt()) / 100.0
        val roundedAvailable = ((available * 100.0).roundToInt()) / 100.0

        if (roundedRequired > roundedAvailable) {
            val symbol = account.currency ?: "PEN"
            val typeLabel = if (account.type == AccountType.CREDIT) "Línea de crédito disponible" else "Saldo disponible"
            return BalanceValidationResult(
                isValid = false,
                availableBalance = roundedAvailable,
                requiredAmount = roundedRequired,
                errorMessage = "⚠️ Saldo insuficiente en \"${account.name}\". $typeLabel: $symbol ${String.format(java.util.Locale.US, "%.2f", roundedAvailable)} (Monto a pagar: $symbol ${String.format(java.util.Locale.US, "%.2f", roundedRequired)}). Selecciona otra cuenta o recarga fondos."
            )
        }

        return BalanceValidationResult(
            isValid = true,
            availableBalance = roundedAvailable,
            requiredAmount = roundedRequired
        )
    }
}
