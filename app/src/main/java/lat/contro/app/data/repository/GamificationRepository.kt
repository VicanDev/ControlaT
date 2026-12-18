package lat.contro.app.data.repository

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import lat.contro.app.data.local.dao.UserGamificationDao
import lat.contro.app.data.local.entity.toEntity
import lat.contro.app.domain.model.GamificationState
import lat.contro.app.domain.model.Mission
import java.time.LocalDate
import java.time.temporal.ChronoUnit

class GamificationRepository(
    private val userGamificationDao: UserGamificationDao
) {
    companion object {
        val DAILY_MISSIONS = listOf(
            Mission("d1_m1", 1, "Registra 3 Gastos", "Toca el botón \"+\" y registra 3 salidas de dinero diferentes.", "ADD_EXPENSE", 3, 100),
            Mission("d1_m2", 1, "Crea 2 Categorías", "Dentro de \"Añadir Transacción\" (+), ve al final de las categorías y toca el botón \"NUEVA\"", "CREATE_CATEGORY", 2, 150),
            Mission("d2_m1", 2, "Nuevo Ingreso", "Registra un ingreso para sumar saldo a tus cuentas.", "ADD_INCOME", 1, 150),
            Mission("d2_m2", 2, "Auditor Financiero", "Busca 2 gastos antiguos, tócalos y edita algún detalle.", "EDIT_TRANSACTION", 2, 100),
            Mission("d3_m1", 3, "Visionario", "Ve a \"Metas\" y crea 2 objetivos de ahorro.", "CREATE_GOAL", 2, 150),
            Mission("d3_m2", 3, "Primeros Pasos", "Entra a una Meta y usa \"Agregar Dinero\" 2 veces para sumar ahorros.", "ADD_SAVINGS", 2, 100),
            Mission("d4_m1", 4, "Libreta de Deudas", "Registra 2 deudas nuevas en el módulo de Préstamos.", "CREATE_DEBT", 2, 150),
            Mission("d4_m2", 4, "Al Día", "Selecciona una deuday registra 2 pagos o abonos.", "PAY_DEBT", 2, 100),
            Mission("d5_m1", 5, "Gasto Romántico", "Registra cualquier gasto e incluye el emoji ❤️ en la nota o nombre.", "ADD_EXPENSE_LOVE", 1, 200),
            Mission("d5_m2", 5, "Investigador", "Ve a Movimientos y usa la lupa o filtros 3 veces para buscar gastos.", "FILTER_TRANSACTIONS", 3, 100),
            Mission("d6_m1", 6, "Planificación", "Crea una \"Lista de Compras\" y agrégale al menos 5 productos.", "CREATE_SHOPPING_LIST", 1, 150),
            Mission("d6_m2", 6, "Carrito Lleno", "Dentro de tu lista, marca 5 casillas de productos como \"comprados\".", "COMPLETE_SHOPPING_ITEM", 5, 150),
            Mission("d7_m1", 7, "Reporte PDF", "Ve a Reportes e imprime/descarga el balance del mes en PDF.", "EXPORT_PDF", 1, 200),
            Mission("d7_m2", 7, "Data Excel", "Exporta tus movimientos a Excel desde el menú de Reportes.", "EXPORT_EXCEL", 1, 200),
            Mission("d8_m1", 8, "Explorador", "Entra al módulo \"Eventos\" para ver tus proyecciones financieras.", "VISIT_EVENTS", 1, 100),
            Mission("d8_m2", 8, "Futurista", "Programa 2 movimientos futuros en Eventos.", "CREATE_FUTURE_INCOME", 2, 150),
            Mission("d9_m1", 9, "Gran Final", "¡Sobreviviste! Comparte tu insignia de logro en WhatsApp o Redes.", "SHARE_ACHIEVEMENT", 1, 300)
        )
    }

    fun getGamificationStateFlow(userId: String): Flow<GamificationState?> {
        return userGamificationDao.getGamificationStateFlow(userId).map { it?.toDomainModel() }
    }

    suspend fun getGamificationState(userId: String): GamificationState? {
        return userGamificationDao.getGamificationState(userId)?.toDomainModel()
    }

    suspend fun initializeStateIfMissing(userId: String): GamificationState {
        val existing = userGamificationDao.getGamificationState(userId)
        if (existing != null) {
            return existing.toDomainModel()
        }
        val newState = GamificationState(
            userId = userId,
            currentDay = 1
        )
        userGamificationDao.insertGamificationState(newState.toEntity())
        return newState
    }

    suspend fun checkMission(userId: String, action: String) {
        val state = getGamificationState(userId) ?: initializeStateIfMissing(userId)
        
        // Find all missions matching this action that the user has not completed yet
        val activeMissions = DAILY_MISSIONS.filter { it.targetAction == action && !state.completedMissions.contains(it.id) }
        if (activeMissions.isEmpty()) return

        val newProgress = state.missionProgress.toMutableMap()
        val newCompleted = state.completedMissions.toMutableList()
        var updated = false

        for (mission in activeMissions) {
            if (newCompleted.contains(mission.id)) continue
            val currentProgress = (newProgress[mission.id] ?: 0) + 1
            newProgress[mission.id] = currentProgress
            updated = true
            if (currentProgress >= mission.countRequired) {
                if (!newCompleted.contains(mission.id)) {
                    newCompleted.add(mission.id)
                }
            }
        }

        if (updated) {
            val updatedState = state.copy(
                missionProgress = newProgress,
                completedMissions = newCompleted
            )
            userGamificationDao.insertGamificationState(updatedState.toEntity())
        }
    }

    suspend fun claimMissionXP(userId: String, missionId: String) {
        val state = getGamificationState(userId) ?: return
        if (state.completedMissions.contains(missionId) && !state.claimedMissions.contains(missionId)) {
            val newClaimed = state.claimedMissions.toMutableList()
            newClaimed.add(missionId)
            
            val updated = state.copy(
                claimedMissions = newClaimed
            )
            userGamificationDao.insertGamificationState(updated.toEntity())
        }
    }

    suspend fun unlockVaultItem(userId: String, itemId: String, cost: Long) {
        val state = getGamificationState(userId) ?: return
        if (!state.unlockedItems.contains(itemId)) {
            val newUnlocked = state.unlockedItems.toMutableList()
            newUnlocked.add(itemId)
            val updated = state.copy(
                unlockedItems = newUnlocked,
                spentAP = state.spentAP + cost
            )
            userGamificationDao.insertGamificationState(updated.toEntity())
        }
    }

    suspend fun advanceDayDebug(userId: String) {
        val state = getGamificationState(userId) ?: return
        val nextDay = (state.currentDay % 9) + 1
        val updated = state.copy(currentDay = nextDay)
        userGamificationDao.insertGamificationState(updated.toEntity())
    }

    suspend fun setIntroSeen(userId: String) {
        val state = getGamificationState(userId) ?: return
        val updated = state.copy(hasSeenIntro = true)
        userGamificationDao.insertGamificationState(updated.toEntity())
    }

    suspend fun claimPrize(userId: String) {
        val state = getGamificationState(userId) ?: return
        val updated = state.copy(hasClaimedPrize = true)
        userGamificationDao.insertGamificationState(updated.toEntity())
    }
}
