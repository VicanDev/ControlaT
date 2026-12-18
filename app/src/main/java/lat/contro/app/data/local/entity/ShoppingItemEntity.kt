package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.ShoppingItem

@Entity(tableName = "shopping_items")
data class ShoppingItemEntity(
    @PrimaryKey val id: String,
    val listId: String,
    val name: String,
    val categoryId: String?,
    val quantity: Double,
    val estimatedPrice: Double,
    val realPrice: Double,
    val unit: String,
    val isChecked: Boolean,
    val createdAt: String,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = ShoppingItem(
        id = id,
        listId = listId,
        name = name,
        categoryId = categoryId,
        quantity = quantity,
        estimatedPrice = estimatedPrice,
        realPrice = realPrice,
        unit = unit,
        isChecked = isChecked,
        createdAt = createdAt
    )
}

fun ShoppingItem.toEntity(isSynced: Boolean) = ShoppingItemEntity(
    id = id,
    listId = listId,
    name = name,
    categoryId = categoryId,
    quantity = quantity,
    estimatedPrice = estimatedPrice,
    realPrice = realPrice,
    unit = unit,
    isChecked = isChecked,
    createdAt = createdAt,
    isSynced = isSynced
)
