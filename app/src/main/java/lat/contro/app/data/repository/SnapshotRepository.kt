package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.rpc
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.AccountSnapshotDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.AccountSnapshot
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.time.LocalDate
import java.time.format.DateTimeFormatter

class SnapshotRepository(
    private val accountSnapshotDao: AccountSnapshotDao,
    private val jointAccountRepository: JointAccountRepository
) {
    // 1. Lectura de snapshots locales
    fun getSnapshotsForAccount(accountId: String): Flow<List<AccountSnapshot>> {
        return accountSnapshotDao.getSnapshotsForAccount(accountId).map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    // 2. Descargar snapshots de la nube
    suspend fun fetchAndCacheRemoteSnapshots() {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            
            val partnerId = jointAccountRepository.getPartnerInfo(userId)?.id
            val userIds = if (partnerId != null) listOf(userId, partnerId) else listOf(userId)

            // Primero obtenemos las cuentas del usuario (para filtrar)
            val accounts = SupabaseClient.client.postgrest["accounts"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }.decodeList<lat.contro.app.domain.model.Account>()

            val accountIds = accounts.map { it.id }
            if (accountIds.isEmpty()) return

            val remoteSnapshots = SupabaseClient.client.postgrest["account_snapshots"]
                .select {
                    filter {
                        isIn("account_id", accountIds)
                    }
                }.decodeList<AccountSnapshot>()

            val entities = remoteSnapshots.map { it.toEntity() }
            accountSnapshotDao.clearAll() // Opcional, pero refresca la caché
            if (entities.isNotEmpty()) {
                accountSnapshotDao.insertSnapshots(entities)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 3. Método para invocar la creación de snapshot (Solo Admin)
    suspend fun triggerManualSnapshot(date: LocalDate): Boolean {
        return try {
            val dateStr = date.format(DateTimeFormatter.ISO_LOCAL_DATE)
            SupabaseClient.client.postgrest.rpc(
                "admin_create_monthly_snapshot",
                buildJsonObject {
                    put("p_snapshot_date", dateStr)
                }
            )
            // Después de crearlo, refrescamos la caché local
            fetchAndCacheRemoteSnapshots()
            true
        } catch (e: Exception) {
            e.printStackTrace()
            false
        }
    }

    suspend fun clearAllLocalSnapshots() {
        try {
            accountSnapshotDao.clearAll()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
