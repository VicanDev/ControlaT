package lat.contro.app.ui.tax

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import javax.inject.Inject

import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.UserProfile
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth

@HiltViewModel
class TaxCenterViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val profileRepository: ProfileRepository
) : ViewModel() {

    private val _userProfile = MutableStateFlow<UserProfile?>(null)
    val userProfile: StateFlow<UserProfile?> = _userProfile.asStateFlow()

    init {
        loadProfile()
    }

    private fun loadProfile() {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        viewModelScope.launch {
            _userProfile.value = profileRepository.getProfile(userId)
        }
    }

    private val _selectedDate = MutableStateFlow(LocalDate.now().withDayOfMonth(1))
    val selectedDate: StateFlow<LocalDate> = _selectedDate.asStateFlow()

    private val _filter = MutableStateFlow("all") // "all" | "sales" | "purchases"
    val filter: StateFlow<String> = _filter.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val categories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Carga reactiva de transacciones fiscales
    val fiscalTransactions: StateFlow<List<Transaction>> = combine(
        transactionRepository.getAllTransactions(),
        _selectedDate,
        _filter
    ) { allList, date, filterType ->
        val monthStr = date.format(DateTimeFormatter.ofPattern("yyyy-MM"))
        allList.filter { t ->
            val hasDoc = t.documentType != null && t.documentType.lowercase() != "none"
            val inMonth = t.date.startsWith(monthStr)
            val matchesFilter = when (filterType) {
                "sales" -> t.type == TransactionType.INCOME
                "purchases" -> t.type == TransactionType.EXPENSE
                else -> true
            }
            hasDoc && inMonth && matchesFilter
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Cálculos derivados reactivos
    val totalSales: StateFlow<Double> = fiscalTransactions.map { list ->
        list.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    val totalPurchases: StateFlow<Double> = fiscalTransactions.map { list ->
        list.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    fun changeMonth(months: Int) {
        _selectedDate.value = _selectedDate.value.plusMonths(months.toLong())
    }

    fun setFilter(newFilter: String) {
        _filter.value = newFilter
    }

    fun declareTransaction(transaction: Transaction) {
        viewModelScope.launch {
            val updated = transaction.copy(isDeclared = true)
            transactionRepository.updateTransaction(transaction, updated)
        }
    }

    fun declareAllInMonth() {
        viewModelScope.launch {
            _isLoading.value = true
            fiscalTransactions.value.filter { it.isDeclared != true }.forEach { tx ->
                val updated = tx.copy(isDeclared = true)
                transactionRepository.updateTransaction(tx, updated)
            }
            _isLoading.value = false
        }
    }
}
