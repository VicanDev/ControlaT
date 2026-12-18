package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.GoalLog

@Entity(tableName = "goal_logs")
data class GoalLogEntity(
    @PrimaryKey val id: String,
    val goalId: String,
    val transactionId: String?,
    val amountGoalCurrency: Double,
    val amountSourceCurrency: Double,
    val sourceCurrency: String,
    val exchangeRate: Double,
    val description: String,
    val createdAt: String?,
    val userId: String,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = GoalLog(
        id = id,
        goalId = goalId,
        transactionId = transactionId,
        amountGoalCurrency = amountGoalCurrency,
        amountSourceCurrency = amountSourceCurrency,
        sourceCurrency = sourceCurrency,
        exchangeRate = exchangeRate,
        description = description,
        createdAt = createdAt,
        userId = userId
    )
}

fun GoalLog.toEntity(isSynced: Boolean) = GoalLogEntity(
    id = id,
    goalId = goalId,
    transactionId = transactionId,
    amountGoalCurrency = amountGoalCurrency,
    amountSourceCurrency = amountSourceCurrency,
    sourceCurrency = sourceCurrency,
    exchangeRate = exchangeRate,
    description = description,
    createdAt = createdAt,
    userId = userId,
    isSynced = isSynced
)
