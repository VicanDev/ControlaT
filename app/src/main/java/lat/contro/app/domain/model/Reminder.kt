package lat.contro.app.domain.model

import kotlinx.serialization.Serializable

@Serializable
data class Reminder(
    val id: String,
    val userId: String,
    val title: String,
    val message: String,
    val time: String, // format "HH:mm" e.g. "20:00"
    val daysOfWeek: String, // comma-separated e.g. "1,2,3,4,5" (1=Monday, 7=Sunday). Empty = Daily.
    val isActive: Boolean,
    val type: String, // "daily_spend" | "budget_alert" | "debt_alert" | "custom"
    val createdAt: String
)
