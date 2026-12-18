package lat.contro.app.utils

import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.TransactionType
import java.text.Normalizer
import java.util.Locale

data class ExtractedAmount(
    val amount: Double?,
    val currency: String?,
    val cleanedText: String
)

object NlpUtils {

    // ─── Accent Removal / Text Normalization ───────────────────────────────────
    fun normalize(text: String): String {
        val nfd = Normalizer.normalize(text.lowercase(Locale.ROOT), Normalizer.Form.NFD)
        return Regex("\\p{InCombiningDiacriticalMarks}+")
            .replace(nfd, "")
            .replace(Regex("[^a-z0-9\\s.,]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    fun normalizeText(text: String): String = normalize(text)

    fun detectCategory(text: String): String? {
        val normText = normalize(text)
        for ((groupSlug, keywords) in CATEGORY_KEYWORD_MAP) {
            val hasKeyword = keywords.any { kw ->
                Regex("\\b" + Regex.escape(kw) + "\\b").containsMatchIn(normText)
            }
            if (hasKeyword) {
                return when (groupSlug) {
                    "food" -> "Comida"
                    "transport" -> "Transporte"
                    "utilities" -> "Servicios"
                    "shopping" -> "Compras"
                    "entertainment" -> "Entretenimiento"
                    "health" -> "Salud"
                    "education" -> "Educación"
                    else -> null
                }
            }
        }
        return null
    }

    fun detectTransactionType(text: String): TransactionType {
        val norm = normalize(text)
        val incomeKeywords = listOf(
            "ingreso", "cobre", "cobrado", "recibi", "recibido", "me pagaron",
            "sueldo", "salario", "ganancia", "venta", "vendi", "deposito"
        )
        for (keyword in incomeKeywords) {
            if (Regex("\\b" + Regex.escape(keyword) + "\\b").containsMatchIn(norm)) {
                return TransactionType.INCOME
            }
        }
        return TransactionType.EXPENSE
    }

    // ─── Number Words to Digits ────────────────────────────────────────────────
    private val UNITS = mapOf(
        "cero" to 0.0, "un" to 1.0, "uno" to 1.0, "una" to 1.0,
        "dos" to 2.0, "tres" to 3.0, "cuatro" to 4.0, "cinco" to 5.0,
        "seis" to 6.0, "siete" to 7.0, "ocho" to 8.0, "nueve" to 9.0,
        "diez" to 10.0, "once" to 11.0, "doce" to 12.0, "trece" to 13.0,
        "catorce" to 14.0, "quince" to 15.0, "dieciseis" to 16.0,
        "diecisiete" to 17.0, "dieciocho" to 18.0, "diecinueve" to 19.0,
        "veinte" to 20.0, "veintiuno" to 21.0, "veintidos" to 22.0,
        "veintitres" to 23.0, "veinticuatro" to 24.0, "veinticinco" to 25.0,
        "veintiseis" to 26.0, "veintisiete" to 27.0, "veintiocho" to 28.0,
        "veintinueve" to 29.0
    )

    private val TENS = mapOf(
        "treinta" to 30.0, "cuarenta" to 40.0, "cincuenta" to 50.0,
        "sesenta" to 60.0, "setenta" to 70.0, "ochenta" to 80.0,
        "noventa" to 90.0
    )

    private val HUNDREDS = mapOf(
        "cien" to 100.0, "ciento" to 100.0, "doscientos" to 200.0,
        "trescientos" to 300.0, "cuatrocientos" to 400.0, "quinientos" to 500.0,
        "seiscientos" to 600.0, "setecientos" to 700.0, "ochocientos" to 800.0,
        "novecientos" to 900.0
    )

    fun parseSpanishWordNumber(text: String): Double? {
        val norm = normalize(text)
        if (norm.isBlank()) return null

        // 1. Direct unit
        UNITS[norm]?.let { return it }
        TENS[norm]?.let { return it }
        HUNDREDS[norm]?.let { return it }
        if (norm == "mil") return 1000.0

        // 2. Compound "treinta y cinco", "cincuenta y ocho"
        val compoundTens = Regex("\\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\\s+y\\s+(uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\\b")
        val compMatch = compoundTens.find(norm)
        if (compMatch != null) {
            val ten = TENS[compMatch.groupValues[1]] ?: 0.0
            val unit = UNITS[compMatch.groupValues[2]] ?: 0.0
            return ten + unit
        }

        // 3. Hundreds compound "ciento cincuenta", "doscientos veinte"
        val hundredComp = Regex("\\b(ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos)\\s+(.+)")
        val hMatch = hundredComp.find(norm)
        if (hMatch != null) {
            val hVal = HUNDREDS[hMatch.groupValues[1]] ?: 0.0
            val rest = parseSpanishWordNumber(hMatch.groupValues[2]) ?: 0.0
            return hVal + rest
        }

        // 4. Thousands "mil quinientos", "dos mil"
        val thousandsRegex = Regex("(?:(un|uno|dos|tres|cuatro|cinco|diez|veinte)\\s+)?mil(?:\\s+(.+))?")
        val thMatch = thousandsRegex.find(norm)
        if (thMatch != null) {
            val multStr = thMatch.groupValues[1]
            val multiplier = if (multStr.isNotBlank()) (UNITS[multStr] ?: 1.0) else 1.0
            val remainderStr = thMatch.groupValues[2]
            val remainder = if (remainderStr.isNotBlank()) (parseSpanishWordNumber(remainderStr) ?: 0.0) else 0.0
            return (multiplier * 1000.0) + remainder
        }

        return null
    }

    // ─── Amount Extraction (Digits & Words) ───────────────────────────────────
    fun extractAmount(text: String): ExtractedAmount {
        val norm = normalize(text)

        // 1. Check for "X con Y" / "X soles con Y centavos" (e.g., "12 con 50", "cinco con ochenta")
        val withCentsRegex = Regex("\\b(\\d+|[a-z]+)\\s*(?:soles?|pesos?|dolares?)?\\s+con\\s+(\\d+|[a-z]+)(?:\\s*centavos?)?\\b")
        val withCentsMatch = withCentsRegex.find(norm)
        if (withCentsMatch != null) {
            val wholePartStr = withCentsMatch.groupValues[1]
            val centsPartStr = withCentsMatch.groupValues[2]

            val wholeNum = wholePartStr.toDoubleOrNull() ?: parseSpanishWordNumber(wholePartStr)
            val centsNum = centsPartStr.toDoubleOrNull() ?: parseSpanishWordNumber(centsPartStr)

            if (wholeNum != null && centsNum != null) {
                val totalAmount = wholeNum + (centsNum / 100.0)
                val cleaned = text.replace(Regex(Regex.escape(withCentsMatch.value), RegexOption.IGNORE_CASE), "")
                return ExtractedAmount(totalAmount, "PEN", cleaned)
            }
        }

        // 2. Regular Digits: e.g. "12", "12.50", "S/ 24.90", "$50"
        val digitRegex = Regex("(?:s/\\.?\\s*|\\$\\s*|pen\\s*|usd\\s*)?(\\d+(?:[.,]\\d+)?)(?:\\s*(?:soles?|dolares?|pesos?|euros?|pen|usd))?", RegexOption.IGNORE_CASE)
        val digitMatch = digitRegex.find(text)
        if (digitMatch != null) {
            val rawNum = digitMatch.groupValues[1].replace(",", ".")
            val parsed = rawNum.toDoubleOrNull()
            if (parsed != null && parsed > 0) {
                var cur = "PEN"
                val matchVal = digitMatch.value.lowercase(Locale.ROOT)
                if (matchVal.contains("$") || matchVal.contains("usd") || matchVal.contains("dolar")) cur = "USD"
                else if (matchVal.contains("eur") || matchVal.contains("€")) cur = "EUR"

                val cleaned = text.replace(digitMatch.value, "").replace(Regex("\\s+"), " ").trim()
                return ExtractedAmount(parsed, cur, cleaned)
            }
        }

        // 3. Word numbers: e.g. "cinco soles", "veinticinco", "doce", "cien"
        val wordNumberRegex = Regex(
            "\\b(cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|mil)(?:\\s+y\\s+[a-z]+)?(?:\\s*(?:soles?|dolares?|pesos?|euros?))?\\b",
            RegexOption.IGNORE_CASE
        )
        val wordMatch = wordNumberRegex.find(norm)
        if (wordMatch != null) {
            val parsed = parseSpanishWordNumber(wordMatch.value.replace(Regex("\\s*(soles?|dolares?|pesos?|euros?)"), ""))
            if (parsed != null && parsed > 0) {
                var cur = "PEN"
                if (wordMatch.value.contains("dolar")) cur = "USD"
                else if (wordMatch.value.contains("euro")) cur = "EUR"

                // Find and remove matching token in original text
                val originalCleaned = text.replace(Regex("\\b" + Regex.escape(wordMatch.value) + "\\b", RegexOption.IGNORE_CASE), "")
                    .replace(Regex("\\s+"), " ")
                    .trim()
                return ExtractedAmount(parsed, cur, originalCleaned)
            }
        }

        return ExtractedAmount(null, null, text)
    }

    // ─── Semantic Category Matching ───────────────────────────────────────────
    private val CATEGORY_KEYWORD_MAP = mapOf(
        "food" to listOf(
            "almuerzo", "almuerzos", "desayuno", "cena", "comida", "comidas", "lonche",
            "restaurante", "restaurant", "chifa", "polleria", "cevicheria", "sangucheria",
            "menu", "hamburguesa", "pizza", "ceviche", "pollo", "arroz", "pan", "leche",
            "huevos", "cafe", "gaseosa", "delivery", "rappi", "pedidosya", "bembos", "kfc",
            "mcdonalds", "norkys", "pardos", "la lucha", "starbucks", "panaderia", "pasteleria",
            "torta", "galletas", "chocolate", "dulces", "piqueo", "mercado", "supermercado",
            "plaza vea", "metro", "tottus", "wong", "vivanda", "mass", "makro"
        ),
        "transport" to listOf(
            "pasaje", "pasajes", "taxi", "uber", "cabify", "didi", "indriver", "beat",
            "bus", "combi", "colectivo", "micro", "metro", "tren", "metropolitano", "corredor",
            "gasolina", "combustible", "grifo", "petroleo", "glp", "gnv", "peaje", "cochera",
            "estacionamiento", "parqueo", "lavado", "mecanico", "taller", "llanta", "soat",
            "avion", "vuelo", "latam", "sky", "jetsmart", "aeropuerto", "moto", "bicicleta"
        ),
        "utilities" to listOf(
            "luz", "electricidad", "enel", "edelnor", "agua", "sedapal", "sedalib",
            "internet", "claro", "movistar", "entel", "bitel", "cable", "directv",
            "gas", "calidda", "balon de gas", "recarga", "saldo", "telefono", "celular",
            "fibra", "wifi", "alquiler", "renta", "mantenimiento"
        ),
        "shopping" to listOf(
            "ropa", "zapatos", "zapatillas", "polo", "pantalon", "jean", "camisa",
            "casaca", "chompa", "tienda", "mall", "centro comercial", "jockey plaza",
            "real plaza", "mega plaza", "saga", "ripley", "oechsle", "falabella",
            "platanitos", "bata", "audifonos", "cargador", "teclado", "mouse", "laptop"
        ),
        "entertainment" to listOf(
            "cine", "pelicula", "cineplanet", "cinemark", "netflix", "spotify",
            "disney", "hbo", "max", "prime", "youtube", "concierto", "fiesta",
            "bar", "cerveza", "tragos", "discoteca", "juego", "playstation", "steam"
        ),
        "health" to listOf(
            "farmacia", "medicina", "medicamento", "remedio", "pastillas", "doctor",
            "medico", "consulta", "clinica", "hospital", "dentista", "odontologo",
            "analisis", "inkafarma", "mifarma", "botica"
        ),
        "education" to listOf(
            "colegio", "universidad", "instituto", "pension", "matricula", "curso",
            "libro", "utiles", "cuaderno", "platzi", "udemy", "crehana", "certificacion"
        )
    )

    fun matchCategory(text: String, categories: List<Category>): Category? {
        if (categories.isEmpty()) return null
        val normText = normalize(text)

        // 1. Direct name match in user categories
        for (cat in categories) {
            val normCatName = normalize(cat.name)
            if (normCatName.length > 2 && normText.contains(normCatName)) {
                return cat
            }
        }

        // 2. Keyword dictionary match
        for ((groupSlug, keywords) in CATEGORY_KEYWORD_MAP) {
            val hasKeyword = keywords.any { kw ->
                Regex("\\b" + Regex.escape(kw) + "\\b").containsMatchIn(normText)
            }
            if (hasKeyword) {
                // Find category in user's list matching the group
                val matched = categories.firstOrNull { cat ->
                    val catNorm = normalize(cat.name)
                    val catSlug = cat.slug?.lowercase(Locale.ROOT) ?: ""
                    when (groupSlug) {
                        "food" -> catSlug.contains("food") || catSlug.contains("comida") || catNorm.contains("comida") || catNorm.contains("aliment") || catNorm.contains("restauran")
                        "transport" -> catSlug.contains("transport") || catNorm.contains("transport") || catNorm.contains("auto") || catNorm.contains("viaje")
                        "utilities" -> catSlug.contains("util") || catSlug.contains("serv") || catNorm.contains("servici") || catNorm.contains("hogar") || catNorm.contains("casa")
                        "shopping" -> catSlug.contains("shop") || catSlug.contains("compr") || catNorm.contains("compr") || catNorm.contains("ropa")
                        "entertainment" -> catSlug.contains("entert") || catSlug.contains("ocio") || catNorm.contains("entreten") || catNorm.contains("ocio") || catNorm.contains("divers")
                        "health" -> catSlug.contains("health") || catSlug.contains("salud") || catNorm.contains("salud") || catNorm.contains("medic")
                        "education" -> catSlug.contains("educ") || catNorm.contains("educa") || catNorm.contains("estudio")
                        else -> false
                    }
                }
                if (matched != null) return matched
            }
        }

        return null
    }

    // ─── Account Matching ─────────────────────────────────────────────────────
    fun matchAccount(text: String, accounts: List<Account>): Account? {
        if (accounts.isEmpty()) return null
        val normText = normalize(text)

        val bankAliases = mapOf(
            "bcp" to listOf("bcp", "credito", "banco de credito"),
            "yape" to listOf("yape", "yapee", "yapearon"),
            "plin" to listOf("plin"),
            "bbva" to listOf("bbva", "continental"),
            "interbank" to listOf("interbank", "ibk"),
            "scotiabank" to listOf("scotiabank", "scotia"),
            "banbif" to listOf("banbif"),
            "falabella" to listOf("falabella", "cmr"),
            "efectivo" to listOf("efectivo", "caja", "cash", "billete", "monedas")
        )

        for ((_, aliases) in bankAliases) {
            val mentionsAlias = aliases.any { alias ->
                Regex("\\b" + Regex.escape(alias) + "\\b").containsMatchIn(normText)
            }
            if (mentionsAlias) {
                val matched = accounts.firstOrNull { acc ->
                    val accNorm = normalize(acc.name)
                    aliases.any { accNorm.contains(it) }
                }
                if (matched != null) return matched
            }
        }

        // Direct user account name match
        for (acc in accounts) {
            val accNorm = normalize(acc.name)
            if (accNorm.length > 2 && Regex("\\b" + Regex.escape(accNorm) + "\\b").containsMatchIn(normText)) {
                return acc
            }
        }

        // Fallback to default or first active account
        return accounts.firstOrNull { it.isDefault == true } ?: accounts.firstOrNull { it.isActive != false } ?: accounts.firstOrNull()
    }

    // ─── Description Cleaning ─────────────────────────────────────────────────
    fun cleanDescription(
        rawText: String,
        extractedAmountStr: String,
        matchedCategoryName: String?,
        matchedAccountName: String?
    ): String {
        var clean = rawText

        // Remove extracted amount token
        if (extractedAmountStr.isNotBlank()) {
            clean = clean.replace(Regex("\\b" + Regex.escape(extractedAmountStr) + "\\b", RegexOption.IGNORE_CASE), " ")
        }

        // Remove filler verbs and prepositions
        val fillers = listOf(
            "gaste", "gasté", "gastado", "compre", "compré", "pague", "pagué",
            "cobre", "cobré", "recibi", "recibí", "ingreso", "ingresó",
            "en", "de", "por", "con", "un", "una", "unos", "unas", "el", "la", "los", "las",
            "soles", "sol", "pesos", "dolares", "dólares", "euros",
            "ayer", "anteayer", "hoy", "hace", "dias", "días",
            "tambien", "también", "ademas", "además", "luego", "despues", "después"
        )

        for (filler in fillers) {
            clean = clean.replace(Regex("\\b" + Regex.escape(filler) + "\\b", RegexOption.IGNORE_CASE), " ")
        }

        // Remove matched bank name if mentioned (e.g., "bcp", "yape")
        val bankKeywords = listOf("bcp", "yape", "plin", "bbva", "interbank", "scotiabank", "efectivo")
        for (bk in bankKeywords) {
            clean = clean.replace(Regex("\\b" + Regex.escape(bk) + "\\b", RegexOption.IGNORE_CASE), " ")
        }

        clean = clean.replace(Regex("[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\\s]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()

        if (clean.isBlank()) {
            clean = matchedCategoryName ?: "Varios"
        }

        return clean.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ROOT) else it.toString() }
    }
}
