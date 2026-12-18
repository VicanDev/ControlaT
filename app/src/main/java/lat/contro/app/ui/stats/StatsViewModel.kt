package lat.contro.app.ui.stats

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
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.isPremiumActive
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import java.util.Locale
import javax.inject.Inject

data class StatsMetrics(
    val currentIncome: Double = 0.0,
    val currentExpense: Double = 0.0,
    val currentBalance: Double = 0.0,
    val prevIncome: Double = 0.0,
    val prevExpense: Double = 0.0,
    val prevBalance: Double = 0.0,
    val incomeGrowthPercent: Double = 0.0,
    val expenseGrowthPercent: Double = 0.0,
    val savingsRate: Double? = null
)

data class StatsPartnerState(
    val userId: String = "",
    val userName: String = "Tú",
    val partnerId: String? = null,
    val partnerName: String = "Pareja",
    val isJoint: Boolean = false
)

data class CoupleContribution(
    val myExpense: Double = 0.0,
    val partnerExpense: Double = 0.0,
    val totalExpense: Double = 0.0,
    val myExpensePct: Int = 0,
    val partnerExpensePct: Int = 0
)

data class VampireExpense(
    val description: String,
    val unitAmount: Double,
    val count: Int,
    val totalImpact: Double
)

data class CategoryShare(
    val categoryId: String,
    val name: String,
    val color: String,
    val icon: String,
    val amount: Double,
    val percentage: Double
)

data class AccountShare(
    val accountId: String,
    val name: String,
    val color: String,
    val amount: Double,
    val percentage: Double
)

data class TrendPoint(
    val label: String,
    val income: Double,
    val expense: Double
)

