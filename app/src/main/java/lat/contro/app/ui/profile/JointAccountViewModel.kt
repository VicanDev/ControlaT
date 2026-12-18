package lat.contro.app.ui.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.AccountMember
import lat.contro.app.domain.model.Invitation
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.domain.model.getEffectivePlanTier
import io.github.jan.supabase.auth.auth
import javax.inject.Inject

sealed class JointAccountUiState {
    object Idle : JointAccountUiState()
    object Loading : JointAccountUiState()
    data class Success(
        val members: List<AccountMember>,
        val memberships: List<AccountMember>,
        val sentInvitations: List<Invitation>,
        val receivedInvitations: List<Invitation>,
        val userEmail: String,
        val userId: String
    ) : JointAccountUiState()
    data class Error(val message: String) : JointAccountUiState()
}

@HiltViewModel
class JointAccountViewModel @Inject constructor(
    private val repository: JointAccountRepository,
    private val profileRepository: ProfileRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow<JointAccountUiState>(JointAccountUiState.Idle)
    val uiState: StateFlow<JointAccountUiState> = _uiState.asStateFlow()

    private val _operationLoading = MutableStateFlow(false)
    val operationLoading: StateFlow<Boolean> = _operationLoading.asStateFlow()

    private val _isControlaTodo = MutableStateFlow(false)
    val isControlaTodo: StateFlow<Boolean> = _isControlaTodo.asStateFlow()

    private val _isFreeTier = MutableStateFlow(true)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    init {
        loadData()
    }

    fun loadData() {
        val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
        if (user == null) {
            _uiState.value = JointAccountUiState.Error("Usuario no autenticado")
            return
        }
        val userId = user.id
        val userEmail = user.email ?: ""

        viewModelScope.launch {
            _uiState.value = JointAccountUiState.Loading
            try {
                val members = repository.getAccountMembers(userId)
                val memberships = repository.getMyMemberships(userId)
                val sent = repository.getSentInvitations(userId)
                val received = repository.getReceivedInvitations(userEmail)
                
                val profile = profileRepository.getProfile(userId)
                val partnerInfo = repository.getPartnerInfo(userId)
                val tier = profile?.getEffectivePlanTier()
                val hasControlaTodo = tier == "controlatodo" || profile?.isAdmin == true || partnerInfo?.isPremium == true
                _isControlaTodo.value = hasControlaTodo
                _isFreeTier.value = !hasControlaTodo

                _uiState.value = JointAccountUiState.Success(
                    members = members,
                    memberships = memberships,
                    sentInvitations = sent,
                    receivedInvitations = received,
                    userEmail = userEmail,
                    userId = userId
                )
            } catch (e: Exception) {
                e.printStackTrace()
                _uiState.value = JointAccountUiState.Error(e.localizedMessage ?: "Error al cargar datos")
            }
        }
    }

    fun inviteMember(email: String, role: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.createInvitation(email, role)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al enviar invitación"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    fun acceptInvitation(token: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.acceptInvitation(token)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al aceptar invitación"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    fun rejectInvitation(id: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.rejectInvitation(id)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al rechazar invitación"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    fun cancelInvitation(id: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.cancelInvitation(id)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al cancelar invitación"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    fun removeMember(memberId: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.removeMember(memberId)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al remover miembro"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    fun updateMemberRole(memberId: String, role: String, onSuccess: () -> Unit, onError: (String) -> Unit) {
        viewModelScope.launch {
            _operationLoading.value = true
            try {
                repository.updateMemberRole(memberId, role)
                loadData()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(sanitizeError(e, "Error al actualizar rol"))
            } finally {
                _operationLoading.value = false
            }
        }
    }

    /**
     * Extrae un mensaje amigable de una excepción de Supabase.
     * NUNCA expone URLs, tokens JWT ni mensajes técnicos al usuario.
     */
    private fun sanitizeError(e: Exception, fallback: String): String {
        val raw = e.message ?: return fallback
        // Busca mensajes legibles dentro del body de Supabase: {"message":"..."}
        val match = Regex(""""message"\s*:\s*"([^"]+)"""")
            .find(raw)?.groupValues?.getOrNull(1)
        // Solo devolvemos mensajes cortos y sin URLs para que no expongan datos
        if (match != null && match.length < 150 && !match.contains("http")) {
            return match
        }
        // Si el mensaje de la excepción es legible (vino del repo como IllegalArgumentException)
        val localized = e.localizedMessage
        if (localized != null && localized.length < 150 && !localized.contains("http") && !localized.contains("URL")) {
            return localized
        }
        return fallback
    }
}
