package lat.contro.app.domain.usecase

import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.dao.AgentInsightDao
import lat.contro.app.data.local.entity.AgentInsightEntity
import lat.contro.app.data.repository.AccountRepository
import lat.contro.app.data.repository.DebtRepository
import lat.contro.app.data.repository.GoalRepository
import lat.contro.app.data.repository.SubscriptionRepository
import lat.contro.app.data.repository.TransactionRepository
import lat.contro.app.domain.agents.AgentContext
import lat.contro.app.domain.agents.AgentResult
import lat.contro.app.domain.agents.AgentSeverity
import lat.contro.app.domain.agents.FinancialAgent
import lat.contro.app.domain.model.WorldType
import java.time.Instant
import java.time.LocalDate
import java.util.UUID
import javax.inject.Inject

/**
 * =====================================================
 * USE CASE: ORQUESTADOR DE AGENTES
 * Ejecuta todos los agentes en paralelo (coroutines),
 * ordena resultados por severidad y los persiste en Room.
 * 
 * Es el único punto de entrada para correr el Dream Team.
 * Lo usan: DashboardViewModel, AgentAnalysisWorker, ChatAssistantViewModel.
 * =====================================================
 */
class RunAgentsUseCase @Inject constructor(
    private val agents: Set<@JvmSuppressWildcards FinancialAgent>,
    private val agentInsightDao: AgentInsightDao,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val subscriptionRepository: SubscriptionRepository,
    private val goalRepository: GoalRepository,
    private val categoryRepository: lat.contro.app.data.repository.CategoryRepository,
    private val debtRepository: lat.contro.app.data.repository.DebtRepository
) {
    /**
     * Expone los insights activos como Flow reactivo para la UI.
     * Se actualiza automáticamente cada vez que cambia la tabla Room.
     */
    fun observeInsights(worldMode: WorldType): Flow<List<AgentInsightEntity>> =
        agentInsightDao.getActiveInsights(worldMode.name.lowercase())

    /**
     * Ejecuta el análisis completo:
     * 1. Construye el contexto recopilando datos de los repos
     * 2. Lanza todos los agentes en paralelo
     * 3. Ordena por severidad
     * 4. Persiste/actualiza en Room
     * 5. Retorna la lista de resultados (para uso inmediato en Worker/Chat)
     */
    suspend fun invoke(
        userId: String,
        worldMode: WorldType = WorldType.PERSONAL,
        currency: String = "PEN",
        userName: String = "",
        partnerName: String = ""
    ): List<AgentResult> = coroutineScope {

        // Recopilar todos los datos en paralelo
        val txDeferred      = async { runCatching { transactionRepository.getAllTransactionsOnce() }.getOrDefault(emptyList()) }
        val acctDeferred    = async { runCatching { accountRepository.getAllAccountsOnce() }.getOrDefault(emptyList()) }
        val debtDeferred    = async { runCatching { debtRepository.getAllDebtsOnce() }.getOrDefault(emptyList()) }
        val subsDeferred    = async { runCatching { subscriptionRepository.getAllSubscriptionsOnce() }.getOrDefault(emptyList()) }
        val goalsDeferred   = async { runCatching { goalRepository.getAllGoalsOnce() }.getOrDefault(emptyList()) }
        val catDeferred     = async { runCatching { categoryRepository.getAllCategoriesOnce() }.getOrDefault(emptyList()) }

        val transactions    = txDeferred.await()
        val accounts        = acctDeferred.await()
        val debts           = debtDeferred.await()
        val subscriptions   = subsDeferred.await()
        val goals           = goalsDeferred.await()
        val categories      = catDeferred.await()

        // Filtrar por mundo activo respetando la Regla de Oro del Ciclo de Vida de Datos
        val isJoint = worldMode == WorldType.JOINT
        val hasPartner = partnerName.isNotBlank()

        val filteredTx = transactions.filter { it.world == worldMode }
        val filteredAccounts = accounts.filter { it.world == worldMode || (isJoint && it.isShared == true) }
        val filteredDebts = debts.filter { if (isJoint) it.world == WorldType.JOINT else (it.world == WorldType.PERSONAL || !hasPartner) }
        val filteredSubs = subscriptions.filter { if (isJoint) it.world.equals("joint", ignoreCase = true) else (!it.world.equals("joint", ignoreCase = true) || !hasPartner) }
        val filteredGoals = goals.filter { if (isJoint) it.world.equals("joint", ignoreCase = true) else (!it.world.equals("joint", ignoreCase = true) || !hasPartner) }

        val ctx = AgentContext(
            userId = userId,
            transactions = filteredTx,
            subscriptions = filteredSubs,
            goals = filteredGoals,
            accounts = filteredAccounts,
            categories = categories,
            debts = filteredDebts,
            worldMode = worldMode,
            currency = currency,
            userName = userName,
            partnerName = partnerName
        )

        // Ejecutar agentes habilitados en paralelo
        val enabledAgents = agents.filter { it.enabled }.sortedBy { it.priority }
        val allResults = enabledAgents.map { agent ->
            async {
                runCatching { agent.analyze(ctx) }
                    .onFailure { e ->
                        android.util.Log.w("RunAgentsUseCase", "[${agent.name}] falló: ${e.message}")
                    }
                    .getOrDefault(emptyList())
            }
        }.awaitAll().flatten()

        // Ordenar por severidad
        val severityOrder = mapOf(
            AgentSeverity.CRITICAL to 0,
            AgentSeverity.WARNING  to 1,
            AgentSeverity.SUCCESS  to 2,
            AgentSeverity.INFO     to 3
        )
        val sorted = allResults.sortedBy { severityOrder[it.severity] ?: 99 }

        // Persistir en Room (upsert — evita duplicados por agentId+title)
        val now = Instant.now().toEpochMilli()
        val entities = sorted.map { result ->
            AgentInsightEntity(
                id = "${result.agentId}::${result.title}".hashCode().toLong()
                    .let { if (it < 0) -it else it }
                    .toString(),
                agentId = result.agentId,
                agentName = result.agentName,
                severityName = result.severity.name,
                title = result.title,
                description = result.description,
                metric = result.metric,
                change = result.change,
                navigationRoute = result.navigationRoute,
                worldMode = worldMode.name.lowercase(),
                isRead = false,
                isDismissed = false,
                generatedAt = now
            )
        }
        val worldKey = worldMode.name.lowercase()
        if (entities.isNotEmpty()) {
            agentInsightDao.upsertInsights(entities)
            agentInsightDao.deleteStaleInsights(worldKey, entities.map { it.id })
        } else {
            agentInsightDao.deleteAllInsightsForWorld(worldKey)
        }

        // Limpiar insights de hace más de 7 días que ya estén leídos
        val sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000L)
        agentInsightDao.deleteOldReadInsights(sevenDaysAgo)

        sorted
    }

    /** Marca un insight como descartado */
    suspend fun dismissInsight(insightId: String) =
        agentInsightDao.dismissInsight(insightId)

    /** Marca un insight como leído */
    suspend fun markInsightRead(insightId: String) =
        agentInsightDao.markInsightRead(insightId)
}
