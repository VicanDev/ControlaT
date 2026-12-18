package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName

@Serializable
data class Category(
    val id: String,
    @SerialName("created_at") val createdAt: String,
    val name: String,
    val type: TransactionType,
    val color: String? = null,
    val icon: String? = null,
    @SerialName("user_id") val userId: String? = null,
    val slug: String? = null
)
