package lat.contro.app.ui.events

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import android.content.Context
import lat.contro.app.data.remote.SupabaseClient
import io.github.jan.supabase.auth.auth
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.EventRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.data.repository.GamificationRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.ProfileRepository
import lat.contro.app.ui.dashboard.PartnerState
import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Event
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import javax.inject.Inject

data class EventWithStats(
    val event: Event,
    val totalSpent: Double,
    val totalIncome: Double
)

@HiltViewModel
class EventsViewModel @Inject constructor(
    private val accountRepository: AccountRepository,
    private val eventRepository: EventRepository,
    private val transactionRepository: TransactionRepository,
    private val gamificationRepository: GamificationRepository,
    private val profileRepository: ProfileRepository,
    private val jointAccountRepository: JointAccountRepository
) : ViewModel() {

    private val _partnerState = MutableStateFlow(PartnerState())
    val partnerState: StateFlow<PartnerState> = _partnerState.asStateFlow()

    private val _identityFilter = MutableStateFlow("all")
    val identityFilter: StateFlow<String> = _identityFilter.asStateFlow()

    // Flujo reactivo de cuentas
    val accounts: StateFlow<List<Account>> = accountRepository.getActiveAccounts()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Flujo reactivo de transacciones
    val transactions: StateFlow<List<Transaction>> = transactionRepository.getAllTransactions()
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000),
            initialValue = emptyList()
        )

    // Flujo reactivo de eventos con sus estadísticas calculadas
    val eventsWithStats: StateFlow<List<EventWithStats>> = combine(
        eventRepository.getAllEventsFlow(),
        transactionRepository.getAllTransactions(),
        _partnerState,
        _identityFilter
    ) { events, transactions, partnerState, identity ->
        val currentUserId = partnerState.userId
        val partnerId = partnerState.partnerId

        val filtered = events.filter { event ->
            if (partnerId == null) {
                // Modo individual
                true
            } else {
                // Modo mancomunado
                when (identity) {
                    "mine" -> (event.userId == currentUserId || event.userId.isBlank()) && !event.world.equals("joint", ignoreCase = true)
                    "partner" -> event.userId == partnerId && !event.world.equals("joint", ignoreCase = true)
                    "joint" -> event.world.equals("joint", ignoreCase = true)
                    else -> true // "all"
                }
            }
        }

        filtered.map { event ->
            val eventTx = transactions.filter { it.eventId == event.id }
            val totalSpent = eventTx.filter { it.type == TransactionType.EXPENSE }.sumOf { tx ->
                eventRepository.convertAmount(tx.amount.toDouble(), tx.currency ?: "PEN", event.currency)
            }
            val totalIncome = eventTx.filter { it.type == TransactionType.INCOME }.sumOf { tx ->
                eventRepository.convertAmount(tx.amount.toDouble(), tx.currency ?: "PEN", event.currency)
            }
            EventWithStats(event, totalSpent, totalIncome)
        }
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = emptyList()
    )

    init {
        visitEventsModule()
        loadPartnerState()
    }

    fun loadPartnerState() {
        viewModelScope.launch {
            val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
            try {
                val userProfile = profileRepository.getProfile(currentUserId)
                val myName = userProfile?.fullName?.split(" ")?.firstOrNull() ?: "Tú"
                val partnerInfo = jointAccountRepository.getPartnerInfo(currentUserId)

                _partnerState.value = PartnerState(
                    userId = currentUserId,
                    userName = myName,
                    partnerId = partnerInfo?.id,
                    partnerName = partnerInfo?.name
                )
                eventRepository.syncEvents(partnerInfo?.id)
            } catch (e: Exception) {
                _partnerState.value = PartnerState(userId = currentUserId)
                eventRepository.syncEvents(null)
            }
        }
    }

    fun setIdentityFilter(newFilter: String) {
        _identityFilter.value = newFilter
    }

    fun visitEventsModule() {
        viewModelScope.launch {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
            if (userId.isNotBlank()) {
                gamificationRepository.checkMission(userId, "VISIT_EVENTS")
            }
        }
    }

    fun createEvent(
        name: String,
        icon: String?,
        budget: Double?,
        currency: String,
        startDate: String?,
        endDate: String?,
        world: String = "personal"
    ) {
        viewModelScope.launch {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
            val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
            val nowString = isoFormat.format(Date())
            val eventWorld = if (_partnerState.value.partnerId == null) "personal" else world

            val event = Event(
                id = UUID.randomUUID().toString(),
                userId = userId,
                name = name,
                icon = icon,
                budget = budget,
                currency = currency,
                startDate = startDate,
                endDate = endDate,
                status = "active",
                createdAt = nowString,
                world = eventWorld
            )
            eventRepository.upsertEvent(event)
        }
    }

    fun updateEvent(event: Event) {
        viewModelScope.launch {
            eventRepository.upsertEvent(event)
        }
    }

    fun toggleEventWorld(eventId: String, newWorld: String) {
        viewModelScope.launch {
            val current = eventRepository.getEventById(eventId) ?: return@launch
            val updated = current.copy(world = newWorld)
            eventRepository.upsertEvent(updated)
        }
    }

    fun deleteEvent(eventId: String) {
        viewModelScope.launch {
            eventRepository.deleteEvent(eventId)
        }
    }

    fun exportEventToExcel(context: Context, eventId: String) {
        val item = eventsWithStats.value.find { it.event.id == eventId } ?: return
        val event = item.event
        val txs = transactions.value.filter { it.eventId == eventId }

        val uri = lat.contro.app.util.ExportHelper.generateContextualExcel(
            context = context,
            title = "Reporte de Proyecto/Evento",
            subtitle = event.name,
            transactions = txs,
            totalIncome = item.totalIncome,
            totalExpense = item.totalSpent,
            currency = event.currency,
            fileName = "Proyecto_${event.name.replace(" ", "_")}"
        )

        if (uri != null) {
            lat.contro.app.util.ExportHelper.shareFile(context, uri, "application/vnd.ms-excel")
        }
    }
}
