package lat.contro.app.ui.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.ProfileRepository
import io.github.jan.supabase.auth.auth
import javax.inject.Inject

sealed class HelpCenterUiState {
    object Idle : HelpCenterUiState()
    object Loading : HelpCenterUiState()
    object Success : HelpCenterUiState()
    data class Error(val message: String) : HelpCenterUiState()
}

@HiltViewModel
class HelpCenterViewModel @Inject constructor(
    private val profileRepository: ProfileRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow<HelpCenterUiState>(HelpCenterUiState.Idle)
    val uiState: StateFlow<HelpCenterUiState> = _uiState.asStateFlow()

    private val userId: String?
        get() = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id

    fun restartTutorial(onResetComplete: () -> Unit) {
        val uid = userId ?: return
        viewModelScope.launch {
            _uiState.value = HelpCenterUiState.Loading
            try {
                profileRepository.resetTutorialFlags(uid)
                _uiState.value = HelpCenterUiState.Success
                onResetComplete()
            } catch (e: Exception) {
                _uiState.value = HelpCenterUiState.Error(e.localizedMessage ?: "Error al reiniciar el tour")
            }
        }
    }
}
