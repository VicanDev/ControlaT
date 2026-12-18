package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class AccountMember(
    val id: String,
    val account_owner_id: String,
    val member_user_id: String,
    val role: String, // "owner", "co-owner", "editor", "viewer"
    val permissions: AccountMemberPermissions? = AccountMemberPermissions(),
    val joined_at: String? = null,
    val invited_by: String? = null,
    val status: String? = "active", // "active", "suspended", "removed"
    val member_profile: MemberProfileDto? = null,
    val owner_profile: OwnerProfileDto? = null
)

@Serializable
data class MemberProfileDto(
    val id: String,
    val email: String? = null,
    val full_name: String? = null,
    val avatar_url: String? = null
)

@Serializable
data class OwnerProfileDto(
    val id: String,
    val email: String? = null,
    val full_name: String? = null
)
