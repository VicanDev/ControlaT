package lat.contro.app.ui.reminders

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lat.contro.app.data.repository.ReminderRepository
import lat.contro.app.data.repository.ProfileRepository
import io.github.jan.supabase.auth.auth
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Reminder
import lat.contro.app.domain.model.isPremiumActive
import java.util.UUID
import javax.inject.Inject

import lat.contro.app.data.repository.JointAccountRepository

@HiltViewModel
class RemindersViewModel @Inject constructor(
    private val reminderRepository: ReminderRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    val reminders: StateFlow<List<Reminder>> = reminderRepository.getRemindersFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    init {
        syncReminders()
    }

    fun syncReminders() {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
                if (user != null) {
                    val profile = profileRepository.getProfile(user.id)
                    val partnerInfo = jointAccountRepository.getPartnerInfo(user.id)
                    _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true
                }
            } catch (e: Exception) { e.printStackTrace() }
            
            reminderRepository.syncReminders()
            _isLoading.value = false
        }
    }

    fun upsertReminder(reminder: Reminder) {
        viewModelScope.launch {
            _isLoading.value = true
            reminderRepository.upsertReminder(reminder)
            _isLoading.value = false
        }
    }

    fun deleteReminder(reminderId: String) {
        viewModelScope.launch {
            _isLoading.value = true
            reminderRepository.deleteReminder(reminderId)
            _isLoading.value = false
        }
    }

    fun toggleReminderActiveState(reminder: Reminder) {
        viewModelScope.launch {
            val updated = reminder.copy(isActive = !reminder.isActive)
            reminderRepository.upsertReminder(updated)
        }
    }

    fun addTemplateReminder(type: String) {
        val (title, message, schedule) = when (type) {
            "daily_spend" -> Triple(
                "Registro Diario 📝",
                "Es hora de registrar tus gastos de hoy. ¡Mantén tus finanzas al día!",
                Pair("20:00", "")
            )
            "budget_alert" -> Triple(
                "Revisión de Presupuestos 📊",
                "Revisa tus bolsas de presupuesto para no pasarte del límite esta semana.",
                Pair("10:00", "7") // Sunday
            )
            "debt_alert" -> Triple(
                "Recordatorio de Deudas 🔔",
                "Tienes deudas o préstamos pendientes por cobrar o pagar. Dale una mirada.",
                Pair("09:00", "1") // Monday
            )
            else -> return
        }

        val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
        val newReminder = Reminder(
            id = UUID.randomUUID().toString(),
            userId = currentUserId,
            title = title,
            message = message,
            time = schedule.first,
            daysOfWeek = schedule.second,
            isActive = true,
            type = type,
            createdAt = java.time.Instant.now().toString()
        )

        upsertReminder(newReminder)
    }
}