@HiltViewModel
class StatsViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val categoryRepository: CategoryRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _selectedPreset = MutableStateFlow("this_month")
    val selectedPreset = _selectedPreset.asStateFlow()

    private val _customDateRange = MutableStateFlow<Pair<LocalDate, LocalDate>?>(null)
    val customDateRange = _customDateRange.asStateFlow()

    private val _isFreeTier = MutableStateFlow(false)
    val isFreeTier = _isFreeTier.asStateFlow()

    private val _partnerState = MutableStateFlow(StatsPartnerState())
    val partnerState: StateFlow<StatsPartnerState> = _partnerState.asStateFlow()

    private val _ownerFilter = MutableStateFlow("all") // "all", "mine", "partner"
    val ownerFilter: StateFlow<String> = _ownerFilter.asStateFlow()

    // Gestión de Moneda Base y Filtro de Moneda en Análisis
    private val _userBaseCurrency = MutableStateFlow("PEN")
    val baseCurrency: StateFlow<String> = _userBaseCurrency.asStateFlow()

    private val _currencyFilter = MutableStateFlow("base") // "base" o código ISO como "USD", "EUR"
    val currencyFilter: StateFlow<String> = _currencyFilter.asStateFlow()

    fun selectOwnerFilter(filter: String) {
        _ownerFilter.value = filter
    }

    fun setCurrencyFilter(filter: String) {
        _currencyFilter.value = filter
    }

    init {
        viewModelScope.launch {
            val user = SupabaseClient.client.auth.currentSessionOrNull()?.user
            if (user != null) {
                val profile = profileRepository.getProfile(user.id)
                val partnerInfo = jointAccountRepository.getPartnerInfo(user.id)
                _isFreeTier.value = profile?.isPremiumActive() != true && profile?.isAdmin != true && partnerInfo?.isPremium != true

                val baseCurr = profile?.currency?.ifBlank { "PEN" } ?: "PEN"
                _userBaseCurrency.value = baseCurr

                val myName = profile?.fullName?.split(" ")?.firstOrNull()?.ifBlank { "Tú" } ?: "Tú"
                val partnerName = partnerInfo?.name?.split(" ")?.firstOrNull()?.ifBlank { "Pareja" } ?: "Pareja"
                _partnerState.value = StatsPartnerState(
                    userId = user.id,
                    userName = myName,
                    partnerId = partnerInfo?.id,
                    partnerName = partnerName,
                    isJoint = partnerInfo?.id != null
                )
            }
        }
    }

    // Monedas disponibles en las cuentas y transacciones del usuario
    val availableCurrencies: StateFlow<List<String>> = combine(
        accountRepository.getActiveAccounts(),
        transactionRepository.getAllTransactions(),
        _userBaseCurrency
    ) { accountList, txList, baseCurr ->
        val set = mutableSetOf<String>()
        if (baseCurr.isNotBlank()) set.add(baseCurr)
        accountList.forEach { if (!it.currency.isNullOrBlank()) set.add(it.currency) }
        txList.forEach { if (!it.currency.isNullOrBlank()) set.add(it.currency) }
        set.toList().sorted()
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), listOf("PEN"))

    // Moneda activa de visualización (código ISO efectivo)
    val displayCurrency: StateFlow<String> = combine(
        _currencyFilter,
        _userBaseCurrency
    ) { filter, baseCurr ->
        if (filter == "base") baseCurr else filter
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), "PEN")

    // Rango activo
    val activeDateRange: StateFlow<Pair<LocalDate, LocalDate>> = combine(
        _selectedPreset,
        _customDateRange
    ) { preset, custom ->
        calculateRange(preset, custom)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = calculateRange("this_month", null)
    )

    // Rango anterior
    val comparisonDateRange: StateFlow<Pair<LocalDate, LocalDate>> = activeDateRange
        .map { (start, end) ->
            val duration = ChronoUnit.DAYS.between(start, end) + 1
            Pair(start.minusDays(duration), start.minusDays(1))
        }.stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = Pair(LocalDate.now(), LocalDate.now())
        )

    // Listas auxiliares desde Room
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val categories: StateFlow<List<Category>> = categoryRepository.getAllCategories()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 1. Todas las transacciones procesadas según la moneda seleccionada (conversión a base o filtrado específico)
    private val processedAllTransactions: StateFlow<List<Transaction>> = combine(
        transactionRepository.getAllTransactions(),
        _currencyFilter,
        _userBaseCurrency
    ) { transactions, currencyFilter, baseCurrency ->
        processRawTransactions(transactions, currencyFilter, baseCurrency)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 2. Transacciones filtradas además por titularidad (mine / partner / all)
    val processedTransactions: StateFlow<List<Transaction>> = combine(
        processedAllTransactions,
        _ownerFilter,
        _partnerState
    ) { transactions, ownerFilter, partner ->
        filterByOwner(transactions, ownerFilter, partner)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Métricas principales
    val metrics: StateFlow<StatsMetrics> = combine(
        processedTransactions,
        activeDateRange,
        comparisonDateRange
    ) { transactions, activeRange, prevRange ->
        calculateMetrics(transactions, activeRange, prevRange)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), StatsMetrics())

    // Distribución por Categoría (Gastos únicamente)
    val categoryShares: StateFlow<List<CategoryShare>> = combine(
        processedTransactions,
        activeDateRange,
        categories
    ) { transactions, activeRange, categoryList ->
        val activeTxs = filterByRange(transactions, activeRange)
        val expenseTxs = activeTxs.filter { it.type == TransactionType.EXPENSE }
        val totalExpense = expenseTxs.sumOf { it.amount }

        if (totalExpense == 0.0) return@combine emptyList<CategoryShare>()

        val fallbackColors = listOf("#10B981", "#3B82F6", "#8B5CF6", "#F59E0B", "#EF4444", "#EC4899", "#06B6D4", "#84CC16", "#F97316")
        var fallbackIndex = 0

        val activeCategoryIds = categoryList.map { it.id }.toSet()
        val grouped = expenseTxs.groupBy { if (it.categoryId in activeCategoryIds) it.categoryId!! else "" }
        grouped.map { (catId, txs) ->
            val cat = categoryList.find { it.id == catId }
            val name = cat?.name ?: "Sin categoría"
            
            val dbColor = cat?.color
            val color: String = if (dbColor.isNullOrBlank() || dbColor == "#94A3B8" || dbColor == "gray") {
                val nextColor = fallbackColors[fallbackIndex % fallbackColors.size]
                fallbackIndex++
                nextColor
            } else {
                dbColor
            }
            
            val icon = cat?.icon ?: "help"
            val amount = txs.sumOf { it.amount }
            CategoryShare(
                categoryId = catId,
                name = name,
                color = color,
                icon = icon,
                amount = amount,
                percentage = (amount / totalExpense) * 100
            )
        }.sortedByDescending { it.amount }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Distribución por Cuenta (Gastos únicamente)
    val accountShares: StateFlow<List<AccountShare>> = combine(
        processedTransactions,
        activeDateRange,
        accounts
    ) { transactions, activeRange, accountList ->
        val activeTxs = filterByRange(transactions, activeRange)
        val expenseTxs = activeTxs.filter { it.type == TransactionType.EXPENSE }
        val totalExpense = expenseTxs.sumOf { it.amount }

        if (totalExpense == 0.0) return@combine emptyList<AccountShare>()

        val fallbackColors = listOf("#3B82F6", "#8B5CF6", "#F59E0B", "#10B981", "#EF4444", "#EC4899", "#06B6D4", "#84CC16", "#F97316")
        var fallbackIndex = 0

        val activeAccountIds = accountList.map { it.id }.toSet()
        val grouped = expenseTxs.groupBy { if (it.accountId in activeAccountIds) it.accountId!! else "" }
        grouped.map { (accId, txs) ->
            val acc = accountList.find { it.id == accId }
            val name = acc?.name ?: "Sin cuenta"
            
            val dbColor = acc?.color
            val color: String = if (dbColor.isNullOrBlank() || dbColor == "#94A3B8" || dbColor == "gray") {
                val nextColor = fallbackColors[fallbackIndex % fallbackColors.size]
                fallbackIndex++
                if (accId.isEmpty()) "#94A3B8" else nextColor
            } else {
                dbColor
            }
            
            val amount = txs.sumOf { it.amount }
            AccountShare(
                accountId = accId,
                name = name,
                color = color,
                amount = amount,
                percentage = (amount / totalExpense) * 100
            )
        }.sortedByDescending { it.amount }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Puntos de evolución financiera (Trend)
    val trendPoints: StateFlow<List<TrendPoint>> = combine(
        processedTransactions,
        activeDateRange,
        _selectedPreset
    ) { transactions, activeRange, preset ->
        val activeTxs = filterByRange(transactions, activeRange)
        val (start, end) = activeRange

        if (preset == "this_year") {
            // Agrupar por mes
            val today = LocalDate.now()
            val effectiveEnd = if (end.isAfter(today) && !start.isAfter(today)) today else end
            val formatter = DateTimeFormatter.ofPattern("MMM", Locale("es", "PE"))
            val months = generateSequence(start) { it.plusMonths(1) }
                .takeWhile { !it.isAfter(effectiveEnd) }
                .toList()

            val finalMonths = if (months.size < 2) {
                generateSequence(start) { it.plusMonths(1) }.take(2).toList()
            } else {
                months
            }

            finalMonths.map { date ->
                val monthTxs = activeTxs.filter { tx ->
                    val txDate = parseLocalDate(tx.date)
                    txDate != null && txDate.year == date.year && txDate.month == date.month
                }
                val label = date.format(formatter).replaceFirstChar { it.uppercase() }
                TrendPoint(
                    label = label,
                    income = monthTxs.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
                    expense = monthTxs.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }
                )
            }
        } else {
            // Agrupar por día
            val today = LocalDate.now()
            val effectiveEnd = if (end.isAfter(today) && !start.isAfter(today)) today else end
            val days = generateSequence(start) { it.plusDays(1) }
                .takeWhile { !it.isAfter(effectiveEnd) }
                .toList()

            val finalDays = if (days.size < 2) {
                generateSequence(start) { it.plusDays(1) }.take(2).toList()
            } else {
                days
            }

            val formatter = DateTimeFormatter.ofPattern("dd")
            finalDays.map { date ->
                val dateStr = date.toString()
                val dayTxs = activeTxs.filter { it.date == dateStr }
                TrendPoint(
                    label = date.format(formatter),
                    income = dayTxs.filter { it.type == TransactionType.INCOME }.sumOf { it.amount },
                    expense = dayTxs.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }
                )
            }
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Aportes de la Pareja al Hogar (Evaluado sobre el universo total de la alianza)
    val coupleContribution: StateFlow<CoupleContribution?> = combine(
        processedAllTransactions,
        activeDateRange,
        _partnerState
    ) { transactions, activeRange, partner ->
        if (!partner.isJoint || partner.partnerId == null) return@combine null
        val currentTxs = filterByRange(transactions, activeRange)
        val expenseTxs = currentTxs.filter { it.type == TransactionType.EXPENSE }
        val myExpense = expenseTxs.filter { it.userId == partner.userId }.sumOf { it.amount }
        val partnerExpense = expenseTxs.filter { it.userId == partner.partnerId }.sumOf { it.amount }
        val total = myExpense + partnerExpense
        if (total <= 0.0) return@combine null

        val myPct = Math.round((myExpense / total) * 100).toInt()
        val partnerPct = 100 - myPct
        CoupleContribution(
            myExpense = myExpense,
            partnerExpense = partnerExpense,
            totalExpense = total,
            myExpensePct = myPct,
            partnerExpensePct = partnerPct
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    // Gastos Hormiga Detectados
    val vampireExpenses: StateFlow<List<VampireExpense>> = combine(
        processedTransactions,
        activeDateRange
    ) { transactions, activeRange ->
        val currentTxs = filterByRange(transactions, activeRange)
        val expenses = currentTxs.filter { it.type == TransactionType.EXPENSE }
        val grouped = expenses.groupBy {
            "${it.description.trim().lowercase()}-${Math.round(it.amount)}"
        }
        grouped.values
            .filter { it.size >= 2 }
            .map { group ->
                val sample = group.first()
                val total = group.sumOf { it.amount }
                VampireExpense(
                    description = sample.description,
                    unitAmount = sample.amount,
                    count = group.size,
                    totalImpact = total
                )
            }
            .sortedByDescending { it.totalImpact }
            .take(5)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Cantidad de transacciones en el periodo actual
    val activeTransactionsCount: StateFlow<Int> = combine(
        processedTransactions,
        activeDateRange
    ) { transactions, activeRange ->
        filterByRange(transactions, activeRange).size
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    // Actualizar filtros de fecha
    fun selectPreset(preset: String) {
        _selectedPreset.value = preset
        if (preset != "custom") {
            _customDateRange.value = null
        }
    }

    fun setCustomRange(start: LocalDate, end: LocalDate) {
        _selectedPreset.value = "custom"
        _customDateRange.value = Pair(start, end)
    }

    // Conversión y Filtrado de Moneda
    private fun processRawTransactions(
        transactions: List<Transaction>,
        currencyFilter: String,
        baseCurrency: String
    ): List<Transaction> {
        return if (currencyFilter == "base") {
            transactions.map { tx ->
                val txCurr = tx.currency?.ifBlank { baseCurrency } ?: baseCurrency
                val converted = AppCurrencies.convertAmount(tx.amount, txCurr, baseCurrency)
                tx.copy(amount = converted, currency = baseCurrency)
            }
        } else {
            transactions.filter { (it.currency ?: "PEN").equals(currencyFilter, ignoreCase = true) }
        }
    }

    // Utilidades
    private fun filterByOwner(
        transactions: List<Transaction>,
        ownerFilter: String,
        partner: StatsPartnerState
    ): List<Transaction> {
        if (!partner.isJoint || ownerFilter == "all" || partner.partnerId == null) return transactions
        return when (ownerFilter) {
            "mine" -> transactions.filter { it.userId == partner.userId }
            "partner" -> transactions.filter { it.userId == partner.partnerId }
            else -> transactions
        }
    }

    private fun calculateRange(preset: String, custom: Pair<LocalDate, LocalDate>?): Pair<LocalDate, LocalDate> {
        val today = LocalDate.now()
        return when (preset) {
            "this_month" -> Pair(today.withDayOfMonth(1), today.with(TemporalAdjusters.lastDayOfMonth()))
            "last_month" -> {
                val lastMonth = today.minusMonths(1)
                Pair(lastMonth.withDayOfMonth(1), lastMonth.with(TemporalAdjusters.lastDayOfMonth()))
            }
            "this_year" -> Pair(today.withDayOfYear(1), today.with(TemporalAdjusters.lastDayOfYear()))
            "custom" -> custom ?: Pair(today.withDayOfMonth(1), today.with(TemporalAdjusters.lastDayOfMonth()))
            else -> Pair(today.withDayOfMonth(1), today.with(TemporalAdjusters.lastDayOfMonth()))
        }
    }

    private fun calculateMetrics(
        transactions: List<Transaction>,
        activeRange: Pair<LocalDate, LocalDate>,
        prevRange: Pair<LocalDate, LocalDate>
    ): StatsMetrics {
        val currentTxs = filterByRange(transactions, activeRange)
        val prevTxs = filterByRange(transactions, prevRange)

        val currentIncome = currentTxs.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
        val currentExpense = currentTxs.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }

        val prevIncome = prevTxs.filter { it.type == TransactionType.INCOME }.sumOf { it.amount }
        val prevExpense = prevTxs.filter { it.type == TransactionType.EXPENSE }.sumOf { it.amount }

        val getGrowth = { curr: Double, prev: Double ->
            if (prev == 0.0) {
                if (curr > 0.0) 100.0 else 0.0
            } else {
                ((curr - prev) / prev) * 100.0
            }
        }

        val savingsRate = if (currentIncome > 0) ((currentIncome - currentExpense) / currentIncome) * 100.0 else null

        return StatsMetrics(
            currentIncome = currentIncome,
            currentExpense = currentExpense,
            currentBalance = currentIncome - currentExpense,
            prevIncome = prevIncome,
            prevExpense = prevExpense,
            prevBalance = prevIncome - prevExpense,
            incomeGrowthPercent = getGrowth(currentIncome, prevIncome),
            expenseGrowthPercent = getGrowth(currentExpense, prevExpense),
            savingsRate = savingsRate
        )
    }

    private fun filterByRange(transactions: List<Transaction>, range: Pair<LocalDate, LocalDate>): List<Transaction> {
        val (start, end) = range
        return transactions.filter { tx ->
            val date = parseLocalDate(tx.date)
            date != null && !date.isBefore(start) && !date.isAfter(end)
        }
    }

    private fun parseLocalDate(dateStr: String): LocalDate? {
        return try {
            LocalDate.parse(dateStr)
        } catch (e: Exception) {
            null
        }
    }
}
