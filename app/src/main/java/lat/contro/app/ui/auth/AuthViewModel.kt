package lat.contro.app.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.providers.builtin.Email
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import io.github.jan.supabase.auth.providers.Google
import io.github.jan.supabase.auth.providers.builtin.IDToken
import lat.contro.app.BuildConfig
import java.security.MessageDigest
import java.util.UUID

import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.UserProfile

@HiltViewModel
class AuthViewModel @Inject constructor(
    private val profileRepository: ProfileRepository
) : ViewModel() {
    private val _uiState = MutableStateFlow<AuthUiState>(AuthUiState.Idle)
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    fun login(email: String, password: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState.Loading
            try {
                SupabaseClient.client.auth.signInWith(Email) {
                    this.email = email.trim()
                    this.password = password
                }
                _uiState.value = AuthUiState.Success
            } catch (e: Exception) {
                _uiState.value = AuthUiState.Error(e.message ?: "Error desconocido al iniciar sesión")
            }
        }
    }

    fun register(email: String, password: String, fullName: String) {
        viewModelScope.launch {
            _uiState.value = AuthUiState.Loading
            try {
                // Register in Supabase Auth passing full_name in data
                val user = SupabaseClient.client.auth.signUpWith(
                    provider = Email,
                    redirectUrl = "https://controla-t.vercel.app/auth/callback"
                ) {
                    this.email = email.trim()
                    this.password = password
                    data = buildJsonObject {
                        put("full_name", fullName)
                        put("registered_from", "app")
                    }
                }

                val userId = user?.id ?: SupabaseClient.client.auth.currentUserOrNull()?.id
                    ?: throw Exception("No se pudo obtener el ID de usuario registrado")
                // Initial profile is created automatically by the database trigger (handle_new_user_tier).
                // Do not update the profile here to avoid overwriting the 30-day Premium trial flags with default values.

                val session = SupabaseClient.client.auth.currentSessionOrNull()
                if (session == null) {
                    // Email verification is enabled, so user is not logged in yet
                    _uiState.value = AuthUiState.VerificationPending(email.trim())
                } else {
                    _uiState.value = AuthUiState.Success
                }
            } catch (e: Exception) {
                _uiState.value = AuthUiState.Error(e.message ?: "Error desconocido al registrarse")
            }
        }
    }

    fun loginWithGoogle(context: Context) {
        viewModelScope.launch {
            var extractedIdToken = ""
            var generatedRawNonce = ""
            var generatedHashedNonce = ""
            try {
                _uiState.value = AuthUiState.Loading
                val rawNonce = UUID.randomUUID().toString()
                generatedRawNonce = rawNonce
                val bytes = MessageDigest.getInstance("SHA-256").digest(rawNonce.toByteArray())
                val hashedNonce = bytes.joinToString("") { "%02x".format(it) }
                generatedHashedNonce = hashedNonce
                
                val credentialManager = CredentialManager.create(context)
                val googleIdOption = GetGoogleIdOption.Builder()
                    .setFilterByAuthorizedAccounts(false)
                    .setServerClientId(BuildConfig.GOOGLE_WEB_CLIENT_ID)
                    .setNonce(hashedNonce)
                    .setAutoSelectEnabled(false)
                    .build()

                val request = GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build()

                val result = credentialManager.getCredential(context, request)
                val credential = result.credential

                if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
                    val idToken = googleIdTokenCredential.idToken
                    extractedIdToken = idToken
                    
                    SupabaseClient.client.auth.signInWith(IDToken) {
                        provider = Google
                        this.idToken = idToken
                        this.nonce = rawNonce
                    }
                    
                    _uiState.value = AuthUiState.Success
                } else {
                    _uiState.value = AuthUiState.Error("Credencial no válida recibida de Google (Tipo: ${credential::class.simpleName})")
                }
            } catch (e: Exception) {
                e.printStackTrace()
                val isCancellation = e is androidx.credentials.exceptions.GetCredentialCancellationException ||
                        e::class.java.name.contains("Cancellation", ignoreCase = true) ||
                        e.message?.contains("cancel", ignoreCase = true) == true ||
                        e.message?.contains("[16]") == true

                if (isCancellation) {
                    _uiState.value = AuthUiState.Idle
                } else {
                    android.util.Log.e("GoogleAuth", "Error en inicio de sesion con Google: ${e.message}", e)
                    val userFriendlyError = when {
                        e is io.github.jan.supabase.exceptions.RestException -> "Error de autenticación: ${e.description ?: e.error}"
                        e is io.github.jan.supabase.exceptions.HttpRequestException -> "Sin conexión a internet. Revisa tu red."
                        else -> "No se pudo iniciar sesión con Google. Inténtalo nuevamente."
                    }
                    _uiState.value = AuthUiState.Error(userFriendlyError)
                }
            }
        }
    }

    private fun decodeJwtPart(jwt: String, index: Int): String {
        return try {
            val parts = jwt.split(".")
            if (parts.size > index) {
                val decoded = android.util.Base64.decode(
                    parts[index],
                    android.util.Base64.URL_SAFE or android.util.Base64.NO_PADDING or android.util.Base64.NO_WRAP
                )
                String(decoded, Charsets.UTF_8)
            } else {
                "Parte $index no encontrada en el JWT"
            }
        } catch (ex: Exception) {
            "Error decodificando JWT: ${ex.message}"
        }
    }
}

sealed class AuthUiState {
    object Idle : AuthUiState()
    object Loading : AuthUiState()
    object Success : AuthUiState()
    data class VerificationPending(val email: String) : AuthUiState()
    data class Error(val message: String) : AuthUiState()
}
