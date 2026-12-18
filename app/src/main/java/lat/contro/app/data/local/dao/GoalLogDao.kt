package lat.contro.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.entity.GoalLogEntity

@Dao
interface GoalLogDao {
    @Query("SELECT * FROM goal_logs WHERE goalId = :goalId ORDER BY createdAt DESC")
    fun getLogsForGoalFlow(goalId: String): Flow<List<GoalLogEntity>>

    @Query("SELECT * FROM goal_logs WHERE goalId = :goalId ORDER BY createdAt DESC")
    suspend fun getLogsForGoal(goalId: String): List<GoalLogEntity>

    @Query("SELECT * FROM goal_logs WHERE isSynced = 0")
    suspend fun getUnsyncedLogs(): List<GoalLogEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertLogs(logs: List<GoalLogEntity>)

    @Query("DELETE FROM goal_logs WHERE goalId = :goalId")
    suspend fun deleteLogsByGoalId(goalId: String)

    @Query("DELETE FROM goal_logs WHERE id = :id")
    suspend fun deleteLogById(id: String)

    @Query("DELETE FROM goal_logs")
    suspend fun clearAll()
}
