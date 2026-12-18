package lat.contro.app.ui.transaction

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth
import lat.contro.app.domain.model.isPremiumActive
import javax.inject.Inject

@HiltViewModel
class TransactionsHistoryViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    init {
        loadPartnerState()
    }

    fun refresh() {
        loadPartnerState()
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

                    // Sincronizar categorías, cuentas y transacciones desde Supabase
                    launch { categoryRepository.fetchAndCacheRemoteCategories(partnerInfo?.id) }
                    launch { transactionRepository.fetchAndCacheRemoteTransactions() }
                    launch { accountRepository.fetchAndCacheRemoteAccounts() }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    // Estados de filtros
    private val _searchQuery = MutableStateFlow("")
    val searchQuery = _searchQuery.asStateFlow()

    private val _selectedAccountId = MutableStateFlow<String?>(null)
    val selectedAccountId = _selectedAccountId.asStateFlow()

    private val _selectedCategoryId = MutableStateFlow<String?>(null)
    val selectedCategoryId = _selectedCategoryId.asStateFlow()

    private val _selectedType = MutableStateFlow<TransactionType?>(null)
    val selectedType = _selectedType.asStateFlow()

    private val _selectedOwner = MutableStateFlow(OwnerFilter.ALL)
    val selectedOwner = _selectedOwner.asStateFlow()

    private val _startDate = MutableStateFlow<String?>(null)
    val startDate = _startDate.asStateFlow()

    private val _endDate = MutableStateFlow<String?>(null)
    val endDate = _endDate.asStateFlow()

    // Cuentas y Categorías disponibles para los filtros
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val categories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Flujo combinado y filtrado de transacciones (Capa 5 Anti-duplicado)
    val filteredTransactions: StateFlow<List<Transaction>> = combine(
        combine(
            transactionRepository.getAllTransactions(),
            _searchQuery,
            _selectedAccountId,
            _selectedCategoryId,
            _selectedType
        ) { txList, query, accountId, categoryId, type ->
            txList.distinctBy { it.id }.filter { tx ->
                val matchesQuery = query.isEmpty() || tx.description.contains(query, ignoreCase = true)
                val matchesAccount = accountId == null || tx.accountId == accountId
                val matchesCategory = categoryId == null || tx.categoryId == categoryId
                val matchesType = type == null || tx.type == type
                matchesQuery && matchesAccount && matchesCategory && matchesType
            }
        },
        _selectedOwner,
        _partnerState,
        _startDate,
        _endDate
    ) { txList, ownerFilter, partnerState, start, end ->
        txList.distinctBy { it.id }.filter { tx ->
            val ownerMatch = when (ownerFilter) {
                OwnerFilter.ALL -> true
                OwnerFilter.MINE -> tx.userId == partnerState.userId
                OwnerFilter.PARTNER -> partnerState.partnerId != null && tx.userId == partnerState.partnerId
            }
            val dateMatch = if (start != null && end != null) {
                tx.date >= start && tx.date <= end
            } else true
            ownerMatch && dateMatch
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    // Transacciones agrupadas por fecha (para agrupar en cabeceras en la UI)
    val groupedTransactions: StateFlow<Map<String, List<Transaction>>> = filteredTransactions.map { list ->
        list.groupBy { it.date }.mapValues { (_, txs) ->
            txs.sortedByDescending { it.createdAt }
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyMap()
    )

    // Actualizar filtros
    fun updateSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun updateDateRange(start: String?, end: String?) {
        _startDate.value = start
        _endDate.value = end
    }

    fun selectAccount(accountId: String?) {
        _selectedAccountId.value = accountId
    }

    fun selectCategory(categoryId: String?) {
        _selectedCategoryId.value = categoryId
    }

    fun selectType(type: TransactionType?) {
        _selectedType.value = type
    }

    fun selectOwner(owner: OwnerFilter) {
        _selectedOwner.value = owner
    }

    fun clearFilters() {
        _searchQuery.value = ""
        _selectedAccountId.value = null
        _selectedCategoryId.value = null
        _selectedType.value = null
        _selectedOwner.value = OwnerFilter.ALL
    }

    // Eliminar transacción
    fun deleteTransaction(transaction: Transaction) {
        val currentUserId = partnerState.value.userId
        val partnerId = partnerState.value.partnerId
        if (partnerId != null && transaction.userId.isNotBlank() && transaction.userId != currentUserId) {
            return
        }
        viewModelScope.launch {
            transactionRepository.deleteTransaction(transaction)
        }
    }
}

enum class OwnerFilter {
    ALL,
    MINE,
    PARTNER
}
