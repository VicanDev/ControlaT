package lat.contro.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.entity.BudgetEntity

@Dao
interface BudgetDao {
    @Query("SELECT * FROM budgets WHERE SUBSTR(month, 1, 7) = SUBSTR(:month, 1, 7) AND world = :world ORDER BY id ASC")
    fun getBudgetsFlow(month: String, world: String): Flow<List<BudgetEntity>>

    @Query("SELECT * FROM budgets WHERE SUBSTR(month, 1, 7) = SUBSTR(:month, 1, 7) ORDER BY id ASC")
    fun getBudgetsForMonthFlow(month: String): Flow<List<BudgetEntity>>

    @Query("SELECT * FROM budgets WHERE SUBSTR(month, 1, 7) = SUBSTR(:month, 1, 7) ORDER BY id ASC")
    suspend fun getBudgetsForMonthOnce(month: String): List<BudgetEntity>

    @Query("SELECT * FROM budgets ORDER BY id ASC")
    suspend fun getAllBudgetsOnce(): List<BudgetEntity>

    @Query("SELECT * FROM budgets WHERE SUBSTR(month, 1, 7) = SUBSTR(:month, 1, 7) AND userId = :userId AND world = :world ORDER BY id ASC")
    fun getBudgetsForUserFlow(userId: String, month: String, world: String): Flow<List<BudgetEntity>>

    @Query("SELECT * FROM budgets WHERE SUBSTR(month, 1, 7) = SUBSTR(:month, 1, 7) AND userId IN (:userIds) ORDER BY id ASC")
    fun getBudgetsByUsersFlow(userIds: List<String>, month: String): Flow<List<BudgetEntity>>

    @Query("SELECT * FROM budgets WHERE id = :id LIMIT 1")
    suspend fun getBudgetById(id: String): BudgetEntity?

    @Query("SELECT * FROM budgets WHERE isSynced = 0")
    suspend fun getUnsyncedBudgets(): List<BudgetEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBudgets(budgets: List<BudgetEntity>)

    @Query("DELETE FROM budgets WHERE id = :id")
    suspend fun deleteBudgetById(id: String)

    @Query("DELETE FROM budgets")
    suspend fun clearAll()
}
