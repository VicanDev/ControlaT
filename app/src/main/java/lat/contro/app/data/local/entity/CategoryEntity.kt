package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.TransactionType

@Entity(tableName = "categories")
data class CategoryEntity(
    @PrimaryKey
    val id: String,
    val createdAt: String,
    val name: String,
    val type: String, // income or expense
    val color: String?,
    val icon: String?,
    val userId: String?,
    val slug: String?
) {
    fun toDomainModel() = Category(
        id = id,
        createdAt = createdAt,
        name = name,
        type = TransactionType.valueOf(type.uppercase()),
        color = color,
        icon = icon,
        userId = userId,
        slug = slug
    )
}

fun Category.toEntity() = CategoryEntity(
    id = id,
    createdAt = createdAt,
    name = name,
    type = type.name.lowercase(),
    color = color,
    icon = icon,
    userId = userId,
    slug = slug
)
