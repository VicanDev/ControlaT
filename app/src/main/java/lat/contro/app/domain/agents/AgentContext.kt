package lat.contro.app.domain.agents

import lat.contro.app.domain.model.Account
import lat.contro.app.domain.model.Category
import lat.contro.app.domain.model.Debt
import lat.contro.app.domain.model.Goal
import lat.contro.app.domain.model.Subscription
import lat.contro.app.domain.model.Transaction
import lat.contro.app.domain.model.WorldType

/**
 * =====================================================
 * CONTROLAT — CONTEXTO DE AGENTES
 * Datos de entrada compartidos para todos los agentes.
 * Se construye una sola vez en RunAgentsUseCase y se pasa
 * a cada agente. Principio: Inmutable, Local-First, Cero-API.
 * =====================================================
 */
data class AgentContext(
    /** ID del usuario activo */
    val userId: String,
    /** Todas las transacciones del mundo activo */
    val transactions: List<Transaction>,
    /** Suscripciones activas del mundo activo */
    val subscriptions: List<Subscription>,
    /** Metas del usuario */
    val goals: List<Goal>,
    /** Cuentas del mundo activo (personal + mancomunadas si joint) */
    val accounts: List<Account>,
    /** Categorías del usuario para traducir IDs a Nombres */
    val categories: List<Category> = emptyList(),
    /** Deudas del usuario (pagables y cobrables) */
    val debts: List<Debt> = emptyList(),
    /** Mundo activo al momento del análisis */
    val worldMode: WorldType = WorldType.PERSONAL,
    /** Moneda preferida del usuario (ej. "PEN", "USD") */
    val currency: String = "PEN",
    /** Nombre del usuario para personalizar mensajes */
    val userName: String = "",
    /** Nombre de la pareja (si cuenta mancomunada) */
    val partnerName: String = "",
    /**
     * Tasas de cambio reales en la forma: 1 [MONEDA] = X [USD].
     * Se leen desde DataStore/SharedPreferences y se pasan al contexto.
     * Si está vacío, AgentMath.convertAmount retorna 1:1 (solo-moneda-propia es seguro).
     */
    val rates: Map<String, Double> = emptyMap()
) {
    /**
     * Función de ayuda para texto singular/plural según modo de cuenta.
     * Equivalente a ctx.p() del TypeScript original.
     * Ej: p("has", "han"), p("tu", "su")
     */
    fun p(singular: String, plural: String): String =
        if (worldMode == WorldType.PERSONAL) singular else plural

    /** Símbolo de moneda según preferencia del usuario */
    val currencySymbol: String get() = when (currency) {
        "USD" -> "$"
        "EUR" -> "€"
        else  -> "S/"
    }

    /** Total de ingresos del periodo (para análisis de agentes) */
    fun totalIncome(transactions: List<Transaction> = this.transactions): Double =
        transactions.filter { it.type == lat.contro.app.domain.model.TransactionType.INCOME }
            .sumOf { it.amount * (it.exchangeRate ?: 1.0) }

    /** Total de egresos del periodo */
    fun totalExpense(transactions: List<Transaction> = this.transactions): Double =
        transactions.filter { it.type == lat.contro.app.domain.model.TransactionType.EXPENSE }
            .sumOf { it.amount * (it.exchangeRate ?: 1.0) }

    /** Mapear UUID de categoría a nombre humano */
    fun categoryName(id: String?): String {
        if (id.isNullOrBlank()) return "Sin categoría"
        return categories.find { it.id == id }?.name ?: "Sin categoría"
    }
}
