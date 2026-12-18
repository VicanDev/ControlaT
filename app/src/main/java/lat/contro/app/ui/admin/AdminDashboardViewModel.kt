package lat.contro.app.ui.admin

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.data.repository.SnapshotRepository
import lat.contro.app.data.repository.AnnouncementRepository
import lat.contro.app.domain.model.Announcement
import lat.contro.app.domain.model.UserProfile
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import io.github.jan.supabase.postgrest.rpc
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import lat.contro.app.ui.profile.extractFriendlyError
import java.time.LocalDate
import javax.inject.Inject

sealed class AdminUiState {
    object Idle : AdminUiState()
    object Loading : AdminUiState()
    data class Success(
        val usersCount: Int,
        val accountsCount: Int,
        val transactionsCount: Int,
        val profilesList: List<UserProfile>
    ) : AdminUiState()
    data class Error(val message: String) : AdminUiState()
}

@HiltViewModel
class AdminDashboardViewModel @Inject constructor(
    private val profileRepository: ProfileRepository,
    private val accountRepository: AccountRepository,
    private val transactionRepository: TransactionRepository,
    private val snapshotRepository: SnapshotRepository,
    private val announcementRepository: AnnouncementRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow<AdminUiState>(AdminUiState.Idle)
    val uiState: StateFlow<AdminUiState> = _uiState.asStateFlow()

    private val _announcements = MutableStateFlow<List<Announcement>>(emptyList())
    val announcements: StateFlow<List<Announcement>> = _announcements.asStateFlow()

    private val _isBroadcasting = MutableStateFlow(false)
    val isBroadcasting: StateFlow<Boolean> = _isBroadcasting.asStateFlow()

    init {
        loadAdminData()
        loadAnnouncements()
    }

    fun loadAnnouncements() {
        viewModelScope.launch {
            _announcements.value = announcementRepository.getAllAnnouncements()
        }
    }

    fun loadAdminData() {
        viewModelScope.launch {
            _uiState.value = AdminUiState.Loading
            try {
                // Obtener cuentas rápidas de filas en tablas remotas
                val profilesResponse = SupabaseClient.client.postgrest["profiles"]
                    .select(columns = Columns.raw("id")).decodeList<JsonObject>()
                val accountsResponse = SupabaseClient.client.postgrest["accounts"]
                    .select(columns = Columns.raw("id")).decodeList<JsonObject>()
                val transactionsResponse = SupabaseClient.client.postgrest["transactions"]
                    .select(columns = Columns.raw("id")).decodeList<JsonObject>()

                // Obtener lista completa de usuarios para administración
                val profilesList = SupabaseClient.client.postgrest["profiles"]
                    .select().decodeList<UserProfile>()

                _uiState.value = AdminUiState.Success(
                    usersCount = profilesResponse.size,
                    accountsCount = accountsResponse.size,
                    transactionsCount = transactionsResponse.size,
                    profilesList = profilesList.sortedByDescending { it.createdAt }
                )
            } catch (e: Exception) {
                e.printStackTrace()
                _uiState.value = AdminUiState.Error(e.localizedMessage ?: "Error cargando métricas de administración")
            }
        }
    }

    fun updateUserSubscription(
        targetUser: UserProfile,
        tier: String,
        durationOption: String = "1m",
        onComplete: (Boolean, String?) -> Unit = { _, _ -> }
    ) {
        viewModelScope.launch {
            try {
                val isPremium = tier != "basic"
                val planType = if (isPremium) "Premium" else "Free"
                val newEndDateStr: String? = if (!isPremium) {
                    null
                } else {
                    val now = java.time.Instant.now()
                    val hasFutureDate = try {
                        targetUser.subscriptionEndDate?.let { java.time.Instant.parse(it).isAfter(now) } == true
                    } catch (e: Exception) { false }

                    val baseInstant = if (hasFutureDate) {
                        try { java.time.Instant.parse(targetUser.subscriptionEndDate) } catch (e: Exception) { now }
                    } else {
                        now
                    }

                    val newInstant = when (durationOption) {
                        "keep" -> if (hasFutureDate) baseInstant else now.plus(30, java.time.temporal.ChronoUnit.DAYS)
                        "1m" -> baseInstant.plus(30, java.time.temporal.ChronoUnit.DAYS)
                        "3m" -> baseInstant.plus(90, java.time.temporal.ChronoUnit.DAYS)
                        "6m" -> baseInstant.plus(180, java.time.temporal.ChronoUnit.DAYS)
                        "12m" -> baseInstant.plus(365, java.time.temporal.ChronoUnit.DAYS)
                        else -> baseInstant.plus(30, java.time.temporal.ChronoUnit.DAYS)
                    }
                    newInstant.toString()
                }

                val source = if (isPremium) "admin_manual" else "free"

                // 1. Intentar mediante RPC admin_update_user_subscription (SECURITY DEFINER)
                try {
                    SupabaseClient.client.postgrest.rpc(
                        function = "admin_update_user_subscription",
                        parameters = buildJsonObject {
                            put("target_user_id", targetUser.id)
                            put("p_tier", tier)
                            put("p_is_premium", isPremium)
                            put("p_plan_type", planType)
                            put("p_source", source)
                            if (newEndDateStr != null) {
                                put("p_end_date", newEndDateStr)
                            } else {
                                put("p_end_date", kotlinx.serialization.json.JsonNull)
                            }
                        }
                    )
                } catch (rpcErr: Exception) {
                    // 2. Fallback a UPDATE directo sobre profiles
                    val updateData = buildJsonObject {
                        put("is_premium", isPremium)
                        put("plan_type", planType)
                        put("subscription_tier", tier)
                        put("subscription_source", source)
                        if (newEndDateStr != null) {
                            put("subscription_end_date", newEndDateStr)
                        } else {
                            put("subscription_end_date", kotlinx.serialization.json.JsonNull)
                        }
                    }
                    SupabaseClient.client.postgrest["profiles"].update(updateData) {
                        filter { eq("id", targetUser.id) }
                    }
                }

                loadAdminData()
                onComplete(true, null)
            } catch (e: Exception) {
                e.printStackTrace()
                onComplete(false, extractFriendlyError(e))
            }
        }
    }

    fun clearLocalCache(onComplete: () -> Unit) {
        viewModelScope.launch {
            _uiState.value = AdminUiState.Loading
            try {
                // 1. Limpieza local en SQLite (Room)
                transactionRepository.clearAllLocalTransactions()
                accountRepository.clearAllLocalAccounts()

                // 2. Re-descarga fresca desde Supabase
                val currentUserId = SupabaseClient.client.postgrest["profiles"]
                    .select {
                        limit(1)
                    }.decodeSingleOrNull<UserProfile>()?.id // Obtenemos el ID para sync
                
                if (currentUserId != null) {
                    accountRepository.fetchAndCacheRemoteAccounts()
                    transactionRepository.fetchAndCacheRemoteTransactions()
                }

                loadAdminData()
                onComplete()
            } catch (e: Exception) {
                e.printStackTrace()
                _uiState.value = AdminUiState.Error(e.localizedMessage ?: "Error al limpiar la base local")
            }
        }
    }

    fun triggerManualSnapshot(onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            val success = snapshotRepository.triggerManualSnapshot(LocalDate.now())
            onComplete(success)
        }
    }

    fun deleteUser(targetUserId: String, onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            try {
                SupabaseClient.client.postgrest.rpc(
                    function = "admin_delete_user",
                    parameters = buildJsonObject { put("target_user_id", targetUserId) }
                )
                loadAdminData()
                onResult(true, null)
            } catch (e: Exception) {
                onResult(false, extractFriendlyError(e))
            }
        }
    }

    fun createAnnouncement(message: String, type: String, onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            _isBroadcasting.value = true
            val result = announcementRepository.createAnnouncement(message, type)
            _isBroadcasting.value = false
            if (result.isSuccess) {
                loadAnnouncements()
                onResult(true, null)
            } else {
                onResult(false, result.exceptionOrNull()?.localizedMessage ?: "Error al crear anuncio")
            }
        }
    }

    fun toggleAnnouncement(id: String, currentStatus: Boolean, onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            val result = announcementRepository.toggleAnnouncement(id, !currentStatus)
            if (result.isSuccess) {
                loadAnnouncements()
                onResult(true, null)
            } else {
                onResult(false, result.exceptionOrNull()?.localizedMessage ?: "Error al actualizar anuncio")
            }
        }
    }

    fun deleteAnnouncement(id: String, onResult: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            val result = announcementRepository.deleteAnnouncement(id)
            if (result.isSuccess) {
                loadAnnouncements()
                onResult(true, null)
            } else {
                onResult(false, result.exceptionOrNull()?.localizedMessage ?: "Error al eliminar anuncio")
            }
        }
    }
}
