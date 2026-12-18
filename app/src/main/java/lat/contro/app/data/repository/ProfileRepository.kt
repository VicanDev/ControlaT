package lat.contro.app.data.repository

import android.content.Context
import android.util.Log
import dagger.hilt.android.qualifiers.ApplicationContext
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import lat.contro.app.BuildConfig
import lat.contro.app.data.local.SecurePreferences
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.UserProfile
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import javax.inject.Inject
import javax.inject.Singleton

private const val TAG = "ProfileRepo"

@Singleton
class ProfileRepository @Inject constructor(
    @ApplicationContext private val context: Context
) {

    private val prefs by lazy { SecurePreferences.getPrefs(context, "contro_prefs") }

    private val _isExpertMode = MutableStateFlow(
        SecurePreferences.getPrefs(context, "contro_prefs").getBoolean("is_expert_mode", false)
    )
    val isExpertMode: StateFlow<Boolean> = _isExpertMode.asStateFlow()

    suspend fun getProfile(userId: String): UserProfile? {
        return try {
            val profile = SupabaseClient.client.postgrest["profiles"]
                .select {
                    filter {
                        eq("id", userId)
                    }
                }.decodeSingleOrNull<UserProfile>()

            if (BuildConfig.DEBUG) {
                Log.d(TAG, "getProfile() loaded successfully for user: $userId")
            }

            val localExpert = prefs.getBoolean("is_expert_mode", false)
            val effectiveExpert = profile?.isExpertMode ?: localExpert
            _isExpertMode.value = effectiveExpert

            // Sincronizar nombre, email y avatar (foto de Google) si faltan en profiles pero existen en auth metadata
            val currentUser = SupabaseClient.client.auth.currentUserOrNull()
            if (currentUser != null && currentUser.id == userId && profile != null) {
                val authEmail = currentUser.email
                val authName = currentUser.userMetadata?.get("full_name")?.toString()?.replace("\"", "")
                    ?: currentUser.userMetadata?.get("name")?.toString()?.replace("\"", "")
                val authAvatar = currentUser.userMetadata?.get("avatar_url")?.toString()?.replace("\"", "")
                    ?: currentUser.userMetadata?.get("picture")?.toString()?.replace("\"", "")

                var needsUpdate = false
                var updatedProfile = profile

                if (profile.email.isNullOrBlank() && !authEmail.isNullOrBlank()) {
                    updatedProfile = updatedProfile.copy(email = authEmail)
                    needsUpdate = true
                }
                if (profile.fullName.isNullOrBlank() && !authName.isNullOrBlank()) {
                    updatedProfile = updatedProfile.copy(fullName = authName)
                    needsUpdate = true
                }
                if (profile.avatarUrl.isNullOrBlank() && !authAvatar.isNullOrBlank()) {
                    updatedProfile = updatedProfile.copy(avatarUrl = authAvatar)
                    needsUpdate = true
                }

                if (needsUpdate) {
                    val partialUpdate = mutableMapOf<String, Any?>()
                    if (profile.email.isNullOrBlank() && !authEmail.isNullOrBlank()) {
                        partialUpdate["email"] = authEmail
                    }
                    if (profile.fullName.isNullOrBlank() && !authName.isNullOrBlank()) {
                        partialUpdate["full_name"] = authName
                    }
                    if (profile.avatarUrl.isNullOrBlank() && !authAvatar.isNullOrBlank()) {
                        partialUpdate["avatar_url"] = authAvatar
                    }
                    if (BuildConfig.DEBUG) {
                        Log.d(TAG, "Syncing missing profile fields (email, name, avatar) from auth")
                    }
                    try {
                        SupabaseClient.client.postgrest["profiles"].update(partialUpdate) {
                            filter { eq("id", userId) }
                        }
                        if (BuildConfig.DEBUG) {
                            Log.d(TAG, "Profile sync completed")
                        }
                    } catch (e: Exception) {
                        if (BuildConfig.DEBUG) {
                            Log.e(TAG, "Profile sync error: ${e.message}")
                        }
                    }
                    return profile.copy(
                        email = partialUpdate["email"] as? String ?: profile.email,
                        fullName = partialUpdate["full_name"] as? String ?: profile.fullName,
                        avatarUrl = partialUpdate["avatar_url"] as? String ?: profile.avatarUrl,
                        isExpertMode = effectiveExpert
                    )
                }
            }

            profile?.copy(isExpertMode = effectiveExpert)
        } catch (e: Exception) {
            if (BuildConfig.DEBUG) {
                Log.e(TAG, "getProfile() exception: ${e.message}")
            }
            null
        }
    }

    suspend fun updateProfileWithResult(userId: String, profile: UserProfile): Pair<Boolean, String?> {
        val updateJson = buildJsonObject {
            profile.fullName?.let { put("full_name", it.trim()) }
            profile.currency?.let { put("currency", it) }
            profile.occupation?.let { put("occupation", it.trim()) }
            profile.avatarUrl?.let { put("avatar_url", it) }
            profile.country?.let { put("country", it) }
            profile.refCode?.let { put("ref_code", it) }
            profile.savingsGoal?.let { put("savings_goal", it) }
            profile.hasSeenTutorial?.let { put("has_seen_tutorial", it) }
            profile.hasSeenOnboarding?.let { put("has_seen_onboarding", it) }

            // Si whatsappPhone NO es nulo, se incluye. Si ES nulo, NO se incluye para jamás borrarlo en DB.
            profile.whatsappPhone?.let { put("whatsapp_phone", it) }
            profile.whatsappLinkedAt?.let { put("whatsapp_linked_at", it) }
        }

        if (updateJson.isEmpty()) return Pair(true, null)

        return try {
            // Sincronizar en auth metadata si se actualiza full_name
            profile.fullName?.let { newName ->
                if (newName.isNotBlank()) {
                    try {
                        SupabaseClient.client.auth.updateUser {
                            data = buildJsonObject {
                                put("full_name", newName.trim())
                            }
                        }
                    } catch (authEx: Exception) {
                        if (BuildConfig.DEBUG) {
                            Log.w(TAG, "Auth metadata update warning: ${authEx.message}")
                        }
                    }
                }
            }

            SupabaseClient.client.postgrest["profiles"]
                .update(updateJson) {
                    filter {
                        eq("id", userId)
                    }
                }
            if (BuildConfig.DEBUG) {
                Log.d(TAG, "updateProfile() completed successfully")
            }
            Pair(true, null)
        } catch (e: Exception) {
            val errorMsg = e.message ?: e.javaClass.simpleName
            if (BuildConfig.DEBUG) {
                Log.e(TAG, "updateProfile() error: $errorMsg")
            }
            Pair(false, errorMsg)
        }
    }

    suspend fun updateProfile(userId: String, profile: UserProfile): Boolean {
        return updateProfileWithResult(userId, profile).first
    }

    suspend fun updateOnboardingSeen(userId: String): Boolean {
        return try {
            val updateData = mapOf(
                "has_seen_onboarding" to true,
                "has_seen_tutorial" to true
            )
            SupabaseClient.client.postgrest["profiles"].update(updateData) {
                filter {
                    eq("id", userId)
                }
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    suspend fun updateCurrency(userId: String, currency: String): Boolean {
        return try {
            val updateData = mapOf(
                "currency" to currency
            )
            SupabaseClient.client.postgrest["profiles"].update(updateData) {
                filter {
                    eq("id", userId)
                }
            }
            true
        } catch (e: Exception) {
            false
        }
    }

    suspend fun setExpertMode(userId: String, isExpert: Boolean): Boolean {
        prefs.edit().putBoolean("is_expert_mode", isExpert).apply()
        _isExpertMode.value = isExpert
        return true
    }

    suspend fun resetTutorialFlags(userId: String): Boolean {
        return try {
            val updateData = mapOf(
                "has_seen_onboarding" to false,
                "has_seen_tutorial" to false
            )
            SupabaseClient.client.postgrest["profiles"].update(updateData) {
                filter {
                    eq("id", userId)
                }
            }
            true
        } catch (e: Exception) {
            false
        }
    }
}
