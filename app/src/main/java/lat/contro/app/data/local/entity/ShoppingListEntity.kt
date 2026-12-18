package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.ShoppingList
import lat.contro.app.domain.model.ShoppingListStatus

@Entity(tableName = "shopping_lists")
data class ShoppingListEntity(
    @PrimaryKey val id: String,
    val userId: String,
    val name: String,
    val status: String, // "active" | "completed" | "archived"
    val totalEstimated: Double,
    val totalReal: Double,
    val currency: String,
    val scheduledDate: String?,
    val world: String,
    val createdAt: String,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = ShoppingList(
        id = id,
        userId = userId,
        name = name,
        status = when (status) {
            "completed" -> ShoppingListStatus.COMPLETED
            "archived" -> ShoppingListStatus.ARCHIVED
            else -> ShoppingListStatus.ACTIVE
        },
        totalEstimated = totalEstimated,
        totalReal = totalReal,
        currency = currency,
        scheduledDate = scheduledDate,
        world = world,
        createdAt = createdAt
    )
}

fun ShoppingList.toEntity(isSynced: Boolean) = ShoppingListEntity(
    id = id,
    userId = userId,
    name = name,
    status = status.name.lowercase(),
    totalEstimated = totalEstimated,
    totalReal = totalReal,
    currency = currency,
    scheduledDate = scheduledDate,
    world = world,
    createdAt = createdAt,
    isSynced = isSynced
)
