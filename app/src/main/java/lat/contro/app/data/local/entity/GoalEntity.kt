package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Goal

@Entity(tableName = "goals")
data class GoalEntity(
    @PrimaryKey val id: String,
    val createdAt: String?,
    val userId: String,
    val name: String,
    val targetAmount: Double,
    val currentAmount: Double,
    val deadline: String?,
    val emoji: String?,
    val currency: String?,
    val world: String,
    val isAutoSave: Boolean = false,
    val autoSaveAmount: Double? = null,
    val autoSaveFrequency: String? = "monthly",
    val autoSaveDay: Int? = 1,
    val autoSaveAccountId: String? = null,
    val autoSaveLastExecuted: String? = null,
    val partnerIsAutoSave: Boolean = false,
    val partnerAutoSaveAmount: Double? = null,
    val partnerAutoSaveFrequency: String? = "monthly",
    val partnerAutoSaveDay: Int? = 1,
    val partnerAutoSaveAccountId: String? = null,
    val partnerAutoSaveLastExecuted: String? = null,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = Goal(
        id = id,
        createdAt = createdAt,
        userId = userId,
        name = name,
        targetAmount = targetAmount,
        currentAmount = currentAmount,
        deadline = deadline,
        emoji = emoji,
        currency = currency ?: "PEN",
        world = world,
        isAutoSave = isAutoSave,
        autoSaveAmount = autoSaveAmount,
        autoSaveFrequency = autoSaveFrequency,
        autoSaveDay = autoSaveDay,
        autoSaveAccountId = autoSaveAccountId,
        autoSaveLastExecuted = autoSaveLastExecuted,
        partnerIsAutoSave = partnerIsAutoSave,
        partnerAutoSaveAmount = partnerAutoSaveAmount,
        partnerAutoSaveFrequency = partnerAutoSaveFrequency,
        partnerAutoSaveDay = partnerAutoSaveDay,
        partnerAutoSaveAccountId = partnerAutoSaveAccountId,
        partnerAutoSaveLastExecuted = partnerAutoSaveLastExecuted
    )
}

fun Goal.toEntity(isSynced: Boolean) = GoalEntity(
    id = id,
    createdAt = createdAt,
    userId = userId,
    name = name,
    targetAmount = targetAmount,
    currentAmount = currentAmount,
    deadline = deadline,
    emoji = emoji,
    currency = currency ?: "PEN",
    world = world,
    isAutoSave = isAutoSave,
    autoSaveAmount = autoSaveAmount,
    autoSaveFrequency = autoSaveFrequency,
    autoSaveDay = autoSaveDay,
    autoSaveAccountId = autoSaveAccountId,
    autoSaveLastExecuted = autoSaveLastExecuted,
    partnerIsAutoSave = partnerIsAutoSave,
    partnerAutoSaveAmount = partnerAutoSaveAmount,
    partnerAutoSaveFrequency = partnerAutoSaveFrequency,
    partnerAutoSaveDay = partnerAutoSaveDay,
    partnerAutoSaveAccountId = partnerAutoSaveAccountId,
    partnerAutoSaveLastExecuted = partnerAutoSaveLastExecuted,
    isSynced = isSynced
)
