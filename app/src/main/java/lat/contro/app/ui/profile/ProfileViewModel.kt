package lat.contro.app.ui.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.rpc
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.UserProfile
import lat.contro.app.domain.model.isPremiumActive
import io.github.jan.supabase.auth.auth
import javax.inject.Inject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.booleanOrNull

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

import lat.contro.app.data.repository.JointAccountRepository

data class AuthMethodsStatus(
    val hasPassword: Boolean = false,
    val hasGoogle: Boolean = false,
    val hasEmail: Boolean = false,
    val isDualAccess: Boolean = false
)

@Serializable
data class GoogleSheetsConnectionEntity(
    @SerialName("user_id") val userId: String? = null,
    @SerialName("google_email") val googleEmail: String? = null,
    @SerialName("spreadsheet_id") val spreadsheetId: String? = null,
    @SerialName("spreadsheet_url") val spreadsheetUrl: String? = null,
    @SerialName("is_syncing") val isSyncing: Boolean? = true,
    @SerialName("last_synced_at") val lastSyncedAt: String? = null
)

data class GoogleSheetsStatus(
    val isConnected: Boolean = false,
    val googleEmail: String? = null,
    val spreadsheetUrl: String? = null,
    val isSyncing: Boolean = false,
    val isLoading: Boolean = false,
    val lastSyncedAt: String? = null
)

