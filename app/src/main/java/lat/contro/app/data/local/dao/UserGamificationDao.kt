package lat.contro.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.entity.UserGamificationEntity

@Dao
interface UserGamificationDao {
    @Query("SELECT * FROM user_gamification WHERE userId = :userId")
    fun getGamificationStateFlow(userId: String): Flow<UserGamificationEntity?>

    @Query("SELECT * FROM user_gamification WHERE userId = :userId")
    suspend fun getGamificationState(userId: String): UserGamificationEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGamificationState(state: UserGamificationEntity)

    @Query("DELETE FROM user_gamification")
    suspend fun clearAll()
}
