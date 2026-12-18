package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class ClaimReferralRewardResult(
    val claimed_tiers: List<Int> = emptyList(),
    val months_added: Int = 0,
    val new_subscription_end: String? = null,
    val message: String? = null
)
