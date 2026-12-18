package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class AccountMemberPermissions(
    val can_add: Boolean = false,
    val can_edit: Boolean = false,
    val can_delete: Boolean = false,
    val can_invite: Boolean = false
)
