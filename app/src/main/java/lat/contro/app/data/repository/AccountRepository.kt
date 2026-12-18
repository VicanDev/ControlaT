package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.AccountDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Account

import io.github.jan.supabase.postgrest.query.Columns
import kotlinx.serialization.json.JsonObject

class AccountRepository(
    private val accountDao: AccountDao,
    private val jointAccountRepository: JointAccountRepository
) {
    fun getActiveAccounts(): Flow<List<Account>> {
        return accountDao.getActiveAccounts().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    fun getAllAccounts(): Flow<List<Account>> {
        return accountDao.getAllAccounts().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    // 1b. Snapshot único para agentes (sin Flow)
    suspend fun getAllAccountsOnce(): List<Account> =
        accountDao.getAllAccountsOnce().map { it.toDomainModel() }

    // 2. Agregar cuenta local y sincronizar
    suspend fun addAccount(account: Account) {
        if (account.isDefault == true) {
            accountDao.clearAllDefaults()
        }
        val localEntity = account.copy(isSynced = false).toEntity()
        accountDao.insertAccounts(listOf(localEntity))

        try {
            if (account.isDefault == true) {
                SupabaseClient.client.postgrest["accounts"].update(
                    mapOf("is_default" to false)
                ) {
                    filter { eq("user_id", account.userId) }
                }
            }
            SupabaseClient.client.postgrest["accounts"].insert(account)
            accountDao.insertAccounts(listOf(localEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun updateAccount(account: Account) {
        if (account.isDefault == true) {
            accountDao.clearAllDefaults()
        }
        val localEntity = account.copy(isSynced = false).toEntity()
        accountDao.insertAccounts(listOf(localEntity))

        try {
            if (account.isDefault == true) {
                SupabaseClient.client.postgrest["accounts"].update(
                    mapOf("is_default" to false)
                ) {
                    filter { eq("user_id", account.userId) }
                }
            }
            SupabaseClient.client.postgrest["accounts"].update(account) {
                filter { eq("id", account.id) }
            }
            accountDao.insertAccounts(listOf(localEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun deleteAccount(accountId: String) {
        try {
            SupabaseClient.client.postgrest["accounts"].delete {
                filter { eq("id", accountId) }
            }
            accountDao.deleteAccountById(accountId)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 3. Descargar cuentas remotas desde Supabase y guardar en caché local
    suspend fun fetchAndCacheRemoteAccounts() {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                ?: return

            val partnerId = jointAccountRepository.getPartnerInfo(userId)?.id
            val userIds = if (partnerId != null) listOf(userId, partnerId) else listOf(userId)

            val remoteAccounts = SupabaseClient.client.postgrest["accounts"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }.decodeList<Account>()

            val normalizedAccounts = remoteAccounts.map { acc ->
                if (acc.isShared != true && acc.world == lat.contro.app.domain.model.WorldType.JOINT) {
                    acc.copy(world = lat.contro.app.domain.model.WorldType.PERSONAL)
                } else {
                    acc
                }
            }

            val entities = normalizedAccounts.map { it.toEntity().copy(isSynced = true) }
            accountDao.clearAll()
            if (entities.isNotEmpty()) {
                accountDao.insertAccounts(entities)
            }

            // Auto-heal en Supabase si quedaron cuentas personales marcadas erróneamente como world = 'joint'
            try {
                SupabaseClient.client.postgrest["accounts"].update(
                    mapOf("world" to "personal")
                ) {
                    filter {
                        eq("user_id", userId)
                        eq("world", "joint")
                        eq("is_shared", false)
                    }
                }
            } catch (e: Exception) { }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 4. Actualizar saldo local (Room) ante una nueva transacción (Offline-First)
    suspend fun updateAccountBalance(accountId: String, amountChange: Double) {
        try {
            val localEntity = accountDao.getAccountById(accountId) ?: return
            val updated = localEntity.copy(
                balance = localEntity.balance + amountChange,
                isSynced = false // Marcamos la cuenta como pendiente de subir si correspondiese
            )
            accountDao.insertAccounts(listOf(updated))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 5. Verificar si el usuario tiene alguna cuenta en Supabase
    suspend fun hasAccounts(userId: String): Boolean {
        // Primero verificamos localmente (Room) de forma offline-first
        try {
            val localCount = accountDao.getAccountsCount()
            if (localCount > 0) {
                return true
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }

        // Si no hay locales, verificamos robustamente en Supabase seleccionando solo 'id'
        // para evitar errores si la deserialización del objeto Account completo falla.
        return try {
            val remoteAccounts = SupabaseClient.client.postgrest["accounts"]
                .select(columns = Columns.raw("id")) {
                    filter {
                        eq("user_id", userId)
                    }
                    limit(1)
                }.decodeList<JsonObject>()
            remoteAccounts.isNotEmpty()
        } catch (e: Exception) {
            e.printStackTrace()
            false
        }
    }

    suspend fun clearAllLocalAccounts() {
        try {
            accountDao.clearAll()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun getAccountById(accountId: String): Account? {
        return try {
            accountDao.getAccountById(accountId)?.toDomainModel()
        } catch (e: Exception) {
            e.printStackTrace()
            null
        }
    }

    suspend fun convertToPersonal(accountId: String) {
        try {
            val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val localAccount = accountDao.getAccountById(accountId)?.toDomainModel() ?: return

            // 1. Actualizar cuenta a Personal y desmarcar compartida
            val updatedAccount = localAccount.copy(
                world = lat.contro.app.domain.model.WorldType.PERSONAL,
                isShared = false
            )
            updateAccount(updatedAccount)

            // 2. Actualizar transacciones asociadas en Supabase
            try {
                SupabaseClient.client.postgrest["transactions"].update(
                    mapOf("world" to "personal")
                ) {
                    filter {
                        eq("account_id", accountId)
                        eq("user_id", currentUserId)
                    }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun setDefaultAccount(accountId: String) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return

            // 1. En Room: Limpiar defaults y activar el nuevo inmediatamente (Offline-First)
            accountDao.clearAllDefaults()
            accountDao.setDefaultAccount(accountId)

            // 2. En Supabase: Sincronizar en ambas tablas/campos
            try {
                // Quitar default a todas las cuentas del usuario
                SupabaseClient.client.postgrest["accounts"].update(
                    mapOf("is_default" to false)
                ) {
                    filter {
                        eq("user_id", userId)
                    }
                }
                // Establecer la nueva cuenta como predeterminada
                SupabaseClient.client.postgrest["accounts"].update(
                    mapOf("is_default" to true)
                ) {
                    filter {
                        eq("id", accountId)
                    }
                }
            } catch (remoteErr: Exception) {
                remoteErr.printStackTrace()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
