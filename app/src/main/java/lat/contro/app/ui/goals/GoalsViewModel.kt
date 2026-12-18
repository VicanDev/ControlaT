package lat.contro.app.ui.goals

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.GoalRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Goal
import lat.contro.app.domain.model.GoalLog
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import kotlinx.coroutines.flow.combine
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.ui.dashboard.PartnerState

@HiltViewModel
class GoalsViewModel @Inject constructor(
    private val goalRepository: GoalRepository,
    private val accountRepository: AccountRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading = _isLoading.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _ownerFilter = MutableStateFlow("all")
    val ownerFilter: StateFlow<String> = _ownerFilter.asStateFlow()

    fun setOwnerFilter(filter: String) {
        _ownerFilter.value = filter
    }

    private val _selectedGoalLogs = MutableStateFlow<List<GoalLog>>(emptyList())
    val selectedGoalLogs = _selectedGoalLogs.asStateFlow()

    private val _currentUserId = MutableStateFlow<String?>(null)

    // 1. Stream of debit/savings/cash accounts for savings & withdrawal source/destinations
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .map { list ->
            list.filter {
                it.type == lat.contro.app.domain.model.AccountType.SAVINGS ||
                it.type == lat.contro.app.domain.model.AccountType.DEBIT ||
                it.type == lat.contro.app.domain.model.AccountType.CASH
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val userCurrencies: StateFlow<List<String>> = accountRepository.getActiveAccounts()
        .map { list ->
            list.mapNotNull { it.currency }
                .filter { it.isNotBlank() }
                .map { it.uppercase() }
                .distinct()
                .sorted()
                .ifEmpty { listOf("PEN", "USD") }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("PEN", "USD"))

    // 2. All local goals and filtered goals
    val allGoals: StateFlow<List<Goal>> = goalRepository.getAllGoalsFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val goals: StateFlow<List<Goal>> = combine(allGoals, _ownerFilter, _partnerState) { list, filter, partner ->
        val effectiveUserId = partner.userId.ifBlank {
            try { SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: "" } catch (e: Exception) { "" }
        }
        if (partner.partnerId == null) {
            // Usuario soltero / Plan Pro: Siempre ve todas sus metas personales
            if (effectiveUserId.isNotBlank()) {
                list.filter { it.userId == effectiveUserId }
            } else {
                list
            }
        } else {
            when (filter) {
                "mine" -> list.filter { it.userId == effectiveUserId }
                "partner" -> list.filter { it.userId != effectiveUserId }
                "joint" -> list.filter { it.world.equals("joint", ignoreCase = true) }
                else -> list // "all"
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private val _userBaseCurrency = MutableStateFlow("PEN")
    val userBaseCurrency: StateFlow<String> = _userBaseCurrency.asStateFlow()

    // 3. Overall Savings metrics in userBaseCurrency
    val totalSaved: StateFlow<Double> = combine(goals, _userBaseCurrency) { list, baseCurr ->
        var sum = 0.0
        for (g in list) {
            sum += goalRepository.convertAmount(g.currentAmount, g.currency ?: baseCurr, baseCurr)
        }
        sum
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    val totalTarget: StateFlow<Double> = combine(goals, _userBaseCurrency) { list, baseCurr ->
        var sum = 0.0
        for (g in list) {
            sum += goalRepository.convertAmount(g.targetAmount, g.currency ?: baseCurr, baseCurr)
        }
        sum
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    init {
        fetchInitialData()
    }

    private suspend fun loadPartnerState(): PartnerState {
        return try {
            val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
            val currentUserId = user?.id ?: return PartnerState()
            val userProfile = profileRepository.getProfile(currentUserId)
            val userName = userProfile?.fullName?.split(" ")?.firstOrNull() ?: "Tú"
            val baseCurr = userProfile?.currency?.ifBlank { "PEN" } ?: "PEN"
            _userBaseCurrency.value = baseCurr

            val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)
            _isFreeTier.value = userProfile?.isPremiumActive() != true && userProfile?.isAdmin != true && partnerInfo?.isPremium != true
            if (partnerInfo != null) {
                val partnerName = partnerInfo.name.split(" ").firstOrNull() ?: "Pareja"
                val state = PartnerState(
                    userId = currentUserId,
                    userName = userName,
                    partnerId = partnerInfo.id,
                    partnerName = partnerName
                )
                _partnerState.value = state
                state
            } else {
                val state = PartnerState(
                    userId = currentUserId,
                    userName = userName
                )
                _partnerState.value = state
                state
            }
        } catch (e: Exception) {
            e.printStackTrace()
            PartnerState()
        }
    }

    fun toggleGoalWorld(goal: Goal, newWorld: String) {
        viewModelScope.launch {
            try {
                goalRepository.upsertGoal(goal.copy(world = newWorld))
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun fetchInitialData() {
        viewModelScope.launch {
            _currentUserId.value = try {
                SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
            } catch (e: Exception) { null }

            _isLoading.value = true
            try {
                val pState = loadPartnerState()
                goalRepository.fetchAndCacheRemoteGoals(pState.partnerId)
                accountRepository.fetchAndCacheRemoteAccounts()
                goalRepository.checkAndProcessAutoSaveGoals()
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun loadLogsForGoal(goalId: String) {
        viewModelScope.launch {
            goalRepository.getLogsForGoalFlow(goalId).collect { logs ->
                _selectedGoalLogs.value = logs
            }
        }
    }

    fun upsertGoal(
        id: String?,
        name: String,
        targetAmount: Double,
        deadline: String?,
        emoji: String?,
        currency: String,
        world: String,
        isAutoSave: Boolean = false,
        autoSaveAmount: Double? = null,
        autoSaveFrequency: String? = "monthly",
        autoSaveDay: Int? = 1,
        autoSaveAccountId: String? = null
    ) {
        viewModelScope.launch {
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())

                val existing = allGoals.value.find { it.id == id }
                val currentVal = existing?.currentAmount ?: 0.0
                val goalUserId = existing?.userId ?: currentUserId
                val goalWorld = if (_partnerState.value.partnerId == null) "personal" else world

                val goal = Goal(
                    id = id ?: UUID.randomUUID().toString(),
                    createdAt = existing?.createdAt ?: nowString,
                    userId = goalUserId,
                    name = name,
                    targetAmount = targetAmount,
                    currentAmount = currentVal,
                    deadline = deadline,
                    emoji = emoji,
                    currency = currency,
                    world = goalWorld,
                    isAutoSave = isAutoSave,
                    autoSaveAmount = autoSaveAmount,
                    autoSaveFrequency = autoSaveFrequency,
                    autoSaveDay = autoSaveDay,
                    autoSaveAccountId = autoSaveAccountId,
                    autoSaveLastExecuted = existing?.autoSaveLastExecuted,
                    partnerIsAutoSave = existing?.partnerIsAutoSave ?: false,
                    partnerAutoSaveAmount = existing?.partnerAutoSaveAmount,
                    partnerAutoSaveFrequency = existing?.partnerAutoSaveFrequency ?: "monthly",
                    partnerAutoSaveDay = existing?.partnerAutoSaveDay ?: 1,
                    partnerAutoSaveAccountId = existing?.partnerAutoSaveAccountId,
                    partnerAutoSaveLastExecuted = existing?.partnerAutoSaveLastExecuted
                )
                goalRepository.upsertGoal(goal)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun updatePartnerAutoSave(
        goal: Goal,
        isAutoSave: Boolean,
        amount: Double?,
        day: Int?,
        frequency: String?,
        accountId: String?
    ) {
        viewModelScope.launch {
            try {
                val updated = goal.copy(
                    partnerIsAutoSave = isAutoSave,
                    partnerAutoSaveAmount = amount,
                    partnerAutoSaveDay = day,
                    partnerAutoSaveFrequency = frequency,
                    partnerAutoSaveAccountId = accountId
                )
                goalRepository.upsertGoal(updated)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun deleteGoal(goalId: String) {
        viewModelScope.launch {
            try {
                goalRepository.deleteGoal(goalId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun addMoneyToGoal(
        goal: Goal,
        accountId: String,
        accountName: String,
        amountInGoalCurrency: Double,
        amountInSourceCurrency: Double,
        sourceCurrency: String,
        exchangeRate: Double
    ) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val account = accountRepository.getAccountById(accountId)
                val check = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                    account = account,
                    amount = amountInSourceCurrency,
                    transactionCurrency = sourceCurrency
                )
                if (!check.isValid) {
                    return@launch
                }

                goalRepository.addMoneyToGoal(
                    goal = goal,
                    accountId = accountId,
                    accountName = accountName,
                    amountInGoalCurrency = amountInGoalCurrency,
                    amountInSourceCurrency = amountInSourceCurrency,
                    sourceCurrency = sourceCurrency,
                    exchangeRate = exchangeRate
                )
                // Reload logs
                loadLogsForGoal(goal.id)
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun withdrawFromGoal(
        goal: Goal,
        accountId: String,
        accountName: String,
        amountInGoalCurrency: Double,
        amountInDestinationCurrency: Double,
        destCurrency: String,
        exchangeRate: Double
    ) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                goalRepository.withdrawFromGoal(
                    goal = goal,
                    accountId = accountId,
                    accountName = accountName,
                    amountInGoalCurrency = amountInGoalCurrency,
                    amountInDestinationCurrency = amountInDestinationCurrency,
                    destCurrency = destCurrency,
                    exchangeRate = exchangeRate
                )
                // Reload logs
                loadLogsForGoal(goal.id)
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun syncGoalBalance(goalId: String) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                goalRepository.syncGoalBalance(goalId)
                loadLogsForGoal(goalId)
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }
}
