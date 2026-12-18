package lat.contro.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow
import lat.contro.app.data.local.entity.AccountSnapshotEntity

@Dao
interface AccountSnapshotDao {
    @Query("SELECT * FROM account_snapshots WHERE accountId = :accountId ORDER BY snapshotDate ASC")
    fun getSnapshotsForAccount(accountId: String): Flow<List<AccountSnapshotEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSnapshots(snapshots: List<AccountSnapshotEntity>)

    @Query("DELETE FROM account_snapshots")
    suspend fun clearAll()
}
