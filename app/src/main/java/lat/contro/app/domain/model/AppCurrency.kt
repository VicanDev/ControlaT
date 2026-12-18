package lat.contro.app.domain.model

data class AppCurrency(
    val code: String,
    val name: String,
    val flag: String,
    val symbol: String
)

object AppCurrencies {
    val ALL = listOf(
        AppCurrency("PEN", "Sol Peruano", "🇵🇪", "S/."),
        AppCurrency("USD", "Dólar (USA/Ecuador)", "🇺🇸", "$"),
        AppCurrency("EUR", "Euro (España/Europa)", "🇪🇺", "€"),
        AppCurrency("MXN", "Peso Mexicano", "🇲🇽", "$"),
        AppCurrency("COP", "Peso Colombiano", "🇨🇴", "$"),
        AppCurrency("CLP", "Peso Chileno", "🇨🇱", "$"),
        AppCurrency("ARS", "Peso Argentino", "🇦🇷", "$"),
        AppCurrency("BOB", "Boliviano", "🇧🇴", "Bs."),
        AppCurrency("DOP", "Peso Dominicano", "🇩🇴", "RD$"),
        AppCurrency("CRC", "Colón Costarricense", "🇨🇷", "₡"),
        AppCurrency("GTQ", "Quetzal", "🇬🇹", "Q"),
        AppCurrency("HNL", "Lempira", "🇭🇳", "L"),
        AppCurrency("NIO", "Córdoba", "🇳🇮", "C$"),
        AppCurrency("PYG", "Guaraní", "🇵🇾", "₲"),
        AppCurrency("UYU", "Peso Uruguayo", "🇺🇾", "$"),
        AppCurrency("VES", "Bolívar Venezolano", "🇻🇪", "Bs."),
        AppCurrency("PAB", "Balboa Panameño", "🇵🇦", "B/."),
        AppCurrency("BRL", "Real Brasileño", "🇧🇷", "R$"),
        AppCurrency("GBP", "Libra Esterlina", "🇬🇧", "£"),
        AppCurrency("CAD", "Dólar Canadiense", "🇨🇦", "C$"),
        AppCurrency("JPY", "Yen Japonés", "🇯🇵", "¥"),
        AppCurrency("CHF", "Franco Suizo", "🇨🇭", "Fr."),
        AppCurrency("CNY", "Yuan Chino", "🇨🇳", "¥"),
        AppCurrency("AUD", "Dólar Australiano", "🇦🇺", "A$")
    )

    val DEFAULT_RATES: Map<String, Double> = mapOf(
        "USD" to 1.000,
        "EUR" to 1.094,
        "GBP" to 1.273,
        "JPY" to 0.0067,
        "CHF" to 1.130,
        "CAD" to 0.714,
        "AUD" to 0.635,
        "CNY" to 0.138,
        "PEN" to 0.267,
        "MXN" to 0.059,
        "BRL" to 0.171,
        "COP" to 0.00025,
        "ARS" to 0.0011,
        "CLP" to 0.0010,
        "UYU" to 0.025,
        "PYG" to 0.00013,
        "BOB" to 0.145,
        "VES" to 0.027,
        "PAB" to 1.000,
        "GTQ" to 0.128,
        "HNL" to 0.040,
        "NIO" to 0.027,
        "CRC" to 0.0020,
        "DOP" to 0.017
    )

    fun findByCode(code: String?): AppCurrency {
        if (code.isNullOrBlank()) return ALL[0]
        return ALL.find { it.code.equals(code, ignoreCase = true) } 
            ?: AppCurrency(code.uppercase(), code.uppercase(), "🌐", code.uppercase())
    }

    fun format(amount: Double, code: String?): String {
        val curr = findByCode(code)
        return "${curr.symbol} ${String.format(java.util.Locale.US, "%,.2f", amount)}"
    }

    fun convertAmount(amount: Double, fromCurrency: String?, toCurrency: String?): Double {
        val from = fromCurrency?.uppercase()?.trim() ?: "PEN"
        val to = toCurrency?.uppercase()?.trim() ?: "PEN"
        if (from == to) return amount
        val rateFrom = DEFAULT_RATES[from] ?: 1.0
        val rateTo = DEFAULT_RATES[to] ?: 1.0
        val amountInUSD = amount * rateFrom
        val result = amountInUSD / rateTo
        return Math.round(result * 100.0) / 100.0
    }
}
