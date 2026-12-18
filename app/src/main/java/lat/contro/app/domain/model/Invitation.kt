package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class Invitation(
    val id: String,
    val inviter_id: String,
    val invitee_email: String,
    val token: String,
    val role: String, // "co-owner", "editor", "viewer"
    val expires_at: String? = null,
    val status: String? = "pending", // "pending", "accepted", "rejected", "expired", "cancelled"
    val created_at: String? = null,
    val accepted_at: String? = null,
    val metadata: JsonObject? = null,
    val inviter_profile: InviterProfileDto? = null
)

@Serializable
data class InviterProfileDto(
    val id: String,
    val email: String? = null,
    val full_name: String? = null,
    val avatar_url: String? = null
)
