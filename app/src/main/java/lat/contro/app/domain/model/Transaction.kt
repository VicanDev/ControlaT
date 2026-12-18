package lat.contro.app.domain.model

import kotlinx.serialization.Serializable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Transient
import kotlinx.serialization.json.JsonElement

@Serializable
enum class TransactionType {
    @SerialName("income") INCOME,
    @SerialName("expense") EXPENSE
}

@Serializable
enum class WorldType {
    @SerialName("personal") PERSONAL,
    @SerialName("joint") JOINT
}

@Serializable
data class Transaction(
    val id: String,
    @SerialName("created_at") val createdAt: String,
    @SerialName("updated_at") val updatedAt: String? = null,
    val description: String,
    val amount: Double,
    val date: String, // format: YYYY-MM-DD
    val type: TransactionType,
    @SerialName("category_id") val categoryId: String? = null,
    @SerialName("user_id") val userId: String,
    val currency: String? = "PEN",
    @SerialName("exchange_rate") val exchangeRate: Double? = 1.0,
    @SerialName("created_by_user_id") val createdByUserId: String? = null,
    @SerialName("shared_with") val sharedWith: List<String>? = null,
    @SerialName("split_type") val splitType: String? = null,
    @SerialName("split_data") val splitData: JsonElement? = null, // JSON representation
    @SerialName("event_id") val eventId: String? = null,
    @SerialName("payment_method") val paymentMethod: String? = null,
    @SerialName("account_id") val accountId: String? = null,
    @SerialName("document_type") val documentType: String? = "none",
    @SerialName("document_number") val documentNumber: String? = null,
    @SerialName("is_declared") val isDeclared: Boolean? = false,
    @SerialName("document_url") val documentUrl: String? = null,
    val ruc: String? = null,
    @SerialName("installment_count") val installmentCount: Int? = 1,
    @SerialName("fiscal_social_reason") val fiscalSocialReason: String? = null,
    @SerialName("fiscal_emission_date") val fiscalEmissionDate: String? = null,
    val world: WorldType = WorldType.PERSONAL,
    @SerialName("mirror_of") val mirrorOf: String? = null,
    @Transient val isSynced: Boolean = true
)
