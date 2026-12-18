package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.EventDao
import lat.contro.app.data.local.dao.TransactionDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Event
import java.util.UUID

class EventRepository(
    private val eventDao: EventDao,
    private val transactionDao: TransactionDao
) {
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

    fun convertAmount(amount: Double, fromCurrency: String, toCurrency: String): Double {
        if (fromCurrency.uppercase() == toCurrency.uppercase()) return amount
        val rateFrom = DEFAULT_RATES[fromCurrency.uppercase()] ?: 1.0
        val rateTo = DEFAULT_RATES[toCurrency.uppercase()] ?: 1.0
        val amountInUSD = amount * rateFrom
        val result = amountInUSD / rateTo
        return Math.round(result * 100.0) / 100.0
    }

    fun getAllEventsFlow(): Flow<List<Event>> {
        return eventDao.getAllEventsFlow().map { list ->
            list.map { it.toDomainModel() }
        }
    }

    suspend fun getEventById(id: String): Event? {
        return eventDao.getEventById(id)?.toDomainModel()
    }

    suspend fun upsertEvent(event: Event) {
        val entity = event.toEntity(isSynced = false)
        eventDao.insertEvents(listOf(entity))

        try {
            val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: ""
            val finalEvent = if (event.userId.isNotBlank()) event else event.copy(userId = currentUserId)
            SupabaseClient.client.postgrest["events"].upsert(finalEvent)
            eventDao.insertEvents(listOf(finalEvent.toEntity(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun deleteEvent(eventId: String) {
        // Desvincular transacciones asociadas localmente
        transactionDao.dissociateTransactionsFromEvent(eventId)
        eventDao.deleteEventById(eventId)

        try {
            // Borrar de Supabase
            SupabaseClient.client.postgrest["events"].delete {
                filter { eq("id", eventId) }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun syncEvents(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)
            val remoteEvents = SupabaseClient.client.postgrest["events"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }
                .decodeList<Event>()

            // 🛡️ Si es soltero/individual (partnerId == null), normalizamos cualquier evento a "personal"
            val normalizedEvents = if (partnerId == null) {
                remoteEvents.map { if (it.world.equals("joint", ignoreCase = true)) it.copy(world = "personal") else it }
            } else {
                remoteEvents
            }

            eventDao.clearAll()
            eventDao.insertEvents(normalizedEvents.map { it.toEntity(isSynced = true) })

            // 🛡️ Auto-sanación en background: Si el usuario es soltero y tenía eventos marcados como joint en Supabase
            if (partnerId == null && remoteEvents.any { it.world.equals("joint", ignoreCase = true) }) {
                try {
                    SupabaseClient.client.postgrest["events"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                } catch (syncErr: Exception) {
                    syncErr.printStackTrace()
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
