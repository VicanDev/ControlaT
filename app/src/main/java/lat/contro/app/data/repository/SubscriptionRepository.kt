package lat.contro.app.data.repository

import android.content.Context
import dagger.hilt.android.qualifiers.ApplicationContext
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.postgrest.postgrest
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.SubscriptionDao
import lat.contro.app.data.local.entity.SubscriptionEntity
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.UserProfile
import lat.contro.app.domain.model.getEffectivePlanTier
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import javax.inject.Inject
import javax.inject.Singleton

sealed class PlanTier(val id: String, val displayName: String) {
    object Basic : PlanTier("basic", "Básico 🟢")
    object Pro : PlanTier("pro", "Pro ⚡")
    object ControlaTodo : PlanTier("controlatodo", "ControlaTodo 🚀")

    companion object {
        fun fromString(value: String?): PlanTier {
            return when (value?.lowercase()?.trim()) {
                "controlatodo" -> ControlaTodo
                "pro" -> Pro
                else -> Basic
            }
        }
    }
}

/**
 * Repositorio de Suscripciones en Android Nativo.
 * Administra el estado del plan activo (Básico, Pro, ControlaTodo)
 * y las suscripciones recurrentes del usuario.
 */
@Singleton
class SubscriptionRepository @Inject constructor(
    private val subscriptionDao: SubscriptionDao,
    private val categoryDao: CategoryDao,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val profileRepository: ProfileRepository
) {
    private val _currentPlan = MutableStateFlow<PlanTier>(PlanTier.Basic)
    val currentPlan: StateFlow<PlanTier> = _currentPlan.asStateFlow()

    suspend fun syncSubscriptionState(userId: String) {
        try {
            val profile = profileRepository.getProfile(userId)
            val effectiveTierStr = profile?.getEffectivePlanTier() ?: "basic"
            _currentPlan.value = PlanTier.fromString(effectiveTierStr)
        } catch (e: Exception) {
            _currentPlan.value = PlanTier.Basic
        }
    }

    fun hasUnlimitedTransactions(): Boolean {
        return _currentPlan.value != PlanTier.Basic
    }

    fun hasAutoPaymentDetection(): Boolean {
        return _currentPlan.value != PlanTier.Basic
    }

    fun hasWhatsAppRegister(): Boolean {
        return _currentPlan.value == PlanTier.ControlaTodo
    }

    fun hasJointAccount(): Boolean {
        return _currentPlan.value == PlanTier.ControlaTodo
    }

    // --- Métodos de Suscripciones Recurrentes ---

    fun getAllSubscriptionsFlow(): Flow<List<Subscription>> {
        return subscriptionDao.getAllSubscriptionsFlow().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    suspend fun getAllSubscriptionsOnce(): List<Subscription> {
        return subscriptionDao.getAllSubscriptionsOnce().map { it.toDomainModel() }
    }

    suspend fun fetchAndCacheRemoteSubscriptions(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)

            val remoteSubs = SupabaseClient.client.postgrest["subscriptions"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }
                .decodeList<Subscription>()

            // Si es usuario soltero/sin pareja, normalizar en local a personal
            val normalizedSubs = if (partnerId == null) {
                remoteSubs.map { if (it.world.equals("joint", ignoreCase = true)) it.copy(world = "personal") else it }
            } else {
                remoteSubs
            }

            subscriptionDao.clearAll()
            if (normalizedSubs.isNotEmpty()) {
                subscriptionDao.insertSubscriptions(normalizedSubs.map { it.toEntity() })
            }
            android.util.Log.d("ControlaT_Subs", "📥 [FETCH OK] Sincronizadas ${normalizedSubs.size} suscripciones remotas en local.")

            // Auto-sanar en Supabase si quedaron como joint
            if (partnerId == null && remoteSubs.any { it.world.equals("joint", ignoreCase = true) }) {
                try {
                    SupabaseClient.client.postgrest["subscriptions"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
        } catch (e: Exception) {
            android.util.Log.e("ControlaT_Subs", "Error fetching remote subscriptions: ${e.message}", e)
            e.printStackTrace()
        }
    }

@Serializable
private data class SubscriptionUpdateDto(
    val description: String,
    val amount: Double,
    @SerialName("billing_day") val billingDay: Int,
    @SerialName("billing_month") val billingMonth: Int? = null,
    val frequency: String,
    val active: Boolean,
    val currency: String,
    @SerialName("category_id") val categoryId: String? = null,
    val world: String,
    @SerialName("last_payment_date") val lastPaymentDate: String? = null,
    @SerialName("next_payment_date") val nextPaymentDate: String? = null
)

@Serializable
private data class SubscriptionInsertDto(
    val id: String,
    @SerialName("user_id") val userId: String,
    val description: String,
    val amount: Double,
    @SerialName("billing_day") val billingDay: Int,
    @SerialName("billing_month") val billingMonth: Int? = null,
    val frequency: String,
    val active: Boolean,
    val currency: String,
    @SerialName("category_id") val categoryId: String? = null,
    val world: String,
    @SerialName("created_at") val createdAt: String? = null,
    @SerialName("last_payment_date") val lastPaymentDate: String? = null,
    @SerialName("next_payment_date") val nextPaymentDate: String? = null
)

    suspend fun upsertSubscription(sub: Subscription, isEdit: Boolean = false) {
        // 1. Guardar primero en Room para offline y reactividad instantánea
        subscriptionDao.insertSubscriptions(listOf(sub.toEntity()))

        // 2. Persistir en Supabase con DTO fuertemente tipado (@Serializable)
        try {
            if (isEdit) {
                val updatePayload = SubscriptionUpdateDto(
                    description = sub.description,
                    amount = sub.amount,
                    billingDay = sub.billingDay,
                    billingMonth = sub.billingMonth,
                    frequency = sub.frequency,
                    active = sub.active,
                    currency = sub.currency,
                    categoryId = sub.categoryId,
                    world = sub.world,
                    lastPaymentDate = sub.lastPaymentDate,
                    nextPaymentDate = sub.nextPaymentDate
                )
                SupabaseClient.client.postgrest["subscriptions"].update(updatePayload) {
                    filter {
                        eq("id", sub.id)
                    }
                }
                android.util.Log.d("ControlaT_Subs", "✅ [UPDATE OK] Suscripción '${sub.description}' (${sub.id}) actualizada en Supabase. CategoriaId: ${sub.categoryId}, Frecuencia: ${sub.frequency}, Monto: ${sub.amount} ${sub.currency}")
            } else {
                val insertPayload = SubscriptionInsertDto(
                    id = sub.id,
                    userId = sub.userId,
                    description = sub.description,
                    amount = sub.amount,
                    billingDay = sub.billingDay,
                    billingMonth = sub.billingMonth,
                    frequency = sub.frequency,
                    active = sub.active,
                    currency = sub.currency,
                    categoryId = sub.categoryId,
                    world = sub.world,
                    createdAt = sub.createdAt,
                    lastPaymentDate = sub.lastPaymentDate,
                    nextPaymentDate = sub.nextPaymentDate
                )
                SupabaseClient.client.postgrest["subscriptions"].insert(insertPayload)
                android.util.Log.d("ControlaT_Subs", "✅ [INSERT OK] Suscripción '${sub.description}' (${sub.id}) creada en Supabase. CategoriaId: ${sub.categoryId}, Frecuencia: ${sub.frequency}, Monto: ${sub.amount} ${sub.currency}")
            }
        } catch (e: Exception) {
            android.util.Log.e("ControlaT_Subs", "❌ [ERROR] Falló guardado en Supabase para '${sub.description}': ${e.message}", e)
            throw e
        }
    }

    suspend fun deleteSubscription(subId: String) {
        subscriptionDao.deleteSubscriptionById(subId)
        try {
            SupabaseClient.client.postgrest["subscriptions"].delete {
                filter {
                    eq("id", subId)
                }
            }
        } catch (e: Exception) {
            android.util.Log.e("ControlaT_Subs", "Error deleting subscription from Supabase: ${e.message}", e)
            throw e
        }
    }

    suspend fun paySubscription(sub: Subscription, accountId: String, amount: Double, dateStr: String) {
        val updatedSub = sub.copy(lastPaymentDate = dateStr)
        upsertSubscription(updatedSub, isEdit = true)
    }

    suspend fun syncPendingSubscriptions() {
        try {
            val unsynced = subscriptionDao.getUnsyncedSubscriptions()
            for (entity in unsynced) {
                try {
                    upsertSubscription(entity.toDomainModel(), isEdit = true)
                    subscriptionDao.updateSubscription(entity.copy(isSynced = true))
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    fun convertAmount(amount: Double, fromCurrency: String, toCurrency: String): Double {
        if (fromCurrency == toCurrency) return amount
        val penRate = when (fromCurrency) {
            "USD" -> 3.75
            "EUR" -> 4.05
            "CLP" -> 0.004
            "MXN" -> 0.22
            else -> 1.0
        }
        val targetRate = when (toCurrency) {
            "USD" -> 3.75
            "EUR" -> 4.05
            "CLP" -> 0.004
            "MXN" -> 0.22
            else -> 1.0
        }
        val amountInPen = amount * penRate
        return amountInPen / targetRate
    }
}
