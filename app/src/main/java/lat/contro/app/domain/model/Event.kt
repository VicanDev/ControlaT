package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class Event(
    val id: String,
    @SerialName("user_id") val userId: String = "",
    val name: String,
    val icon: String? = null,
    val budget: Double? = null,
    val currency: String = "PEN",
    @SerialName("start_date") val startDate: String? = null,
    @SerialName("end_date") val endDate: String? = null,
    val status: String = "active", // "active" | "archived"
    @SerialName("created_at") val createdAt: String? = null,
    val world: String = "personal" // "personal" | "joint"
)
