package lat.contro.app.ui.subscriptions

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.ui.dashboard.PartnerState
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale
import java.util.UUID
import javax.inject.Inject

@HiltViewModel
class SubscriptionsViewModel @Inject constructor(
    private val subscriptionRepository: SubscriptionRepository,
    private val categoryRepository: CategoryRepository,
    private val accountRepository: AccountRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading = _isLoading.asStateFlow()

    private val _currentUserId = MutableStateFlow<String?>(null)

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _ownerFilter = MutableStateFlow("all")
    val ownerFilter: StateFlow<String> = _ownerFilter.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier = _isFreeTier.asStateFlow()

    fun setOwnerFilter(filter: String) {
        _ownerFilter.value = filter
    }

    // 1. All active accounts for the payment account selector
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 2. Expense categories for subscription category dropdown
    val expenseCategories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .map { list -> list.filter { it.type == TransactionType.EXPENSE } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3. Reactively fetch all subscriptions and filter by ownerFilter
    val allSubscriptions: StateFlow<List<Subscription>> = subscriptionRepository.getAllSubscriptionsFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val subscriptions: StateFlow<List<Subscription>> = combine(
        allSubscriptions,
        _ownerFilter,
        _partnerState,
        categoryRepository.getAllCategories()
    ) { list, filter, partner, categories ->
        val enrichedList = list.map { sub ->
            val cat = categories.find { it.id == sub.categoryId }
            sub.copy(category = cat)
        }
        if (partner.partnerId == null) {
            // Modo personal (sin pareja activa): SOLO suscripciones del usuario actual
            enrichedList.filter { partner.userId.isBlank() || it.userId == partner.userId }
        } else {
            when (filter) {
                "mine" -> enrichedList.filter { it.userId == partner.userId && !it.world.equals("joint", ignoreCase = true) }
                "partner" -> enrichedList.filter { it.userId != partner.userId && !it.world.equals("joint", ignoreCase = true) }
                "joint" -> enrichedList.filter { it.world.equals("joint", ignoreCase = true) }
                else -> enrichedList // "all"
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _userBaseCurrency = MutableStateFlow("PEN")
    val userBaseCurrency: StateFlow<String> = _userBaseCurrency.asStateFlow()

    // 4. Calculate total monthly costs of active subscriptions dynamically in userBaseCurrency
    val activeSubscriptionsCost: StateFlow<Double> = combine(subscriptions, _userBaseCurrency) { list: List<Subscription>, baseCurr: String ->
        var total = 0.0
        for (sub in list) {
            if (sub.active) {
                total += subscriptionRepository.convertAmount(sub.amount, sub.currency, baseCurr)
            }
        }
        total
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    init {
        fetchInitialData()
    }

    fun fetchInitialData() {
        viewModelScope.launch {
            val user = try {
                SupabaseClient.client.auth.currentSessionOrNull()?.user
            } catch (e: Exception) { null }
            
            _currentUserId.value = user?.id
            
            if (user != null) {
                val profile = profileRepository.getProfile(user.id)
                val partnerInfo = jointAccountRepository.getPartnerInfo(user.id)
                _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true

                val baseCurr = profile?.currency?.ifBlank { "PEN" } ?: "PEN"
                _userBaseCurrency.value = baseCurr

                _partnerState.value = PartnerState(
                    userId = user.id,
                    userName = profile?.fullName?.ifBlank { null } ?: "Tú",
                    partnerId = partnerInfo?.id,
                    partnerName = partnerInfo?.name
                )
            }

            _isLoading.value = true
            subscriptionRepository.fetchAndCacheRemoteSubscriptions(_partnerState.value.partnerId)
            categoryRepository.fetchAndCacheRemoteCategories(_partnerState.value.partnerId)
            accountRepository.fetchAndCacheRemoteAccounts()
            _isLoading.value = false
        }
    }

    fun upsertSubscription(
        id: String?,
        description: String,
        amount: Double,
        billingDay: Int,
        billingMonth: Int?,
        frequency: String,
        active: Boolean,
        currency: String,
        categoryId: String?,
        world: String = "personal",
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (userId == null) {
                    onError("No hay sesión de usuario activa")
                    return@launch
                }

                val isEdit = id != null
                val existingSub = if (isEdit) allSubscriptions.value.find { it.id == id } else null

                if (isEdit && existingSub != null && existingSub.userId != userId) {
                    onError("Solo el titular puede editar este pago recurrente")
                    return@launch
                }

                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())

                val sub = Subscription(
                    id = id ?: UUID.randomUUID().toString(),
                    createdAt = existingSub?.createdAt ?: nowString,
                    userId = existingSub?.userId ?: userId,
                    categoryId = categoryId,
                    description = description,
                    amount = amount,
                    billingDay = billingDay,
                    billingMonth = billingMonth,
                    active = active,
                    frequency = frequency,
                    nextPaymentDate = existingSub?.nextPaymentDate,
                    lastPaymentDate = existingSub?.lastPaymentDate,
                    currency = currency,
                    world = world
                )

                subscriptionRepository.upsertSubscription(sub, isEdit = isEdit)
                subscriptionRepository.fetchAndCacheRemoteSubscriptions(_partnerState.value.partnerId)
                onSuccess()
            } catch (e: Exception) {
                android.util.Log.e("ControlaT_Subs", "Error in ViewModel upsertSubscription: ${e.message}", e)
                onError(e.message ?: "Error al guardar el pago recurrente")
            }
        }
    }

    fun toggleSubscriptionActive(sub: Subscription, active: Boolean, onError: (String) -> Unit = {}) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (userId != null && sub.userId != userId) {
                    onError("Solo el titular puede pausar o reactivar este pago recurrente")
                    return@launch
                }
                subscriptionRepository.upsertSubscription(sub.copy(active = active), isEdit = true)
                subscriptionRepository.fetchAndCacheRemoteSubscriptions(_partnerState.value.partnerId)
            } catch (e: Exception) {
                android.util.Log.e("ControlaT_Subs", "Error toggling subscription: ${e.message}", e)
                onError(e.message ?: "Error al cambiar estado")
            }
        }
    }

    fun deleteSubscription(subId: String, onSuccess: () -> Unit = {}, onError: (String) -> Unit = {}) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                val existingSub = allSubscriptions.value.find { it.id == subId }
                if (userId != null && existingSub != null && existingSub.userId != userId) {
                    onError("Solo el titular puede eliminar este pago recurrente")
                    return@launch
                }
                subscriptionRepository.deleteSubscription(subId)
                subscriptionRepository.fetchAndCacheRemoteSubscriptions(_partnerState.value.partnerId)
                onSuccess()
            } catch (e: Exception) {
                android.util.Log.e("ControlaT_Subs", "Error deleting subscription: ${e.message}", e)
                onError(e.message ?: "Error al eliminar suscripción")
            }
        }
    }

    fun paySubscription(sub: Subscription, accountId: String, amount: Double) {
        viewModelScope.launch {
            try {
                val account = accountRepository.getAccountById(accountId)
                val check = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                    account = account,
                    amount = amount,
                    transactionCurrency = sub.currency
                )
                if (!check.isValid) {
                    return@launch
                }

                val todayStr = LocalDate.now().toString() // YYYY-MM-DD
                subscriptionRepository.paySubscription(sub, accountId, amount, todayStr)
                subscriptionRepository.fetchAndCacheRemoteSubscriptions(_partnerState.value.partnerId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}
