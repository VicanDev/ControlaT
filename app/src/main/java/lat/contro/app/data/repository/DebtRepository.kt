package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.DebtDao
import lat.contro.app.data.local.dao.DebtPaymentDao
import lat.contro.app.data.local.entity.CategoryEntity
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtPayment
import lat.contro.app.domain.model.DebtStatus
import lat.contro.app.domain.model.DebtType
import lat.contro.app.domain.model.InterestType
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.WorldType
import java.time.LocalDate
import java.util.UUID

class DebtRepository(
    private val debtDao: DebtDao,
    private val debtPaymentDao: DebtPaymentDao,
    private val categoryDao: CategoryDao,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository
) {
    // 1. Obtener todas las deudas activas/completadas desde caché local
    fun getAllDebts(): Flow<List<Debt>> {
        return debtDao.getAllDebts().map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    // 1b. Snapshot único para agentes
    suspend fun getAllDebtsOnce(): List<Debt> =
        debtDao.getAllDebtsOnce().map { it.toDomainModel() }

    // 2. Obtener historial de abonos para una deuda específica
    fun getPaymentHistory(debtId: String): Flow<List<DebtPayment>> {
        return debtPaymentDao.getPaymentsForDebt(debtId).map { entities ->
            entities.map { it.toDomainModel() }
        }
    }

    // 3. Crear deuda (Offline-first + Transacción Automática)
    suspend fun addDebt(debt: Debt, autoCreateTransaction: Boolean) {
        var linkedTxId: String? = null

        // Si se requiere transacción automática, la creamos primero
        if (autoCreateTransaction && debt.accountId != null) {
            val categoryId = getOrCreateLoansCategory(debt.userId)

            // Si es cobrable (receivable = presté plata) -> gasto (sale plata de mi cuenta)
            // Si es por pagar (payable = me prestaron plata) -> ingreso (entra plata a mi cuenta)
            val txType = if (debt.type == DebtType.RECEIVABLE) TransactionType.EXPENSE else TransactionType.INCOME
            val txDesc = debt.purpose ?: if (debt.type == DebtType.RECEIVABLE) "Préstamo a ${debt.person}" else "Préstamo de ${debt.person}"

            val newTx = Transaction(
                id = UUID.randomUUID().toString(),
                createdAt = debt.createdAt,
                description = txDesc,
                amount = debt.totalAmount,
                date = debt.startDate ?: LocalDate.now().toString(),
                type = txType,
                categoryId = categoryId,
                userId = debt.userId,
                accountId = debt.accountId,
                currency = debt.currency ?: "PEN",
                exchangeRate = debt.exchangeRate ?: 1.0,
                world = debt.world
            )

            // Insertamos la transacción (offline-first)
            // (Nota: transactionRepository.addTransaction ya actualiza el saldo de la cuenta atómicamente en Room)
            transactionRepository.addTransaction(newTx)
            linkedTxId = newTx.id
        }

        // Preparamos la deuda final
        val finalDebt = if (linkedTxId != null) debt.copy(linkedTransactionId = linkedTxId) else debt
        val localEntity = finalDebt.copy(isSynced = false).toEntity()

        // Guardamos localmente
        debtDao.insertDebts(listOf(localEntity))

        // Subida remota
        try {
            SupabaseClient.client.postgrest["debts"].insert(finalDebt)
            debtDao.insertDebts(listOf(finalDebt.copy(isSynced = true).toEntity()))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 3b. Actualizar Deuda (Offline-first + Supabase)
    suspend fun updateDebt(updatedDebt: Debt) {
        val localEntity = updatedDebt.copy(isSynced = false).toEntity()
        debtDao.insertDebts(listOf(localEntity))

        try {
            SupabaseClient.client.postgrest["debts"].update(updatedDebt) {
                filter {
                    eq("id", updatedDebt.id)
                }
            }
            debtDao.insertDebts(listOf(updatedDebt.copy(isSynced = true).toEntity()))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 4. Registrar Abono / Pago de Deuda
    suspend fun recordPayment(
        payment: DebtPayment,
        accountId: String?
    ) {
        // Guardamos abono en local marcado como pendiente de sincronización
        debtPaymentDao.insertPayments(listOf(payment.copy(isSynced = false).toEntity()))

        // Obtenemos la deuda afectada
        val debtEntity = debtDao.getDebtById(payment.debtId) ?: return
        val currentDebt = debtEntity.toDomainModel()

        // Calculamos nuevo saldo amortizado
        val newPaidAmount = currentDebt.paidAmount + payment.amount
        val isPaid = newPaidAmount >= currentDebt.totalAmount
        val newStatus = if (isPaid) DebtStatus.PAID else DebtStatus.ACTIVE
        val paidAt = if (isPaid) LocalDate.now().toString() else null

        // Crear transacción asociada al abono si se especificó cuenta
        var linkedTxId: String? = null
        if (accountId != null) {
            val categoryId = getOrCreateLoansCategory(currentDebt.userId)

            // Si la deuda original es por cobrar (receivable) -> me están devolviendo plata = INGRESO
            // Si la deuda original es por pagar (payable) -> estoy pagando de vuelta = GASTO
            val txType = if (currentDebt.type == DebtType.RECEIVABLE) TransactionType.INCOME else TransactionType.EXPENSE
            val txDesc = if (currentDebt.type == DebtType.RECEIVABLE) "Pago de ${currentDebt.person} (Préstamo)" else "Pago a ${currentDebt.person} (Deuda)"

            val newTx = Transaction(
                id = UUID.randomUUID().toString(),
                createdAt = payment.createdAt,
                description = txDesc,
                amount = payment.amount,
                date = payment.paymentDate,
                type = txType,
                categoryId = categoryId,
                userId = currentDebt.userId,
                accountId = accountId,
                currency = currentDebt.currency ?: "PEN",
                exchangeRate = currentDebt.exchangeRate ?: 1.0,
                world = currentDebt.world
            )

            // Agregamos la transacción
            // (Nota: transactionRepository.addTransaction ya actualiza el saldo de la cuenta atómicamente en Room)
            transactionRepository.addTransaction(newTx)
            linkedTxId = newTx.id
        }

        // Actualizamos la deuda localmente
        val updatedDebt = currentDebt.copy(
            paidAmount = newPaidAmount,
            status = newStatus,
            paidAt = paidAt
        )
        debtDao.insertDebts(listOf(updatedDebt.copy(isSynced = false).toEntity()))

        // Actualizamos el abono con el ID de transacción vinculada si existe
        val finalPayment = if (linkedTxId != null) payment.copy(linkedTransactionId = linkedTxId) else payment
        debtPaymentDao.insertPayments(listOf(finalPayment.copy(isSynced = false).toEntity()))

        // Sincronización en red (Supabase)
        try {
            // Insertar abono
            SupabaseClient.client.postgrest["debt_payments"].insert(finalPayment)
            debtPaymentDao.insertPayments(listOf(finalPayment.copy(isSynced = true).toEntity()))

            // Actualizar deuda
            SupabaseClient.client.postgrest["debts"].update(updatedDebt) {
                filter {
                    eq("id", currentDebt.id)
                }
            }
            debtDao.insertDebts(listOf(updatedDebt.copy(isSynced = true).toEntity()))
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 5. Eliminar Deuda (local y remota)
    suspend fun deleteDebt(debt: Debt, deleteTransactions: Boolean) {
        // Eliminar de Room
        debtDao.deleteDebtById(debt.id)
        debtPaymentDao.deletePaymentsForDebt(debt.id)

        // Si se solicita, borrar las transacciones vinculadas
        if (deleteTransactions) {
            // Transacción principal de creación
            debt.linkedTransactionId?.let { txId ->
                try {
                    SupabaseClient.client.postgrest["transactions"].delete {
                        filter { eq("id", txId) }
                    }
                } catch (e: Exception) { e.printStackTrace() }
            }
        }

        // Eliminar en Supabase
        try {
            SupabaseClient.client.postgrest["debts"].delete {
                filter {
                    eq("id", debt.id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 6. Descargar y cachear deudas y abonos remotos
    suspend fun fetchAndCacheRemoteDebts(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)

            if (lat.contro.app.BuildConfig.DEBUG) {
                android.util.Log.d("DEBTS_SYNC", "=== INICIO SYNC DEUDAS ===")
                android.util.Log.d("DEBTS_SYNC", "Mi userId: $userId")
                android.util.Log.d("DEBTS_SYNC", "partnerId: $partnerId")
                android.util.Log.d("DEBTS_SYNC", "Filtrando por userIds: $userIds")
            }

            // A. Deudas — descargamos TODO lo de la familia
            val remoteDebts = SupabaseClient.client.postgrest["debts"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }.decodeList<Debt>()

            // 🔊 LOG DIAGNÓSTICO: Desglose por user_id y world
            if (lat.contro.app.BuildConfig.DEBUG) {
                android.util.Log.d("DEBTS_SYNC", "Total deudas descargadas de Supabase: ${remoteDebts.size}")
                val myDebts = remoteDebts.filter { it.userId == userId }
                val partnerDebts = remoteDebts.filter { it.userId != userId }
                android.util.Log.d("DEBTS_SYNC", "  → Mis deudas (userId=$userId): ${myDebts.size}")
                android.util.Log.d("DEBTS_SYNC", "  → Deudas del partner (userId=$partnerId): ${partnerDebts.size}")
                myDebts.forEachIndexed { i, d ->
                    android.util.Log.d("DEBTS_SYNC", "  [MÍA #$i] id=${d.id}, person=${d.person}, world=${d.world}, status=${d.status}, type=${d.type}")
                }
                partnerDebts.forEachIndexed { i, d ->
                    android.util.Log.d("DEBTS_SYNC", "  [PARTNER #$i] id=${d.id}, person=${d.person}, world=${d.world}, status=${d.status}, type=${d.type}")
                }
                android.util.Log.d("DEBTS_SYNC", "=== FIN DIAGNÓSTICO. Guardando ${remoteDebts.size} deudas en Room ===")
            }

            // Normalizar deudas: Si el usuario no tiene pareja activa, todas sus deudas son PERSONALES
            val normalizedDebts = if (partnerId == null) {
                remoteDebts.map { if (it.world == WorldType.JOINT) it.copy(world = WorldType.PERSONAL) else it }
            } else {
                remoteDebts
            }

            val debtEntities = normalizedDebts.map { it.toEntity() }
            debtDao.clearAll()
            if (debtEntities.isNotEmpty()) {
                debtDao.insertDebts(debtEntities)
            }

            // Auto-sanar en Supabase si quedaron marcadas como joint
            if (partnerId == null && remoteDebts.any { it.world == WorldType.JOINT }) {
                try {
                    SupabaseClient.client.postgrest["debts"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }

            // B. Abonos
            val debtIds = normalizedDebts.map { it.id }
            if (debtIds.isNotEmpty()) {
                val remotePayments = SupabaseClient.client.postgrest["debt_payments"]
                    .select {
                        filter {
                            isIn("debt_id", debtIds)
                        }
                    }.decodeList<DebtPayment>()

                val paymentEntities = remotePayments.map { it.toEntity() }
                debtPaymentDao.clearAll()
                if (paymentEntities.isNotEmpty()) {
                    debtPaymentDao.insertPayments(paymentEntities)
                }
            }
        } catch (e: Exception) {
            android.util.Log.e("DEBTS_SYNC", "❌ ERROR en fetchAndCacheRemoteDebts: ${e.message}", e)
            e.printStackTrace()
        }
    }

    // Buscar o crear la categoría especial de Préstamos
    private suspend fun getOrCreateLoansCategory(userId: String): String {
        val loansCatName = "Préstamos"
        
        // 1. Buscar local
        val localCat = categoryDao.getCategoryByName(loansCatName)
        if (localCat != null) return localCat.id

        // 2. Si no existe, crear
        val catId = UUID.randomUUID().toString()
        val defaultCat = Category(
            id = catId,
            createdAt = LocalDate.now().toString() + "T12:00:00.000Z",
            name = loansCatName,
            type = TransactionType.EXPENSE,
            color = "#F59E0B",
            icon = "🤝",
            userId = userId
        )

        // Insertar local
        categoryDao.insertCategories(listOf(defaultCat.toEntity()))

        // Subir a Supabase (best-effort)
        try {
            SupabaseClient.client.postgrest["categories"].insert(defaultCat)
        } catch (e: Exception) {
            e.printStackTrace()
        }

        return catId
    }

    // 7. Sincronizar deudas y abonos pendientes de subida (offline-first push)
    suspend fun syncPendingDebts() {
        try {
            val unsyncedDebts = debtDao.getUnsyncedDebts()
            for (debtEntity in unsyncedDebts) {
                val debt = debtEntity.toDomainModel()
                SupabaseClient.client.postgrest["debts"].upsert(debt)
                debtDao.insertDebts(listOf(debtEntity.copy(isSynced = true)))
            }

            val unsyncedPayments = debtPaymentDao.getUnsyncedPayments()
            for (paymentEntity in unsyncedPayments) {
                val payment = paymentEntity.toDomainModel()
                SupabaseClient.client.postgrest["debt_payments"].upsert(payment)
                debtPaymentDao.insertPayments(listOf(paymentEntity.copy(isSynced = true)))
            }
        } catch (e: Exception) {
            android.util.Log.e("DEBTS_SYNC", "Error sincronizando deudas pendientes: ${e.message}", e)
        }
    }
}
