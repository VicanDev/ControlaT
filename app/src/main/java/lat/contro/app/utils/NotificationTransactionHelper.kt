package lat.contro.app.utils

import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.TransactionType

data class DetectedCategoryInfo(
    val slug: String,
    val name: String,
    val emoji: String
)

object NotificationTransactionHelper {

    /**
     * Clasifica semánticamente el gasto o ingreso basándose en el comercio,
     * concepto o texto completo de la notificación.
     */
    fun detectCategoryInfo(description: String, fullText: String = "", type: TransactionType): DetectedCategoryInfo {
        val lower = "$description $fullText".lowercase()

        if (type == TransactionType.INCOME) {
            return DetectedCategoryInfo("salary", "Ingreso", "💰")
        }

        return when {
            // 🍔 Alimentación y Restaurantes
            lower.contains("restaurante") || lower.contains("comida") || lower.contains("pizza")
                    || lower.contains("pollería") || lower.contains("polleria") || lower.contains("burger")
                    || lower.contains("pollo") || lower.contains("starbucks") || lower.contains("chifa")
                    || lower.contains("cafe") || lower.contains("café") || lower.contains("bembos")
                    || lower.contains("kfc") || lower.contains("pardo") || lower.contains("mcdonald")
                    || lower.contains("mc donald") || lower.contains("dunkin") || lower.contains("starbuck")
                    || lower.contains("panaderia") || lower.contains("panadería") || lower.contains("bar")
                    || lower.contains("snack") || lower.contains("sushi") || lower.contains("tacos")
                    || lower.contains("sandwich") || lower.contains("subway") || lower.contains("pasteleria")
                    || lower.contains("pastelería") || lower.contains("helado") || lower.contains("almuerzo")
                    || lower.contains("desayuno") || lower.contains("cena") || lower.contains("rappi")
                    || lower.contains("pedidosya") || lower.contains("ubereats") || lower.contains("uber eats") ->
                DetectedCategoryInfo("food", "Alimentación", "☕")

            // 🚗 Transporte y Movilidad
            lower.contains("uber") || lower.contains("taxi") || lower.contains("gasolina")
                    || lower.contains("combustible") || lower.contains("peaje") || lower.contains("pasaje")
                    || lower.contains("cabify") || lower.contains("didi") || lower.contains("indrive")
                    || lower.contains("in drive") || lower.contains("repsol") || lower.contains("primax")
                    || lower.contains("petroperu") || lower.contains("petroperú") || lower.contains("grifo")
                    || lower.contains("estacionamiento") || lower.contains("parking") || lower.contains("metro de lima")
                    || lower.contains("corredor") || lower.contains("movilidad") || lower.contains("terrapuerto")
                    || lower.contains("aeropuerto") || lower.contains("latam") || lower.contains("avianca") ->
                DetectedCategoryInfo("transport", "Transporte", "🚗")

            // 🛒 Supermercado y Compras del Hogar
            lower.contains("supermercado") || lower.contains("wong") || lower.contains("plaza vea")
                    || lower.contains("tottus") || lower.contains("metro") || lower.contains("vivanda")
                    || lower.contains("makro") || lower.contains("tienda") || lower.contains("bodega")
                    || lower.contains("mass") || lower.contains("oxxo") || lower.contains("tambo")
                    || lower.contains("exito") || lower.contains("éxito") || lower.contains("carulla")
                    || lower.contains("walmart") || lower.contains("jumbo") || lower.contains("lider")
                    || lower.contains("coto") || lower.contains("dia") || lower.contains("vea")
                    || lower.contains("falabella") || lower.contains("ripley") || lower.contains("zara")
                    || lower.contains("h&m") || lower.contains("amazon") || lower.contains("mercadolibre")
                    || lower.contains("mercado libre") || lower.contains("aliexpress") ->
                DetectedCategoryInfo("shopping", "Supermercado", "🛒")

            // 💊 Salud y Farmacias
            lower.contains("farmacia") || lower.contains("clinica") || lower.contains("clínica")
                    || lower.contains("hospital") || lower.contains("salud") || lower.contains("botic")
                    || lower.contains("mifarma") || lower.contains("inkafarma") || lower.contains("doctor")
                    || lower.contains("medico") || lower.contains("médico") || lower.contains("dental")
                    || lower.contains("optica") || lower.contains("óptica") || lower.contains("laboratorio")
                    || lower.contains("san pablo") || lower.contains("angloamericana") || lower.contains("medicamento") ->
                DetectedCategoryInfo("health", "Salud", "💊")

            // 🎬 Entretenimiento y Streaming
            lower.contains("netflix") || lower.contains("spotify") || lower.contains("cine")
                    || lower.contains("planet") || lower.contains("juego") || lower.contains("prime")
                    || lower.contains("steam") || lower.contains("playstation") || lower.contains("xbox")
                    || lower.contains("nintendo") || lower.contains("hbo") || lower.contains("max")
                    || lower.contains("disney") || lower.contains("youtube") || lower.contains("apple.com")
                    || lower.contains("google play") || lower.contains("teatro") || lower.contains("concierto")
                    || lower.contains("cinemark") || lower.contains("cinépolis") || lower.contains("cinepolis") ->
                DetectedCategoryInfo("entertainment", "Entretenimiento", "🎬")

            // 💡 Servicios Básicos e Internet
            lower.contains("luz") || lower.contains("agua") || lower.contains("internet")
                    || lower.contains("gas") || lower.contains("enel") || lower.contains("sedapal")
                    || lower.contains("claro") || lower.contains("movistar") || lower.contains("entel")
                    || lower.contains("calidda") || lower.contains("cálidda") || lower.contains("tigo")
                    || lower.contains("wom") || lower.contains("personal") || lower.contains("telecom")
                    || lower.contains("servicios") || lower.contains("recibo") ->
                DetectedCategoryInfo("utilities", "Servicios", "💡")

            // 🎓 Educación
            lower.contains("universidad") || lower.contains("colegio") || lower.contains("instituto")
                    || lower.contains("curso") || lower.contains("udemy") || lower.contains("platzi")
                    || lower.contains("coursera") || lower.contains("pension") || lower.contains("pensión")
                    || lower.contains("matricula") || lower.contains("matrícula") || lower.contains("libro")
                    || lower.contains("librería") || lower.contains("libreria") || lower.contains("pucp")
                    || lower.contains("upc") || lower.contains("utp") || lower.contains("ulima") ->
                DetectedCategoryInfo("education", "Educación", "🎓")

            // 🏧 Retiro de Efectivo
            lower.contains("retiro") || lower.contains("cajero") || lower.contains("atm") ->
                DetectedCategoryInfo("other", "Retiro Efectivo", "🏧")

            else ->
                DetectedCategoryInfo("other", "Varios", "🏷️")
        }
    }

