package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class AccountSnapshot(
    val id: String = "",
    val accountId: String,
    val balanceAtSnapshot: Double,
    val snapshotDate: String,
    val createdAt: String = "",
    val updatedAt: String = ""
)
