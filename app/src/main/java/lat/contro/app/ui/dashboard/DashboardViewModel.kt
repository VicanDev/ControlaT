package lat.contro.app.ui.dashboard

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.Job
import lat.contro.app.data.local.entity.AgentInsightEntity
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.WorldType
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.usecase.RunAgentsUseCase
import io.github.jan.supabase.auth.auth
import javax.inject.Inject
import lat.contro.app.data.repository.AnnouncementRepository
import lat.contro.app.domain.model.Announcement
import lat.contro.app.domain.model.isPremiumActive

data class PartnerState(
    val userId: String = "",
    val userName: String = "Tú",
    val partnerId: String? = null,
    val partnerName: String? = null
)

data class CurrencyPatrimony(
    val currency: String,
    val assets: Double,
    val liabilities: Double,
    val receivables: Double,
    val netWorth: Double
)

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
@HiltViewModel
class DashboardViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val categoryRepository: CategoryRepository,
    private val accountRepository: AccountRepository,
    private val debtRepository: DebtRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository,
    private val announcementRepository: AnnouncementRepository,
    private val runAgentsUseCase: RunAgentsUseCase
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _activeAnnouncement = MutableStateFlow<Announcement?>(null)
    val activeAnnouncement: StateFlow<Announcement?> = _activeAnnouncement.asStateFlow()

    fun dismissAnnouncement() {
        _activeAnnouncement.value = null
    }

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    // Modo Práctico vs Experto (compartido con ProfileRepository)
    val isExpertMode: StateFlow<Boolean> = profileRepository.isExpertMode

    private val _isControlaTodo = MutableStateFlow(false)
    val isControlaTodo: StateFlow<Boolean> = _isControlaTodo.asStateFlow()

    fun toggleExpertMode(enabled: Boolean) {
        viewModelScope.launch {
            val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
            if (currentUserId != null) {
                profileRepository.setExpertMode(currentUserId, enabled)
            }
        }
    }

    // Mundo activo (personal o mancomunado)
    private val _worldMode = MutableStateFlow(WorldType.PERSONAL)
    val worldMode: StateFlow<WorldType> = _worldMode.asStateFlow()

    // Flujo reactivo de transacciones directamente desde Room
    val transactions: StateFlow<List<Transaction>> = transactionRepository.getAllTransactions()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    private val _userCurrency = MutableStateFlow("PEN")
    val userCurrency: StateFlow<String> = _userCurrency.asStateFlow()

    // Balance calculado en tiempo real en la moneda principal
    val totalBalance: StateFlow<Double> = combine(transactions, _userCurrency) { list, cur ->
        list.filter { it.currency == cur }
            .sumOf { if (it.type.name == "INCOME") it.amount else -it.amount }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = 0.0
    )

    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val debts: StateFlow<List<Debt>> = debtRepository.getAllDebts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    val patrimonyList: StateFlow<List<CurrencyPatrimony>> = combine(
        accounts,
        debts,
        _userCurrency
    ) { accList, debtList, cur ->
        val map = mutableMapOf<String, CurrencyPatrimony>()

        // 1. Sumar Cuentas (Activos y Pasivos)
        accList.filter { it.isActive != false }.forEach { acc ->
            val code = (acc.currency ?: cur).uppercase().trim()
            val current = map.getOrPut(code) {
                CurrencyPatrimony(currency = code, assets = 0.0, liabilities = 0.0, receivables = 0.0, netWorth = 0.0)
            }
            val bal = acc.balance ?: 0.0
            if (acc.type == AccountType.CREDIT) {
                map[code] = current.copy(liabilities = current.liabilities + bal)
            } else {
                map[code] = current.copy(assets = current.assets + bal)
            }
        }

        // 2. Sumar Deudas y Préstamos pendientes
        debtList.filter { it.status != DebtStatus.PAID }.forEach { debt ->
            val code = (debt.currency ?: cur).uppercase().trim()
            val current = map.getOrPut(code) {
                CurrencyPatrimony(currency = code, assets = 0.0, liabilities = 0.0, receivables = 0.0, netWorth = 0.0)
            }
            val pending = (debt.totalAmount - debt.paidAmount).coerceAtLeast(0.0)
            if (debt.type == DebtType.PAYABLE) {
                map[code] = current.copy(liabilities = current.liabilities + pending)
            } else if (debt.type == DebtType.RECEIVABLE) {
                map[code] = current.copy(receivables = current.receivables + pending)
            }
        }

        // 3. Calcular Patrimonio Neto (Net Worth) por moneda
        val calculated = map.mapValues { (_, p) ->
            p.copy(netWorth = (p.assets + p.receivables) - p.liabilities)
        }

        if (calculated.isEmpty()) {
            listOf(CurrencyPatrimony(currency = cur, assets = 0.0, liabilities = 0.0, receivables = 0.0, netWorth = 0.0))
        } else {
            calculated.values.toList().sortedWith { a, b ->
                when {
                    a.currency == cur -> -1
                    b.currency == cur -> 1
                    else -> a.currency.compareTo(b.currency)
                }
            }
        }
    }.stateIn(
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

    // ===================================================================
    // RECOMENDACIONES INTELIGENTES — Motor de Agentes
    // Flow reactivo desde Room — se actualiza automáticamente cuando
    // RunAgentsUseCase persiste nuevos insights
    // ===================================================================
    val agentInsights: StateFlow<List<AgentInsightEntity>> = _worldMode
        .flatMapLatest { world ->
            runAgentsUseCase.observeInsights(world)
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Conteo de insights no leídos críticos/warning para badge
    val unreadInsightsCount: StateFlow<Int> = agentInsights.map { list ->
        list.count { !it.isRead && (it.severityName == "CRITICAL" || it.severityName == "WARNING") }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = 0
    )

    private var pollingJob: Job? = null

    init {
        fetchInitialData()
        startPartnerPolling()
    }

    fun fetchInitialData() {
        viewModelScope.launch {
            _isLoading.value = true

            try {
                val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (currentUserId != null) {
                    val profile = profileRepository.getProfile(currentUserId)
                    val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)
                    val worldMode = if (partnerInfo != null) WorldType.JOINT else WorldType.PERSONAL
                    _worldMode.value = worldMode

                    val baseCurrency = profile?.currency ?: "PEN"
                    _userCurrency.value = baseCurrency

                    val isControla = profile?.subscriptionTier?.lowercase() == "controlatodo" || profile?.planType == "ETERNO" || profile?.isAdmin == true
                    _isControlaTodo.value = isControla

                    val isFree = profile == null || !profile.isPremiumActive()
                    _isFreeTier.value = isFree

                    _partnerState.value = PartnerState(
                        userId = currentUserId,
                        userName = profile?.fullName?.takeIf { it.isNotBlank() } ?: "Tú",
                        partnerId = partnerInfo?.id,
                        partnerName = partnerInfo?.name?.takeIf { it.isNotBlank() }
                    )

                    // Cargar anuncio de difusión activo (si existe)
                    _activeAnnouncement.value = announcementRepository.getActiveAnnouncement()

                    // Ejecutar agentes tras cargar datos remotos
                    accountRepository.fetchAndCacheRemoteAccounts()
                    debtRepository.fetchAndCacheRemoteDebts(partnerInfo?.id)
                    transactionRepository.fetchAndCacheRemoteTransactions()
                    categoryRepository.fetchAndCacheRemoteCategories(partnerInfo?.id)

                    // Lanzar análisis de agentes (persiste en Room → actualiza el Flow automáticamente)
                    runAgentsUseCase.invoke(
                        userId = currentUserId,
                        worldMode = worldMode,
                        currency = baseCurrency,
                        userName = profile?.fullName ?: "",
                        partnerName = partnerInfo?.name ?: ""
                    )
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }

            transactionRepository.syncPendingTransactions()
            _isLoading.value = false
        }
    }

    fun syncData() {
        viewModelScope.launch {
            transactionRepository.syncPendingTransactions()
        }
    }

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

    /** Descarta un insight — desaparece del dashboard pero queda en la BD */
    fun dismissInsight(insightId: String) {
        viewModelScope.launch {
            runAgentsUseCase.dismissInsight(insightId)
        }
    }

    /** Marca un insight como leído al verlo */
    fun markInsightRead(insightId: String) {
        viewModelScope.launch {
            runAgentsUseCase.markInsightRead(insightId)
        }
    }

    private fun startPartnerPolling() {
        pollingJob?.cancel()
        pollingJob = viewModelScope.launch {
            while (true) {
                delay(10000) // Poll every 10 seconds for real-time response
                try {
                    val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    if (currentUserId != null) {
                        val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)
                        val currentPartnerId = _partnerState.value.partnerId
                        if (partnerInfo?.id != currentPartnerId) {
                            // Partner state changed! Reload everything
                            fetchInitialData()
                        }
                    }
                } catch (e: Exception) {
                    // Ignore errors during background polling
                }
            }
        }
    }
}
