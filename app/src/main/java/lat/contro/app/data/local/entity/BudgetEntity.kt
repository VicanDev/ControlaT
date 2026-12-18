package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Budget

@Entity(tableName = "budgets")
data class BudgetEntity(
    @PrimaryKey
    val id: String,
    val createdAt: String,
    val userId: String,
    val categoryId: String,
    val amount: Double,
    val currency: String,
    val month: String, // format: "YYYY-MM-01"
    val world: String, // "personal" or "joint"
    val isSynced: Boolean = true
) {
    fun toDomainModel() = Budget(
        id = id,
        createdAt = createdAt,
        userId = userId,
        categoryId = categoryId,
        amount = amount,
        currency = currency,
        month = month,
        world = world
    )
}

fun Budget.toEntity(isSynced: Boolean = true) = BudgetEntity(
    id = id,
    createdAt = createdAt ?: "",
    userId = userId,
    categoryId = categoryId,
    amount = amount,
    currency = currency,
    month = month,
    world = world,
    isSynced = isSynced
)
