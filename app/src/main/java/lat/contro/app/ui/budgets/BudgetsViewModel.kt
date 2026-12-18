package lat.contro.app.ui.budgets

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.ExperimentalCoroutinesApi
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
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.Budget
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.domain.model.isPremiumActive
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Date
import java.util.Locale
import java.util.UUID
import javax.inject.Inject
import kotlinx.coroutines.flow.combine

@HiltViewModel
@OptIn(ExperimentalCoroutinesApi::class)
class BudgetsViewModel @Inject constructor(
    private val budgetRepository: BudgetRepository,
    private val categoryRepository: CategoryRepository,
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

    private val _selectedMonth = MutableStateFlow(
        LocalDate.now().withDayOfMonth(1).format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))
    )
    val selectedMonth: StateFlow<String> = _selectedMonth.asStateFlow()

    private val _ownerFilter = MutableStateFlow("all")
    val ownerFilter: StateFlow<String> = _ownerFilter.asStateFlow()

    fun setOwnerFilter(filter: String) {
        _ownerFilter.value = filter
    }

    // 1. Reactive flow of budgets for the selected month (combining personal, partner and joint)
    val allBudgets: StateFlow<List<Budget>> = combine(_selectedMonth, _partnerState) { month, partner ->
        Pair(month, partner)
    }.flatMapLatest { (month, partner) ->
        budgetRepository.getBudgetsWithSpent(
            month = month,
            currentUserId = partner.userId,
            partnerId = partner.partnerId
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val budgets: StateFlow<List<Budget>> = combine(allBudgets, _ownerFilter, _partnerState) { list, filter, partner ->
        if (partner.partnerId == null) {
            // Modo personal (sin pareja activa): Solo presupuestos personales del usuario
            list.filter { !it.world.equals("joint", ignoreCase = true) }
        } else {
            when (filter) {
                "mine" -> list.filter { it.userId == partner.userId && !it.world.equals("joint", ignoreCase = true) }
                "partner" -> list.filter { it.userId != partner.userId && !it.world.equals("joint", ignoreCase = true) }
                "joint" -> list.filter { it.world.equals("joint", ignoreCase = true) }
                else -> list // "all"
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 2. Expense categories for budget dropdown/selector
    val expenseCategories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .map { list -> list.filter { it.type == TransactionType.EXPENSE } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3. Dynamic currencies derived from user accounts
    val availableCurrencies: StateFlow<List<String>> = accountRepository.getActiveAccounts()
        .map { accounts ->
            val userCurrencies = accounts.mapNotNull { it.currency }
                .filter { it.isNotBlank() }
                .map { it.uppercase() }
                .distinct()
                .sorted()
            if (userCurrencies.isEmpty()) listOf("PEN") else userCurrencies
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("PEN"))

    init {
        loadPartnerState()
        fetchBudgets()
    }

    private fun loadPartnerState() {
        viewModelScope.launch {
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (currentUserId != null) {
                    val profile = profileRepository.getProfile(currentUserId)
                    val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)
                    _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true
                    _partnerState.value = PartnerState(
                        userId = currentUserId,
                        userName = profile?.fullName ?: "Tú",
                        partnerId = partnerInfo?.id,
                        partnerName = partnerInfo?.name
                    )
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun fetchBudgets() {
        viewModelScope.launch {
            _isLoading.value = true
            accountRepository.fetchAndCacheRemoteAccounts()
            budgetRepository.fetchAndCacheRemoteBudgets(_partnerState.value.partnerId)
            categoryRepository.fetchAndCacheRemoteCategories(_partnerState.value.partnerId)
            _isLoading.value = false
        }
    }

    fun changeMonth(offsetMonths: Long) {
        val current = LocalDate.parse(_selectedMonth.value)
        val newDate = current.plusMonths(offsetMonths)
        _selectedMonth.value = newDate.format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))
    }

    fun selectMonthDirectly(year: Int, month: Int) {
        val newDate = LocalDate.of(year, month, 1)
        _selectedMonth.value = newDate.format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))
    }

    fun upsertBudget(
        categoryId: String,
        amount: Double,
        currency: String,
        world: String = "personal",
        budgetId: String? = null
    ) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())

                val budget = Budget(
                    id = budgetId ?: UUID.randomUUID().toString(),
                    createdAt = nowString,
                    userId = userId,
                    categoryId = categoryId,
                    amount = amount,
                    currency = currency,
                    month = _selectedMonth.value,
                    world = world
                )

                budgetRepository.upsertBudget(budget)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun deleteBudget(budgetId: String) {
        viewModelScope.launch {
            try {
                budgetRepository.deleteBudget(budgetId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }
}
