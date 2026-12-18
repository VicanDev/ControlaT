package lat.contro.app.domain.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Announcement(
    val id: String = "",
    val message: String = "",
    val type: String = "info", // "info", "warning", "success"
    val active: Boolean = true,
    @SerialName("created_at")
    val createdAt: String? = null
)
