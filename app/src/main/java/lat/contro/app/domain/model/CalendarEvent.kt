package lat.contro.app.domain.model

enum class CalendarEventType {
    SUBSCRIPTION, DEBT
}

enum class CalendarEventStatus {
    PENDING, PAID
}

data class CalendarEvent(
    val id: String,
    val type: CalendarEventType,
    val amount: Double,
    val dueDate: String, // YYYY-MM-DD
    val description: String,
    val status: CalendarEventStatus,
    val currency: String,
    val sourceId: String
)
