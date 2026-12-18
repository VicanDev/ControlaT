package lat.contro.app.ui.transaction

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import io.github.jan.supabase.auth.auth
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.EventRepository
import lat.contro.app.domain.model.Event
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import java.util.UUID
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.util.InAppReviewManager

@HiltViewModel
class TransactionFormViewModel @Inject constructor(
    private val savedStateHandle: SavedStateHandle,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val eventRepository: EventRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository,
    @ApplicationContext private val context: Context
) : ViewModel() {

    private val _uiState = MutableStateFlow<FormUiState>(FormUiState.Idle)
    val uiState: StateFlow<FormUiState> = _uiState.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier: StateFlow<Boolean> = _isFreeTier.asStateFlow()

    private val _categoryCreationState = MutableStateFlow<CategoryCreationState>(CategoryCreationState.Idle)
    val categoryCreationState: StateFlow<CategoryCreationState> = _categoryCreationState.asStateFlow()

    // Recuperar fecha preseleccionada si viene por parámetro de navegación
    val preselectedDate: String? = savedStateHandle.get<String>("date")
    // Recuperar ID de evento preseleccionado si viene por parámetro de navegación
    val preselectedEventId: String? = savedStateHandle.get<String>("eventId")
    // Recuperar ID de cuenta destino para transferencias (ej. Pagar Tarjeta)
    val preselectedDestinationId: String? = savedStateHandle.get<String>("destinationAccountId")

    // Recuperar tipo de transacción preseleccionado (income / expense)
    val preselectedType: String? = savedStateHandle.get<String>("type")

    // Recuperar datos pre-rellenados desde notificaciones o Bandeja Inteligente
    val preselectedAmount: String? = savedStateHandle.get<String>("amount")
    val preselectedCurrency: String? = savedStateHandle.get<String>("currency")
    val preselectedDescription: String? = savedStateHandle.get<String>("description")
    val preselectedCategoryName: String? = savedStateHandle.get<String>("categoryName")
    val preselectedSourceApp: String? = savedStateHandle.get<String>("sourceApp")

    // Recuperar ID de transacción si estamos en modo edición
    val editTransactionId: String? = savedStateHandle.get<String>("transactionId")

    private val _transactionToEdit = MutableStateFlow<Transaction?>(null)
    val transactionToEdit: StateFlow<Transaction?> = _transactionToEdit.asStateFlow()

    // ID del usuario en sesión (se carga al init)
    private val _currentUserId = MutableStateFlow<String?>(null)

    private val _baseCurrency = MutableStateFlow("PEN")
    val baseCurrency: StateFlow<String> = _baseCurrency.asStateFlow()

    init {
        viewModelScope.launch {
            val uid = try {
                SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
            } catch (e: Exception) { null }
            _currentUserId.value = uid

            if (uid != null) {
                try {
                    val profile = profileRepository.getProfile(uid)
                    if (!profile?.currency.isNullOrBlank()) {
                        _baseCurrency.value = profile!!.currency
                    }
                    val partnerInfo = jointAccountRepository.getPartnerInfo(uid)
                    _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }

            // Sincronizar categorías remotas para tener la lista fresca de Supabase
            try {
                categoryRepository.fetchAndCacheRemoteCategories()
            } catch (e: Exception) {
                e.printStackTrace()
            }

            if (editTransactionId != null) {
                val tx = transactionRepository.getTransactionById(editTransactionId)
                val currentUserId = _currentUserId.value
                if (tx != null && currentUserId != null && tx.userId.isNotBlank() && tx.userId != currentUserId) {
                    _uiState.value = FormUiState.Error("No puedes editar un movimiento registrado por tu pareja")
                } else {
                    _transactionToEdit.value = tx
                }
            }
        }
    }

    // Cuentas del selector: SOLO propias del usuario en sesión + mancomunadas (isShared).
    // Reactivo: se actualiza automáticamente cuando el userId carga asincrónicamente.
    // Juan NO puede ver ni usar las cuentas de María en transacciones, y viceversa.
    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Categorías de Room para el selector
    val categories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Eventos de Room
    val events: StateFlow<List<Event>> = eventRepository.getAllEventsFlow()
        .map { list -> list.filter { it.status == "active" } }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    fun saveTransaction(
        description: String,
        amountText: String,
        isIncome: Boolean,
        isTransfer: Boolean = false,
        accountId: String?,
        destinationAccountId: String? = null,
        categoryId: String?,
        eventId: String? = null,
        date: String? = null,
        documentType: String? = "none",
        documentNumber: String? = null,
        ruc: String? = null,
        fiscalSocialReason: String? = null,
        currency: String? = null,
        exchangeRate: Double? = null
    ) {
        viewModelScope.launch {
            _uiState.value = FormUiState.Saving
            try {
                val amount = amountText.toDoubleOrNull() ?: throw IllegalArgumentException("Monto inválido")
                if (accountId == null) throw IllegalArgumentException("Debes seleccionar una cuenta de origen")

                // Obtener ID real del usuario desde la sesión de Supabase Auth
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                    ?: throw IllegalStateException("Sesión expirada. Por favor inicie sesión nuevamente.")

                val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.getDefault())
                val today = dateFormat.format(Date())
                val transactionDate = date ?: preselectedDate ?: today

                val cutoffCalendar = java.util.Calendar.getInstance().apply {
                    add(java.util.Calendar.DAY_OF_YEAR, -45)
                }
                val cutoffDateStr = dateFormat.format(cutoffCalendar.time)
                if (transactionDate < cutoffDateStr) {
                    throw IllegalArgumentException("Solo se pueden registrar movimientos de los últimos 45 días contables. Para calibrar tu saldo actual, usa Ajustar Saldo en Cuentas.")
                }

                val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
                val nowString = isoFormat.format(Date())

                val account = accountRepository.getAccountById(accountId)
                val worldType = account?.world ?: lat.contro.app.domain.model.WorldType.PERSONAL

                // Validar saldo disponible para gastos y transferencias
                if (!isIncome || isTransfer) {
                    val balanceCheck = lat.contro.app.util.BalanceValidator.validateSufficientBalance(
                        account = account,
                        amount = amount,
                        transactionCurrency = currency ?: account?.currency ?: "PEN",
                        exchangeRate = exchangeRate ?: 1.0
                    )
                    if (!balanceCheck.isValid) {
                        throw IllegalArgumentException(balanceCheck.errorMessage ?: "Saldo insuficiente en la cuenta seleccionada")
                    }
                }

                if (isTransfer && destinationAccountId == null) {
                    throw IllegalArgumentException("Debes seleccionar una cuenta de destino para la transferencia")
                }
                if (isTransfer && accountId == destinationAccountId) {
                    throw IllegalArgumentException("La cuenta de origen y destino no pueden ser la misma")
                }

                val existingTx = _transactionToEdit.value
                val isEditing = existingTx != null

                // Validación de límite del Plan Básico: 80 movimientos por mes
                if (!isEditing && _isFreeTier.value) {
                    val monthPrefix = if (transactionDate.length >= 7) transactionDate.substring(0, 7) else SimpleDateFormat("yyyy-MM", Locale.getDefault()).format(Date())
                    val monthlyTxCount = transactionRepository.countMonthlyTransactions(userId, monthPrefix)
                    if (monthlyTxCount >= 80) {
                        throw IllegalStateException("Has alcanzado el límite de 80 movimientos mensuales del plan básico. Tu cupo se renovará el primer día del próximo mes.")
                    }
                }

                val txId = if (isEditing) existingTx!!.id else UUID.randomUUID().toString()
                val createdAt = if (isEditing) existingTx!!.createdAt else isoFormat.format(Date())

                val resolvedDescription = if (description.isNotBlank()) {
                    description.trim()
                } else {
                    val cat = categoryId?.let { categoryRepository.getCategoryById(it) }
                    cat?.name ?: if (isTransfer) "Transferencia" else if (isIncome) "Ingreso" else "Gasto"
                }

                if (isTransfer) {
                    // Si editamos una transferencia, esto podría ser más complejo,
                    // por ahora no permitimos editar transferencias en UI.
                    val outId = if (isEditing) existingTx!!.id else txId
                    val inId = if (isEditing) existingTx!!.mirrorOf ?: UUID.randomUUID().toString() else UUID.randomUUID().toString()

                    val outTx = Transaction(
                        id = outId,
                        createdAt = createdAt,
                        description = if (description.isNotBlank()) description.trim() else "Transferencia enviada",
                        amount = amount,
                        date = transactionDate,
                        type = TransactionType.EXPENSE,
                        categoryId = categoryId,
                        userId = userId,
                        accountId = accountId,
                        eventId = eventId,
                        world = worldType,
                        currency = currency ?: account?.currency ?: "PEN",
                        exchangeRate = exchangeRate ?: 1.0,
                        mirrorOf = inId
                    )
                    
                    val destAccount = accountRepository.getAccountById(destinationAccountId!!)
                    val destAmount = amount * (exchangeRate ?: 1.0)

                    val inTx = Transaction(
                        id = inId,
                        createdAt = createdAt,
                        description = if (description.isNotBlank()) description.trim() else "Transferencia recibida",
                        amount = destAmount,
                        date = transactionDate,
                        type = TransactionType.INCOME,
                        categoryId = categoryId,
                        userId = userId,
                        accountId = destinationAccountId,
                        eventId = eventId,
                        world = destAccount?.world ?: lat.contro.app.domain.model.WorldType.PERSONAL,
                        currency = currency ?: destAccount?.currency ?: "PEN",
                        exchangeRate = exchangeRate ?: 1.0,
                        mirrorOf = outId
                    )

                    transactionRepository.addTransaction(outTx)
                    transactionRepository.addTransaction(inTx)
                } else {
                    val newTx = Transaction(
                        id = txId,
                        createdAt = createdAt,
                        description = resolvedDescription,
                        amount = amount,
                        date = transactionDate,
                        type = if (isIncome) TransactionType.INCOME else TransactionType.EXPENSE,
                        categoryId = categoryId,
                        userId = userId,
                        accountId = accountId,
                        eventId = eventId,
                        world = worldType,
                        documentType = documentType,
                        documentNumber = documentNumber,
                        ruc = ruc,
                        fiscalSocialReason = fiscalSocialReason,
                        isDeclared = if (isEditing) existingTx!!.isDeclared else false,
                        currency = currency ?: account?.currency ?: "PEN",
                        exchangeRate = exchangeRate ?: 1.0
                    )

                    if (isEditing) {
                        transactionRepository.updateTransaction(existingTx!!, newTx)
                    } else {
                        transactionRepository.addTransaction(newTx)
                        InAppReviewManager.onTransactionCreated(context)
                    }
                }

                _uiState.value = FormUiState.Success
            } catch (e: Exception) {
                _uiState.value = FormUiState.Error(e.message ?: "Error al guardar la transacción")
            }
        }
    }

    fun createCustomCategory(name: String, emoji: String) {
        viewModelScope.launch {
            _categoryCreationState.value = CategoryCreationState.Saving
            try {
                val userId = _currentUserId.value ?: throw IllegalStateException("Sesión expirada")
                if (name.isBlank()) throw IllegalArgumentException("El nombre no puede estar vacío")
                if (emoji.isBlank()) throw IllegalArgumentException("El ícono no puede estar vacío")
                
                categoryRepository.addCustomCategory(name, emoji, userId)
                
                _categoryCreationState.value = CategoryCreationState.Success
            } catch (e: Exception) {
                _categoryCreationState.value = CategoryCreationState.Error(e.message ?: "Error al crear categoría")
            }
        }
    }

    fun resetCategoryCreationState() {
        _categoryCreationState.value = CategoryCreationState.Idle
    }

    fun resetUiState() {
        _uiState.value = FormUiState.Idle
    }
}

sealed class FormUiState {
    object Idle : FormUiState()
    object Saving : FormUiState()
    object Success : FormUiState()
    data class Error(val message: String) : FormUiState()
}

sealed class CategoryCreationState {
    object Idle : CategoryCreationState()
    object Saving : CategoryCreationState()
    object Success : CategoryCreationState()
    data class Error(val message: String) : CategoryCreationState()
}
