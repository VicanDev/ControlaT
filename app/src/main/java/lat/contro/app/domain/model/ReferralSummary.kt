package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class ReferralSummary(
    val total: Int = 0,
    val qualified: Int = 0,
    val has_claimed: Boolean = false
)
