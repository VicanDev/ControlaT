package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient

@Serializable
enum class DebtType {
    @SerialName("payable") PAYABLE,     // Deuda mía (Debo pagar)
    @SerialName("receivable") RECEIVABLE // Préstamo mío (Me deben)
}

@Serializable
enum class DebtStatus {
    @SerialName("active") ACTIVE,
    @SerialName("paid") PAID,
    @SerialName("pending") PENDING
}

@Serializable
enum class InterestType {
    @SerialName("none") NONE,
    @SerialName("simple") SIMPLE,
    @SerialName("compound") COMPOUND
}

@Serializable
data class Debt(
    val id: String,
    @SerialName("user_id") val userId: String,
    val person: String,
    @SerialName("total_amount") val totalAmount: Double,
    @SerialName("paid_amount") val paidAmount: Double = 0.0,
    val type: DebtType,
    val status: DebtStatus = DebtStatus.PENDING,
    @SerialName("due_date") val dueDate: String? = null, // format: YYYY-MM-DD
    @SerialName("paid_at") val paidAt: String? = null,
    val description: String? = "", // Mapea a description de Supabase
    @SerialName("linked_transaction_id") val linkedTransactionId: String? = null,
    @SerialName("interest_rate") val interestRate: Double? = 0.0,
    @SerialName("interest_type") val interestType: InterestType? = InterestType.NONE,
    val currency: String? = "PEN",
    @SerialName("exchange_rate") val exchangeRate: Double? = 1.0,
    val purpose: String? = null,
    @SerialName("account_id") val accountId: String? = null,
    @SerialName("is_bank_debt") val isBankDebt: Boolean? = false,
    @SerialName("start_date") val startDate: String? = null,
    @SerialName("installment_count") val installmentCount: Int? = 1,
    @SerialName("installment_frequency") val installmentFrequency: String? = "monthly",
    val world: WorldType = WorldType.PERSONAL,
    @SerialName("created_at") val createdAt: String,
    @Transient val isSynced: Boolean = true
)
