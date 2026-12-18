package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient

@Serializable
data class Budget(
    val id: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("user_id") val userId: String,
    @SerialName("category_id") val categoryId: String,
    val amount: Double,
    val currency: String = "PEN",
    val month: String, // ISO date string (YYYY-MM-01)
    val world: String = "personal", // "personal" or "joint"
    @Transient val category: Category? = null,
    // Calculated virtual fields
    @Transient val spent: Double = 0.0,
    @Transient val percentage: Double = 0.0
)
