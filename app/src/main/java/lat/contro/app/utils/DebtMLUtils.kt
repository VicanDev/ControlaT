package lat.contro.app.utils

import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.DebtStatus
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.Locale

data class ContactStatistics(
    val totalDebts: Int,
    val paidOnTime: Int,
    val paidLate: Int,
    val neverPaid: Int,
    val averageDaysToPayment: Int,
    val trustScore: Int
)

data class DebtSmartSuggestion(
    val suggestedAmount: Double?,
    val suggestedDueDate: String?,
    val trustScore: Int,
    val amountReasoning: String?,
    val dateReasoning: String
)

object DebtMLUtils {

    fun calculateContactStats(person: String, allDebts: List<Debt>): ContactStatistics {
        val trimmed = person.trim()
        if (trimmed.isEmpty()) {
            return ContactStatistics(0, 0, 0, 0, 0, 50)
        }

        val personDebts = allDebts.filter {
            it.person.trim().equals(trimmed, ignoreCase = true)
        }

        val totalDebts = personDebts.size
        val today = LocalDate.now()

        var paidOnTime = 0
        var paidLate = 0
        var neverPaid = 0
        val daysList = mutableListOf<Long>()

        for (debt in personDebts) {
            val due = parseLocalDate(debt.dueDate)
            val paid = parseLocalDate(debt.paidAt)
            val created = parseLocalDate(debt.createdAt.take(10)) ?: parseLocalDate(debt.startDate)

            if (debt.status == DebtStatus.PAID && paid != null) {
                if (due != null) {
                    if (!paid.isAfter(due)) {
                        paidOnTime++
                    } else {
                        paidLate++
                    }
                } else {
                    paidOnTime++
                }

                if (created != null) {
                    val days = ChronoUnit.DAYS.between(created, paid).coerceAtLeast(0)
                    daysList.add(days)
                }
            } else if (debt.status == DebtStatus.PENDING || debt.status == DebtStatus.ACTIVE) {
                if (due != null && due.isBefore(today)) {
                    neverPaid++
                }
            }
        }

        val avgDays = if (daysList.isNotEmpty()) {
            (daysList.sum().toDouble() / daysList.size).toInt()
        } else {
            0
        }

        var trustScore = 50
        trustScore += paidOnTime * 10
        trustScore -= paidLate * 5
        trustScore -= neverPaid * 15
        trustScore = trustScore.coerceIn(0, 100)

        return ContactStatistics(
            totalDebts = totalDebts,
            paidOnTime = paidOnTime,
            paidLate = paidLate,
            neverPaid = neverPaid,
            averageDaysToPayment = avgDays,
            trustScore = trustScore
        )
    }

    fun suggestDueDate(person: String, historicalDebts: List<Debt>): Pair<String, String> {
        val trimmed = person.trim()
        val personHistory = historicalDebts.filter {
            it.person.trim().equals(trimmed, ignoreCase = true) &&
                    it.status == DebtStatus.PAID &&
                    !it.paidAt.isNullOrBlank()
        }

        val today = LocalDate.now()

        if (personHistory.isEmpty()) {
            val defaultDate = today.plusDays(30).toString()
            return defaultDate to "Sin historial. Sugerencia estándar: 30 días"
        }

        val daysToPayment = personHistory.mapNotNull { d ->
            val created = parseLocalDate(d.createdAt.take(10)) ?: parseLocalDate(d.startDate)
            val paid = parseLocalDate(d.paidAt)
            if (created != null && paid != null) {
                ChronoUnit.DAYS.between(created, paid).coerceAtLeast(0)
            } else null
        }

        val avgDays = if (daysToPayment.isNotEmpty()) {
            daysToPayment.sum().toDouble() / daysToPayment.size
        } else {
            30.0
        }

        val bufferDays = (avgDays * 0.1).toLong()
        val suggestedDate = today.plusDays((avgDays.toLong() + bufferDays).coerceAtLeast(1))
        val count = personHistory.size
        val reasoning = "Basado en $count ${if (count == 1) "pago previo" else "pagos previos"}, suele pagar en ${avgDays.toInt()} días."

        return suggestedDate.toString() to reasoning
    }

    fun suggestAmount(person: String, historicalDebts: List<Debt>): Pair<Double?, String> {
        val trimmed = person.trim()
        val personHistory = historicalDebts.filter {
            it.person.trim().equals(trimmed, ignoreCase = true)
        }

        if (personHistory.isEmpty()) {
            return null to "Sin historial previo"
        }

        val amounts = personHistory.map { it.totalAmount }
        val avgAmount = amounts.sum() / amounts.size

        // Frequency mode
        val frequency = amounts.groupingBy { it }.eachCount()
        val modeEntry = frequency.maxByOrNull { it.value }

        if (modeEntry != null && modeEntry.value > 1) {
            val modeVal = modeEntry.key
            val count = modeEntry.value
            return modeVal to "Suele pedir %,.2f ($count veces)".format(Locale.getDefault(), modeVal)
        }

        return avgAmount to "Promedio de préstamos: %,.2f".format(Locale.getDefault(), avgAmount)
    }

    fun getSmartSuggestions(person: String, allDebts: List<Debt>): DebtSmartSuggestion? {
        val trimmed = person.trim()
        if (trimmed.length < 2) return null

        val stats = calculateContactStats(trimmed, allDebts)
        val (dueDate, dateReason) = suggestDueDate(trimmed, allDebts)
        val (amount, amountReason) = suggestAmount(trimmed, allDebts)

        return DebtSmartSuggestion(
            suggestedAmount = amount,
            suggestedDueDate = dueDate,
            trustScore = stats.trustScore,
            amountReasoning = amountReason,
            dateReasoning = dateReason
        )
    }

    fun getTrustLabel(score: Int): String {
        return when {
            score >= 75 -> "Excelente"
            score >= 50 -> "Confiable"
            else -> "Precaución"
        }
    }

    private fun parseLocalDate(dateStr: String?): LocalDate? {
        if (dateStr.isNullOrBlank()) return null
        return try {
            val clean = if (dateStr.length >= 10) dateStr.substring(0, 10) else dateStr
            LocalDate.parse(clean)
        } catch (_: Exception) {
            null
        }
    }
}
