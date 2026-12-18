package lat.contro.app.ui.stats.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import lat.contro.app.ui.theme.Emerald700

fun parseHexColor(hexString: String?): Color {
    if (hexString.isNullOrBlank()) return Emerald700
    return try {
        val cleanHex = hexString.removePrefix("#")
        val colorInt = when (cleanHex.length) {
            6 -> "FF$cleanHex".toLong(16).toInt()
            8 -> cleanHex.toLong(16).toInt()
            else -> return Emerald700
        }
        Color(colorInt)
    } catch (e: Exception) {
        Emerald700
    }
}

fun getCategoryIcon(iconName: String?): ImageVector {
    return when (iconName?.lowercase()?.trim()) {
        "food", "restaurant", "dining", "alimentacion", "🍽️" -> Icons.Default.Restaurant
        "car", "directions_car", "transportation", "transporte", "🚗" -> Icons.Default.DirectionsCar
        "fuel", "gas", "combustible", "gasolina", "⛽" -> Icons.Default.LocalGasStation
        "shopping", "shopping_cart", "cart", "compras", "🛒" -> Icons.Default.ShoppingCart
        "utilities", "build", "electric_bolt", "servicios", "💡" -> Icons.Default.Lightbulb
        "entertainment", "movie", "theater_comedy", "local_activity", "entretenimiento", "🎬" -> Icons.Default.LocalActivity
        "health", "medical_services", "favorite", "salud", "🏥" -> Icons.Default.MedicalServices
        "education", "school", "book", "educacion", "📚", "🎓" -> Icons.Default.School
        "home", "house", "cottage", "hogar", "🏠" -> Icons.Default.Home
        "personal_care", "spa", "face", "cuidado_personal", "💆" -> Icons.Default.Spa
        "debt", "payments", "prestamos", "🤝", "💸" -> Icons.Default.Payments
        "savings", "savings_pig", "ahorros", "🐷" -> Icons.Default.Savings
        "gifts", "card_giftcard", "gift", "regalos", "🎁" -> Icons.Default.CardGiftcard
        else -> Icons.Default.Category
    }
}

fun getEmojiForCategoryIcon(iconName: String?): String {
    if (iconName.isNullOrBlank()) return "🏷️"
    val clean = iconName.lowercase().trim()
    return when (clean) {
        "help", "uncategorized", "sin categoria", "sin_categoria" -> "🏷️"
        "savings", "ahorros", "ahorro", "inversion", "inversión", "savings_pig" -> "🏦"
        "food", "restaurant", "dining", "alimentacion", "alimentación", "alimentos", "comida" -> "🍽️"
        "car", "directions_car", "transportation", "transporte", "transportes", "auto" -> "🚗"
        "fuel", "gas", "combustible", "gasolina" -> "⛽"
        "shopping", "shopping_cart", "cart", "compras", "compra", "supermercado" -> "🛒"
        "utilities", "build", "electric_bolt", "servicios", "servicio", "luz", "agua" -> "💡"
        "entertainment", "movie", "theater_comedy", "local_activity", "entretenimiento", "entretenimientos", "cine", "ocio" -> "🎬"
        "health", "medical_services", "favorite", "salud", "medicina", "farmacia" -> "🏥"
        "education", "school", "book", "educacion", "educación", "estudio", "universidad" -> "📚"
        "home", "house", "cottage", "hogar", "casa", "vivienda" -> "🏠"
        "personal_care", "spa", "face", "cuidado_personal", "cuidado personal", "belleza" -> "💆"
        "debt", "payments", "prestamos", "prestamo", "deuda", "deudas" -> "💸"
        "gifts", "card_giftcard", "gift", "regalos", "regalo", "donaciones", "donacion" -> "🎁"
        "other", "otros", "otro", "varios", "general" -> "📦"
        "cash", "efectivo" -> "💵"
        "credit", "card", "tarjeta" -> "💳"
        "debit", "debito", "débito" -> "🏦"
        "wallet", "billetera" -> "👛"
        else -> {
            // Si es un texto alfabético largo (no un emoji Unicode), retornamos fallback seguro
            if (clean.length > 2 && !iconName.any { Character.isSurrogate(it) || it.code > 1000 }) {
                "🏷️"
            } else {
                iconName
            }
        }
    }
}
