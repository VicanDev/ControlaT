package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.auth.auth
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.AccountMember
import lat.contro.app.domain.model.AccountMemberPermissions
import lat.contro.app.domain.model.Invitation
import lat.contro.app.domain.model.isPremiumActive
import java.util.UUID
import java.util.Calendar
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class JointAccountRepository @Inject constructor() {

    private val selectMembersQuery = "*, member_profile:profiles!member_user_id(id, email, full_name, avatar_url), owner_profile:profiles!account_owner_id(id, email, full_name)"
    private val selectInvitationsQuery = "*, inviter_profile:profiles!inviter_id(id, email, full_name, avatar_url)"

    suspend fun getAccountMembers(ownerId: String): List<AccountMember> {
        return SupabaseClient.client.postgrest["account_members"]
            .select(columns = Columns.raw(selectMembersQuery)) {
                filter {
                    eq("account_owner_id", ownerId)
                    eq("status", "active")
                }
            }.decodeList<AccountMember>()
    }

    suspend fun getMyMemberships(userId: String): List<AccountMember> {
        return SupabaseClient.client.postgrest["account_members"]
            .select(columns = Columns.raw(selectMembersQuery)) {
                filter {
                    eq("member_user_id", userId)
                    eq("status", "active")
                }
            }.decodeList<AccountMember>()
    }

    suspend fun getSentInvitations(userId: String): List<Invitation> {
        return SupabaseClient.client.postgrest["invitations"]
            .select(columns = Columns.raw(selectInvitationsQuery)) {
                filter {
                    eq("inviter_id", userId)
                    isIn("status", listOf("pending", "accepted"))
                }
            }.decodeList<Invitation>()
    }

    suspend fun getReceivedInvitations(email: String): List<Invitation> {
        val nowIso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }.format(Calendar.getInstance().time)

        return SupabaseClient.client.postgrest["invitations"]
            .select(columns = Columns.raw(selectInvitationsQuery)) {
                filter {
                    eq("invitee_email", email.lowercase())
                    eq("status", "pending")
                    gt("expires_at", nowIso)
                }
            }.decodeList<Invitation>()
    }

    suspend fun createInvitation(inviteeEmail: String, role: String): Invitation {
        val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
            ?: throw IllegalStateException("Usuario no autenticado")

        if (inviteeEmail.lowercase() == user.email?.lowercase()) {
            throw IllegalArgumentException("No puedes invitarte a ti mismo")
        }

        // Límite familiar: 2 usuarios (dueño + 1 miembro)
        val activeMembers = getAccountMembers(user.id)
        if (activeMembers.isNotEmpty()) {
            throw IllegalStateException("Tu cuenta ya tiene el máximo de 2 usuarios. Elimina el miembro activo para enviar una nueva invitación.")
        }

        val sentInvites = getSentInvitations(user.id)
        val pendingInvites = sentInvites.filter { it.status == "pending" }
        if (pendingInvites.isNotEmpty()) {
            throw IllegalStateException("Ya tienes una invitación pendiente de aceptación. Cancélala antes de enviar otra.")
        }

        val token = UUID.randomUUID().toString()
        val calendar = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, 7) }
        val expiresAtIso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }.format(calendar.time)

        val nowIso = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }.format(Calendar.getInstance().time)

        val metadata = buildJsonObject {
            put("invited_at", nowIso)
        }

        val body = buildJsonObject {
            put("inviter_id", user.id)
            put("invitee_email", inviteeEmail.lowercase())
            put("token", token)
            put("role", role)
            put("expires_at", expiresAtIso)
            put("status", "pending")
            put("metadata", metadata)
        }

        return SupabaseClient.client.postgrest["invitations"]
            .insert(body) {
                select(columns = Columns.raw(selectInvitationsQuery))
            }.decodeSingle<Invitation>()
    }


    suspend fun acceptInvitation(token: String) {
        SupabaseClient.client.auth.currentSessionOrNull()?.user
            ?: throw IllegalStateException("Usuario no autenticado")

        // Llamar a la función RPC del servidor (SECURITY DEFINER, no tiene restricciones de RLS)
        val params = kotlinx.serialization.json.buildJsonObject {
            put("p_token", token)
        }
        val result = SupabaseClient.client.postgrest.rpc(
            function = "accept_joint_invitation",
            parameters = params
        ).decodeAs<kotlinx.serialization.json.JsonObject>()

        val success = result["success"]?.toString() == "true"
        if (!success) {
            val errorMsg = result["error"]?.toString()?.trim('"') ?: "Error al aceptar invitación"
            throw IllegalStateException(errorMsg)
        }
    }



    suspend fun rejectInvitation(id: String) {
        val updateBody = buildJsonObject {
            put("status", "rejected")
        }
        SupabaseClient.client.postgrest["invitations"].update(updateBody) {
            filter {
                eq("id", id)
            }
        }
    }

    suspend fun cancelInvitation(id: String) {
        val updateBody = buildJsonObject {
            put("status", "cancelled")
        }
        SupabaseClient.client.postgrest["invitations"].update(updateBody) {
            filter {
                eq("id", id)
            }
        }
    }

    suspend fun removeMember(memberId: String) {
        val updateBody = buildJsonObject {
            put("status", "removed")
        }
        SupabaseClient.client.postgrest["account_members"].update(updateBody) {
            filter {
                eq("id", memberId)
            }
        }

        // 🛡️ Auto-normalizar deudas, presupuestos, metas, suscripciones, listas de compras y eventos a personal para no dejar datos huérfanos/ocultos
        val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
        if (currentUserId != null) {
            val payload = buildJsonObject { put("world", "personal") }
            listOf("debts", "budgets", "goals", "subscriptions", "shopping_lists", "events").forEach { table ->
                try {
                    SupabaseClient.client.postgrest[table].update(payload) {
                        filter {
                            eq("user_id", currentUserId)
                            eq("world", "joint")
                        }
                    }
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
        }
    }

    suspend fun updateMemberRole(memberId: String, role: String) {
        val canAdd = role == "owner" || role == "co-owner" || role == "editor"
        val canEdit = role == "owner" || role == "co-owner" || role == "editor"
        val canDelete = role == "owner" || role == "co-owner"
        val canInvite = role == "owner" || role == "co-owner"

        val permissions = buildJsonObject {
            put("can_add", canAdd)
            put("can_edit", canEdit)
            put("can_delete", canDelete)
            put("can_invite", canInvite)
        }

        val updateBody = buildJsonObject {
            put("role", role)
            put("permissions", permissions)
        }

        SupabaseClient.client.postgrest["account_members"].update(updateBody) {
            filter {
                eq("id", memberId)
            }
        }
    }

    suspend fun getPartnerInfo(userId: String): PartnerInfo? {
        return try {
            fun isControlaTodoActive(profile: lat.contro.app.domain.model.UserProfile?): Boolean {
                if (profile == null) return false
                return profile.isAdmin == true ||
                        profile.planType == "ETERNO" ||
                        (profile.subscriptionTier == "controlatodo" && profile.isPremiumActive())
            }

            // Caso A: Somos el miembro invitado
            val memberships = getMyMemberships(userId)
            if (memberships.isNotEmpty()) {
                val active = memberships.first()
                val ownerId = active.account_owner_id
                val ownerProfile = SupabaseClient.client.postgrest["profiles"]
                    .select {
                        filter {
                            eq("id", ownerId)
                        }
                    }.decodeSingleOrNull<lat.contro.app.domain.model.UserProfile>()

                val myProfile = SupabaseClient.client.postgrest["profiles"]
                    .select {
                        filter {
                            eq("id", userId)
                        }
                    }.decodeSingleOrNull<lat.contro.app.domain.model.UserProfile>()

                val hasAnyControlaTodo = isControlaTodoActive(ownerProfile) || isControlaTodoActive(myProfile)

                if (ownerProfile != null && hasAnyControlaTodo) {
                    return PartnerInfo(ownerId, ownerProfile.fullName ?: "Pareja", true)
                }
            }

            // Caso B: Somos el dueño
            val members = getAccountMembers(userId)
            if (members.isNotEmpty()) {
                val active = members.first()
                val memberId = active.member_user_id
                val myProfile = SupabaseClient.client.postgrest["profiles"]
                    .select {
                        filter {
                            eq("id", userId)
                        }
                    }.decodeSingleOrNull<lat.contro.app.domain.model.UserProfile>()

                val partnerProfile = SupabaseClient.client.postgrest["profiles"]
                    .select {
                        filter {
                            eq("id", memberId)
                        }
                    }.decodeSingleOrNull<lat.contro.app.domain.model.UserProfile>()

                val hasAnyControlaTodo = isControlaTodoActive(myProfile) || isControlaTodoActive(partnerProfile)

                if (partnerProfile != null && hasAnyControlaTodo) {
                    return PartnerInfo(memberId, partnerProfile.fullName ?: "Pareja", true)
                }
            }
            null
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }
}

data class PartnerInfo(val id: String, val name: String, val isPremium: Boolean = false)
