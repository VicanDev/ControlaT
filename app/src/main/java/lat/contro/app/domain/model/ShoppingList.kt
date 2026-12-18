package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
enum class ShoppingListStatus {
    @SerialName("active") ACTIVE,
    @SerialName("completed") COMPLETED,
    @SerialName("archived") ARCHIVED
}

@Serializable
data class ShoppingList(
    val id: String,
    @SerialName("user_id") val userId: String,
    val name: String,
    val status: ShoppingListStatus = ShoppingListStatus.ACTIVE,
    @SerialName("total_estimated") val totalEstimated: Double = 0.0,
    @SerialName("total_real") val totalReal: Double = 0.0,
    val currency: String = "PEN",
    @SerialName("scheduled_date") val scheduledDate: String? = null,
    val world: String = "personal",
    @SerialName("created_at") val createdAt: String
)
