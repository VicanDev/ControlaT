package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class ShoppingItem(
    val id: String,
    @SerialName("list_id") val listId: String,
    val name: String,
    @SerialName("category_id") val categoryId: String? = null,
    val quantity: Double = 1.0,
    @SerialName("estimated_price") val estimatedPrice: Double = 0.0,
    @SerialName("real_price") val realPrice: Double = 0.0,
    val unit: String = "un",
    @SerialName("is_checked") val isChecked: Boolean = false,
    @SerialName("created_at") val createdAt: String,
    // Local category relation
    val category: Category? = null
)
