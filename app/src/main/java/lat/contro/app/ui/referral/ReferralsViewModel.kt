package lat.contro.app.ui.referral

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth
import lat.contro.app.data.repository.ReferralRepository
import lat.contro.app.domain.model.ClaimReferralRewardResult
import lat.contro.app.domain.model.ReferralSummary
import javax.inject.Inject

@HiltViewModel
class ReferralsViewModel @Inject constructor(
    private val referralRepository: ReferralRepository
) : ViewModel() {

    private val _refCode = MutableStateFlow<String?>(null)
    val refCode: StateFlow<String?> = _refCode.asStateFlow()

    private val _summary = MutableStateFlow(ReferralSummary())
    val summary: StateFlow<ReferralSummary> = _summary.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isClaiming = MutableStateFlow(false)
    val isClaiming: StateFlow<Boolean> = _isClaiming.asStateFlow()

    private val _claimResult = MutableStateFlow<ClaimReferralRewardResult?>(null)
    val claimResult: StateFlow<ClaimReferralRewardResult?> = _claimResult.asStateFlow()

    init {
        loadData()
    }

    fun loadData() {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val code = referralRepository.getUserReferralCode(userId)
                val summ = referralRepository.getReferralSummary(userId)
                _refCode.value = code
                _summary.value = summ
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun claimReward(onResult: (ClaimReferralRewardResult) -> Unit) {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        viewModelScope.launch {
            _isClaiming.value = true
            try {
                val result = referralRepository.claimReferralReward(userId)
                _claimResult.value = result
                if (result.months_added > 0) {
                    val summ = referralRepository.getReferralSummary(userId)
                    _summary.value = summ
                }
                onResult(result)
            } catch (e: Exception) {
                e.printStackTrace()
                onResult(ClaimReferralRewardResult(months_added = 0, message = e.localizedMessage))
            } finally {
                _isClaiming.value = false
            }
        }
    }

    fun clearClaimResult() {
        _claimResult.value = null
    }
}
