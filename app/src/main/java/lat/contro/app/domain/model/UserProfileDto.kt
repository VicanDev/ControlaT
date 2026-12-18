package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class UserProfileDto(
    val id: String,
    val ref_code: String? = null
)
