package lat.contro.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey
import lat.contro.app.domain.model.Event

@Entity(tableName = "events")
data class EventEntity(
    @PrimaryKey val id: String,
    val userId: String,
    val name: String,
    val icon: String?,
    val budget: Double?,
    val currency: String,
    val startDate: String?,
    val endDate: String?,
    val status: String,
    val createdAt: String,
    val world: String,
    val isSynced: Boolean = false
) {
    fun toDomainModel() = Event(
        id = id,
        userId = userId,
        name = name,
        icon = icon,
        budget = budget,
        currency = currency,
        startDate = startDate,
        endDate = endDate,
        status = status,
        createdAt = createdAt,
        world = world
    )
}

fun Event.toEntity(isSynced: Boolean) = EventEntity(
    id = id,
    userId = userId,
    name = name,
    icon = icon,
    budget = budget,
    currency = currency,
    startDate = startDate,
    endDate = endDate,
    status = status,
    createdAt = createdAt ?: "",
    world = world,
    isSynced = isSynced
)
