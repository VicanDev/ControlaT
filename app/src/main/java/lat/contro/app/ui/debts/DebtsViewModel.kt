package lat.contro.app.ui.debts

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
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
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtPayment
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.InterestType
import lat.contro.app.domain.model.WorldType
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale
import java.util.UUID
import javax.inject.Inject
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.isPremiumActive

data class DebtPartnerState(
    val userId: String = "",
    val userName: String = "Tú",
    val partnerId: String? = null,
    val partnerName: String? = null
)

enum class DebtOwnerFilter {
    ALL, MINE, PARTNER
}

@HiltViewModel
class DebtsViewModel @Inject constructor(
    private val debtRepository: DebtRepository,
    private val accountRepository: AccountRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading = _isLoading.asStateFlow()

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage.asStateFlow()

    fun clearErrorMessage() {
        _errorMessage.value = null
    }

    private val _isFreeTier = MutableStateFlow(true)
    val isFreeTier = _isFreeTier.asStateFlow()

    private val _currentUserId = MutableStateFlow<String?>(
        try { SupabaseClient.client.auth.currentSessionOrNull()?.user?.id } catch (e: Exception) { null }
    )

    private val _partnerState = MutableStateFlow(DebtPartnerState())
    val partnerState: StateFlow<DebtPartnerState> = _partnerState.asStateFlow()

    private val _selectedOwner = MutableStateFlow(DebtOwnerFilter.ALL)
    val selectedOwner: StateFlow<DebtOwnerFilter> = _selectedOwner.asStateFlow()

    fun selectOwner(filter: DebtOwnerFilter) {
        _selectedOwner.value = filter
    }

    // 1. Obtener cuentas elegibles para el usuario actual (SOLO propias + mancomunadas)
    // Juan no puede usar las cuentas de María ni María las de Juan.
    // Paridad 100% con la Web (scope = 'mine' -> acc.user_id === user.id || acc.is_shared)
    val accounts: StateFlow<List<Account>> = kotlinx.coroutines.flow.combine(
        accountRepository.getActiveAccounts(),
        _currentUserId,
        _partnerState
    ) { list, uid, partner ->
        val effectiveUid = uid ?: partner.userId.ifBlank {
            try { SupabaseClient.client.auth.currentSessionOrNull()?.user?.id } catch (e: Exception) { null }
        }
        if (effectiveUid.isNullOrBlank()) {
            emptyList()
        } else {
            list.filter { acc ->
                (acc.userId == effectiveUid || acc.isShared == true) && acc.type != AccountType.CREDIT
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val userCurrencies: StateFlow<List<String>> = accounts
        .map { list ->
            list.mapNotNull { it.currency }
                .filter { it.isNotBlank() }
                .map { it.uppercase() }
                .distinct()
                .sorted()
                .ifEmpty { listOf("PEN", "USD") }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("PEN", "USD"))

    // 2. Flujo de todas las deudas locales
    val allDebts: StateFlow<List<Debt>> = debtRepository.getAllDebts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 2b. Deudas filtradas según propietario / pareja
    val filteredDebts: StateFlow<List<Debt>> = kotlinx.coroutines.flow.combine(
        allDebts,
        _selectedOwner,
        _partnerState
    ) { debts, ownerFilter, partner ->
        val effectiveUserId = partner.userId.ifBlank { _currentUserId.value ?: "" }
        debts.filter { debt ->
            if (partner.partnerId == null) {
                // En modo personal (sin pareja activa): SOLO deudas propias del usuario.
                // IMPORTANTE: Si effectiveUserId aún no está cargado (blank), no mostrar nada
                // en lugar de mostrar todo — evita race condition que inflaba el contador.
                effectiveUserId.isNotBlank() && debt.userId == effectiveUserId
            } else {
                when (ownerFilter) {
                    DebtOwnerFilter.ALL -> true
                    DebtOwnerFilter.MINE -> debt.userId == effectiveUserId
                    DebtOwnerFilter.PARTNER -> debt.userId == partner.partnerId
                }
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3. Deudas Pendientes (tipo Payable y Receivable) — espejo exacto de la web: status != 'paid'
    val pendingDebts: StateFlow<List<Debt>> = filteredDebts
        .map { list -> list.filter { it.status != DebtStatus.PAID } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3a. Solo las que YO DEBO pagar (Payable) — espejo de web: payables
    val pendingPayables: StateFlow<List<Debt>> = pendingDebts
        .map { list -> list.filter { it.type == DebtType.PAYABLE } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3b. Solo las que ME DEBEN cobrar (Receivable) — espejo de web: receivables
    val pendingReceivables: StateFlow<List<Debt>> = pendingDebts
        .map { list -> list.filter { it.type == DebtType.RECEIVABLE } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 4. Deudas Pagadas (tipo Payable y Receivable)
    val completedDebts: StateFlow<List<Debt>> = filteredDebts
        .map { list -> list.filter { it.status == DebtStatus.PAID } }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 5. Moneda base del usuario (para formateo en caso de balance 0)
    private val _userBaseCurrency = MutableStateFlow("PEN")
    val userBaseCurrency: StateFlow<String> = _userBaseCurrency.asStateFlow()

    // 6. Resumen Segregado Multimoneda: Lo que me deben (RECEIVABLE) vs Lo que debo (PAYABLE)
    val receivablesByCurrency: StateFlow<Map<String, Double>> = pendingDebts
        .map { list ->
            val map = mutableMapOf<String, Double>()
            list.filter { it.type == DebtType.RECEIVABLE }.forEach { d ->
                val curr = d.currency?.ifBlank { "PEN" } ?: "PEN"
                val remaining = (d.totalAmount - d.paidAmount).coerceAtLeast(0.0)
                map[curr] = (map[curr] ?: 0.0) + remaining
            }
            map
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyMap())

    val payablesByCurrency: StateFlow<Map<String, Double>> = pendingDebts
        .map { list ->
            val map = mutableMapOf<String, Double>()
            list.filter { it.type == DebtType.PAYABLE }.forEach { d ->
                val curr = d.currency?.ifBlank { "PEN" } ?: "PEN"
                val remaining = (d.totalAmount - d.paidAmount).coerceAtLeast(0.0)
                map[curr] = (map[curr] ?: 0.0) + remaining
            }
            map
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyMap())

    val totalToReceive: StateFlow<Double> = pendingDebts
        .map { list ->
            list.filter { it.type == DebtType.RECEIVABLE }
                .sumOf { it.totalAmount - it.paidAmount }
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    val totalToPay: StateFlow<Double> = pendingDebts
        .map { list ->
            list.filter { it.type == DebtType.PAYABLE }
                .sumOf { it.totalAmount - it.paidAmount }
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0.0)

    fun getSmartSuggestions(person: String): lat.contro.app.utils.DebtSmartSuggestion? {
        return lat.contro.app.utils.DebtMLUtils.getSmartSuggestions(person, allDebts.value)
    }

    init {
        fetchInitialData()
    }

    fun fetchInitialData() {
        viewModelScope.launch {
            val uid = try {
                SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
            } catch (e: Exception) { null }
            _currentUserId.value = uid
            
            if (uid != null) {
                val profile = profileRepository.getProfile(uid)
                val partnerInfo = jointAccountRepository.getPartnerInfo(uid)
                val isSelfFree = profile?.isPremiumActive() != true && profile?.isAdmin != true
                val isPartnerFree = partnerInfo?.isPremium != true
                _isFreeTier.value = isSelfFree && isPartnerFree

                _userBaseCurrency.value = profile?.currency?.ifBlank { "PEN" } ?: "PEN"

                _partnerState.value = DebtPartnerState(
                    userId = uid,
                    userName = profile?.fullName?.split(" ")?.firstOrNull()?.ifBlank { "Tú" } ?: "Tú",
                    partnerId = partnerInfo?.id,
                    partnerName = partnerInfo?.name?.split(" ")?.firstOrNull()?.ifBlank { "Pareja" } ?: "Pareja"
                )

                _isLoading.value = true
                debtRepository.fetchAndCacheRemoteDebts(partnerInfo?.id)
                _isLoading.value = false
            }
        }
    }

    // 6. Agregar Deuda
    fun addDebt(
        person: String,
        amount: Double,
        currency: String,
        type: DebtType,
        dueDate: String?,
        notes: String?,
        accountId: String?,
        autoCreateTransaction: Boolean
    ) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    ?: return@launch

                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())
                val todayStr = LocalDate.now().toString()

                val newDebt = Debt(
                    id = UUID.randomUUID().toString(),
                    userId = userId,
                    person = person,
                    totalAmount = amount,
                    paidAmount = 0.0,
                    type = type,
                    status = DebtStatus.PENDING,
                    dueDate = dueDate,
                    description = notes,
                    accountId = accountId,
                    interestRate = 0.0,
                    interestType = InterestType.NONE,
                    currency = currency,
                    exchangeRate = 1.0,
                    isBankDebt = false,
                    startDate = todayStr,
                    world = WorldType.PERSONAL,
                    createdAt = nowString
                )

                if (type == DebtType.RECEIVABLE && autoCreateTransaction && accountId != null) {
                    val account = accountRepository.getAccountById(accountId)
                    val balanceCheck = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                        account = account,
                        amount = amount,
                        transactionCurrency = currency
                    )
                    if (!balanceCheck.isValid) {
                        _errorMessage.value = balanceCheck.errorMessage ?: "Saldo insuficiente para prestar dinero"
                        return@launch
                    }
                }

                debtRepository.addDebt(newDebt, autoCreateTransaction)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    // 6b. Actualizar Deuda existente
    fun updateDebt(
        debtId: String,
        person: String,
        amount: Double,
        currency: String,
        type: DebtType,
        dueDate: String?,
        notes: String?,
        accountId: String?
    ) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    ?: return@launch

                val currentDebt = allDebts.value.find { it.id == debtId } ?: return@launch
                if (currentDebt.userId != userId) {
                    // Seguridad: No se permite editar deudas ajenas
                    return@launch
                }

                val paidAmount = currentDebt.paidAmount
                // 🛡️ REGLA ESTRICTA DE CONTROLAT: Moneda inmutable, tipo inmutable, y monto inmutable si ya tiene abonos
                val finalCurrency = currentDebt.currency ?: currency
                val finalType = currentDebt.type
                val finalAmount = if (paidAmount > 0.0) currentDebt.totalAmount else amount

                val isPaid = paidAmount >= finalAmount
                val newStatus = if (isPaid) DebtStatus.PAID else DebtStatus.PENDING

                val updatedDebt = currentDebt.copy(
                    person = person,
                    totalAmount = finalAmount,
                    currency = finalCurrency,
                    type = finalType,
                    dueDate = dueDate,
                    description = notes,
                    accountId = accountId,
                    status = newStatus
                )

                debtRepository.updateDebt(updatedDebt)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    // 7. Registrar Abono / Pago
    fun recordPayment(
        debtId: String,
        amount: Double,
        accountId: String?,
        notes: String?
    ) {
        viewModelScope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    ?: return@launch

                val targetDebt = allDebts.value.find { it.id == debtId }
                if (targetDebt != null && targetDebt.userId != userId) {
                    // Seguridad: No se permite abonar deudas ajenas
                    return@launch
                }

                if (targetDebt?.type == DebtType.PAYABLE && accountId != null) {
                    val account = accountRepository.getAccountById(accountId)
                    val balanceCheck = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                        account = account,
                        amount = amount,
                        transactionCurrency = targetDebt.currency ?: "PEN"
                    )
                    if (!balanceCheck.isValid) {
                        _errorMessage.value = balanceCheck.errorMessage ?: "Saldo insuficiente para abonar deuda"
                        return@launch
                    }
                }

                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())
                val todayStr = LocalDate.now().toString()

                val newPayment = DebtPayment(
                    id = UUID.randomUUID().toString(),
                    debtId = debtId,
                    amount = amount,
                    paymentDate = todayStr,
                    notes = notes,
                    accountId = accountId,
                    createdAt = nowString,
                    createdBy = userId
                )

                debtRepository.recordPayment(newPayment, accountId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    // 8. Obtener historial de abonos de forma directa
    fun getPaymentHistory(debtId: String) = debtRepository.getPaymentHistory(debtId)

    // 9. Borrar Deuda
    fun deleteDebt(debt: Debt, deleteTransactions: Boolean) {
        viewModelScope.launch {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                ?: return@launch

            if (debt.userId != userId) {
                // Seguridad: No se permite borrar deudas ajenas
                return@launch
            }
            debtRepository.deleteDebt(debt, deleteTransactions)
        }
    }
}
