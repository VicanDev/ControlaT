package lat.contro.app.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.AccountType
import lat.contro.app.domain.model.UserProfile
import lat.contro.app.domain.model.WorldType
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import io.github.jan.supabase.auth.auth
import java.util.Locale
import java.util.UUID
import java.time.Instant
import java.time.LocalDate
import javax.inject.Inject

sealed class OnboardingUiState {
    object Idle : OnboardingUiState()
    object Loading : OnboardingUiState()
    object Success : OnboardingUiState()
    data class Error(val message: String) : OnboardingUiState()
}

@HiltViewModel
class OnboardingViewModel @Inject constructor(
    private val profileRepository: ProfileRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val transactionRepository: TransactionRepository
) : ViewModel() {

    private val _uiState = MutableStateFlow<OnboardingUiState>(OnboardingUiState.Idle)
    val uiState: StateFlow<OnboardingUiState> = _uiState.asStateFlow()

    private val _currentStep = MutableStateFlow(0)
    val currentStep: StateFlow<Int> = _currentStep.asStateFlow()

    private val _selectedCurrency = MutableStateFlow("PEN")
    val selectedCurrency: StateFlow<String> = _selectedCurrency.asStateFlow()

    private val _initialBalance = MutableStateFlow("")
    val initialBalance: StateFlow<String> = _initialBalance.asStateFlow()

    private val _suggestedCurrency = MutableStateFlow("PEN")
    val suggestedCurrency: StateFlow<String> = _suggestedCurrency.asStateFlow()

    private val _hasExistingCurrency = MutableStateFlow(false)
    val hasExistingCurrency: StateFlow<Boolean> = _hasExistingCurrency.asStateFlow()

    private val _userProfile = MutableStateFlow<UserProfile?>(null)
    val userProfile: StateFlow<UserProfile?> = _userProfile.asStateFlow()

    private val _userObjective = MutableStateFlow("Controlar mis gastos diarios")
    val userObjective: StateFlow<String> = _userObjective.asStateFlow()

    private val _firstExpenseAmount = MutableStateFlow("")
    val firstExpenseAmount: StateFlow<String> = _firstExpenseAmount.asStateFlow()

    private val _firstExpenseDesc = MutableStateFlow("Almuerzo")
    val firstExpenseDesc: StateFlow<String> = _firstExpenseDesc.asStateFlow()

    private val userId: String?
        get() = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id

    private val COUNTRY_TO_CURRENCY = mapOf(
        "PE" to "PEN", "MX" to "MXN", "CO" to "COP", "CL" to "CLP", "AR" to "ARS", "BR" to "BRL", "BO" to "BOB",
        "UY" to "UYU", "PY" to "PYG", "EC" to "USD", "PA" to "USD", "SV" to "USD", "VE" to "VES", "DO" to "DOP",
        "CR" to "CRC", "GT" to "GTQ", "HN" to "HNL", "NI" to "NIO", "US" to "USD", "CA" to "CAD", "GB" to "GBP",
        "ES" to "EUR", "IT" to "EUR", "FR" to "EUR", "DE" to "EUR"
    )

    init {
        detectSuggestedCurrency()
        loadProfile()
    }

    private fun detectSuggestedCurrency() {
        try {
            val countryCode = Locale.getDefault().country
            if (!countryCode.isNullOrEmpty()) {
                val suggested = COUNTRY_TO_CURRENCY[countryCode.uppercase()]
                if (suggested != null) {
                    _suggestedCurrency.value = suggested
                    _selectedCurrency.value = suggested
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun loadProfile() {
        val uid = userId ?: return
        viewModelScope.launch {
            val profile = profileRepository.getProfile(uid)
            _userProfile.value = profile
            if (profile != null) {
                if (!profile.currency.isNullOrEmpty()) {
                    _selectedCurrency.value = profile.currency
                    _hasExistingCurrency.value = true
                } else if (!profile.country.isNullOrEmpty()) {
                    val suggested = COUNTRY_TO_CURRENCY[profile.country.uppercase()]
                    if (suggested != null) {
                        _suggestedCurrency.value = suggested
                        _selectedCurrency.value = suggested
                    }
                }
            }
        }
    }

    fun selectCurrency(currencyCode: String) {
        if (!_hasExistingCurrency.value) {
            _selectedCurrency.value = currencyCode
        }
    }

    fun setInitialBalance(balance: String) {
        _initialBalance.value = balance
    }

    fun selectObjective(obj: String) {
        _userObjective.value = obj
    }

    fun setFirstExpenseAmount(amount: String) {
        _firstExpenseAmount.value = amount
    }

    fun setFirstExpenseDesc(desc: String) {
        _firstExpenseDesc.value = desc
    }

    fun nextStep() {
        viewModelScope.launch {
            val step = _currentStep.value
            val uid = userId ?: return@launch

            when (step) {
                0 -> {
                    // Paso 0: Bienvenido -> Paso 1 (Objetivo)
                    _currentStep.value = 1
                }
                1 -> {
                    // Paso 1: Objetivo -> Paso 2 (Primer Gasto y Moneda)
                    _currentStep.value = 2
                }
                2 -> {
                    // Paso 2: Primer Gasto y Moneda -> Paso 3 (Análisis Instantáneo)
                    _uiState.value = OnboardingUiState.Loading
                    try {
                        if (!_hasExistingCurrency.value) {
                            profileRepository.updateCurrency(uid, _selectedCurrency.value)
                        }
                        
                        val existingAccounts = accountRepository.getAllAccountsOnce()
                        val expenseVal = _firstExpenseAmount.value.toDoubleOrNull() ?: 0.0
                        var targetAccountId: String? = existingAccounts.firstOrNull()?.id

                        // Solo crear cuenta de Efectivo si el usuario no tiene ninguna cuenta registrada
                        if (existingAccounts.isEmpty()) {
                            val initialCash = _initialBalance.value.toDoubleOrNull() ?: (if (expenseVal > 0) expenseVal * 2 else 100.0)
                            val newAccountId = UUID.randomUUID().toString()
                            val cashAccount = Account(
                                id = newAccountId,
                                userId = uid,
                                name = "Efectivo",
                                type = AccountType.CASH,
                                currency = _selectedCurrency.value,
                                balance = initialCash,
                                initialBalance = initialCash,
                                creditLimit = 0.0,
                                color = "#10B981", // Emerald
                                icon = "💵",
                                isActive = true,
                                world = WorldType.PERSONAL,
                                isShared = false,
                                createdAt = Instant.now().toString()
                            )
                            accountRepository.addAccount(cashAccount)
                            targetAccountId = newAccountId
                        }

                        categoryRepository.ensureDefaultCategories(uid)
                        
                        _userProfile.value?.occupation?.let {
                            categoryRepository.createOccupationCategories(uid, it)
                        }

                        // Registrar primer gasto si el usuario ingresó un monto
                        if (expenseVal > 0 && targetAccountId != null) {
                            val firstTx = Transaction(
                                id = UUID.randomUUID().toString(),
                                createdAt = Instant.now().toString(),
                                userId = uid,
                                accountId = targetAccountId,
                                amount = expenseVal,
                                description = _firstExpenseDesc.value.ifBlank { "Gasto inicial" },
                                type = TransactionType.EXPENSE,
                                date = LocalDate.now().toString(),
                                currency = _selectedCurrency.value,
                                isSynced = true,
                                world = WorldType.PERSONAL
                            )
                            transactionRepository.addTransaction(firstTx)
                        }
                        
                        _currentStep.value = 3
                        _uiState.value = OnboardingUiState.Idle
                    } catch (e: Exception) {
                        e.printStackTrace()
                        // Continuar de forma segura hacia el paso 3
                        _currentStep.value = 3
                        _uiState.value = OnboardingUiState.Idle
                    }
                }
                3 -> {
                    // Paso 3: Análisis Instantáneo -> Paso 4 (Finanzas en Equipo)
                    _currentStep.value = 4
                }
            }
        }
    }

    fun prevStep() {
        if (_currentStep.value > 0) {
            _currentStep.value = _currentStep.value - 1
        }
    }

    fun finishOnboarding(onComplete: () -> Unit) {
        val uid = userId ?: return
        viewModelScope.launch {
            _uiState.value = OnboardingUiState.Loading
            try {
                profileRepository.updateOnboardingSeen(uid)
                _uiState.value = OnboardingUiState.Success
                onComplete()
            } catch (e: Exception) {
                _uiState.value = OnboardingUiState.Error(e.localizedMessage ?: "Error al finalizar onboarding")
            }
        }
    }
}
