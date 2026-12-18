package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient

@Serializable
enum class AccountType {
    @SerialName("debit") DEBIT,
    @SerialName("credit") CREDIT,
    @SerialName("cash") CASH,
    @SerialName("savings") SAVINGS
}

@Serializable
data class Account(
    val id: String,
    @SerialName("user_id") val userId: String,
    val name: String,
    val type: AccountType,
    val currency: String? = "PEN",
    val balance: Double? = 0.0,
    @SerialName("initial_balance") val initialBalance: Double? = 0.0,
    @SerialName("credit_limit") val creditLimit: Double? = 0.0,
    @SerialName("cutoff_day") val cutoffDay: Int? = null,
    @SerialName("payment_day") val paymentDay: Int? = null,
    val color: String? = null,
    val icon: String? = null,
    @SerialName("is_active") val isActive: Boolean? = true,
    @SerialName("is_default") val isDefault: Boolean? = false,
    val world: WorldType = WorldType.PERSONAL,
    @SerialName("is_shared") val isShared: Boolean? = false,
    @SerialName("created_at") val createdAt: String,
    @Transient val isSynced: Boolean = true
)
