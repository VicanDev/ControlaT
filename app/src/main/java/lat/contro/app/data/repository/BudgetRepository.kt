package lat.contro.app.data.repository

import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.BudgetDao
import lat.contro.app.data.local.dao.CategoryDao
import lat.contro.app.data.local.dao.TransactionDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.domain.model.Budget
import lat.contro.app.domain.model.TransactionType

class BudgetRepository(
    private val budgetDao: BudgetDao,
    private val categoryDao: CategoryDao,
    private val transactionDao: TransactionDao
) {
    companion object {
        val DEFAULT_RATES = mapOf(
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
    }

    // 1. Stream of budgets with calculated spent and mapped category (supporting joint and personal owner-isolated calculations)
    fun getBudgetsWithSpent(month: String, currentUserId: String, partnerId: String? = null): Flow<List<Budget>> {
        val budgetsFlow = budgetDao.getBudgetsForMonthFlow(month)
        val transactionsFlow = transactionDao.getAllTransactions()
        val categoriesFlow = categoryDao.getAllCategories()

        return combine(budgetsFlow, transactionsFlow, categoriesFlow) { budgets, transactions, categories ->
            val catMap = categories.associateBy { it.id }
            val budgetMonthStr = if (month.length >= 7) month.substring(0, 7) else month

            // Filter only budgets for current user, partner, or joint
            val relevantBudgets = budgets.filter { entity ->
                if (partnerId == null) {
                    // Modo personal (sin pareja activa): Todos los presupuestos propios del usuario
                    currentUserId.isBlank() || entity.userId == currentUserId
                } else {
                    // Modo pareja (con pareja activa): Presupuestos propios, de la pareja o conjuntos
                    entity.world.equals("joint", ignoreCase = true) ||
                    currentUserId.isBlank() ||
                    entity.userId == currentUserId ||
                    entity.userId == partnerId
                }
            }

            relevantBudgets.map { entity ->
                val category = catMap[entity.categoryId]?.toDomainModel()
                val isJointBudget = entity.world.equals("joint", ignoreCase = true)

                // Sum up spent matching category and appropriate world/owner scope
                val matchingExpenses = transactions.filter { tx ->
                    val isExpense = tx.type.equals(TransactionType.EXPENSE.name, ignoreCase = true)
                    val isInMonth = tx.date.startsWith(budgetMonthStr)
                    val isSameCat = tx.categoryId == entity.categoryId

                    if (!isExpense || !isInMonth || !isSameCat) {
                        false
                    } else if (isJointBudget) {
                        // Joint budgets aggregate joint expenses
                        tx.world.equals("joint", ignoreCase = true)
                    } else {
                        // Personal budgets aggregate strictly the owner's transactions
                        tx.userId == entity.userId
                    }
                }

                val spent = matchingExpenses.sumOf { tx ->
                    convertAmount(tx.amount.toDouble(), tx.currency ?: "PEN", entity.currency)
                }

                val amount = entity.amount
                val percentage = if (amount > 0) Math.min((spent.toDouble() / amount.toDouble()) * 100.0, 100.0) else 0.0

                entity.toDomainModel().copy(
                    category = category,
                    spent = spent,
                    percentage = Math.round(percentage * 10.0) / 10.0
                )
            }
        }
    }

    // 1b. Fallback stream for backward compatibility
    fun getBudgetsWithSpent(month: String, world: String): Flow<List<Budget>> {
        val budgetsFlow = budgetDao.getBudgetsFlow(month, world)
        val transactionsFlow = transactionDao.getAllTransactions()
        val categoriesFlow = categoryDao.getAllCategories()

        return combine(budgetsFlow, transactionsFlow, categoriesFlow) { budgets, transactions, categories ->
            val catMap = categories.associateBy { it.id }
            val budgetMonthStr = if (month.length >= 7) month.substring(0, 7) else month
            val expenses = transactions.filter {
                it.type.equals(TransactionType.EXPENSE.name, ignoreCase = true) &&
                it.date.startsWith(budgetMonthStr) &&
                it.world.equals(world, ignoreCase = true)
            }

            budgets.map { entity ->
                val category = catMap[entity.categoryId]?.toDomainModel()
                val spent = expenses.filter { it.categoryId == entity.categoryId }
                    .sumOf { tx ->
                        convertAmount(tx.amount.toDouble(), tx.currency ?: "PEN", entity.currency)
                    }

                val amount = entity.amount
                val percentage = if (amount > 0) Math.min((spent.toDouble() / amount.toDouble()) * 100.0, 100.0) else 0.0

                entity.toDomainModel().copy(
                    category = category,
                    spent = spent,
                    percentage = Math.round(percentage * 10.0) / 10.0
                )
            }
        }
    }

    // 2. Insert or update budget offline-first
    suspend fun upsertBudget(budget: Budget) {
        android.util.Log.d("CONTOLAT_BUDGETS", "========== upsertBudget INICIO ==========")
        android.util.Log.d("CONTOLAT_BUDGETS", "Budget ID: ${budget.id} | CatId: ${budget.categoryId} | Monto: ${budget.amount} | Mes: ${budget.month} | World: ${budget.world}")

        val session = SupabaseClient.client.auth.currentSessionOrNull()
        if (session == null) {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌ ERROR FATAL: No hay sesión activa. El upsert NO se enviará a Supabase.")
            return
        }
        val currentUserId = session.user?.id ?: run {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌ ERROR FATAL: user?.id es null")
            return
        }
        android.util.Log.d("CONTOLAT_BUDGETS", "✅ Sesión OK. currentUserId=$currentUserId")

        val finalBudget = if (budget.userId.isBlank()) budget.copy(userId = currentUserId) else budget
        val alreadyExists = budgetDao.getBudgetById(finalBudget.id) != null
        android.util.Log.d("CONTOLAT_BUDGETS", "¿Presupuesto existe en Room local? alreadyExists=$alreadyExists")

        val entity = finalBudget.toEntity(isSynced = false)
        budgetDao.insertBudgets(listOf(entity))
        android.util.Log.d("CONTOLAT_BUDGETS", "✅ Presupuesto guardado en Room local (isSynced=false)")

        try {
            if (alreadyExists) {
                android.util.Log.d("CONTOLAT_BUDGETS", "→ Ejecutando UPDATE en Supabase para id=${finalBudget.id}")
                val updateBody = kotlinx.serialization.json.buildJsonObject {
                    put("category_id", kotlinx.serialization.json.JsonPrimitive(finalBudget.categoryId))
                    put("amount", kotlinx.serialization.json.JsonPrimitive(finalBudget.amount))
                    put("currency", kotlinx.serialization.json.JsonPrimitive(finalBudget.currency))
                    put("month", kotlinx.serialization.json.JsonPrimitive(finalBudget.month))
                    put("world", kotlinx.serialization.json.JsonPrimitive(finalBudget.world))
                }
                android.util.Log.d("CONTOLAT_BUDGETS", "Body JSON enviado: $updateBody")
                SupabaseClient.client.postgrest["budgets"].update(updateBody) {
                    filter {
                        eq("id", finalBudget.id)
                    }
                }
                android.util.Log.d("CONTOLAT_BUDGETS", "✅ UPDATE en Supabase exitoso sin excepciones")
            } else {
                android.util.Log.d("CONTOLAT_BUDGETS", "→ Ejecutando INSERT en Supabase para id=${finalBudget.id}")
                SupabaseClient.client.postgrest["budgets"].insert(finalBudget)
                android.util.Log.d("CONTOLAT_BUDGETS", "✅ INSERT en Supabase exitoso sin excepciones")
            }
            
            // Mark as synced
            budgetDao.insertBudgets(listOf(entity.copy(isSynced = true)))
            android.util.Log.d("CONTOLAT_BUDGETS", "✅ Presupuesto marcado isSynced=true en Room")
            android.util.Log.d("CONTOLAT_BUDGETS", "========== upsertBudget ÉXITO COMPLETO ==========")
        } catch (e: Exception) {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌❌❌ EXCEPCIÓN EN upsertBudget ❌❌❌")
            android.util.Log.e("CONTOLAT_BUDGETS", "Tipo de excepción: ${e::class.java.simpleName}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Mensaje: ${e.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Causa raíz: ${e.cause?.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "StackTrace completo:", e)
        }
    }

    // 3. Delete budget offline-first
    suspend fun deleteBudget(budgetId: String) {
        android.util.Log.d("CONTOLAT_BUDGETS", "========== deleteBudget INICIO ==========")
        android.util.Log.d("CONTOLAT_BUDGETS", "Deleting budgetId=$budgetId")

        budgetDao.deleteBudgetById(budgetId)
        android.util.Log.d("CONTOLAT_BUDGETS", "✅ Presupuesto eliminado en Room local")

        val session = SupabaseClient.client.auth.currentSessionOrNull()
        if (session == null) {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌ ERROR FATAL: No hay sesión activa. DELETE NO llegará a Supabase.")
            return
        }

        try {
            android.util.Log.d("CONTOLAT_BUDGETS", "→ Ejecutando DELETE en Supabase para id=$budgetId")
            SupabaseClient.client.postgrest["budgets"].delete {
                filter {
                    eq("id", budgetId)
                }
            }
            android.util.Log.d("CONTOLAT_BUDGETS", "✅ DELETE en Supabase exitoso sin excepciones")
            android.util.Log.d("CONTOLAT_BUDGETS", "========== deleteBudget ÉXITO COMPLETO ==========")
        } catch (e: Exception) {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌❌❌ EXCEPCIÓN EN deleteBudget ❌❌❌")
            android.util.Log.e("CONTOLAT_BUDGETS", "Tipo de excepción: ${e::class.java.simpleName}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Mensaje: ${e.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Causa raíz: ${e.cause?.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "StackTrace completo:", e)
        }
    }

    // 4. Fetch and cache remote budgets from Supabase (fetches all allowed by RLS: personal, partner, and joint)
    suspend fun fetchAndCacheRemoteBudgets(partnerId: String? = null) {
        android.util.Log.d("CONTOLAT_BUDGETS", "========== fetchAndCacheRemoteBudgets INICIO ==========")
        try {
            val session = SupabaseClient.client.auth.currentSessionOrNull()
            if (session == null) {
                android.util.Log.w("CONTOLAT_BUDGETS", "⚠️ No hay sesión activa al descargar presupuestos.")
                return
            }
            val userId = session.user?.id ?: return
            val userIds = listOfNotNull(userId, partnerId)
            android.util.Log.d("CONTOLAT_BUDGETS", "Fetching budgets for userIds=$userIds")

            val remoteBudgets = SupabaseClient.client.postgrest["budgets"]
                .select {
                    filter {
                        isIn("user_id", userIds)
                    }
                }
                .decodeList<Budget>()

            android.util.Log.d("CONTOLAT_BUDGETS", "Presupuestos remotos obtenidos de Supabase: ${remoteBudgets.size}")

            // Si es usuario soltero/sin pareja, normalizar en local a personal
            val normalizedBudgets = if (partnerId == null) {
                remoteBudgets.map { if (it.world.equals("joint", ignoreCase = true)) it.copy(world = "personal") else it }
            } else {
                remoteBudgets
            }

            val entities = normalizedBudgets.map { it.toEntity(isSynced = true) }
            
            // 🛡️ CRÍTICO: Limpiar Room local para que presupuestos eliminados en Web desaparezcan en Android
            budgetDao.clearAll()
            if (entities.isNotEmpty()) {
                budgetDao.insertBudgets(entities)
            }
            android.util.Log.d("CONTOLAT_BUDGETS", "✅ Room local actualizado con ${entities.size} presupuestos sincronizados")

            // Auto-sanar en Supabase si quedaron como joint
            if (partnerId == null && remoteBudgets.any { it.world.equals("joint", ignoreCase = true) }) {
                try {
                    SupabaseClient.client.postgrest["budgets"].update(mapOf("world" to "personal")) {
                        filter {
                            eq("user_id", userId)
                            eq("world", "joint")
                        }
                    }
                    android.util.Log.d("CONTOLAT_BUDGETS", "✅ Auto-sanación de presupuestos completada en Supabase")
                } catch (e: Exception) {
                    android.util.Log.e("CONTOLAT_BUDGETS", "Error en auto-sanación de presupuestos:", e)
                }
            }
            android.util.Log.d("CONTOLAT_BUDGETS", "========== fetchAndCacheRemoteBudgets FIN ==========")
        } catch (e: Exception) {
            android.util.Log.e("CONTOLAT_BUDGETS", "❌❌❌ EXCEPCIÓN EN fetchAndCacheRemoteBudgets ❌❌❌")
            android.util.Log.e("CONTOLAT_BUDGETS", "Tipo de excepción: ${e::class.java.simpleName}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Mensaje: ${e.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "Causa raíz: ${e.cause?.message}")
            android.util.Log.e("CONTOLAT_BUDGETS", "StackTrace completo:", e)
        }
    }

    // 5. Sync pending budgets (for WorkManager)
    suspend fun syncPendingBudgets() {
        val pending = budgetDao.getUnsyncedBudgets()
        if (pending.isEmpty()) return

        try {
            val toSync = pending.map { it.toDomainModel() }
            SupabaseClient.client.postgrest["budgets"].upsert(toSync)
            
            val updated = pending.map { it.copy(isSynced = true) }
            budgetDao.insertBudgets(updated)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    // 6. Snapshot de resumen para Widgets
    suspend fun getBudgetsSummaryOnce(month: String): Pair<Double, Double> {
        val budgets = budgetDao.getBudgetsForMonthOnce(month)
        val transactions = transactionDao.getAllTransactionsOnce()
        val budgetMonthStr = if (month.length >= 7) month.substring(0, 7) else month

        var totalBudget = 0.0
        var totalSpent = 0.0

        for (b in budgets) {
            val convertedBudget = convertAmount(b.amount, b.currency ?: "PEN", "PEN")
            totalBudget += convertedBudget

            val spent = transactions.filter { tx ->
                tx.type.equals(TransactionType.EXPENSE.name, ignoreCase = true) &&
                tx.date.startsWith(budgetMonthStr) &&
                tx.categoryId == b.categoryId
            }.sumOf { convertAmount(it.amount, it.currency ?: "PEN", "PEN") }

            totalSpent += spent
        }

        return Pair(totalBudget, totalSpent)
    }
}
