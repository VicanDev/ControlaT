package lat.contro.app.utils

import java.time.LocalDate
import java.time.format.DateTimeParseException
import java.util.Locale

data class ExtractedDate(
    val date: LocalDate,
    val cleanedText: String
)

object NlpDateParser {

    fun parseSpanishDate(input: String): LocalDate? {
        val text = input.lowercase(Locale.getDefault()).trim()
        val now = LocalDate.now()

        // 1. RELATIVE DATES
        if (Regex("""\b(hoy|día de hoy|dia de hoy)\b""", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
            return now
        }

        if (Regex("""\bayer\b""", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
            return now.minusDays(1)
        }

        if (Regex("""\b(anteayer|antier)\b""", RegexOption.IGNORE_CASE).containsMatchIn(text)) {
            return now.minusDays(2)
        }

        // "hace X días"
        val daysAgoRegex = Regex("""hace\s+(\d+|un|una|dos|tres|cuatro|cinco|seis|siete)\s+(días|dias|día|dia)""", RegexOption.IGNORE_CASE)
        val daysAgoMatch = daysAgoRegex.find(text)
        if (daysAgoMatch != null) {
            val numStr = daysAgoMatch.groupValues[1]
            val numberMap = mapOf(
                "un" to 1, "una" to 1, "dos" to 2, "tres" to 3,
                "cuatro" to 4, "cinco" to 5, "seis" to 6, "siete" to 7
            )
            val days = numberMap[numStr] ?: numStr.toIntOrNull() ?: 0
            return now.minusDays(days.toLong())
        }

        // "hace X semanas"
        val weeksAgoRegex = Regex("""hace\s+(\d+|un|una)\s+(semana|semanas)""", RegexOption.IGNORE_CASE)
        val weeksAgoMatch = weeksAgoRegex.find(text)
        if (weeksAgoMatch != null) {
            val numStr = weeksAgoMatch.groupValues[1]
            val numberMap = mapOf("un" to 1, "una" to 1)
            val weeks = numberMap[numStr] ?: numStr.toIntOrNull() ?: 0
            return now.minusWeeks(weeks.toLong())
        }

        // 2. DAY OF WEEK
        val dayNames = mapOf(
            "domingo" to 7, "lunes" to 1, "martes" to 2, "miércoles" to 3, "miercoles" to 3,
            "jueves" to 4, "viernes" to 5, "sábado" to 6, "sabado" to 6
        )
        val dayRegex = Regex("""\b(este|el|pasado|último|ultimo|próximo|proximo)?\s?(domingo|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado)\b""", RegexOption.IGNORE_CASE)
        val dayMatch = dayRegex.find(text)
        if (dayMatch != null) {
            val modifier = dayMatch.groupValues[1].lowercase(Locale.getDefault())
            val dayName = dayMatch.groupValues[2].lowercase(Locale.getDefault())
            val targetDay = dayNames[dayName]

            if (targetDay != null) {
                val currentDay = now.dayOfWeek.value // 1 (Monday) to 7 (Sunday)
                var daysToSubtract = currentDay - targetDay

                if (modifier == "pasado" || modifier == "último" || modifier == "ultimo") {
                    if (daysToSubtract <= 0) daysToSubtract += 7
                } else if (modifier == "próximo" || modifier == "proximo") {
                    if (daysToSubtract >= 0) daysToSubtract -= 7
                } else {
                    // Default to last occurrence
                    if (daysToSubtract < 0) daysToSubtract += 7
                }
                return now.minusDays(daysToSubtract.toLong())
            }
        }

        // 3. SPECIFIC DATES - DD/MM/YYYY or DD/MM
        val slashDateRegex = Regex("""\b(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?\b""")
        val slashDateMatch = slashDateRegex.find(text)
        if (slashDateMatch != null) {
            val day = slashDateMatch.groupValues[1].toInt()
            val month = slashDateMatch.groupValues[2].toInt()
            val rawYear = slashDateMatch.groupValues[3]
            var year = if (rawYear.isNotEmpty()) rawYear.toInt() else now.year
            if (year < 100) year += 2000

            try {
                return LocalDate.of(year, month, day)
            } catch (e: Exception) {
                // Invalid date numbers
            }
        }

        // 4. SPECIFIC DATES - "DD de Month" or "Month DD"
        val monthNames = mapOf(
            "enero" to 1, "ene" to 1,
            "febrero" to 2, "feb" to 2,
            "marzo" to 3, "mar" to 3,
            "abril" to 4, "abr" to 4,
            "mayo" to 5, "may" to 5,
            "junio" to 6, "jun" to 6,
            "julio" to 7, "jul" to 7,
            "agosto" to 8, "ago" to 8,
            "septiembre" to 9, "sep" to 9, "sept" to 9,
            "octubre" to 10, "oct" to 10,
            "noviembre" to 11, "nov" to 11,
            "diciembre" to 12, "dic" to 12
        )

        val monthPattern1 = Regex("""\b(\d{1,2})\s+(?:de\s+)?(enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b""", RegexOption.IGNORE_CASE)
        val monthMatch1 = monthPattern1.find(text)
        if (monthMatch1 != null) {
            val day = monthMatch1.groupValues[1].toInt()
            val monthStr = monthMatch1.groupValues[2].lowercase(Locale.getDefault())
            val month = monthNames[monthStr]
            if (month != null) {
                try {
                    var year = now.year
                    val testDate = LocalDate.of(year, month, day)
                    if (testDate.isAfter(now)) {
                        year -= 1
                    }
                    return LocalDate.of(year, month, day)
                } catch (e: Exception) {}
            }
        }

        val monthPattern2 = Regex("""\b(enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\s+(\d{1,2})\b""", RegexOption.IGNORE_CASE)
        val monthMatch2 = monthPattern2.find(text)
        if (monthMatch2 != null) {
            val monthStr = monthMatch2.groupValues[1].lowercase(Locale.getDefault())
            val day = monthMatch2.groupValues[2].toInt()
            val month = monthNames[monthStr]
            if (month != null) {
                try {
                    var year = now.year
                    val testDate = LocalDate.of(year, month, day)
                    if (testDate.isAfter(now)) {
                        year -= 1
                    }
                    return LocalDate.of(year, month, day)
                } catch (e: Exception) {}
            }
        }

        return null
    }

    fun extractDateFromText(text: String): ExtractedDate {
        val parsedDate = parseSpanishDate(text)
        if (parsedDate == null) {
            return ExtractedDate(LocalDate.now(), text)
        }

        val cleaned = text
            .replace(Regex("""\b(hoy|ayer|anteayer|antier|hace\s+(?:\d+|un|una|dos|tres|cuatro|cinco|seis|siete)\s+(?:día|dias|semana|semanas))\b""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\b(este|el|pasado|último|ultimo|próximo|proximo)?\s?(domingo|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado)\b""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b"""), "")
            .replace(Regex("""\b\d{1,2}\s+(?:de\s+)?(?:enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\b""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\b(?:enero|feb|febrero|mar|marzo|abr|abril|may|mayo|jun|junio|jul|julio|ago|agosto|sep|sept|septiembre|oct|octubre|nov|noviembre|dic|diciembre)\s+\d{1,2}\b""", RegexOption.IGNORE_CASE), "")
            .replace(Regex("""\s+"""), " ")
            .trim()

        return ExtractedDate(parsedDate, cleaned)
    }

    fun parseDateLocal(dateStr: String): LocalDate {
        return try {
            LocalDate.parse(dateStr)
        } catch (e: DateTimeParseException) {
            val parts = dateStr.split("-").map { it.toIntOrNull() ?: 1 }
            if (parts.size >= 3) {
                LocalDate.of(parts[0], parts[1], parts[2])
            } else {
                LocalDate.now()
            }
        }
    }

    fun todayLocal(): String {
        return LocalDate.now().toString()
    }
}
