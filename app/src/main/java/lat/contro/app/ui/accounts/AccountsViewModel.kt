package lat.contro.app.ui.accounts

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import android.content.Context
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth
import lat.contro.app.domain.model.isPremiumActive
import javax.inject.Inject
import lat.contro.app.domain.model.WorldType
import java.util.UUID
import java.util.Date
import java.text.SimpleDateFormat
import java.util.Locale

@HiltViewModel
class AccountsViewModel @Inject constructor(
    private val repository: AccountRepository,
    private val transactionRepository: TransactionRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _ownerFilter = MutableStateFlow("all")
    val ownerFilter: StateFlow<String> = _ownerFilter.asStateFlow()

    fun setOwnerFilter(filter: String) {
        _ownerFilter.value = filter
    }

    private val _userCurrency = MutableStateFlow("PEN")
    val userCurrency: StateFlow<String> = _userCurrency.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    // Cuenta seleccionada para el detalle (bottom sheet)
    private val _selectedAccountId = MutableStateFlow<String?>(null)
    val selectedAccountId: StateFlow<String?> = _selectedAccountId.asStateFlow()

    // Cuentas locales de Room
    val allAccounts: StateFlow<List<Account>> = repository.getAllAccounts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val pausedAccounts: StateFlow<List<Account>> = combine(allAccounts, _partnerState) { list, partner ->
        if (partner.partnerId == null) {
            // Modo personal (sin pareja activa): Las cuentas conjuntas están congeladas en pausa
            list.filter { it.isShared == true }
        } else {
            emptyList()
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    private fun sortAccountsHierarchical(
        list: List<Account>,
        currentUserId: String?,
        defaultCurrency: String = "PEN"
    ): List<Account> {
        val typePriority = mapOf(
            AccountType.DEBIT to 0,
            AccountType.CASH to 1,
            AccountType.SAVINGS to 2,
            AccountType.CREDIT to 3
        )

        return list.sortedWith { a, b ->
            // 1. Predeterminada siempre primero absoluto
            val isDefA = a.isDefault == true
            val isDefB = b.isDefault == true
            if (isDefA && !isDefB) return@sortedWith -1
            if (!isDefA && isDefB) return@sortedWith 1

            // 2. Jerarquía de propiedad (0 = Mía, 1 = Compartida, 2 = Pareja)
            val getRank = { acc: Account ->
                val isShared = acc.isShared == true
                if (isShared) 1
                else if (acc.userId == currentUserId || currentUserId == null) 0
                else 2
            }
            val rankA = getRank(a)
            val rankB = getRank(b)
            if (rankA != rankB) return@sortedWith rankA.compareTo(rankB)

            // 3. Moneda (Moneda principal del usuario primero)
            val currA = a.currency ?: "PEN"
            val currB = b.currency ?: "PEN"
            if (currA != currB) {
                if (currA == defaultCurrency) return@sortedWith -1
                if (currB == defaultCurrency) return@sortedWith 1
                return@sortedWith currA.compareTo(currB)
            }

            // 4. Tipo de cuenta (Líquidas primero: Débito, Efectivo, Ahorros -> luego Crédito)
            val typeA = typePriority[a.type] ?: 99
            val typeB = typePriority[b.type] ?: 99
            if (typeA != typeB) return@sortedWith typeA.compareTo(typeB)

            // 5. Nombre alfabético
            a.name.compareTo(b.name, ignoreCase = true)
        }
    }

    val accounts: StateFlow<List<Account>> = combine(allAccounts, _ownerFilter, _partnerState, _userCurrency) { list, filter, partner, userCurrency ->
        val filtered = if (partner.partnerId == null) {
            // Modo personal (sin pareja activa): Solo cuentas personales activas
            list.filter { it.isShared != true }
        } else {
            when (filter) {
                "mine" -> list.filter { it.userId == partner.userId && it.isShared != true }
                "partner" -> list.filter { it.userId != partner.userId && it.isShared != true }
                "joint" -> list.filter { it.isShared == true }
                else -> list // "all"
            }
        }
        sortAccountsHierarchical(filtered, partner.userId, userCurrency)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    // Transacciones de la cuenta seleccionada — reactivo al tap
    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    val selectedAccountTransactions: StateFlow<List<Transaction>> = _selectedAccountId
        .flatMapLatest { accountId ->
            transactionRepository.getAllTransactions().map { list ->
                if (accountId == null) emptyList()
                else list
                    .filter { it.accountId == accountId }
                    .sortedByDescending { it.date }
            }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // netWorth calculado como MutableStateFlow simple
    private val _netWorth = MutableStateFlow(0.0)
    val netWorth: StateFlow<Double> = _netWorth.asStateFlow()

    init {
        loadPartnerState()
        fetchAccounts()
        viewModelScope.launch {
            allAccounts.collect { list ->
                recalculateNetWorth(list, _userCurrency.value)
            }
        }
    }

    fun selectAccount(accountId: String?) {
        _selectedAccountId.value = accountId
    }

    private fun recalculateNetWorth(list: List<Account>, currency: String) {
        val partner = _partnerState.value
        val activeAccounts = if (partner.partnerId == null) {
            list.filter { it.isShared != true }
        } else {
            list
        }
        _netWorth.value = activeAccounts.filter { it.currency == currency }.sumOf { account ->
            val bal = account.balance ?: 0.0
            if (account.type == AccountType.CREDIT) -bal else bal
        }
    }

    private fun loadPartnerState() {
        viewModelScope.launch {
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (currentUserId != null) {
                    val profile = profileRepository.getProfile(currentUserId)
                    val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)

                    val currency = profile?.currency ?: "PEN"
                    _userCurrency.value = currency
                    _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true

                    _partnerState.value = PartnerState(
                        userId = currentUserId,
                        userName = profile?.fullName ?: "Tú",
                        partnerId = partnerInfo?.id,
                        partnerName = partnerInfo?.name
                    )

                    recalculateNetWorth(allAccounts.value, currency)
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun toggleAccountActiveStatus(account: Account, isActive: Boolean) {
        viewModelScope.launch {
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                val isShared = account.isShared == true
                if (currentUserId != null && account.userId != currentUserId && !isShared) {
                    return@launch
                }
                val updated = account.copy(isActive = isActive)
                repository.updateAccount(updated)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun deleteAccount(account: Account) {
        viewModelScope.launch {
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                val isShared = account.isShared == true
                if (currentUserId != null && account.userId != currentUserId && !isShared) {
                    return@launch
                }
                repository.deleteAccount(account.id)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun fetchAccounts() {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                repository.fetchAndCacheRemoteAccounts()
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun setDefaultAccount(account: Account) {
        viewModelScope.launch {
            try {
                repository.setDefaultAccount(account.id)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun createAccount(
        name: String,
        type: AccountType,
        currency: String,
        initialBalance: Double,
        creditLimit: Double = 0.0,
        cutoffDay: Int? = null,
        paymentDay: Int? = null,
        color: String = "#10B981",
        world: WorldType = WorldType.PERSONAL,
        isDefault: Boolean = false
    ) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    ?: throw IllegalStateException("Sesión de usuario no válida")

                val newAccount = Account(
                    id = UUID.randomUUID().toString(),
                    userId = currentUserId,
                    name = name,
                    type = type,
                    currency = currency,
                    balance = initialBalance,
                    initialBalance = initialBalance,
                    creditLimit = if (type == AccountType.CREDIT) creditLimit else 0.0,
                    cutoffDay = if (type == AccountType.CREDIT) cutoffDay else null,
                    paymentDay = if (type == AccountType.CREDIT) paymentDay else null,
                    color = color,
                    icon = null,
                    isActive = true,
                    isDefault = isDefault,
                    world = world,
                    isShared = (world == WorldType.JOINT),
                    createdAt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault()).format(Date())
                )
                repository.addAccount(newAccount)

                if (isDefault) {
                    repository.setDefaultAccount(newAccount.id)
                }

                fetchAccounts()
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun updateAccount(
        accountId: String,
        name: String,
        type: AccountType,
        currency: String,
        creditLimit: Double = 0.0,
        cutoffDay: Int? = null,
        paymentDay: Int? = null,
        color: String = "#10B981",
        world: WorldType = WorldType.PERSONAL,
        isDefault: Boolean = false
    ) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                val existingAccount = repository.getAccountById(accountId) ?: return@launch
                val isShared = existingAccount.isShared == true
                if (currentUserId != null && existingAccount.userId != currentUserId && !isShared) {
                    return@launch
                }
                val updatedAccount = existingAccount.copy(
                    name = name,
                    type = type,
                    currency = currency,
                    creditLimit = if (type == AccountType.CREDIT) creditLimit else 0.0,
                    cutoffDay = if (type == AccountType.CREDIT) cutoffDay else null,
                    paymentDay = if (type == AccountType.CREDIT) paymentDay else null,
                    color = color,
                    isDefault = isDefault,
                    world = world,
                    isShared = (world == WorldType.JOINT)
                )
                repository.updateAccount(updatedAccount)

                if (isDefault) {
                    repository.setDefaultAccount(accountId)
                }

                fetchAccounts()
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun exportSelectedAccountToExcel(context: Context) {
        val accountId = _selectedAccountId.value ?: return
        val account = accounts.value.find { it.id == accountId } ?: return
        val txs = selectedAccountTransactions.value
        
        val totalIncome = txs.filter { it.type == lat.contro.app.domain.model.TransactionType.INCOME }.sumOf { it.amount }
        val totalExpense = txs.filter { it.type == lat.contro.app.domain.model.TransactionType.EXPENSE }.sumOf { it.amount }
        
        val uri = lat.contro.app.util.ExportHelper.generateContextualExcel(
            context = context,
            title = "Estado de Cuenta",
            subtitle = account.name,
            transactions = txs,
            totalIncome = totalIncome,
            totalExpense = totalExpense,
            currency = account.currency ?: "PEN",
            fileName = "Reporte_${account.name.replace(" ", "_")}"
        )
        
        if (uri != null) {
            lat.contro.app.util.ExportHelper.shareFile(context, uri, "application/vnd.ms-excel")
        }
    }

    fun convertToPersonal(account: Account) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                repository.convertToPersonal(account.id)
                fetchAccounts()
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun adjustAccountBalance(
        account: Account,
        newBalance: Double,
        onSuccess: () -> Unit = {},
        onError: (String) -> Unit = {}
    ) {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (currentUserId == null) {
                    onError("No hay sesión activa")
                    return@launch
                }

                val currentBalance = account.balance ?: 0.0
                val difference = newBalance - currentBalance

                if (kotlin.math.abs(difference) < 0.001) {
                    onError("El saldo ya coincide exactamente")
                    return@launch
                }

                val isIncome = difference > 0
                val adjustTx = Transaction(
                    id = UUID.randomUUID().toString(),
                    createdAt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault()).format(Date()),
                    description = "Ajuste de saldo: ${account.name}",
                    amount = kotlin.math.abs(difference),
                    date = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date()),
                    type = if (isIncome) lat.contro.app.domain.model.TransactionType.INCOME else lat.contro.app.domain.model.TransactionType.EXPENSE,
                    userId = currentUserId,
                    accountId = account.id,
                    currency = account.currency ?: "PEN",
                    world = account.world ?: WorldType.PERSONAL
                )

                transactionRepository.addTransaction(adjustTx)
                fetchAccounts()
                onSuccess()
            } catch (e: Exception) {
                e.printStackTrace()
                onError(e.message ?: "Error al ajustar saldo")
            } finally {
                _isLoading.value = false
            }
        }
    }
}
