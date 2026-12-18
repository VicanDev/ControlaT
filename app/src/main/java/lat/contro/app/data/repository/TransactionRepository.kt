package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.TransactionDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType

import androidx.room.withTransaction
import lat.contro.app.data.local.ControlaTDatabase

class TransactionRepository(
    private val database: ControlaTDatabase,
    private val accountRepository: AccountRepository,
    private val jointAccountRepository: JointAccountRepository
) {
    private val transactionDao = database.transactionDao()
    // 1. Lectura siempre desde caché local (Offline-first, 0 lag, Capa 3 Anti-duplicado)
    fun getAllTransactions(): Flow<List<Transaction>> {
        return transactionDao.getAllTransactions().map { entities ->
            entities.map { it.toDomainModel() }.distinctBy { it.id }.filter { it.mirrorOf == null }
        }
    }

    // 1b. Snapshot único para agentes
    suspend fun getAllTransactionsOnce(): List<Transaction> =
        transactionDao.getAllTransactionsOnce().map { it.toDomainModel() }.distinctBy { it.id }.filter { it.mirrorOf == null }

    suspend fun getTransactionById(id: String): Transaction? =
        transactionDao.getTransactionById(id)?.toDomainModel()

    suspend fun countTransactionsByAccount(accountId: String): Int =
        transactionDao.countTransactionsByAccount(accountId)

    suspend fun countMonthlyTransactions(userId: String, yearMonth: String): Int {
        val startDate = "$yearMonth-01"
        val endDate = "$yearMonth-31"
        return transactionDao.countMonthlyTransactions(userId, startDate, endDate)
    }

    // 2. Inserción local atómica primero, luego intento de sincronización en background
    suspend fun addTransaction(transaction: Transaction) {
        val localEntity = transaction.copy(isSynced = false).toEntity()

        // Operación Atómica en SQLite (Room)
        database.withTransaction {
            transactionDao.insertTransaction(localEntity)
            
            // Actualizar saldo de cuenta de forma atómica en el Ledger
            transaction.accountId?.let { accountId ->
                val accountEntity = database.accountDao().getAccountById(accountId)
                if (accountEntity != null) {
                    val effectiveAmount = calculateEffectiveAmount(transaction, accountEntity.currency)
                    val isIncome = transaction.type == TransactionType.INCOME
                    val balanceCorrection = if (isIncome) effectiveAmount else -effectiveAmount
                    val updatedAccount = accountEntity.copy(
                        balance = accountEntity.balance + balanceCorrection,
                        isSynced = false
                    )
                    database.accountDao().insertAccounts(listOf(updatedAccount))
                }
            }
        }

        // Intentamos subir a Supabase con upsert para garantizar idempotencia
        try {
            SupabaseClient.client.postgrest["transactions"].upsert(transaction)
            // Si tiene éxito, marcamos como sincronizado
            transactionDao.updateTransaction(localEntity.copy(isSynced = true))
        } catch (e: Exception) {
            android.util.Log.e("TransactionRepo", "Error al subir transacción: ${e.message}", e)
        }
    }

    // 3. Método para ser llamado por WorkManager / SyncManager cuando haya internet
    suspend fun syncPendingTransactions() {
        val pending = transactionDao.getUnsyncedTransactions()
        if (pending.isEmpty()) return

        for (item in pending) {
            try {
                val domain = item.toDomainModel()
                SupabaseClient.client.postgrest["transactions"].upsert(domain)
                transactionDao.updateTransaction(item.copy(isSynced = true))
            } catch (e: Exception) {
                android.util.Log.e("TransactionRepo", "Error al sincronizar transacción pendiente ${item.id}: ${e.message}", e)
            }
        }
    }

    // 4. Descargar datos de Supabase a Room (Ej. al hacer Pull-to-refresh o Login inicial)
    suspend fun fetchAndCacheRemoteTransactions() {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                ?: return // Si no hay usuario logueado, no hacemos nada

            val partnerId = jointAccountRepository.getPartnerInfo(userId)?.id
            val userIds = if (partnerId != null) listOf(userId, partnerId) else listOf(userId)

            val remoteTransactions = SupabaseClient.client.postgrest["transactions"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                        exact("mirror_of", null)
                    }
                }.decodeList<Transaction>()

            val entities = remoteTransactions.distinctBy { it.id }.map { it.toEntity() }
            transactionDao.insertTransactions(entities)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 5. Eliminar transacción (local y remota) revirtiendo el impacto de saldo
    suspend fun deleteTransaction(transaction: Transaction) {
        // Eliminación atómica local
        database.withTransaction {
            transactionDao.deleteTransactionById(transaction.id)

            transaction.accountId?.let { accountId ->
                val accountEntity = database.accountDao().getAccountById(accountId)
                if (accountEntity != null) {
                    val effectiveAmount = calculateEffectiveAmount(transaction, accountEntity.currency)
                    val isIncome = transaction.type == TransactionType.INCOME
                    val balanceCorrection = if (isIncome) -effectiveAmount else effectiveAmount
                    val updatedAccount = accountEntity.copy(
                        balance = accountEntity.balance + balanceCorrection,
                        isSynced = false
                    )
                    database.accountDao().insertAccounts(listOf(updatedAccount))
                }
            }
        }

        // Eliminar de Supabase (best-effort)
        try {
            SupabaseClient.client.postgrest["transactions"].delete {
                filter {
                    eq("id", transaction.id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 6. Actualizar transacción (local y remota)
    suspend fun updateTransaction(oldTransaction: Transaction, newTransaction: Transaction) {
        database.withTransaction {
            // 1. Revertir saldo de la cuenta anterior
            oldTransaction.accountId?.let { accountId ->
                val accountEntity = database.accountDao().getAccountById(accountId)
                if (accountEntity != null) {
                    val oldEffective = calculateEffectiveAmount(oldTransaction, accountEntity.currency)
                    val isIncome = oldTransaction.type == TransactionType.INCOME
                    val balanceCorrection = if (isIncome) -oldEffective else oldEffective
                    val updatedAccount = accountEntity.copy(
                        balance = accountEntity.balance + balanceCorrection,
                        isSynced = false
                    )
                    database.accountDao().insertAccounts(listOf(updatedAccount))
                }
            }

            // 2. Insertar nueva transacción
            val localEntity = newTransaction.copy(isSynced = false).toEntity()
            transactionDao.insertTransaction(localEntity)

            // 3. Aplicar saldo a la nueva cuenta
            newTransaction.accountId?.let { accountId ->
                val accountEntity = database.accountDao().getAccountById(accountId)
                if (accountEntity != null) {
                    val newEffective = calculateEffectiveAmount(newTransaction, accountEntity.currency)
                    val isIncome = newTransaction.type == TransactionType.INCOME
                    val balanceCorrection = if (isIncome) newEffective else -newEffective
                    val updatedAccount = accountEntity.copy(
                        balance = accountEntity.balance + balanceCorrection,
                        isSynced = false
                    )
                    database.accountDao().insertAccounts(listOf(updatedAccount))
                }
            }
        }

        try {
            SupabaseClient.client.postgrest["transactions"].upsert(newTransaction)
            transactionDao.updateTransaction(newTransaction.copy(isSynced = true).toEntity())
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    suspend fun clearAllLocalTransactions() {
        try {
            transactionDao.clearAll()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun calculateEffectiveAmount(transaction: Transaction, accountCurrency: String?): Double {
        return if (!transaction.currency.isNullOrBlank() && !accountCurrency.isNullOrBlank() && !transaction.currency.equals(accountCurrency, ignoreCase = true)) {
            val rate = transaction.exchangeRate ?: 1.0
            transaction.amount * (if (rate > 0.0) rate else 1.0)
        } else {
            transaction.amount
        }
    }
}
