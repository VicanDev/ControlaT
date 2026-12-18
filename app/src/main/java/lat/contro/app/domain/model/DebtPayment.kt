package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient

@Serializable
data class DebtPayment(
    val id: String,
    @SerialName("debt_id") val debtId: String,
    val amount: Double,
    @SerialName("payment_date") val paymentDate: String, // format: YYYY-MM-DD
    val notes: String? = null,
    @SerialName("account_id") val accountId: String? = null,
    @SerialName("linked_transaction_id") val linkedTransactionId: String? = null,
    @SerialName("created_at") val createdAt: String,
    @SerialName("created_by") val createdBy: String? = null,
    @Transient val isSynced: Boolean = true
)
