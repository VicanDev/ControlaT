package lat.contro.app.ui.calendar

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.model.CalendarEvent
import lat.contro.app.domain.model.CalendarEventStatus
import lat.contro.app.domain.model.CalendarEventType
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import java.time.LocalDate
import java.time.YearMonth
import javax.inject.Inject

data class DayCalendarData(
    val date: LocalDate,
    val isCurrentMonth: Boolean,
    val isToday: Boolean,
    val incomeAmount: Double, // Convertido a PEN
    val expenseAmount: Double, // Convertido a PEN
    val events: List<CalendarEvent>,
    val transactions: List<Transaction>
)

@HiltViewModel
class CalendarViewModel @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val subscriptionRepository: SubscriptionRepository,
    private val debtRepository: DebtRepository
) : ViewModel() {

    private val DEFAULT_RATES = mapOf(
        "USD" to 1.000,
        "EUR" to 1.094,
        "GBP" to 1.273,
        "JPY" to 0.0067,
        "CHF" to 1.130,
        "CAD" to 0.714,
        "AUD" to 0.635,
        "CNY" to 0.138,
        "PEN" to 0.267,
        "MXN" to 0.059,
        "BRL" to 0.171,
        "COP" to 0.00025,
        "ARS" to 0.0011,
        "CLP" to 0.0010,
        "UYU" to 0.025,
        "PYG" to 0.00013,
        "BOB" to 0.145,
        "GTQ" to 0.128,
        "HNL" to 0.040,
        "NIO" to 0.027,
        "CRC" to 0.0020,
        "DOP" to 0.017
    )

    private fun convertAmount(amount: Double, fromCurrency: String, toCurrency: String): Double {
        val from = fromCurrency.uppercase().trim()
        val to = toCurrency.uppercase().trim()
        if (from == to) return amount
        val rateFrom = DEFAULT_RATES[from] ?: 1.0
        val rateTo = DEFAULT_RATES[to] ?: 1.0
        val amountInUSD = amount * rateFrom
        return Math.round((amountInUSD / rateTo) * 100.0) / 100.0
    }

    // Mes actual seleccionado
    private val _currentMonth = MutableStateFlow(YearMonth.now())
    val currentMonth: StateFlow<YearMonth> = _currentMonth.asStateFlow()

    // Día seleccionado
    private val _selectedDate = MutableStateFlow(LocalDate.now())
    val selectedDate: StateFlow<LocalDate> = _selectedDate.asStateFlow()

    // Filtros de visualización
    private val _showSubscriptions = MutableStateFlow(true)
    val showSubscriptions: StateFlow<Boolean> = _showSubscriptions.asStateFlow()

    private val _showDebts = MutableStateFlow(true)
    val showDebts: StateFlow<Boolean> = _showDebts.asStateFlow()

    // Cuentas / Datos Reactivos
    val transactions: StateFlow<List<Transaction>> = transactionRepository.getAllTransactions()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val subscriptions: StateFlow<List<Subscription>> = subscriptionRepository.getAllSubscriptionsFlow()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val debts: StateFlow<List<Debt>> = debtRepository.getAllDebts()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Flujo unificado que computa los datos de los 42 días visibles de la grilla del mes actual
    val calendarDaysData: StateFlow<List<DayCalendarData>> = combine(
        currentMonth,
        transactions,
        subscriptions,
        debts,
        combine(showSubscriptions, showDebts) { s, d -> Pair(s, d) }
    ) { month, txs, subs, dbts, filters ->
        val (showSubs, showDbts) = filters
        val grid = getCalendarGrid(month)
        val gridStart = grid.first()
        val gridEnd = grid.last()

        // Mapear eventos unificados del rango visible
        val generatedEvents = mutableListOf<CalendarEvent>()
        
        if (showSubs) {
            for (sub in subs) {
                if (!sub.active) continue
                var current = gridStart.withDayOfMonth(1)
                val end = gridEnd.withDayOfMonth(1)
                while (!current.isAfter(end)) {
                    val year = current.year
                    val mValue = current.monthValue
                    if (sub.frequency.lowercase() == "yearly") {
                        val billMonth = sub.billingMonth ?: 1
                        if (mValue != billMonth) {
                            current = current.plusMonths(1)
                            continue
                        }
                    }
                    val maxDays = current.lengthOfMonth()
                    val safeDay = minOf(sub.billingDay, maxDays)
                    val billingDate = LocalDate.of(year, mValue, safeDay)

                    if (!billingDate.isBefore(gridStart) && !billingDate.isAfter(gridEnd)) {
                        generatedEvents.add(
                            CalendarEvent(
                                id = "sub-${sub.id}-${billingDate}",
                                type = CalendarEventType.SUBSCRIPTION,
                                amount = sub.amount,
                                dueDate = billingDate.toString(),
                                description = sub.description,
                                status = CalendarEventStatus.PENDING,
                                currency = sub.currency,
                                sourceId = sub.id
                            )
                        )
                    }
                    current = current.plusMonths(1)
                }
            }
        }

        if (showDbts) {
            for (debt in dbts) {
                if (debt.status == DebtStatus.PAID) continue
                val dueStr = debt.dueDate
                if (!dueStr.isNullOrBlank()) {
                    try {
                        val dueDate = LocalDate.parse(dueStr)
                        if (!dueDate.isBefore(gridStart) && !dueDate.isAfter(gridEnd)) {
                            val remaining = debt.totalAmount - debt.paidAmount
                            if (remaining > 0) {
                                generatedEvents.add(
                                    CalendarEvent(
                                        id = "debt-${debt.id}",
                                        type = CalendarEventType.DEBT,
                                        amount = remaining,
                                        dueDate = dueStr,
                                        description = "${debt.person}: ${debt.description ?: "Deuda"}",
                                        status = CalendarEventStatus.PENDING,
                                        currency = debt.currency ?: "PEN",
                                        sourceId = debt.id
                                    )
                                )
                            }
                        }
                    } catch (e: Exception) {
                        e.printStackTrace()
                    }
                }
            }
        }

        val today = LocalDate.now()
        grid.map { date ->
            val dateStr = date.toString()
            
            // Transacciones del día
            val dayTxs = txs.filter { it.date == dateStr }
            
            val incomePEN = dayTxs
                .filter { it.type == TransactionType.INCOME }
                .sumOf { convertAmount(it.amount.toDouble(), it.currency ?: "PEN", "PEN") }
            
            val expensePEN = dayTxs
                .filter { it.type == TransactionType.EXPENSE }
                .sumOf { convertAmount(it.amount.toDouble(), it.currency ?: "PEN", "PEN") }

            // Filtrar eventos de este día
            val dayEvents = generatedEvents.filter { it.dueDate == dateStr }

            DayCalendarData(
                date = date,
                isCurrentMonth = date.monthValue == month.monthValue && date.year == month.year,
                isToday = date == today,
                incomeAmount = incomePEN,
                expenseAmount = expensePEN,
                events = dayEvents,
                transactions = dayTxs
            )
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Flujo específico para los datos del día seleccionado
    val selectedDayData: StateFlow<DayCalendarData?> = combine(
        selectedDate,
        calendarDaysData
    ) { date, gridData ->
        gridData.find { it.date == date }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), null)

    fun selectMonth(month: YearMonth) {
        _currentMonth.value = month
    }

    fun selectDate(date: LocalDate) {
        _selectedDate.value = date
    }

    fun toggleSubscriptions() {
        _showSubscriptions.value = !_showSubscriptions.value
    }

    fun toggleDebts() {
        _showDebts.value = !_showDebts.value
    }

    private fun getCalendarGrid(yearMonth: YearMonth): List<LocalDate> {
        val firstOfMonth = yearMonth.atDay(1)
        val dayOfWeek = firstOfMonth.dayOfWeek.value // 1 = Lunes, 7 = Domingo
        val prefixDays = dayOfWeek - 1 // Desfase para que empiece el Lunes
        val startGridDate = firstOfMonth.minusDays(prefixDays.toLong())

        return List(42) { index ->
            startGridDate.plusDays(index.toLong())
        }
    }
}
