package lat.contro.app.data.sync

import android.util.Log
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import lat.contro.app.BuildConfig
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.BudgetRepository
import lat.contro.app.data.repository.CategoryRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.GoalRepository
import lat.contro.app.data.repository.JointAccountRepository
import lat.contro.app.data.repository.SnapshotRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.TransactionRepository
import io.github.jan.supabase.realtime.channel
import io.github.jan.supabase.realtime.realtime
import io.github.jan.supabase.realtime.postgresChangeFlow
import io.github.jan.supabase.realtime.PostgresAction
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import javax.inject.Inject
import javax.inject.Singleton

sealed interface SyncStatus {
    object Idle : SyncStatus
    object Syncing : SyncStatus
    data class Success(val timestamp: Long = System.currentTimeMillis()) : SyncStatus
    data class Error(val message: String, val timestamp: Long = System.currentTimeMillis()) : SyncStatus
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * CONTROLAT — BANKING-GRADE CENTRAL SYNC MANAGER
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Coordina la sincronización bidireccional entre la base de datos local SQLite (Room)
 * y la nube (Supabase PostgreSQL).
 *
 * Principios:
 * 1. Sube cambios pendientes locales (offline-first).
 * 2. Descarga deltas y estados frescos de todas las entidades en paralelo.
 * 3. Se invoca automáticamente al volver la app al primer plano (Lifecycle ON_RESUME),
 *    en Pull-to-refresh y mediante el WorkManager periódico.
 */
@Singleton
class SyncManager @Inject constructor(
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val debtRepository: DebtRepository,
    private val budgetRepository: BudgetRepository,
    private val goalRepository: GoalRepository,
    private val subscriptionRepository: SubscriptionRepository,
    private val categoryRepository: CategoryRepository,
    private val snapshotRepository: SnapshotRepository,
    private val shoppingRepository: lat.contro.app.data.repository.ShoppingRepository,
    private val eventRepository: lat.contro.app.data.repository.EventRepository,
    private val reminderRepository: lat.contro.app.data.repository.ReminderRepository,
    private val jointAccountRepository: JointAccountRepository
) {
    private val _syncStatus = MutableStateFlow<SyncStatus>(SyncStatus.Idle)
    val syncStatus: StateFlow<SyncStatus> = _syncStatus.asStateFlow()

    private val syncMutex = Mutex()
    private var lastSyncTimestamp: Long = 0L

    // Ventana mínima entre sincronizaciones automáticas para evitar sobrecarga (3 segundos)
    private val MIN_SYNC_INTERVAL_MS = 3_000L

    suspend fun syncAll(force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && (now - lastSyncTimestamp) < MIN_SYNC_INTERVAL_MS) {
            if (BuildConfig.DEBUG) {
                Log.d(TAG, "Sincronización ignorada por throttle (${now - lastSyncTimestamp}ms)")
            }
            return
        }

        syncMutex.withLock {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (userId == null) {
                    if (BuildConfig.DEBUG) {
                        Log.d(TAG, "No hay sesión activa para sincronizar.")
                    }
                    _syncStatus.value = SyncStatus.Idle
                    return
                }

                _syncStatus.value = SyncStatus.Syncing
                if (BuildConfig.DEBUG) {
                    Log.d(TAG, "⚡ Iniciando Sincronización Completa de Grado Bancario...")
                }

                // 1. Subir cambios locales pendientes primero (Push)
                syncPendingData()

                // 2. Obtener información de pareja (si existe)
                val partnerInfo = try {
                    jointAccountRepository.getPartnerInfo(userId)
                } catch (e: Exception) {
                    null
                }
                val partnerId = partnerInfo?.id

                // 3. Descargar datos frescos de Supabase en paralelo (Pull)
                coroutineScope {
                    val tasks = listOf(
                        async { transactionRepository.fetchAndCacheRemoteTransactions() },
                        async { accountRepository.fetchAndCacheRemoteAccounts() },
                        async { debtRepository.fetchAndCacheRemoteDebts(partnerId) },
                        async { budgetRepository.fetchAndCacheRemoteBudgets(partnerId) },
                        async { goalRepository.fetchAndCacheRemoteGoals(partnerId) },
                        async { subscriptionRepository.fetchAndCacheRemoteSubscriptions(partnerId) },
                        async { categoryRepository.fetchAndCacheRemoteCategories(partnerId) },
                        async { shoppingRepository.fetchAndCacheRemoteShopping(partnerId) },
                        async { eventRepository.syncEvents(partnerId) },
                        async { reminderRepository.syncReminders() },
                        async { snapshotRepository.fetchAndCacheRemoteSnapshots() }
                    )
                    tasks.awaitAll()
                }

                lastSyncTimestamp = System.currentTimeMillis()
                _syncStatus.value = SyncStatus.Success(lastSyncTimestamp)

                if (BuildConfig.DEBUG) {
                    Log.d(TAG, "✅ Sincronización Completa exitosa a las $lastSyncTimestamp")
                }
            } catch (e: Exception) {
                val errorMsg = e.message ?: "Error desconocido de sincronización"
                Log.e(TAG, "❌ Error durante la sincronización: $errorMsg", e)
                _syncStatus.value = SyncStatus.Error(errorMsg)
            }
        }
    }

    /**
     * Sube a Supabase todos los registros locales que hayan quedado con isSynced = false
     */
    suspend fun syncPendingData() = coroutineScope {
        try {
            listOf(
                async { transactionRepository.syncPendingTransactions() },
                async { debtRepository.syncPendingDebts() },
                async { budgetRepository.syncPendingBudgets() },
                async { goalRepository.syncPendingGoals() },
                async { subscriptionRepository.syncPendingSubscriptions() }
            ).awaitAll()
        } catch (e: Exception) {
            Log.e(TAG, "Error sincronizando datos pendientes: ${e.message}", e)
        }
    }

    /**
     * Inicia la suscripción a WebSockets de Supabase Realtime en Android.
     * Cualquier cambio emitido desde la Web o la base de datos dispara la sincronización local instantánea.
     */
    fun startRealtimeListener(scope: CoroutineScope) {
        scope.launch {
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return@launch
                val channel = SupabaseClient.client.realtime.channel("android_global_sync_$userId")
                val changes = channel.postgresChangeFlow<PostgresAction>(schema = "public")
                
                channel.subscribe()
                if (BuildConfig.DEBUG) {
                    Log.d(TAG, "⚡ Supabase Realtime WebSocket conectado en Android")
                }

                changes.collect {
                    if (BuildConfig.DEBUG) {
                        Log.d(TAG, "📡 Evento Realtime recibido en Android, actualizando base de datos local...")
                    }
                    syncAll(force = true)
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error en Supabase Realtime listener de Android: ${e.message}", e)
            }
        }
    }

    companion object {
        private const val TAG = "SyncManager"
    }
}
