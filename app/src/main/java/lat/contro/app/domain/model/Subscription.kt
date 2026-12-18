package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient

@Serializable
data class Subscription(
    val id: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("category_id") val categoryId: String? = null,
    val description: String,
    val amount: Double,
    @SerialName("billing_day") val billingDay: Int,
    @SerialName("billing_month") val billingMonth: Int? = null,
    val active: Boolean = true,
    val frequency: String = "monthly", // "monthly" | "yearly"
    @SerialName("next_payment_date") val nextPaymentDate: String? = null,
    @SerialName("last_payment_date") val lastPaymentDate: String? = null,
    val currency: String = "PEN",
    val world: String = "personal",
    @Transient val category: Category? = null
)