@HiltViewModel
class ProfileViewModel @Inject constructor(
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _userProfile = MutableStateFlow<UserProfile?>(null)
    val userProfile: StateFlow<UserProfile?> = _userProfile.asStateFlow()

    val isExpertMode: StateFlow<Boolean> = profileRepository.isExpertMode

    private val _isFreeTier = MutableStateFlow(true)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    private val _partnerInfo = MutableStateFlow<lat.contro.app.data.repository.PartnerInfo?>(null)
    val partnerInfo: StateFlow<lat.contro.app.data.repository.PartnerInfo?> = _partnerInfo.asStateFlow()

    private val _deleteState = MutableStateFlow<DeleteState>(DeleteState.Idle)
    val deleteState: StateFlow<DeleteState> = _deleteState.asStateFlow()

    private val _authMethods = MutableStateFlow<AuthMethodsStatus?>(null)
    val authMethods: StateFlow<AuthMethodsStatus?> = _authMethods.asStateFlow()

    init {
        loadProfile()
        checkAuthMethods()
        viewModelScope.launch {
            profileRepository.isExpertMode.collect { isExpert ->
                if (_userProfile.value != null && _userProfile.value?.isExpertMode != isExpert) {
                    _userProfile.value = _userProfile.value?.copy(isExpertMode = isExpert)
                }
            }
        }
    }

    fun checkAuthMethods() {
        viewModelScope.launch {
            try {
                val result = SupabaseClient.client.postgrest.rpc("check_user_auth_methods")
                val jsonStr = result.data
                val jsonObj = kotlinx.serialization.json.Json.parseToJsonElement(jsonStr).jsonObject
                val hasPass = jsonObj["has_password"]?.jsonPrimitive?.booleanOrNull ?: false
                val hasGoogle = jsonObj["has_google"]?.jsonPrimitive?.booleanOrNull ?: false
                val hasEmail = jsonObj["has_email"]?.jsonPrimitive?.booleanOrNull ?: false
                val isDual = jsonObj["is_dual_access"]?.jsonPrimitive?.booleanOrNull ?: (hasGoogle && hasPass)
                _authMethods.value = AuthMethodsStatus(
                    hasPassword = hasPass,
                    hasGoogle = hasGoogle,
                    hasEmail = hasEmail,
                    isDualAccess = isDual
                )
            } catch (e: Exception) {
                val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
                val identities = user?.identities ?: emptyList()
                val metaHasPass = user?.userMetadata?.get("has_password")?.toString()?.toBooleanStrictOrNull() == true
                val hasGoogle = identities.any { it.provider.equals("google", ignoreCase = true) } ||
                        user?.appMetadata?.get("provider")?.toString()?.contains("google", ignoreCase = true) == true
                val hasEmail = identities.any { it.provider.equals("email", ignoreCase = true) } ||
                        user?.appMetadata?.get("providers")?.toString()?.contains("email", ignoreCase = true) == true
                val hasPass = metaHasPass || hasEmail
                _authMethods.value = AuthMethodsStatus(
                    hasPassword = hasPass,
                    hasGoogle = hasGoogle,
                    hasEmail = hasEmail,
                    isDualAccess = hasGoogle && hasPass
                )
            }
        }
    }

    fun loadProfile() {
        checkAuthMethods()
        val userId = SupabaseClient.client.auth.currentUserOrNull()?.id
            ?: SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
            ?: return
        viewModelScope.launch {
            val profile = profileRepository.getProfile(userId)
            val partnerInfo = jointAccountRepository.getPartnerInfo(userId)
            _userProfile.value = profile
            _partnerInfo.value = partnerInfo
            _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true
        }
    }

    fun deleteMyAccount() {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        viewModelScope.launch {
            _deleteState.value = DeleteState.Loading
            try {
                // Llamar la función RPC que borra todos los datos y elimina el usuario de auth.users
                SupabaseClient.client.postgrest.rpc(
                    function = "admin_delete_user",
                    parameters = buildJsonObject { put("target_user_id", userId.toString()) }
                )
                // Cerrar sesión localmente (el usuario ya no existe en Supabase)
                try {
                    SupabaseClient.client.auth.signOut()
                } catch (e: Exception) {
                    // Es normal que falle porque el usuario ya no existe — ignorar
                }
                _deleteState.value = DeleteState.Success
            } catch (e: Exception) {
                // IMPORTANTE: Nunca exponer el mensaje completo del error al usuario
                // porque puede contener tokens JWT, headers HTTP y datos sensibles.
                // Solo extraemos el mensaje de Supabase si es legible.
                val friendlyMessage = extractFriendlyError(e)
                _deleteState.value = DeleteState.Error(friendlyMessage)
            }
        }
    }

    fun resetDeleteState() {
        _deleteState.value = DeleteState.Idle
    }

    fun toggleExpertMode(isExpert: Boolean) {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        _userProfile.value = (_userProfile.value ?: UserProfile(id = userId)).copy(isExpertMode = isExpert)
        viewModelScope.launch {
            profileRepository.setExpertMode(userId, isExpert)
        }
    }

    fun linkWhatsAppPhone(rawPhone: String, onResult: (Boolean, String?) -> Unit) {
        val normalized = rawPhone.filter { it.isDigit() }
        if (normalized.length < 9) {
            onResult(false, "El número de teléfono no es válido. Incluye el código de país (ejemplo: 51987654321).")
            return
        }

        viewModelScope.launch {
            try {
                SupabaseClient.client.postgrest.rpc(
                    function = "link_whatsapp_phone",
                    parameters = buildJsonObject { put("p_phone", normalized) }
                )
                loadProfile()
                onResult(true, null)
            } catch (e: Exception) {
                e.printStackTrace()
                onResult(false, "No se pudo vincular el número. Inténtalo de nuevo.")
            }
        }
    }

    fun unlinkWhatsAppPhone(onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            try {
                SupabaseClient.client.postgrest.rpc("unlink_whatsapp_phone")
                loadProfile()
                onResult(true, null)
            } catch (e: Exception) {
                e.printStackTrace()
                onResult(false, "Error al desvincular WhatsApp.")
            }
        }
    }

    fun updateFullName(newName: String, onResult: (Boolean, String?) -> Unit) {
        val session = SupabaseClient.client.auth.currentSessionOrNull()
        val userId = session?.user?.id
        if (userId == null) {
            onResult(false, "No hay sesión activa de usuario")
            return
        }
        val current = _userProfile.value ?: UserProfile(id = userId)
        val updated = current.copy(fullName = newName.trim())
        _userProfile.value = updated
        viewModelScope.launch {
            val (ok, errorMsg) = profileRepository.updateProfileWithResult(userId, updated)
            if (ok) {
                loadProfile()
            }
            onResult(ok, errorMsg)
        }
    }

    fun updateCurrency(newCurrency: String, onResult: (Boolean, String?) -> Unit) {
        val session = SupabaseClient.client.auth.currentSessionOrNull()
        val userId = session?.user?.id
        if (userId == null) {
            onResult(false, "No hay sesión activa de usuario")
            return
        }
        val current = _userProfile.value ?: UserProfile(id = userId)
        val updated = current.copy(currency = newCurrency)
        _userProfile.value = updated
        viewModelScope.launch {
            val (ok, errorMsg) = profileRepository.updateProfileWithResult(userId, updated)
            if (ok) {
                loadProfile()
            }
            onResult(ok, errorMsg)
        }
    }

    private val _sheetSyncToken = MutableStateFlow<String?>(null)
    val sheetSyncToken: StateFlow<String?> = _sheetSyncToken.asStateFlow()

    private val _googleSheetsStatus = MutableStateFlow(GoogleSheetsStatus(isLoading = false))
    val googleSheetsStatus: StateFlow<GoogleSheetsStatus> = _googleSheetsStatus.asStateFlow()

    fun loadGoogleSheetsStatus() {
        viewModelScope.launch {
            _googleSheetsStatus.value = _googleSheetsStatus.value.copy(isLoading = true)
            try {
                val user = SupabaseClient.client.auth.currentUserOrNull()
                if (user == null) {
                    _googleSheetsStatus.value = GoogleSheetsStatus(isConnected = false, isLoading = false)
                    return@launch
                }
                val conn = SupabaseClient.client.postgrest["user_google_sheets_connections"]
                    .select {
                        filter {
                            eq("user_id", user.id)
                        }
                    }.decodeSingleOrNull<GoogleSheetsConnectionEntity>()

                if (conn != null && !conn.spreadsheetUrl.isNullOrBlank()) {
                    _googleSheetsStatus.value = GoogleSheetsStatus(
                        isConnected = true,
                        googleEmail = conn.googleEmail,
                        spreadsheetUrl = conn.spreadsheetUrl,
                        isSyncing = conn.isSyncing ?: true,
                        isLoading = false,
                        lastSyncedAt = conn.lastSyncedAt
                    )
                } else {
                    _googleSheetsStatus.value = GoogleSheetsStatus(isConnected = false, isLoading = false)
                }
            } catch (e: Exception) {
                e.printStackTrace()
                _googleSheetsStatus.value = GoogleSheetsStatus(isConnected = false, isLoading = false)
            }
        }
    }

    fun syncGoogleSheetsNow(onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            try {
                val session = SupabaseClient.client.auth.currentSessionOrNull()
                val token = session?.accessToken
                if (token.isNullOrBlank()) {
                    onComplete(false)
                    return@launch
                }
                val edgeUrl = "${lat.contro.app.BuildConfig.SUPABASE_URL}/functions/v1/google-sheets-oauth?action=sync-now"
                val success = withContext(Dispatchers.IO) {
                    try {
                        val conn = (java.net.URL(edgeUrl).openConnection() as java.net.HttpURLConnection).apply {
                            requestMethod = "POST"
                            setRequestProperty("Authorization", "Bearer $token")
                            setRequestProperty("Content-Type", "application/json")
                            connectTimeout = 15000
                            readTimeout = 15000
                        }
                        conn.responseCode in 200..299
                    } catch (e: Exception) {
                        false
                    }
                }
                if (success) {
                    loadGoogleSheetsStatus()
                }
                onComplete(success)
            } catch (e: Exception) {
                e.printStackTrace()
                onComplete(false)
            }
        }
    }

    fun disconnectGoogleSheets(onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            try {
                SupabaseClient.client.postgrest.rpc("disconnect_google_sheets")
                _googleSheetsStatus.value = GoogleSheetsStatus(isConnected = false, isLoading = false)
                onComplete(true)
            } catch (e: Exception) {
                e.printStackTrace()
                onComplete(false)
            }
        }
    }

    fun loadSheetSyncToken() {
        viewModelScope.launch {
            try {
                val res = SupabaseClient.client.postgrest.rpc("get_or_create_sheet_sync_token")
                val clean = res.data.trim().trim('"')
                _sheetSyncToken.value = clean
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun regenerateSheetSyncToken() {
        viewModelScope.launch {
            try {
                val res = SupabaseClient.client.postgrest.rpc("regenerate_sheet_sync_token")
                val clean = res.data.trim().trim('"')
                _sheetSyncToken.value = clean
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}

sealed class DeleteState {
    object Idle : DeleteState()
    object Loading : DeleteState()
    object Success : DeleteState()
    data class Error(val message: String) : DeleteState()
}

/**
 * Extrae un mensaje de error legible para el usuario a partir de una excepción de Supabase.
 * NUNCA expone tokens JWT, headers HTTP ni URLs completas.
 */
fun extractFriendlyError(e: Exception): String {
    val raw = e.message ?: return "No se pudo eliminar la cuenta. Inténtalo de nuevo."

    // Buscar el mensaje del error de Supabase dentro del cuerpo de la respuesta
    // Formato típico: {"code":"...","message":"...","details":"..."}
    val messageRegex = Regex(""""message"\s*:\s*"([^"]+)"""")
    val match = messageRegex.find(raw)
    if (match != null) {
        return match.groupValues[1]
    }

    // Si el mensaje es corto y no contiene datos sensibles, usarlo directamente
    if (raw.length < 120 && !raw.contains("Bearer") && !raw.contains("Authorization") && !raw.contains("http")) {
        return raw
    }

    // Mensaje genérico seguro si no se puede extraer algo legible
    return "No se pudo eliminar la cuenta. Contacta con soporte si el problema persiste."
}
