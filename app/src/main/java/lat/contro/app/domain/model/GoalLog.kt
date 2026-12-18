package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class GoalLog(
    val id: String,
    @SerialName("goal_id") val goalId: String,
    @SerialName("transaction_id") val transactionId: String? = null,
    @SerialName("amount_goal_currency") val amountGoalCurrency: Double,
    @SerialName("amount_source_currency") val amountSourceCurrency: Double,
    @SerialName("source_currency") val sourceCurrency: String,
    @SerialName("exchange_rate") val exchangeRate: Double = 1.0,
    val description: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("user_id") val userId: String
)
