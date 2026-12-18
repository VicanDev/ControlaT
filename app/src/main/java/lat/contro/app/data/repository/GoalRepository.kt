package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.GoalDao
import lat.contro.app.data.local.dao.GoalLogDao
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.local.entity.CategoryEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Goal
import lat.contro.app.domain.model.GoalLog
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.WorldType
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.util.Date
import java.util.Locale
import java.util.UUID

class GoalRepository(
    private val goalDao: GoalDao,
    private val goalLogDao: GoalLogDao,
    private val categoryDao: CategoryDao,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository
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

    // 1. Get all local goals
    fun getAllGoalsFlow(): Flow<List<Goal>> {
        return goalDao.getAllGoalsFlow().map { list ->
            list.map { it.toDomainModel() }
        }
    }

    // 1b. Snapshot único para agentes
    suspend fun getAllGoalsOnce(): List<Goal> =
        goalDao.getAllGoalsOnce().map { it.toDomainModel() }

    // 2. Get local logs for a specific goal
    fun getLogsForGoalFlow(goalId: String): Flow<List<GoalLog>> {
        return goalLogDao.getLogsForGoalFlow(goalId).map { list ->
            list.map { it.toDomainModel() }
        }
    }

    // 3. Upsert a goal offline-first
    suspend fun upsertGoal(goal: Goal) {
        android.util.Log.d("CONTOLAT_GOALS", "========== upsertGoal INICIO ==========")
        android.util.Log.d("CONTOLAT_GOALS", "Goal ID: ${goal.id} | Nombre: ${goal.name}")

        val session = SupabaseClient.client.auth.currentSessionOrNull()
        if (session == null) {
            android.util.Log.e("CONTOLAT_GOALS", "❌ ERROR FATAL: No hay sesión activa. El update NO se enviará a Supabase.")
            return
        }
        val currentUserId = session.user?.id ?: run {
            android.util.Log.e("CONTOLAT_GOALS", "❌ ERROR FATAL: user?.id es null aunque hay sesión.")
            return
        }
        android.util.Log.d("CONTOLAT_GOALS", "✅ Sesión OK. currentUserId=$currentUserId")

        val sanitized = goal.copy(
            userId = if (goal.userId.isBlank()) currentUserId else goal.userId,
            deadline = goal.deadline?.trim()?.ifBlank { null },
            autoSaveAccountId = goal.autoSaveAccountId?.trim()?.ifBlank { null },
            autoSaveLastExecuted = goal.autoSaveLastExecuted?.trim()?.ifBlank { null },
            partnerAutoSaveAccountId = goal.partnerAutoSaveAccountId?.trim()?.ifBlank { null },
            partnerAutoSaveLastExecuted = goal.partnerAutoSaveLastExecuted?.trim()?.ifBlank { null }
        )

        val alreadyExists = goalDao.getGoalById(sanitized.id) != null
        android.util.Log.d("CONTOLAT_GOALS", "¿Meta existe en Room local? alreadyExists=$alreadyExists")

        val entity = sanitized.toEntity(isSynced = false)
        goalDao.insertGoals(listOf(entity))
        android.util.Log.d("CONTOLAT_GOALS", "✅ Meta guardada en Room local (isSynced=false)")

        try {
            if (alreadyExists) {
                android.util.Log.d("CONTOLAT_GOALS", "→ Ejecutando UPDATE en Supabase para goal_id=${sanitized.id}")
                val updateBody = buildJsonObject {
                    put("name", sanitized.name)
                    put("target_amount", sanitized.targetAmount)
                    put("current_amount", sanitized.currentAmount)
                    if (sanitized.deadline != null) put("deadline", sanitized.deadline) else put("deadline", null as String?)
                    if (sanitized.emoji != null) put("icon", sanitized.emoji) else put("icon", null as String?)
                    put("currency", sanitized.currency)
                    put("world", sanitized.world)
                    put("is_auto_save", sanitized.isAutoSave)
                    if (sanitized.autoSaveAmount != null) put("auto_save_amount", sanitized.autoSaveAmount) else put("auto_save_amount", null as Double?)
                    if (sanitized.autoSaveFrequency != null) put("auto_save_frequency", sanitized.autoSaveFrequency) else put("auto_save_frequency", null as String?)
                    if (sanitized.autoSaveDay != null) put("auto_save_day", sanitized.autoSaveDay) else put("auto_save_day", null as Int?)
                    if (sanitized.autoSaveAccountId != null) put("auto_save_account_id", sanitized.autoSaveAccountId) else put("auto_save_account_id", null as String?)
                    if (sanitized.autoSaveLastExecuted != null) put("auto_save_last_executed", sanitized.autoSaveLastExecuted) else put("auto_save_last_executed", null as String?)
                    put("partner_is_auto_save", sanitized.partnerIsAutoSave)
                    if (sanitized.partnerAutoSaveAmount != null) put("partner_auto_save_amount", sanitized.partnerAutoSaveAmount) else put("partner_auto_save_amount", null as Double?)
                    if (sanitized.partnerAutoSaveFrequency != null) put("partner_auto_save_frequency", sanitized.partnerAutoSaveFrequency) else put("partner_auto_save_frequency", null as String?)
                    if (sanitized.partnerAutoSaveDay != null) put("partner_auto_save_day", sanitized.partnerAutoSaveDay) else put("partner_auto_save_day", null as Int?)
                    if (sanitized.partnerAutoSaveAccountId != null) put("partner_auto_save_account_id", sanitized.partnerAutoSaveAccountId) else put("partner_auto_save_account_id", null as String?)
                    if (sanitized.partnerAutoSaveLastExecuted != null) put("partner_auto_save_last_executed", sanitized.partnerAutoSaveLastExecuted) else put("partner_auto_save_last_executed", null as String?)
                }
                android.util.Log.d("CONTOLAT_GOALS", "Body JSON enviado: $updateBody")
                SupabaseClient.client.postgrest["goals"].update(updateBody) {
                    filter {
                        eq("id", sanitized.id)
                    }
                }
                android.util.Log.d("CONTOLAT_GOALS", "✅ UPDATE enviado a Supabase sin excepción")
            } else {
                android.util.Log.d("CONTOLAT_GOALS", "→ Ejecutando INSERT en Supabase para goal_id=${sanitized.id}")
                SupabaseClient.client.postgrest["goals"].insert(sanitized)
                android.util.Log.d("CONTOLAT_GOALS", "✅ INSERT enviado a Supabase sin excepción")
            }

            // Mark as synced
            goalDao.insertGoals(listOf(entity.copy(isSynced = true)))
            android.util.Log.d("CONTOLAT_GOALS", "✅ Meta marcada isSynced=true en Room")
            android.util.Log.d("CONTOLAT_GOALS", "========== upsertGoal ÉXITO COMPLETO ==========")
        } catch (e: Exception) {
            android.util.Log.e("CONTOLAT_GOALS", "❌❌❌ EXCEPCIÓN EN upsertGoal ❌❌❌")
            android.util.Log.e("CONTOLAT_GOALS", "Tipo de excepción: ${e::class.java.simpleName}")
            android.util.Log.e("CONTOLAT_GOALS", "Mensaje: ${e.message}")
            android.util.Log.e("CONTOLAT_GOALS", "Causa raíz: ${e.cause?.message}")
            android.util.Log.e("CONTOLAT_GOALS", "StackTrace completo:", e)
        }
    }

    // 4. Update goal details
    suspend fun updateGoal(goal: Goal) {
        upsertGoal(goal)
    }

    // 5. Delete goal offline-first
    suspend fun deleteGoal(goalId: String) {
        // Remove logs locally
        goalLogDao.deleteLogsByGoalId(goalId)
        // Remove goal locally
        goalDao.deleteGoalById(goalId)

        try {
            // Delete logs in backend
            try {
                SupabaseClient.client.postgrest["goal_logs"].delete {
                    filter { eq("goal_id", goalId) }
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
            // Delete goal in backend
            SupabaseClient.client.postgrest["goals"].delete {
                filter { eq("id", goalId) }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 6. Recalculate goal balance manually based on logs
    suspend fun syncGoalBalance(goalId: String) {
        try {
            val logs = goalLogDao.getLogsForGoal(goalId)
            val realTotal = logs.sumOf { it.amountGoalCurrency }
            
            val localGoal = goalDao.getGoalById(goalId)?.toDomainModel()
            if (localGoal != null && localGoal.currentAmount != realTotal) {
                upsertGoal(localGoal.copy(currentAmount = realTotal))
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 7. Add money to Goal: creates expense transaction & records log
    suspend fun addMoneyToGoal(
        goal: Goal,
        accountId: String,
        accountName: String,
        amountInGoalCurrency: Double,
        amountInSourceCurrency: Double,
        sourceCurrency: String,
        exchangeRate: Double
    ) {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
        val nowString = isoFormat.format(Date())
        val todayStr = LocalDate.now().toString()

        // A. Resolve Category "Ahorro" (Expense)
        var catEntity = categoryDao.getCategoryByName("Ahorro")
        if (catEntity == null || catEntity.toDomainModel().type != TransactionType.EXPENSE) {
            val catId = UUID.randomUUID().toString()
            val newCat = Category(
                id = catId,
                createdAt = nowString,
                name = "Ahorro",
                type = TransactionType.EXPENSE,
                color = "#10B981", // Emerald-green
                icon = "💰",
                userId = userId
            )
            categoryDao.insertCategories(listOf(newCat.toEntity()))
            try {
                SupabaseClient.client.postgrest["categories"].insert(newCat)
            } catch (e: Exception) {
                e.printStackTrace()
            }
            catEntity = categoryDao.getCategoryByName("Ahorro")
        }
        val catId = catEntity?.id ?: throw IllegalStateException("Could not resolve Ahorro category")

        // B. Create Transaction (Expense)
        val txId = UUID.randomUUID().toString()
        val transaction = Transaction(
            id = txId,
            createdAt = nowString,
            description = "Ahorro: ${goal.name}",
            amount = amountInSourceCurrency,
            date = todayStr,
            type = TransactionType.EXPENSE,
            categoryId = catId,
            userId = userId,
            currency = sourceCurrency,
            exchangeRate = 1.0,
            accountId = accountId,
            paymentMethod = "card",
            world = if (goal.world.lowercase() == "joint") WorldType.JOINT else WorldType.PERSONAL
        )

        // C. Save Transaction (Atomic with Account Balance update)
        transactionRepository.addTransaction(transaction)

        // D. Create GoalLog
        val logId = UUID.randomUUID().toString()
        val goalLog = GoalLog(
            id = logId,
            goalId = goal.id,
            transactionId = txId,
            amountGoalCurrency = amountInGoalCurrency,
            amountSourceCurrency = amountInSourceCurrency,
            sourceCurrency = sourceCurrency,
            exchangeRate = exchangeRate,
            description = "Descuento de cuenta: $accountName",
            createdAt = nowString,
            userId = userId
        )

        // E. Save log locally & push to Supabase
        val logEntity = goalLog.toEntity(isSynced = false)
        goalLogDao.insertLogs(listOf(logEntity))

        try {
            SupabaseClient.client.postgrest["goal_logs"].insert(goalLog.copy(userId = userId))
            goalLogDao.insertLogs(listOf(logEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }

        // F. Update Goal progress
        val newAmount = goal.currentAmount + amountInGoalCurrency
        upsertGoal(goal.copy(currentAmount = newAmount))
    }

    // 8. Withdraw money from Goal: creates income transaction & records negative log
    suspend fun withdrawFromGoal(
        goal: Goal,
        accountId: String,
        accountName: String,
        amountInGoalCurrency: Double,
        amountInDestinationCurrency: Double,
        destCurrency: String,
        exchangeRate: Double
    ) {
        val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
        val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.getDefault())
        val nowString = isoFormat.format(Date())
        val todayStr = LocalDate.now().toString()

        // A. Resolve Category "Retorno de Ahorro" (Income)
        var catEntity = categoryDao.getCategoryByName("Retorno de Ahorro")
        if (catEntity == null || catEntity.toDomainModel().type != TransactionType.INCOME) {
            val catId = UUID.randomUUID().toString()
            val newCat = Category(
                id = catId,
                createdAt = nowString,
                name = "Retorno de Ahorro",
                type = TransactionType.INCOME,
                color = "#F59E0B", // Amber
                icon = "↩️",
                userId = userId
            )
            categoryDao.insertCategories(listOf(newCat.toEntity()))
            try {
                SupabaseClient.client.postgrest["categories"].insert(newCat)
            } catch (e: Exception) {
                e.printStackTrace()
            }
            catEntity = categoryDao.getCategoryByName("Retorno de Ahorro")
        }
        val catId = catEntity?.id ?: throw IllegalStateException("Could not resolve Retorno de Ahorro category")

        // B. Create Transaction (Income)
        val txId = UUID.randomUUID().toString()
        val transaction = Transaction(
            id = txId,
            createdAt = nowString,
            description = "Retiro de Meta: ${goal.name}",
            amount = amountInDestinationCurrency,
            date = todayStr,
            type = TransactionType.INCOME,
            categoryId = catId,
            userId = userId,
            currency = destCurrency,
            exchangeRate = 1.0,
            accountId = accountId,
            paymentMethod = "card",
            world = if (goal.world.lowercase() == "joint") WorldType.JOINT else WorldType.PERSONAL
        )

        // C. Save Transaction (Atomic with Account Balance update)
        transactionRepository.addTransaction(transaction)

        // D. Create GoalLog with negative amount
        val logId = UUID.randomUUID().toString()
        val goalLog = GoalLog(
            id = logId,
            goalId = goal.id,
            transactionId = txId,
            amountGoalCurrency = -amountInGoalCurrency, // Negative!
            amountSourceCurrency = amountInDestinationCurrency,
            sourceCurrency = destCurrency,
            exchangeRate = exchangeRate,
            description = "Retiro hacia cuenta: $accountName",
            createdAt = nowString,
            userId = userId
        )

        // E. Save log locally & push to Supabase
        val logEntity = goalLog.toEntity(isSynced = false)
        goalLogDao.insertLogs(listOf(logEntity))

        try {
            SupabaseClient.client.postgrest["goal_logs"].insert(goalLog.copy(userId = userId))
            goalLogDao.insertLogs(listOf(logEntity.copy(isSynced = true)))
        } catch (e: Exception) {
            e.printStackTrace()
        }

        // F. Update Goal progress
        val newAmount = Math.max(0.0, goal.currentAmount - amountInGoalCurrency)
        upsertGoal(goal.copy(currentAmount = newAmount))
    }

    // 9. Fetch and cache remote goals from Supabase
    suspend fun fetchAndCacheRemoteGoals(partnerId: String? = null) {
        try {
            val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)

            // Download goals visible to the user and partner
            val remoteGoals = SupabaseClient.client.postgrest["goals"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }
                .decodeList<Goal>()

            // 🛡️ Si es soltero/individual (partnerId == null), normalizamos cualquier meta a "personal"
            val normalizedGoals = if (partnerId == null) {
                remoteGoals.map { if (it.world.equals("joint", ignoreCase = true)) it.copy(world = "personal") else it }
            } else {
                remoteGoals
            }

            val goalEntities = normalizedGoals.map { it.toEntity(isSynced = true) }
            goalDao.clearAll()
            if (goalEntities.isNotEmpty()) {
                goalDao.insertGoals(goalEntities)
            }

            // 🛡️ Auto-sanación en background: Si el usuario es soltero y tenía metas marcadas como joint en Supabase
            if (partnerId == null && remoteGoals.any { it.world.equals("joint", ignoreCase = true) }) {
                try {
                    SupabaseClient.client.postgrest["goals"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                } catch (syncErr: Exception) {
                    syncErr.printStackTrace()
                }
            }

            // Download logs for each goal
            val goalIds = remoteGoals.map { it.id }
            if (goalIds.isNotEmpty()) {
                val remoteLogs = SupabaseClient.client.postgrest["goal_logs"]
                    .select {
                        filter {
                            isIn("goal_id", goalIds)
                        }
                    }.decodeList<GoalLog>()

                val logEntities = remoteLogs.map { it.toEntity(isSynced = true) }
                goalLogDao.clearAll()
                if (logEntities.isNotEmpty()) {
                    goalLogDao.insertLogs(logEntities)
                }
            } else {
                goalLogDao.clearAll()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 10. Sync pending local changes (for WorkManager)
    suspend fun syncPendingGoals() {
        try {
            // Sync goals
            val pendingGoals = goalDao.getUnsyncedGoals()
            if (pendingGoals.isNotEmpty()) {
                val domains = pendingGoals.map { it.toDomainModel() }
                SupabaseClient.client.postgrest["goals"].upsert(domains)
                goalDao.insertGoals(pendingGoals.map { it.copy(isSynced = true) })
            }

            // Sync logs
            val pendingLogs = goalLogDao.getUnsyncedLogs()
            if (pendingLogs.isNotEmpty()) {
                val domains = pendingLogs.map { it.toDomainModel() }
                SupabaseClient.client.postgrest["goal_logs"].upsert(domains)
                goalLogDao.insertLogs(pendingLogs.map { it.copy(isSynced = true) })
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 11. Check and process due Auto-Save Goals (Creator & Partner)
    suspend fun checkAndProcessAutoSaveGoals(): Int {
        val currentUserId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id ?: return 0
        var processedCount = 0
        val today = LocalDate.now()
        val currentYear = today.year
        val currentMonth = today.monthValue
        val currentDay = today.dayOfMonth
        val todayStr = today.toString()

        try {
            val allGoals = goalDao.getAllGoalsOnce().map { it.toDomainModel() }
            val allAccounts = accountRepository.getAllAccountsOnce()

            for (goal in allGoals) {
                // A) Auto-ahorro como CREADOR
                if (goal.userId == currentUserId && goal.isAutoSave && goal.autoSaveAmount != null && goal.autoSaveAmount > 0.0) {
                    val billingDay = goal.autoSaveDay ?: 1
                    val frequency = goal.autoSaveFrequency ?: "monthly"
                    val lastExecStr = goal.autoSaveLastExecuted

                    var shouldExecute = false
                    if (lastExecStr.isNullOrBlank()) {
                        if (currentDay >= billingDay) shouldExecute = true
                    } else {
                        try {
                            val lastExec = LocalDate.parse(lastExecStr.split("T")[0])
                            if (frequency == "monthly") {
                                val isFutureMonth = currentYear > lastExec.year || currentMonth > lastExec.monthValue
                                if (isFutureMonth && currentDay >= billingDay) shouldExecute = true
                            } else if (frequency == "biweekly") {
                                val days = java.time.temporal.ChronoUnit.DAYS.between(lastExec, today)
                                if (days >= 14) shouldExecute = true
                            } else if (frequency == "weekly") {
                                val days = java.time.temporal.ChronoUnit.DAYS.between(lastExec, today)
                                if (days >= 7) shouldExecute = true
                            }
                        } catch (e: Exception) {
                            shouldExecute = true
                        }
                    }

                    if (shouldExecute) {
                        val sourceAccount = allAccounts.find { it.id == goal.autoSaveAccountId }
                        if (sourceAccount != null) {
                            val accountBalance = sourceAccount.balance ?: 0.0
                            val available = if (sourceAccount.type == lat.contro.app.domain.model.AccountType.CREDIT) {
                                (sourceAccount.creditLimit ?: 0.0) - accountBalance
                            } else {
                                accountBalance
                            }
                            val autoSaveAmt = goal.autoSaveAmount ?: 0.0
                            if (autoSaveAmt > 0.0 && available >= autoSaveAmt) {
                                val rate = 1.0
                                val amountInGoalCurr = autoSaveAmt
                                val amountInSourceCurr = autoSaveAmt

                                addMoneyToGoal(
                                    goal = goal,
                                    accountId = sourceAccount.id,
                                    accountName = sourceAccount.name,
                                    amountInGoalCurrency = amountInGoalCurr,
                                    amountInSourceCurrency = amountInSourceCurr,
                                    sourceCurrency = sourceAccount.currency ?: "PEN",
                                    exchangeRate = rate
                                )

                                upsertGoal(goal.copy(autoSaveLastExecuted = todayStr))
                                processedCount++
                            }
                        }
                    }
                }

                // B) Auto-ahorro como PAREJA en meta compartida
                if (goal.world.equals("joint", ignoreCase = true) && goal.userId != currentUserId && goal.partnerIsAutoSave && goal.partnerAutoSaveAmount != null && goal.partnerAutoSaveAmount > 0.0) {
                    val sourceAccount = allAccounts.find { it.id == goal.partnerAutoSaveAccountId && it.userId == currentUserId }
                    if (sourceAccount != null) {
                        val billingDay = goal.partnerAutoSaveDay ?: 1
                        val frequency = goal.partnerAutoSaveFrequency ?: "monthly"
                        val lastExecStr = goal.partnerAutoSaveLastExecuted

                        var shouldExecute = false
                        if (lastExecStr.isNullOrBlank()) {
                            if (currentDay >= billingDay) shouldExecute = true
                        } else {
                            try {
                                val lastExec = LocalDate.parse(lastExecStr.split("T")[0])
                                if (frequency == "monthly") {
                                    val isFutureMonth = currentYear > lastExec.year || currentMonth > lastExec.monthValue
                                    if (isFutureMonth && currentDay >= billingDay) shouldExecute = true
                                } else if (frequency == "biweekly") {
                                    val days = java.time.temporal.ChronoUnit.DAYS.between(lastExec, today)
                                    if (days >= 14) shouldExecute = true
                                } else if (frequency == "weekly") {
                                    val days = java.time.temporal.ChronoUnit.DAYS.between(lastExec, today)
                                    if (days >= 7) shouldExecute = true
                                }
                            } catch (e: Exception) {
                                shouldExecute = true
                            }
                        }

                        if (shouldExecute) {
                            val accountBalance = sourceAccount.balance ?: 0.0
                            val available = if (sourceAccount.type == lat.contro.app.domain.model.AccountType.CREDIT) {
                                (sourceAccount.creditLimit ?: 0.0) - accountBalance
                            } else {
                                accountBalance
                            }
                            val partnerAmt = goal.partnerAutoSaveAmount ?: 0.0
                            if (partnerAmt > 0.0 && available >= partnerAmt) {
                                val rate = 1.0
                                val amountInGoalCurr = partnerAmt
                                val amountInSourceCurr = partnerAmt

                                addMoneyToGoal(
                                    goal = goal,
                                    accountId = sourceAccount.id,
                                    accountName = sourceAccount.name,
                                    amountInGoalCurrency = amountInGoalCurr,
                                    amountInSourceCurrency = amountInSourceCurr,
                                    sourceCurrency = sourceAccount.currency ?: "PEN",
                                    exchangeRate = rate
                                )

                                upsertGoal(goal.copy(partnerAutoSaveLastExecuted = todayStr))
                                processedCount++
                            }
                        }
                    }
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
        return processedCount
    }
}