    /**
     * Encuentra la categoría correspondiente dentro de la lista del usuario.
     */
    fun suggestCategory(description: String, type: TransactionType, categories: List<Category>): Category? {
        val detected = detectCategoryInfo(description, "", type)
        val cats = categories.filter { it.type == type }

        // 1. Intentar por slug predeterminado
        val bySlug = cats.find { it.slug == detected.slug }
        if (bySlug != null) return bySlug

        // 2. Intentar por nombre exacto o similar
        val byName = cats.find { it.name.contains(detected.name, ignoreCase = true) }
        if (byName != null) return byName

        // 3. Fallback inteligente
        return if (type == TransactionType.INCOME) {
            cats.find { it.slug == "salary" } ?: cats.firstOrNull()
        } else {
            cats.find { it.slug == "other" } ?: cats.firstOrNull()
        }
    }

    /**
     * Mapea la app emisora con la cuenta configurada por el usuario en ControlaT.
     */
    fun suggestAccount(sourceApp: String, accounts: List<Account>): Account? {
        val lowerSource = sourceApp.lowercase()
        if (accounts.isEmpty()) return null

        return accounts.firstOrNull { acc ->
            val name = acc.name.lowercase()
            when {
                lowerSource.contains("yape") -> name.contains("yape") || name.contains("bcp")
                lowerSource.contains("plin") -> name.contains("plin") || name.contains("bbva") || name.contains("interbank") || name.contains("scotiabank")
                lowerSource.contains("bcp") -> name.contains("bcp") || name.contains("crédito") || name.contains("credito")
                lowerSource.contains("bbva") -> name.contains("bbva") || name.contains("continental")
                lowerSource.contains("interbank") -> name.contains("interbank")
                lowerSource.contains("scotiabank") -> name.contains("scotiabank")
                lowerSource.contains("falabella") || lowerSource.contains("cmr") -> name.contains("falabella") || name.contains("cmr")
                lowerSource.contains("banbif") -> name.contains("banbif")
                lowerSource.contains("nación") || lowerSource.contains("nacion") -> name.contains("nación") || name.contains("nacion")
                lowerSource.contains("ripley") -> name.contains("ripley")
                lowerSource.contains("agora") -> name.contains("agora")
                lowerSource.contains("mercadopago") || lowerSource.contains("mercado pago") -> name.contains("mercado") || name.contains("mp")
                lowerSource.contains("nequi") -> name.contains("nequi")
                lowerSource.contains("daviplata") -> name.contains("daviplata")
                lowerSource.contains("bancolombia") -> name.contains("bancolombia")
                lowerSource.contains("nu") -> name.contains("nu")
                lowerSource.contains("santander") -> name.contains("santander")
                lowerSource.contains("banorte") -> name.contains("banorte")
                lowerSource.contains("uala") || lowerSource.contains("ualá") -> name.contains("uala") || name.contains("ualá")
                lowerSource.contains("paypal") -> name.contains("paypal")
                lowerSource.contains("wise") -> name.contains("wise")
                lowerSource.contains("revolut") -> name.contains("revolut")
                lowerSource.contains("binance") -> name.contains("binance")
                else -> false
            }
        } ?: accounts.firstOrNull { it.isDefault == true } ?: accounts.firstOrNull()
    }
}
