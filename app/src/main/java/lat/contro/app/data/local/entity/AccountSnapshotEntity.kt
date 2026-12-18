package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.AccountSnapshot

@Entity(tableName = "account_snapshots")
data class AccountSnapshotEntity(
    @PrimaryKey
    val id: String,
    val accountId: String,
    val balanceAtSnapshot: Double,
    val snapshotDate: String,
    val createdAt: String,
    val updatedAt: String
) {
    fun toDomainModel(): AccountSnapshot {
        return AccountSnapshot(
            id = id,
            accountId = accountId,
            balanceAtSnapshot = balanceAtSnapshot,
            snapshotDate = snapshotDate,
            createdAt = createdAt,
            updatedAt = updatedAt
        )
    }
}

fun AccountSnapshot.toEntity(): AccountSnapshotEntity {
    return AccountSnapshotEntity(
        id = id,
        accountId = accountId,
        balanceAtSnapshot = balanceAtSnapshot,
        snapshotDate = snapshotDate,
        createdAt = createdAt,
        updatedAt = updatedAt
    )
}
