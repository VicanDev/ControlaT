package lat.contro.app.utils

import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

object DateTimeUtils {
    private val timeFormatter: DateTimeFormatter = DateTimeFormatter.ofPattern("hh:mm a", Locale.getDefault())

    /**
     * Formats an ISO-8601 UTC timestamp (e.g. "2026-09-21T18:05:22.450Z")
     * into the local device time (e.g. "06:05 PM").
     */
    fun formatTimeLocal(isoTimestamp: String?): String {
        if (isoTimestamp.isNullOrBlank()) return ""
        return try {
            val instant = Instant.parse(isoTimestamp)
            val zonedDateTime = instant.atZone(ZoneId.systemDefault())
            zonedDateTime.format(timeFormatter).uppercase(Locale.getDefault())
        } catch (_: Exception) {
            try {
                val cleaned = if (isoTimestamp.contains(".")) {
                    isoTimestamp.substringBefore(".") + "Z"
                } else if (!isoTimestamp.endsWith("Z") && !isoTimestamp.contains("+") && !isoTimestamp.contains("-", ignoreCase = true)) {
                    "${isoTimestamp}Z"
                } else {
                    isoTimestamp
                }
                val instant = Instant.parse(cleaned)
                val zonedDateTime = instant.atZone(ZoneId.systemDefault())
                zonedDateTime.format(timeFormatter).uppercase(Locale.getDefault())
            } catch (_: Exception) {
                ""
            }
        }
    }
}
