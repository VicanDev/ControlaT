package lat.contro.app.utils

import java.time.LocalDate
import java.util.Locale

data class ParsedReceipt(
    val merchantName: String?,
    val totalAmount: Double?,
    val currency: String = "PEN",
    val date: LocalDate?,
    val rawText: String,
    val documentNumber: String? = null,
    val ruc: String? = null
)

object ReceiptParser {

    /**
     * Parses raw OCR text extracted from a physical receipt or ticket (On-Device).
     * Extracts store name, total amount, date, currency, and document number.
     */
    fun parseReceiptText(rawText: String): ParsedReceipt {
        if (rawText.isBlank()) {
            return ParsedReceipt(null, null, "PEN", null, rawText)
        }

        val lines = rawText.split("\n").map { it.trim() }.filter { it.isNotBlank() }

        // 1. MERCHANT NAME: Top 1-5 lines that don't contain RUC, Boleta, Factura
        val merchantCandidate = lines.take(5).firstOrNull { line ->
            val lower = line.lowercase(Locale.getDefault())
            !lower.contains("ruc") &&
            !lower.contains("boleta") &&
            !lower.contains("factura") &&
            !lower.contains("ticket") &&
            !lower.contains("comprobante") &&
            !lower.contains("fecha") &&
            !lower.contains("caja") &&
            line.any { it.isLetter() } &&
            line.length in 3..45
        }

        // 2. TOTAL AMOUNT: Find line with "TOTAL", "IMP TOTAL", "SUMA", "S/", "$"
        var totalAmount: Double? = null
        var currency = "PEN"

        val totalRegex = Regex("""(?:total|imp\.?\s*total|importe|suma|monto|cobrado|pagado|s/|\$)\s*:?\s*(?:s/\.?|usd|\$|pen)?\s*([\d.,]+)""", RegexOption.IGNORE_CASE)
        val allTotalMatches = lines.mapNotNull { line ->
            val match = totalRegex.find(line)
            if (match != null) {
                val numStr = match.groupValues[1].replace(",", ".")
                val d = numStr.toDoubleOrNull()
                if (d != null && d > 0 && d < 100000) d else null
            } else null
        }

        if (allTotalMatches.isNotEmpty()) {
            totalAmount = allTotalMatches.maxOrNull()
        } else {
            // Fallback: look for the highest numerical value in decimal format (e.g. 35.50)
            val numberRegex = Regex("""\b(\d+[.,]\d{2})\b""")
            val candidates = lines.mapNotNull { line ->
                val m = numberRegex.find(line)
                m?.groupValues?.get(1)?.replace(",", ".")?.toDoubleOrNull()
            }.filter { it in 0.5..50000.0 }

            if (candidates.isNotEmpty()) {
                totalAmount = candidates.maxOrNull()
            }
        }

        // Currency identification
        if (rawText.contains("$") || rawText.contains("USD", ignoreCase = true) || rawText.contains("dolares", ignoreCase = true)) {
            currency = "USD"
        }

        // 3. DATE
        val extractedDate = NlpDateParser.parseSpanishDate(rawText)

        // 4. RUC (11 digits starting with 10 or 20 for Peru)
        val rucMatch = Regex("""\b(10|20)\d{9}\b""").find(rawText)
        val ruc = rucMatch?.value

        // 5. DOCUMENT NUMBER (e.g. B001-0001234 or F001-12345)
        val docNumMatch = Regex("""\b([BF]\d{3}[-\s]?\d{1,8})\b""", RegexOption.IGNORE_CASE).find(rawText)
        val docNumber = docNumMatch?.value

        return ParsedReceipt(
            merchantName = merchantCandidate,
            totalAmount = totalAmount,
            currency = currency,
            date = extractedDate,
            rawText = rawText,
            documentNumber = docNumber,
            ruc = ruc
        )
    }
}
