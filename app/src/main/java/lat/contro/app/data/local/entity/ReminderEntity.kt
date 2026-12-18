package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Reminder

@Entity(tableName = "reminders")
data class ReminderEntity(
    @PrimaryKey val id: String,
    val userId: String,
    val title: String,
    val message: String,
    val time: String,
    val daysOfWeek: String,
    val isActive: Boolean,
    val type: String,
    val createdAt: String,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = Reminder(
        id = id,
        userId = userId,
        title = title,
        message = message,
        time = time,
        daysOfWeek = daysOfWeek,
        isActive = isActive,
        type = type,
        createdAt = createdAt
    )
}

fun Reminder.toEntity(isSynced: Boolean) = ReminderEntity(
    id = id,
    userId = userId,
    title = title,
    message = message,
    time = time,
    daysOfWeek = daysOfWeek,
    isActive = isActive,
    type = type,
    createdAt = createdAt,
    isSynced = isSynced
)
