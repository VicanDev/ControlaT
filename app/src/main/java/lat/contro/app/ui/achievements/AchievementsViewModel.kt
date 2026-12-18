package lat.contro.app.ui.achievements

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import lat.contro.app.data.remote.SupabaseClient
import lat.contro.app.data.repository.*
import lat.contro.app.domain.model.AppCurrencies
import lat.contro.app.domain.model.GamificationState
import lat.contro.app.domain.model.Mission
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.TransactionType
import javax.inject.Inject

data class AchievementsStats(
    val txCount: Int = 0,
    val income: Double = 0.0,
    val expense: Double = 0.0,
    val savings: Double = 0.0,
    val savingsRate: Double = 0.0,
    val daysActive: Int = 0,
    val maxTx: Double = 0.0,
    val categoriesUsed: Int = 0,
    val nightOwlTx: Int = 0
)

data class Achievement(
    val id: String,
    val title: String,
    val description: String,
    val target: Double,
    val xp: Int,
    val rarity: String, // "common", "rare", "epic", "legendary"
    val progress: Double,
    val isUnlocked: Boolean,
    val isSecret: Boolean = false
)

@HiltViewModel
class AchievementsViewModel @Inject constructor(
    private val gamificationRepository: GamificationRepository,
    private val transactionRepository: TransactionRepository,
    private val accountRepository: AccountRepository,
    private val goalRepository: GoalRepository,
    private val categoryRepository: CategoryRepository,
    private val profileRepository: ProfileRepository
) : ViewModel() {

    private val _isLoading = MutableStateFlow(false)
    val isLoading = _isLoading.asStateFlow()

    private val _gameState = MutableStateFlow<GamificationState?>(null)
    val gameState = _gameState.asStateFlow()

    private val _userBaseCurrency = MutableStateFlow("PEN")
    val userBaseCurrency: StateFlow<String> = _userBaseCurrency.asStateFlow()

    // 1. Reactive flow of transactions to calculate achievements stats
    private val transactions: Flow<List<Transaction>> = transactionRepository.getAllTransactions()

    val stats: StateFlow<AchievementsStats> = combine(transactions, _userBaseCurrency) { list, baseCurrency ->
        calculateStats(list, baseCurrency)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), AchievementsStats())

    // 2. Achievements list mapping
    val achievements: StateFlow<List<Achievement>> = combine(stats, _userBaseCurrency) { statsValue, baseCurrency ->
        getAchievements(statsValue, baseCurrency)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // 3. Combined Total XP
    val totalXP: StateFlow<Int> = combine(achievements, gameState) { achList, state ->
        val achXP = achList.filter { it.isUnlocked }.sumOf { it.xp }
        val missionXP = state?.claimedMissions?.sumOf { mid -> 
            GamificationRepository.DAILY_MISSIONS.find { it.id == mid }?.xp ?: 0 
        } ?: 0
        achXP + missionXP
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    // 4. Level computations
    val currentLevel: StateFlow<Int> = totalXP.map { xp ->
        var lvl = 1
        while (xp >= (lvl * lvl * 200)) {
            lvl++
        }
        lvl
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 1)

    val nextLevelXP: StateFlow<Int> = currentLevel.map { lvl ->
        lvl * lvl * 200
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 200)

    val prevLevelXP: StateFlow<Int> = currentLevel.map { lvl ->
        (lvl - 1) * (lvl - 1) * 200
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    val levelProgress: StateFlow<Float> = combine(totalXP, prevLevelXP, nextLevelXP) { xp, prev, next ->
        val total = next - prev
        if (total > 0) {
            ((xp - prev).toFloat() / total.toFloat()).coerceIn(0f, 1f)
        } else {
            0f
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0f)

    val availableAP: StateFlow<Long> = combine(totalXP, gameState) { xp, state ->
        val spent = state?.spentAP ?: 0L
        xp.toLong() - spent
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0L)

    // 5. Active unclaimed missions
    val currentMissions: StateFlow<List<Mission>> = gameState.map { state ->
        val progress = state?.missionProgress ?: emptyMap()
        val completed = state?.completedMissions ?: emptyList()
        val claimed = state?.claimedMissions ?: emptyList()

        GamificationRepository.DAILY_MISSIONS.filter { !claimed.contains(it.id) }.map { m ->
            m.copy(
                isCompleted = completed.contains(m.id),
                isClaimed = claimed.contains(m.id),
                progress = progress[m.id] ?: 0
            )
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    init {
        loadGamificationState()
    }

    private fun loadGamificationState() {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val userId = SupabaseClient.client.auth.currentSessionOrNull()?.user?.id
                if (userId != null) {
                    val profile = profileRepository.getProfile(userId)
                    if (profile != null && !profile.currency.isNullOrBlank()) {
                        _userBaseCurrency.value = profile.currency.uppercase()
                    }

                    gamificationRepository.initializeStateIfMissing(userId)
                    
                    gamificationRepository.getGamificationStateFlow(userId)
                        .onEach { state -> 
                            _gameState.value = state 
                        }
                        .launchIn(viewModelScope)
                }
            } catch (e: Exception) {
                e.printStackTrace()
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun claimMissionXP(missionId: String) {
        val userId = gameState.value?.userId ?: return
        viewModelScope.launch {
            gamificationRepository.claimMissionXP(userId, missionId)
        }
    }

    fun unlockVaultItem(itemId: String, cost: Long) {
        val userId = gameState.value?.userId ?: return
        viewModelScope.launch {
            gamificationRepository.unlockVaultItem(userId, itemId, cost)
        }
    }

    fun advanceDayDebug() {
        val userId = gameState.value?.userId ?: return
        viewModelScope.launch {
            gamificationRepository.advanceDayDebug(userId)
        }
    }

    fun markIntroSeen() {
        val userId = gameState.value?.userId ?: return
        viewModelScope.launch {
            gamificationRepository.setIntroSeen(userId)
        }
    }

    fun claimPrize() {
        val userId = gameState.value?.userId ?: return
        viewModelScope.launch {
            gamificationRepository.claimPrize(userId)
        }
    }

    private fun calculateStats(transactions: List<Transaction>, baseCurrency: String): AchievementsStats {
        val txCount = transactions.size
        var income = 0.0
        var expense = 0.0
        val uniqueDates = mutableSetOf<String>()
        var maxTx = 0.0
        val categoriesUsed = mutableSetOf<String>()
        var nightOwlTx = 0.0

        for (tx in transactions) {
            val amountInBase = AppCurrencies.convertAmount(
                amount = tx.amount.toDouble(),
                fromCurrency = tx.currency ?: baseCurrency,
                toCurrency = baseCurrency
            )
            
            if (tx.type == TransactionType.INCOME) {
                income += amountInBase
            } else {
                expense += amountInBase
                if (amountInBase > maxTx) {
                    maxTx = amountInBase
                }
                
                try {
                    val parts = tx.createdAt.split("T")
                    if (parts.size > 1) {
                        val timePart = parts[1]
                        val hour = timePart.split(":")[0].toIntOrNull()
                        if (hour != null && hour in 2..4) {
                            nightOwlTx++
                        }
                    }
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }

            uniqueDates.add(tx.date)
            tx.categoryId?.let { categoriesUsed.add(it) }
        }

        val savings = income - expense
        val savingsRate = if (income > 0.0) (savings / income) * 100.0 else 0.0

        return AchievementsStats(
            txCount = txCount,
            income = income,
            expense = expense,
            savings = savings,
            savingsRate = savingsRate,
            daysActive = uniqueDates.size,
            maxTx = maxTx,
            categoriesUsed = categoriesUsed.size,
            nightOwlTx = nightOwlTx.toInt()
        )
    }

    private fun getAchievements(stats: AchievementsStats, baseCurrency: String): List<Achievement> {
        val symbol = AppCurrencies.findByCode(baseCurrency).symbol
        return listOf(
            Achievement(
                id = "first_blood",
                title = "Primer Paso",
                description = "Registra tu primera transacción.",
                target = 1.0,
                xp = 50,
                rarity = "common",
                progress = stats.txCount.toDouble().coerceAtMost(1.0),
                isUnlocked = stats.txCount >= 1
            ),
            Achievement(
                id = "saver_novice",
                title = "Ahorrador Novato",
                description = "Logra un saldo positivo.",
                target = 1.0,
                xp = 100,
                rarity = "common",
                progress = if (stats.savings > 0) 1.0 else 0.0,
                isUnlocked = stats.savings > 0
            ),
            Achievement(
                id = "habit_builder",
                title = "Hábito Nivel 1",
                description = "Registra 50 transacciones.",
                target = 50.0,
                xp = 250,
                rarity = "rare",
                progress = stats.txCount.toDouble().coerceAtMost(50.0),
                isUnlocked = stats.txCount >= 50
            ),
            Achievement(
                id = "category_explorer",
                title = "Explorador",
                description = "Usa 5 categorías diferentes.",
                target = 5.0,
                xp = 200,
                rarity = "rare",
                progress = stats.categoriesUsed.toDouble().coerceAtMost(5.0),
                isUnlocked = stats.categoriesUsed >= 5
            ),
            Achievement(
                id = "week_active",
                title = "Semana Activa",
                description = "Usa la app 7 días distintos.",
                target = 7.0,
                xp = 200,
                rarity = "rare",
                progress = stats.daysActive.toDouble().coerceAtMost(7.0),
                isUnlocked = stats.daysActive >= 7
            ),
            Achievement(
                id = "master_saver",
                title = "Maestro del Ahorro",
                description = "Ahorra más de $symbol 5,000.",
                target = 5000.0,
                xp = 1000,
                rarity = "epic",
                progress = stats.savings.coerceAtMost(5000.0).coerceAtLeast(0.0),
                isUnlocked = stats.savings >= 5000.0
            ),
            Achievement(
                id = "big_spender",
                title = "Big Spender",
                description = "Gasta más de $symbol 1,000 en una sola vez.",
                target = 1000.0,
                xp = 800,
                rarity = "epic",
                progress = stats.maxTx.coerceAtMost(1000.0),
                isUnlocked = stats.maxTx >= 1000.0,
                isSecret = true
            ),
            Achievement(
                id = "streak_master",
                title = "Racha Imparable",
                description = "Registra 100 transacciones.",
                target = 100.0,
                xp = 1500,
                rarity = "epic",
                progress = stats.txCount.toDouble().coerceAtMost(100.0),
                isUnlocked = stats.txCount >= 100
            ),
            Achievement(
                id = "wealth_tycoon",
                title = "Magnate",
                description = "Acumula $symbol 50,000 en ahorros.",
                target = 50000.0,
                xp = 5000,
                rarity = "legendary",
                progress = stats.savings.coerceAtMost(50000.0).coerceAtLeast(0.0),
                isUnlocked = stats.savings >= 50000.0
            ),
            Achievement(
                id = "night_owl",
                title = "Noctámbulo",
                description = "Registra un gasto a las 3 AM.",
                target = 1.0,
                xp = 2000,
                rarity = "legendary",
                progress = stats.nightOwlTx.toDouble().coerceAtMost(1.0),
                isUnlocked = stats.nightOwlTx >= 1,
                isSecret = true
            )
        )
    }
}
